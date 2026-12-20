-- Administração: quem pode pôr e atualizar o conteúdo dos guias.
-- Corre uma vez. Na última linha, troca O_TEU_EMAIL pelo email com que entras no site.

create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.admins enable row level security;
-- ninguém lê nem escreve esta tabela pelo site

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from admins where user_id = auth.uid());
$$;

drop policy if exists "admin le todo o conteudo" on public.product_content;
create policy "admin le todo o conteudo" on public.product_content
  for select using (public.is_admin());
drop policy if exists "admin escreve conteudo" on public.product_content;
create policy "admin escreve conteudo" on public.product_content
  for insert with check (public.is_admin());
drop policy if exists "admin atualiza conteudo" on public.product_content;
create policy "admin atualiza conteudo" on public.product_content
  for update using (public.is_admin()) with check (public.is_admin());

insert into public.admins (user_id)
select id from auth.users where email = 'O_TEU_EMAIL'
on conflict do nothing;
