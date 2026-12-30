import { Marked } from '/vendor/marked.js';
import DOMPurify from '/vendor/purify.js';
import katex from '/vendor/katex.mjs';

/** Crea elementos sin insertar HTML crudo. */
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k in el && !k.includes('-') && !['list', 'form'].includes(k)) el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(3).filter((k) => k != null && k !== false));
  return el;
}

const tex = (src, displayMode) => katex.renderToString(src, { displayMode, throwOnError: false, trust: false });
const at = (s, re) => { const i = s.search(re); return i < 0 ? undefined : i; };
const marked = new Marked({ gfm: true, breaks: false });
marked.use({ extensions: [
  { name: 'mathBlock', level: 'block', start: (s) => at(s, /\\\[|\$\$/), tokenizer(s) { const m = /^ {0,3}(?:\\\[([\s\S]+?)\\\]|\$\$([\s\S]+?)\$\$)[ \t]*(?:\n|$)/.exec(s); if (m) return { type: 'mathBlock', raw: m[0], src: m[1] ?? m[2] }; }, renderer: (t) => tex(t.src, true) },
  { name: 'mathInline', level: 'inline', start: (s) => at(s, /\\\(|\\\[|\$/), tokenizer(s) {
    let m = /^\\\(([\s\S]+?)\\\)/.exec(s); if (m) return { type: 'mathInline', raw: m[0], src: m[1] };
    m = /^(?:\\\[([\s\S]+?)\\\]|\$\$([\s\S]+?)\$\$)/.exec(s); if (m) return { type: 'mathInline', raw: m[0], src: m[1] ?? m[2], display: true };
    m = /^\$(?![\s\d.,]+(?:\s|$))([^\s$](?:[^$\n]*[^\s$])?)\$(?!\d)/.exec(s); if (m && /[\\^_=+{}]|^[a-zA-Z]$/.test(m[1])) return { type: 'mathInline', raw: m[0], src: m[1] };
  }, renderer: (t) => tex(t.src, t.display) },
] });

DOMPurify.addHook('afterSanitizeAttributes', (n) => { if (n.tagName === 'A') { n.setAttribute('target', '_blank'); n.setAttribute('rel', 'noopener noreferrer'); } });
export function setMd(el, text) { el.innerHTML = DOMPurify.sanitize(marked.parse(text), { FORBID_TAGS: ['img', 'form', 'input', 'button', 'iframe', 'video', 'audio'] }); return el; }
export const md = (text) => setMd(h('div', { className: 'md' }), text);

export async function api(method, url, body, opts = {}) {
  let res;
  try { res = await fetch('/api' + url, { method, body: body instanceof Blob ? body : body && JSON.stringify(body), headers: body ? { 'Content-Type': body instanceof Blob ? 'application/octet-stream' : 'application/json' } : {}, ...opts }); }
  catch { throw new Error('Lumennk no responde. Comprueba que la ventana del servidor siga abierta.'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error ?? 'No se pudo completar la acción.'), { status: res.status, code: data.code });
  return data;
}

/** Lee eventos en vivo del servidor. */
export async function live(url, body, on, signal) {
  let res;
  try { res = await fetch('/api' + url, { method: 'POST', body: JSON.stringify(body ?? {}), headers: { 'Content-Type': 'application/json' }, signal }); }
  catch (e) { if (signal?.aborted) return; throw new Error('Lumennk no responde. Comprueba que la ventana del servidor siga abierta.'); }
  if (!res.ok) { const d = await res.json().catch(() => ({})); throw Object.assign(new Error(d.error ?? 'No se pudo completar la acción.'), { status: res.status, code: d.code }); }
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buf = '', failure, finished = false;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += value;
      for (let i; (i = buf.indexOf('\n\n')) >= 0; buf = buf.slice(i + 2)) {
        const m = /^event: (\w+)\ndata: ([\s\S]*)$/.exec(buf.slice(0, i));
        if (!m) continue;
        const data = JSON.parse(m[2]);
        if (m[1] === 'error') failure = Object.assign(new Error(data.message), { code: data.code });
        else { if (m[1] === 'done') finished = true; on[m[1]]?.(data); }
      }
    }
  } catch (e) { if (signal?.aborted) return; throw new Error('Se cortó la conexión con Lumennk.'); }
  if (failure) throw failure;
  if (!finished && !signal?.aborted) throw new Error('La respuesta se interrumpió. Inténtalo otra vez.');
}

export function toast(msg, err) { const t = h('div', { className: 'toast' + (err ? ' err' : '') }, msg); document.getElementById('toasts').append(t); setTimeout(() => t.remove(), err ? 7000 : 3500); }
export const wait = (text) => h('div', { className: 'wait', role: 'status' }, h('i', { 'aria-hidden': 'true' }, h('b'), h('b'), h('b')), h('span', {}, text));
export const date = (t) => new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }).format(typeof t === 'string' ? new Date(t + 'T12:00') : new Date(t));
/** Pinta Markdown a la velocidad de la pantalla mientras llega el texto. */
export function mdStream(el) { let text = '', queued = false; return { add(t) { text += t; if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; setMd(el, text); }); } }, get text() { return text; } }; }
