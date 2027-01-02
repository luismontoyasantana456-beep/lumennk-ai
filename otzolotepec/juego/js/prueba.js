// Banco de pruebas para revisar vistas fijas.
import * as THREE from '../lib/three.module.js';
import { cargaDatos, ARCHIVOS } from './datos.js';
import { UNI, materialPueblo, materialHojas, materialSuelo, materialCable, cargaTexturas, cargaImagen } from './materiales.js';
import { ponRelieve, suelo, mallasTerreno, mallasPisos, mallasLejos, mapaFaroles } from './terreno.js';
import { Cielo } from './cielo.js';
import { Mundo } from './mundo.js';
import { Arboles, Milpas, Zacate } from './plantas.js';
import { Calles } from './calles.js';
import { capasLetreros, CAPAS_SUELTAS, LEJANA } from './letreros.js';
import { Malla, MallaHojas } from './malla.js';
import { cesped } from './atrio_sm.js';
import { Hitos } from './hitos.js';
import { LUCES } from './piezas.js';
import { ajusta, enZona } from './lugares.js';
import { preparaCalles } from './pavimento.js';
import { cespedVC } from './atrio_vc.js';
import { cespedPZ } from './centro.js';
const q = new URLSearchParams(location.search), T = performance.now(), di = t => console.log((performance.now() - T | 0) + 'ms ' + t);
window.P = { listo: false, err: null };
addEventListener('error', e => { window.P.err = e.message; }); addEventListener('unhandledrejection', e => { window.P.err = String(e.reason && e.reason.stack || e.reason); });
const cv = document.getElementById('c'), ren = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); ren.setPixelRatio(1); ren.setSize(innerWidth, innerHeight, false); ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFShadowMap; ren.toneMapping = { a: THREE.ACESFilmicToneMapping, x: THREE.AgXToneMapping, n: THREE.NeutralToneMapping, c: THREE.CustomToneMapping }[q.get('tm') || 'c']; ren.autoClear = false; ren.shadowMap.autoUpdate = true;
const esc = new THREE.Scene(), fon = new THREE.Scene(), cam = new THREE.PerspectiveCamera(+q.get('fov') || 68, innerWidth / innerHeight, .12, 7000), camF = new THREE.PerspectiveCamera(68, innerWidth / innerHeight, 2, 90000);
const D = await cargaDatos(ARCHIVOS, () => {}); di('datos'); ponRelieve(D.relieve); ajusta(D);
const reales = []; for (const c of D.casas) { const x = c[6]; if (x && x.l) reales.push([x.l, x.k || 'tienda']); }
const ani = ren.capabilities.getMaxAnisotropy();
await cargaTexturas(D.texturas, 512, [...CAPAS_SUELTAS, { nombre: 'lejana', dibuja: LEJANA }, ...capasLetreros(reales)], null, Math.min(8, ani)); di('texturas');
UNI.uHojas.value = await cargaImagen('img/hojas.webp', { flip: true, ani: 4 }); UNI.uSuelo.value = await cargaImagen('img/suelo.jpg', { ani: 8 }); UNI.uPesos.value = await cargaImagen('img/pesos.webp', { lineal: true, mip: false });
const nubes = await cargaImagen('img/nubes.webp', { lineal: true, repite: true }), lejos = await cargaImagen('img/lejos.jpg', { flip: true, ani: 8 }), sierra = await cargaImagen('img/sierra.png', { mip: false }); di('imagenes');
const mats = { pueblo: materialPueblo(), piso: materialPueblo({ alza: true, sesgo: -1 }), losa: materialPueblo({ alza: true, sesgo: -3 }), lejos: materialPueblo({ lejos: true, simple: true }), hojas: materialHojas(UNI.uHojas.value, { msaa: true }), cable: materialCable(0x202024, .03) };
const calles = new Calles(D.calles); esc.add(mallasTerreno(materialSuelo())); di('terreno'); esc.add(mallasPisos(D.pisos, mats.piso, D.guarniciones)); di('pisos'); fon.add(mallasLejos(D.marco, D.sierra, lejos, sierra, D.fuera)); di('lejos');
const mun = new Mundo(esc, mats, D, { detalle: +q.get('det') || 200 }); preparaCalles(D.calles, mun, { evita: (x, n) => enZona(D, x, n) }); for (const _ of mun.lejania()); di('lejania'); const arb = new Arboles(esc, ren, mats, D.arboles, 80); di('arboles'); const mil = new Milpas(esc, mats, D.milpas, 42, .5); di('milpas'); const zac = new Zacate(esc, mats, UNI.uPesos.value.image, 26, .75, (x, n) => { const v = cesped(x, n) || cespedVC(x, n) || cespedPZ(x, n); return v < 0 ? 0 : v || (calles.en(x, n) ? 0 : 1); }); di('zacate');
const hit = new Hitos(esc, mats, D, mun); for (const _ of hit.arma(+(q.get('ep') || 2025))); di('hitos'); mapaFaroles([...D.postes.postes.filter(p => p[3]).map(p => [p[0] / 10, p[1] / 10]), ...LUCES]); di('faroles');
if (q.get('expo')) { const { AUTOS, PINTURA } = await import('./autos.js'); const m = new Malla(20000); let i = 0; for (const k of Object.keys(AUTOS)) { const x = 190 + (i % 3) * 5.6, n = 716 + Math.floor(i / 3) * 5; m.marco(x, suelo(x, n) + .05, -n, Math.cos(-.5), -Math.sin(-.5)); AUTOS[k](m, [[238,238,236],[158,28,30],[70,118,170],[198,200,204],[38,92,66],[196,40,36]][i]); i++; } const a = new THREE.Mesh(m.geometria(), mats.pueblo); a.castShadow = a.receiveShadow = true; esc.add(a); console.log('expo', m.m / 3 | 0); }
const cie = new Cielo(esc, fon, ren, nubes); cie.sombra(70, 2048);
window.P.vista = (x, n, h, az, el, hora, o = {}) => { // az: grados desde el norte, horario
  const y = (o.abs ? 0 : suelo(x, n)) + h, a = az * Math.PI / 180, e = (el || 0) * Math.PI / 180; cam.position.set(x, y, -n); cam.lookAt(x + Math.sin(a) * Math.cos(e), y + Math.sin(e), -n - Math.cos(a) * Math.cos(e)); cam.fov = o.fov || +q.get('fov') || 68; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); if (hora !== undefined && (hora !== cie.hora || !cie.env)) cie.ponHora(hora);
  mun.pp = null; mun.planea(cam.position); mun.trabaja(1e9); arb.actualiza(cam.position, true); mil.actualiza(cam.position, true); zac.actualiza(cam.position, true); hit.actualiza(cam.position); cie.sigue(cam.position, true); camF.fov = cam.fov; camF.updateProjectionMatrix(); camF.position.copy(cam.position); camF.quaternion.copy(cam.quaternion); cie.cuadro(cam); UNI.uTiempo.value = 12; UNI.uPixel.value = 2 * Math.tan(cam.fov * Math.PI / 360) / innerHeight; ren.info.autoReset = false; ren.info.reset(); ren.clear(); ren.render(fon, camF); ren.clearDepth(); ren.render(esc, cam); return { tri: ren.info.render.triangles, lla: ren.info.render.calls, geo: ren.info.memory.geometries };
};
window.P.atlas = () => { const W = 2048, H = 1024, b = new Uint8Array(W * H * 4); ren.readRenderTargetPixels(arb.rt, 0, 0, W, H, b); const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), d = x.createImageData(W, H); for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) { const p = (y * W + i) * 4, q = ((H - 1 - y) * W + i) * 4, a = b[p + 3] / 255; for (let k = 0; k < 3; k++) d.data[q + k] = b[p + k] * a + (k === 2 ? 210 : 160) * (1 - a); d.data[q + 3] = 255; } x.putImageData(d, 0, 0); return c.toDataURL('image/png'); };
Object.assign(window.P, { hit, THREE, esc, fon, cam, ren, mun, arb, mil, zac, cie, D, suelo, calles, UNI, mats }); window.P.listo = true; di('listo');
