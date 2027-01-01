/* ---------- Estado, perfiles y recompensas ---------- */
const E = { raiz: null, p: null, memoria: false };
const CFG0 = { tema: 'auto', sonido: true, acento: 'en-US', ritmo: 1, voz: 'auto', animar: true, libre: false, avisoVoz: false };
const DIAS_CAJA = [0, 1, 2, 4, 8, 16, 35];

const perfilNuevo = (nombre, avatar = 'coral', meta = 30) => ({
  id: nuevoId(), nombre, avatar, meta, creado: Date.now(), xp: 0, perlas: 0, nivel: 'A1', abiertos: ['A1'], ver: 'A1',
  racha: { n: 0, ult: '', mejor: 0, escudos: 0 }, dias: {}, lec: {}, exam: {}, pal: {}, err: [], hist: [], logros: {}, favs: {},
  mis: { dia: '', ids: [], cobradas: [], cofre: false }, hab: {}, comprado: ['coral', 'violeta', 'azul'], textos: {}, cont: {}, cfg: { ...CFG0 },
});

const esObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
const num = (x, d = 0, max = 1e9) => Number.isFinite(x) ? lim(x, 0, max) : d;
/** Reconstruye un perfil campo por campo: protege de copias dañadas o editadas. */
function sanea(o) {
  if (!esObj(o) || typeof o.nombre !== 'string') throw new Error('perfil');
  const p = perfilNuevo(o.nombre.trim().slice(0, 24) || 'Estudiante');
  const id = /^[a-z0-9]{6,24}$/.test(o.id) ? o.id : p.id;
  const mapa = (x, f, re = /^[\w\-: '!?.]{1,40}$/) => Object.fromEntries(Object.entries(esObj(x) ? x : {}).filter(([k]) => re.test(k) && k !== '__proto__').map(([k, v]) => [k, f(v)]).filter(([, v]) => v !== undefined));
  const nums = (v) => esObj(v) ? mapa(v, (n) => typeof n === 'boolean' ? n : Number.isFinite(n) ? n : undefined) : undefined;
  const comprado = [...new Set([...p.comprado, ...(Array.isArray(o.comprado) ? o.comprado.filter((x) => VARIANTES.some((v) => v.id === x)) : [])])];
  const niv = (x) => NIVELES.some((n) => n.id === x) ? x : 'A1';
  const c = esObj(o.cfg) ? o.cfg : {}, r = esObj(o.racha) ? o.racha : {}, m = esObj(o.mis) ? o.mis : {};
  const F = /^\d{4}-\d{2}-\d{2}$/;
  return Object.assign(p, {
    id, avatar: comprado.includes(o.avatar) ? o.avatar : 'coral', meta: [15, 30, 50, 80].includes(o.meta) ? o.meta : 30, creado: num(o.creado, Date.now(), 1e14), xp: Math.round(num(o.xp)), perlas: Math.round(num(o.perlas)),
    nivel: niv(o.nivel), ver: niv(o.ver), abiertos: [...new Set(['A1', ...(Array.isArray(o.abiertos) ? o.abiertos.map(niv) : [])])],
    racha: { n: Math.round(num(r.n)), ult: F.test(r.ult) ? r.ult : '', mejor: Math.round(num(r.mejor)), escudos: Math.round(num(r.escudos, 0, 2)) },
    dias: mapa(o.dias, nums, F), lec: mapa(o.lec, nums), exam: mapa(o.exam, nums), pal: mapa(o.pal, nums), logros: mapa(o.logros, (n) => Number.isFinite(n) ? n : undefined), favs: mapa(o.favs, (n) => n ? 1 : undefined), hab: mapa(o.hab, nums), cont: mapa(o.cont, (n) => Number.isFinite(n) ? n : undefined),
    err: (Array.isArray(o.err) ? o.err : []).filter((e) => esObj(e) && typeof e.k === 'string' && exValido(e.ex)).slice(0, 200),
    hist: (Array.isArray(o.hist) ? o.hist : []).filter((h) => esObj(h) && typeof h.t === 'string').slice(0, 300).map((h) => ({ f: num(h.f, Date.now(), 1e14), t: h.t.slice(0, 90), xp: num(h.xp), ac: h.ac == null ? null : num(h.ac, 0, 100), ic: ICONOS[h.ic] ? h.ic : 'check' })),
    mis: { dia: F.test(m.dia) ? m.dia : '', ids: Array.isArray(m.ids) ? m.ids.filter((i) => MISIONES.some((x) => x.id === i)).slice(0, 3) : [], cobradas: Array.isArray(m.cobradas) ? m.cobradas.filter((x) => typeof x === 'string').slice(0, 3) : [], cofre: !!m.cofre },
    textos: mapa(o.textos, (t) => typeof t === 'string' ? t.slice(0, 6000) : undefined), comprado,
    cfg: { tema: ['auto', 'claro', 'oscuro'].includes(c.tema) ? c.tema : 'auto', sonido: c.sonido !== false, acento: c.acento === 'en-GB' ? 'en-GB' : 'en-US', ritmo: [0.75, 0.9, 1, 1.15].includes(c.ritmo) ? c.ritmo : 1, voz: c.voz === 'propia' ? 'propia' : 'auto', animar: c.animar !== false, libre: !!c.libre, avisoVoz: !!c.avisoVoz },
  });
}

function carga() {
  let o = null;
  try {
    const t = localStorage.getItem(APP.clave);
    if (t) {
      try { o = JSON.parse(t); } catch { localStorage.setItem(APP.clave + ':danado', t); }
    }
    localStorage.setItem(APP.clave + ':prueba', '1'); localStorage.removeItem(APP.clave + ':prueba');
  } catch { E.memoria = true; }
  E.raiz = { v: 1, activo: '', perfiles: {} };
  if (esObj(o) && esObj(o.perfiles)) {
    for (const x of Object.values(o.perfiles)) { try { const p = sanea(x); E.raiz.perfiles[p.id] = p; } catch { /* se omite el perfil ilegible */ } }
    E.raiz.activo = E.raiz.perfiles[o.activo] ? o.activo : Object.keys(E.raiz.perfiles)[0] || '';
  }
  E.p = E.raiz.perfiles[E.raiz.activo] || null;
}
function guarda() {
  if (E.memoria) return;
  try { localStorage.setItem(APP.clave, JSON.stringify(E.raiz)); } catch {
    E.memoria = true;
    aviso('El navegador no permite guardar más datos. Exporta una copia desde Ajustes para no perder tu progreso.', 'circle-alert');
  }
}
function activa(id) { E.raiz.activo = id; E.p = E.raiz.perfiles[id]; alDia(); guarda(); aplicaCfg(); }

/* Nivel de usuario: cada nivel pide un poco más de XP que el anterior */
const xpNivel = (n) => 30 * n * (n - 1);
const nivelDe = (xp) => { let n = 1; while (xpNivel(n + 1) <= xp) n++; return n; };
const TITULOS = [[1, 'Aprendiz'], [4, 'Explorador'], [8, 'Viajero'], [13, 'Conversador'], [19, 'Narrador'], [26, 'Intérprete'], [35, 'Maestro']];
const tituloDe = (n) => TITULOS.filter(([m]) => n >= m).at(-1)[1];

const dia = (f = fecha()) => E.p.dias[f] || {};
const diaHoy = () => E.p.dias[fecha()] ??= { xp: 0 };
const suma = (k, n = 1) => { const d = diaHoy(); d[k] = (d[k] || 0) + n; E.p.cont[k] = (E.p.cont[k] || 0) + n; };

/* Progreso de lecciones */
const clave = (u, k) => `${u.id}:${k}`;
const hecha = (u, k) => k === 'ex' ? !!E.p.lec[clave(u, k)]?.ok : !!E.p.lec[clave(u, k)];
const nivelAbierto = (n) => E.p.cfg.libre || E.p.abiertos.includes(n);
const unidadAbierta = (u) => E.p.cfg.libre || nivelAbierto(u.nivel) && (u.n === 1 || hecha(unidad(`${u.nivel.toLowerCase()}-${u.n - 1}`), 'ex') || PARTES.some((p) => hecha(u, p.k)));
const parteAbierta = (u, k) => {
  if (!unidadAbierta(u)) return false;
  if (E.p.cfg.libre || k === 'ex' || hecha(u, k)) return true;
  const i = PARTES.findIndex((p) => p.k === k);
  return i === 0 || hecha(u, PARTES[i - 1].k);
};
const avanceUnidad = (u) => PARTES.filter((p) => hecha(u, p.k)).length;
const avanceNivel = (n) => { const us = deNivel(n); return pct(us.reduce((a, u) => a + (hecha(u, 'ex') ? PARTES.length : avanceUnidad(u)), 0), us.length * PARTES.length); };
/** Siguiente lección recomendada a partir de un nivel. */
function siguiente(n = E.p.ver) {
  for (const u of deNivel(n)) {
    if (hecha(u, 'ex')) continue;
    const p = PARTES.find((x) => !hecha(u, x.k));
    return { u, p };
  }
  return null;
}

/* Repaso espaciado */
const pendientes = () => Object.entries(E.p.pal).filter(([k, w]) => w.v <= hoyN() && DIC.has(k)).map(([k]) => k);
function repasa(en, ok) {
  const k = en.toLowerCase(), w = E.p.pal[k] ??= { c: 0, v: hoyN(), ok: 0, no: 0 };
  if (ok) { w.ok++; w.c = Math.min(6, w.c + 1); } else { w.no++; w.c = Math.max(0, w.c - 2); }
  w.v = hoyN() + DIAS_CAJA[w.c];
}

/* Racha */
function alDia() {
  const p = E.p; if (!p) return;
  const r = p.racha, h = hoyN();
  if (r.n && r.ult) {
    const faltan = h - numDia(r.ult) - 1;
    if (faltan > 0) {
      if (r.escudos >= faltan) { r.escudos -= faltan; r.ult = deDia(h - 1); aviso(`Un escudo protegió tu racha de ${plural(r.n, 'día')}.`, 'shield'); }
      else r.n = 0;
    }
  }
  if (p.mis.dia !== fecha()) p.mis = { dia: fecha(), ids: misionesDe(p, h), cobradas: [], cofre: false };
}
function marcaRacha() {
  const r = E.p.racha, f = fecha();
  if (r.ult === f) return false;
  r.n = r.n && r.ult === deDia(hoyN() - 1) ? r.n + 1 : 1;
  r.ult = f; r.mejor = Math.max(r.mejor, r.n);
  return true;
}

/* Misiones del día */
const MISIONES = [
  { id: 'xp', t: (n) => `Gana ${n} XP`, k: 'xp', n: 40, ic: 'zap' },
  { id: 'lec2', t: (n) => `Completa ${n} lecciones`, k: 'lec', n: 2, ic: 'book-open' },
  { id: 'ok', t: (n) => `Acierta ${n} ejercicios`, k: 'ok', n: 25, ic: 'check' },
  { id: 'perf', t: () => 'Termina una actividad sin errores', k: 'perf', n: 1, ic: 'star' },
  { id: 'rep', t: (n) => `Repasa ${n} palabras`, k: 'rep', n: 10, ic: 'refresh-cw' },
  { id: 'hab', t: (n) => `Di ${n} frases en voz alta`, k: 'habla', n: 5, ic: 'mic' },
  { id: 'esc', t: (n) => `Resuelve ${n} ejercicios de escucha`, k: 'escucha', n: 6, ic: 'headphones' },
  { id: 'txt', t: () => 'Escribe y revisa un texto', k: 'texto', n: 1, ic: 'pencil' },
  { id: 'min', t: (n) => `Estudia ${n} minutos`, k: 'min', n: 10, ic: 'timer' },
];
function misionesDe(p, h) {
  let s = h * 7919 + [...p.id].reduce((a, c) => a + c.charCodeAt(0), 0);
  const az = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  const pool = MISIONES.filter((m) => m.id !== 'rep' || Object.keys(p.pal).length >= 10), r = [];
  while (r.length < 3) { const m = pool[Math.floor(az() * pool.length)]; if (!r.includes(m.id)) r.push(m.id); }
  return r;
}
const valMision = (m) => m.k === 'min' ? Math.floor((dia().seg || 0) / 60) : dia()[m.k] || 0;

/* Logros */
const total = (k) => E.p.cont[k] || 0;
const unidadesOk = (n) => UNIDADES.filter((u) => (!n || u.nivel === n) && hecha(u, 'ex')).length;
const LOGROS = [
  { id: 'inicio', t: 'Primera nota', d: 'Completa tu primera lección', ic: 'sparkles', c: ['#8A55FF', '#5B2FD0'], v: () => total('lec'), n: 1 },
  { id: 'lec25', t: 'Estante lleno', d: 'Completa 25 lecciones', ic: 'book', c: ['#8A55FF', '#5B2FD0'], v: () => total('lec'), n: 25 },
  { id: 'lec100', t: 'Biblioteca propia', d: 'Completa 100 lecciones', ic: 'book-open', c: ['#8A55FF', '#5B2FD0'], v: () => total('lec'), n: 100 },
  { id: 'r3', t: 'Tres seguidos', d: 'Mantén una racha de 3 días', ic: 'flame', c: ['#F0653A', '#A32A0C'], v: () => E.p.racha.mejor, n: 3 },
  { id: 'r7', t: 'Semana completa', d: 'Mantén una racha de 7 días', ic: 'flame', c: ['#F0653A', '#A32A0C'], v: () => E.p.racha.mejor, n: 7 },
  { id: 'r30', t: 'Mes imparable', d: 'Mantén una racha de 30 días', ic: 'flame', c: ['#F0653A', '#A32A0C'], v: () => E.p.racha.mejor, n: 30 },
  { id: 'r100', t: 'Cien días', d: 'Mantén una racha de 100 días', ic: 'flame', c: ['#E19A1F', '#8A5200'], v: () => E.p.racha.mejor, n: 100 },
  { id: 'xp500', t: 'Quinientos', d: 'Reúne 500 XP', ic: 'zap', c: ['#4C6FFF', '#2B43B8'], v: () => E.p.xp, n: 500 },
  { id: 'xp2500', t: 'Alto voltaje', d: 'Reúne 2.500 XP', ic: 'zap', c: ['#4C6FFF', '#2B43B8'], v: () => E.p.xp, n: 2500 },
  { id: 'xp10000', t: 'Diez mil', d: 'Reúne 10.000 XP', ic: 'zap', c: ['#E19A1F', '#8A5200'], v: () => E.p.xp, n: 10000 },
  { id: 'p1', t: 'Impecable', d: 'Termina una actividad sin errores', ic: 'star', c: ['#2492AD', '#12596B'], v: () => total('perf'), n: 1 },
  { id: 'p20', t: 'Perfeccionista', d: 'Termina 20 actividades sin errores', ic: 'star', c: ['#2492AD', '#12596B'], v: () => total('perf'), n: 20 },
  { id: 'pal50', t: 'Buen oído', d: 'Practica 50 palabras distintas', ic: 'languages', c: ['#4C6FFF', '#2B43B8'], v: () => Object.keys(E.p.pal).length, n: 50 },
  { id: 'pal250', t: 'Vocabulario rico', d: 'Practica 250 palabras distintas', ic: 'languages', c: ['#4C6FFF', '#2B43B8'], v: () => Object.keys(E.p.pal).length, n: 250 },
  { id: 'dom100', t: 'Memoria firme', d: 'Domina 100 palabras en el repaso', ic: 'refresh-cw', c: ['#2492AD', '#12596B'], v: () => Object.values(E.p.pal).filter((w) => w.c >= 4).length, n: 100 },
  { id: 'hab50', t: 'Sin vergüenza', d: 'Di 50 frases en voz alta', ic: 'mic', c: ['#C2417F', '#7A1C4B'], v: () => total('habla'), n: 50 },
  { id: 'esc100', t: 'Oído fino', d: 'Resuelve 100 ejercicios de escucha', ic: 'headphones', c: ['#C2417F', '#7A1C4B'], v: () => total('escucha'), n: 100 },
  { id: 'txt5', t: 'Pluma suelta', d: 'Escribe 5 textos', ic: 'pencil', c: ['#C2417F', '#7A1C4B'], v: () => total('texto'), n: 5 },
  { id: 'dia10', t: 'Buena charla', d: 'Completa 10 diálogos', ic: 'message-circle', c: ['#C2417F', '#7A1C4B'], v: () => total('dial'), n: 10 },
  { id: 'err20', t: 'Aprender del error', d: 'Corrige 20 errores de tu cuaderno', ic: 'list-checks', c: ['#2492AD', '#12596B'], v: () => total('errOk'), n: 20 },
  { id: 'vel15', t: 'Reflejos', d: 'Consigue 15 aciertos en Contrarreloj', ic: 'timer', c: ['#4C6FFF', '#2B43B8'], v: () => total('record'), n: 15 },
  ...NIVELES.map((n) => ({ id: 'n' + n.id, t: `Nivel ${n.id}`, d: `Aprueba el examen de nivel ${n.id}`, ic: 'graduation-cap', c: ['#E19A1F', '#8A5200'], v: () => E.p.exam[n.id]?.ok ? 1 : 0, n: 1 })),
];
const PREMIO_LOGRO = 15;

/** Entrega XP y perlas, y devuelve lo que se desbloqueó para mostrarlo. */
function premia({ xp = 0, perlas = 0, titulo, ac = null, ic = 'check', seg = 0 }) {
  const p = E.p, antes = nivelDe(p.xp);
  alDia();
  p.xp += xp; p.perlas += perlas; suma('xp', xp); suma('seg', Math.min(1800, Math.round(seg)));
  const racha = marcaRacha();
  p.hist.unshift({ f: Date.now(), t: titulo, xp, ac, ic }); p.hist.length = Math.min(p.hist.length, 300);
  const nuevos = revisaLogros(), sube = nivelDe(p.xp);
  guarda();
  return { racha, sube: sube > antes ? sube : 0, nuevos };
}
function revisaLogros() {
  const nuevos = LOGROS.filter((l) => !E.p.logros[l.id] && l.v() >= l.n);
  for (const l of nuevos) { E.p.logros[l.id] = Date.now(); E.p.perlas += PREMIO_LOGRO; }
  return nuevos;
}

function aplicaCfg() {
  const c = E.p?.cfg || CFG0, r = document.documentElement;
  const oscuro = c.tema === 'oscuro' || c.tema === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches;
  r.dataset.tema = oscuro ? 'oscuro' : 'claro';
  r.classList.toggle('quieto', !c.animar || matchMedia('(prefers-reduced-motion: reduce)').matches);
  $('meta[name=theme-color]').content = oscuro ? '#130E33' : '#F6F4FF';
}
