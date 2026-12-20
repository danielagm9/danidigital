// Dani.digital_: código partilhado por todas as páginas
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

const configured = SUPABASE_URL.startsWith('https://') && window.supabase;
const sb = configured ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, detectSessionInUrl: true } }) : null;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} }, del: (k) => { try { localStorage.removeItem(k); } catch {} } };

async function getUser() {
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  return data.session?.user ?? null;
}

// Produtos a que a pessoa tem acesso: grátis (com conta), comprados e incluídos em pacotes
async function ownedSlugs(user) {
  const set = new Set();
  if (!user || !sb) return set;
  const [{ data: prods }, { data: buys }, { data: items }] = await Promise.all([
    sb.from('products').select('slug,is_free'),
    sb.from('purchases').select('product_slug'),
    sb.from('bundle_items').select('bundle_slug,product_slug'),
  ]);
  (prods ?? []).filter((p) => p.is_free).forEach((p) => set.add(p.slug));
  for (const b of buys ?? []) {
    set.add(b.product_slug);
    for (const i of items ?? []) if (i.bundle_slug === b.product_slug) set.add(i.product_slug);
  }
  return set;
}

// ---------- rolar até uma secção ----------
function goTo(id) {
  const el = document.getElementById(id);
  if (!el) return false;
  const off = ($('.top')?.offsetHeight || 0) + 12;
  const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  scrollTo({ top: el.getBoundingClientRect().top + scrollY - off, behavior: smooth ? 'smooth' : 'auto' });
  setTimeout(() => { if (Math.abs(el.getBoundingClientRect().top - off) > 40) scrollTo(0, el.getBoundingClientRect().top + scrollY - off); }, 900);
  return true;
}

// ---------- animações ----------
function animate() {
  const els = $$('.ey,.h2,.lead,.hero h1,.hero .sub,.card,.path,.steps>div,.myth,.qpath li,.plan,.tale p,.faq details,.buy,.pack,.ctab>*,.keys>div,.bar');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const reveal = (e) => { e.classList.add('in'); setTimeout(() => { e.classList.remove('rv', 'in'); e.style.transitionDelay = ''; }, 1200); };
  const io = new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) { reveal(en.target); io.unobserve(en.target); } }), { rootMargin: '0px 0px -8% 0px' });
  els.forEach((e) => {
    e.classList.add('rv');
    const i = [...e.parentElement.children].indexOf(e);
    e.style.transitionDelay = Math.min(i, 5) * 70 + 'ms';
    if (e.getBoundingClientRect().top < innerHeight * 0.9) requestAnimationFrame(() => requestAnimationFrame(() => reveal(e)));
    else io.observe(e);
  });
  if (matchMedia('(hover: none)').matches) {
    const hot = new IntersectionObserver((es) => es.forEach((en) => en.target.classList.toggle('hot', en.isIntersecting)), { rootMargin: '-42% 0px -42% 0px' });
    $$('.card,.path,.qpath a').forEach((e) => hot.observe(e));
  }
}

// ---------- questionário ----------
function quiz(user) {
  const box = $('#quiz-box'), dataEl = $('#quiz-data');
  if (!box || !dataEl) return;
  if (user) { $('#quiz').hidden = true; return; }
  const D = JSON.parse(dataEl.textContent);
  let qi = 0, qa = [];
  try { const s = JSON.parse(store.get('dd_quiz') || 'null'); if (s?.done) { qa = s.a; qi = D.Q.length; } } catch {}
  const draw = () => {
    if (qi < D.Q.length) {
      const it = D.Q[qi];
      box.innerHTML = `<div class="ey">Descobre o teu caminho em 1 minuto</div><div class="qbar" aria-hidden="true"><span style="width:${(qi / D.Q.length) * 100}%"></span></div><div class="note">Pergunta ${qi + 1} de ${D.Q.length}</div><h2 class="h2" style="font-size:clamp(26px,3.4vw,38px)">${esc(it.q)}</h2><div class="qopts">${it.a.map((t, i) => `<button class="qo" type="button" data-qa="${i}">${esc(t)}</button>`).join('')}</div>${qi > 0 ? '<button class="qback" type="button" data-qb>← Voltar</button>' : ''}`;
    } else {
      const goal = qa[4] ?? 2, path = D.PATH[goal], novice = qa[1] === 0;
      const title = goal === 0 ? 'Vender sites a negócios da tua zona' : goal === 1 ? 'Criar os teus próprios produtos' : 'Experimentar os dois caminhos';
      const intro = novice ? 'Como estás a começar do zero, pus primeiro o que é grátis e mais simples.' : 'Este é o percurso que eu seguiria no teu lugar.';
      box.innerHTML = `<div class="ey">O teu caminho</div><h2 class="h2" style="font-size:clamp(28px,3.8vw,42px)">${title}</h2><p class="lead">${intro} Não precisas de comprar tudo: segue um passo de cada vez.</p><ol class="qpath">${path.map((k, i) => `<li><a href="/produto/${k}/"><span class="n">${i + 1}</span><span class="t"><b>${esc(D.P[k][0])}</b><small>${esc(D.WHY[k])}</small></span><span class="pr">${esc(D.P[k][1])}</span></a></li>`).join('')}</ol><div class="acts"><a class="btn p" href="/produto/${path[0]}/">Começar pelo passo 1</a><button class="btn" type="button" data-qr>Refazer o questionário</button></div>`;
    }
  };
  box.addEventListener('click', (e) => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.qa != null) { qa[qi] = +t.dataset.qa; qi++; if (qi >= D.Q.length) store.set('dd_quiz', JSON.stringify({ done: 1, a: qa })); }
    else if ('qb' in t.dataset) qi = Math.max(0, qi - 1);
    else if ('qr' in t.dataset) { qi = 0; qa = []; store.del('dd_quiz'); }
    else return;
    draw(); goTo('quiz');
  });
  draw();
}

// ---------- compra ----------
async function buy(slug, btn) {
  const user = await getUser();
  if (!user) { location.href = '/entrar/?depois=' + encodeURIComponent(location.pathname + '#comprar'); return; }
  btn.disabled = true;
  try {
    const { data: { session } } = await sb.auth.getSession();
    const r = await fetch('/api/checkout', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${session.access_token}` }, body: JSON.stringify({ slug, consent: true }) });
    if (r.status === 409) { alert('Já tens tudo o que este produto inclui. Encontra-o em A minha conta.'); location.href = '/conta/'; return; }
    if (!r.ok) throw new Error(r.status === 404 ? 'Os pagamentos abrem em breve.' : 'Não foi possível abrir o pagamento. Tenta de novo.');
    location.href = (await r.json()).url;
  } catch (err) { alert(err.message); btn.disabled = false; }
}

// ---------- entrar ----------
function loginForm() {
  const f = $('#login'); if (!f) return;
  const msg = $('#msg');
  const depois = new URLSearchParams(location.search).get('depois') || '/';
  const safe = depois.startsWith('/') && !depois.startsWith('//') ? depois : '/';
  const show = (t, ok) => { msg.className = 'msg ' + (ok ? 'ok' : 'err'); msg.textContent = t; };
  getUser().then((u) => { if (u) location.replace(safe); });
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = f.email.value.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return show('Esse email não parece válido.', false);
    if (!sb) return show('O site ainda não está ligado ao Supabase.', false);
    f.querySelector('button').disabled = true;
    const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + safe } });
    f.querySelector('button').disabled = false;
    show(error ? 'Não foi possível enviar o link. Tenta daqui a um minuto.' : 'Enviámos-te um link. Abre o teu email (vê também o spam) e carrega em "Entrar".', !error);
  });
}

// ---------- leitor ----------
async function reader(user) {
  const r = $('#reader'); if (!r) return;
  const slug = new URLSearchParams(location.search).get('p') || '';
  if (!sb) { r.innerHTML = '<div class="empty">O site ainda não está ligado ao Supabase.</div>'; return; }
  if (!user) { location.replace('/entrar/?depois=' + encodeURIComponent(location.pathname + location.search)); return; }
  const { data: p } = await sb.from('products').select('*').eq('slug', slug).maybeSingle();
  if (!p) { r.innerHTML = '<div class="empty">Este produto não existe.</div>'; return; }
  document.title = p.title + ' | Dani.digital_';
  const { data: c } = await sb.from('product_content').select('body_html').eq('product_slug', slug).maybeSingle();
  if (!c) {
    const { data: ok } = await sb.rpc('has_access', { p_slug: slug });
    const msg = ok
      ? 'Este guia já é teu e está a ser preparado. Assim que estiver pronto, aparece aqui. Vais receber um email.'
      : `Ainda não tens acesso a este guia. <a href="/produto/${esc(slug)}/#comprar">Desbloquear</a>`;
    r.innerHTML = `<a href="/produto/${esc(slug)}/" class="back">← ${esc(p.title)}</a><h1>${esc(p.title)}</h1><div class="empty" style="margin-top:24px">${msg}</div>`;
    return;
  }
  r.innerHTML = `<a href="/produto/${esc(slug)}/" class="back">← Página do produto</a><div style="margin-top:18px"><span class="own">✓ Tens acesso</span></div><h1>${esc(p.title)}</h1><p class="note" style="font-size:18px">${esc(p.subtitle || '')}</p><nav class="toc" id="toc" aria-label="Secções"></nav><div class="ct" id="ct"></div>`;
  $('#ct').innerHTML = c.body_html; // conteúdo escrito pela Dani, guardado na base de dados
  const hs = $$('#ct h2');
  hs.forEach((h, i) => { h.id = 's' + i; });
  if (!hs.length) $('#toc').remove();
  else {
    const toc = $('#toc'), N = hs.length;
    toc.innerHTML = `<div class="toc-btn" aria-live="polite"><span class="n">1/${N}</span><span class="t"></span></div><i class="bar"></i>`;
    const btn = $('.toc-btn', toc), bar = $('.bar', toc);
    const hd = $('header.top') || $('.top');
    const H = () => (hd ? hd.getBoundingClientRect().height : 66);
    const fit = () => { toc.style.top = Math.round(H()) + 'px'; $$('#ct h2').forEach((h) => { h.style.scrollMarginTop = (H() + 70) + 'px'; }); };
    fit(); addEventListener('resize', fit);
    let cur = -1;
    const spy = () => {
      const lim = H() + toc.offsetHeight + 20;
      const ct = $('#ct').getBoundingClientRect();
      const span = Math.max(1, ct.height - (innerHeight - lim));
      const end = innerHeight + scrollY >= document.documentElement.scrollHeight - 4 || ct.bottom <= innerHeight;
      let k = 0;
      hs.forEach((h, i) => { if (h.getBoundingClientRect().top < lim) k = i; });
      if (end || hs[N - 1].getBoundingClientRect().top < innerHeight * 0.5) k = N - 1;
      const pc = end ? 100 : Math.min(100, Math.max(0, (lim - ct.top) / span * 100));
      if (pc >= 100 && !toc.dataset.done) {
        toc.dataset.done = '1';
        const ok = document.createElement('span'); ok.className = 'toc-ok'; ok.textContent = '✅'; ok.setAttribute('aria-label', 'Guia concluído'); ok.style.left = ($('.n', btn).offsetWidth - 14) + 'px';
        btn.append(ok); setTimeout(() => ok.remove(), 1800);
      } else if (pc < 95) delete toc.dataset.done;
      bar.style.width = pc + '%';
      saveProgress(slug, pc);
      $('.n', btn).style.setProperty('--p', pc + '%');
      if (k === cur) return; cur = k;
      $('.n', btn).textContent = `${k + 1}/${N}`; $('.t', btn).textContent = hs[k].textContent;
    };
    addEventListener('scroll', spy, { passive: true }); spy();
  }
  $$('#ct pre, #ct .g-mini-p, #ct .g-prompt').forEach((pre) => { const b = document.createElement('button'); b.className = 'btn'; b.type = 'button'; b.textContent = 'Copiar'; b.style.marginTop = '8px'; b.onclick = () => navigator.clipboard?.writeText(pre.textContent).then(() => { b.textContent = 'Copiado'; }); pre.after(b); });
}


// ---------- obrigado (depois do pagamento) ----------
async function thanks(user) {
  const box = $('#thanks'); if (!box) return;
  const slug = new URLSearchParams(location.search).get('p') || '';
  const msg = $('#tmsg'), act = $('#tact');
  if (!user) { msg.textContent = 'Entra com o email que usaste na compra para abrir o teu guia.'; act.innerHTML = `<a class="btn p" href="/entrar/?depois=${encodeURIComponent('/ler/?p=' + slug)}">Entrar</a>`; return; }
  for (let i = 0; i < 12; i++) {
    const { data: ok } = await sb.rpc('has_access', { p_slug: slug });
    if (ok) {
      msg.textContent = 'Está tudo pronto. O teu acesso já está ativo.';
      act.innerHTML = slug.startsWith('pacote') ? '<a class="btn p" href="/ler/?p=sites-1-euro">Começar pelo ebook</a><a class="btn" href="/sites/">Ver todos os guias</a>' : `<a class="btn p" href="/ler/?p=${encodeURIComponent(slug)}">Abrir agora</a>`;
      return;
    }
    await new Promise((r) => setTimeout(r, 2500));
  }
  msg.textContent = 'O pagamento ainda está a ser confirmado. Assim que ficar, o guia aparece na página do produto. Podes fechar esta página.';
  act.innerHTML = `<a class="btn" href="/produto/${encodeURIComponent(slug)}/">Ver o produto</a>`;
}

// ---------- Clube: aderir ----------
async function api(path, body) {
  const { data: { session } } = await sb.auth.getSession();
  const r = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${session?.access_token || ''}` }, body: JSON.stringify(body || {}) });
  let data = {}; try { data = await r.json(); } catch {}
  return { ok: r.ok, status: r.status, data };
}

async function subscribe(plan, btn) {
  const user = await getUser();
  if (!user) { location.href = '/entrar/?depois=' + encodeURIComponent('/clube/#planos'); return; }
  btn.disabled = true;
  const r = await api('/api/clube/checkout', { plan, consent: true });
  if (r.ok && r.data.url) { location.href = r.data.url; return; }
  const m = { ja_membro: 'Já fazes parte do Clube. Vou abrir a sala.', sem_compra: 'Esta oferta é para quem já comprou um guia. Escolhe o plano mensal ou anual.', not_configured: 'As adesões abrem em breve.' }[r.data.error] || 'Não foi possível abrir o pagamento. Tenta de novo.';
  alert(m);
  if (r.data.error === 'ja_membro') location.href = '/clube/sala/';
  btn.disabled = false;
}

async function clubePage(user) {
  const box = $('#aderir'); if (!box || !user || !sb) return;
  const { data } = await sb.from('subscriptions').select('status,current_period_end');
  const active = (data || []).some((x) => ['active', 'trialing', 'past_due'].includes(x.status) && (!x.current_period_end || Date.parse(x.current_period_end) > Date.now()));
  if (active) { box.hidden = true; $('#membro').hidden = false; }
}

// ---------- Clube: a sala ----------
const CHANS = [['geral', 'Geral'], ['duvidas', 'Dúvidas'], ['vitorias', 'Vitórias'], ['anuncios', 'Anúncios']];
const fmtDate = (iso) => new Date(iso).toLocaleDateString('pt-PT', { day: 'numeric', month: 'short', year: 'numeric' });
const fmtTime = (iso) => { const d = new Date(iso); const today = new Date().toDateString() === d.toDateString(); return today ? d.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('pt-PT', { day: 'numeric', month: 'short' }) + ', ' + d.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' }); };

async function sala(user) {
  const root = $('#sala'); if (!root) return;
  if (!user) { location.replace('/entrar/?depois=/clube/sala/'); return; }
  const [{ data: member }, { data: subs }, { data: admins }, { data: prof }] = await Promise.all([
    sb.rpc('is_member'),
    sb.from('subscriptions').select('*').order('created_at', { ascending: false }).limit(1),
    sb.rpc('club_admins'),
    sb.from('profiles').select('display_name').eq('user_id', user.id).maybeSingle(),
  ]);
  const welcome = new URLSearchParams(location.search).has('bemvindo');
  if (!member) {
    if (welcome) { root.innerHTML = '<div class="box"><h1>Quase lá</h1><p class="note" style="font-size:16px;margin-top:10px">A confirmar a tua adesão. Esta página atualiza sozinha.</p></div>'; setTimeout(() => location.reload(), 3000); return; }
    root.innerHTML = '<div class="box"><div class="ey">Clube Dani.digital_</div><h1 style="margin-top:8px">Ainda não tens <span class="it">subscrição ativa</span></h1><p class="note" style="font-size:16px;margin-top:10px">Escolhe um plano para entrares na sala e falares com a comunidade.</p><a class="btn p" href="/clube/#planos" style="margin-top:16px">Ver os planos</a></div>';
    return;
  }
  const adminSet = new Set(admins || []);
  const isAdmin = adminSet.has(user.id);
  if (!prof) return askName(root, user, () => sala(user));

  const sub = (subs || [])[0];
  let status = isAdmin && !sub ? 'Entras como administradora' : '';
  if (sub) status = sub.cancel_at_period_end ? `Termina a ${fmtDate(sub.current_period_end)}` : `${sub.plan === 'anual' ? 'Anual' : 'Mensal'} · renova a ${fmtDate(sub.current_period_end)}`;
  root.innerHTML = `
    <div class="substat"><span>${esc(status)}</span>${sub ? '<button type="button" id="sgo">Gerir subscrição</button>' : ''}</div>
    <div class="subpanel" id="spanel" hidden></div>
    <div class="chans" role="tablist">${CHANS.map(([k, n]) => `<button type="button" role="tab" data-ch="${k}">${n}</button>`).join('')}</div>
    <div class="chat"><div class="msgs" id="msgs" aria-live="polite"></div><div id="cbox"></div></div>
    <p class="rules">Regras: respeito acima de tudo, sem publicidade nem spam, sem partilhar dados pessoais de ninguém. Mensagens que não cumpram são apagadas. Usa "Denunciar" se vires algo que não devia estar aqui.</p>`;

  // barra dos canais fixa logo abaixo do menu principal
  const hd = $('header.top'), chans = $('.chans');
  const fit = () => { chans.style.top = Math.round(hd ? hd.getBoundingClientRect().height : 66) + 'px'; };
  fit(); addEventListener('resize', fit);

  // gerir subscrição
  $('#sgo')?.addEventListener('click', () => {
    const p = $('#spanel'); p.hidden = !p.hidden; if (p.hidden) return;
    p.innerHTML = sub.cancel_at_period_end
      ? `<b>A tua subscrição termina a ${fmtDate(sub.current_period_end)}.</b><div>Se mudares de ideias, podes continuar sem perder nada.</div><button class="btn p" type="button" id="sres">Continuar no Clube</button>`
      : `<b>Cancelar a subscrição</b><div>Manténs o acesso até ${fmtDate(sub.current_period_end)} e não voltas a ser cobrado. Se aderiste há menos de 14 dias e queres desistir com reembolso dos dias não usados, escreve para o email indicado nos <a href="/termos/">Termos</a>.</div><button class="btn" type="button" id="scan">Cancelar no fim do período</button>`;
    $('#sres')?.addEventListener('click', () => changeSub('/api/clube/retomar'));
    $('#scan')?.addEventListener('click', () => { if (confirm('Cancelar a subscrição? Manténs o acesso até ao fim do período pago.')) changeSub('/api/clube/cancelar'); });
  });
  async function changeSub(path) {
    const r = await api(path);
    if (r.ok) location.reload(); else alert('Não foi possível alterar a subscrição. Tenta de novo.');
  }

  // ---- estado do chat ----
  const names = new Map([[user.id, prof.display_name]]);
  const unread = new Set();
  const box = $('#msgs');
  let cur = store.get('dd_ch') || 'geral';
  if (!CHANS.some(([k]) => k === cur)) cur = 'geral';
  const duv = { mode: 'list', filter: 'abertas', id: null };

  async function loadNames(ids) {
    const miss = [...new Set(ids)].filter((i) => i && !names.has(i));
    if (!miss.length) return;
    const { data } = await sb.from('profiles').select('user_id,display_name').in('user_id', miss);
    (data || []).forEach((p) => names.set(p.user_id, p.display_name));
  }
  const who = (id) => `<b>${esc(names.get(id) || 'Membro')}</b>${adminSet.has(id) ? ' <span class="badge">Dani.digital_</span>' : ''}`;
  function acts(m) {
    if (m.deleted) return '';
    const mine = m.user_id === user.id;
    const a = [
      mine || isAdmin ? `<button type="button" data-del="${m.id}">Apagar</button>` : '',
      !mine && !adminSet.has(m.user_id) ? `<button type="button" data-rep="${m.id}">Denunciar</button>` : '',
      isAdmin && !mine && !adminSet.has(m.user_id) ? `<button type="button" data-ban="${m.user_id}">Bloquear</button>` : '',
    ].join('');
    return a ? `<div class="acts">${a}</div>` : '';
  }
  const row = (m) => `<div class="cm${m.user_id === user.id ? ' mine' : ''}" id="m${m.id}"><div class="h">${who(m.user_id)}<span>${fmtTime(m.created_at)}</span></div><div class="b${m.deleted ? ' del' : ''}">${m.deleted ? 'Mensagem apagada.' : esc(m.body)}</div>${acts(m)}</div>`;
  const atBottom = () => box.scrollHeight - box.scrollTop - box.clientHeight < 80;
  const toBottom = () => { box.scrollTop = box.scrollHeight; };
  const dot = (ch) => { const b = $(`.chans [data-ch="${ch}"]`); if (b && !b.querySelector('.dot')) b.insertAdjacentHTML('beforeend', '<i class="dot"></i>'); };

  function compose(placeholder, send) {
    const c = $('#cbox');
    if (!send) { c.innerHTML = `<div class="compose-note">${placeholder}</div>`; return; }
    c.innerHTML = `<form class="compose" id="cform"><textarea id="ctext" rows="1" maxlength="2000" placeholder="${placeholder}" aria-label="${placeholder}"></textarea><button class="btn p" type="submit">Enviar</button></form>`;
    const t = $('#ctext');
    t.addEventListener('input', () => { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 140) + 'px'; });
    $('#cform').addEventListener('submit', async (e) => {
      e.preventDefault();
      const body = t.value.trim(); if (!body) return;
      const b = e.target.querySelector('button'); b.disabled = true;
      const { error } = await send(body);
      b.disabled = false;
      if (error) { alert(String(error.message).includes('depressa') ? 'Estás a escrever muito depressa. Espera uns segundos.' : 'A mensagem não foi enviada. Tenta de novo.'); return; }
      t.value = ''; t.style.height = 'auto'; t.focus();
    });
  }

  // ---- canais normais ----
  async function openChannel(ch) {
    box.innerHTML = '<div class="chat-empty">A carregar…</div>';
    if (ch === 'anuncios' && !isAdmin) compose('Só a Dani escreve aqui. Fica atento às novidades.');
    else compose(ch === 'anuncios' ? 'Escreve um anúncio para todos' : 'Escreve uma mensagem', (body) => sb.from('messages').insert({ channel: ch, body }));
    const { data } = await sb.from('messages').select('*').eq('channel', ch).is('parent_id', null).order('created_at', { ascending: false }).limit(60);
    const list = (data || []).reverse();
    await loadNames(list.map((m) => m.user_id));
    if (cur !== ch) return;
    const empty = { geral: 'Ainda ninguém escreveu. Diz olá e conta o que estás a construir.', vitorias: 'Conseguiste um cliente, publicaste um site, fizeste uma venda? Partilha aqui.', anuncios: 'As novidades da Dani aparecem aqui.' }[ch];
    box.innerHTML = list.length ? list.map(row).join('') : `<div class="chat-empty">${empty}</div>`;
    toBottom();
  }

  // ---- dúvidas: lista ----
  async function duvList() {
    duv.mode = 'list'; duv.id = null;
    const open = duv.filter === 'abertas';
    box.innerHTML = `<div class="seg"><button type="button" data-f="abertas" class="${open ? 'on' : ''}">Abertas</button><button type="button" data-f="resolvidas" class="${open ? '' : 'on'}">Resolvidas ✅</button></div><div id="qlist"><div class="chat-empty">A carregar…</div></div>`;
    if (open) compose('Escreve a tua dúvida', (body) => sb.from('messages').insert({ channel: 'duvidas', body }));
    else compose('As dúvidas resolvidas ficam aqui para todos aprenderem com elas.');
    let q = sb.from('messages').select('*').eq('channel', 'duvidas').is('parent_id', null).eq('deleted', false);
    q = open ? q.is('resolved_at', null) : q.not('resolved_at', 'is', null);
    const { data: qs } = await q.order('created_at', { ascending: false }).limit(80);
    const ids = (qs || []).map((x) => x.id);
    const { data: reps } = ids.length ? await sb.from('messages').select('parent_id,created_at').in('parent_id', ids).eq('deleted', false) : { data: [] };
    const info = new Map(ids.map((i) => [i, { n: 0, last: null }]));
    (reps || []).forEach((r) => { const o = info.get(r.parent_id); o.n++; if (!o.last || r.created_at > o.last) o.last = r.created_at; });
    const list = (qs || []).map((x) => ({ ...x, n: info.get(x.id).n, last: info.get(x.id).last || x.created_at }));
    if (open) list.sort((a, b) => (b.last > a.last ? 1 : -1)); else list.sort((a, b) => (b.resolved_at > a.resolved_at ? 1 : -1));
    await loadNames(list.map((m) => m.user_id));
    if (cur !== 'duvidas' || duv.mode !== 'list') return;
    const el = $('#qlist');
    el.innerHTML = list.length ? list.map((m) => `<button type="button" class="q" data-q="${m.id}"><div class="h">${who(m.user_id)}<span>${fmtTime(m.created_at)}</span></div><div class="qb">${esc(m.body)}</div><div class="qm">${m.resolved_at ? '<span class="ok">✅ Resolvida</span>' : ''}${m.n ? `💬 ${m.n} ${m.n === 1 ? 'resposta' : 'respostas'} · ${fmtTime(m.last)}` : '<span class="new">Sem resposta ainda</span>'}</div></button>`).join('')
      : `<div class="chat-empty">${open ? 'Não há dúvidas em aberto. Tens alguma? Escreve-a em baixo.' : 'Ainda não há dúvidas resolvidas.'}</div>`;
    box.scrollTop = 0;
  }

  // ---- dúvidas: conversa de uma dúvida ----
  async function duvThread(id) {
    duv.mode = 'thread'; duv.id = id;
    box.innerHTML = '<div class="chat-empty">A carregar…</div>';
    const [{ data: q }, { data: reps }] = await Promise.all([
      sb.from('messages').select('*').eq('id', id).maybeSingle(),
      sb.from('messages').select('*').eq('parent_id', id).order('created_at', { ascending: true }).limit(200),
    ]);
    if (!q || q.deleted) { duvList(); return; }
    await loadNames([q.user_id, ...(reps || []).map((r) => r.user_id)]);
    if (cur !== 'duvidas' || duv.id !== id) return;
    const canResolve = q.user_id === user.id || isAdmin;
    const tool = canResolve ? (q.resolved_at ? `<button type="button" class="btn rs" data-res="0">Reabrir dúvida</button>` : `<button type="button" class="btn p rs" data-res="1">✅ Marcar como resolvida</button>`) : '';
    box.innerHTML = `<button type="button" class="backq" data-back>← Todas as dúvidas</button>
      <div class="qhead${q.resolved_at ? ' done' : ''}" id="m${q.id}"><div class="h">${who(q.user_id)}<span>${fmtTime(q.created_at)}</span>${q.resolved_at ? '<span class="ok">✅ Resolvida</span>' : ''}</div><div class="b">${esc(q.body)}</div>${acts(q)}${tool}</div>
      <div class="replies" id="reps">${(reps || []).length ? reps.map(row).join('') : '<div class="chat-empty small">Ainda sem respostas.</div>'}</div>`;
    if (q.resolved_at) compose('Esta dúvida está resolvida. Se precisares, reabre-a ou escreve uma nova.');
    else compose('Responde a esta dúvida', (body) => sb.from('messages').insert({ channel: 'duvidas', parent_id: id, body }));
    toBottom();
  }

  function render() {
    $$('.chans button').forEach((b) => { b.classList.toggle('on', b.dataset.ch === cur); b.setAttribute('aria-selected', b.dataset.ch === cur); });
    if (cur === 'duvidas') duvList(); else openChannel(cur);
  }
  function go(ch) {
    cur = ch; store.set('dd_ch', ch); unread.delete(ch);
    $(`.chans [data-ch="${ch}"] .dot`)?.remove();
    if (ch === 'duvidas') { duv.mode = 'list'; duv.filter = 'abertas'; }
    render();
  }
  $$('.chans button').forEach((b) => b.addEventListener('click', () => go(b.dataset.ch)));

  box.addEventListener('click', async (e) => {
    const t = e.target;
    const f = t.closest('[data-f]'); if (f) { duv.filter = f.dataset.f; duvList(); return; }
    const q = t.closest('[data-q]'); if (q) { duvThread(Number(q.dataset.q)); return; }
    if (t.closest('[data-back]')) { duvList(); return; }
    const rs = t.closest('[data-res]');
    if (rs) {
      const done = rs.dataset.res === '1';
      const { error } = await sb.from('messages').update({ resolved_at: done ? new Date().toISOString() : null }).eq('id', duv.id);
      if (error) alert('Não foi possível alterar a dúvida.'); else duvThread(duv.id);
      return;
    }
    const d = t.closest('[data-del]'), r = t.closest('[data-rep]'), bn = t.closest('[data-ban]');
    if (d && confirm('Apagar esta mensagem?')) {
      const { error } = await sb.from('messages').update({ deleted: true }).eq('id', d.dataset.del);
      if (error) alert('Não foi possível apagar.');
      else if (cur === 'duvidas' && duv.mode === 'thread' && Number(d.dataset.del) === duv.id) duvList();
    }
    if (r && confirm('Denunciar esta mensagem? A Dani vai analisá-la.')) {
      const { error } = await sb.from('reports').insert({ message_id: Number(r.dataset.rep) });
      alert(error && !String(error.code).includes('23505') ? 'Não foi possível enviar a denúncia.' : 'Obrigada. A denúncia foi enviada.');
    }
    if (bn && confirm('Bloquear esta pessoa? Deixa de poder escrever no Clube.')) {
      const { error } = await sb.from('bans').insert({ user_id: bn.dataset.ban });
      alert(error && !String(error.code).includes('23505') ? 'Não foi possível bloquear.' : 'Pessoa bloqueada.');
    }
  });

  // ---- tempo real ----
  let listTimer;
  const refreshList = () => { clearTimeout(listTimer); listTimer = setTimeout(() => { if (cur === 'duvidas' && duv.mode === 'list') duvList(); }, 400); };
  sb.channel('clube-mensagens')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, async (pl) => {
      const m = pl.new; if (!m || !m.id) return;
      if (m.channel !== cur) { if (pl.eventType === 'INSERT') { unread.add(m.channel); dot(m.channel); } return; }
      if (cur === 'duvidas') {
        if (duv.mode === 'list') { refreshList(); return; }
        if (pl.eventType === 'UPDATE' && m.id === duv.id) { duvThread(duv.id); return; }
        if (m.parent_id !== duv.id) return;
        if (pl.eventType === 'INSERT') {
          await loadNames([m.user_id]);
          const stick = atBottom() || m.user_id === user.id;
          $('#reps .chat-empty')?.remove();
          $('#reps')?.insertAdjacentHTML('beforeend', row(m));
          if (stick) toBottom();
        } else { const el = $('#m' + m.id); if (el) el.outerHTML = row(m); }
        return;
      }
      if (m.parent_id) return;
      if (pl.eventType === 'INSERT') {
        await loadNames([m.user_id]);
        const stick = atBottom() || m.user_id === user.id;
        $('.chat-empty', box)?.remove();
        box.insertAdjacentHTML('beforeend', row(m));
        if (stick) toBottom();
      } else { const el = $('#m' + m.id); if (el) el.outerHTML = row(m); }
    })
    .subscribe();

  render();
}

function askName(root, user, done) {
  root.innerHTML = `<div class="box"><div class="ey">Bem-vindo ao Clube</div><h1 style="margin-top:8px">Como queres <span class="it">aparecer?</span></h1><p class="note" style="font-size:16px;margin-top:10px">Este é o nome que os outros membros veem no chat. Pode ser só o primeiro nome.</p><form id="nform"><label for="nname">O teu nome</label><input id="nname" maxlength="30" required autocomplete="given-name" placeholder="Por exemplo, Ana"><button class="btn p" type="submit" style="width:100%;margin-top:16px">Entrar na sala</button></form><div id="nmsg" class="msg" role="status"></div></div>`;
  $('#nform').addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = $('#nname').value.trim();
    if (v.length < 2) { $('#nmsg').className = 'msg err'; $('#nmsg').textContent = 'Escreve pelo menos 2 letras.'; return; }
    const { error } = await sb.from('profiles').insert({ display_name: v });
    if (error) { $('#nmsg').className = 'msg err'; $('#nmsg').textContent = 'Não foi possível guardar. Tenta de novo.'; return; }
    done();
  });
}

// ---------- progresso de leitura (guardado na conta) ----------
const progressBest = {};
let progressTimer;
function saveProgress(slug, pc) {
  const v = Math.round(pc);
  if (!sb || !slug || v <= (progressBest[slug] ?? -1)) return;
  if (progressBest[slug] === undefined) progressBest[slug] = 0;
  if (v < progressBest[slug] + 5 && v < 100) return;
  progressBest[slug] = v;
  clearTimeout(progressTimer);
  progressTimer = setTimeout(async () => {
    const { data } = await sb.from('reading_progress').select('pct').eq('product_slug', slug).maybeSingle();
    if (data && data.pct >= v) { progressBest[slug] = data.pct; return; }
    await sb.from('reading_progress').upsert({ product_slug: slug, pct: v, updated_at: new Date().toISOString() });
  }, 800);
}

// ---------- a minha conta ----------
async function conta(user) {
  const root = $('#conta'); if (!root) return;
  if (!user) { location.replace('/entrar/?depois=/conta/'); return; }
  const [owned, { data: prods }, { data: prog }, { data: prof }, { data: subs }] = await Promise.all([
    ownedSlugs(user),
    sb.from('products').select('slug,title,kind,is_free,sort').order('sort'),
    sb.from('reading_progress').select('product_slug,pct'),
    sb.from('profiles').select('display_name').eq('user_id', user.id).maybeSingle(),
    sb.from('subscriptions').select('*').order('created_at', { ascending: false }).limit(1),
  ]);
  const pmap = new Map((prog || []).map((x) => [x.product_slug, x.pct]));
  const mine = (prods || []).filter((p) => owned.has(p.slug) && p.kind === 'produto' && (!p.is_free || pmap.has(p.slug)));
  const sub = (subs || [])[0];
  const active = sub && ['active', 'trialing', 'past_due'].includes(sub.status) && (!sub.current_period_end || Date.parse(sub.current_period_end) > Date.now());
  const hello = prof?.display_name || user.email.split('@')[0];
  const items = mine.length ? mine.map((p) => {
    const pc = pmap.get(p.slug) || 0;
    const label = pc >= 100 ? 'Concluído ✅' : pc > 0 ? `${pc}% lido` : 'Por começar';
    return `<a class="mine" href="/ler/?p=${esc(p.slug)}"><div class="mt"><b>${esc(p.title)}</b><span>${label}</span></div><div class="pbar"><i style="width:${pc}%"></i></div><span class="go">${pc > 0 && pc < 100 ? 'Continuar' : 'Abrir'}</span></a>`;
  }).join('') : '<p class="note">Ainda não tens guias. <a href="/produtos/">Ver os produtos</a></p>';
  const club = active
    ? `<p>${sub.cancel_at_period_end ? `A tua subscrição termina a ${fmtDate(sub.current_period_end)}.` : `Plano ${sub.plan === 'anual' ? 'anual' : 'mensal'} ativo. Renova a ${fmtDate(sub.current_period_end)}.`}</p><a class="btn p" href="/clube/sala/">Entrar na sala</a>`
    : `<p>Ainda não fazes parte do Clube.</p><a class="btn" href="/clube/">Conhecer o Clube</a>`;
  root.innerHTML = `
    <div class="ey">A minha conta</div><h1 style="margin-top:8px">Olá, <span class="it">${esc(hello)}</span></h1>
    <section class="csec"><h2>Os meus guias</h2><div class="mines">${items}</div></section>
    <section class="csec"><h2>Clube</h2>${club}</section>
    <section class="csec"><h2>Os meus dados</h2>
      <label>Email</label><div class="ro">${esc(user.email)}</div>
      <form id="pname"><label for="dname">Nome que aparece no Clube</label><div class="inl"><input id="dname" maxlength="30" value="${esc(prof?.display_name || '')}" placeholder="O teu nome"><button class="btn" type="submit">Guardar</button></div><div id="pmsg" class="msg" role="status"></div></form>
    </section>
    <section class="csec"><button class="btn" type="button" id="out" style="width:100%">Sair da conta</button></section>
    <section class="csec danger"><h2>Eliminar conta</h2><p class="note">Apagamos a tua conta, o acesso aos guias e as tuas mensagens no Clube. Se tiveres subscrição, termina já e não voltas a ser cobrado. Não dá para desfazer.</p><button class="btn" type="button" id="delgo">Quero eliminar a minha conta</button><div id="delbox" hidden><label for="delc">Escreve ELIMINAR para confirmar</label><input id="delc" autocomplete="off"><button class="btn del" type="button" id="deldo">Eliminar para sempre</button><div id="dmsg" class="msg" role="status"></div></div></section>`;

  $('#out').onclick = async () => { await sb.auth.signOut(); location.href = '/'; };
  $('#pname').addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = $('#dname').value.trim(), m = $('#pmsg');
    if (v.length < 2) { m.className = 'msg err'; m.textContent = 'Escreve pelo menos 2 letras.'; return; }
    const { error } = prof ? await sb.from('profiles').update({ display_name: v }).eq('user_id', user.id) : await sb.from('profiles').insert({ display_name: v });
    m.className = 'msg ' + (error ? 'err' : 'ok'); m.textContent = error ? 'Não foi possível guardar.' : 'Nome guardado.';
  });
  $('#delgo').onclick = () => { $('#delbox').hidden = false; $('#delgo').hidden = true; $('#delc').focus(); };
  $('#deldo').onclick = async () => {
    const m = $('#dmsg');
    if ($('#delc').value.trim() !== 'ELIMINAR') { m.className = 'msg err'; m.textContent = 'Escreve ELIMINAR, em maiúsculas.'; return; }
    $('#deldo').disabled = true;
    const r = await api('/api/conta/apagar', { confirm: 'ELIMINAR' });
    if (r.ok) { await sb.auth.signOut(); location.href = '/?conta=eliminada'; return; }
    $('#deldo').disabled = false; m.className = 'msg err'; m.textContent = 'Não foi possível eliminar. Tenta de novo ou contacta-nos.';
  };
}

// ---------- pacote: preço para quem já tem alguns guias ----------
async function packNotice(slug, owned) {
  const { data: items } = await sb.from('bundle_items').select('product_slug').eq('bundle_slug', slug);
  if (!items || !items.length) return;
  const slugs = items.map((x) => x.product_slug);
  const [{ data: prods }, { data: pack }] = await Promise.all([
    sb.from('products').select('slug,title,price_cents').in('slug', slugs),
    sb.from('products').select('price_cents').eq('slug', slug).maybeSingle(),
  ]);
  const total = (prods || []).reduce((a, x) => a + x.price_cents, 0);
  const mine = (prods || []).filter((x) => owned.has(x.slug));
  if (!mine.length || !total || !pack) return;
  const have = mine.reduce((a, x) => a + x.price_cents, 0);
  const box = $('.buy'); if (!box) return;
  const eur = (c) => (c / 100).toLocaleString('pt-PT', { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 }) + ' €';
  const list = mine.map((x) => esc(x.title)).join(', ');
  if (mine.length === prods.length) {
    box.innerHTML = `<div class="price" style="font-size:22px">Já tens tudo</div><p class="note" style="margin:0">Todos os guias deste pacote já são teus. Encontra-os em <a href="/conta/">A minha conta</a>.</p>`;
    return;
  }
  const amount = Math.max(100, Math.round(pack.price_cents * (1 - have / total)));
  box.insertAdjacentHTML('afterbegin', `<div class="pack-note"><b>Já tens ${mine.length} ${mine.length === 1 ? 'destes produtos' : 'destes produtos'}</b><span>${list}. Não pagas outra vez por eles: o preço do pacote baixa para ti.</span></div>`);
  const pr = $('.price', box); if (pr) pr.innerHTML = `<s style="font-size:.55em;color:var(--mut);font-weight:600">${eur(pack.price_cents)}</s> ${eur(amount)}`;
  const b = $('[data-buy]', box); if (b) b.textContent = `Comprar por ${eur(amount)}`;
}

// ---------- administração (só a Dani) ----------
function admin(user) {
  const up = $('#up'); if (!up) return;
  const msg = $('#amsg'), list = $('#alist');
  const show = (t, ok) => { msg.className = 'msg ' + (ok ? 'ok' : 'err'); msg.textContent = t; };
  if (!user) { location.replace('/entrar/?depois=/admin/'); return; }
  up.addEventListener('click', async () => {
    const files = [...$('#files').files];
    if (!files.length) return show('Escolhe pelo menos um ficheiro.', false);
    up.disabled = true; list.innerHTML = '';
    let ok = 0;
    for (const f of files) {
      const slug = f.name.replace(/\.html?$/i, '').replace(/\s*\(\d+\)\s*$/, '').replace(/\s*-\s*c[oó]pia.*$/i, '').trim().toLowerCase();
      const body_html = await f.text();
      const { error } = await sb.from('product_content').upsert({ product_slug: slug, body_html, updated_at: new Date().toISOString() });
      const li = document.createElement('li');
      li.textContent = error ? `${slug}: erro (${error.message})` : `${slug}: enviado`;
      list.append(li);
      if (!error) ok++;
    }
    up.disabled = false;
    show(`${ok} de ${files.length} guias enviados.`, ok === files.length);
  });
}

// ---------- arranque ----------
(async () => {
  const user = await getUser().catch(() => null);
  const acc = $('#acc');
  if (user && acc) {
    acc.innerHTML = '<a class="btn" href="/conta/">A minha conta</a>';
  }
  const owned = await ownedSlugs(user).catch(() => new Set());
  $$('.card[data-slug]').forEach((c) => {
    if (owned.has(c.dataset.slug)) {
      c.classList.add('own');
      c.href = '/ler/?p=' + c.dataset.slug;
      const st = $('.st', c); if (st) st.textContent = '✓ É teu';
      const cta = $('[data-cta]', c); if (cta) cta.innerHTML = 'Clica para abrir <span>→</span>';
    }
  });
  const pp = $('.prodpage');
  if (pp && user && !owned.has(pp.dataset.product)) packNotice(pp.dataset.product, owned).catch(() => {});
  if (pp && owned.has(pp.dataset.product)) {
    pp.classList.add('is-owned');
    $$('[data-cta]').forEach((a) => { a.textContent = 'Abrir o guia'; a.href = '/ler/?p=' + encodeURIComponent(pp.dataset.product); a.removeAttribute('data-go'); });
  }
  quiz(user);
  if (!user) { let done = false; try { done = !!JSON.parse(store.get('dd_quiz') || 'null')?.done; } catch {} $$(done ? '[data-quiz-done]' : '[data-quiz-new]').forEach((x) => { x.hidden = false; }); }
  loginForm();
  reader(user);
  admin(user);
  thanks(user);
  clubePage(user);
  sala(user);
  conta(user);
  animate();

  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-go],[data-buy],[data-sub]'); if (!t) return;
    if (t.dataset.go) { if (goTo(t.dataset.go)) e.preventDefault(); }
    else if (t.dataset.buy) buy(t.dataset.buy, t);
    else if (t.dataset.sub) subscribe(t.dataset.sub, t);
  });
  document.addEventListener('change', (e) => {
    if (e.target.classList.contains('ci')) e.target.closest('.buy').querySelector('[data-buy]').disabled = !e.target.checked;
    if (e.target.classList.contains('ci-sub')) $$('[data-sub]').forEach((b) => { b.disabled = !e.target.checked; });
  });
  if (location.hash) setTimeout(() => goTo(location.hash.slice(1)), 300);

  const ck = $('#ck');
  if (ck && !store.get('dd_ck')) ck.hidden = false;
  $('#cko')?.addEventListener('click', () => { ck.hidden = true; store.set('dd_ck', '1'); });
})();
