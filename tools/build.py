#!/usr/bin/env python3
"""Gera as páginas estáticas do site Dani.digital_.

Uso: python3 tools/build.py
Lê os produtos, textos e artigos de tools/data.json e escreve os ficheiros .html
na raiz do repositório. Depois de correr, envia tudo para o GitHub e a
Cloudflare publica sozinha.
"""
import json, os, html, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = 'https://danidigital.pt'
D = json.load(open(os.path.join(ROOT, 'tools', 'data.json'), encoding='utf-8'))
P, CP, A = D['P'], D['CP'], D['A']
BY = {p['slug']: p for p in P}
COL = {'sites': 'Sites', 'produtos': 'Produtos'}
PACK = {'slug': 'pacote-sites', 'title': 'Pacote completo: Sites de 1 €', 'price': 1900,
        'items': ['sites-1-euro', 'guia-construcao', 'pack-prompts', 'prospecao', 'kit-venda', 'verificacao-final', 'calculadora', '7-tipos']}
SEP_TOTAL = sum(BY[i]['price'] for i in PACK['items'] if BY[i]['col'] == 'sites')
PAGES = []  # para o sitemap

e = lambda s: html.escape(str(s), quote=True)

import hashlib
def ver(f):
    return hashlib.md5(open(os.path.join(ROOT, 'assets', f), 'rb').read()).hexdigest()[:8]

def eur(c):
    if c == 0:
        return 'Grátis'
    v = f'{c/100:.2f}'.replace('.', ',')
    return (v[:-3] if v.endswith(',00') else v) + ' €'

ICONS = {
 'sites': '<path d="M3 5h18v12H3zM8 21h8M12 17v4"/>',
 'guia': '<path d="M3 21h18M5 21V9l7-5 7 5v12M10 21v-6h4v6"/>',
 'prompt': '<path d="M4 5h16v11H8l-4 4zM8 9h8M8 12h5"/>',
 'pin': '<path d="M12 21s-7-6-7-11.5a7 7 0 0 1 14 0C19 15 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
 'doc': '<path d="M14 3H6v18h12V7zM14 3v4h4M9 13h6M9 17h4"/>',
 'shield': '<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
 'key': '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3"/>',
 'bulb': '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z"/>',
 'calc': '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01"/>',
 'grid': '<rect x="4" y="4" width="7" height="7"/><rect x="13" y="4" width="7" height="7"/><rect x="4" y="13" width="7" height="7"/><rect x="13" y="13" width="7" height="7"/>',
 'clock': '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 'book': '<path d="M4 4h6a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4zM20 4h-6a3 3 0 0 0-3 3"/>',
}
def svg(k):
    return f'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{ICONS[k]}</svg>'
LOCK = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>'

NAV = [('/', 'Início'), ('/sites/', 'Sites'), ('/produtos/', 'Produtos'), ('/clube/', 'Clube'), ('/blogue/', 'Blogue')]

def page(path, title, desc, body, section='/', jsonld=None, noindex=False, extra_head=''):
    url = SITE + path
    nav = ''.join(f'<a href="{h}"{" aria-current=page" if h == section else ""}>{t}</a>' for h, t in NAV)
    ld = f'<script type="application/ld+json">{json.dumps(jsonld, ensure_ascii=False)}</script>' if jsonld else ''
    doc = f'''<!DOCTYPE html>
<html lang="pt-PT" class="js">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{url}">
{'<meta name="robots" content="noindex">' if noindex else ''}
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="{url}">
<meta property="og:type" content="website">
<meta property="og:locale" content="pt_PT">
<meta property="og:site_name" content="Dani.digital_">
<link rel="icon" href="/img/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Instrument+Serif:ital@0;1&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/site.css?v={ver('site.css')}">
{ld}{extra_head}
</head>
<body>
<a class="sr" href="#conteudo">Saltar para o conteúdo</a>
<header class="top"><div class="w">
<a class="logo" href="/">Dani.digital_</a>
<nav class="nav" aria-label="Principal">{nav}</nav>
<span class="acc" id="acc"><a class="btn" href="/entrar/">Entrar</a></span>
</div></header>
<main id="conteudo">
{body}
</main>
<footer class="foot"><div class="w"><b style="color:#fff">Dani.digital_</b><span><a href="/blogue/">Blogue</a> · <a href="/termos/">Termos</a> · <a href="/privacidade/">Privacidade</a> · <a href="/cookies/">Cookies</a> · <a href="https://www.livroreclamacoes.pt" rel="noopener">Livro de Reclamações</a></span><span>Produtos digitais para criar e vender online sem saber programar.</span></div></footer>
<div class="ck" id="ck" hidden><p>Usamos apenas cookies essenciais, para manter a sessão e lembrar o questionário. <a href="/cookies/">Saber mais</a></p><button class="btn p" id="cko" type="button">Entendi</button></div>
<script src="/assets/vendor/supabase.js"></script>
<script type="module" src="/assets/site.js?v={ver('site.js')}"></script>
</body>
</html>
'''
    out = os.path.join(ROOT, path.strip('/'), 'index.html') if path != '/' else os.path.join(ROOT, 'index.html')
    if path.endswith('.html'):
        out = os.path.join(ROOT, path.strip('/'))
    os.makedirs(os.path.dirname(out), exist_ok=True)
    open(out, 'w', encoding='utf-8').write(doc)
    if not noindex:
        PAGES.append(path)

def card(p):
    st = '<span class="st free">Grátis</span>' if p['free'] else f'<span class="st">{LOCK} Bloqueado</span>'
    return f'''<a class="card" href="/produto/{p['slug']}/" data-slug="{p['slug']}" data-free="{1 if p['free'] else 0}"><div class="row"><span class="ic">{svg(p['ic'])}</span>{st}</div><h3>{e(p['title'])}</h3><p>{e(p['sub'])}</p><div class="row"><span class="pr">{eur(p['price'])}</span><span class="go2" data-cta>Clica para saber mais <span>→</span></span></div></a>'''

def pack_card():
    return f'''<a class="pack" href="/produto/{PACK['slug']}/"><div style="flex:1 1 360px"><div class="ey" style="color:#7FD8B4">Poupa {eur(SEP_TOTAL - PACK['price'])}</div><h2 style="margin-top:8px">{PACK['title']}</h2><p>Os 6 guias e os 2 bónus, para ires do zero ao primeiro cliente.</p></div><div><div class="note" style="color:#B8B5AE">Em separado: {eur(SEP_TOTAL)}</div><div class="big">{eur(PACK['price'])}</div></div></a>'''

def faq(items, title):
    dets = ''.join(f'<details><summary>{e(q)}</summary><p>{a}</p></details>' for q, a in items)
    return f'<h2 class="h2">{title}</h2><div class="faq">{dets}</div>'

def faq_ld(items):
    import re
    return {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": re.sub('<[^>]+>', '', a)}} for q, a in items]}

def buy_box(slug, price, top, bonus=''):
    return f'''<div class="buy"><div class="note">{top}</div><div class="price">{eur(price)}</div><label class="cons"><input type="checkbox" class="ci"><span>Quero acesso imediato e sei que, a partir do momento em que tiver acesso, perco o direito de desistência de 14 dias.</span></label><button class="btn p" type="button" data-buy="{slug}" disabled>Comprar por {eur(price)}</button><span class="note">Pagamento seguro com Stripe. Acesso para sempre, com atualizações. Preço final, isento de IVA ao abrigo do artigo 53.º do CIVA.</span>{bonus}</div>'''

# ---------------- INÍCIO ----------------
HOME_FAQ = [
 ('Preciso de computador?', 'Não. Os guias são feitos para ler e aplicar no telemóvel. Um computador ajuda, mas não é obrigatório.'),
 ('E se eu não perceber nada de tecnologia?', 'É exatamente para ti. Tudo é explicado com exemplos do dia a dia, sem palavras difíceis, e no Clube podes perguntar.'),
 ('Como recebo os produtos?', 'Depois do pagamento, abrem logo na tua área. Entras sempre com o teu email, no telemóvel ou no computador.'),
 ('Posso comprar só um guia?', 'Sim. Cada guia compra-se em separado. Se quiseres vários, o pacote sai mais barato.'),
 ('Quanto vou ganhar?', 'Depende do tempo que dedicares e de quantos clientes ou vendas conseguires. Os guias dão-te o método e exemplos de preços reais do mercado, não promessas de rendimento.'),
]
def home():
    body = f'''
<div class="w"><section class="hero" aria-labelledby="h1">
 <div class="ey">Para quem não sabe programar</div>
 <h1 id="h1" style="margin-top:14px">O teu telemóvel pode ser o teu <span class="it">segundo rendimento.</span></h1>
 <p class="sub">Mesmo sem saber programar. Mesmo sem dinheiro para investir. Eu sei que é possível, porque comecei exatamente assim.</p>
 <div class="acts"><a class="btn p" href="#quiz" data-go="quiz">Descobre o teu caminho</a><a class="btn" href="/produto/fase-0/">Começar grátis</a></div>
 <ul class="proof"><li>Em português de Portugal</li><li>Feito para o telemóvel</li><li>Atualizações incluídas</li></ul>
</section></div>

<section class="blk alt" id="quiz" aria-live="polite"><div class="w nw" id="quiz-box"><div class="ey">Descobre o teu caminho em 1 minuto</div><h2 class="h2">Responde a 5 perguntas rápidas.</h2><p class="lead">No fim mostro-te por onde começar, no teu caso.</p><div class="acts"><a class="btn p" href="/sites/">Ver os guias</a></div></div></section>

<section class="blk" aria-labelledby="h-hist"><div class="w nw story">
 <div class="sig" style="margin:0 0 22px"><img src="/img/dani.jpg" alt="Dani, autora da Dani.digital_" width="52" height="52"><div><b>Dani</b><div class="note">Dani.digital_</div></div></div>
 <div class="ey">A minha história</div>
 <h2 class="h2" id="h-hist">Comecei com o mesmo medo que tu tens agora.</h2>
 <div class="tale">
 <p>Há cerca de 15 anos, só queria <b>um dinheiro extra ao fim do mês</b>. Tinha um emprego a tempo inteiro e nenhuma formação em informática.</p>
 <p>Comecei com traduções, transcrições e treino de inteligência artificial, à noite, depois do trabalho. Pagava pouco e eu continuava a <b>trocar horas por dinheiro</b>.</p>
 <p>Pensei em desistir muitas vezes. Mas fui aprendendo, um erro de cada vez, até perceber que <b>não era falta de talento, era falta de método</b>.</p>
 <p>Hoje crio os meus produtos digitais e ponho sites online sem programar. Juntei tudo em guias simples, para fazeres <b>em semanas o que eu demorei anos</b> a descobrir.</p>
 </div>
</div></section>

<section class="blk alt" aria-labelledby="h-mitos"><div class="w">
 <div class="ey">O que te está a travar</div>
 <h2 class="h2" id="h-mitos">Três mentiras que te contaram <span class="it">sobre ganhar dinheiro online</span></h2>
 <div class="myths">
  <div class="myth"><p style="margin:0"><span class="lb">O que pensas</span><s>"Preciso de saber programar."</s></p><div><span class="lb" style="color:var(--acc)">A verdade</span><b>A IA escreve o código por ti.</b><p>Tu descreves o que queres, copias e colas. O resto são cliques.</p></div></div>
  <div class="myth"><p style="margin:0"><span class="lb">O que pensas</span><s>"Preciso de investir muito dinheiro."</s></p><div><span class="lb" style="color:var(--acc)">A verdade</span><b>Há ferramentas profissionais grátis.</b><p>As mesmas que grandes empresas usam. No caso dos sites, só pagas o domínio.</p></div></div>
  <div class="myth"><p style="margin:0"><span class="lb">O que pensas</span><s>"Primeiro crio, depois vejo se vende."</s></p><div><span class="lb" style="color:var(--acc)">A verdade</span><b>Primeiro vês o que procuram, depois crias.</b><p>É a base do Código Inverso, e é o que evita meses de trabalho para nada.</p></div></div>
 </div>
</div></section>

<section class="blk" id="caminhos" aria-labelledby="h-cam"><div class="w">
 <div class="ey">Escolhe o teu caminho</div>
 <h2 class="h2" id="h-cam">Duas formas de começar. <span class="it">As duas só com o telemóvel.</span></h2>
 <div class="paths">
  <a class="path" href="/sites/"><span class="ic">{svg('sites')}</span><h3>Vender sites a negócios da tua zona</h3><p>Há cafés, cabeleireiros e oficinas com ótimas avaliações e nenhum site. Tu crias com IA, pões online grátis e cobras.</p><ul><li><span>Custa-te</span><b>a partir de 1 €*</b></li><li><span>Vendes por</span><b>250 a 1.500 €</b></li><li><span>E todos os meses</span><b>+10 a 25 € por cliente</b></li></ul><span class="go">Ver os guias de sites →</span></a>
  <a class="path" href="/produtos/"><span class="ic">{svg('key')}</span><h3>Criar os teus produtos digitais</h3><p>Ebooks, guias e ferramentas que vendes as vezes que quiseres. Descobres o que as pessoas já procuram antes de criares.</p><ul><li><span>Começa com</span><b>aulas grátis</b></li><li><span>Aprende a</span><b>definir o preço certo</b></li><li><span>Lança o primeiro</span><b>num fim de semana</b></li></ul><span class="go">Ver os produtos →</span></a>
 </div>
 <p class="note" style="margin-top:16px">* 1 € + IVA, preço do domínio no 1.º ano no meu último projeto; a renovação custa mais. Os valores de venda são referências de mercado, não garantias de rendimento.</p>
</div></section>

<section class="blk alt" aria-labelledby="h-como"><div class="w">
 <div class="ey">Como funciona</div>
 <h2 class="h2" id="h-como">Compras uma vez. <span class="it">É teu para sempre.</span></h2>
 <div class="steps">
  <div><b>Escolhes o guia</b><p>Cada produto tem a sua página. Vês o que inclui e lês o início antes de decidir.</p></div>
  <div><b>Pagas com segurança</b><p>Pagamento pelo Stripe. A conta cria-se com o teu email, sem palavra-passe.</p></div>
  <div><b>Lês já, no telemóvel</b><p>Abre logo na tua área. Quando atualizo um guia, a nova versão aparece-te sem pagares mais.</p></div>
 </div>
</div></section>

<section class="blk dk" aria-labelledby="h-clube"><div class="w ctab">
 <div><div class="ey" style="color:#7FD8B4">O Clube</div><h2 class="h2" id="h-clube">Quem tenta sem apoio desiste. <span class="it">Em grupo, avança-se.</span></h2><p class="lead">Um chat em tempo real com quem está no mesmo caminho. Tiras dúvidas no próprio dia, partilhas vitórias e tens a Dani por perto.</p></div>
 <a class="btn inv" href="/clube/">Conhecer o Clube</a>
</div></section>

<section class="blk"><div class="w"><div class="ey">Ainda com dúvidas?</div>{faq(HOME_FAQ, 'Perguntas frequentes')}</div></section>

<section class="blk alt"><div class="w final">
 <div class="ey">Daqui a 30 dias</div>
 <h2 class="h2">Podes ter o teu primeiro site vendido. <span class="it">Ou estar exatamente onde estás hoje.</span></h2>
 <p class="lead" style="max-width:560px">A escolha é tua. Começa pelas aulas grátis, sem cartão, e vê se é para ti.</p>
 <div class="acts" style="justify-content:center"><a class="btn p" href="/produto/fase-0/">Começar grátis</a><a class="btn" href="/sites/">Ver os guias</a></div>
</div></section>
<script type="application/json" id="quiz-data">{json.dumps({'Q': D['Q'], 'PATH': D['PATH'], 'WHY': D['WHY'], 'P': {p['slug']: [p['title'], eur(p['price'])] for p in P}}, ensure_ascii=False)}</script>'''
    ld = {"@context": "https://schema.org", "@graph": [{"@type": "Organization", "name": "Dani.digital_", "url": SITE, "logo": SITE + "/img/favicon.svg"}, {"@type": "WebSite", "name": "Dani.digital_", "url": SITE, "inLanguage": "pt-PT"}, faq_ld(HOME_FAQ)]}
    page('/', 'Dani.digital_ | Ganha dinheiro online sem saber programar', 'Guias práticos em português de Portugal para criar sites e produtos digitais só com o telemóvel, sem saber programar e sem pagar alojamento.', body, '/', ld)

# ---------------- SITES ----------------
SITES_FAQ = [
 ('Que tipo de sites vou aprender a fazer?', 'Sites simples para negócios locais: contactos, menu digital, montra de serviços, portefólio e página de evento. Lojas online e apps ficam para outro nível.'),
 ('Quanto custa manter um site no ar?', 'O alojamento é grátis. Pagas apenas o domínio, a partir de 1 € no 1.º ano em algumas promoções; a renovação costuma ficar entre 13 € e 40 € + IVA por ano, e entra na mensalidade do cliente.'),
 ('E se o cliente quiser mudanças?', 'É para isso que serve a mensalidade. Mudar um preço ou um horário leva minutos.'),
]
def sites():
    cases = [('O café tem ótimas avaliações, mas o menu só existe numa fotografia antiga do Facebook.', 'Um menu digital com QR na mesa.', 'Muda-se o preço num minuto e o cliente vê tudo no telemóvel.'),
             ('O cabeleireiro só está no Instagram, e quem não usa redes sociais não o encontra.', 'Uma página com serviços, horário e WhatsApp.', 'Aparece no Google quando alguém pesquisa na zona.'),
             ('A oficina recebe chamadas a perguntar a morada e o horário, todos os dias.', 'Uma página de contactos com mapa.', 'Simples, rápida e paga todos os meses.')]
    myths = ''.join(f'<div class="myth"><p style="margin:0"><span class="lb">O que acontece hoje</span><b style="font-size:19px">{a}</b></p><div><span class="lb" style="color:var(--acc)">O que tu fazes</span><b>{b}</b><p>{c}</p></div></div>' for a, b, c in cases)
    bars = ''.join(f'<div class="bar"><span>{n} clientes</span><div><i style="width:{v/7.5:.0f}%"></i></div><b>{v} €/mês</b></div>' for n, v in [(5, 75), (10, 150), (20, 300), (50, 750)])
    cards = ''.join(card(p) for p in P if p['col'] == 'sites')
    body = f'''
<div class="w"><section class="hero"><div class="ey">Sites para negócios locais</div><h1 style="margin-top:14px">Há um negócio na tua rua <span class="it">à espera de um site.</span></h1><p class="sub">E podes ser tu a fazê-lo. Sem programar, sem pagar alojamento e sem sair da tua zona. Seis guias curtos levam-te da primeira página ao primeiro cliente.</p><div class="acts"><a class="btn p" href="#guias" data-go="guias">Ver os guias</a><a class="btn" href="/produto/amostra-sites/">Ler a amostra grátis</a></div><ul class="proof"><li>Ferramentas grátis</li><li>A IA escreve o código</li><li>Mensalidade todos os meses</li></ul></section></div>
<section class="blk alt"><div class="w"><div class="ey">A oportunidade</div><h2 class="h2">Toda a gente procura no Google. <span class="it">Muitos negócios não aparecem.</span></h2><div class="myths">{myths}</div></div></section>
<section class="blk"><div class="w"><div class="ey">As contas</div><h2 class="h2">O dinheiro está na <span class="it">mensalidade.</span></h2><p class="lead" style="max-width:640px">Cobras a criação uma vez, entre 250 e 1.500 € conforme o site. Depois cobras uma mensalidade para o manteres no ar e atualizado.</p><div class="bars">{bars}</div><p class="note" style="margin-top:14px">Exemplo com 15 € por mês por cliente. São estimativas, não garantias: dependem de quanto prospetas e vendes. Para cobrar precisas de atividade aberta nas Finanças.</p></div></section>
<section class="blk alt"><div class="w"><div class="ey">O percurso</div><h2 class="h2">Do zero ao primeiro cliente, <span class="it">em 5 etapas</span></h2><div class="steps">
 <div><b>Perceber</b><p>O ebook mostra o negócio, as ferramentas e quanto cobrar.</p></div>
 <div><b>Construir</b><p>Os prompts e o Guia de construção põem o site no ar.</p></div>
 <div><b>Encontrar clientes</b><p>A Prospeção mostra onde estão e o que lhes dizer.</p></div>
 <div><b>Vender</b><p>O Kit de venda dá-te pacotes, proposta e respostas.</p></div>
 <div><b>Entregar bem</b><p>A Verificação Final garante segurança, Google e lei.</p></div>
</div></div></section>
<section class="blk" id="guias"><div class="w"><div class="ey">Os guias</div><h2 class="h2">Compra só o que precisas, <span class="it">ou leva tudo.</span></h2><div class="grid">{pack_card()}{cards}</div></div></section>
<section class="blk alt"><div class="w">{faq(SITES_FAQ, 'Perguntas sobre os sites')}</div></section>'''
    page('/sites/', 'Criar e vender sites sem saber programar | Dani.digital_', 'Aprende a criar sites com IA, pô-los online grátis e vendê-los a negócios da tua zona, com mensalidade. Guias em português de Portugal.', body, '/sites/', {"@context": "https://schema.org", **faq_ld(SITES_FAQ)})

# ---------------- PRODUTOS ----------------
PROD_FAQ = [
 ('Preciso de ser especialista em alguma coisa?', 'Não. Basta saberes um pouco mais do que quem está a começar. Receitas, organização, um ofício ou uma experiência tua já servem.'),
 ('Onde vendo depois os meus produtos?', 'Os guias mostram opções gratuitas ou quase, para começares sem custos fixos.'),
 ('Por onde começo se não tenho ideia nenhuma?', 'Pela Fase 0 e pelas 20 Ideias, as duas grátis.'),
]
def produtos():
    keys = ''.join(f'<div><span>{i+1}</span><b>{t}</b><p>{d}</p></div>' for i, (t, d) in enumerate([('Persona', 'Para quem é, com nome e rotina.'), ('Problema', 'O que essa pessoa já está a pesquisar.'), ('Produto', 'O formato mais simples que resolve.'), ('Promessa', 'O resultado, dito numa frase.'), ('Progresso', 'O passo seguinte que a pessoa vai querer.')]))
    cards = ''.join(card(p) for p in P if p['col'] == 'produtos')
    body = f'''
<div class="w"><section class="hero"><div class="ey">Produtos digitais</div><h1 style="margin-top:14px">Transforma o que sabes <span class="it">num produto que se vende sem ti.</span></h1><p class="sub">Um ebook, um guia, uma ferramenta. Crias uma vez e vendes as vezes que quiseres. O segredo está em criar o que as pessoas já procuram.</p><div class="acts"><a class="btn p" href="/produto/fase-0/">Começar pela Fase 0, grátis</a><a class="btn" href="#lista" data-go="lista">Ver os produtos</a></div><ul class="proof"><li>Sem stock</li><li>Sem horários</li><li>Começas com o que já sabes</li></ul></section></div>
<section class="blk alt"><div class="w nw story"><div class="ey">O erro mais comum</div><h2 class="h2">Passar meses a criar algo <span class="it">que ninguém procura.</span></h2><div class="tale"><p>A maioria das pessoas tem uma ideia, <b>fecha-se a criar</b> durante semanas e só no fim tenta vender. Quando ninguém compra, acha que o problema é ela.</p><p>Não é. O problema é a ordem. Primeiro descobres <b>o que já estão a pesquisar</b>, depois crias para essas pessoas.</p></div></div></section>
<section class="blk"><div class="w"><div class="ey">O método Código Inverso</div><h2 class="h2">Cinco chaves, <span class="it">pela ordem certa</span></h2><div class="keys">{keys}</div></div></section>
<section class="blk alt"><div class="w"><div class="ey">O percurso</div><h2 class="h2">Da ideia ao <span class="it">primeiro produto à venda</span></h2><div class="steps">
 <div><b>Descobrir</b><p>A Fase 0 e as ideias mostram onde há procura.</p></div>
 <div><b>Escolher o formato</b><p>Os 7 Tipos ajudam-te a decidir.</p></div>
 <div><b>Pôr preço</b><p>A Calculadora dá-te o preço justo.</p></div>
 <div><b>Lançar</b><p>O ebook em 48h leva-te até à venda.</p></div>
</div></div></section>
<section class="blk" id="lista"><div class="w"><div class="ey">Os produtos</div><h2 class="h2">Escolhe por onde começar</h2><div class="grid">{cards}</div></div></section>
<section class="blk alt"><div class="w">{faq(PROD_FAQ, 'Perguntas sobre os produtos')}</div></section>'''
    page('/produtos/', 'Criar produtos digitais e infoprodutos | Dani.digital_', 'Descobre o que as pessoas já procuram, escolhe o formato, define o preço e lança o teu primeiro produto digital. Método Código Inverso.', body, '/produtos/', {"@context": "https://schema.org", **faq_ld(PROD_FAQ)})

# ---------------- CLUBE ----------------
CLUBE_FAQ = [
 ('Como cancelo?', 'Na tua área, com um botão. O acesso continua até ao fim do período que já pagaste e não voltas a ser cobrado.'),
 ('E se não gostar nos primeiros dias?', 'Nos primeiros 14 dias após a adesão podes desistir e recebes o valor de volta, descontados os dias que usaste. Vê os <a href="/termos/">Termos</a>.'),
 ('Preciso de ter comprado algum guia?', 'Não. Mas quem já comprou paga só 4,90 € no 1.º mês.'),
]
def clube():
    keys = ''.join(f'<div><span>{i+1}</span><b>{t}</b><p>{d}</p></div>' for i, (t, d) in enumerate([('# geral', 'Conversa livre com quem está no mesmo caminho.'), ('# dúvidas', 'Perguntas sobre os guias, respondidas no dia.'), ('# vitórias', 'Partilhas o que conseguiste e inspiras outros.'), ('# anúncios', 'Novidades e conteúdos novos, só da Dani.')]))
    body = f'''
<div class="w"><section class="hero"><div class="ey">O Clube Dani.digital_</div><h1 style="margin-top:14px">Ninguém devia construir <span class="it">sem companhia.</span></h1><p class="sub">Os guias dão-te o caminho. O Clube dá-te as pessoas: um chat em tempo real onde tiras dúvidas, mostras o que fizeste e ganhas coragem para o passo seguinte.</p><div class="acts"><a class="btn p" href="#planos" data-go="planos">Ver os planos</a><a class="btn" href="#dentro" data-go="dentro">O que há lá dentro</a></div><ul class="proof"><li>Chat em tempo real</li><li>A Dani responde</li><li>Cancelas quando quiseres</li></ul></section></div>
<section class="blk alt"><div class="w nw story"><div class="ey">Porque existe</div><h2 class="h2">A maioria não desiste por falta de capacidade.</h2><div class="tale"><p>Desiste porque fica <b>presa num pormenor</b> e não tem a quem perguntar. Um botão que não aparece, uma mensagem a um cliente, um preço que não sabe dizer.</p><p>No Clube, essa dúvida <b>resolve-se no próprio dia</b>, e vês outras pessoas a conseguir.</p></div></div></section>
<section class="blk" id="dentro"><div class="w"><div class="ey">Lá dentro</div><h2 class="h2">Quatro canais, <span class="it">um objetivo</span></h2><div class="keys">{keys}</div></div></section>
<section class="blk alt" id="planos"><div class="w"><div class="ey">Planos</div><h2 class="h2">Entra hoje. <span class="it">Sai quando quiseres.</span></h2><div class="member-box" id="membro" hidden><b>Já fazes parte do Clube.</b><p class="note" style="margin:6px 0 0">A sala está à tua espera.</p><a class="btn p" href="/clube/sala/" style="margin-top:12px">Entrar na sala</a></div><div class="join" id="aderir"><label class="cons"><input type="checkbox" class="ci-sub"><span>Quero começar já. Sei que, se desistir nos primeiros 14 dias, pago apenas os dias em que tive acesso.</span></label><div class="plans"><div class="plan"><b>Mensal</b><div class="n">9,90 €</div><span class="note">por mês</span><button class="btn" type="button" data-sub="mensal" disabled>Entrar no Clube</button></div><div class="plan hi"><span class="tag">Mais escolhido</span><b>Anual</b><div class="n">79 €</div><span class="note">por ano, equivale a 6,58 € por mês</span><button class="btn p" type="button" data-sub="anual" disabled>Entrar no Clube</button></div><div class="plan"><b>Já tens um guia?</b><div class="n">4,90 €</div><span class="note">no 1.º mês, depois 9,90 € por mês</span><button class="btn" type="button" data-sub="oferta" disabled>Usar a oferta</button></div></div><p class="note" style="margin-top:14px">Pagas no início de cada período, com cartão, Apple Pay, Google Pay, PayPal ou Revolut Pay. Se cancelares, manténs o acesso até ao fim do período pago e não há nova cobrança. Preços finais, isentos de IVA ao abrigo do artigo 53.º do CIVA.</p></div></div></section>
<section class="blk"><div class="w">{faq(CLUBE_FAQ, 'Perguntas sobre o Clube')}</div></section>'''
    page('/clube/', 'Clube Dani.digital_ | Comunidade para criar e vender online', 'Comunidade com chat em tempo real para tirar dúvidas, partilhar vitórias e avançar a criar sites e produtos digitais. Mensal ou anual.', body, '/clube/', {"@context": "https://schema.org", **faq_ld(CLUBE_FAQ)})

# ---------------- PRODUTO ----------------
def produto(p):
    s = p['slug']; c = CP.get(s, {'hook': p['title'], 'pain': p['sub'], 'who': []})
    bonus = ''
    if p['bonus']:
        bonus = '<div class="inc"><b>Inclui os bónus</b><br>' + '<br>'.join(f'{e(BY[b]["title"])}, vendido a {eur(BY[b]["price"])}' for b in p['bonus']) + '</div>'
    if p['free']:
        side = f'<div class="buy"><div class="price" style="color:var(--acc)">Grátis</div><p class="note" style="margin:0">Cria a tua conta com o email para ler. Sem palavra-passe, sem cartão.</p><a class="btn p" href="/entrar/?depois=/ler/?p={s}">Entrar e ler grátis</a></div>'
        cta = f'<a class="btn p" data-cta href="/entrar/?depois=/ler/?p={s}">Ler grátis</a>'
    else:
        side = buy_box(s, p['price'], 'Pagamento único', bonus)
        if s in PACK['items']:
            side = side[:-6] + f'<a class="in-pack" href="/produto/{PACK["slug"]}/">Também está no <b>Pacote completo</b>: todos os guias de sites e os bónus por {eur(PACK["price"])}, em vez de {eur(SEP_TOTAL)} em separado. Ver o pacote</a></div>'
        cta = f'<a class="btn p" data-cta href="#comprar" data-go="comprar">Quero por {eur(p["price"])}</a>'
    owned = f'<div class="owned-box"><b>Já é teu</b><p class="note" style="margin:0">Abre quando quiseres, no telemóvel ou no computador.</p><a class="btn p" href="/ler/?p={s}">Abrir o guia</a></div>'
    sub = '' if c['hook'].startswith(p['sub'][:20]) else f'<p class="sub">{e(p["sub"])}</p>'
    steps = ''.join(f'<div><b>{e(l)}</b></div>' for l in p['learn'])
    who = ''.join(f'<div class="myth" style="grid-template-columns:1fr"><b style="font-size:19px">✓ {e(w)}</b></div>' for w in c['who'])
    rel = ''.join([card(x) for x in P if x['col'] == p['col'] and x['slug'] != s][:3])
    pack_hint = f'<p class="note" style="margin-top:18px">Queres vários guias? O <a href="/produto/pacote-sites/">pacote completo</a> traz os 6 por {eur(PACK["price"])}.</p>' if p['col'] == 'sites' and not p['free'] else ''
    body = f'''<div class="prodpage" data-product="{s}"><div class="w"><a href="/{p['col']}/" class="back" style="display:inline-block;margin-top:28px">← {COL[p['col']]}</a>
<section class="hero" style="padding-top:28px"><div class="ey">{e(p['title'])}</div><h1 style="margin-top:12px">{e(c['hook'])}</h1>{sub}<div class="acts">{cta}<a class="btn" href="#dentro" data-go="dentro">Ver o que inclui</a></div><ul class="proof"><li>{'Sem cartão' if p['free'] else 'Pagamento único'}</li><li>Feito para o telemóvel</li><li>Atualizações incluídas</li></ul></section></div>
<section class="blk alt"><div class="w nw story"><div class="ey">Porque existe este guia</div><p class="pull" style="margin-top:18px">{e(c['pain'])}</p></div></section>
<section class="blk" id="dentro"><div class="w"><div class="ey">O que vais encontrar</div><h2 class="h2">Tudo o que precisas, <span class="it">sem palavras difíceis</span></h2><div class="steps">{steps}</div></div></section>
<section class="blk alt"><div class="w"><div class="ey">É para ti se</div><h2 class="h2">Foi escrito a pensar em ti</h2><div class="myths">{who}</div></div></section>
<section class="blk" id="comprar"><div class="w"><div class="prod" style="padding-block:0"><div><div class="ey">{'Começa agora' if p['free'] else 'A oferta'}</div><h2 class="h2">{'Lê grátis, hoje mesmo.' if p['free'] else 'Um pequeno investimento, que fica teu.'}</h2><p class="lead">Compras uma vez e é teu para sempre. Abre logo na tua área, no telemóvel, e quando o atualizo recebes a nova versão sem pagar mais.</p>{pack_hint}</div><div class="r">{side}{owned}</div></div></div></section>
<section class="blk alt"><div class="w"><div class="ey">Também te pode interessar</div><div class="grid">{rel}</div></div></section></div>'''
    ld = {"@context": "https://schema.org", "@type": "Product", "name": p['title'], "description": c['pain'], "brand": {"@type": "Brand", "name": "Dani.digital_"},
          "offers": {"@type": "Offer", "price": f"{p['price']/100:.2f}", "priceCurrency": "EUR", "availability": "https://schema.org/InStock", "url": f"{SITE}/produto/{s}/"}}
    page(f'/produto/{s}/', f"{p['title']} | Dani.digital_", f"{c['hook']}. {p['sub']}"[:158], body, f"/{p['col']}/", ld)

def pacote():
    rows = ''.join(f'<li><a href="/produto/{i}/" style="flex:1">{e(BY[i]["title"])}</a><span class="note">{eur(BY[i]["price"]) if BY[i]["col"] == "sites" else "bónus"}</span></li>' for i in PACK['items'])
    side = buy_box(PACK['slug'], PACK['price'], f'Em separado: {eur(SEP_TOTAL)}')
    owned = f'<div class="owned-box"><b>Já é teu</b><p class="note" style="margin:0">Abre cada guia na lista.</p><a class="btn p" href="/ler/?p=sites-1-euro">Começar pelo ebook</a></div>'
    body = f'''<div class="prodpage" data-product="{PACK['slug']}"><div class="w"><div class="prod"><div><a href="/sites/" class="back">← Sites</a><div class="ey" style="margin-top:18px">Pacote</div><h1>{PACK['title']}</h1><p class="sub">Tudo o que precisas para criar, entregar e vender o teu primeiro site, de uma vez e mais barato.</p><div class="learn"><h2>O que inclui</h2><ul>{rows}</ul></div></div><div class="r">{side}{owned}</div></div></div></div>'''
    page(f"/produto/{PACK['slug']}/", f"{PACK['title']} | Dani.digital_", 'Os 6 guias para criar, entregar e vender sites a negócios locais, mais 2 bónus, por 19 €.', body, '/sites/',
         {"@context": "https://schema.org", "@type": "Product", "name": PACK['title'], "offers": {"@type": "Offer", "price": "19.00", "priceCurrency": "EUR"}})

# ---------------- BLOGUE ----------------

ART_NEXT_STEP = {
    'Sites': ('/produto/sites-1-euro/', 'Conhecer o ebook Sites de 1 €', 'O caminho completo para criar sites simples e vendê-los a negócios da tua zona.'),
    'Produtos': ('/produto/fase-0/', 'Ver as aulas grátis da Fase 0', 'Descobre o que as pessoas já procuram antes de criares o teu primeiro produto.'),
    'Rendimento extra': ('/produtos/', 'Ver os guias', 'Escolhe por onde começar: sites para negócios ou produtos digitais.'),
}
def end_box(a):
    pub = [x for x in A if x.get('body')]
    i = next((k for k, x in enumerate(pub) if x['slug'] == a['slug']), 0)
    nxt = pub[(i + 1) % len(pub)] if len(pub) > 1 else None
    href, label, txt = ART_NEXT_STEP.get(a['cat'], ART_NEXT_STEP['Rendimento extra'])
    nxt_html = f'<a class="next-art" href="/blogue/{nxt["slug"]}/"><span class="ey">Próximo artigo</span><b>{e(nxt["t"])}</b><span class="note">{e(nxt["d"])}</span></a>' if nxt else ''
    return f'''<div class="cta-box"><b>E agora?</b><p>{e(txt)}</p><div class="acts"><a class="btn p" href="{href}">{label}</a><a class="btn" href="/#quiz" data-quiz-new hidden>Fazer o questionário</a><a class="btn" href="/#quiz" data-quiz-done hidden>Ver o meu caminho</a></div></div>{nxt_html}'''

def blogue():
    items = []
    for a in A:
        inner = f'<div class="row"><span class="st">{e(a["cat"])}</span><span class="st">{a["min"]} min</span></div><h3>{e(a["t"])}</h3><p>{e(a["d"])}</p>'
        if a.get('body'):
            items.append(f'<a class="card" href="/blogue/{a["slug"]}/">{inner}<div class="row"><span></span><span class="go2">Ler artigo <span>→</span></span></div></a>')
        else:
            items.append(f'<div class="card" style="opacity:.6">{inner}<div class="row"><span></span><span class="st">Em breve</span></div></div>')
    body = f'<div class="w page"><div class="ey">Blogue</div><h1>Aprende de graça, <span class="it">um artigo de cada vez</span></h1><p class="lead" style="max-width:640px">Guias curtos sobre sites, produtos digitais e rendimento extra online, em português de Portugal.</p><div class="grid">{"".join(items)}</div></div>'
    page('/blogue/', 'Blogue | Sites, produtos digitais e rendimento extra | Dani.digital_', 'Artigos práticos sobre criar sites sem programar, produtos digitais e rendimento extra online, em português de Portugal.', body, '/blogue/')
    today = datetime.date.today().isoformat()
    for a in A:
        if not a.get('body'):
            continue
        body = a['body'].replace('href="#p-', 'href="/produto/').replace('"#p-', '"/produto/')
        import re
        body = re.sub(r'href="/produto/([a-z0-9-]+)"', r'href="/produto/\1/"', body)
        art = f'''<div class="w"><article class="read"><a href="/blogue/" class="back">← Blogue</a><div class="ey" style="margin-top:18px">{e(a["cat"])} · {a["min"]} min de leitura</div><h1>{e(a["t"])}</h1><p class="note" style="font-size:18px">{e(a["d"])}</p><div class="author"><img src="/img/dani.jpg" alt="" width="40" height="40"><span><b>Dani</b> · Dani.digital_</span></div><div class="ct">{body}</div>{end_box(a)}</article></div>'''
        art_ld = {"@type": "Article", "headline": a['t'], "description": a['d'], "inLanguage": "pt-PT", "author": {"@type": "Person", "name": "Dani"}, "publisher": {"@type": "Organization", "name": "Dani.digital_"}, "datePublished": today, "mainEntityOfPage": f"{SITE}/blogue/{a['slug']}/"}
        graph = [art_ld]
        fq = a['body'].split('<h2>Perguntas frequentes</h2>')
        if len(fq) > 1:
            part = fq[1].split('<h2>')[0]
            qs = re.findall(r'<h3>(.*?)</h3>\s*<p>(.*?)</p>', part, re.S)
            strip = lambda t: re.sub(r'<[^>]+>', '', t).strip()
            if qs:
                graph.append({"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": strip(q), "acceptedAnswer": {"@type": "Answer", "text": strip(r)}} for q, r in qs]})
        ld = {"@context": "https://schema.org", "@graph": graph}
        page(f'/blogue/{a["slug"]}/', f'{a["t"]} | Dani.digital_', a['d'], art, '/blogue/', ld)

# ---------------- LEGAIS ----------------
def legal(path, title, desc, body):
    page(path, f'{title} | Dani.digital_', desc, f'<div class="w"><article class="read legal"><a href="/" class="back">← Início</a><h1>{title}</h1><p class="note">Última atualização: [data]. Modelo a rever por um jurista antes de abrir as vendas.</p><div class="ct">{body}</div></article></div>', '/')

def legais():
    legal('/termos/', 'Termos e condições', 'Termos e condições de compra dos produtos digitais e da subscrição do Clube Dani.digital_.', '''
<h2>1. Quem somos</h2><p>Este site é gerido por [Nome completo], [NIF], com morada em [morada], email [email de contacto]. Referido abaixo como "Dani.digital_".</p>
<h2>2. O que vendemos</h2><p>Conteúdos digitais (guias e ferramentas) com acesso online na área de cliente, e uma subscrição de acesso à comunidade (Clube). Os preços indicados são finais, [com IVA incluído / isentos de IVA ao abrigo do artigo 53.º do CIVA, conforme o regime aplicável].</p>
<h2>3. Conta e acesso</h2><p>A conta cria-se com o email. O acesso aos produtos comprados é pessoal e não pode ser partilhado, revendido ou copiado.</p>
<h2>4. Pagamentos</h2><p>Os pagamentos são processados pela Stripe. Não guardamos dados de cartões.</p>
<h2>5. Direito de livre resolução: guias e ferramentas</h2><p>Nos contratos à distância tens, em regra, 14 dias para desistir. Nos conteúdos digitais sem suporte material, esse direito deixa de existir quando, antes da compra, dás o teu consentimento expresso para o acesso imediato e reconheces que perdes o direito de livre resolução. Enviamos confirmação por email.</p>
<h2>6. Clube: subscrição, cancelamento e desistência</h2><p>A subscrição é paga no início de cada período e renova automaticamente até cancelares. Podes cancelar a qualquer momento na tua área: o acesso mantém-se até ao fim do período pago, sem reembolso desse período. Nos primeiros 14 dias após a adesão podes exercer o direito de livre resolução; como pediste o início imediato, devolvemos o valor pago descontando a parte proporcional ao período já usado.</p>
<h2>7. Regras da comunidade</h2><p>Sem spam, ofensas, partilha de dados de terceiros ou autopromoção não autorizada. Podemos apagar mensagens e suspender contas que não cumpram estas regras.</p>
<h2>8. Resultados</h2><p>Os exemplos de preços e rendimentos são ilustrativos. Não garantimos resultados, que dependem de cada pessoa.</p>
<h2>9. Propriedade intelectual</h2><p>Todos os conteúdos pertencem à Dani.digital_ e estão protegidos por direitos de autor.</p>
<h2>10. Reclamações e litígios</h2><p>Podes reclamar no <a href="https://www.livroreclamacoes.pt">Livro de Reclamações Eletrónico</a>. Em caso de litígio, podes recorrer a uma entidade de resolução alternativa de litígios de consumo, como [entidade competente]. Mais informação em consumidor.gov.pt.</p>
<h2>11. Lei aplicável</h2><p>Lei portuguesa.</p>''')
    legal('/privacidade/', 'Política de privacidade', 'Como a Dani.digital_ recolhe, usa e protege os teus dados pessoais.', '''
<h2>Responsável pelos dados</h2><p>[Nome completo], [NIF], [morada], [email].</p>
<h2>Que dados recolhemos</h2><p>Email e, se o indicares, nome; produtos comprados e data do consentimento; mensagens que escreves no Clube; dados técnicos mínimos para o site funcionar. Os dados de pagamento ficam na Stripe.</p>
<h2>Para que os usamos</h2><p>Dar-te acesso à conta e aos produtos (execução do contrato), enviar emails sobre compras (execução do contrato), cumprir obrigações fiscais (obrigação legal) e, só se aceitares, enviar novidades (consentimento).</p>
<h2>Com quem partilhamos</h2><p>Prestadores que nos ajudam a funcionar: Supabase (base de dados, região da UE), Stripe (pagamentos), Resend (emails) e Cloudflare (alojamento). Alguns podem tratar dados fora da UE com as garantias previstas no RGPD.</p>
<h2>Durante quanto tempo</h2><p>Enquanto tiveres conta, e depois o tempo exigido pela lei fiscal para os dados de faturação.</p>
<h2>Os teus direitos</h2><p>Aceder, corrigir, apagar, limitar, opor-te e levar os teus dados. Escreve para [email]. Podes também apresentar queixa à CNPD (cnpd.pt).</p>''')
    legal('/cookies/', 'Política de cookies', 'Que cookies usa o site Dani.digital_ e para quê.', '''
<h2>O que são</h2><p>Pequenos ficheiros guardados no teu navegador.</p>
<h2>Que cookies usamos</h2><p>Apenas os essenciais: manter a tua sessão iniciada e lembrar que já fizeste o questionário. Não usamos cookies de publicidade nem de análise.</p>
<h2>Se isto mudar</h2><p>Se um dia usarmos cookies de análise, pedimos o teu consentimento antes, com a opção de recusar.</p>
<h2>Como apagar</h2><p>Nas definições do teu navegador podes apagar os cookies a qualquer momento. Se apagares os essenciais, terás de entrar outra vez.</p>''')

# ---------------- ÁREA (entrar, ler) ----------------
def area():
    page('/entrar/', 'Entrar | Dani.digital_', 'Entra na tua área com o teu email, sem palavra-passe.', '''<div class="w"><div class="box"><div class="ey">A tua área</div><h1 style="margin-top:8px">Entrar</h1><p class="note" style="margin:10px 0 0;font-size:16px">Sem palavra-passe. Escreve o teu email e enviamos-te um link para entrares.</p><form id="login" novalidate><label for="email">Email</label><input id="email" name="email" type="email" autocomplete="email" required placeholder="o.teu@email.pt"><button class="btn p" type="submit" style="width:100%;margin-top:16px">Enviar link de entrada</button></form><div id="msg" class="msg" role="status" aria-live="polite"></div><p class="note" style="margin-top:18px">Se é a primeira vez, a tua conta é criada automaticamente. Ao entrar aceitas os <a href="/termos/">Termos</a> e a <a href="/privacidade/">Política de Privacidade</a>.</p></div></div>''', '/', noindex=True)
    page('/obrigado/', 'Obrigada pela compra | Dani.digital_', 'Pagamento recebido.', '''<div class="w"><div class="box" id="thanks" style="max-width:640px"><div class="ey">Pagamento</div><h1 style="margin-top:8px">Obrigada pela <span class="it">tua compra</span></h1><p class="note" id="tmsg" style="font-size:17px;margin-top:12px">A confirmar o pagamento. Demora só uns segundos…</p><div class="acts" id="tact" style="margin-top:18px"></div><p class="note" style="margin-top:18px;font-size:14px">Recebes o recibo do pagamento por email. Se pagaste por referência Multibanco, o acesso abre assim que o pagamento for feito.</p></div></div>''', '/', noindex=True)
    page('/clube/sala/', 'Sala do Clube | Dani.digital_', 'A sala do Clube Dani.digital_.', '''<div class="w"><div id="sala" class="sala"><div class="empty">A carregar…</div></div></div>''', '/clube/', noindex=True)
    page('/conta/', 'A minha conta | Dani.digital_', 'A tua conta Dani.digital_.', '''<div class="w"><div id="conta" class="conta"><div class="empty">A carregar…</div></div></div>''', '/', noindex=True)
    guide_head = '<link href="https://fonts.googleapis.com/css2?family=Caveat:wght@700&display=swap" rel="stylesheet"><link rel="stylesheet" href="/assets/guide.css?v=' + ver('guide.css') + '">'
    page('/ler/', 'A tua leitura | Dani.digital_', 'Os teus guias Dani.digital_.', '<div class="w"><article class="read" id="reader"><div class="empty">A carregar…</div></article></div>', '/', noindex=True, extra_head=guide_head)
    page('/admin/', 'Administração | Dani.digital_', 'Área de administração.', '''<div class="w"><div class="box" style="max-width:640px"><div class="ey">Só para a Dani</div><h1 style="margin-top:8px">Conteúdo dos guias</h1><p class="note" style="font-size:15px;margin-top:10px">Escolhe os ficheiros .html dos guias. Cada ficheiro tem o nome do produto, por exemplo sites-1-euro.html. O texto vai direto para a base de dados e nunca fica público.</p><label for="files">Ficheiros dos guias</label><input id="files" type="file" accept=".html,text/html" multiple style="font-size:16px;margin-top:6px"><button class="btn p" id="up" type="button" style="width:100%;margin-top:16px">Enviar para o site</button><div id="amsg" class="msg" role="status" aria-live="polite"></div><ul id="alist" class="note" style="font-size:14px;margin-top:14px;padding-left:18px"></ul></div></div>''', '/', noindex=True)

def extras():
    open(os.path.join(ROOT, 'robots.txt'), 'w').write(f'User-agent: *\nAllow: /\nDisallow: /ler/\nDisallow: /entrar/\nDisallow: /admin/\nDisallow: /obrigado/\nDisallow: /clube/sala/\nDisallow: /conta/\nSitemap: {SITE}/sitemap.xml\n')
    today = datetime.date.today().isoformat()
    urls = ''.join(f'<url><loc>{SITE}{p}</loc><lastmod>{today}</lastmod></url>' for p in PAGES)
    open(os.path.join(ROOT, 'sitemap.xml'), 'w').write(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{urls}</urlset>\n')
    page('/404.html', 'Página não encontrada | Dani.digital_', 'Esta página não existe.', '<div class="w page"><h1>Esta página <span class="it">não existe.</span></h1><p class="lead">Pode ter mudado de sítio. Volta ao início e encontra o que procuras.</p><div class="acts"><a class="btn p" href="/">Ir para o início</a><a class="btn" href="/blogue/">Ler o blogue</a></div></div>', '/', noindex=True)

def llms():
    prod = lambda col: '\n'.join(f"- [{p['title']}]({SITE}/produto/{p['slug']}/): {p['sub']} Preço: {'grátis' if p['free'] else eur(p['price'])}." for p in P if p['col'] == col)
    arts = '\n'.join(f"- [{a['t']}]({SITE}/blogue/{a['slug']}/): {a['d']}" for a in A if a.get('body'))
    txt = f"""# Dani.digital_

> Produtos digitais em português de Portugal para quem quer criar uma renda extra online sem saber programar: criar sites simples e vendê-los a negócios locais, e criar e vender infoprodutos. Os guias são lidos no próprio site, depois de comprados.

Criado pela Dani, da Dani.digital_. Ganhos apresentados no site são estimativas e não garantias. Para cobrar por serviços em Portugal é preciso ter atividade aberta nas Finanças.

## Secções principais

- [Início]({SITE}/): quem é a Dani e um questionário que indica por onde começar
- [Sites]({SITE}/sites/): aprender a criar sites de página única e vendê-los a negócios locais
- [Produtos]({SITE}/produtos/): guias para criar e vender produtos digitais
- [Clube]({SITE}/clube/): comunidade por subscrição mensal, com chat
- [Blogue]({SITE}/blogue/): artigos gratuitos

## Guias de sites

{prod('sites')}
- [{PACK['title']}]({SITE}/produto/{PACK['slug']}/): os guias de sites juntos com desconto. Preço: {eur(PACK['price'])}.

## Produtos digitais

{prod('produtos')}

## Artigos

{arts}

## Informação legal

- [Termos]({SITE}/termos/)
- [Privacidade]({SITE}/privacidade/)
- [Cookies]({SITE}/cookies/)
"""
    open(os.path.join(ROOT, 'llms.txt'), 'w', encoding='utf-8').write(txt)

def sql():
    q = lambda v: "'" + str(v).replace("'", "''") + "'"
    rows = ',\n'.join(f"  ({q(p['slug'])}, {q(p['title'])}, {q(p['sub'])}, {p['price']}, 'produto', {str(p['free']).lower()}, {i*10})" for i, p in enumerate(P))
    rows += f",\n  ({q(PACK['slug'])}, {q(PACK['title'])}, 'Os 6 guias e todos os bónus', {PACK['price']}, 'pacote', false, 5)"
    items = [(PACK['slug'], i) for i in PACK['items']] + [(p['slug'], b) for p in P for b in p['bonus']]
    its = ', '.join(f"({q(a)}, {q(b)})" for a, b in items)
    open(os.path.join(ROOT, 'supabase', '02_produtos.sql'), 'w', encoding='utf-8').write(f'''-- Gerado por tools/build.py: lista de produtos e preços.
-- Corre depois do 01_esquema.sql, e sempre que mudares produtos ou preços.
insert into public.products (slug, title, subtitle, price_cents, kind, is_free, sort) values
{rows}
on conflict (slug) do update set title = excluded.title, subtitle = excluded.subtitle,
  price_cents = excluded.price_cents, kind = excluded.kind, is_free = excluded.is_free, sort = excluded.sort;

delete from public.bundle_items;
insert into public.bundle_items (bundle_slug, product_slug) values {its};
''')

if __name__ == '__main__':
    sql()
    llms()
    home(); sites(); produtos(); clube()
    for p in P:
        produto(p)
    pacote(); blogue(); legais(); area(); extras()
    print(f'{len(PAGES)} páginas indexáveis geradas.')
