// Cobro con Google Play para la app de Android. Igual que con Mercado Pago, el teléfono solo entrega un comprobante:
// este servidor le pregunta a Google si es válido, de quién es y si se pagó, y hasta entonces activa Pro.
import crypto from 'node:crypto';
import { UserError } from '../server/errors.js';

const API = 'https://androidpublisher.googleapis.com/androidpublisher/v3/applications', TOKEN_URL = 'https://oauth2.googleapis.com/token';
const sha = (t) => crypto.createHash('sha256').update(t).digest('hex'), b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');

export function createPlay({ db, s, pay, tag, fetchFn = fetch, now = Date.now }) {
  // El comprobante se guarda para consultar pagos pendientes, terminar la entrega y reconocer reembolsos.
  db.run('CREATE TABLE IF NOT EXISTS play_purchases(id TEXT PRIMARY KEY, token TEXT NOT NULL, user_id INTEGER REFERENCES users(id) ON DELETE SET NULL, state TEXT NOT NULL, delivered INTEGER NOT NULL DEFAULT 0, at INTEGER NOT NULL)');
  let access = null, error = null;
  const net = async (url, init) => {
    try { return await fetchFn(url, { ...init, signal: AbortSignal.timeout(15000) }); }
    catch (e) { console.error('[play] sin conexión:', e.message); throw new UserError('No hay conexión con Google Play. Tu compra no se pierde: la confirmaremos al volver a abrir Lumennk.', 502); }
  };
  const bad = (status, body) => {
    const m = typeof body?.error === 'string' ? body.error_description ?? body.error : body?.error?.message ?? '';
    error = { at: now(), message: `${status} ${m}`.slice(0, 300) }; console.error('[play]', error.message);
    return new UserError('Google Play no pudo confirmar la compra. No se pierde: la revisaremos al volver a abrir Lumennk.', 502);
  };
  const login = async () => {
    if (access && access.end > now()) return access.token;
    const t = Math.floor(now() / 1000), text = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({ iss: s.play.email, scope: 'https://www.googleapis.com/auth/androidpublisher', aud: TOKEN_URL, iat: t, exp: t + 3600 })}`;
    const r = await net(TOKEN_URL, { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${text}.${crypto.sign('RSA-SHA256', Buffer.from(text), s.play.key).toString('base64url')}` }) });
    const b = await r.json().catch(() => null); if (!r.ok || !b?.access_token) throw bad(r.status, b);
    access = { token: b.access_token, end: now() + (b.expires_in - 120) * 1000 }; return access.token;
  };
  const call = async (path, method = 'GET') => {
    const r = await net(`${API}/${s.play.pkg}${path}`, { method, headers: { Authorization: `Bearer ${await login()}` } });
    const body = await r.json().catch(() => null);
    if ([400, 404, 410].includes(r.status)) return null; // comprobante inexistente o mal formado
    if (!r.ok) throw bad(r.status, body);
    return body ?? {};
  };
  const paid = async (p) => {
    if (p.testPurchaseContext) return 0;
    const t = p.orderId && (await call(`/orders/${encodeURIComponent(p.orderId)}`).catch(() => null))?.total;
    return t?.currencyCode === 'MXN' ? Number(t.units ?? 0) + (t.nanos ?? 0) / 1e9 : s.price;
  };
  /** Marca la compra como entregada. Sin esto Google la devuelve a los tres días y no deja comprar otra vez. */
  const deliver = async (id, token) => { if (await call(`/purchases/products/${s.play.sku}/tokens/${encodeURIComponent(token)}:consume`, 'POST')) db.run('UPDATE play_purchases SET delivered=1 WHERE id=?', id); };

  async function confirm(uid, token) {
    token = String(token ?? ''); if (!/^[\w.:~-]{10,2000}$/.test(token)) throw new UserError('El comprobante de Google Play no es válido.');
    const id = `play-${sha(token)}`, p = await call(`/purchases/productsv2/tokens/${encodeURIComponent(token)}`), item = p?.productLineItem?.[0];
    const old = db.get('SELECT * FROM play_purchases WHERE id=?', id);
    if (!p || p.productLineItem?.length !== 1 || item.productId !== s.play.sku) throw new UserError('Google Play no reconoce esta compra.');
    if ((p.obfuscatedExternalAccountId && p.obfuscatedExternalAccountId !== tag(uid)) || (old && old.user_id !== uid)) throw new UserError('Esta compra de Google Play pertenece a otra cuenta de Lumennk. Entra con el correo que usaste al pagar.', 409);
    const state = p.purchaseStateContext?.purchaseState, used = item.productOfferDetails?.consumptionState === 'CONSUMPTION_STATE_CONSUMED';
    if (!old && used) throw new UserError('Esta compra ya se usó.', 409);
    if (!old) db.run('INSERT INTO play_purchases(id,token,user_id,state,at) VALUES(?,?,?,?,?) ON CONFLICT(id) DO NOTHING', id, token, uid, state ?? '', now());
    else db.run('UPDATE play_purchases SET state=? WHERE id=?', state ?? '', id);
    const at = Date.parse(p.purchaseCompletionTime ?? '') || now(), months = s.months * (item.productOfferDetails?.quantity || 1);
    if (state === 'PENDING') pay.put({ id, uid, status: 'pending', amount: 0, months, at: now() });
    if (state === 'CANCELLED') pay.put({ id, uid, status: 'cancelled', amount: 0, months, at });
    if (state === 'PURCHASED') { pay.put({ id, uid, status: 'approved', amount: await paid(p), months, at }); if (!used) await deliver(id, token).catch(() => {}); else db.run('UPDATE play_purchases SET delivered=1 WHERE id=?', id); }
    return state;
  }
  /** Compras pendientes (por ejemplo, en efectivo) o sin entregar; con uid, solo las de esa persona. */
  const pending = async (uid) => {
    for (const p of db.all(`SELECT * FROM play_purchases WHERE user_id IS NOT NULL AND (state='PENDING' OR (state='PURCHASED' AND delivered=0)) AND at>? AND (? IS NULL OR user_id=?)`, now() - 10 * 864e5, uid ?? null, uid ?? null)) await confirm(p.user_id, p.token).catch(() => {});
  };
  /** Reembolsos y contracargos de los últimos 30 días. */
  const refunds = async () => {
    let page = '';
    do {
      const r = await call(`/purchases/voidedpurchases?maxResults=1000${page && `&token=${encodeURIComponent(page)}`}`);
      for (const v of r?.voidedPurchases ?? []) pay.reverse(`play-${sha(v.purchaseToken)}`);
      page = r?.tokenPagination?.nextPageToken ?? '';
    } while (page);
  };
  return { ready: () => Boolean(s.play.email), sku: s.play.sku, error: () => error, confirm, pending, refunds };
}
