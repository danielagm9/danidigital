-- Clube: dúvidas com conversa própria e marca de resolvida.
-- Corre uma vez no SQL Editor, depois do 05_clube.sql.

alter table public.messages add column if not exists parent_id bigint references public.messages(id) on delete cascade;
alter table public.messages add column if not exists resolved_at timestamptz;
create index if not exists messages_parent_idx on public.messages(parent_id, created_at);

-- escrever: uma resposta só pode ir para uma dúvida aberta
drop policy if exists "membros escrevem" on public.messages;
create policy "membros escrevem" on public.messages
  for insert with check (
    user_id = auth.uid()
    and public.is_member()
    and not public.is_banned()
    and (channel <> 'anuncios' or public.is_admin())
    and exists (select 1 from profiles where user_id = auth.uid())
    and messages.resolved_at is null
    and (
      messages.parent_id is null
      or (
        messages.channel = 'duvidas'
        and exists (
          select 1 from public.messages p
          where p.id = messages.parent_id and p.parent_id is null and p.channel = 'duvidas'
            and p.resolved_at is null and not p.deleted
        )
      )
    )
  );

-- alterar: a própria pessoa ou a Dani podem apagar; marcar como resolvida só numa dúvida (não numa resposta)
drop policy if exists "apagar a propria ou admin" on public.messages;
create policy "apagar a propria ou admin" on public.messages
  for update using (user_id = auth.uid() or public.is_admin())
  with check (resolved_at is null or (parent_id is null and channel = 'duvidas'));

revoke update on public.messages from anon, authenticated;
grant update (deleted, resolved_at) on public.messages to authenticated;

-- A minha conta: nome visível para quem tem conta, e progresso de leitura dos guias
drop policy if exists "ve o seu nome" on public.profiles;
create policy "ve o seu nome" on public.profiles
  for select using (user_id = auth.uid());
drop policy if exists "cada pessoa cria o seu nome" on public.profiles;
create policy "cada pessoa cria o seu nome" on public.profiles
  for insert with check (user_id = auth.uid());

create table if not exists public.reading_progress (
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  product_slug text not null references public.products(slug) on delete cascade,
  pct integer not null default 0 check (pct between 0 and 100),
  updated_at timestamptz not null default now(),
  primary key (user_id, product_slug)
);
alter table public.reading_progress enable row level security;
drop policy if exists "cada pessoa ve o seu progresso" on public.reading_progress;
create policy "cada pessoa ve o seu progresso" on public.reading_progress
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
