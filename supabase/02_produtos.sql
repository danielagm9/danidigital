-- Gerado por tools/build.py: lista de produtos e preços.
-- Corre depois do 01_esquema.sql, e sempre que mudares produtos ou preços.
insert into public.products (slug, title, subtitle, price_cents, kind, is_free, sort) values
  ('amostra-sites', 'Sites de 1 €: amostra grátis', 'As primeiras páginas do ebook, para veres se é para ti.', 0, 'produto', true, 0),
  ('sites-1-euro', 'Sites de 1 €', 'Cria sites sem saber programar e vende-os a negócios da tua zona.', 490, 'produto', false, 10),
  ('guia-construcao', 'Guia de construção', 'Ecrã a ecrã, do ficheiro ao site no ar com domínio próprio.', 990, 'produto', false, 20),
  ('pack-prompts', 'Pack de prompts', '5 sites completos para copiar, mais o prompt de demonstração.', 290, 'produto', false, 30),
  ('prospecao', 'Prospeção de clientes', 'Onde estão os negócios que precisam de site e o que lhes dizer.', 290, 'produto', false, 40),
  ('kit-venda', 'Kit de venda', 'Pacotes de preço, proposta e respostas às objeções.', 390, 'produto', false, 50),
  ('verificacao-final', 'Verificação Final', 'Segurança, Google, IAs e a lei, antes de entregares.', 490, 'produto', false, 60),
  ('fase-0', 'Código Inverso: Fase 0', 'As aulas grátis para descobrires o que as pessoas já procuram.', 0, 'produto', true, 70),
  ('20-ideias', '20 Ideias de Infoprodutos', 'Ideias para começares hoje, organizadas por nicho.', 0, 'produto', true, 80),
  ('calculadora', 'Calculadora do Preço Justo', 'Quanto cobrar sem ficar a perder.', 490, 'produto', false, 90),
  ('7-tipos', 'Os 7 Tipos de Infoprodutos', 'Qual o formato certo para a tua ideia.', 390, 'produto', false, 100),
  ('50-ideias', '50 Ideias de Infoprodutos', 'Mais 50 ideias, com o público e o formato de cada uma.', 490, 'produto', false, 110),
  ('ebook-48h', 'Do Zero ao 1.º Ebook em 48h', 'O plano para criares e lançares o primeiro ebook num fim de semana.', 900, 'produto', false, 120),
  ('codigo-inverso', 'Decifra o Código Inverso', 'O método completo para criar produtos que as pessoas já querem comprar.', 4700, 'produto', false, 130),
  ('pacote-sites', 'Pacote completo: Sites de 1 €', 'Os 6 guias e todos os bónus', 1900, 'pacote', false, 5)
on conflict (slug) do update set title = excluded.title, subtitle = excluded.subtitle,
  price_cents = excluded.price_cents, kind = excluded.kind, is_free = excluded.is_free, sort = excluded.sort;

delete from public.bundle_items;
insert into public.bundle_items (bundle_slug, product_slug) values ('pacote-sites', 'sites-1-euro'), ('pacote-sites', 'guia-construcao'), ('pacote-sites', 'pack-prompts'), ('pacote-sites', 'prospecao'), ('pacote-sites', 'kit-venda'), ('pacote-sites', 'verificacao-final'), ('pacote-sites', 'calculadora'), ('pacote-sites', '7-tipos'), ('sites-1-euro', 'calculadora'), ('sites-1-euro', '7-tipos');
