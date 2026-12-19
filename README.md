# Dani.digital_

Site de produtos digitais com área de membros. Fica no ar com GitHub + Cloudflare Pages, e usa Supabase (contas, compras, conteúdo), Stripe (pagamentos) e Resend (emails).

## Como está organizado

- `index.html`: página inicial e loja com todos os produtos
- `entrar.html`: entrada por email, sem palavra-passe
- `ler.html?p=...`: página de cada produto. Mostra o conteúdo a quem tem acesso e o cadeado a quem não tem
- `assets/`: estilo, código partilhado e configuração pública
- `supabase/`: ficheiros SQL para correr no Supabase, por ordem
- `_headers`: regras de segurança que a Cloudflare aplica ao site

## Fase 1: pôr a funcionar

1. **Supabase** › SQL Editor › New query: cola o conteúdo de `supabase/01_esquema.sql` e carrega em Run.
2. **Supabase** › Project Settings › API: copia o *Project URL* e a chave *anon public* para `assets/config.js`. Nunca uses a chave *service_role* neste ficheiro.
3. **Supabase** › Authentication › URL Configuration:
   - Site URL: `https://danidigital.pt`
   - Redirect URLs: `https://danidigital.pt/**` e o endereço `.pages.dev` do projeto, também com `/**` no fim
4. **Cloudflare** › Workers e Pages › Criar › Pages › ligar a este repositório. Definições de build: tudo em branco.

## Segurança

O conteúdo pago está na tabela `product_content` e só é entregue a quem tem acesso, pelas regras RLS da base de dados. Ninguém consegue gravar compras a partir do site: isso só acontece no servidor, depois de o Stripe confirmar o pagamento (fase 3).
