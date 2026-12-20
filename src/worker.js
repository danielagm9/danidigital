// Servidor da Dani.digital_: só trata de /api/*. O resto são ficheiros estáticos.
// Segredos (definidos na Cloudflare, nunca no código):
//   STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, SUPABASE_SERVICE_KEY
// Variáveis públicas (wrangler.jsonc): SUPABASE_URL, SUPABASE_ANON_KEY, SITE_URL

const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    try {
      if (url.pathname === '/api/checkout' && req.method === 'POST') return await checkout(req, env, url);
      if (url.pathname === '/api/stripe-webhook' && req.method === 'POST') return await webhook(req, env);
      if (url.pathname === '/api/clube/checkout' && req.method === 'POST') return await clubCheckout(req, env, url);
      if (url.pathname === '/api/clube/cancelar' && req.method === 'POST') return await clubCancel(req, env, true);
      if (url.pathname === '/api/clube/retomar' && req.method === 'POST') return await clubCancel(req, env, false);
      if (url.pathname === '/api/conta/apagar' && req.method === 'POST') return await deleteAccount(req, env);
      if (url.pathname === '/api/estado') return json({ servidor: 'ok', stripe: !!env.STRIPE_SECRET_KEY, stripe_teste: String(env.STRIPE_SECRET_KEY || '').trim().startsWith('sk_test_'), stripe_tipo: (String(env.STRIPE_SECRET_KEY || '').trim().match(/^(sk|pk|rk|whsec)_(test|live)?_?/) || ['outro'])[0], supabase_tipo: (String(env.SUPABASE_SERVICE_KEY || '').trim().match(/^sb_(secret|publishable)_/) || [env.SUPABASE_SERVICE_KEY ? 'outro' : 'nenhum'])[0], webhook: !!env.STRIPE_WEBHOOK_SECRET, supabase: !!env.SUPABASE_SERVICE_KEY });
      if (url.pathname.startsWith('/api/')) return json({ error: 'not_found' }, 404);
      return env.ASSETS.fetch(req);
    } catch (e) {
      console.error(e);
      return json({ error: 'server_error' }, 500);
    }
  },
};

// ---------- Supabase ----------
async function getUser(req, env) {
  const auth = req.headers.get('authorization') || '';
  if (!auth.startsWith('Bearer ')) return null;
  const r = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, { headers: { apikey: env.SUPABASE_ANON_KEY, authorization: auth } });
  return r.ok ? r.json() : null;
}

function admin(env, path, init = {}) {
  return fetch(`${env.SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: String(env.SUPABASE_SERVICE_KEY).trim(), 'content-type': 'application/json', ...(init.headers || {}) },
  });
}

// ---------- Stripe ----------
function form(obj, prefix = '', out = new URLSearchParams()) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}[${k}]` : k;
    if (v === undefined || v === null) continue;
    if (typeof v === 'object') form(v, key, out); else out.append(key, String(v));
  }
  return out;
}

async function stripe(env, path, body) {
  const r = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: 'POST',
    headers: { authorization: `Bearer ${String(env.STRIPE_SECRET_KEY).trim()}`, 'content-type': 'application/x-www-form-urlencoded' },
    body: form(body),
  });
  const data = await r.json();
  if (!r.ok) throw new Error(`Stripe: ${data.error?.message || r.status}`);
  return data;
}

async function stripeGet(env, path) {
  const r = await fetch(`https://api.stripe.com/v1/${path}`, { headers: { authorization: `Bearer ${String(env.STRIPE_SECRET_KEY).trim()}` } });
  return { ok: r.ok, status: r.status, data: await r.json() };
}

// ---------- 1. Abrir o pagamento ----------
async function checkout(req, env, url) {
  if (!env.STRIPE_SECRET_KEY || !env.SUPABASE_SERVICE_KEY) return json({ error: 'not_configured' }, 404);
  const user = await getUser(req, env);
  if (!user) return json({ error: 'login' }, 401);
  const { slug, consent } = await req.json().catch(() => ({}));
  if (!slug || !/^[a-z0-9-]{1,60}$/.test(slug)) return json({ error: 'slug' }, 400);
  if (consent !== true) return json({ error: 'consent' }, 400);

  // O preço vem sempre da base de dados, nunca do navegador
  const pr = await admin(env, `products?slug=eq.${encodeURIComponent(slug)}&select=slug,title,price_cents,is_free,kind`);
  const [p] = await pr.json();
  if (!p || p.is_free || p.price_cents <= 0 || p.kind === 'clube') return json({ error: 'product' }, 400);

  // Nunca cobrar duas vezes o mesmo: o que já é teu não se compra outra vez,
  // e num pacote pagas só a parte que ainda não tens.
  const own = await ownedServer(env, user.id);
  if (own.has(p.slug)) return json({ error: 'ja_tens' }, 409);
  let amount = p.price_cents, label = p.title;
  if (p.kind === 'pacote') {
    const price = await packPrice(env, p, own);
    if (price.missing === 0) return json({ error: 'ja_tens' }, 409);
    amount = price.amount;
    if (price.owned > 0) label = `${p.title} (desconto do que já tens)`;
  }

  const site = env.SITE_URL || url.origin;
  const consentAt = new Date().toISOString();
  const s = await stripe(env, 'checkout/sessions', {
    mode: 'payment',
    locale: 'pt',
    customer_email: user.email,
    client_reference_id: user.id,
    line_items: { 0: { quantity: 1, price_data: { currency: 'eur', unit_amount: amount, product_data: { name: label } } } },
    metadata: { user_id: user.id, slug: p.slug, consent_at: consentAt },
    payment_intent_data: { metadata: { user_id: user.id, slug: p.slug } },
    success_url: `${site}/obrigado/?p=${p.slug}`,
    cancel_url: `${site}/produto/${p.slug}/#comprar`,
  });
  return json({ url: s.url });
}

// ---------- 2. Stripe avisa que o pagamento ficou feito ----------
async function webhook(req, env) {
  const raw = await req.text();
  if (!(await validSignature(raw, req.headers.get('stripe-signature') || '', env.STRIPE_WEBHOOK_SECRET))) return json({ error: 'signature' }, 400);
  const ev = JSON.parse(raw);
  if (ev.type.startsWith('customer.subscription.')) return json(await saveSubscription(env, ev.data.object));
  const ok = ['checkout.session.completed', 'checkout.session.async_payment_succeeded'];
  if (!ok.includes(ev.type)) return json({ ignored: ev.type });
  const s = ev.data.object;
  if (s.mode === 'subscription') {
    if (!s.subscription) return json({ waiting: true });
    const sub = await stripeGet(env, `subscriptions/${s.subscription}`);
    if (!sub.ok) throw new Error('Stripe: subscrição não encontrada');
    return json(await saveSubscription(env, sub.data));
  }
  if (s.payment_status !== 'paid') return json({ waiting: true }); // Multibanco: só conta quando for pago
  const m = s.metadata || {};
  if (!m.user_id || !m.slug) return json({ error: 'metadata' }, 400);
  const r = await admin(env, 'purchases?on_conflict=stripe_session_id', {
    method: 'POST',
    headers: { prefer: 'resolution=ignore-duplicates,return=minimal' },
    body: JSON.stringify({ user_id: m.user_id, product_slug: m.slug, stripe_session_id: s.id, amount_cents: s.amount_total, consent_at: m.consent_at || null }),
  });
  if (!r.ok) throw new Error(`Supabase ${r.status}: ${await r.text()}`);
  return json({ saved: true });
}

async function validSignature(payload, header, secret) {
  if (!secret || !header) return false;
  const parts = Object.fromEntries(header.split(',').map((x) => x.split('=')));
  const t = parts.t, v1 = header.split(',').filter((x) => x.startsWith('v1=')).map((x) => x.slice(3));
  if (!t || !v1.length || Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret.trim()), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${t}.${payload}`));
  const hex = [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
  return v1.some((x) => x.length === hex.length && timingSafe(x, hex));
}
function timingSafe(a, b) { let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }

// ---------- 3. Clube: subscrição ----------
const PLANS = {
  mensal: { amount: 990, interval: 'month', name: 'Clube Dani.digital_ (mensal)' },
  anual: { amount: 7900, interval: 'year', name: 'Clube Dani.digital_ (anual)' },
  oferta: { amount: 990, interval: 'month', name: 'Clube Dani.digital_ (mensal)', coupon: 'clube-comprador' },
};
const ACTIVE = ['active', 'trialing', 'past_due'];

async function currentSub(env, userId) {
  const r = await admin(env, `subscriptions?user_id=eq.${userId}&select=*&order=created_at.desc`);
  const rows = r.ok ? await r.json() : [];
  const now = Date.now();
  return { active: rows.find((x) => ACTIVE.includes(x.status) && (!x.current_period_end || Date.parse(x.current_period_end) > now)), customer: rows.find((x) => x.stripe_customer_id)?.stripe_customer_id };
}

async function ensureCoupon(env) {
  const c = await stripeGet(env, 'coupons/clube-comprador');
  if (c.ok) return;
  await stripe(env, 'coupons', { id: 'clube-comprador', amount_off: 500, currency: 'eur', duration: 'once', name: 'Oferta para quem já tem um guia' });
}

async function clubCheckout(req, env, url) {
  if (!env.STRIPE_SECRET_KEY || !env.SUPABASE_SERVICE_KEY) return json({ error: 'not_configured' }, 404);
  const user = await getUser(req, env);
  if (!user) return json({ error: 'login' }, 401);
  const { plan, consent } = await req.json().catch(() => ({}));
  const p = PLANS[plan];
  if (!p) return json({ error: 'plan' }, 400);
  if (consent !== true) return json({ error: 'consent' }, 400);
  const { active, customer } = await currentSub(env, user.id);
  if (active) return json({ error: 'ja_membro' }, 409);
  if (p.coupon) {
    const pr = await admin(env, `purchases?user_id=eq.${user.id}&select=id&limit=1`);
    const bought = pr.ok ? await pr.json() : [];
    if (!bought.length) return json({ error: 'sem_compra' }, 403);
    await ensureCoupon(env);
  }
  const site = env.SITE_URL || url.origin;
  const consentAt = new Date().toISOString();
  const meta = { user_id: user.id, plan, consent_at: consentAt };
  const body = {
    mode: 'subscription',
    locale: 'pt',
    client_reference_id: user.id,
    line_items: { 0: { quantity: 1, price_data: { currency: 'eur', unit_amount: p.amount, recurring: { interval: p.interval }, product_data: { name: p.name } } } },
    metadata: meta,
    subscription_data: { metadata: meta },
    success_url: `${site}/clube/sala/?bemvindo=1`,
    cancel_url: `${site}/clube/#planos`,
  };
  if (customer) body.customer = customer; else body.customer_email = user.email;
  if (p.coupon) body.discounts = { 0: { coupon: p.coupon } };
  const s = await stripe(env, 'checkout/sessions', body);
  return json({ url: s.url });
}

async function clubCancel(req, env, cancel) {
  if (!env.STRIPE_SECRET_KEY || !env.SUPABASE_SERVICE_KEY) return json({ error: 'not_configured' }, 404);
  const user = await getUser(req, env);
  if (!user) return json({ error: 'login' }, 401);
  const { active } = await currentSub(env, user.id);
  if (!active) return json({ error: 'sem_subscricao' }, 404);
  const sub = await stripe(env, `subscriptions/${active.stripe_subscription_id}`, { cancel_at_period_end: cancel ? 'true' : 'false' });
  await saveSubscription(env, sub);
  return json({ ok: true, cancel_at_period_end: !!sub.cancel_at_period_end, ate: periodEnd(sub) });
}

function periodEnd(sub) {
  const t = sub.current_period_end || sub.items?.data?.[0]?.current_period_end || sub.cancel_at;
  return t ? new Date(t * 1000).toISOString() : null;
}

async function saveSubscription(env, sub) {
  const m = sub.metadata || {};
  if (!m.user_id) return { ignored: 'sem user_id' };
  const row = {
    stripe_subscription_id: sub.id,
    user_id: m.user_id,
    stripe_customer_id: typeof sub.customer === 'string' ? sub.customer : sub.customer?.id,
    plan: m.plan || null,
    status: sub.status,
    current_period_end: periodEnd(sub),
    cancel_at_period_end: !!(sub.cancel_at_period_end || sub.cancel_at),
    consent_at: m.consent_at || null,
    updated_at: new Date().toISOString(),
  };
  const r = await admin(env, 'subscriptions?on_conflict=stripe_subscription_id', {
    method: 'POST',
    headers: { prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify(row),
  });
  if (!r.ok) throw new Error(`Supabase ${r.status}: ${await r.text()}`);
  return { saved: 'subscription', status: sub.status };
}

// ---------- 4. Eliminar conta ----------
async function deleteAccount(req, env) {
  if (!env.SUPABASE_SERVICE_KEY) return json({ error: 'not_configured' }, 404);
  const user = await getUser(req, env);
  if (!user) return json({ error: 'login' }, 401);
  const { confirm } = await req.json().catch(() => ({}));
  if (confirm !== 'ELIMINAR') return json({ error: 'confirm' }, 400);
  // termina já qualquer subscrição do Clube, para não haver mais cobranças
  const r = await admin(env, `subscriptions?user_id=eq.${user.id}&select=stripe_subscription_id,status`);
  const subs = r.ok ? await r.json() : [];
  for (const s of subs) {
    if (['active', 'trialing', 'past_due', 'incomplete'].includes(s.status) && env.STRIPE_SECRET_KEY) {
      await fetch(`https://api.stripe.com/v1/subscriptions/${s.stripe_subscription_id}`, { method: 'DELETE', headers: { authorization: `Bearer ${String(env.STRIPE_SECRET_KEY).trim()}` } });
    }
  }
  const key = String(env.SUPABASE_SERVICE_KEY).trim();
  const d = await fetch(`${env.SUPABASE_URL}/auth/v1/admin/users/${user.id}`, { method: 'DELETE', headers: { apikey: key, authorization: `Bearer ${key}` } });
  if (!d.ok) throw new Error(`Supabase auth ${d.status}: ${await d.text()}`);
  return json({ ok: true });
}

// ---------- o que a pessoa já tem (lido pelo servidor) ----------
async function ownedServer(env, userId) {
  const [b, i] = await Promise.all([
    admin(env, `purchases?user_id=eq.${userId}&select=product_slug`).then((r) => r.json()),
    admin(env, 'bundle_items?select=bundle_slug,product_slug').then((r) => r.json()),
  ]);
  const set = new Set();
  for (const x of b || []) {
    set.add(x.product_slug);
    for (const it of i || []) if (it.bundle_slug === x.product_slug) set.add(it.product_slug);
  }
  return set;
}

// Preço de um pacote para esta pessoa: tira a parte proporcional dos guias que já tem.
// Exemplo: pacote 19 €, guias soltos somam 29,40 €; quem já tem 9,90 € em guias paga 19 × (1 − 9,90/29,40).
async function packPrice(env, pack, own) {
  const items = await admin(env, `bundle_items?bundle_slug=eq.${pack.slug}&select=product_slug`).then((r) => r.json());
  const slugs = (items || []).map((x) => x.product_slug);
  if (!slugs.length) return { amount: pack.price_cents, owned: 0, missing: 1 };
  const prods = await admin(env, `products?slug=in.(${slugs.map(encodeURIComponent).join(',')})&select=slug,price_cents`).then((r) => r.json());
  const total = (prods || []).reduce((a, x) => a + x.price_cents, 0);
  const have = (prods || []).filter((x) => own.has(x.slug)).reduce((a, x) => a + x.price_cents, 0);
  const missing = (prods || []).filter((x) => !own.has(x.slug)).length;
  if (!total || !have) return { amount: pack.price_cents, owned: 0, missing };
  const amount = Math.max(100, Math.round(pack.price_cents * (1 - have / total)));
  return { amount, owned: have, missing };
}
