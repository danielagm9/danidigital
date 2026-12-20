# Dani.digital_

Site de produtos digitais com área de membros e Clube. Alojado na Cloudflare, com Supabase (contas, compras, conteúdo, chat), Stripe (pagamentos e subscrições) e Resend (emails).

## Como está organizado

- `index.html`, `sites/`, `produtos/`, `clube/`, `blogue/`, `produto/<nome>/`, `termos/`, `privacidade/`, `cookies/`: páginas públicas, cada uma com endereço próprio (bom para o Google)
- `entrar/`: entrada por email, sem palavra-passe
- `ler/?p=<produto>`: leitura dos guias. O conteúdo vem da base de dados e só aparece a quem tem acesso
- `assets/`: estilo (`site.css`), código partilhado (`site.js`) e configuração pública (`config.js`)
- `tools/`: o gerador das páginas (`build.py`) e os textos e produtos (`data.json`)
- `supabase/`: ficheiros SQL para correr no Supabase, por ordem
- `sitemap.xml`, `robots.txt`, `404.html`, `_headers`: Google, página de erro e regras de segurança

## Mudar textos ou produtos

Edita `tools/data.json` ou `tools/build.py` e corre `python3 tools/build.py`. As páginas são geradas de novo.

## Pôr a funcionar

1. **Supabase** › SQL Editor: corre `supabase/01_esquema.sql` e depois `supabase/02_produtos.sql`.
2. **Supabase** › Project Settings › API: copia o *Project URL* e a chave *anon public* para `assets/config.js`. Nunca a chave *service_role*.
3. **Supabase** › Authentication › URL Configuration: Site URL `https://danidigital.pt`, Redirect URLs `https://danidigital.pt/**` e o endereço `.pages.dev` com `/**`.
4. **Cloudflare** › Workers e Pages › Criar › Pages › ligar a este repositório. Definições de build: tudo em branco.

## Segurança

O conteúdo pago está na tabela `product_content` e só é entregue a quem tem acesso, pelas regras RLS. As compras só são gravadas pelo servidor, depois de o Stripe confirmar o pagamento.
