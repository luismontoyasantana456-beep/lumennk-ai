// Cuenta y plan: 10 minutos gratis desde que se registra el correo; después, Pro.
// Quién puede escribir cada cosa lo decide la base de datos (reglas de la página):
//   cuentas/<id>, solicitudes/<id>: cada estudiante la suya; las lee quien administra.
//   pro/<id>, config/pago: solo las escribe quien administra.
import { UserError } from './ai.js';
import { conn, guard } from './store.js';

export const TRIAL = 10 * 60_000, PRICE = 200, MONTHS = 2;
export const plan = { owner: false, email: '', start: 0, until: 0, request: null, link: '', transfer: '' };
let session = null;

const read = async (path) => { const s = await guard(() => session.db.doc(path).get()); return s.exists ? s.data() : null; };
const write = (path, data) => guard(() => session.db.doc(path).set(data));

export async function loadPlan(onChange) {
  session = await conn();
  if (!session) return;
  const id = session.uid;
  const [owner, account, pro, request, config] = await Promise.all([session.user.isOwner().catch(() => false), read(`cuentas/${id}`), read(`pro/${id}`), read(`solicitudes/${id}`), read('config/pago')]);
  Object.assign(plan, { owner, email: account?.email ?? '', start: account?.start ?? 0, until: pro?.until ?? 0, request, link: config?.link ?? '', transfer: config?.transfer ?? '' });
  if (!loadPlan.live) { // Pro se enciende en cuanto se activa, sin recargar
    loadPlan.live = true;
    session.db.doc(`pro/${id}`).onSnapshot((s) => { const until = (s.exists && s.data().until) || 0; if (until !== plan.until) { plan.until = until; onChange?.(); } }, () => {});
  }
}
export const isPro = () => plan.until > Date.now();
export const left = () => plan.start ? Math.max(0, plan.start + TRIAL - Date.now()) : TRIAL;
export const active = () => isPro() || (plan.start > 0 && left() > 0);
/** Se llama antes de cada acción que usa la IA. */
export function requirePlan() { if (!active()) throw new UserError('Terminaron tus 10 minutos gratis. Todo lo que hiciste sigue guardado; con Pro puedes continuar.', 'plan'); }

export const validEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) && e.length <= 120;
export async function register(email) {
  email = String(email).trim().toLowerCase();
  if (!validEmail(email)) throw new UserError('Escribe un correo válido, por ejemplo nombre@correo.com.');
  const start = plan.start || Date.now();
  if (session) await write(`cuentas/${session.uid}`, { email, start });
  Object.assign(plan, { email, start });
}
export async function sendReceipt(reference) {
  reference = String(reference).trim().slice(0, 80);
  if (reference.length < 4) throw new UserError('Escribe el número de operación que aparece en tu comprobante.');
  if (!session) throw new UserError('Aquí no se puede guardar tu pago. Abre Lumennk en Claude con tu sesión iniciada.');
  const r = { reference, at: Date.now() }; await write(`solicitudes/${session.uid}`, r); plan.request = r;
}

/* administración: la base de datos rechaza estas acciones si no es la persona dueña */
const all = async (c) => new Map((await guard(() => session.db.collection(c).get())).docs.map((d) => [d.id, d.data()]));
export async function accounts() {
  const [a, r, p] = await Promise.all([all('cuentas'), all('solicitudes'), all('pro')]);
  return [...a].map(([id, x]) => ({ id, email: String(x.email ?? ''), start: Number(x.start) || 0, request: r.get(id) ?? null, until: p.get(id)?.until ?? 0 }))
    .sort((x, y) => Boolean(y.request) - Boolean(x.request) || y.start - x.start);
}
export async function grant(a) {
  const d = new Date(Math.max(Date.now(), a.until)), day = d.getDate(); d.setMonth(d.getMonth() + MONTHS); if (d.getDate() !== day) d.setDate(0);
  await write(`pro/${a.id}`, { until: d.getTime(), at: Date.now() });
  if (a.request) await guard(() => session.db.doc(`solicitudes/${a.id}`).delete());
  if (a.id === session.uid) plan.request = null;
}
export const revoke = (a) => write(`pro/${a.id}`, { until: 0, at: Date.now() });
export async function savePayment({ link, transfer }) {
  link = String(link).trim(); transfer = String(transfer).trim().slice(0, 400);
  if (link && !(URL.canParse(link) && new URL(link).protocol === 'https:')) throw new UserError('El enlace de cobro debe empezar con https://');
  await write('config/pago', { link, transfer }); Object.assign(plan, { link, transfer });
}
