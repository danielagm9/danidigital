const { createClient } = window.supabase;
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

export const configured = SUPABASE_URL.startsWith('https://');
export const sb = configured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, detectSessionInUrl: true } })
  : null;

export const euros = (c) => c === 0 ? 'Grátis' : (c / 100).toLocaleString('pt-PT', { style: 'currency', currency: 'EUR' });

export function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') n.className = v;
    else if (k === 'style') n.setAttribute('style', v);
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) n.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null) n.append(k.nodeType ? k : document.createTextNode(k));
  return n;
}

export async function getUser() {
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  return data.session?.user ?? null;
}

export async function signOut() {
  if (sb) await sb.auth.signOut();
  location.href = '/';
}

// Atualiza o botão do topo: "Entrar" ou "A minha conta / Sair"
export async function mountHeader() {
  const slot = document.getElementById('auth-slot');
  if (!slot) return;
  const user = await getUser();
  slot.replaceChildren(
    user
      ? el('button', { class: 'btn sm', onclick: signOut, type: 'button' }, 'Sair')
      : el('a', { class: 'btn sm', href: '/entrar.html' }, 'Entrar')
  );
}

// Lista de produtos a que a pessoa tem acesso (grátis, comprados e incluídos em pacotes)
export async function accessibleSlugs(products) {
  const set = new Set(products.filter(p => p.is_free).map(p => p.slug));
  const user = await getUser();
  if (!user) return set;
  const [{ data: buys }, { data: items }] = await Promise.all([
    sb.from('purchases').select('product_slug'),
    sb.from('bundle_items').select('bundle_slug, product_slug'),
  ]);
  for (const b of buys ?? []) {
    set.add(b.product_slug);
    for (const i of items ?? []) if (i.bundle_slug === b.product_slug) set.add(i.product_slug);
  }
  return set;
}

// Compra: pede ao servidor uma página de pagamento do Stripe (fase 3)
export async function buy(slug, btn) {
  const user = await getUser();
  if (!user) { location.href = `/entrar.html?depois=${encodeURIComponent('/ler.html?p=' + slug)}`; return; }
  btn && (btn.disabled = true);
  try {
    const { data: { session } } = await sb.auth.getSession();
    const r = await fetch('/api/checkout', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({ slug }),
    });
    if (!r.ok) throw new Error(r.status === 404 ? 'Os pagamentos ainda não estão ligados.' : 'Não foi possível abrir o pagamento.');
    const { url } = await r.json();
    location.href = url;
  } catch (e) {
    alert(e.message);
    btn && (btn.disabled = false);
  }
}

export function notConfigured(target) {
  target.replaceChildren(el('div', { class: 'empty' },
    'O site ainda não está ligado ao Supabase. Preenche o ficheiro assets/config.js.'));
}

mountHeader();
