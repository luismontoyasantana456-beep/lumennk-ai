// Datos del estudiante. Viven en el espacio privado de cada persona dentro de la página (nadie más puede leerlos).
import { use, UserError } from './ai.js';

const KINDS = ['materias', 'chats', 'mensajes', 'investigaciones', 'respuestas', 'examenes', 'documentos', 'textos', 'temas'];
const memory = new Map(); // respaldo si no hay almacenamiento: dura mientras la página esté abierta
const timeout = (p, ms, v) => Promise.race([p, new Promise((r) => setTimeout(r, ms, v))]);
const ready = (async () => {
  const [db, user] = await Promise.all([timeout(use('db'), 15000, null), timeout(use('user'), 15000, null)]);
  const id = db && user && await timeout(user.id().catch(() => null), 10000, null);
  return id ? { db, user, uid: id, base: `data/users/${id}` } : null;
})();
export const conn = () => ready;
export const persistent = () => ready.then(Boolean);

export const guard = (fn) => wrap(fn);
const wrap = async (fn) => {
  const LATE = {}, go = async () => { const v = await timeout(fn(), 15000, LATE); if (v === LATE) throw { code: 'timeout' }; return v; };
  try { return await go(); } catch (e) {
    if (e?.code === 'unavailable') { await new Promise((r) => setTimeout(r, 400 + Math.random() * 600)); try { return await go(); } catch (x) { e = x; } }
    if (e instanceof UserError) throw e;
    throw new UserError(e?.code === 'quota_exceeded' ? 'Se llenó tu espacio de Lumennk. Elimina documentos o conversaciones que ya no uses.' : 'No se pudo acceder a tus datos guardados. Revisa tu conexión e inténtalo otra vez.', e?.code);
  }
};
const plain = (o) => JSON.parse(JSON.stringify(o));
const ref = (s, kind, id) => s.db.doc(`${s.base}/datos/${kind}/${id}`);

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export async function list(kind) {
  const s = await ready;
  if (!s) return [...memory].filter(([k]) => k.startsWith(kind + '/')).map(([k, v]) => ({ ...plain(v), id: k.split('/')[1] }));
  const snap = await wrap(() => s.db.collection(`${s.base}/datos/${kind}`).get());
  return snap.docs.map((d) => ({ ...d.data(), id: d.id }));
}
export async function get(kind, id) {
  const s = await ready;
  if (!s) { const v = memory.get(`${kind}/${id}`); return v ? { ...plain(v), id } : null; }
  const snap = await wrap(() => ref(s, kind, id).get());
  return snap.exists ? { ...snap.data(), id } : null;
}
export async function put(kind, id, data) {
  const s = await ready, { id: _, ...body } = plain(data);
  if (!s) { memory.set(`${kind}/${id}`, body); return; }
  await wrap(() => ref(s, kind, id).set(body));
}
export async function del(kind, id) {
  const s = await ready;
  if (!s) { memory.delete(`${kind}/${id}`); return; }
  await wrap(() => ref(s, kind, id).delete());
}
export async function wipe() { for (const k of [...KINDS, 'perfil']) for (const d of await list(k)) await del(k, d.id); }
