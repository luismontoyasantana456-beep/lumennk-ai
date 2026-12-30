import { h, md, setMd, toast, wait, date, mdStream, confirmar, art, calm, confetti } from './lib.js';
import { logo, shrimp } from './logo.js';
import { scene, SECTION, SUBJECTS } from './art.js';
import * as app from './backend.js';
import * as cuenta from './plan.js';
import { plan } from './plan.js';

const root = document.getElementById('app');
const state = { user: null, aiReady: true, saved: true, subjects: [] };
let pending = {}; // datos que una sección pasa a la siguiente (materia, documento, temas)
let main, side, renderId = 0;

const ICON = {
  tutor: 'M4 5h16v11H9l-5 4z', investigacion: 'M10 4a6 6 0 1 1 0 12 6 6 0 0 1 0-12zM15 15l5 5', examenes: 'M6 3h12v18H6zM9 9l1.5 1.5L13 8M9 15l1.5 1.5L13 14M15 10h1M15 16h1',
  documentos: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6', enviar: 'M21 3L10 14M21 3l-7 18-4-7-7-4z', progreso: 'M5 20v-6h3v6zM11 20V9h3v11zM17 20V4h3v16z',
};
const icon = (k) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); for (const [a, v] of Object.entries({ viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'aria-hidden': 'true' })) s.setAttribute(a, v); const p = document.createElementNS(s.namespaceURI, 'path'); p.setAttribute('d', ICON[k]); s.append(p); return s; };
const NAV = [['tutor', 'Tutor'], ['investigacion', 'Investigación'], ['examenes', 'Exámenes'], ['documentos', 'Documentos'], ['progreso', 'Progreso']];
const go = (hash, params = {}) => { pending = params; if (location.hash === hash) render(); else location.hash = hash; };
const setHash = (hash) => { try { history.replaceState(null, '', hash); } catch { /* el marco no lo permite: la dirección se queda igual */ } };
const link = (path, params) => ({ href: `#${path}`, onclick: (e) => { e.preventDefault(); go(`#${path}`, params); } });
/** Encabezado de sección con su ilustración. */
const hero = (kind, title, lead) => h('header', { className: 'hero' }, h('div', {}, h('h1', {}, title), h('p', { className: 'lead' }, lead)), art(SECTION[kind]()));
const fail = (e) => toast(e.message, true);
/** Reportar una respuesta de la IA (solo versión pública; Google Play lo exige). */
const flag = (kind, text) => web?.flag(ctx(), kind, text) ?? '';
const errorBox = (e) => h('div', { className: 'error', role: 'alert' }, e.message, e.code === 'plan' && [' ', h('a', { href: '#pro' }, 'Ver el plan Pro')]);
const subjectSelect = (value, props = {}) => h('select', { name: 'subject_id', ...props }, h('option', { value: '' }, 'Sin materia'), state.subjects.map((s) => h('option', { value: s.id, selected: s.id === value }, s.name)));
const subjectName = (id) => state.subjects.find((s) => s.id === id)?.name;
const remove = (what, fn, after) => async () => { if (!await confirmar(`¿Eliminar ${what}? No se puede deshacer.`, 'Eliminar')) return; try { await fn(); toast('Eliminado'); after(); } catch (e) { fail(e); } };
const form = (f) => Object.fromEntries(new FormData(f));
const loadSubjects = async () => { state.subjects = await app.subjects(); };
/** Bloquea el botón mientras dura la acción y muestra el error junto al formulario. */
const submit = (fn, busyText) => async (ev) => {
  ev.preventDefault(); const f = ev.currentTarget, b = f.querySelector('.btn'), label = b.textContent;
  f.querySelector('.error')?.remove(); b.disabled = true; if (busyText) b.textContent = busyText;
  try { await fn(form(f), f); } catch (e) { f.append(errorBox(e)); } finally { b.disabled = false; b.textContent = label; }
};

/* ---------- plan ---------- */
// La versión pública (publica/web/js/plan.js) aporta sus propias pantallas de acceso, pago y administración en `cuenta.web`.
const web = cuenta.web, ctx = () => ({ main, state, submit, render, boot, go, setHash, clock, fail, link });
const clock = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function planBox() { const el = h('a', { className: 'plan', href: '#pro' }); paintPlan(el); return el; }
function paintPlan(el) {
  if (plan.admin) { el.href = '#administrar'; el.replaceChildren(h('div', { className: 'fila' }, h('b', {}, 'Administrar'))); return; }
  if (cuenta.isPro()) { if (el.dataset.is !== 'pro') { el.dataset.is = 'pro'; el.className = 'plan'; el.replaceChildren(h('div', { className: 'fila' }, h('b', {}, 'Pro'), h('span', { className: 'rot' }, `hasta el ${date(plan.until)}`))); } return; }
  if (el.dataset.is !== 'gratis') { el.dataset.is = 'gratis'; el.replaceChildren(h('div', { className: 'fila' }, h('span', { className: 'rot' }, 'Prueba gratis'), h('b', { className: 'num' })), h('div', { className: 'via' }, h('i')), h('span', { className: 'mas' }, 'Pasar a Pro')); }
  const ms = cuenta.left(); el.querySelector('.num').textContent = ms ? clock(ms) : 'Terminó'; el.querySelector('.via i').style.width = `${ms / cuenta.TRIAL * 100}%`; el.classList.toggle('poco', ms < 120_000);
}
let wasActive = false;
setInterval(() => {
  const el = root.querySelector('.plan'); if (el) paintPlan(el);
  const now = cuenta.active(); if (wasActive && !now && main) toast('Terminaron tus 10 minutos gratis. Lo que hiciste quedó guardado.', true); wasActive = now;
}, 1000);
function proView() {
  if (web) return web.pro(ctx());
  const pro = cuenta.isPro(), ended = !cuenta.active(), payable = plan.link || plan.transfer;
  const receipt = plan.request ? h('div', { className: 'empty' }, h('b', {}, 'Tu pago está en revisión. '), `Recibimos el número de operación ${plan.request.reference}. Pro se activa aquí en cuanto se confirme.`)
    : h('form', { className: 'panel grid', onsubmit: submit(async () => { await cuenta.sendReceipt(document.getElementById('operacion').value); toast('Comprobante enviado'); render(); }, 'Enviando') }, h('label', { className: 'f' }, 'Número de operación de tu pago', h('input', { id: 'operacion', maxLength: 80, required: true, autocomplete: 'off' })), h('button', { className: 'btn' }, 'Enviar comprobante'));
  main.replaceChildren(h('div', { className: 'page' },
    h('h1', {}, pro ? 'Ya tienes Lumennk Pro' : ended ? `${state.user.name ? `${state.user.name}, t` : 'T'}erminaron tus 10 minutos gratis` : 'Estudia sin reloj con Pro'),
    h('p', { className: 'lead' }, pro ? `Tu plan está activo hasta el ${date(plan.until)}.` : ended ? 'Todo lo que hiciste está guardado y puedes leerlo en cada sección. Para seguir usando la IA, activa Pro.' : `Te quedan ${clock(cuenta.left())} de prueba. Puedes activar Pro cuando quieras.`),
    h('div', { className: 'planes' },
      h('section', { className: 'oferta' }, h('h2', {}, 'Gratis'), h('p', { className: 'precio' }, '$0'), h('p', { className: 'muted', style: 'margin:0' }, 'Una sola vez'), h('ul', {}, ['10 minutos con todas las funciones', 'Tu trabajo queda guardado', 'Puedes leerlo cuando quieras'].map((t) => h('li', {}, t)))),
      h('section', { className: 'oferta pro' }, h('h2', {}, 'Pro'), h('p', { className: 'precio' }, `$${cuenta.PRICE} MXN`), h('p', { style: 'margin:0' }, `Por ${cuenta.MONTHS} meses. No se renueva solo.`),
        h('ul', {}, ['Pláticas con el tutor sin límite de tiempo', 'Investigación con fuentes reales y referencias APA', 'Simulacros con calificación y repaso de errores', 'Tus PDF, Word y fotos de apuntes', 'Progreso por materia y tema'].map((t) => h('li', {}, t))),
        !pro && plan.link.startsWith('https://') && h('a', { className: 'btn', href: plan.link, rel: 'noopener noreferrer' }, `Pagar $${cuenta.PRICE}`),
        !pro && plan.transfer && h('p', { className: 'nota', style: 'white-space:pre-wrap' }, `Por transferencia:\n${plan.transfer}`),
        !pro && !payable && h('p', { className: 'nota' }, plan.owner ? 'Falta tu enlace de cobro para que aparezca el botón de pago.' : 'El pago todavía no está disponible. Vuelve pronto.'),
        h('p', { className: 'nota' }, 'Las respuestas usan tu cuenta de Claude y cuentan para sus límites de uso.'))),
    !pro && payable && [h('h2', {}, '¿Ya pagaste?'), h('p', {}, 'Escribe el número de operación de tu comprobante para que activemos tu plan.'), receipt],
    plan.owner && h('p', { style: 'margin-top:1.6rem' }, h('a', { className: 'ghost', href: '#administrar' }, 'Administrar cobros y cuentas'))));
}
async function adminView(id, q, alive) {
  if (web) return web.admin(ctx(), alive);
  if (!plan.owner) throw new Error('Esta sección es solo para quien administra Lumennk.');
  const rows = await cuenta.accounts(); if (!alive()) return;
  const act = (fn, done) => async (e) => { const b = e.currentTarget; b.disabled = true; try { await fn(); toast(done); render(); } catch (x) { b.disabled = false; fail(x); } };
  const link = h('input', { id: 'cobro-enlace', type: 'url', value: plan.link, placeholder: 'https://', maxLength: 500 }), transfer = h('textarea', { id: 'cobro-transferencia', rows: 3, maxLength: 400, value: plan.transfer, placeholder: 'Banco, titular y CLABE' });
  main.replaceChildren(h('div', { className: 'page' }, h('a', { className: 'back', href: '#pro' }, 'Ver el plan como estudiante'), h('h1', {}, 'Cobros y cuentas'), h('p', { className: 'lead' }, `Pega el enlace de cobro de $${cuenta.PRICE} que creas en Mercado Pago u otro servicio. Cuando llegue un comprobante, revisa que el dinero esté en tu cuenta y activa Pro.`),
    h('form', { className: 'panel pila', onsubmit: submit(async () => { await cuenta.savePayment({ link: link.value, transfer: transfer.value }); toast('Guardado'); }) }, h('label', { className: 'f' }, 'Enlace de cobro', link), h('label', { className: 'f' }, 'Datos para transferencia (opcional; los verán los estudiantes)', transfer), h('div', {}, h('button', { className: 'btn' }, 'Guardar cobro'))),
    h('h2', {}, `Cuentas (${rows.length})`), rows.length ? h('ul', { className: 'items' }, rows.map((a) => h('li', { className: 'cuenta' }, h('div', { className: 't' }, h('b', {}, a.email), h('div', { className: 'small muted' }, `Entró el ${date(a.start)}`), a.request && h('div', {}, `Operación: ${a.request.reference}, ${date(a.request.at)}`)),
      h('span', { className: `tag ${a.until > Date.now() ? 'good' : a.request ? 'bad' : ''}` }, a.until > Date.now() ? `Pro hasta el ${date(a.until)}` : a.request ? 'Pago por revisar' : Date.now() < a.start + cuenta.TRIAL ? 'En prueba' : 'Prueba terminada'),
      h('button', { className: 'ghost', onclick: act(() => cuenta.grant(a), 'Pro activado') }, a.until > Date.now() ? 'Sumar 2 meses' : 'Activar Pro'), a.until > Date.now() && h('button', { className: 'link', onclick: act(() => cuenta.revoke(a), 'Pro desactivado') }, 'Quitar'))))
      : h('p', { className: 'empty' }, 'Todavía no hay cuentas registradas.')));
}

/* ---------- marco ---------- */
function frame() {
  side = h('div', { className: 'recent' });
  main = h('main');
  root.replaceChildren(h('div', { className: 'shell' }, h('aside', { className: 'side' },
    h('a', { className: 'brand', href: '#inicio', title: 'Volver al inicio' }, art(logo())),
    h('a', { className: 'btn nuevo', href: '#inicio' }, 'Estudiar otro tema'),
    h('nav', { className: 'nav', 'aria-label': 'Secciones' }, NAV.map(([k, t]) => h('a', { href: `#${k}`, 'data-k': k }, icon(k), t))), side,
    planBox(), h('div', { className: 'who' }, h('span', {}, state.user.name), h('a', { href: '#ajustes', 'data-k': 'ajustes' }, 'Ajustes'))), main));
}
async function recent(section, id) {
  if (!['tutor', 'investigacion'].includes(section)) return side.replaceChildren();
  const isChat = section === 'tutor';
  const rows = await (isChat ? app.chats() : app.researches());
  side.replaceChildren(h('p', { className: 'small muted' }, rows.length ? (isChat ? 'Conversaciones' : 'Investigaciones') : 'Lo que hagas aquí se guarda en esta lista.'), ...rows.map((r) => h('div', { className: 'row' + (r.id === id ? ' on' : '') },
    h('a', { href: `#${section}-${r.id}`, title: r.title ?? r.question }, r.title ?? r.question),
    h('button', { className: 'x', 'aria-label': `Eliminar ${r.title ?? r.question}`, onclick: remove(isChat ? 'esta conversación' : 'esta investigación', () => isChat ? app.removeChat(r.id) : app.removeResearch(r.id), () => r.id === id ? go(`#${section}`) : recent(section, id)) }, '×'))));
}

/* ---------- tutor ---------- */
async function tutorView(id, q, alive) {
  let chat = id ? await app.chat(id) : null;
  const docs = chat ? [] : await app.documents();
  if (!alive()) return;
  let ctl = null;
  const thread = h('div', { className: 'thread' });
  const input = h('textarea', { id: 'tutor-mensaje', rows: 1, maxLength: 20000, placeholder: chat ? 'Responde o pregunta algo más' : '¿Qué quieres entender hoy?', 'aria-label': 'Mensaje para el tutor' });
  const grow = () => { input.form?.classList.toggle('vacio', !input.value.trim()); input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 220) + 'px'; };
  const subject = subjectSelect(q.materia, { 'aria-label': 'Materia' });
  const doc = h('select', { 'aria-label': 'Documento' }, h('option', { value: '' }, 'Sin documento'), docs.map((d) => h('option', { value: d.id, selected: d.id === q.doc }, d.name)));
  const send = h('button', { className: 'btn enviar', 'aria-label': 'Enviar', title: 'Enviar' }, icon('enviar'));
  const stop = h('button', { className: 'ghost detener', type: 'button', hidden: true, 'aria-label': 'Detener', title: 'Detener', onclick: () => ctl?.abort() });
  const context = h('div', { className: 'actions' }, chat ? h('span', { className: 'small muted' }, [subjectName(chat.subject_id), chat.document].filter(Boolean).join(', ')) : [state.subjects.length > 0 && subject, docs.length > 0 && doc]);
  const near = () => innerHeight + scrollY > document.documentElement.scrollHeight - 160;

  const ask = async (message) => {
    if (ctl) return;
    ctl = new AbortController();
    thread.querySelector('.intro')?.remove(); thread.querySelector('.error')?.remove();
    const mine = h('div', { className: 'msg user' }, message), out = h('div', { className: 'md vivo' }), w = wait('Pensando la explicación');
    thread.append(mine, w, out); input.value = ''; grow(); input.form.classList.add('enviando'); setTimeout(() => { input.form?.classList.remove('enviando'); if (ctl) { send.hidden = true; stop.hidden = false; } }, calm() ? 0 : 380);
    scrollTo(0, document.documentElement.scrollHeight);
    const s = mdStream(out), wasNew = !chat; let saved = null;
    try {
      saved = await app.tutor({ message, chat_id: chat?.id, subject_id: subject.value || null, document_id: doc.value || null }, {
        text: (t) => { const f = near(); w.remove(); s.set(t); if (f) requestAnimationFrame(() => scrollTo(0, document.documentElement.scrollHeight)); },
        title: () => { if (main.contains(thread) && chat) recent('tutor', chat.id).catch(() => {}); },
      }, ctl.signal);
      if (!saved) { mine.remove(); input.value = message; grow(); }
    } catch (e) {
      thread.append(errorBox(e)); saved = e.saved;
      if (!saved && !s.text) { mine.remove(); input.value = message; grow(); }
      if (e.code === 'refused') out.remove();
    }
    if (s.text && out.isConnected) out.after(flag('tutor', () => s.text));
    if (saved && wasNew) chat = { id: saved };
    w.remove(); out.classList.remove('vivo'); ctl = null; send.hidden = false; stop.hidden = true;
    if (main.contains(thread) && chat) {
      if (wasNew) { setHash(`#tutor-${chat.id}`); context.replaceChildren(); input.placeholder = 'Responde o pregunta algo más'; }
      recent('tutor', chat.id).catch(() => {}); input.focus({ preventScroll: true });
    }
  };
  if (chat) thread.append(...chat.messages.map((m) => m.role === 'user' ? h('div', { className: 'msg user' }, m.content) : h('div', {}, md(m.content), flag('tutor', () => m.content))));
  else {
    const starts = [[3, 'Explícame la fotosíntesis paso a paso'], [0, 'Enséñame a resolver ecuaciones de segundo grado'], [1, 'Ponme un ejercicio de leyes de Newton y revisa mi respuesta'], [5, 'Ayúdame a armar un plan para un extraordinario en 7 días']];
    thread.append(h('div', { className: 'intro' }, h('div', { className: 'welcome' }, art(scene()), h('div', {}, h('h1', {}, `Hola${state.user.name ? `, ${state.user.name}` : ''}. ¿Qué tema se te está atorando?`), h('p', { className: 'lead', style: 'margin:0' }, 'Pregunta como te salga. Lo vemos por pasos, con un ejemplo y un ejercicio para comprobar que quedó claro.'))),
      h('div', { className: 'starts' }, starts.map(([k, t]) => h('button', { onclick: () => ask(t) }, art(SUBJECTS[k].art), h('span', {}, t))))));
  }
  main.replaceChildren(h('div', { className: 'chat' }, thread, h('div', { className: 'composer' }, h('form', { onsubmit: (e) => { e.preventDefault(); const t = input.value.trim(); if (t) ask(t); } }, input, h('div', { className: 'bar' }, context, h('div', { className: 'actions' }, stop, send))))));
  input.addEventListener('input', grow);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); input.form.requestSubmit(); } });
  grow();
  if (chat) scrollTo(0, document.documentElement.scrollHeight);
  if (q.auto && q.q) return ask(q.q);
  if (q.q) { input.value = q.q; grow(); }
  input.focus({ preventScroll: true });
}

/* ---------- investigación ---------- */
const people = (s) => s.authors.slice(0, 4).map((a) => a.name).join(', ') + ((s.total ?? s.authors.length) > 4 ? ` y ${(s.total ?? s.authors.length) - 4} más` : '');
function sourceItem(s, n) {
  return h('li', { className: 'source', id: n ? `fuente-${n}` : null }, h('span', { className: 'n' }, n ?? ''), h('div', {},
    h('h3', {}, h('a', { href: s.url, rel: 'noopener noreferrer' }, s.title)), h('p', {}, people(s)),
    h('p', { className: 'small muted' }, [s.date || s.year, s.venue, s.citations != null && `${s.citations.toLocaleString('es-MX')} ${s.citations === 1 ? 'cita' : 'citas'}`, `Encontrado en ${s.foundIn.join(', ')}`].filter(Boolean).join('. ')),
    h('p', { className: 'small' }, h('a', { href: s.url, rel: 'noopener noreferrer' }, s.url), s.pdf && s.pdf !== s.url && [' ', h('a', { href: s.pdf, rel: 'noopener noreferrer' }, 'Texto completo')]),
    h('details', {}, h('summary', {}, 'Resumen original'), h('p', { className: 'small' }, s.abstract)),
    h('details', {}, h('summary', {}, 'Referencia APA'), h('p', { className: 'ref small' }, s.apa), h('button', { className: 'ghost', onclick: () => copy(s.apa) }, 'Copiar referencia'))));
}
const copy = async (t) => { try { await navigator.clipboard.writeText(t); toast('Copiado'); } catch { toast('El navegador no permitió copiar. Selecciona el texto y cópialo.', true); } };
/** Convierte los [n] del texto en botones que llevan a la fuente. */
function linkCites(el, cited) {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), nodes = [];
  while (walker.nextNode()) if (/\[\d+\]/.test(walker.currentNode.data) && !walker.currentNode.parentElement.closest('.katex,code')) nodes.push(walker.currentNode);
  for (const n of nodes) n.replaceWith(...n.data.split(/(\[\d+\])/).map((p) => {
    const i = Number(/^\[(\d+)\]$/.exec(p)?.[1]); const s = cited[i - 1]; if (!s) return p;
    return h('button', { className: 'cite', title: `${people(s)} (${s.year}). ${s.title}`, 'aria-label': `Fuente ${i}`, onclick: () => { const t = document.getElementById(`fuente-${i}`); t.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); t.classList.add('hit'); setTimeout(() => t.classList.remove('hit'), 1800); } }, i);
  }));
  return el;
}
function researchResult(r) {
  const { cited, others, queries } = r.sources;
  return h('div', {}, linkCites(md(r.answer), cited), flag('investigación', () => r.answer),
    cited.length > 0 && [h('div', { className: 'actions', style: 'justify-content:space-between;margin-top:2.4rem' }, h('h2', { style: 'margin:0' }, `Fuentes citadas (${cited.length})`), h('button', { className: 'ghost', onclick: () => copy(cited.map((s) => s.apa).join('\n\n')) }, 'Copiar todas en APA')),
      h('p', { className: 'small muted' }, 'Los datos vienen directo de las bases académicas. Abre el enlace para comprobar la publicación antes de citarla.'), h('ol', { className: 'sources' }, cited.map((s, i) => sourceItem(s, i + 1)))],
    others.length > 0 && h('details', { style: 'margin-top:1.5rem' }, h('summary', {}, `Otras ${others.length} publicaciones encontradas que no se citaron`), h('ul', { className: 'sources' }, others.map((s) => sourceItem(s)))),
    h('p', { className: 'small muted', style: 'margin-top:1.5rem' }, `Búsquedas realizadas: ${queries.join('; ')}.`));
}
async function researchView(id, q, alive) {
  const saved = id ? await app.research(id) : null;
  if (!alive()) return;
  const out = h('div', { style: 'margin-top:2rem' });
  if (saved) return main.replaceChildren(h('div', { className: 'page' }, h('a', { className: 'back', ...link('investigacion') }, 'Nueva investigación'), h('h1', {}, saved.question), h('p', { className: 'muted small' }, date(saved.created_at)), researchResult(saved)));
  let ctl = null;
  const stop = h('button', { type: 'button', className: 'ghost', hidden: true, onclick: () => ctl?.abort() }, 'Detener');
  const year = new Date().getFullYear();
  const f = h('form', { className: 'panel grid', onsubmit: submit(async (d) => {
    ctl = new AbortController(); stop.hidden = false;
    const w = wait('Preparando la búsqueda'), label = w.querySelector('span'), bases = h('ul', { className: 'bases' }), text = h('div', { className: 'md' }), s = mdStream(text);
    out.replaceChildren(w, bases, text);
    try {
      const r = await app.investigate(d, (kind, e) => {
        if (kind === 'step') label.textContent = e.text;
        if (kind === 'source') bases.append(h('li', { className: e.ok ? '' : 'off' }, e.ok ? `${e.source}: ${e.count} resultados` : `${e.source}: ${e.reason}`));
        if (kind === 'delta') { label.textContent = 'Escribiendo la respuesta con sus citas'; s.set(e.text); }
      }, ctl.signal);
      if (r) requestAnimationFrame(() => { out.replaceChildren(h('h1', {}, r.question), bases, r.unsaved ? h('div', { className: 'error' }, `Esta investigación no se guardó. ${r.unsaved}`) : '', researchResult(r)); });
      if (r && !r.unsaved && main.contains(out)) { setHash(`#investigacion-${r.id}`); recent('investigacion', r.id).catch(() => {}); }
      if (ctl.signal.aborted) out.replaceChildren(h('p', { className: 'muted' }, 'Búsqueda detenida.'));
    } catch (e) { w.remove(); throw e; } finally { stop.hidden = true; ctl = null; }
  }, 'Investigando') },
    h('label', { className: 'f wide' }, 'Pregunta o tema', h('textarea', { id: 'pregunta', name: 'question', rows: 2, required: true, maxLength: 1000, value: q.q ?? '', placeholder: 'Por ejemplo: ¿Cómo afecta dormir poco a la memoria de los adolescentes?' })),
    state.subjects.length > 0 && h('label', { className: 'f' }, 'Materia', subjectSelect()),
    h('label', { className: 'f' }, 'Publicado desde', h('select', { name: 'from' }, h('option', { value: '' }, 'Cualquier año'), [3, 5, 10, 20].map((n) => h('option', { value: year - n }, `${year - n}`)))),
    h('div', { className: 'actions' }, h('button', { className: 'btn' }, 'Investigar'), stop));
  main.replaceChildren(h('div', { className: 'page' }, hero('investigacion', 'Investiga con publicaciones reales', 'Busca en OpenAlex, Crossref, Europe PMC y DOAJ' + (web ? '' : ' a través de tu conector TinyFish') + '. Cada afirmación lleva a la publicación que la respalda, y si no hay evidencia suficiente te lo dice.'), f, out));
}

/* ---------- exámenes ---------- */
const celebrated = new Set();
/** Calificación que sube hasta su valor la primera vez que se muestra. */
function countUp(score, id, pass) {
  const el = h('strong', { className: 'num' }, score.toFixed(1)); if (calm() || celebrated.has(id)) return el;
  celebrated.add(id); if (pass) setTimeout(confetti, 500);
  const from = performance.now(), step = (now) => { const p = Math.max(0, Math.min(1, (now - from) / 1000)); el.textContent = (score * (1 - (1 - p) ** 3)).toFixed(1); if (p < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step); return el;
}
const scoreTag = (s) => h('span', { className: `tag num ${s >= 6 ? 'good' : 'bad'}` }, `${s.toFixed(1)} ${s >= 6 ? 'aprobado' : 'no aprobado'}`);
async function examsView(id, q, alive) {
  if (id) return examView(id, alive);
  const [exams, docs] = await Promise.all([app.exams(), app.documents()]);
  if (!alive()) return;
  const status = h('div', { className: 'wide' });
  main.replaceChildren(h('div', { className: 'page' }, hero('examenes', 'Practica antes del examen', 'Arma un simulacro nuevo, respóndelo y recibe calificación sobre 10 con la explicación de cada error.'),
    h('form', { className: 'panel grid', onsubmit: submit(async (d) => {
      const w = wait('Escribiendo y resolviendo las preguntas. Puede tardar uno o dos minutos.'); status.replaceChildren(w);
      try { const id = await app.createExam(d); if (status.isConnected) go(`#examenes-${id}`); else toast('Tu simulacro está listo en Exámenes'); } finally { w.remove(); }
    }, 'Creando') },
      h('label', { className: 'f' }, 'Materia', subjectSelect(q.materia)),
      h('label', { className: 'f' }, 'Documento', h('select', { name: 'document_id' }, h('option', { value: '' }, 'Ninguno'), docs.map((d) => h('option', { value: d.id, selected: d.id === q.doc }, d.name)))),
      h('label', { className: 'f wide' }, 'Temas', h('input', { id: 'temas', name: 'topics', maxLength: 1000, value: q.temas ?? '', placeholder: 'Por ejemplo: derivadas, regla de la cadena, máximos y mínimos' })),
      h('label', { className: 'f' }, 'Preguntas', h('select', { name: 'count' }, [5, 10, 15, 20].map((n) => h('option', { value: n, selected: n === 10 }, `${n}`)))),
      h('label', { className: 'f' }, 'Tipo', h('select', { name: 'type' }, [['mixto', 'Mixto'], ['opcion_multiple', 'Opción múltiple'], ['abierta', 'Preguntas abiertas']].map(([v, t]) => h('option', { value: v }, t)))),
      h('label', { className: 'f' }, 'Tiempo', h('select', { name: 'minutes' }, h('option', { value: '' }, 'Sin límite'), [10, 20, 30, 60, 90].map((n) => h('option', { value: n }, `${n} minutos`)))),
      h('button', { className: 'btn' }, 'Crear simulacro'), status),
    h('h2', {}, 'Tus simulacros'),
    exams.length ? h('ul', { className: 'items' }, exams.map((e) => h('li', {}, h('div', { className: 't' }, h('a', { href: `#examenes-${e.id}` }, e.title), h('div', { className: 'small muted' }, [subjectName(e.subject_id), `${e.total} preguntas`, date(e.created_at)].filter(Boolean).join(', '))),
      e.submitted_at ? scoreTag(e.score) : h('span', { className: 'tag' }, 'Pendiente'), h('button', { className: 'x', 'aria-label': `Eliminar ${e.title}`, onclick: remove('este simulacro', () => app.removeExam(e.id), render) }, '×')))) : h('p', { className: 'empty' }, 'Todavía no hay simulacros. Elige una materia o escribe los temas y crea el primero.')));
}
async function examView(id, alive) {
  const e = await app.exam(id);
  if (!alive()) return;
  if (e.submitted_at) return examResult(e);
  const key = `lumennk-examen-${id}`;
  let saved; try { saved = JSON.parse(localStorage.getItem(key)); } catch { /* sin borrador */ }
  saved ??= { start: Date.now(), answers: e.questions.map(() => null) };
  const save = () => { try { localStorage.setItem(key, JSON.stringify(saved)); } catch { /* el borrador dura mientras la página siga abierta */ } count.textContent = `${saved.answers.filter((a) => a !== null && a !== '').length} de ${e.questions.length} respondidas`; };
  const count = h('span', { className: 'num' }), clock = h('strong', { className: 'num' });
  let sent = false;
  const f = h('form', { onsubmit: submit(async () => {
    const blank = saved.answers.filter((a) => a === null || a === '').length;
    if (blank && !timeUp && !await confirmar(`Te faltan ${blank} por responder. ¿Entregar de todos modos?`, 'Entregar')) return;
    sent = true; const w = wait('Calificando tus respuestas'); f.append(w);
    try { await app.submitExam(id, saved.answers); try { localStorage.removeItem(key); } catch { /* nada que borrar */ } if (f.isConnected) { render(); scrollTo(0, 0); } } finally { w.remove(); }
  }, 'Calificando') }, e.questions.map((q, i) => h('fieldset', { className: 'q' }, h('legend', {}, h('strong', {}, `Pregunta ${i + 1}`), md(q.enunciado)),
    q.tipo === 'abierta' ? h('textarea', { rows: 5, maxLength: 5000, 'aria-label': `Respuesta ${i + 1}`, placeholder: 'Escribe tu procedimiento y tu respuesta', value: saved.answers[i] ?? '', oninput: (ev) => { saved.answers[i] = ev.target.value; save(); } })
      : q.opciones.map((o, j) => h('label', { className: 'opt' }, h('input', { type: 'radio', name: `q${i}`, checked: saved.answers[i] === j, onchange: () => { saved.answers[i] = j; save(); } }), md(o))))), h('button', { className: 'btn' }, 'Entregar y calificar'));
  let timeUp = false;
  main.replaceChildren(h('div', { className: 'page' }, h('h1', {}, e.title), h('div', { className: 'sticky' }, count, e.minutes && clock), f));
  save();
  if (e.minutes) {
    const tick = () => {
      if (!f.isConnected) return clearInterval(t);
      const left = Math.max(0, Math.ceil((saved.start + e.minutes * 60e3 - Date.now()) / 1000));
      clock.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
      if (!left) { clearInterval(t); timeUp = true; if (!sent) { toast('Se acabó el tiempo. Calificando tu simulacro.'); f.requestSubmit(); } }
    };
    const t = setInterval(tick, 1000); tick();
  }
}
const tutorLink = (tema, sid) => link('tutor', { q: `Fallé en «${tema}» en un simulacro. Explícamelo desde cero con un ejemplo y ponme un ejercicio.`, materia: sid });
function examResult(e) {
  const { result: r } = e, pass = e.score >= 6, weak = r.topics.filter((t) => t.dominio < 70);
  main.replaceChildren(h('div', { className: 'page' }, h('a', { className: 'back', href: '#examenes' }, 'Todos los simulacros'), h('h1', {}, e.title),
    h('div', { className: `score ${pass ? 'pass' : ''}` }, pass && art(shrimp()), countUp(e.score, e.id, pass), h('div', {}, h('p', {}, h('b', {}, pass ? 'Aprobado' : 'Aún no alcanza para aprobar'), ` sobre 10, el mínimo es 6.`), r.advice && h('p', {}, r.advice))),
    h('h2', {}, 'Dominio por tema'), r.topics.map((t) => meter(t, e.subject_id)),
    weak.length > 0 && h('p', { style: 'margin-top:1.2rem' }, h('a', { className: 'btn', ...link('examenes', { temas: weak.map((t) => t.tema).join(', '), materia: e.subject_id }) }, 'Practicar los temas débiles')),
    h('h2', {}, 'Revisión'), e.questions.map((q, i) => {
      const d = r.detail[i], a = e.answers[i];
      return h('section', { className: 'q' }, h('p', { className: 'actions', style: 'margin:0 0 .5rem' }, h('strong', {}, `Pregunta ${i + 1}`), h('span', { className: `tag ${d.puntaje >= 70 ? 'good' : 'bad'}` }, d.sin_responder ? 'Sin responder' : d.puntaje === 100 ? 'Correcta' : d.puntaje === 0 ? 'Incorrecta' : `${d.puntaje} de 100`), h('span', { className: 'small muted' }, d.tema)), md(q.enunciado),
        q.tipo === 'abierta' ? !d.sin_responder && h('div', { className: 'ref', style: 'white-space:pre-wrap' }, a) : q.opciones.map((o, j) => h('div', { className: `opt done ${j === d.indice_correcto ? 'good' : j === a ? 'bad' : ''}` }, h('div', { style: 'flex:1' }, md(o)), j === d.indice_correcto ? h('span', { className: 'small' }, 'Correcta') : j === a && h('span', { className: 'small' }, 'Tu respuesta'))),
        d.explicacion && md(d.explicacion), h('details', {}, h('summary', {}, 'Ver la solución paso a paso'), md(d.solucion)), flag('simulacro', () => [q.enunciado, d.explicacion, d.solucion].filter(Boolean).join('\n\n')));
    })));
}
const meter = (t, sid) => h('div', { className: 'meter' }, h('span', {}, t.tema, t.dominio < 70 && [' ', h('span', { className: 'tag bad' }, 'Reforzar')]),
  h('span', { className: 'px', role: 'img', 'aria-label': `Dominio ${t.dominio} por ciento`, title: `${t.dominio}% en ${t.total ?? t.preguntas} preguntas` }, h('b', { className: t.dominio < 70 ? 'low' : '', style: `width:${t.dominio}%` })), h('span', { className: 'num' }, `${t.dominio}%`), h('a', { className: 'link', ...tutorLink(t.tema, sid) }, 'Repasar'));

/* ---------- documentos ---------- */
const kb = (n) => n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1000))} KB`;
async function docsView(id, q, alive) {
  if (id) return docView(id, alive);
  const docs = await app.documents();
  if (!alive()) return;
  const sel = subjectSelect(null, { 'aria-label': 'Materia del documento' }), status = h('div');
  const upload = async (files) => {
    let last; const errors = [];
    for (const f of files) {
      const w = wait(`Abriendo ${f.name}`); status.replaceChildren(w);
      try { last = await app.addDocument(f, sel.value, (t) => { w.querySelector('span').textContent = t; }); } catch (e) { errors.push(h('div', { className: 'error', role: 'alert' }, h('b', {}, f.name), `: ${e.message}`)); }
    }
    status.replaceChildren(...errors); if (last && drop.isConnected && !errors.length) files.length === 1 ? go(`#documentos-${last}`) : render();
  };
  const drop = h('label', { className: 'drop', ondragover: (e) => { e.preventDefault(); drop.classList.add('over'); }, ondragleave: () => drop.classList.remove('over'), ondrop: (e) => { e.preventDefault(); drop.classList.remove('over'); upload([...e.dataTransfer.files]); } },
    h('strong', {}, 'Elige archivos o arrástralos aquí'), h('span', { className: 'small muted' }, web ? 'PDF, Word, texto o fotos de tus apuntes. Hasta 20 MB cada uno.' : 'PDF, Word, texto o fotos de tus apuntes. Hasta 40 MB. Se guarda el texto, no el archivo.'), h('input', { type: 'file', className: 'sr', multiple: true, accept: '.pdf,.docx,.txt,.md,.csv,.jpg,.jpeg,.png,.webp', onchange: (e) => upload([...e.target.files]) }));
  main.replaceChildren(h('div', { className: 'page' }, hero('documentos', 'Estudia con tus propios apuntes', 'Sube tus materiales para resumirlos, hacer preguntas sobre ellos o convertirlos en un simulacro.'),
    state.subjects.length > 0 && h('label', { className: 'f', style: 'max-width:300px;margin-bottom:1rem' }, 'Guardar en la materia', sel), drop, status, h('h2', {}, 'Tus documentos'),
    docs.length ? h('ul', { className: 'items' }, docs.map((d) => h('li', {}, h('div', { className: 't' }, h('a', { href: `#documentos-${d.id}` }, d.name), h('div', { className: 'small muted' }, [subjectName(d.subject_id), kb(d.size), date(d.created_at), d.summary && 'con resumen'].filter(Boolean).join(', '))), h('button', { className: 'x', 'aria-label': `Eliminar ${d.name}`, onclick: remove('este documento', () => app.removeDocument(d.id), render) }, '×')))) : h('p', { className: 'empty' }, 'Aún no hay documentos. El primero que subas aparecerá aquí.')));
}
async function docView(id, alive) {
  const d = await app.document_(id);
  if (!alive()) return;
  const out = h('div', { style: 'margin-top:2rem' }, d.summary ? [md(d.summary), flag('resumen', () => d.summary)] : null);
  const b = h('button', { className: 'btn', onclick: async () => {
    b.disabled = true; const w = wait('Leyendo el documento'), t = h('div', { className: 'md' }), s = mdStream(t); out.replaceChildren(w, t);
    try { d.summary = await app.summarize(id, (x) => { w.remove(); s.set(x); }); w.remove(); setMd(t, d.summary); t.after(flag('resumen', () => d.summary)); b.textContent = 'Rehacer resumen'; } catch (e) { w.remove(); out.replaceChildren(errorBox(e), d.summary ? md(d.summary) : ''); } finally { b.disabled = false; }
  } }, d.summary ? 'Rehacer resumen' : 'Resumir');
  main.replaceChildren(h('div', { className: 'page' }, h('a', { className: 'back', href: '#documentos' }, 'Todos los documentos'), h('h1', {}, d.name), h('p', { className: 'muted small' }, [subjectName(d.subject_id), kb(d.size), date(d.created_at)].filter(Boolean).join(', ')),
    d.notes?.map((n) => h('p', { className: 'error' }, n)), h('div', { className: 'actions' }, b, h('a', { className: 'ghost', ...link('tutor', { doc: d.id, materia: d.subject_id }) }, 'Preguntar al tutor'), h('a', { className: 'ghost', ...link('examenes', { doc: d.id, materia: d.subject_id }) }, 'Crear ejercicios')), out));
}

/* ---------- progreso ---------- */
async function progressView(_id, _q, alive) {
  const p = await app.progress();
  if (!alive()) return;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const days = (d) => Math.round((new Date(d + 'T00:00') - today) / 864e5);
  const when = (d) => { const n = days(d); return n > 1 ? `Examen en ${n} días` : n === 1 ? 'Examen mañana' : n === 0 ? 'Examen hoy' : `Examen el ${date(d)}`; };
  const groups = [...state.subjects, { id: null, name: 'Sin materia' }];
  main.replaceChildren(h('div', { className: 'page' }, hero('progreso', 'Tu avance por materia', 'El dominio de cada tema sale de tus últimas respuestas en simulacros. Por debajo de 70% conviene reforzar.'),
    h('form', { className: 'panel grid', onsubmit: submit(async (d) => { await app.addSubject(d); await loadSubjects(); render(); }) }, h('label', { className: 'f' }, 'Nueva materia', h('input', { id: 'materia-nueva', name: 'name', required: true, maxLength: 60, placeholder: 'Matemáticas III' })), h('label', { className: 'f' }, 'Fecha del examen (opcional)', h('input', { name: 'exam_date', type: 'date' })), h('button', { className: 'btn' }, 'Agregar materia')),
    groups.map((g) => {
      const m = p.mastery.filter((t) => t.subject_id === g.id), topics = p.topics.filter((t) => t.subject_id === g.id), ex = p.exams.filter((e) => e.subject_id === g.id);
      if (g.id === null && !m.length && !topics.length && !ex.length) return null;
      const weak = m.filter((t) => t.reforzar);
      return h('section', {}, h('div', { className: 'actions', style: 'margin:2.4rem 0 .6rem;justify-content:space-between' }, h('h2', { className: 'con-dibujo' }, subjectArt(g.name), g.name),
        g.id && h('div', { className: 'actions' }, g.exam_date && h('span', { className: 'tag' }, when(g.exam_date)), h('label', {}, h('span', { className: 'sr' }, `Fecha de examen de ${g.name}`), h('input', { type: 'date', value: g.exam_date ?? '', style: 'width:auto;min-height:40px;padding:.3rem .5rem', onchange: async (e) => { try { await app.setExamDate(g.id, e.target.value); await loadSubjects(); render(); } catch (x) { fail(x); } } })), h('button', { className: 'x', 'aria-label': `Eliminar ${g.name}`, onclick: remove(`la materia ${g.name}`, () => app.removeSubject(g.id), async () => { await loadSubjects(); render(); }) }, '×'))),
        m.length ? m.map((t) => meter(t, g.id)) : h('p', { className: 'empty' }, 'Sin resultados todavía. ', h('a', { ...link('examenes', { materia: g.id }) }, 'Haz un simulacro'), ' para medir tu dominio.'),
        weak.length > 0 && h('p', {}, h('a', { className: 'ghost', ...link('examenes', { temas: weak.map((t) => t.tema).join(', '), materia: g.id }) }, `Simulacro con ${weak.length === 1 ? 'el tema' : `los ${weak.length} temas`} por reforzar`)),
        topics.length > 0 && [h('h3', {}, 'Temas estudiados'), h('ul', { className: 'chips' }, topics.map((t) => h('li', { className: 'tag', title: `Última vez: ${date(t.last_at)}` }, t.name, t.times > 1 && ` (${t.times} veces)`)))],
        ex.length > 0 && [h('h3', {}, 'Resultados'), h('ul', { className: 'items' }, ex.map((e) => h('li', {}, h('div', { className: 't' }, h('a', { href: `#examenes-${e.id}` }, e.title), h('div', { className: 'small muted' }, date(e.submitted_at))), scoreTag(e.score))))]);
    }),
    h('p', { className: 'muted', style: 'margin-top:2.4rem' }, `En total: ${p.counts.chats} conversaciones con el tutor, ${p.counts.research} investigaciones y ${p.counts.documents} documentos.`)));
}

/* ---------- ajustes ---------- */
function settingsView() {
  const save = (change) => async () => { const next = { ...state.user, ...change() }; try { await app.saveProfile(next); state.user = next; side.parentElement.querySelector('.who span').textContent = next.name; toast('Guardado'); } catch (x) { fail(x); } };
  const name = h('input', { value: state.user.name, maxLength: 60, autocomplete: 'given-name' }), level = h('select', {}, [['secundaria', 'Secundaria'], ['preparatoria', 'Preparatoria o bachillerato'], ['universidad', 'Universidad']].map(([v, t]) => h('option', { value: v, selected: v === state.user.level }, t)));
  name.addEventListener('change', save(() => ({ name: name.value.trim() }))); level.addEventListener('change', save(() => ({ level: level.value })));
  main.replaceChildren(h('div', { className: 'page' }, hero('ajustes', 'Ajustes', 'El tutor y los simulacros se adaptan a tu nivel.'),
    h('div', { className: 'grid', style: 'max-width:560px' }, h('label', { className: 'f' }, 'Cómo te llamas (opcional)', name), h('label', { className: 'f' }, 'Nivel de estudios', level)),
    web ? web.settings(ctx()) : [h('h2', {}, 'Tu plan'), h('p', {}, cuenta.isPro() ? `Pro, activo hasta el ${date(plan.until)}.` : cuenta.active() ? 'Prueba gratis de 10 minutos.' : 'Tu prueba gratis terminó.', ' ', h('a', { href: '#pro' }, 'Ver plan'), plan.owner && [' ', h('a', { href: '#administrar' }, 'Administrar cobros')]), h('h2', {}, 'Tus datos'), h('p', {}, `Tu correo registrado es ${plan.email}. Lo ve quien administra Lumennk para gestionar tu plan.`), h('p', {}, 'Tus conversaciones, documentos, simulacros y resultados se guardan en tu espacio privado de esta página, que solo tu cuenta puede leer. No hay claves que configurar: Lumennk usa Claude con tu cuenta y cuenta para tus límites de uso.'),
    h('p', {}, 'Para responder, Claude recibe tus mensajes y el documento que elijas. Al investigar, las palabras de búsqueda pasan por tu conector TinyFish hacia las bases académicas; tu nombre y tus documentos no se envían ahí.')],
    h('button', { className: 'link', style: 'color:var(--bad)', onclick: async () => { if (!await confirmar('Se borrarán todas tus conversaciones, investigaciones, documentos, simulacros y resultados. Tu correo, la fecha de tu prueba y tu plan se conservan. No se puede deshacer.', 'Borrar todo')) return; try { await app.wipe(); toast('Todo quedó borrado'); setHash('#inicio'); await boot(); } catch (e) { fail(e); } } }, 'Borrar todos mis datos')));
}

/* ---------- bienvenida ---------- */
const greet = () => { const t = new Date().getHours(); return t < 6 || t >= 19 ? 'Buenas noches' : t < 12 ? 'Buenos días' : 'Buenas tardes'; };
const subjectArt = (name) => { const s = SUBJECTS.find((x) => x.name.toLowerCase() === name.toLowerCase()); return s && h('span', { style: `background:${s.bg}` }, art(s.art)); };
let opened = false;
/** Al entrar: el logotipo se presenta, pregunta el nombre (la primera vez) y qué vamos a estudiar. */
function welcomeView() {
  main = null;
  const panel = h('div', { className: 'panel-b' });
  const show = (...kids) => { panel.replaceChildren(h('div', { className: 'paso' }, kids)); panel.querySelector('h1').focus({ preventScroll: true }); };
  const askName = () => {
    if (web && !plan.start) return web.entry(ctx(), show, askTopic);
    const name = h('input', { id: 'bienvenida-nombre', maxLength: 60, autocomplete: 'given-name', placeholder: 'Tu nombre', required: true, value: state.user.name });
    const level = h('select', {}, [['secundaria', 'Secundaria'], ['preparatoria', 'Preparatoria o bachillerato'], ['universidad', 'Universidad']].map(([v, t]) => h('option', { value: v, selected: v === state.user.level }, t)));
    const email = h('input', { id: 'bienvenida-correo', type: 'email', maxLength: 120, autocomplete: 'email', placeholder: 'nombre@correo.com', required: true, value: plan.email, disabled: Boolean(web) });
    show(h('h1', { tabIndex: -1 }, plan.start ? 'Tus datos' : 'Entra y estudia gratis 10 minutos'), h('p', { className: 'lead' }, plan.start ? web ? 'Cambia tu nombre o tu nivel.' : 'Cambia tu nombre, correo o nivel.' : 'Escribe tu correo y empieza ahora mismo. El tiempo corre desde que entras, y lo que hagas queda guardado.'),
      h('form', { className: 'pila', onsubmit: submit(async () => {
        const next = { ...state.user, name: name.value.trim(), level: level.value }; if (!next.name) throw new Error('Escribe tu nombre para continuar.');
        await cuenta.register(email.value);
        state.user = next; try { await app.saveProfile(next); } catch (e) { fail(e); }
        askTopic();
      }) }, h('label', { className: 'f' }, 'Correo electrónico', email), h('label', { className: 'f' }, 'Nombre', name), h('label', { className: 'f' }, 'Qué estudias', level), h('button', { className: 'btn grande' }, plan.start ? 'Guardar' : 'Entrar gratis'), h('p', { className: 'small muted', style: 'margin:0' }, 'Quien administra Lumennk verá tu correo para gestionar tu plan. Tus conversaciones y documentos son privados.')));
    email.focus({ preventScroll: true });
  };
  const askTopic = () => {
    const topic = h('input', { id: 'bienvenida-tema', maxLength: 200, placeholder: 'Por ejemplo: derivadas, la célula, la Revolución Mexicana' });
    const own = state.subjects.filter((s) => !SUBJECTS.some((x) => x.name.toLowerCase() === s.name.toLowerCase()));
    const option = (name, picture, bg) => h('label', { className: 'materia', style: bg ? `--fondo:${bg}` : null }, h('input', { type: 'radio', name: 'materia', value: name, className: 'sr' }), picture, h('span', {}, name));
    show(h('h1', { tabIndex: -1 }, `${greet()}, ${state.user.name}. ¿Qué vamos a estudiar hoy?`), h('p', { className: 'lead' }, 'Elige una materia, escribe un tema o las dos cosas.'),
      h('form', { className: 'pila', oninput: (e) => e.currentTarget.querySelector('.error')?.remove(), onsubmit: submit(async (d) => {
        const tema = topic.value.trim(), materia = d.materia; if (!tema && !materia) throw new Error('Elige una materia o escribe un tema para empezar.');
        let subject = materia && state.subjects.find((s) => s.name.toLowerCase() === materia.toLowerCase());
        if (materia && !subject) { try { await app.addSubject({ name: materia }); await loadSubjects(); subject = state.subjects.find((s) => s.name === materia); } catch (e) { fail(e); } }
        go('#tutor', { auto: true, materia: subject?.id, q: tema ? `Hoy quiero estudiar ${tema}${materia ? ` (${materia})` : ''}. Empecemos paso a paso.` : `Hoy quiero estudiar ${materia}. Pregúntame qué tema necesito y propónme por dónde empezar.` });
      }, 'Preparando tu clase') },
      h('div', { className: 'materias', role: 'radiogroup', 'aria-label': 'Materia' }, SUBJECTS.map((s) => option(s.name, art(s.art), s.bg)), own.map((s) => option(s.name, art(SECTION.ajustes()), '#F1EEFF'))),
      h('label', { className: 'f' }, 'Tema', topic), h('div', { className: 'actions' }, h('button', { className: 'btn grande' }, 'Empezar a estudiar'), h('a', { className: 'ghost', ...link('tutor') }, 'Entrar sin elegir'), h('button', { type: 'button', className: 'link', onclick: askName }, 'Cambiar mis datos'))));
  };
  root.replaceChildren(h('div', { className: 'bienvenida' + (opened ? '' : ' estreno') }, h('div', { className: 'lado' }, art(logo('presenta')), art(scene())), panel));
  opened = true; scrollTo(0, 0);
  state.user.name && plan.start ? askTopic() : askName();
  const side = root.querySelector('.bienvenida');
  side.addEventListener('pointermove', (e) => { side.style.setProperty('--mx', (e.clientX / innerWidth - .5).toFixed(2)); side.style.setProperty('--my', (e.clientY / innerHeight - .5).toFixed(2)); });
}

/* ---------- rutas ---------- */
const VIEWS = { tutor: tutorView, investigacion: researchView, examenes: examsView, documentos: docsView, progreso: progressView, ajustes: settingsView, pro: proView, ...web?.views, administrar: adminView };
async function render() {
  if (web?.open(ctx(), root)) { renderId++; main = null; return; }
  if (['', '#inicio'].includes(location.hash)) { renderId++; pending = {}; if (plan.start && !cuenta.active()) return go('#pro'); return welcomeView(); }
  if (!plan.start) { renderId++; return welcomeView(); }
  if (!main) frame();
  const mine = ++renderId, alive = () => mine === renderId, params = pending; pending = {};
  const [name, id = null] = location.hash.slice(1).split('-'), section = Object.hasOwn(VIEWS, name) ? name : 'tutor';
  for (const a of root.querySelectorAll('[data-k]')) a.dataset.k === section ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  main.replaceChildren(h('div', { className: 'page' }, wait('Cargando'))); scrollTo(0, 0);
  try { recent(section, id).catch(() => {}); await VIEWS[section](id, params, alive); }
  catch (e) { if (alive()) main.replaceChildren(h('div', { className: 'page' }, errorBox(e), h('a', { ...link(section) }, 'Volver'))); }
  if (alive()) notice();
}
/** Avisa si falta la IA o el guardado; en Claude, con sesión iniciada, no aparece. */
function notice() {
  if (!main) return;
  main.querySelector('.banner')?.remove();
  const text = !state.aiReady ? 'La IA no está disponible aquí. Abre Lumennk en Claude con tu sesión iniciada.' : !state.saved ? 'En esta ventana no se puede guardar: lo que hagas se perderá al cerrarla.' : null;
  if (text) main.prepend(h('div', { className: 'banner', role: 'status' }, text));
}
async function boot() {
  try { [state.user] = await Promise.all([app.profile(), loadSubjects(), cuenta.loadPlan(() => { if (cuenta.isPro()) toast('Tu plan Pro está activo'); if (main) { paintPlan(root.querySelector('.plan')); if (location.hash === '#pro') render(); } })]); main = null; await render(); }
  catch (e) { return root.replaceChildren(h('div', { className: 'page' }, errorBox(e), h('button', { className: 'btn', onclick: boot }, 'Reintentar'))); }
  app.persistent().then((v) => { state.saved = v; notice(); }); app.aiReady().then((v) => { state.aiReady = v; notice(); });
}
addEventListener('hashchange', () => render());

// Si llega una versión nueva mientras escribes, se conserva el texto sin enviar.
const FIELDS = ['bienvenida-nombre', 'bienvenida-tema', 'tutor-mensaje', 'bienvenida-correo', 'operacion', 'cobro-enlace', 'cobro-transferencia', 'pregunta', 'temas', 'materia-nueva'], hot = globalThis.claude?.hot;
hot?.snapshot?.(() => ({ hash: location.hash, fields: Object.fromEntries(FIELDS.map((i) => [i, document.getElementById(i)?.value]).filter(([, v]) => v)) }));
const start = async (d) => { if (d?.hash && !location.hash) setHash(d.hash); await boot(); for (const [i, v] of Object.entries(d?.fields ?? {})) { const el = document.getElementById(i); if (el && !el.value) { el.value = v; el.dispatchEvent(new Event('input')); } } };
hot?.ready ? hot.ready(start) : start(hot?.data);
