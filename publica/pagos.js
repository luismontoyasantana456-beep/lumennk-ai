// Cobro con Mercado Pago (Checkout Pro). Pro solo se activa con lo que responde Mercado Pago a este servidor:
// ni el navegador ni un aviso sin firma pueden activarlo.
import crypto from 'node:crypto';
import { UserError } from '../server/errors.js';

const API = 'https://api.mercadopago.com';
const REVERSED = new Set(['refunded', 'charged_back', 'cancelled']);

export function addMonths(ms, n) { const d = new Date(ms), day = d.getUTCDate(); d.setUTCMonth(d.getUTCMonth() + n); if (d.getUTCDate() !== day) d.setUTCDate(0); return d.getTime(); }

/** Firma de los avisos: HMAC-SHA256 de "id:…;request-id:…;ts:…;" con la clave secreta de la aplicación. */
export function validSignature({ signature, requestId, dataId, secret }) {
  const parts = Object.fromEntries(String(signature ?? '').split(',').map((p) => p.split('=').map((x) => x.trim())));
  if (!secret || !parts.ts || !/^[0-9a-f]{64}$/i.test(parts.v1 ?? '')) return false;
  const text = `${dataId ? `id:${String(dataId).toLowerCase()};` : ''}${requestId ? `request-id:${requestId};` : ''}ts:${parts.ts};`;
  return crypto.timingSafeEqual(crypto.createHmac('sha256', secret).update(text).digest(), Buffer.from(parts.v1, 'hex'));
}

export function createPayments({ db, s, fetchFn = fetch, now = Date.now }) {
  db.run(`CREATE TABLE IF NOT EXISTS orders(ref TEXT PRIMARY KEY, user_id INTEGER REFERENCES users(id) ON DELETE SET NULL, amount REAL NOT NULL, months INTEGER NOT NULL, created_at INTEGER NOT NULL)`);
  db.run(`CREATE TABLE IF NOT EXISTS payments(id TEXT PRIMARY KEY, ref TEXT, user_id INTEGER REFERENCES users(id) ON DELETE SET NULL, status TEXT NOT NULL, amount REAL NOT NULL, months INTEGER NOT NULL, at INTEGER NOT NULL, voided INTEGER NOT NULL DEFAULT 0)`);

  const call = async (path, init = {}) => {
    let r;
    try { r = await fetchFn(API + path, { ...init, headers: { Authorization: `Bearer ${s.mpToken}`, 'Content-Type': 'application/json', ...init.headers }, signal: AbortSignal.timeout(15000) }); }
    catch (e) { console.error('[pagos] sin conexión:', e.message); throw new UserError('No hay conexión con Mercado Pago. Inténtalo otra vez en un momento.', 502); }
    const body = await r.json().catch(() => null);
    if (r.status === 404) return null;
    if (!r.ok) { console.error('[pagos]', r.status, body?.message ?? ''); throw new UserError('Mercado Pago no pudo atender el pago. Inténtalo otra vez en un momento.', 502); }
    return body;
  };

  /** Vigencia: se recalcula con los pagos válidos, así un reembolso descuenta justo lo que ese pago dio. */
  const until = (uid) => db.all(`SELECT at,months FROM payments WHERE user_id=? AND status='approved' AND voided=0 ORDER BY at`, uid).reduce((end, p) => addMonths(Math.max(end, p.at), p.months), 0);

  function record(p) {
    const order = p?.external_reference && db.get('SELECT * FROM orders WHERE ref=?', p.external_reference);
    if (!order) return null;
    const amount = Number(p.transaction_amount);
    if (p.status === 'approved' && (p.currency_id !== 'MXN' || !(amount >= order.amount))) { console.error('[pagos] monto o moneda no coincide en el pago', p.id); return null; }
    const id = String(p.id), old = db.get('SELECT status FROM payments WHERE id=?', id);
    // Los avisos pueden llegar repetidos o en desorden: un pago devuelto ya no vuelve a "aprobado".
    if (old && (old.status === p.status || REVERSED.has(old.status))) return order;
    if (old) db.run('UPDATE payments SET status=? WHERE id=?', p.status, id);
    else db.run('INSERT INTO payments(id,ref,user_id,status,amount,months,at) VALUES(?,?,?,?,?,?,?)', id, order.ref, order.user_id, p.status, amount || 0, order.months, Date.parse(p.date_approved ?? '') || now());
    if (p.status === 'approved') db.run('UPDATE payments SET at=? WHERE id=?', Date.parse(p.date_approved ?? '') || now(), id);
    return order;
  }

  return {
    ready: () => Boolean(s.mpToken && s.mpSecret),
    until, record,
    /** Pago confirmado por Google Play. Un pago devuelto no revive y uno anulado al administrar sigue anulado. */
    put({ id, uid, status, amount, months, at }) {
      db.run(`INSERT INTO payments(id,user_id,status,amount,months,at) VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET status=excluded.status, amount=excluded.amount, at=excluded.at
        WHERE payments.status NOT IN ('refunded','charged_back','cancelled') AND payments.status<>excluded.status AND NOT (payments.status='approved' AND excluded.status='pending')`, id, uid, status, amount, months, at);
    },
    reverse: (id) => db.run(`UPDATE payments SET status='refunded' WHERE id=?`, id),
    async checkout(user) {
      const ref = crypto.randomUUID(), back = (r) => `${s.url}/?pago=${r}`;
      db.run('INSERT INTO orders VALUES(?,?,?,?,?)', ref, user.id, s.price, s.months, now());
      const p = await call('/checkout/preferences', { method: 'POST', headers: { 'X-Idempotency-Key': ref }, body: JSON.stringify({
        items: [{ id: `pro-${s.months}-meses`, title: `Lumennk Pro, ${s.months} meses`, description: 'Acceso a Lumennk AI. No se renueva solo.', quantity: 1, currency_id: 'MXN', unit_price: s.price }],
        payer: { email: user.username }, external_reference: ref, statement_descriptor: 'LUMENNK',
        back_urls: { success: back('listo'), pending: back('pendiente'), failure: back('rechazado') },
        ...(s.https && { auto_return: 'approved', notification_url: `${s.url}/api/avisos/mercadopago?source_news=webhooks` }),
      }) });
      if (!p?.init_point || new URL(p.init_point).protocol !== 'https:') throw new UserError('Mercado Pago no devolvió la página de pago. Inténtalo otra vez.', 502);
      return p.init_point;
    },
    async fromNotice(id) { const p = await call(`/v1/payments/${encodeURIComponent(id)}`); return record(p); },
    /** Pregunta por los pagos recientes de una persona, por si el aviso se retrasa o se pierde. */
    async sync(uid) {
      for (const o of db.all('SELECT ref FROM orders WHERE user_id=? AND created_at>? ORDER BY created_at DESC LIMIT 3', uid, now() - 7 * 864e5)) {
        const r = await call(`/v1/payments/search?external_reference=${encodeURIComponent(o.ref)}`);
        for (const p of r?.results ?? []) if (p.external_reference === o.ref) record(p);
      }
    },
    waiting: (uid) => Boolean(db.get(`SELECT 1 FROM payments WHERE user_id=? AND status IN ('pending','in_process','authorized') AND at>?`, uid, now() - 7 * 864e5)),
    grant: (uid) => db.run('INSERT INTO payments(id,user_id,status,amount,months,at) VALUES(?,?,?,?,?,?)', `manual-${crypto.randomUUID()}`, uid, 'approved', 0, s.months, now()),
    revoke: (uid) => db.run('UPDATE payments SET voided=1 WHERE user_id=?', uid),
  };
}
