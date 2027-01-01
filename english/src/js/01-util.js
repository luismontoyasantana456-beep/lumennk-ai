/* ---------- Utilidades ---------- */
const APP = { nombre: 'Lumennk English', corto: 'Lumennk', version: '1.0.0', clave: 'lumennk-english' };

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

/** Marca un texto como HTML propio y seguro. Todo lo demás se escapa. */
const crudo = (s) => ({ __h: String(s) });
const plano = (v) => v == null || v === false || v === true ? '' : Array.isArray(v) ? v.map(plano).join('') : v.__h !== undefined ? v.__h : esc(v);
/** Plantilla HTML que escapa cada valor insertado. Un booleano solo se escribe si es el valor de un atributo. */
const html = (t, ...v) => crudo(t.reduce((a, s, i) => a + s + (i < v.length ? (typeof v[i] === 'boolean' && s.endsWith('="') ? String(v[i]) : plano(v[i])) : ''), ''));
const pinta = (el, h) => { el.innerHTML = plano(h); return el; };

const baraja = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const toma = (a, n) => baraja(a).slice(0, n);
const uno = (a) => a[Math.floor(Math.random() * a.length)];
const lim = (n, a, b) => Math.min(b, Math.max(a, n));
const pct = (a, b) => b ? Math.round((a / b) * 100) : 0;
const plural = (n, s, p = s + 's') => `${n.toLocaleString('es')} ${n === 1 ? s : p}`;
const sinTilde = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const mayus = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/* Fechas siempre en hora local */
const fecha = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const numDia = (s) => { const [a, m, d] = s.split('-').map(Number); return Math.round(Date.UTC(a, m - 1, d) / 864e5); };
const hoyN = () => numDia(fecha());
const deDia = (n) => { const d = new Date(n * 864e5); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`; };
const bonita = (t) => new Date(t).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' });
const minutos = (s) => s < 60 ? `${Math.round(s)} s` : s < 3600 ? `${Math.round(s / 60)} min` : `${Math.floor(s / 3600)} h ${Math.round((s % 3600) / 60)} min`;

/** Icono de trazo, tomado del conjunto incluido en el archivo. */
const ico = (n, cls = '') => crudo(`<svg class="ico ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONOS[n] || ''}</svg>`);
const perla = (cls = '') => crudo(`<svg class="ico perla ${cls}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="#A5E8F3" stroke="#2492AD" stroke-width="2"/><path d="M7 11q1-4 5-5" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round"/></svg>`);

/* Avisos y diálogos */
function aviso(msg, icono = 'info') {
  const c = $('#avisos');
  const el = document.createElement('div');
  el.className = 'aviso';
  pinta(el, html`${ico(icono)}<span>${msg}</span>`);
  c.append(el);
  while (c.children.length > 3) c.firstChild.remove();
  setTimeout(() => el.classList.add('sale'), 3800);
  setTimeout(() => el.remove(), 4200);
}

/** Abre un diálogo. Devuelve una promesa con el valor del botón pulsado, o '' si se cierra. */
function dialogo({ titulo, cuerpo, botones = [['ok', 'Entendido', 'btn']], clase = '', alAbrir }) {
  return new Promise((listo) => {
    const d = document.createElement('dialog');
    d.className = 'dialogo ' + clase;
    pinta(d, html`<form method="dialog"><div class="dialogo-cab"><h2>${titulo}</h2><button class="icono" value="" aria-label="Cerrar">${ico('x')}</button></div>
      <div class="dialogo-cuerpo">${cuerpo}</div>${botones.length ? html`<div class="dialogo-pie">${botones.map(([v, t, c]) => html`<button class="${c || 'btn suave'}" value="${v}">${t}</button>`)}</div>` : ''}</form>`);
    document.body.append(d);
    d.addEventListener('click', (e) => { if (e.target === d) d.close(''); });
    d.addEventListener('close', () => { listo(d.returnValue || ''); d.remove(); });
    d.returnValue = '';
    d.showModal();
    (d.querySelector('[autofocus]') || d.querySelector('.dialogo-pie .btn') || d.querySelector('button'))?.focus();
    alAbrir?.(d);
  });
}
const confirma = (titulo, cuerpo, si, no = 'Cancelar', peligro = false) =>
  dialogo({ titulo, cuerpo: html`<p>${cuerpo}</p>`, botones: [['', no, 'btn suave'], ['si', si, peligro ? 'btn peligro' : 'btn']] }).then((v) => v === 'si');

function descarga(nombre, datos, tipo) {
  const u = URL.createObjectURL(datos instanceof Blob ? datos : new Blob([datos], { type: tipo }));
  const a = document.createElement('a');
  a.href = u; a.download = nombre; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 5000);
}
