-- Clube Dani.digital_: subscrições, nomes, chat em tempo real, denúncias e bloqueios.
-- Corre uma vez no SQL Editor (pode correr outra vez sem estragar nada).

-- 1. SUBSCRIÇÕES (gravadas só pelo servidor, a partir do Stripe)
create table if not exists public.subscriptions (
  stripe_subscription_id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  stripe_customer_id text,
  plan text,
  status text not null,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  consent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists subscriptions_user_idx on public.subscriptions(user_id);
alter table public.subscriptions enable row level security;
drop policy if exists "cada pessoa ve a sua subscricao" on public.subscriptions;
create policy "cada pessoa ve a sua subscricao" on public.subscriptions
  for select using (auth.uid() = user_id);

-- 2. QUEM É MEMBRO (a Dani entra sempre)
create or replace function public.is_member()
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists (
    select 1 from subscriptions
    where user_id = auth.uid()
      and status in ('active', 'trialing', 'past_due')
      and (current_period_end is null or current_period_end > now())
  );
$$;

-- 3. BLOQUEIOS (só a Dani vê e mexe)
create table if not exists public.bans (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.bans enable row level security;
drop policy if exists "admin gere bloqueios" on public.bans;
create policy "admin gere bloqueios" on public.bans
  for all using (public.is_admin()) with check (public.is_admin());

create or replace function public.is_banned()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from bans where user_id = auth.uid());
$$;

-- 4. NOME QUE APARECE NO CHAT
create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  display_name text not null check (char_length(btrim(display_name)) between 2 and 30),
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
drop policy if exists "membros veem nomes" on public.profiles;
create policy "membros veem nomes" on public.profiles
  for select using (public.is_member());
drop policy if exists "cada pessoa cria o seu nome" on public.profiles;
create policy "cada pessoa cria o seu nome" on public.profiles
  for insert with check (user_id = auth.uid() and public.is_member());
drop policy if exists "cada pessoa muda o seu nome" on public.profiles;
create policy "cada pessoa muda o seu nome" on public.profiles
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 5. MENSAGENS
create table if not exists public.messages (
  id bigint generated always as identity primary key,
  channel text not null check (channel in ('geral', 'duvidas', 'vitorias', 'anuncios')),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  body text not null,
  deleted boolean not null default false,
  created_at timestamptz not null default now(),
  constraint messages_body_ok check (deleted or char_length(btrim(body)) between 1 and 2000)
);
create index if not exists messages_channel_idx on public.messages(channel, created_at desc);
alter table public.messages enable row level security;

drop policy if exists "membros leem mensagens" on public.messages;
create policy "membros leem mensagens" on public.messages
  for select using (public.is_member());

drop policy if exists "membros escrevem" on public.messages;
create policy "membros escrevem" on public.messages
  for insert with check (
    user_id = auth.uid()
    and public.is_member()
    and not public.is_banned()
    and (channel <> 'anuncios' or public.is_admin())
    and exists (select 1 from profiles where user_id = auth.uid())
  );

drop policy if exists "apagar a propria ou admin" on public.messages;
create policy "apagar a propria ou admin" on public.messages
  for update using (user_id = auth.uid() or public.is_admin()) with check (deleted);

-- só se pode mudar a coluna "deleted"
revoke update on public.messages from anon, authenticated;
grant update (deleted) on public.messages to authenticated;
revoke delete on public.messages from anon, authenticated;

-- ao apagar, o texto desaparece mesmo
create or replace function public.messages_on_delete()
returns trigger language plpgsql as $$
begin
  if new.deleted and not old.deleted then new.body := ''; end if;
  return new;
end $$;
drop trigger if exists messages_on_delete on public.messages;
create trigger messages_on_delete before update on public.messages
  for each row execute function public.messages_on_delete();

-- travão anti-spam: no máximo 5 mensagens em 30 segundos
create or replace function public.messages_rate_limit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from messages where user_id = new.user_id and created_at > now() - interval '30 seconds') >= 5 then
    raise exception 'Estás a escrever muito depressa. Espera uns segundos.';
  end if;
  return new;
end $$;
drop trigger if exists messages_rate_limit on public.messages;
create trigger messages_rate_limit before insert on public.messages
  for each row execute function public.messages_rate_limit();

-- 6. DENÚNCIAS (os membros enviam, só a Dani vê)
create table if not exists public.reports (
  id bigint generated always as identity primary key,
  message_id bigint not null references public.messages(id) on delete cascade,
  reporter uuid not null references auth.users(id) on delete cascade default auth.uid(),
  created_at timestamptz not null default now(),
  unique (message_id, reporter)
);
alter table public.reports enable row level security;
drop policy if exists "membros denunciam" on public.reports;
create policy "membros denunciam" on public.reports
  for insert with check (reporter = auth.uid() and public.is_member());
drop policy if exists "admin ve denuncias" on public.reports;
create policy "admin ve denuncias" on public.reports
  for select using (public.is_admin());

-- 7. QUEM É A DANI (para mostrar o selo no chat)
create or replace function public.club_admins()
returns setof uuid language sql stable security definer set search_path = public as $$
  select user_id from admins where public.is_member();
$$;

-- 8. TEMPO REAL: as mensagens novas aparecem sem recarregar
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages') then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;
