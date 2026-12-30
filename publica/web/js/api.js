// Comunicación con el servidor de Lumennk.
import { UserError } from './ai.js';

const OFFLINE = 'No hay conexión con Lumennk. Revisa tu internet e inténtalo otra vez.';
const failed = async (r) => {
  const b = await r.json().catch(() => null);
  if (b?.code === 'login' && r.status === 401) { location.replace('/'); location.reload(); }
  return new UserError(b?.error ?? 'Lumennk no pudo responder. Inténtalo otra vez en un momento.', b?.code);
};
const send = async (method, path, body, signal) => {
  const raw = body instanceof Blob;
  try { return await fetch('/api' + path, { method, signal, headers: body && !raw ? { 'Content-Type': 'application/json' } : {}, body: raw ? body : body && JSON.stringify(body) }); }
  catch (e) { if (signal?.aborted) throw e; throw new UserError(OFFLINE, 'offline'); }
};
export async function api(method, path, body) { const r = await send(method, path, body); if (!r.ok) throw await failed(r); return r.json(); }

/** Respuesta en vivo. Llama a on(evento, datos) y termina al cerrarse la conexión; si la persona la detiene, termina sin error. */
export async function live(path, body, on, signal) {
  let done = false;
  try {
    const r = await send('POST', path, body ?? {}, signal); if (!r.ok) throw await failed(r);
    const reader = r.body.pipeThrough(new TextDecoderStream()).getReader(); let buf = '';
    for (;;) {
      const { value, done: end } = await reader.read(); if (end) break;
      const parts = (buf + value).split('\n\n'); buf = parts.pop();
      for (const p of parts) {
        const event = /^event: (.+)$/m.exec(p)?.[1], data = /^data: (.+)$/m.exec(p)?.[1]; if (!event) continue;
        const d = JSON.parse(data); if (event === 'error') throw new UserError(d.message, d.code);
        if (event === 'done') done = true; on(event, d);
      }
    }
  } catch (e) { if (signal?.aborted) return; if (e instanceof UserError) throw e; throw new UserError(OFFLINE, 'offline'); }
  if (!done && !signal?.aborted) throw new UserError('La respuesta se interrumpió. Inténtalo otra vez.', 'offline');
}
let asking = null;
export const me = (fresh) => { if (fresh || !asking) { const p = api('GET', '/me'); asking = p; p.catch(() => { asking = null; }); } return asking; };
