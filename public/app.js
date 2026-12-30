import { h, md, setMd, api, live, toast, wait, date, mdStream } from '/lib.js';

const root = document.getElementById('app');
const state = { user: null, aiReady: false, subjects: [] };
let main, side, renderId = 0;

const ICON = {
  tutor: 'M4 5h16v11H9l-5 4z', investigacion: 'M10 4a6 6 0 1 1 0 12 6 6 0 0 1 0-12zM15 15l5 5', examenes: 'M6 3h12v18H6zM9 9l1.5 1.5L13 8M9 15l1.5 1.5L13 14M15 10h1M15 16h1',
  documentos: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6', progreso: 'M5 20v-6h3v6zM11 20V9h3v11zM17 20V4h3v16z',
};
const icon = (k) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); for (const [a, v] of Object.entries({ viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'aria-hidden': 'true' })) s.setAttribute(a, v); const p = document.createElementNS(s.namespaceURI, 'path'); p.setAttribute('d', ICON[k]); s.append(p); return s; };
const NAV = [['tutor', 'Tutor'], ['investigacion', 'Investigación'], ['examenes', 'Exámenes'], ['documentos', 'Documentos'], ['progreso', 'Progreso']];
const go = (hash) => { if (location.hash === hash) render(); else location.hash = hash; };
const fail = (e) => { if (e.status === 401 && e.code === 'login') { state.user = null; return render(); } toast(e.message, true); };
const errorBox = (e) => h('div', { className: 'error', role: 'alert' }, e.message, e.code === 'api_key' && [' ', h('a', { href: '#/ajustes' }, 'Ir a Ajustes')]);
const subjectSelect = (value, props = {}) => h('select', { name: 'subject_id', ...props }, h('option', { value: '' }, 'Sin materia'), state.subjects.map((s) => h('option', { value: s.id, selected: s.id === value }, s.name)));
const subjectName = (id) => state.subjects.find((s) => s.id === id)?.name;
const remove = (what, url, after) => async () => { if (!confirm(`¿Eliminar ${what}? No se puede deshacer.`)) return; try { await api('DELETE', url); toast('Eliminado'); after(); } catch (e) { fail(e); } };
const form = (f) => Object.fromEntries(new FormData(f));
const loadSubjects = async () => { state.subjects = await api('GET', '/subjects'); };
/** Bloquea el botón mientras dura la acción y muestra el error junto al formulario. */
const submit = (fn, busyText) => async (ev) => {
  ev.preventDefault(); const f = ev.currentTarget, b = f.querySelector('.btn'), label = b.textContent;
  f.querySelector('.error')?.remove(); b.disabled = true; if (busyText) b.textContent = busyText;
  try { await fn(form(f), f); } catch (e) { f.append(errorBox(e)); } finally { b.disabled = false; b.textContent = label; }
};

/* ---------- acceso ---------- */
function authView(mode = 'register') {
  const isNew = mode === 'register';
  root.replaceChildren(h('div', { className: 'auth' },
    h('section', { className: 'hero' }, h('div', { className: 'brand' }, h('img', { src: '/img/camaron.png', alt: '' }), 'Lumennk'),
      h('div', {}, h('img', { className: 'big', src: '/img/camaron.png', alt: 'Camarón tocando una trompeta, el logotipo de Lumennk' }), h('h1', {}, 'Que tu próximo examen lo anuncien con trompeta')),
      h('p', { className: 'muted' }, 'Tutor paso a paso, investigación con fuentes comprobables y simulacros que te dicen qué repasar.')),
    h('section', { className: 'box' }, h('form', { onsubmit: submit(async (d) => { await api('POST', isNew ? '/register' : '/login', d); await boot(); }) },
      h('h2', { style: 'margin:0;font-size:1.6rem' }, isNew ? 'Crea tu cuenta' : 'Entra a tu cuenta'),
      isNew && h('label', { className: 'f' }, 'Nombre', h('input', { name: 'name', required: true, maxLength: 60, autocomplete: 'given-name' })),
      h('label', { className: 'f' }, 'Usuario', h('input', { name: 'username', required: true, minLength: 3, maxLength: 60, autocomplete: 'username', autocapitalize: 'none' })),
      h('label', { className: 'f' }, 'Contraseña', h('input', { name: 'password', type: 'password', required: true, minLength: isNew ? 8 : 1, autocomplete: isNew ? 'new-password' : 'current-password' }), isNew && h('span', { className: 'small muted' }, 'Mínimo 8 caracteres. Tu cuenta se guarda solo en esta computadora.')),
      h('button', { className: 'btn' }, isNew ? 'Crear cuenta' : 'Entrar'),
      h('button', { type: 'button', className: 'link', onclick: () => authView(isNew ? 'login' : 'register') }, isNew ? 'Ya tengo cuenta' : 'Crear una cuenta nueva')))));
}

/* ---------- marco ---------- */
function frame() {
  side = h('div', { className: 'recent' });
  main = h('main');
  root.replaceChildren(h('div', { className: 'shell' }, h('aside', { className: 'side' },
    h('a', { className: 'brand', href: '#/tutor' }, h('img', { src: '/img/camaron.png', alt: '' }), 'Lumennk'),
    h('nav', { className: 'nav', 'aria-label': 'Secciones' }, NAV.map(([k, t]) => h('a', { href: `#/${k}`, 'data-k': k }, icon(k), t))), side,
    h('div', { className: 'who' }, h('span', {}, state.user.name), h('a', { href: '#/ajustes' }, 'Ajustes'))), main));
}
async function recent(section, id) {
  if (!['tutor', 'investigacion'].includes(section)) return side.replaceChildren();
  const isChat = section === 'tutor', path = isChat ? '/chats' : '/research';
  const rows = await api('GET', path);
  side.replaceChildren(h('p', { className: 'small muted' }, rows.length ? (isChat ? 'Conversaciones' : 'Investigaciones') : 'Lo que hagas aquí se guarda en esta lista.'), ...rows.map((r) => h('div', { className: 'row' + (r.id === id ? ' on' : '') },
    h('a', { href: `#/${section}/${r.id}`, title: r.title ?? r.question }, r.title ?? r.question),
    h('button', { className: 'x', 'aria-label': `Eliminar ${r.title ?? r.question}`, onclick: remove(isChat ? 'esta conversación' : 'esta investigación', `${path}/${r.id}`, () => r.id === id ? go(`#/${section}`) : recent(section, id)) }, '×'))));
}

/* ---------- tutor ---------- */
async function tutorView(id, q, alive) {
  let chat = id ? await api('GET', `/chats/${id}`) : null;
  const docs = await api('GET', '/documents');
  if (!alive()) return;
  let ctl = null;
  const thread = h('div', { className: 'thread' });
  const input = h('textarea', { rows: 1, maxLength: 20000, placeholder: chat ? 'Responde o pregunta algo más' : '¿Qué quieres entender hoy?', 'aria-label': 'Mensaje para el tutor' });
  const grow = () => { input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 220) + 'px'; };
  const subject = subjectSelect(Number(q.get('materia')) || null, { 'aria-label': 'Materia' });
  const doc = h('select', { 'aria-label': 'Documento' }, h('option', { value: '' }, 'Sin documento'), docs.map((d) => h('option', { value: d.id, selected: d.id === Number(q.get('doc')) }, d.name)));
  const send = h('button', { className: 'btn' }, 'Enviar');
  const stop = h('button', { className: 'ghost', type: 'button', hidden: true, onclick: () => ctl?.abort() }, 'Detener');
  const context = h('div', { className: 'actions' }, chat ? h('span', { className: 'small muted' }, [subjectName(chat.subject_id), chat.document].filter(Boolean).join(', ')) : [state.subjects.length > 0 && subject, docs.length > 0 && doc]);
  const near = () => innerHeight + scrollY > document.documentElement.scrollHeight - 160;

  const ask = async (message) => {
    if (ctl) return;
    ctl = new AbortController();
    thread.querySelector('.intro')?.remove(); thread.querySelector('.error')?.remove();
    const mine = h('div', { className: 'msg user' }, message), out = h('div', { className: 'md' }), w = wait('Pensando la explicación');
    thread.append(mine, w, out); input.value = ''; grow(); send.hidden = true; stop.hidden = false;
    scrollTo(0, document.documentElement.scrollHeight);
    const s = mdStream(out); let newId = chat?.id; const wasNew = !chat;
    try {
      await live('/tutor', { message, chat_id: chat?.id, ...(!chat && { subject_id: Number(subject.value) || null, document_id: Number(doc.value) || null }) }, {
        chat: (d) => { newId = d.id; }, delta: (d) => { const f = near(); w.remove(); s.add(d.text); if (f) requestAnimationFrame(() => scrollTo(0, document.documentElement.scrollHeight)); },
      }, ctl.signal);
      if (!s.text) { mine.remove(); input.value = message; }
      else if (wasNew) { chat = { id: newId }; }
    } catch (e) {
      thread.append(errorBox(e));
      if (s.text && wasNew) chat = { id: newId };
      if (!s.text) { mine.remove(); input.value = message; grow(); }
    }
    w.remove(); ctl = null; send.hidden = false; stop.hidden = true;
    if (main.contains(thread) && chat) {
      if (wasNew) { history.replaceState(null, '', `#/tutor/${chat.id}`); context.replaceChildren(); input.placeholder = 'Responde o pregunta algo más'; }
      setTimeout(() => recent('tutor', chat.id).catch(() => {}), 150); input.focus({ preventScroll: true });
    }
  };
  if (chat) thread.append(...chat.messages.map((m) => m.role === 'user' ? h('div', { className: 'msg user' }, m.content) : md(m.content)));
  else {
    const starts = ['Explícame la fotosíntesis paso a paso', 'Enséñame a resolver ecuaciones de segundo grado', 'Ponme un ejercicio de leyes de Newton y revisa mi respuesta', 'Ayúdame a armar un plan para un extraordinario en 7 días'];
    thread.append(h('div', { className: 'intro' }, h('div', { className: 'welcome' }, h('img', { src: '/img/camaron.png', alt: '' }), h('div', {}, h('h1', {}, `Hola, ${state.user.name}. ¿Qué tema se te está atorando?`), h('p', { className: 'lead', style: 'margin:0' }, 'Pregunta como te salga. Lo vemos por pasos, con un ejemplo y un ejercicio para comprobar que quedó claro.'))),
      h('div', { className: 'starts' }, starts.map((t) => h('button', { onclick: () => ask(t) }, t)))));
  }
  main.replaceChildren(h('div', { className: 'chat' }, thread, h('div', { className: 'composer' }, h('form', { onsubmit: (e) => { e.preventDefault(); const t = input.value.trim(); if (t) ask(t); } }, input, h('div', { className: 'bar' }, context, h('div', { className: 'actions' }, stop, send))))));
  input.addEventListener('input', grow);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); input.form.requestSubmit(); } });
  if (chat) scrollTo(0, document.documentElement.scrollHeight);
  if (q.get('q')) { input.value = q.get('q'); grow(); }
  input.focus({ preventScroll: true });
}

/* ---------- investigación ---------- */
const people = (s) => s.authors.slice(0, 4).map((a) => a.name).join(', ') + (s.authors.length > 4 ? ` y ${s.authors.length - 4} más` : '');
function sourceItem(s, n) {
  return h('li', { className: 'source', id: n ? `fuente-${n}` : null }, h('span', { className: 'n' }, n ?? ''), h('div', {},
    h('h3', {}, h('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer' }, s.title)), h('p', {}, people(s)),
    h('p', { className: 'small muted' }, [s.date || s.year, s.venue, s.citations != null && `${s.citations.toLocaleString('es-MX')} ${s.citations === 1 ? 'cita' : 'citas'}`, `Encontrado en ${s.foundIn.join(', ')}`].filter(Boolean).join('. ')),
    h('p', { className: 'small' }, h('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer' }, s.url), s.pdf && s.pdf !== s.url && [' ', h('a', { href: s.pdf, target: '_blank', rel: 'noopener noreferrer' }, 'Texto completo')]),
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
  return h('div', {}, linkCites(md(r.answer), cited),
    cited.length > 0 && [h('div', { className: 'actions', style: 'justify-content:space-between;margin-top:2.4rem' }, h('h2', { style: 'margin:0' }, `Fuentes citadas (${cited.length})`), h('button', { className: 'ghost', onclick: () => copy(cited.map((s) => s.apa).join('\n\n')) }, 'Copiar todas en APA')),
      h('p', { className: 'small muted' }, 'Los datos vienen directo de las bases académicas. Abre el enlace para comprobar la publicación antes de citarla.'), h('ol', { className: 'sources' }, cited.map((s, i) => sourceItem(s, i + 1)))],
    others.length > 0 && h('details', { style: 'margin-top:1.5rem' }, h('summary', {}, `Otras ${others.length} publicaciones encontradas que no se citaron`), h('ul', { className: 'sources' }, others.map((s) => sourceItem(s)))),
    h('p', { className: 'small muted', style: 'margin-top:1.5rem' }, `Búsquedas realizadas: ${queries.join('; ')}.`));
}
async function researchView(id, q, alive) {
  const saved = id ? await api('GET', `/research/${id}`) : null;
  if (!alive()) return;
  const out = h('div', { style: 'margin-top:2rem' });
  if (saved) return main.replaceChildren(h('div', { className: 'page' }, h('a', { className: 'back', href: '#/investigacion' }, 'Nueva investigación'), h('h1', {}, saved.question), h('p', { className: 'muted small' }, date(saved.created_at)), researchResult(saved)));
  let ctl = null;
  const stop = h('button', { type: 'button', className: 'ghost', hidden: true, onclick: () => ctl?.abort() }, 'Detener');
  const year = new Date().getFullYear();
  const f = h('form', { className: 'panel grid', onsubmit: submit(async (d) => {
    ctl = new AbortController(); stop.hidden = false;
    const w = wait('Preparando la búsqueda'), label = w.querySelector('span'), bases = h('ul', { className: 'bases' }), text = h('div', { className: 'md' }), s = mdStream(text);
    out.replaceChildren(w, bases, text);
    try {
      await live('/research', { question: d.question, subject_id: Number(d.subject_id) || null, from: Number(d.from) || null }, {
        step: (e) => { label.textContent = e.text; }, source: (e) => bases.append(h('li', { className: e.ok ? '' : 'off' }, e.ok ? `${e.source}: ${e.count} resultados` : `${e.source}: ${e.reason}`)),
        delta: (e) => { label.textContent = 'Escribiendo la respuesta con sus citas'; s.add(e.text); },
        done: (r) => { requestAnimationFrame(() => { out.replaceChildren(h('h1', {}, r.question), bases, researchResult(r)); }); if (main.contains(out)) { history.replaceState(null, '', `#/investigacion/${r.id}`); recent('investigacion', r.id).catch(() => {}); } },
      }, ctl.signal);
      if (ctl.signal.aborted) out.replaceChildren(h('p', { className: 'muted' }, 'Búsqueda detenida.'));
    } catch (e) { w.remove(); throw e; } finally { stop.hidden = true; ctl = null; }
  }, 'Investigando') },
    h('label', { className: 'f wide' }, 'Pregunta o tema', h('textarea', { name: 'question', rows: 2, required: true, maxLength: 1000, value: q.get('q') ?? '', placeholder: 'Por ejemplo: ¿Cómo afecta dormir poco a la memoria de los adolescentes?' })),
    state.subjects.length > 0 && h('label', { className: 'f' }, 'Materia', subjectSelect()),
    h('label', { className: 'f' }, 'Publicado desde', h('select', { name: 'from' }, h('option', { value: '' }, 'Cualquier año'), [3, 5, 10, 20].map((n) => h('option', { value: year - n }, `${year - n}`)))),
    h('div', { className: 'actions' }, h('button', { className: 'btn' }, 'Investigar'), stop));
  main.replaceChildren(h('div', { className: 'page' }, h('h1', {}, 'Investiga con publicaciones reales'), h('p', { className: 'lead' }, 'Busca en OpenAlex, Crossref, Europe PMC, arXiv y DOAJ. Cada afirmación lleva a la publicación que la respalda, y si no hay evidencia suficiente te lo dice.'), f, out));
}

/* ---------- exámenes ---------- */
const scoreTag = (s) => h('span', { className: `tag num ${s >= 6 ? 'good' : 'bad'}` }, `${s.toFixed(1)} ${s >= 6 ? 'aprobado' : 'no aprobado'}`);
async function examsView(id, q, alive) {
  if (id) return examView(id, alive);
  const [exams, docs] = await Promise.all([api('GET', '/exams'), api('GET', '/documents')]);
  if (!alive()) return;
  const status = h('div', { className: 'wide' });
  main.replaceChildren(h('div', { className: 'page' }, h('h1', {}, 'Practica antes del examen'), h('p', { className: 'lead' }, 'Arma un simulacro nuevo, respóndelo y recibe calificación sobre 10 con la explicación de cada error.'),
    h('form', { className: 'panel grid', onsubmit: submit(async (d) => {
      const w = wait('Escribiendo y resolviendo las preguntas. Suele tardar cerca de un minuto.'); status.replaceChildren(w);
      try { const r = await api('POST', '/exams', { ...d, subject_id: Number(d.subject_id) || null, document_id: Number(d.document_id) || null }); if (status.isConnected) go(`#/examenes/${r.id}`); else toast('Tu simulacro está listo en Exámenes'); } finally { w.remove(); }
    }, 'Creando') },
      h('label', { className: 'f' }, 'Materia', subjectSelect(Number(q.get('materia')) || null)),
      h('label', { className: 'f' }, 'Documento', h('select', { name: 'document_id' }, h('option', { value: '' }, 'Ninguno'), docs.map((d) => h('option', { value: d.id, selected: d.id === Number(q.get('doc')) }, d.name)))),
      h('label', { className: 'f wide' }, 'Temas', h('input', { name: 'topics', maxLength: 1000, value: q.get('temas') ?? '', placeholder: 'Por ejemplo: derivadas, regla de la cadena, máximos y mínimos' })),
      h('label', { className: 'f' }, 'Preguntas', h('select', { name: 'count' }, [5, 10, 15, 20].map((n) => h('option', { value: n, selected: n === 10 }, `${n}`)))),
      h('label', { className: 'f' }, 'Tipo', h('select', { name: 'type' }, [['mixto', 'Mixto'], ['opcion_multiple', 'Opción múltiple'], ['abierta', 'Preguntas abiertas']].map(([v, t]) => h('option', { value: v }, t)))),
      h('label', { className: 'f' }, 'Tiempo', h('select', { name: 'minutes' }, h('option', { value: '' }, 'Sin límite'), [10, 20, 30, 60, 90].map((n) => h('option', { value: n }, `${n} minutos`)))),
      h('button', { className: 'btn' }, 'Crear simulacro'), status),
    h('h2', {}, 'Tus simulacros'),
    exams.length ? h('ul', { className: 'items' }, exams.map((e) => h('li', {}, h('div', { className: 't' }, h('a', { href: `#/examenes/${e.id}` }, e.title), h('div', { className: 'small muted' }, [subjectName(e.subject_id), `${e.total} preguntas`, date(e.created_at)].filter(Boolean).join(', '))),
      e.submitted_at ? scoreTag(e.score) : h('span', { className: 'tag' }, 'Pendiente'), h('button', { className: 'x', 'aria-label': `Eliminar ${e.title}`, onclick: remove('este simulacro', `/exams/${e.id}`, render) }, '×')))) : h('p', { className: 'empty' }, 'Todavía no hay simulacros. Elige una materia o escribe los temas y crea el primero.')));
}
async function examView(id, alive) {
  const e = await api('GET', `/exams/${id}`);
  if (!alive()) return;
  if (e.submitted_at) return examResult(e);
  const key = `lumennk-examen-${state.user.id}-${id}`;
  let saved; try { saved = JSON.parse(localStorage.getItem(key)); } catch { /* sin borrador */ }
  saved ??= { start: Date.now(), answers: e.questions.map(() => null) };
  const save = () => { localStorage.setItem(key, JSON.stringify(saved)); count.textContent = `${saved.answers.filter((a) => a !== null && a !== '').length} de ${e.questions.length} respondidas`; };
  const count = h('span', { className: 'num' }), clock = h('strong', { className: 'num' });
  let sent = false;
  const f = h('form', { onsubmit: submit(async () => {
    const blank = saved.answers.filter((a) => a === null || a === '').length;
    if (blank && !timeUp && !confirm(`Te faltan ${blank} por responder. ¿Entregar de todos modos?`)) return;
    sent = true; const w = wait('Calificando tus respuestas'); f.append(w);
    try { await api('POST', `/exams/${id}/submit`, { answers: saved.answers }); localStorage.removeItem(key); if (f.isConnected) { render(); scrollTo(0, 0); } } finally { w.remove(); }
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
const link = (path, params) => `#/${path}?${new URLSearchParams(Object.entries(params).filter(([, v]) => v))}`;
const tutorLink = (tema, sid) => link('tutor', { q: `Fallé en «${tema}» en un simulacro. Explícamelo desde cero con un ejemplo y ponme un ejercicio.`, materia: sid });
function examResult(e) {
  const { result: r } = e, pass = e.score >= 6, weak = r.topics.filter((t) => t.dominio < 70);
  main.replaceChildren(h('div', { className: 'page' }, h('a', { className: 'back', href: '#/examenes' }, 'Todos los simulacros'), h('h1', {}, e.title),
    h('div', { className: `score ${pass ? 'pass' : ''}` }, pass && h('img', { src: '/img/camaron.png', alt: '' }), h('strong', { className: 'num' }, e.score.toFixed(1)), h('div', {}, h('p', {}, h('b', {}, pass ? 'Aprobado' : 'Aún no alcanza para aprobar'), ` sobre 10, el mínimo es 6.`), r.advice && h('p', {}, r.advice))),
    h('h2', {}, 'Dominio por tema'), r.topics.map((t) => meter(t, e.subject_id)),
    weak.length > 0 && h('p', { style: 'margin-top:1.2rem' }, h('a', { className: 'btn', href: link('examenes', { temas: weak.map((t) => t.tema).join(', '), materia: e.subject_id }) }, 'Practicar los temas débiles')),
    h('h2', {}, 'Revisión'), e.questions.map((q, i) => {
      const d = r.detail[i], a = e.answers[i];
      return h('section', { className: 'q' }, h('p', { className: 'actions', style: 'margin:0 0 .5rem' }, h('strong', {}, `Pregunta ${i + 1}`), h('span', { className: `tag ${d.puntaje >= 70 ? 'good' : 'bad'}` }, d.sin_responder ? 'Sin responder' : d.puntaje === 100 ? 'Correcta' : d.puntaje === 0 ? 'Incorrecta' : `${d.puntaje} de 100`), h('span', { className: 'small muted' }, d.tema)), md(q.enunciado),
        q.tipo === 'abierta' ? !d.sin_responder && h('div', { className: 'ref', style: 'white-space:pre-wrap' }, a) : q.opciones.map((o, j) => h('div', { className: `opt done ${j === d.indice_correcto ? 'good' : j === a ? 'bad' : ''}` }, h('div', { style: 'flex:1' }, md(o)), j === d.indice_correcto ? h('span', { className: 'small' }, 'Correcta') : j === a && h('span', { className: 'small' }, 'Tu respuesta'))),
        d.explicacion && md(d.explicacion), h('details', {}, h('summary', {}, 'Ver la solución paso a paso'), md(d.solucion)));
    })));
}
const meter = (t, sid) => h('div', { className: 'meter' }, h('span', {}, t.tema, t.dominio < 70 && [' ', h('span', { className: 'tag bad' }, 'Reforzar')]),
  h('span', { className: 'px', role: 'img', 'aria-label': `Dominio ${t.dominio} por ciento`, title: `${t.dominio}% en ${t.total ?? t.preguntas} preguntas` }, Array.from({ length: 10 }, (_, i) => h('b', { className: i < Math.round(t.dominio / 10) ? 'on' : '' }))), h('span', { className: 'num' }, `${t.dominio}%`), h('a', { className: 'link', href: tutorLink(t.tema, sid) }, 'Repasar'));

/* ---------- documentos ---------- */
const kb = (n) => n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1000))} KB`;
async function docsView(id, q, alive) {
  if (id) return docView(id, alive);
  const docs = await api('GET', '/documents');
  if (!alive()) return;
  const sel = subjectSelect(null, { 'aria-label': 'Materia del documento' }), status = h('div');
  const upload = async (files) => {
    let last;
    for (const f of files) {
      if (f.size > 20 * 1024 * 1024) { toast(`${f.name} supera 20 MB.`, true); continue; }
      status.replaceChildren(wait(`Subiendo ${f.name}`));
      try { last = await api('POST', `/documents?${new URLSearchParams({ name: encodeURIComponent(f.name), subject_id: sel.value })}`, f); } catch (e) { fail(e); }
    }
    status.replaceChildren(); if (last && drop.isConnected) files.length === 1 ? go(`#/documentos/${last.id}`) : render();
  };
  const drop = h('label', { className: 'drop', ondragover: (e) => { e.preventDefault(); drop.classList.add('over'); }, ondragleave: () => drop.classList.remove('over'), ondrop: (e) => { e.preventDefault(); drop.classList.remove('over'); upload([...e.dataTransfer.files]); } },
    h('strong', {}, 'Elige archivos o arrástralos aquí'), h('span', { className: 'small muted' }, 'PDF, Word, texto o fotos de tus apuntes. Hasta 20 MB (fotos, 7 MB).'), h('input', { type: 'file', className: 'sr', multiple: true, accept: '.pdf,.docx,.txt,.md,.csv,.jpg,.jpeg,.png,.webp', onchange: (e) => upload([...e.target.files]) }));
  main.replaceChildren(h('div', { className: 'page' }, h('h1', {}, 'Estudia con tus propios apuntes'), h('p', { className: 'lead' }, 'Sube tus materiales para resumirlos, hacer preguntas sobre ellos o convertirlos en un simulacro.'),
    state.subjects.length > 0 && h('label', { className: 'f', style: 'max-width:300px;margin-bottom:1rem' }, 'Guardar en la materia', sel), drop, status, h('h2', {}, 'Tus documentos'),
    docs.length ? h('ul', { className: 'items' }, docs.map((d) => h('li', {}, h('div', { className: 't' }, h('a', { href: `#/documentos/${d.id}` }, d.name), h('div', { className: 'small muted' }, [subjectName(d.subject_id), kb(d.size), date(d.created_at), d.has_summary && 'con resumen'].filter(Boolean).join(', '))), h('button', { className: 'x', 'aria-label': `Eliminar ${d.name}`, onclick: remove('este documento', `/documents/${d.id}`, render) }, '×')))) : h('p', { className: 'empty' }, 'Aún no hay documentos. El primero que subas aparecerá aquí.')));
}
async function docView(id, alive) {
  const d = await api('GET', `/documents/${id}`);
  if (!alive()) return;
  const out = h('div', { style: 'margin-top:2rem' }, d.summary ? md(d.summary) : null);
  const b = h('button', { className: 'btn', onclick: async () => {
    b.disabled = true; const w = wait('Leyendo el documento'), t = h('div', { className: 'md' }), s = mdStream(t); out.replaceChildren(w, t);
    try { await live(`/documents/${id}/summary`, {}, { delta: (e) => { w.remove(); s.add(e.text); }, done: (r) => { d.summary = r.summary; } }); setMd(t, s.text); b.textContent = 'Rehacer resumen'; } catch (e) { w.remove(); out.replaceChildren(errorBox(e), d.summary ? md(d.summary) : ''); } finally { b.disabled = false; }
  } }, d.summary ? 'Rehacer resumen' : 'Resumir');
  main.replaceChildren(h('div', { className: 'page' }, h('a', { className: 'back', href: '#/documentos' }, 'Todos los documentos'), h('h1', {}, d.name), h('p', { className: 'muted small' }, [subjectName(d.subject_id), kb(d.size), date(d.created_at)].filter(Boolean).join(', ')),
    h('div', { className: 'actions' }, b, h('a', { className: 'ghost', href: link('tutor', { doc: d.id, materia: d.subject_id }) }, 'Preguntar al tutor'), h('a', { className: 'ghost', href: link('examenes', { doc: d.id, materia: d.subject_id }) }, 'Crear ejercicios')), out));
}

/* ---------- progreso ---------- */
async function progressView(_id, _q, alive) {
  const p = await api('GET', '/progress');
  if (!alive()) return;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const days = (d) => Math.round((new Date(d + 'T00:00') - today) / 864e5);
  const when = (d) => { const n = days(d); return n > 1 ? `Examen en ${n} días` : n === 1 ? 'Examen mañana' : n === 0 ? 'Examen hoy' : `Examen el ${date(d)}`; };
  const groups = [...state.subjects, { id: null, name: 'Sin materia' }];
  main.replaceChildren(h('div', { className: 'page' }, h('h1', {}, 'Tu avance por materia'), h('p', { className: 'lead' }, 'El dominio de cada tema sale de tus últimas respuestas en simulacros. Por debajo de 70% conviene reforzar.'),
    h('form', { className: 'panel grid', onsubmit: submit(async (d) => { await api('POST', '/subjects', d); await loadSubjects(); render(); }) }, h('label', { className: 'f' }, 'Nueva materia', h('input', { name: 'name', required: true, maxLength: 60, placeholder: 'Matemáticas III' })), h('label', { className: 'f' }, 'Fecha del examen (opcional)', h('input', { name: 'exam_date', type: 'date' })), h('button', { className: 'btn' }, 'Agregar materia')),
    groups.map((g) => {
      const m = p.mastery.filter((t) => t.subject_id === g.id), topics = p.topics.filter((t) => t.subject_id === g.id), ex = p.exams.filter((e) => e.subject_id === g.id);
      if (g.id === null && !m.length && !topics.length && !ex.length) return null;
      const weak = m.filter((t) => t.reforzar);
      return h('section', {}, h('div', { className: 'actions', style: 'margin:2.4rem 0 .6rem;justify-content:space-between' }, h('h2', { style: 'margin:0;font-size:1.4rem' }, g.name),
        g.id && h('div', { className: 'actions' }, g.exam_date && h('span', { className: 'tag' }, when(g.exam_date)), h('label', {}, h('span', { className: 'sr' }, `Fecha de examen de ${g.name}`), h('input', { type: 'date', value: g.exam_date ?? '', style: 'width:auto;min-height:40px;padding:.3rem .5rem', onchange: async (e) => { try { await api('PATCH', `/subjects/${g.id}`, { exam_date: e.target.value }); await loadSubjects(); render(); } catch (x) { fail(x); } } })), h('button', { className: 'x', 'aria-label': `Eliminar ${g.name}`, onclick: remove(`la materia ${g.name}`, `/subjects/${g.id}`, async () => { await loadSubjects(); render(); }) }, '×'))),
        m.length ? m.map((t) => meter(t, g.id)) : h('p', { className: 'empty' }, 'Sin resultados todavía. ', h('a', { href: link('examenes', { materia: g.id }) }, 'Haz un simulacro'), ' para medir tu dominio.'),
        weak.length > 0 && h('p', {}, h('a', { className: 'ghost', href: link('examenes', { temas: weak.map((t) => t.tema).join(', '), materia: g.id }) }, `Simulacro con ${weak.length === 1 ? 'el tema' : `los ${weak.length} temas`} por reforzar`)),
        topics.length > 0 && [h('h3', {}, 'Temas estudiados'), h('ul', { className: 'chips' }, topics.map((t) => h('li', { className: 'tag', title: `Última vez: ${date(t.last_at)}` }, t.name, t.times > 1 && ` (${t.times} veces)`)))],
        ex.length > 0 && [h('h3', {}, 'Resultados'), h('ul', { className: 'items' }, ex.map((e) => h('li', {}, h('div', { className: 't' }, h('a', { href: `#/examenes/${e.id}` }, e.title), h('div', { className: 'small muted' }, date(e.submitted_at))), scoreTag(e.score))))]);
    }),
    h('p', { className: 'muted', style: 'margin-top:2.4rem' }, `En total: ${p.counts.chats} conversaciones con el tutor, ${p.counts.research} investigaciones y ${p.counts.documents} documentos.`)));
}

/* ---------- ajustes ---------- */
function settingsView() {
  main.replaceChildren(h('div', { className: 'page' }, h('h1', {}, 'Ajustes'),
    h('h2', {}, 'Conexión con la IA'), h('p', {}, h('span', { className: `tag ${state.aiReady ? 'good' : 'bad'}` }, state.aiReady ? 'Conectada' : 'Sin conectar'), h('span', { className: 'small muted' }, ` Modelo: ${state.model}`)),
    state.keyFromEnv ? h('p', { className: 'muted' }, 'La clave está definida como variable de entorno del servidor.') : h('form', { className: 'panel', style: 'display:grid;gap:1rem', onsubmit: submit(async (d, f) => { Object.assign(state, await api('POST', '/settings/key', d)); f.reset(); toast('IA conectada'); render(); }, 'Comprobando') },
      h('p', { style: 'margin:0' }, 'Crea una clave en ', h('a', { href: 'https://platform.claude.com/settings/keys', target: '_blank', rel: 'noopener noreferrer' }, 'platform.claude.com'), ' y pégala aquí. Se guarda solo en esta computadora y nunca vuelve al navegador. El uso de la IA se cobra a esa cuenta.'),
      h('label', { className: 'f' }, 'Clave de IA', h('input', { name: 'key', type: 'password', required: true, autocomplete: 'off', placeholder: 'sk-ant-…' })), h('div', {}, h('button', { className: 'btn' }, state.aiReady ? 'Cambiar clave' : 'Conectar IA'))),
    h('h2', {}, 'Nivel de estudios'), h('label', { className: 'f', style: 'max-width:300px' }, h('span', { className: 'muted' }, 'El tutor y los simulacros se adaptan a este nivel.'), h('select', { onchange: async (e) => { try { await api('PATCH', '/me', { level: e.target.value }); state.user.level = e.target.value; toast('Nivel guardado'); } catch (x) { fail(x); } } }, [['secundaria', 'Secundaria'], ['preparatoria', 'Preparatoria o bachillerato'], ['universidad', 'Universidad']].map(([v, t]) => h('option', { value: v, selected: v === state.user.level }, t)))),
    h('h2', {}, 'Tu cuenta'), h('p', { className: 'muted' }, 'Tus datos se guardan en esta computadora. Para responder, se envían a la IA tus mensajes y los documentos que uses; a las bases académicas solo llegan las palabras de búsqueda.'),
    h('div', { className: 'actions' }, h('button', { className: 'ghost', onclick: async () => { try { await api('POST', '/logout'); } catch { /* ya no había sesión */ } state.user = null; render(); } }, 'Cerrar sesión'),
      h('button', { className: 'link', style: 'color:var(--shrimp-dark)', onclick: async () => { const c = prompt(`Se borrarán tu cuenta, documentos y resultados. Escribe tu usuario (${state.user.username}) para confirmar:`); if (c === null) return; try { await api('DELETE', '/me', { confirm: c }); state.user = null; render(); } catch (e) { fail(e); } } }, 'Eliminar mi cuenta y mis datos'))));
}

/* ---------- rutas ---------- */
const VIEWS = { tutor: tutorView, investigacion: researchView, examenes: examsView, documentos: docsView, progreso: progressView, ajustes: settingsView };
async function render() {
  if (!state.user) { main = null; return authView(document.cookie || localStorage.getItem('lumennk-visto') ? 'login' : 'register'); }
  localStorage.setItem('lumennk-visto', '1');
  if (!main) frame();
  const mine = ++renderId, alive = () => mine === renderId;
  const [path, query] = location.hash.replace(/^#\/?/, '').split('?');
  const [name, rawId] = path.split('/'), section = VIEWS[name] ? name : 'tutor', id = Number(rawId) || null;
  document.title = `${NAV.find(([k]) => k === section)?.[1] ?? 'Ajustes'} | Lumennk`;
  for (const a of root.querySelectorAll('.nav a')) a.dataset.k === section ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  main.replaceChildren(h('div', { className: 'page' }, wait('Cargando'))); scrollTo(0, 0);
  try { recent(section, id).catch(() => {}); await VIEWS[section](id, new URLSearchParams(query), alive); }
  catch (e) { if (e.status === 401) return fail(e); if (alive()) main.replaceChildren(h('div', { className: 'page' }, errorBox(e), h('a', { href: `#/${section}` }, 'Volver'))); }
  if (alive() && state.user && !state.aiReady && section !== 'ajustes') main.prepend(h('div', { className: 'banner' }, 'Falta conectar la IA para recibir respuestas. ', h('a', { href: '#/ajustes' }, 'Conectar ahora')));
}
async function boot() {
  try { Object.assign(state, await api('GET', '/me')); if (state.user) await loadSubjects(); main = null; await render(); }
  catch (e) { root.replaceChildren(h('div', { className: 'page' }, errorBox(e), h('button', { className: 'btn', onclick: boot }, 'Reintentar'))); }
}
addEventListener('hashchange', () => render());
boot();
