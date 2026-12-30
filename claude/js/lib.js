import { loader } from './art.js';
import { Marked } from '../vendor/marked.js';
import DOMPurify from '../vendor/purify.js';
import katex from 'https://cdn.jsdelivr.net/npm/katex@0.19.6/dist/katex.mjs';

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

DOMPurify.addHook('afterSanitizeAttributes', (n) => { if (n.tagName === 'A') n.setAttribute('rel', 'noopener noreferrer'); });
export function setMd(el, text) { el.innerHTML = DOMPurify.sanitize(marked.parse(text), { FORBID_TAGS: ['img', 'form', 'input', 'button', 'iframe', 'video', 'audio'] }); return el; }
export const md = (text) => setMd(h('div', { className: 'md' }), text);

/** Convierte en elemento un dibujo propio (texto fijo de art.js o logo.js; nunca contenido de fuera). */
export const art = (svg) => { const t = document.createElement('template'); t.innerHTML = svg; return t.content.firstElementChild; };
export const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
/** Lluvia de confeti para celebrar un simulacro aprobado. */
export function confetti() {
  if (calm()) return;
  const box = h('div', { className: 'confeti', 'aria-hidden': 'true' }), colors = ['#8A55FF', '#5FD3E8', '#4C6FFF', '#F0532A', '#C9B6FF'];
  for (let i = 0; i < 90; i++) { const b = h('i'); b.style.cssText = `left:${Math.random() * 100}%;background:${colors[i % 5]};--d:${(Math.random() * 1.1).toFixed(2)}s;--t:${(2.2 + Math.random() * 1.8).toFixed(2)}s;--x:${Math.round(Math.random() * 240 - 120)}px;--r:${Math.round(Math.random() * 1400 - 700)}deg`; box.append(b); }
  document.body.append(box); setTimeout(() => box.remove(), 5500);
}

export function toast(msg, err) { const t = h('div', { className: 'toast' + (err ? ' err' : '') }, msg); document.getElementById('toasts').append(t); setTimeout(() => t.remove(), err ? 7000 : 3500); }
export const wait = (text) => h('div', { className: 'wait', role: 'status' }, art(loader()), h('span', {}, text));
export const date = (t) => new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }).format(typeof t === 'string' ? new Date(t + 'T12:00') : new Date(t));
/** Pinta Markdown a la velocidad de la pantalla mientras llega el texto. */
export function mdStream(el) { let text = '', queued = false; return { set(t) { text = t; if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; setMd(el, text); }); } }, get text() { return text; } }; }

/** Confirmación dentro de la página. Resuelve true solo si se acepta. */
export const confirmar = (text, yes) => new Promise((done) => {
  const d = h('dialog', { onclose: () => { d.remove(); done(d.returnValue === 'si'); } }, h('p', {}, text),
    h('div', { className: 'actions' }, h('button', { className: 'btn', onclick: () => d.close('si') }, yes), h('button', { className: 'ghost', onclick: () => d.close('') }, 'Cancelar')));
  document.body.append(d); d.showModal();
});
