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

  const site = env.SITE_URL || url.origin;
  const consentAt = new Date().toISOString();
  const s = await stripe(env, 'checkout/sessions', {
    mode: 'payment',
    locale: 'pt',
    customer_email: user.email,
    client_reference_id: user.id,
    line_items: { 0: { quantity: 1, price_data: { currency: 'eur', unit_amount: p.price_cents, product_data: { name: p.title } } } },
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
  const ok = ['checkout.session.completed', 'checkout.session.async_payment_succeeded'];
  if (!ok.includes(ev.type)) return json({ ignored: ev.type });
  const s = ev.data.object;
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
