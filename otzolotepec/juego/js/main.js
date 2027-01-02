// Arranque del juego, lo que pasa en cada cuadro y todo lo que se puede hacer en el pueblo.
import * as THREE from '../lib/three.module.js';
import { cargaDatos, ARCHIVOS } from './datos.js';
import { UNI, materialPueblo, materialHojas, materialSuelo, materialCable, cargaTexturas, cargaImagen } from './materiales.js';
import { ponRelieve, suelo, mallasTerreno, mallasPisos, mallasLejos, mapaFaroles } from './terreno.js';
import { Cielo } from './cielo.js';
import { Mundo } from './mundo.js';
import { Arboles, Milpas, Zacate, dentro } from './plantas.js';
import { Calles } from './calles.js';
import { capasLetreros, CAPAS_SUELTAS, LEJANA } from './letreros.js';
import { Malla } from './malla.js';
import { cesped } from './atrio_sm.js';
import { cespedVC } from './atrio_vc.js';
import { cespedPZ, RELOJ } from './centro.js';
import { RELOJ_SM, aMundoSM } from './sanmateo.js';
import { aMundoVC } from './iglesia_vc.js';
import { Hitos } from './hitos.js';
import { LUCES, BANCAS } from './piezas.js';
import { ajusta, enZona } from './lugares.js';
import { preparaCalles } from './pavimento.js';
import { Jugador, Entrada } from './jugador.js';
import { Sonido } from './sonido.js';
import { Gente, giroA, bici, llanta } from './gente.js';
import { Fiesta } from './fiesta.js';
import { Mapa } from './mapa.js';
import { Hud, guarda, textoHora } from './hud.js';
import { LUGARES, TORRE, zona, localidad } from './sitios.js';

const CAL = {
  baja: { detalle: 105, arboles: 46, milpa: 17, pasoM: .7, zacate: 12, pasoZ: 1, sombra: 1024, lado: 36, dpr: 1, simple: true, gente: 12, autos: 3, perros: 2, ms: 3, hitos: .62, mapa: 12 },
  media: { detalle: 150, arboles: 60, milpa: 25, pasoM: .6, zacate: 18, pasoZ: .85, sombra: 2048, lado: 52, dpr: 1.5, simple: false, gente: 22, autos: 5, perros: 3, ms: 4, hitos: .8, mapa: 8 },
  alta: { detalle: 215, arboles: 86, milpa: 40, pasoM: .5, zacate: 26, pasoZ: .75, sombra: 4096, lado: 76, dpr: 2, simple: false, gente: 34, autos: 8, perros: 5, ms: 6, hitos: 1, mapa: 4 },
}, NIVELES = ['baja', 'media', 'alta'], HORAS = [6.6, 12.5, 16.3, 18.35, 20];
// lugares donde siempre hay alguien platicando [x, n]
const PLATICAN = [[209, 724.6], [226.4, 733.2], [204.6, 752.5], [226, 718], [193, 886], [170, 903], [141, 1256], [128, 1140], [196, 1540], [-231, -762], [-247.5, -752], [-221.5, -736], [-206, -751], [-207.5, -767], [-238.5, -727], [-251, -742], [-176, -748], [-500, -560], [-150, -733], [-206, -700]];
const $ = id => document.getElementById(id), lienzo = $('lienzo'), QUIETO = matchMedia('(prefers-reduced-motion: reduce)'), espera = ms => new Promise(r => setTimeout(r, ms)), lim = (v, a, b) => Math.min(b, Math.max(a, v)), RAD = Math.PI / 180;

const J = { hora: 16.3, epoca: 2025, vista: 'ojos', cal: 'media', calPedida: guarda.lee('cal', 'auto'), fiestaSi: false }, hud = new Hud(J); J.hud = hud;
let ren, esc, fon, cam, camF, D, mats, calles, mun, arb, mil, zac, hit, cie, gen, fie, jug, son, entrada, mapa, manos, bicho, luces0, estado = 'carga';
const MAT = {}, BASE = { pueblo: {}, piso: { alza: true, sesgo: -1 }, losa: { alza: true, sesgo: -3 } }, material = (k, s) => MAT[k + s] || (MAT[k + s] = materialPueblo({ ...BASE[k], simple: s }));

// ---- carga ------------------------------------------------------------------------------------------------
function adivina() {
  const t = matchMedia('(pointer: coarse)').matches, mem = navigator.deviceMemory || (t ? 4 : 8); let g = ''; try { const x = ren.getContext(), e = x.getExtension('WEBGL_debug_renderer_info'); g = String(x.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : x.RENDERER)); } catch { /* sin nombre de la tarjeta */ }
  if (/swiftshader|llvmpipe|software|basic render/i.test(g) || mem <= 2) return 'baja'; if (t) return 'media'; return /nvidia|geforce|rtx|gtx|radeon (rx|pro)|apple m\d|apple gpu|arc/i.test(g) ? 'alta' : 'media';
}
async function carga(previo) {
  const paso = async (k, t) => { hud.avance(k, t); await espera(0); };
  hud.avance(0, 'Trazando las calles…'); try { ren = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, powerPreference: 'high-performance' }); } catch { throw new Error('Este navegador no pudo encender los gráficos 3D (WebGL 2). Prueba con Chrome, Edge, Firefox o Safari actualizados.'); }
  ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFShadowMap; ren.toneMapping = THREE.CustomToneMapping; ren.autoClear = false; J.cal = CAL[J.calPedida] ? J.calPedida : adivina(); const C = CAL[J.cal];
  esc = new THREE.Scene(); fon = new THREE.Scene(); cam = new THREE.PerspectiveCamera(66, 1, .12, 7000); camF = new THREE.PerspectiveCamera(66, 1, 2, 90000);
  const letra = Promise.race([Promise.all(['400 40px Anton', '400 40px "Lilita One"'].map(f => document.fonts.load(f, 'ABCÑ'))).catch(() => {}), espera(2500)]);
  D = await cargaDatos(ARCHIVOS, k => hud.avance(k * .34, 'Trazando las calles…')); ponRelieve(D.relieve); ajusta(D); await letra; await paso(.36, 'Mezclando la pintura…');
  const reales = []; for (const c of D.casas) { const x = c[6]; if (x && x.l) reales.push([x.l, x.k || 'tienda']); } const ani = ren.capabilities.getMaxAnisotropy();
  await cargaTexturas(D.texturas, J.cal === 'baja' ? 256 : 512, [...CAPAS_SUELTAS, { nombre: 'lejana', dibuja: LEJANA }, ...capasLetreros(reales)], null, Math.min(J.cal === 'baja' ? 2 : 8, ani)); await paso(.46, 'Mezclando la pintura…');
  const [hojas, piso, pesos, nubes, lejos, sierra] = await Promise.all([cargaImagen('img/hojas.webp', { flip: true, ani: 4 }), cargaImagen('img/suelo.jpg', { ani: 8 }), cargaImagen('img/pesos.webp', { lineal: true, mip: false }), cargaImagen('img/nubes.webp', { lineal: true, repite: true }), cargaImagen('img/lejos.jpg', { flip: true, ani: 8 }), cargaImagen('img/sierra.png', { mip: false })]); UNI.uHojas.value = hojas; UNI.uSuelo.value = piso; UNI.uPesos.value = pesos; await paso(.54, 'Levantando los cerros…');
  mats = { lejos: materialPueblo({ lejos: true, simple: true }), hojas: materialHojas(hojas, { msaa: true }), cable: materialCable(0x202024, .03) }; for (const k in BASE) mats[k] = material(k, C.simple);
  calles = new Calles(D.calles); esc.add(mallasTerreno(materialSuelo())); await paso(.58, 'Levantando los cerros…'); esc.add(mallasPisos(D.pisos, mats.piso, D.guarniciones)); fon.add(mallasLejos(D.marco, D.sierra, lejos, sierra, D.fuera)); await paso(.64, 'Construyendo casas…');
  mun = new Mundo(esc, mats, D, { detalle: C.detalle }); preparaCalles(D.calles, mun, { evita: (x, n) => enZona(D, x, n) }); for (const k of mun.lejania()) if (k * 72 % 4 < 1) await paso(.64 + k * .1, 'Construyendo casas…');
  arb = new Arboles(esc, ren, mats, D.arboles, CAL.alta.arboles); await paso(.77, 'Sembrando la milpa…'); mil = new Milpas(esc, mats, D.milpas, CAL.alta.milpa, CAL.alta.pasoM); zac = new Zacate(esc, mats, pesos.image, CAL.alta.zacate, CAL.alta.pasoZ, (x, n) => { const v = cesped(x, n) || cespedVC(x, n) || cespedPZ(x, n); return v < 0 ? 0 : v || (calles.en(x, n) ? 0 : 1); }); await paso(.8, 'Levantando las iglesias…');
  hit = new Hitos(esc, mats, D, mun); J.epoca = [2025, 2024, 2022].includes(previo.epoca) ? previo.epoca : 2025; for (const k of hit.arma(J.epoca)) await paso(.8 + k * .13, 'Levantando las iglesias…');
  luces0 = [...D.postes.postes.filter(p => p[3]).map(p => [p[0] / 10, p[1] / 10]), ...LUCES]; mapaFaroles(luces0); cie = new Cielo(esc, fon, ren, nubes); await paso(.95, 'Llegan los vecinos…');
  jug = J.jug = new Jugador(mun, calles); gen = new Gente(esc, mats, calles, mun, { gente: CAL.alta.gente, autos: CAL.alta.autos, perros: CAL.alta.perros, radio: 90, cap: 150 }); const cabe = (x, n) => { mun.asegura(x, n); const y = gen.alto(x, n), q = jug.libera(x, n, y, .3), c = mun.casas; return Math.hypot(q[0] - x, q[1] - n) < .03 && !c.some(h => Math.abs(h.cx - x) < 40 && Math.abs(h.cn - n) < 40 && dentro(h.P, x, n)); }; gen.vecinos(BANCAS.slice(), PLATICAN, cabe); fie = new Fiesta(esc, mats, gen, mun, calles); bicicleta(); relojes();
  mapa = J.mapa = new Mapa(D, LUGARES); aplica(J.cal); ponTam(); son = J.son = new Sonido(); son.volumen(guarda.lee('vol', 80) / 100); entrada = J.entrada = new Entrada(lienzo, { tecla, perdioCandado() { if (estado === 'juego') J.pausa('menu'); }, conDedos: () => hud.conDedos(), palanca: (...a) => hud.palanca(...a), rueda: s => { atrasD = lim(atrasD + s * .4, 1.8, 7); } }); entrada.sens = guarda.lee('sens', 1); if (entrada.toque) hud.conDedos(); hud.conecta();
  horaYa(previo.hora ?? 16.3); orbita(0); mundo(.016, true); await paso(.97, 'Abriendo la plaza…'); try { await Promise.race([ren.compileAsync(esc, cam), espera(9000)]); } catch { /* se compila al vuelo */ } pinta(); hud.avance(1, 'Listo.');
}
function relojes() {                              // manecillas del palacio y de San Mateo
  const mano = (L, w) => { const m = new Malla(40); m.marco(0, 0, 0, 1, 0).pinta('liso', [27, 27, 29], { pintado: 1 }); m.caja(-w, -L * .16, 0, w, L, .012); return m.geometria(); }; manos = []; const sm = aMundoSM(RELOJ_SM.a, RELOJ_SM.c); for (const [x, y, n, r, g] of [[RELOJ.x, RELOJ.y, RELOJ.n, RELOJ.r, RELOJ.giro], [sm[0], suelo(231, 726) + .03 + RELOJ_SM.b, sm[1], RELOJ_SM.r, -Math.PI / 2]]) { const q = [[.5, .05], [.78, .034]].map(([l, w]) => { const me = new THREE.Mesh(mano(l * r, w * r), mats.pueblo); me.position.set(x, y, -n); me.rotation.y = Math.PI - g; esc.add(me); return me; }); manos.push(q); }
}
function bicicleta() { bicho = new THREE.Group(); const m = new Malla(2000); bici(m); const w = new Malla(1500); llanta(w); const g = w.geometria(), A = new THREE.Mesh(g, mats.pueblo), B = new THREE.Mesh(g, mats.pueblo); A.position.set(0, .34, -.5); B.position.set(0, .34, .53); bicho.add(new THREE.Mesh(m.geometria(), mats.pueblo), A, B); bicho.visible = false; bicho.ruedas = [A, B]; esc.add(bicho); }

// ---- calidad ------------------------------------------------------------------------------------------------
let dpr = 1, tamPend = false, sombra = false, tSom = 0;
function aplica(c) {
  J.cal = c; const C = CAL[c]; mun.op.detalle = C.detalle; mun.pp = null; arb.R = C.arboles; arb.prev = null; mil.R = C.milpa; mil.paso = C.pasoM; UNI.uRadio.value = C.milpa; mil.prev = null; zac.R = C.zacate; zac.Rc = Math.min(15, C.zacate * .7); zac.paso = C.pasoZ; zac.prev = null; hit.k = C.hitos; cie.sombra(C.lado, C.sombra); cie.sol.shadow.autoUpdate = false; cie.ult = null; sombra = true; dpr = Math.min(C.dpr, devicePixelRatio || 1); tamPend = true;
  for (const k in BASE) { const v = mats[k], n = material(k, C.simple); if (v === n) continue; esc.traverse(o => { if (o.material === v) o.material = n; }); mats[k] = n; }
}
function ponTam() { tamPend = false; const w = innerWidth, h = innerHeight; if (!w || !h) return; ren.setPixelRatio(dpr); ren.setSize(w, h, false); cam.aspect = camF.aspect = w / h; cam.updateProjectionMatrix(); }
let med = 16, tMed = 0, malas = 0, buenas = 0;
function mide(s) {                                // baja o sube la nitidez según lo que aguante el equipo
  if (s > .5) return; med += (s * 1000 - med) * .06; if ((tMed += s) < 1.4) return; tMed = 0; if (mun.pendiente > 2 && med < 70) return; const C = CAL[J.cal], max = Math.min(C.dpr, devicePixelRatio || 1), min = Math.min(max, .6);
  if (med > 36) { buenas = 0; if (dpr > min + .01) { dpr = Math.max(min, dpr * .84); tamPend = true; } else if (J.calPedida === 'auto' && J.cal !== 'baja' && ++malas > 2) { malas = 0; aplica(NIVELES[NIVELES.indexOf(J.cal) - 1]); } } else { malas = 0; if (med < 19 && dpr < max - .01 && ++buenas > 3) { buenas = 0; dpr = Math.min(max, dpr * 1.09); tamPend = true; } }
}

// ---- hora, pintura y fiesta ------------------------------------------------------------------------------------
let horaPend = null, tHora = 0;
function horaYa(h) { J.hora = h; cie.ponHora(h); cie.ult = null; sombra = true; for (const [a, b] of manos || []) { a.rotation.z = -(h % 12) / 12 * 2 * Math.PI; b.rotation.z = -(h % 1) * 2 * Math.PI; } }
J.ponHora = h => { J.hora = h; horaPend = h; hud.pinta(); };
J.ponEpoca = async e => { if (e === J.epoca || J.pintando) return; J.pintando = true; J.epoca = e; hud.aviso('Repintando las iglesias…', 20000); await espera(60); for (const _ of hit.arma(e, ['sm', 'vc'])) await espera(0); hit.actualiza(cam.position); sombra = true; J.pintando = false; hud.aviso('Listo.', 900); hud.pinta(); };
let armada = null;
J.ponFiesta = async si => {
  J.fiestaSi = si; hud.pinta(); if (si && !armada) { hud.aviso('Armando la feria…', 20000); armada = (async () => { await espera(60); for (const _ of fie.arma()) await espera(0); for (const s of fie.S) s.G.traverse(o => { if (o.material === MAT.pueblotrue || o.material === MAT.pueblofalse) o.material = mats.pueblo; }); })(); }
  await armada; if (J.fiestaSi !== si || !!fie.si === si) return; fie.pon(si); const v = UNI.uFarol.value; mapaFaroles(si ? [...luces0, ...fie.luces] : luces0); if (v) v.dispose(); sombra = true; if (!si && monta && monta.juego) baja(); hud.aviso(si ? '¡Hay fiesta! En San Mateo y en la Villa.' : 'Se acabó la fiesta.', 3800); hud.pinta();
};
J.ponCalidad = c => { J.calPedida = c; guarda.pon('cal', c); aplica(c === 'auto' ? adivina() : c); hud.pinta(); };
J.ponVista = v => { J.vista = v; hud.pinta(); }; J.cambiaVista = () => J.ponVista(J.vista === 'ojos' ? 'atras' : 'ojos');
J.ponModo = m => {
  if (m === jug.modo && !monta) return; if (monta) baja(); const antes = jug.modo; jug.modo = m; if (m === 'dron') { jug.y += 2.6; jug.vy = 1.5; } else if (antes === 'dron') aterriza(); if (m === 'bici') bicho.g = jug.giro; hud.pinta();
  hud.aviso({ pie: 'Vas a pie.', bici: entrada.toque ? 'En bici. Arrastra hasta el borde para ir más rápido.' : 'En bici. Shift para ir más rápido.', dron: entrada.toque ? 'Dron: mira hacia arriba o hacia abajo y avanza. Saltar te sube.' : 'Dron: Espacio sube, C baja, Shift acelera, F para bajarte.' }[m], 4200);
};
const enCasa = (x, n) => mun.casas.some(h => Math.abs(h.cx - x) < 60 && Math.abs(h.cn - n) < 60 && dentro(h.P, x, n));
function aterriza() { let { x, n } = jug; if (enCasa(x, n)) { const q = calles.cerca(x, n, 90); if (q) { x = q.x; n = q.n; } } jug.pon(x, n, jug.giro); }

// ---- entrar, pausar y viajar --------------------------------------------------------------------------------------
async function llega(x, n, g, texto, o = {}) {
  estado = 'viaje'; entrada.activa = false; entrada.suelta(); hud.velo(texto); await espera(QUIETO.matches || o.ya ? 40 : 340); monta = null; dicho = null; hud.dice(null); if (o.modo) jug.modo = o.modo; else if (jug.modo === 'dron') jug.modo = 'pie'; jug.pon(x, n, g, o.y); jug.mira = o.mira || 0; if (o.y !== undefined && jug.modo === 'dron') jug.y = jug.ojoY = o.y; bicho.g = jug.giro; if (o.antes) o.antes();
  camara(0); mun.pp = null; mun.planea(cam.position); const t0 = performance.now(); while (mun.faltan(50) && performance.now() - t0 < 8000) { mun.trabaja(24); await espera(0); } sombra = true; cie.ult = null; mundo(.016, true); pinta(); estado = 'juego'; entrada.activa = true; hud.muestra('juego'); document.activeElement?.blur?.(); lienzo.focus({ preventScroll: true }); ant = performance.now(); avisos(0); hud.velo(null);
}
J.entra = desde => {
  son.enciende(); entrada.pideCandado(); const p = guarda.lee('pos', null), s = desde === 'sigue' && p ? null : LUGARES.find(l => l.id === desde) || LUGARES[0]; const q = s ? [s.v[0], s.v[1], s.v[2] * RAD] : [p.x, p.n, p.g];
  llega(q[0], q[1], q[2], s ? s.nom : 'De vuelta al pueblo').then(() => { hud.ayuda([['W A S D', 'caminar'], ['Shift', 'correr'], ['B', 'bici'], ['M', 'mapa'], ['Esc', 'menú']]); if (!entrada.toque) setTimeout(() => { if (!entrada.candado && estado === 'juego') hud.aviso('Haz clic o arrastra con el ratón para mirar.', 5000); }, 1200); });
};
J.pausa = q => { if (estado !== 'juego') return; estado = q; entrada.activa = false; entrada.suelta(); document.exitPointerLock?.(); hud.muestra(q); };
J.sigue = () => { if (estado !== 'menu' && estado !== 'mapa') return; estado = 'juego'; entrada.activa = true; hud.muestra('juego'); document.activeElement?.blur?.(); lienzo.focus({ preventScroll: true }); entrada.pideCandado(); ant = performance.now(); };
J.viaja = s => { hud.muestra('juego'); entrada.pideCandado(); llega(s.v[0], s.v[1], s.v[2] * RAD, s.nom); };
function tecla(c, e) {
  if (estado === 'menu' || estado === 'mapa') { if (c === 'Escape' || (c === 'KeyM' && estado === 'mapa')) { e.preventDefault(); J.sigue(); } return; } if (estado !== 'juego') return;
  const f = { KeyE: J.usa, Enter: J.usa, KeyQ: J.usa2, KeyB: () => J.ponModo(jug.modo === 'bici' ? 'pie' : 'bici'), KeyV: J.cambiaVista, KeyF: () => J.ponModo(jug.modo === 'dron' ? 'pie' : 'dron'), KeyM: () => J.pausa('mapa'), Escape: () => J.pausa('menu'), KeyP: () => J.pausa('menu'), KeyT: () => { const h = HORAS.find(h => h > J.hora + .2) || HORAS[0]; J.ponHora(h); hud.aviso(textoHora(h), 1800); } }[c]; if (f) f();
}

// ---- cosas que se pueden hacer ---------------------------------------------------------------------------------------
let monta = null, dicho = null, acc = null, acc2 = null;
J.usa = () => { if (estado === 'juego' && acc) { acc[1](); busca(); } }; J.usa2 = () => { if (estado === 'juego' && acc2) { acc2[1](); busca(); } };
const habla = (p, t) => { dicho = { p, t, hasta: reloj + 2.4 + t.length * .05 }; };
function sube(m) { monta = { ...m, vx: jug.x, vn: jug.n, vg: jug.giro }; jug.vx = jug.vn = 0; jug.anda = 0; if (jug.modo === 'bici') jug.modo = 'pie'; hud.pinta(); }
function baja() { const m = monta; monta = null; if (m) jug.pon(m.vx, m.vn, m.tipo === 'torre' ? undefined : jug.giro); }
function torre() { llega(TORRE.puerta.x, TORRE.puerta.n, -Math.PI / 2, 'Subiendo al campanario…', { antes() { sube({ tipo: 'torre' }); jug.x = TORRE.x; jug.n = TORRE.n; jug.y = jug.ojoY = suelo(231, 726) + .03 + TORRE.alto; jug.mira = -.12; } }); }
function tocaCampana() { const g = .75; son.campana(352, g, { larga: 1.3 }); son.campana(352, g * .5, { en: 1.15 }); if (Math.random() < .5) setTimeout(() => son.ladra(.05, .6, 1.1), 900); }
function busca() {
  acc = acc2 = null; const { x, n } = jug, sx = Math.sin(jug.giro), cx = Math.cos(jug.giro), d = (a, b) => Math.hypot(a - x, b - n), de = (a, b) => ((a - x) * sx + (b - n) * cx) / (d(a, b) || 1);
  if (monta) { if (monta.tipo === 'torre') { acc = ['Tocar la campana', tocaCampana]; acc2 = ['Bajar de la torre', () => llega(TORRE.puerta.x + .6, TORRE.puerta.n + 1.2, -Math.PI / 2 + .4, 'Bajando…')]; } else acc = [monta.tipo === 'banca' ? 'Levantarte' : 'Bajarte', baja]; }
  else if (jug.modo !== 'dron') {
    const e = gen.cerca.find(([q, p]) => q < 2.5 && de(p.x, p.n) > .2 && Math.abs(p.y - jug.y) < 1.4), pe = gen.K.find(p => p.D < 2.2 && de(p.x, p.n) > 0), b = jug.modo === 'pie' && bancas.find(q => d(q[0], q[1]) < 1.15), sienta = b && ['Sentarte', () => { sube({ tipo: 'banca', x: b[0], n: b[1], g: b[2], y: jug.y }); jug.giro += giroA(jug.giro, b[2]); jug.mira = 0; }]; if (d(TORRE.puerta.x, TORRE.puerta.n) < 1.9) acc = ['Subir al campanario', torre];
    else if (fie.si && fie.cer && d(fie.cer.f.rueda[0], fie.cer.f.rueda[1]) < 5.2) acc = ['Subirte a la rueda de la fortuna', () => sube({ tipo: 'rueda', juego: 1, s: fie.cer })]; else if (fie.si && fie.cer && d(...fie.cer.f.carrusel) < 4.6) acc = ['Subirte al carrusel', () => { sube({ tipo: 'carrusel', juego: 1, s: fie.cer }); jug.giro = fie.asiento(fie.cer, 'carrusel').g; jug.mira = 0; }];
    else if (e) { const p = e[1]; acc = [p.vende ? 'Preguntar qué vende' : 'Saludar', () => { p.mira = Math.atan2(x - p.x, n - p.n); habla(p, gen.saluda(p, J.hora, fie.si)); }]; } else if (pe) acc = ['Acariciar al perro', () => { pe.amigo = 25; son.ladra(.09, 0, 1.25); hud.aviso('Ahora te sigue un rato.', 2600); }]; if (sienta) { if (!acc) acc = sienta; else if (!/^Sub/.test(acc[0])) acc2 = sienta; }
  } hud.accion(acc && acc[0], acc2 && acc2[0]);
}
let bancas = [];

// ---- cámara ---------------------------------------------------------------------------------------------------------
let reloj = 0, atrasD = 3.5, atrasA = 3.5, inclina = 0, ojo = 1.62, campo = 66; const P0 = new THREE.Vector3(), V0 = new THREE.Vector3(), foco = new THREE.Vector3(236, 100, -722), ARRIBA = new THREE.Vector3(0, 1, 0);
function orbita(dt) { const t = QUIETO.matches ? 0 : reloj, a = (268 + 34 * Math.sin(t * .045)) * RAD, R = 41 - 6 * Math.cos(t * .03), v = cam.aspect < .8; cam.position.set(236 + Math.sin(a) * R * (v ? 1.35 : 1), 99.5 + 9.5 + 3 * Math.sin(t * .037), -(723 + Math.cos(a) * R)); cam.fov = v ? 62 : 50; cam.updateProjectionMatrix(); cam.lookAt(238, v ? 92 : 99, -725.4); if (!v) cam.rotateOnWorldAxis(ARRIBA, Math.atan(.44 * Math.tan(cam.fov * RAD / 2) * cam.aspect)); }
function camara(dt) {
  const g = jug.giro, s = Math.sin(g), c = Math.cos(g), bi = jug.modo === 'bici', dr = jug.modo === 'dron'; let x = jug.x, n = jug.n, y = jug.ojoY, m = jug.mira, atras = J.vista === 'atras' && !dr && !(monta && monta.tipo !== 'banca');
  if (monta) { if (monta.tipo === 'torre') { const r = Math.PI / 2; if (monta.v === undefined || Math.abs(giroA(monta.v * r, g)) > .92) monta.v = Math.round(g / r); const k = dt ? Math.min(1, dt * 5) : 1; monta.ax = (monta.ax || 0) + (Math.sin(monta.v * r) * .78 - (monta.ax || 0)) * k; monta.an = (monta.an || 0) + (Math.cos(monta.v * r) * .78 - (monta.an || 0)) * k; x += monta.ax; n += monta.an; y += 1.6; } else if (monta.tipo === 'banca') { x = monta.x; n = monta.n; y = monta.y + 1.19; } else { const q = fie.asiento(monta.s, monta.tipo); x = q.x; n = q.n; y = q.y; if (monta.tipo === 'carrusel') jug.giro += .55 * dt; } }
  else if (dr) y += .1; else { ojo += ((bi ? 1.5 : 1.62) - ojo) * Math.min(1, dt * 8); y += ojo; const q = QUIETO.matches ? 0 : Math.min(1.25, jug.anda / 2.35) * (bi || !jug.enPiso ? 0 : 1); if (!atras) { y += .026 * q * Math.cos(jug.fase * 2 * Math.PI); const l = .016 * q * Math.sin(jug.fase * Math.PI); x += c * l; n -= s * l; if (bi) { const r = .22; x -= Math.sin(bicho.g) * r; n -= Math.cos(bicho.g) * r; } } }
  if (atras) { const px = x, pn = n, py = y - (monta ? 0 : .12), cp = Math.cos(m), h = .38, qx = px + c * h, qn = pn - s * h, d = atrasD + (bi ? .8 : 0), ax = qx - s * cp * d, an = qn - c * cp * d, ay = py - Math.sin(m) * d + .12, f = Math.max(.16, jug.libre(px, pn, py, ax, an, ay)), k = f * d; atrasA += (k - atrasA) * (k < atrasA ? 1 : Math.min(1, dt * 3)); const t = lim(atrasA / d, .12, 1); x = px + (ax - px) * t; n = pn + (an - pn) * t; y = py + (ay - py) * t; }
  const base = cam.aspect > 1 ? 66 : Math.min(88, 2 * Math.atan(Math.tan(25 * RAD) / cam.aspect) / RAD), q = base + (dr ? 4 : jug.anda > 4 ? 5 : 0); campo += (q - campo) * (dt ? Math.min(1, dt * 4) : 1); if (Math.abs(cam.fov - campo) > .05) { cam.fov = campo; cam.updateProjectionMatrix(); } const lat = dr ? (jug.vx * c - jug.vn * s) * .006 : 0; inclina += (lim(-lat, -.12, .12) - inclina) * Math.min(1, dt * 4); cam.position.set(x, y, -n); cam.rotation.set(m, -jug.giro, QUIETO.matches ? 0 : inclina, 'YXZ');
}
// ---- persona ---------------------------------------------------------------------------------------------------------
let pisada = 0, atorado = 0;
function mueve(dt) {
  const m = entrada.lee(), k = .0021 * (cam.fov / 66); jug.giro += m.dx * k; jug.mira = lim(jug.mira - m.dy * k, -1.48, 1.48);
  if (monta) { if (monta.tipo === 'banca' && Math.hypot(m.ad, m.la) > .3) baja(); return; }
  const l = []; for (const q of gen.moviles()) if (Math.abs(q.x - jug.x) < 8 && Math.abs(q.n - jug.n) < 8) l.push(q); if (fie.si) for (const q of fie.moviles) if (Math.abs(q.x - jug.x) < 8 && Math.abs(q.n - jug.n) < 8) l.push(q); jug.moviles = l; jug.cae = 0; jug.avanza(dt, m); atorado = jug.modo !== 'dron' && Math.hypot(m.ad, m.la) > .5 && jug.anda < .2 ? atorado + dt : 0; if (atorado > 2) { atorado = 0; if (enCasa(jug.x, jug.n)) { aterriza(); hud.aviso('Te saqué a la calle.', 2200); } } if (jug.cae > 2.5) son.cae(jug.cae); const p = Math.floor(jug.fase); if (p !== pisada) { pisada = p; if (jug.enPiso && jug.modo === 'pie') son.paso(jug.tipo, jug.anda > 3.6 ? 1.25 : .8); }
  if (jug.modo === 'bici') { const v = jug.anda; if (v > .4) { let h = Math.atan2(jug.vx, jug.vn); if (Math.cos(h - jug.giro) < 0) h += Math.PI; bicho.g += giroA(bicho.g, h) * Math.min(1, dt * 7); } else bicho.g += giroA(bicho.g, jug.giro) * Math.min(1, dt * 1.5); }
}
function cuerpo() {                               // quien juega, visto desde atrás; y la bici, siempre
  const bi = jug.modo === 'bici' && !monta; bicho.visible = bi; if (bi) { bicho.position.set(jug.x, jug.ojoY, -jug.n); bicho.rotation.y = Math.PI - bicho.g; for (const r of bicho.ruedas) r.rotation.x = jug.rodada / .34; }
  const y = gen.yo; if (jug.modo === 'dron' || (monta && monta.tipo !== 'banca')) return; if (J.vista === 'ojos') { if (!monta) gen.sombra(jug.x, jug.ojoY + .012, -jug.n, bi ? .7 : .6, bi ? 1.5 : .6, Math.PI - (bi ? bicho.g : jug.giro)); return; }
  y.x = jug.x; y.n = jug.n; y.y = jug.ojoY; y.f = jug.fase * Math.PI; y.vel = jug.anda; y.e = 1; if (monta) { y.x = monta.x; y.n = monta.n; y.y = monta.y; y.g = monta.g; y.pose = 'sentado'; } else if (bi) { y.g = bicho.g; y.pose = 'monta'; y.ped = jug.rodada * 2.2; } else { y.pose = 'anda'; if (jug.anda > .35) y.g += giroA(y.g, Math.atan2(jug.vx, jug.vn)) * .22; } gen.dibuja(y);
}

// ---- el mundo en cada cuadro -----------------------------------------------------------------------------------------
const PV = aMundoVC(0, 0), PU = aMundoVC(1, 0).map((v, i) => v - PV[i]), local = (x, n) => [(x - PV[0]) * PU[0] + (n - PV[1]) * PU[1], (x - PV[0]) * PU[1] - (n - PV[1]) * PU[0]];
const enTemplo = (x, n) => { if (x > 232.9 && x < 266.4 && n > 720.4 && n < 731.1) return true; const [a, c] = local(x, n); return Math.abs(a) < 5.6 && c < -.6 && c > -47; };
function mundo(dt, todo) {
  const p = cam.position, C = CAL[J.cal]; mun.planea(p); if (mun.trabaja(todo ? 1 : estado === 'inicio' ? 10 : C.ms + (jug.anda > 5 || jug.modo === 'dron' ? 3 : 0))) sombra = true; arb.actualiza(p, todo); mil.actualiza(p, todo); zac.actualiza(p, todo); hit.actualiza(p); cie.sigue(estado === 'inicio' || estado === 'carga' ? foco : p, todo); if (sombra && (todo || reloj - tSom > .3)) { cie.sol.shadow.needsUpdate = true; sombra = false; tSom = reloj; }
  const ini = estado === 'inicio' || estado === 'carga', x = ini ? 214 : jug.x, n = ini ? 724 : jug.n, alto = ini ? 0 : Math.max(0, p.y - suelo(p.x, -p.z) - 1.7), h = J.hora, den = (h < 6.5 || h > 22 ? .2 : h < 7.5 || h > 20.5 ? .5 : 1) * (C.gente / CAL.alta.gente) * (fie.si && h > 8 ? 1.3 : 1);
  gen.actualiza(dt, { x, n, y: ini ? 99 : jug.y, dx: ini ? 1 : Math.sin(jug.giro), dn: ini ? 0 : Math.cos(jug.giro), noche: UNI.uNoche.value, densidad: Math.min(1, den), autos: Math.round(C.autos * (h < 6 || h > 21.5 ? .4 : 1)), perros: C.perros, lejos: alto > 140 ? 2 : alto > 70 ? 1 : 0 }); if (!ini) cuerpo(); gen.sube(); fie.actualiza(dt, reloj, p, UNI.uNoche.value, (a, b, s, no) => { const d = Math.hypot(a - p.x, b + p.z); son.cohete(d, pan(a, b), s, no); }); if (fie.cu) fie.cu.u.uAlto.value = ren.domElement.height / (2 * Math.tan(cam.fov * RAD / 2)) * .5;
}
const pan = (x, n) => { const dx = x - cam.position.x, dn = n + cam.position.z, d = Math.hypot(dx, dn) || 1; return lim((dx * Math.cos(jug.giro) - dn * Math.sin(jug.giro)) / Math.max(d, 4), -1, 1); };
function pinta() { camF.fov = cam.fov; camF.updateProjectionMatrix(); camF.position.copy(cam.position); camF.quaternion.copy(cam.quaternion); cie.cuadro(cam); UNI.uPixel.value = 2 * Math.tan(cam.fov * RAD / 2) / ren.domElement.height; ren.clear(); ren.render(fon, camF); ren.clearDepth(); ren.render(esc, cam); }
let tCamp = 40, lugarEn = null;
function avisos(cu) {
  const C = CAL[J.cal], x = jug.x, n = jug.n; if (cu % C.mapa === 0) hud.pintaMini(x, n, jug.giro, mapa); if (cu % 5 === 0) busca();
  if (cu % 9 === 0) { const mi = mil.en(x, n), c = calles.en(x, n), z = zona(x, n, D, dentro), q = !z && !c && !mi ? calles.cerca(x, n, 30) : null, t = enTemplo(x, n) ? (n > 0 ? 'Iglesia de San Mateo Apóstol' : 'Parroquia de San Bartolomé') : z || (c ? calles.nombre(c.k) || 'Calle sin nombre' : mi ? 'Entre la milpa' : q ? calles.nombre(q.k) || 'Camino' : 'A campo abierto'); hud.calle(t, localidad(n)); lugarEn = mi;
    if (jug.modo !== 'dron' && (!monta || monta.tipo === 'torre')) for (const s of LUGARES) { const si = s.milpa ? !!mi : s.alto ? monta && monta.tipo === 'torre' : !monta && Math.hypot(s.x - x, s.n - n) < s.r; if (si && hud.descubre(s)) son.toque(); } }
  if (dicho) { const p = dicho.p; if (reloj > dicho.hasta || Math.hypot(p.x - x, p.n - n) > 9) { dicho = null; hud.dice(null); } else { V0.set(p.x, p.y + 1.86 * p.e, -p.n).project(cam); if (V0.z > 1 || Math.abs(V0.x) > 1.15) hud.dice(null); else hud.dice(dicho.t, (V0.x * .5 + .5) * innerWidth, (-V0.y * .5 + .5) * innerHeight); } }
}
function oido(dt) {
  const x = cam.position.x, n = -cam.position.z, k = fie.si ? fie.cer && fie.cer.f.kiosco : null, a = gen.auto, alto = Math.max(0, cam.position.y - suelo(x, n) - 1.7), de = enTemplo(x, n); son.actualiza(dt, { noche: UNI.uNoche.value, hora: J.hora, alto, vel: monta ? 0 : jug.anda, modo: jug.modo, milpa: !!lugarEn, fiesta: k ? { d: Math.hypot(k.x - x, k.n - n) + alto * .5, pan: pan(k.x, k.n) } : null, auto: a && alto < 60 ? { d: a.d, pan: pan(a.x, a.n), v: a.v, moto: a.moto } : null, dentro: de });
  if (gen.claxon) { const c = gen.claxon; gen.claxon = null; son.claxon(.2 / (1 + Math.hypot(c.x - x, c.n - n) / 12), pan(c.x, c.n)); }
  if ((tCamp -= dt) < 0) { tCamp = 130 + Math.random() * 160; const v = [[233, 730.3, 372], [...aMundoVC(-7, -3), 318]].map(q => [...q, Math.hypot(q[0] - x, q[1] - n)]).sort((p, q) => p[3] - q[3])[0]; if (v[3] < 520 && J.hora > 6 && J.hora < 21) { const g = .3 / (1 + (v[3] / 70) ** 1.4); for (let i = 0; i < 9; i++) son.campana(v[2], g * (.8 + .2 * (i % 2)), { en: i * .85, pan: pan(v[0], v[1]) }); } }
}

// ---- ciclo -------------------------------------------------------------------------------------------------------------
let tjs = 0, ant = 0, cu = 0, tPos = 0, viva = true;
function cuadro(t) {
  requestAnimationFrame(cuadro); if (!viva) return; const t0 = performance.now(); const s = Math.max(.001, (t - ant) / 1000), dt = Math.min(.1, s); ant = t; cu++; if (tamPend) ponTam(); if (estado === 'mapa' || estado === 'viaje' || estado === 'carga' || (estado === 'menu' && cu % 2)) return;
  reloj += dt; UNI.uTiempo.value = reloj; if (horaPend !== null && t - tHora > 90) { tHora = t; horaYa(horaPend); horaPend = null; } if (estado === 'inicio') orbita(dt); else { if (estado === 'juego') mueve(dt); camara(dt); } mundo(dt); pinta(); if (estado === 'juego') { avisos(cu); mide(s); if ((tPos += dt) > 4 && !monta && jug.modo !== 'dron') { tPos = 0; guarda.pon('pos', { x: +jug.x.toFixed(2), n: +jug.n.toFixed(2), g: +jug.giro.toFixed(3) }); } } if (estado !== 'inicio') oido(dt); tjs = performance.now() - t0;
}
async function arranca(previo) {
  previo = previo || {}; try { await carga(previo); } catch (e) { console.error(e); hud.error(e.message || 'Algo falló al cargar. Recarga la página.'); return; }
  bancas = BANCAS.filter((b, i) => BANCAS.findIndex(q => Math.hypot(q[0] - b[0], q[1] - b[1]) < .3) === i); addEventListener('resize', () => { tamPend = true; }); lienzo.addEventListener('webglcontextlost', e => { e.preventDefault(); viva = false; hud.error('El equipo se quedó sin memoria de gráficos. Recarga la página y elige calidad baja en el menú.'); guarda.pon('cal', 'baja'); }); document.addEventListener('visibilitychange', () => { const o = document.hidden; son.calla(o); viva = !o; if (o) entrada.suelta(); else ant = performance.now(); });
  const p = guarda.lee('pos', null); if (p) hud.continua(); try { window.claude?.hot?.snapshot?.(() => estado === 'inicio' ? { hora: J.hora, epoca: J.epoca } : { x: jug.x, n: jug.n, g: jug.giro, m: jug.mira, y: jug.modo === 'dron' ? jug.y : undefined, modo: jug.modo, vista: J.vista, hora: J.hora, epoca: J.epoca, fiesta: J.fiestaSi }); } catch { /* fuera de claude.ai */ }
  estado = 'inicio'; requestAnimationFrame(t => { ant = t; cuadro(t); }); hud.lista(); if (previo.fiesta) J.ponFiesta(true); if (previo.x !== undefined) { J.vista = previo.vista || 'ojos'; await llega(previo.x, previo.n, previo.g, 'De vuelta al pueblo', { ya: 1, modo: previo.modo, y: previo.y, mira: previo.m }); }
}
window.otzo = { J, get jug() { return jug; }, get estado() { return estado; }, get mun() { return mun; }, get gen() { return gen; }, get fie() { return fie; }, get ren() { return ren; }, get cam() { return cam; }, get cie() { return cie; }, get med() { return med; }, get tjs() { return tjs; }, get esc() { return esc; }, get fon() { return fon; }, texturas() { const r = {}; for (const k in UNI) { const t = UNI[k] && UNI[k].value; if (t && t.isTexture) { const i = t.image || {}; r[k] = [i.width, i.height, i.depth || 1, i.data ? i.data.byteLength : 0]; } } return r; }, get dpr() { return dpr; }, get monta() { return monta; }, get bancas() { return bancas; }, get acc() { return [acc && acc[0], acc2 && acc2[0]]; } };
const hot = window.claude?.hot; if (hot?.ready) hot.ready(arranca); else arranca(hot?.data ?? {});
