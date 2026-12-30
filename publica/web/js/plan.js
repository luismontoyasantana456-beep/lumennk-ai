// Cuenta, plan y administración de la versión pública. El servidor decide; esto solo lo muestra.
import { h, toast, confirmar, date, wait, art } from './lib.js';
import { logo } from './logo.js';
import { api, me } from './api.js';
import * as play from './play.js';

export let TRIAL = 10 * 60_000, PRICE = 200, MONTHS = 2;
export const plan = { admin: false, owner: false, email: '', start: 0, until: 0, waiting: false, hasPass: false, link: '', transfer: '', request: null, end: 0, payable: false, contact: '', tag: '' };
const apply = ({ user, plan: p, site }) => {
  if (site) { TRIAL = site.trial; PRICE = site.price; MONTHS = site.months; play.sku(site.play); Object.assign(plan, { payable: site.payable, contact: site.contact }); }
  Object.assign(plan, { admin: false, owner: false, email: user?.email ?? '', start: 0, until: 0, waiting: false, hasPass: false, end: 0 }, p && { admin: p.admin, owner: p.admin, start: p.start, until: p.until, waiting: p.waiting, hasPass: p.hasPass, tag: p.tag, end: Date.now() + p.left });
};
/** En la app, una compra que quedó a medias (sin internet, pago en efectivo) se termina sola al abrir. */
export const loadPlan = async (changed) => { const m = await me(); apply(m); if (play.inApp && m.user) play.restore().then((r) => { if (r) { const before = plan.until; apply(r); if (plan.until !== before) changed?.(); } }); };
export const isPro = () => plan.until > Date.now();
export const left = () => Math.max(0, plan.end - Date.now());
export const active = () => plan.admin || isPro() || (plan.start > 0 && left() > 0);
/** El nombre y el nivel se guardan con saveProfile; el correo no se cambia. */
export const register = async () => {};

const money = (n, c = 'MXN') => n.toLocaleString('es-MX', { style: 'currency', currency: c, currencyDisplay: 'code', minimumFractionDigits: c === 'USD' ? 2 : 0 });
const field = (label, props) => h('label', { className: 'f' }, label, h('input', { maxLength: 200, required: true, ...props }));
const pass = (label, name, auto) => field(label, { name, type: 'password', autocomplete: auto, minLength: auto === 'new-password' ? 8 : 1 });
const reenter = async (c) => { await me(true); await c.boot(); };

/* acceso */
function entry(c, show, next) {
  const signup = () => {
    show(h('h1', { tabIndex: -1 }, 'Entra y estudia gratis 10 minutos'), h('p', { className: 'lead' }, 'Escribe tu correo y empieza ahora mismo. El tiempo corre desde que entras, y lo que hagas queda guardado.'),
      h('form', { className: 'pila', onsubmit: c.submit(async (d) => {
        try { await api('POST', '/entrar', { ...d, accept: d.accept === 'on' }); } catch (e) { if (e.code !== 'login') throw e; login(d.email); toast(e.message); return; }
        const m = await me(true); apply(m); c.state.user = m.user; next();
      }, 'Entrando') },
      field('Correo electrónico', { id: 'bienvenida-correo', name: 'email', type: 'email', maxLength: 120, autocomplete: 'email', placeholder: 'nombre@correo.com' }),
      field('Nombre', { id: 'bienvenida-nombre', name: 'name', maxLength: 60, autocomplete: 'given-name', placeholder: 'Tu nombre' }),
      h('label', { className: 'f' }, 'Qué estudias', h('select', { name: 'level' }, [['secundaria', 'Secundaria'], ['preparatoria', 'Preparatoria o bachillerato'], ['universidad', 'Universidad']].map(([v, t]) => h('option', { value: v, selected: v === 'preparatoria' }, t)))),
      h('label', { className: 'acepto small' }, h('input', { type: 'checkbox', name: 'accept', required: true }), h('span', {}, 'Tengo 18 años o cuento con permiso de mi madre, padre o tutor, y acepto los ', h('a', { href: '/terminos', target: '_blank', rel: 'noopener' }, 'términos'), ' y el ', h('a', { href: '/privacidad', target: '_blank', rel: 'noopener' }, 'aviso de privacidad'), '.')),
      h('div', { className: 'actions' }, h('button', { className: 'btn grande' }, 'Entrar gratis'), h('button', { type: 'button', className: 'link', onclick: () => login() }, 'Ya tengo cuenta')),
      h('p', { className: 'small muted', style: 'margin:0' }, 'Quien te responde es una inteligencia artificial y puede equivocarse. Comprueba los datos importantes.')));
    document.getElementById('bienvenida-correo').focus({ preventScroll: true });
  };
  const login = (email = '') => {
    show(h('h1', { tabIndex: -1 }, 'Entra a tu cuenta'), h('p', { className: 'lead' }, 'Usa el correo y la contraseña que creaste en Lumennk.'),
      h('form', { className: 'pila', onsubmit: c.submit(async (d) => { await api('POST', '/login', d); await reenter(c); }, 'Entrando') },
        field('Correo electrónico', { name: 'email', type: 'email', maxLength: 120, autocomplete: 'username', value: email }), pass('Contraseña', 'password', 'current-password'),
        h('div', { className: 'actions' }, h('button', { className: 'btn grande' }, 'Entrar'), h('button', { type: 'button', className: 'link', onclick: signup }, 'Crear una cuenta')),
        h('p', { className: 'small muted', style: 'margin:0' }, `¿Olvidaste tu contraseña? Escribe a ${plan.contact} y te enviaremos un enlace para crear otra.`)));
  };
  signup();
}
/** Pantallas que se abren sin sesión: crear otra contraseña con un enlace. */
function open(c, root) {
  const token = /^#clave-([0-9a-f]{48})$/.exec(location.hash)?.[1]; if (!token) return false;
  root.replaceChildren(h('div', { className: 'suelta' }, art(logo()), h('h1', {}, 'Crea tu nueva contraseña'),
    h('form', { className: 'panel pila', onsubmit: c.submit(async (d) => { await api('POST', '/clave/restablecer', { token, password: d.password }); toast('Contraseña guardada'); c.setHash('#inicio'); await reenter(c); }, 'Guardando') }, pass('Contraseña nueva (8 caracteres o más)', 'password', 'new-password'), h('div', {}, h('button', { className: 'btn' }, 'Guardar y entrar')))));
  return true;
}
const passwordForm = (c, label, after) => h('form', { className: 'pila', style: 'max-width:420px', onsubmit: c.submit(async (d) => { await api('POST', '/clave', d); apply(await me(true)); await after(); }, 'Guardando') },
  plan.hasPass && pass('Contraseña actual', 'current', 'current-password'), h('input', { type: 'email', value: plan.email, autocomplete: 'username', hidden: true, readOnly: true }), pass('Contraseña nueva (8 caracteres o más)', 'password', 'new-password'), h('div', {}, h('button', { className: 'btn' }, label)));

/* plan y pago */
let returned = new URLSearchParams(location.search).get('pago');
if (returned) history.replaceState(null, '', '/#pro');
async function check(c, tries) {
  for (let i = 0; i < tries; i++) {
    const before = plan.until; let m; try { m = await api('POST', '/pago/revisar'); } catch { /* se intenta otra vez */ }
    if (m) { apply(m); if (plan.until > before) { toast('Tu plan Pro está activo'); if (location.hash === '#pro') c.render(); return; } }
    if (location.hash !== '#pro') return;
    if (i < tries - 1) await new Promise((r) => setTimeout(r, 4000));
  }
  if (location.hash === '#pro') c.render();
}
function pro(c) {
  if (plan.admin) return c.go('#administrar');
  const on = isPro(), ended = !active(), back = returned; returned = null;
  if (play.inApp && !on && play.offer() === undefined) { c.main.replaceChildren(h('div', { className: 'page' }, wait('Consultando Google Play'))); play.load().then(() => { if (location.hash === '#pro') c.render(); }); return; }
  const can = play.inApp ? Boolean(play.offer()) : plan.payable;
  const cost = play.inApp && play.offer() ? play.offer() : `$${PRICE}`, label = `Pagar ${cost}`;
  const buy = async (b) => {
    b.disabled = true;
    try { const m = await play.buy(plan.tag); if (!m) return; apply(m); toast(isPro() ? 'Tu plan Pro está activo' : 'Google está procesando tu pago. Pro se activará solo.'); c.render(); }
    catch (x) { c.fail(x); } finally { b.disabled = false; }
  };
  const pay = async (e) => { if (play.inApp) return e ? buy(e.currentTarget) : (toast('Contraseña guardada. Ya puedes pagar.'), c.render()); const b = e?.currentTarget; if (b) { b.disabled = true; b.textContent = 'Abriendo Mercado Pago'; } try { location.assign((await api('POST', '/pagar')).url); } catch (x) { if (b) { b.disabled = false; b.textContent = label; } c.fail(x); } };
  const need = h('section', { className: 'panel', hidden: true }, h('h2', { style: 'margin-top:0' }, 'Antes de pagar, crea tu contraseña'), h('p', {}, `Con tu correo ${plan.email} y esta contraseña entras desde cualquier dispositivo y no pierdes tu plan.`), !plan.hasPass && passwordForm(c, play.inApp ? 'Guardar contraseña' : 'Guardar y pagar', () => pay()));
  const button = !on && can && h('button', { className: 'btn', onclick: (e) => { if (plan.hasPass) return pay(e); need.hidden = false; need.scrollIntoView({ block: 'center' }); need.querySelector('[name=password]').focus(); } }, label);
  c.main.replaceChildren(h('div', { className: 'page' },
    back && !on && back !== 'rechazado' && h('div', { className: 'empty', role: 'status' }, wait('Confirmando tu pago con Mercado Pago')),
    back === 'rechazado' && !on && h('div', { className: 'error', role: 'alert' }, 'El pago no se completó y no activamos nada. Puedes intentarlo otra vez.'),
    !back && plan.waiting && !on && h('div', { className: 'empty' }, h('b', {}, 'Tu pago está en proceso. '), 'Si pagaste en efectivo o por transferencia puede tardar. Pro se activa solo en cuanto se confirme.'),
    h('h1', {}, on ? 'Ya tienes Lumennk Pro' : ended ? `${c.state.user.name}, terminaron tus 10 minutos gratis` : 'Estudia sin reloj con Pro'),
    h('p', { className: 'lead' }, on ? `Tu plan está activo hasta el ${date(plan.until)}.` : ended ? 'Todo lo que hiciste está guardado y puedes leerlo en cada sección. Para seguir usando la IA, activa Pro.' : `Te quedan ${c.clock(left())} de prueba. Puedes activar Pro cuando quieras.`),
    h('div', { className: 'planes' },
      h('section', { className: 'oferta' }, h('h2', {}, 'Gratis'), h('p', { className: 'precio' }, '$0'), h('p', { className: 'muted', style: 'margin:0' }, 'Una sola vez'), h('ul', {}, ['10 minutos con todas las funciones', 'Tu trabajo queda guardado', 'Puedes leerlo cuando quieras'].map((t) => h('li', {}, t)))),
      h('section', { className: 'oferta pro' }, h('h2', {}, 'Pro'), h('p', { className: 'precio' }, play.inApp ? cost : `$${PRICE} MXN`), h('p', { style: 'margin:0' }, `Por ${MONTHS} meses. No se renueva solo.`),
        h('ul', {}, ['Pláticas ilimitadas con el tutor', 'Investigación con fuentes reales y referencias APA', 'Simulacros con calificación y repaso de errores', 'Tus PDF, Word y fotos de apuntes', 'Progreso por materia y tema'].map((t) => h('li', {}, t))), button,
        !on && h('p', { className: 'nota' }, can && play.inApp ? 'Pagas con tu cuenta de Google Play.' : play.inApp ? 'Google Play no está disponible ahora. Comprueba tu internet y que Chrome y Play Store estén actualizados.' : can ? 'Pagas en la página de Mercado Pago. Lumennk no ve los datos de tu tarjeta.' : 'El pago todavía no está disponible. Vuelve pronto.'))), need));
  if (!on && can && back !== 'rechazado' && (back || plan.waiting)) check(c, back ? 8 : 1).catch(() => {}); 
}

/* ajustes */
function settings(c) {
  const out = async () => { try { await api('POST', '/logout'); await me(true); c.setHash('#inicio'); await c.boot(); } catch (e) { c.fail(e); } };
  const leave = async () => { if (!plan.hasPass && !await confirmar('Tu cuenta no tiene contraseña: si sales, no podrás volver a entrar. Crea una antes.', 'Salir de todos modos')) return; out(); };
  const erase = h('form', { className: 'pila', style: 'max-width:420px', hidden: true, onsubmit: c.submit(async (d) => { await api('DELETE', '/me', d); toast('Tu cuenta se eliminó'); await me(true); c.setHash('#inicio'); await c.boot(); }, 'Eliminando') },
    h('p', { style: 'margin:0' }, 'Se borran tu cuenta, tu plan y todo lo que guardaste. No se puede deshacer.'), field(`Escribe ${plan.email} para confirmar`, { name: 'confirm', autocomplete: 'off' }), h('div', {}, h('button', { className: 'btn' }, 'Eliminar mi cuenta')));
  return [h('h2', {}, 'Tu plan'), h('p', {}, plan.admin ? 'Administras Lumennk: tu cuenta no tiene límite de tiempo.' : isPro() ? `Pro, activo hasta el ${date(plan.until)}.` : active() ? 'Prueba gratis de 10 minutos.' : 'Tu prueba gratis terminó.', ' ', h('a', { href: plan.admin ? '#administrar' : '#pro' }, plan.admin ? 'Administrar' : 'Ver plan')),
    h('h2', {}, 'Tu cuenta'), h('p', {}, `Entras con ${plan.email}.`), !plan.admin && [h('h3', {}, plan.hasPass ? 'Cambiar contraseña' : 'Crea una contraseña para entrar desde otro dispositivo'), passwordForm(c, 'Guardar contraseña', () => { toast('Contraseña guardada'); c.render(); })],
    h('p', { className: 'actions', style: 'margin-top:1.4rem' }, h('button', { className: 'ghost', onclick: leave }, 'Cerrar sesión'), !plan.admin && h('button', { className: 'link', onclick: () => { erase.hidden = false; erase.querySelector('[name=confirm]').focus(); } }, 'Eliminar mi cuenta')), !plan.admin && erase,
    h('h2', {}, 'Tus datos'), h('p', {}, 'Tus conversaciones, documentos y resultados se guardan en el servidor de Lumennk y solo aparecen en tu cuenta. Para responderte, la IA recibe tus mensajes y el documento que elijas. A las bases académicas solo llegan las palabras de búsqueda. ', h('a', { href: '/privacidad', target: '_blank', rel: 'noopener' }, 'Aviso de privacidad'), ' y ', h('a', { href: '/terminos', target: '_blank', rel: 'noopener' }, 'términos'), '.')];
}

/* administración */
let query = '';
async function admin(c, alive) {
  const d = await api('GET', `/admin?q=${encodeURIComponent(query)}`); if (!alive()) return;
  const act = (fn, done) => async (e) => { const b = e.currentTarget; b.disabled = true; try { if (await fn() === false) { b.disabled = false; return; } if (done) { toast(done); c.render(); } } catch (x) { b.disabled = false; c.fail(x); } };
  const t = d.totals, stat = (n, l) => h('div', {}, h('b', { className: 'num' }, n), h('span', { className: 'small muted' }, l));
  const reset = (a, row) => act(async () => { const { url } = await api('POST', `/admin/${a.id}/enlace`); row.querySelector('.enlace')?.remove(); row.append(h('label', { className: 'f enlace' }, `Envía este enlace a ${a.email}. Sirve una vez y vence en 24 horas.`, h('input', { readOnly: true, value: url, onfocus: (e) => e.target.select() }))); row.querySelector('.enlace input').focus(); return false; });
  c.main.replaceChildren(h('div', { className: 'page' }, h('h1', {}, 'Cobros y cuentas'),
    !d.ready.ai && h('div', { className: 'error' }, 'Falta la clave de IA (ANTHROPIC_API_KEY) en el servidor. Nadie puede recibir respuestas.'),
    d.ready.error && h('div', { className: 'error' }, `La IA rechazó una petición el ${new Date(d.ready.error.at).toLocaleString('es-MX')}: ${d.ready.error.message}`),
    !d.ready.pay && h('div', { className: 'error' }, 'Falta conectar Mercado Pago (MP_ACCESS_TOKEN y MP_WEBHOOK_SECRET). Los estudiantes no ven el botón de pago.'),
    d.ready.playError && h('div', { className: 'error' }, `Google Play rechazó una consulta el ${new Date(d.ready.playError.at).toLocaleString('es-MX')}: ${d.ready.playError.message}`),
    h('div', { className: 'cifras' }, stat(t.accounts, 'cuentas'), stat(t.pro, 'con Pro activo'), stat(money(t.income), 'cobrado este mes, antes de comisiones'), stat(money(t.ai, 'USD'), 'gasto estimado de IA este mes'), stat(`${money(t.trialToday, 'USD')} de ${money(t.trialBudget, 'USD')}`, 'gastado hoy en pruebas gratis')),
    h('form', { className: 'panel grid', onsubmit: (e) => { e.preventDefault(); query = new FormData(e.currentTarget).get('q'); c.render(); } }, h('label', { className: 'f' }, 'Buscar por correo o nombre', h('input', { name: 'q', type: 'search', value: query })), h('button', { className: 'btn' }, 'Buscar')),
    d.accounts.length ? h('ul', { className: 'items' }, d.accounts.map((a) => { const isOn = a.until > Date.now(), row = h('li', { className: 'cuenta' }, h('div', { className: 't' }, h('b', {}, a.email), h('div', { className: 'small muted' }, `${a.name}. Entró el ${date(a.start)}. Pagó ${money(a.paid)}, gastó ${money(a.usd, 'USD')} de IA`)),
      h('span', { className: `tag ${isOn ? 'good' : ''}` }, isOn ? `Pro hasta el ${date(a.until)}` : a.left > 0 ? 'En prueba' : 'Prueba terminada'));
      row.append(h('button', { className: 'ghost', onclick: act(async () => { if (!await confirmar(`¿Regalar ${MONTHS} meses de Pro a ${a.email}? No se cobra nada.`, 'Dar Pro')) return false; await api('POST', `/admin/${a.id}/pro`); }, 'Pro activado') }, `Dar ${MONTHS} meses`),
        isOn && h('button', { className: 'link', onclick: act(async () => { if (!await confirmar(`¿Quitar Pro a ${a.email}? Esto no devuelve el dinero; el reembolso se hace en Mercado Pago o en Google Play Console, donde se pagó.`, 'Quitar Pro')) return false; await api('DELETE', `/admin/${a.id}/pro`); }, 'Pro desactivado') }, 'Quitar'), h('button', { className: 'link', onclick: reset(a, row) }, 'Enlace de contraseña')); return row; }))
      : h('p', { className: 'empty' }, query ? 'Ninguna cuenta coincide.' : 'Todavía no hay cuentas registradas.'),
    h('h2', {}, 'Respuestas reportadas'), d.reports.length ? h('ul', { className: 'items' }, d.reports.map((r) => h('li', { className: 'cuenta' }, h('div', { className: 't' }, h('b', {}, `${REASONS[r.reason]} (${r.kind})`), h('div', { className: 'small muted' }, `${r.email}, ${date(r.at)}`), h('details', {}, h('summary', {}, 'Leer la respuesta'), h('p', { className: 'small', style: 'white-space:pre-wrap' }, r.text))), h('button', { className: 'ghost', onclick: act(() => api('POST', `/admin/reportes/${r.id}`), 'Reporte revisado') }, 'Marcar revisado')))) : h('p', { className: 'empty' }, 'No hay reportes pendientes.')));
}

/* reportar respuestas de la IA */
const REASONS = { ofensivo: 'Es ofensiva o inapropiada', peligroso: 'Es peligrosa', incorrecto: 'Tiene información incorrecta', otro: 'Otro motivo' };
function flag(c, kind, text) {
  const b = h('button', { type: 'button', className: 'link small reportar', onclick: () => {
    const d = h('dialog', { 'aria-label': 'Reportar respuesta', onclose: () => d.remove() }, h('form', { className: 'pila', onsubmit: c.submit(async (f) => { await api('POST', '/reportes', { kind, reason: f.reason, text: text() }); d.close(); b.disabled = true; b.textContent = 'Reporte enviado'; toast('Gracias. Revisaremos esta respuesta.'); }, 'Enviando') },
      h('b', {}, '¿Qué tiene de malo esta respuesta?'), h('div', {}, Object.entries(REASONS).map(([v, t]) => h('label', { className: 'motivo' }, h('input', { type: 'radio', name: 'reason', value: v, required: true }), t))),
      h('p', { className: 'small muted', style: 'margin:0' }, 'Quien administra Lumennk recibirá el texto de la respuesta y tu correo.'), h('div', { className: 'actions' }, h('button', { className: 'btn' }, 'Enviar reporte'), h('button', { type: 'button', className: 'ghost', onclick: () => d.close() }, 'Cancelar'))));
    document.body.append(d); d.showModal();
  } }, 'Reportar respuesta');
  return b;
}
export const web = { entry, open, pro, settings, admin, flag };
