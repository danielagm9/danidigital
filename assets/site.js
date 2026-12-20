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
    acc.innerHTML = '<button class="btn" type="button" id="out">Sair</button>';
    $('#out').onclick = async () => { await sb.auth.signOut(); location.href = '/'; };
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
  if (pp && owned.has(pp.dataset.product)) {
    pp.classList.add('is-owned');
    $$('[data-cta]').forEach((a) => { a.textContent = 'Abrir o guia'; a.href = '/ler/?p=' + encodeURIComponent(pp.dataset.product); a.removeAttribute('data-go'); });
  }
  quiz(user);
  loginForm();
  reader(user);
  admin(user);
  thanks(user);
  animate();

  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-go],[data-buy]'); if (!t) return;
    if (t.dataset.go) { if (goTo(t.dataset.go)) e.preventDefault(); }
    else if (t.dataset.buy) buy(t.dataset.buy, t);
  });
  document.addEventListener('change', (e) => {
    if (e.target.classList.contains('ci')) e.target.closest('.buy').querySelector('[data-buy]').disabled = !e.target.checked;
  });
  if (location.hash) setTimeout(() => goTo(location.hash.slice(1)), 300);

  const ck = $('#ck');
  if (ck && !store.get('dd_ck')) ck.hidden = false;
  $('#cko')?.addEventListener('click', () => { ck.hidden = true; store.set('dd_ck', '1'); });
})();
