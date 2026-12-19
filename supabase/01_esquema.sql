-- Dani.digital_ : esquema da base de dados (fases 1 e 2)
-- Corre isto uma vez no Supabase: SQL Editor > New query > colar > Run.

-- 1. PRODUTOS (informação pública: título, preço, descrição)
create table if not exists public.products (
  slug text primary key,
  title text not null,
  subtitle text,
  price_cents integer not null default 0,     -- 490 = 4,90 €
  kind text not null default 'produto' check (kind in ('produto','pacote','clube')),
  is_free boolean not null default false,
  color text default '#2F5BFF',
  sort integer not null default 100,
  stripe_price_id text,                        -- preenchido na fase 3
  published boolean not null default true,
  created_at timestamptz not null default now()
);

-- 2. CONTEÚDO DOS PRODUTOS (protegido: só quem tem acesso o lê)
create table if not exists public.product_content (
  product_slug text primary key references public.products(slug) on delete cascade,
  body_html text not null default '',
  updated_at timestamptz not null default now()
);

-- 3. O QUE CADA PACOTE INCLUI
create table if not exists public.bundle_items (
  bundle_slug text references public.products(slug) on delete cascade,
  product_slug text references public.products(slug) on delete cascade,
  primary key (bundle_slug, product_slug)
);

-- 4. COMPRAS (só o servidor escreve aqui, depois de o Stripe confirmar o pagamento)
create table if not exists public.purchases (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  product_slug text not null references public.products(slug),
  stripe_session_id text unique,
  amount_cents integer,
  created_at timestamptz not null default now()
);
create index if not exists purchases_user_idx on public.purchases(user_id);

-- 5. FUNÇÃO DE ACESSO: grátis, comprado, ou incluído num pacote comprado
create or replace function public.has_access(p_slug text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  -- grátis, mas só para quem tem conta (assim recolhes o email de quem lê)
  select (auth.uid() is not null and exists (select 1 from products where slug = p_slug and is_free and published))
      or exists (select 1 from purchases where user_id = auth.uid() and product_slug = p_slug)
      or exists (
        select 1 from purchases pu
        join bundle_items bi on bi.bundle_slug = pu.product_slug
        where pu.user_id = auth.uid() and bi.product_slug = p_slug
      );
$$;

-- 6. REGRAS DE SEGURANÇA (RLS)
alter table public.products enable row level security;
alter table public.product_content enable row level security;
alter table public.bundle_items enable row level security;
alter table public.purchases enable row level security;

drop policy if exists "produtos visiveis a todos" on public.products;
create policy "produtos visiveis a todos" on public.products
  for select using (published);

drop policy if exists "pacotes visiveis a todos" on public.bundle_items;
create policy "pacotes visiveis a todos" on public.bundle_items
  for select using (true);

drop policy if exists "cada pessoa ve as suas compras" on public.purchases;
create policy "cada pessoa ve as suas compras" on public.purchases
  for select using (auth.uid() = user_id);

drop policy if exists "conteudo so com acesso" on public.product_content;
create policy "conteudo so com acesso" on public.product_content
  for select using (public.has_access(product_slug));

-- Nenhuma política de insert/update/delete: ninguém escreve pelo site.
-- As compras são gravadas só pelo servidor (fase 3), com a chave secreta.

-- 7. PRODUTOS INICIAIS
insert into public.products (slug, title, subtitle, price_cents, kind, is_free, color, sort) values
  ('fase-0', 'Código Inverso: Fase 0', 'As aulas grátis para descobrires o que as pessoas já procuram', 0, 'produto', true, '#16161A', 1),
  ('amostra-sites', 'Sites de 1 €: amostra grátis', 'As primeiras páginas do ebook', 0, 'produto', true, '#FFE14D', 2),
  ('sites-1-euro', 'Sites de 1 €', 'Cria sites sem saber programar e vende-os a negócios da tua zona', 490, 'produto', false, '#2F5BFF', 10),
  ('guia-construcao', 'Guia de construção', 'Ecrã a ecrã, do ficheiro ao site no ar com domínio próprio', 990, 'produto', false, '#2F6FEB', 20),
  ('pack-prompts', 'Pack de prompts', '5 sites completos para copiar e o prompt de demonstração', 290, 'produto', false, '#6E56CF', 30),
  ('prospecao', 'Prospeção de clientes', 'Onde estão os negócios que precisam de site e o que lhes dizer', 290, 'produto', false, '#F38020', 40),
  ('kit-venda', 'Kit de venda', 'Pacotes de preço, proposta e respostas às objeções', 390, 'produto', false, '#E5484D', 50),
  ('verificacao-final', 'Verificação Final', 'Segurança, Google, IAs e a lei, antes de entregares', 490, 'produto', false, '#1F9D6A', 60),
  ('calculadora-preco', 'Calculadora do Preço Justo', 'Quanto cobrar sem ficar a perder', 490, 'produto', false, '#FFB020', 70),
  ('7-tipos', 'Os 7 Tipos de Infoprodutos', 'Qual o formato certo para a tua ideia', 390, 'produto', false, '#8E4EC6', 80),
  ('pacote-sites', 'Pacote completo: Sites de 1 €', 'Os 6 guias e todos os bónus', 1900, 'pacote', false, '#16161A', 5)
on conflict (slug) do update set
  title = excluded.title, subtitle = excluded.subtitle, price_cents = excluded.price_cents,
  kind = excluded.kind, is_free = excluded.is_free, color = excluded.color, sort = excluded.sort;

-- O ebook inclui os 2 bónus: quem o compra tem também a calculadora e os 7 tipos.
-- O pacote inclui tudo.
insert into public.bundle_items (bundle_slug, product_slug) values
  ('pacote-sites','sites-1-euro'), ('pacote-sites','guia-construcao'), ('pacote-sites','pack-prompts'),
  ('pacote-sites','prospecao'), ('pacote-sites','kit-venda'), ('pacote-sites','verificacao-final'),
  ('pacote-sites','calculadora-preco'), ('pacote-sites','7-tipos'),
  ('sites-1-euro','calculadora-preco'), ('sites-1-euro','7-tipos')
on conflict do nothing;
