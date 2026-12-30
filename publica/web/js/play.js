// Compra dentro de la app de Android (Google Play). En el navegador normal no hace nada.
import { api } from './api.js';
import { UserError } from './ai.js';

const METHOD = 'https://play.google.com/billing', KEY = 'lumennk-app';
const fromApp = new URLSearchParams(location.search).get('app') === 'android' || document.referrer.startsWith('android-app://com.lumennk.app');
if (fromApp) { try { sessionStorage.setItem(KEY, '1'); } catch { /* sin almacenamiento */ } if (location.search.includes('app=')) history.replaceState(null, '', location.pathname + location.hash); }
/** Dentro de la app solo se puede cobrar con Google Play; nunca se muestra otra forma de pago. */
export const inApp = fromApp || (() => { try { return sessionStorage.getItem(KEY) === '1'; } catch { return false; } })();

let item = null, service, price, loading;
export const sku = (v) => { if (item !== v) { item = v; loading = undefined; price = undefined; } };
/** Precio según Google; undefined si aún no se consulta y null si no está disponible. */
export const offer = () => price;
export const load = () => loading ??= (async () => {
  try {
    if (!item || !('getDigitalGoodsService' in window)) throw 0;
    service = await window.getDigitalGoodsService(METHOD);
    const [d] = await service.getDetails([item]); if (!d) throw 0;
    price = new Intl.NumberFormat('es-MX', { style: 'currency', currency: d.price.currency, currencyDisplay: 'code' }).format(d.price.value);
  } catch { price = null; setTimeout(() => { loading = undefined; price = undefined; }, 5000); }
})();
const send = (token) => api('POST', '/play/comprar', { token });

/** Abre la compra. Devuelve la cuenta actualizada, o null si la persona canceló. */
export async function buy(tag) {
  let r;
  try { r = await new PaymentRequest([{ supportedMethods: METHOD, data: { sku: item, obfuscatedAccountId: tag } }], { total: { label: 'Lumennk Pro', amount: { currency: 'MXN', value: '0' } } }).show(); }
  catch (e) {
    const m = await restore(); if (m) return m; // ya estaba pagada y faltaba entregarla
    if (e.name === 'AbortError') return null;
    throw new UserError('Google Play no pudo abrir la compra. Inténtalo otra vez.');
  }
  try { const m = await send(r.details.purchaseToken ?? r.details.token); await r.complete('success'); return m; }
  catch (e) { await r.complete('fail').catch(() => {}); throw e; }
}
/** Entrega las compras que Google tiene pagadas y Lumennk aún no registra. */
export async function restore() {
  await load(); if (!service) return null;
  let last = null;
  try { for (const p of await service.listPurchases()) if (p.itemId === item) last = await send(p.purchaseToken).catch(() => null) ?? last; } catch { /* se intenta al volver a abrir */ }
  return last;
}
