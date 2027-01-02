// Fachadas de calle. Cada predio decide su epoca, colores, negocio y desgaste (traza); de cerca se modela (predio) y de lejos se pinta con los mismos datos (predioLejos).
// Referencia: fotos de calles de Toluca y Metepec (Flickr, Creative Commons): cajas de 1 a 3 pisos pegadas, colores fuertes, dado pintado, herreria, cortinas metalicas, muros de block a la vista.
import { M, Marco, cilindro, caja2, losa } from './geo.js';
import { azar, lim } from './mate.js';
import { pared, ventana, moldura, marcoV, herreria, balcon, tejado, toldo, castillos, mufa, bajada, cortina, letrero, rotulo, espectacular, azotea, elige, osc, BLANCO, GRIS, METAL } from './piezas.js';
import { queRotulo, giroDe, giroCat } from './rotulos.js';

const CLAROS = [[241, 239, 234], [236, 228, 211], [238, 223, 187], [221, 202, 168], [206, 187, 152], [243, 208, 174], [214, 212, 206], [226, 232, 232]];
const FUERTES = [[58, 156, 148], [120, 190, 186], [132, 176, 214], [54, 96, 164], [204, 84, 130], [229, 168, 180], [228, 138, 110], [222, 122, 48], [208, 152, 66], [216, 174, 60], [240, 205, 92], [168, 190, 88], [154, 203, 170], [56, 124, 86], [160, 62, 48], [182, 92, 64], [120, 46, 54], [136, 102, 152], [186, 162, 200], [130, 94, 68], [152, 152, 150], [92, 116, 140]];
const PUEBLO = [[240, 236, 226], [214, 150, 74], [196, 92, 62], [232, 196, 118], [176, 62, 48], [226, 184, 108], [205, 120, 92], [240, 234, 222], [222, 166, 126], [120, 150, 168]];
const VIEJAS = [[134, 168, 206], [206, 142, 96], [226, 206, 168], [196, 96, 74], [150, 178, 160], [214, 176, 96], [232, 226, 212], [176, 132, 150], [188, 176, 160]];
const DADOS = [[120, 44, 50], [44, 74, 130], [92, 66, 50], [92, 94, 96], [38, 92, 70], [60, 62, 66], [170, 92, 48], [150, 40, 38]];
const MADERA = [[120, 74, 48], [92, 58, 40], [70, 52, 42], [60, 84, 70], [44, 62, 84], [110, 44, 36]];
const CORT = [[198, 200, 202], [238, 236, 232], [66, 92, 138], [148, 58, 48], [60, 60, 62], [214, 170, 70], [52, 110, 92], [176, 178, 180]];
const LONAS = [[192, 36, 38], [28, 92, 62], [38, 68, 132], [232, 226, 210], [232, 176, 40], [206, 92, 32], [120, 40, 70]];

/** decide todo lo que define a un predio; usa su propio azar para que cerca y lejos coincidan. X,Z en metros del mundo */
export function traza(e, sem, X, Z) {
  const r = azar(sem ^ 0x2f1b), s = e.s, n = Math.max(1, e.pisos), el = a => a[Math.floor(r() * a.length)], q = r(), q2 = r(), q3 = r();
  const cen = Math.hypot(X - 60, Z + 40) < 1150, met = Math.hypot(X - 5440, Z - 4480) < 1000, A = { n, s: sem & 255, cen, met };
  A.t = s === 9 ? (q < .5 ? 'res' : q < .76 ? 'casa' : 'mod') : s === 0 ? (q < .68 ? 'casa' : q < .88 ? 'mod' : 'res') : s === 1 ? (q < .74 ? 'casa' : 'mod') : s === 2 ? 'local' : s === 4 ? (n > 2 || q < .55 ? 'bloque' : 'local') : met ? (q < .8 ? 'pueblo' : 'casa') : !cen ? (q < .5 ? 'pueblo' : q < .8 ? 'casa' : 'mod') : n === 1 ? (q < .42 ? 'vieja' : q < .86 ? 'local' : 'casa') : q < .24 ? 'colonial' : q < .78 ? 'local' : 'mod';
  const t = A.t, viejo = t === 'vieja' || t === 'colonial' || t === 'pueblo', neg = e.let.length > 0;
  A.pb = t === 'local' || t === 'bloque' && (q2 < .8 || neg) ? 'local' : viejo ? 'vieja' : s === 1 || neg || q2 < (s === 3 ? .5 : s === 9 ? .03 : .1) ? 'mixta' : 'casa'; A.neg = A.pb === 'local' || A.pb === 'mixta' || viejo && (neg || q2 < .45);
  A.rr = []; for (let i = 0; i < 12; i++) A.rr.push(r());
  // alturas: se ajustan a la altura medida por satelite
  A.pre = t === 'vieja' || t === 'pueblo' ? .35 + .3 * r() : t === 'colonial' ? .55 : t === 'local' || t === 'bloque' ? .5 + .9 * r() : s === 9 ? .4 + .6 * r() : .2 + .85 * r();
  const mn = viejo ? 3.3 : A.pb === 'local' ? 3.2 : A.pb === 'mixta' ? 3.02 : 2.6, mx = viejo ? 4.5 : A.pb === 'local' ? 4.1 : A.pb === 'mixta' ? 3.4 : 3.15; A.hp = n === 1 ? lim(e.h - A.pre * .6, mn, mx) : mn + (mx - mn) * r(); A.hu = n > 1 ? lim((e.h - A.hp - A.pre * .4) / (n - 1), viejo ? 3.3 : 2.5, viejo ? 4.1 : 3.3) : 0;
  // colores
  A.crudo = !cen && !met && s === 0 && r() < .17; const fu = s === 9 ? .3 : cen ? .55 : .5; A.c1 = t === 'pueblo' ? el(PUEBLO) : viejo ? el(VIEJAS) : t === 'bloque' ? (r() < .7 ? el(CLAROS) : el(FUERTES)) : r() < fu ? el(FUERTES) : el(CLAROS);
  const claro = A.c1[0] + A.c1[1] + A.c1[2] > 600; A.cb = !viejo && n > 1 && r() < .3 ? (claro ? el(FUERTES) : r() < .5 ? el(CLAROS) : osc(A.c1, .7)) : A.c1; A.c2 = r() < .52 ? BLANCO : r() < .5 ? osc(A.c1, claro ? .62 : 1.25) : claro ? el(FUERTES) : [214, 196, 160];
  A.dado = r() < (viejo ? .78 : A.pb === 'local' ? .35 : .58) ? (r() < .5 ? osc(A.cb, .5) : el(DADOS)) : null; A.hd = .7 + .5 * r(); A.mat = viejo ? (t === 'vieja' || r() < .35 ? M.viejo : M.aplanado) : r() < .06 ? M.tabique : M.aplanado; if (A.mat === M.tabique) { A.c1 = A.cb = [255, 255, 255]; A.dado = null; } if (A.crudo && n === 1) { A.mat = M.block; A.c1 = A.cb = [255, 255, 255]; A.dado = null; }
  A.obra = A.crudo && n > 1 ? n - 1 : 99; A.zc = el([[246, 244, 240], [34, 36, 38], [34, 36, 38], [58, 60, 62], [104, 66, 46], [150, 152, 156], [70, 88, 72], [112, 40, 36], [52, 74, 110]]); A.tv = (cen ? el([0, 0, 1, 3, 0]) : el([0, 0, 0, 1, 2])) | (r() < .3 ? 32 : 16);
  A.hc = el([0, 0, 1, 1, 2, 3, 5]); A.dib = Math.floor(r() * 8); A.herr = !viejo && t !== 'bloque' && r() < (s === 9 ? .3 : .52); A.marco = !viejo && t !== 'bloque' && r() < .42; A.mm = r() < .2 ? M.sillar : M.aplanado; A.zag = t !== 'local' && (s === 9 ? r() < .92 : r() < .74);
  // pisos altos
  A.vol = n > 1 && !viejo && t !== 'bloque' && e.cls < 9 && q3 < .5 ? .35 + .6 * r() : 0; A.bw = 2.5 + 1.2 * r(); A.av = .4 + .28 * r(); A.sill = .88 + .2 * r(); A.dint = 2.1 + .2 * r();
  A.vt = viejo ? 'balcones' : t === 'bloque' ? 'bloque' : t === 'local' ? el(['corrida', 'corrida', 'doble', 'sencilla', 'sencilla', 'panel']) : t === 'mod' ? el(['corrida', 'salediza', 'doble', 'corrida']) : el(['sencilla', 'sencilla', 'sencilla', 'doble', 'balcon', 'balcon', 'salediza']);
  A.mb = Math.floor(r() * 5); A.cp = el([[58, 110, 150], [60, 130, 110], [206, 166, 70], [170, 70, 60], [120, 130, 136], [200, 190, 170]]); A.losa = r() < .55; A.rem = t === 'vieja' || t === 'pueblo' ? (r() < .8 ? 'teja' : 'cornisa') : t === 'colonial' ? 'cornisa' : t === 'res' ? el(['tejaban', 'tejaban', 'liso', 'cornisa']) : t === 'casa' ? el(['liso', 'liso', 'tejaban', 'baranda', 'cornisa', 'liso']) : el(['liso', 'liso', 'cornisa', 'escalon']);
  A.lat = r() < .5 ? 0 : r() < .55 ? 1 : 2; if (met || t === 'colonial') A.lat = 1; A.toldo = A.neg && r() < (cen ? .42 : .3); A.cl = el(LONAS); A.sl = Math.floor(r() * 255); A.cz = el(CORT); return A;
}
const matLat = A => A.crudo || A.lat === 0 ? [M.block, [255, 255, 255]] : A.lat === 1 ? [A.mat === M.tabique ? M.tabique : M.aplanado, A.c1] : [M.tabique, [255, 255, 255]];

// ---------- planta baja
/** reparte zaguan, puerta, ventanas y locales a lo ancho: {t, a, c, b, d, p} */
function programa(A, W, r, nl) {
  const P = [], h = A.hp; let w = W - .25; const add = (t, x, b, d, p, g = .36) => { if (x + g > w || x < .5) return false; P.push({ t, w: x, b, d, p }); w -= x + g; return true; }, hz = Math.min(h - .28, 2.25 + .35 * r());
  if (A.pb === 'local') {
    const n = Math.max(1, Math.min(nl, Math.floor(W / 1.9)), Math.round(W / (2.7 + 1.1 * A.rr[0]))), bw = W / n, g = bw > 2.2 ? .16 : .09, d = Math.min(h - .8, 2.3 + .3 * A.rr[1]), pu = n > 2 && r() < .6 ? Math.floor(r() * n) : -1;
    for (let j = 0; j < n; j++) { if (j === pu && bw > 1.3) { const c = (j + .5) * bw; P.push({ t: 'p', a: c - .5, c: c + .5, b: 0, d: 2.15, p: .2 }); } else P.push({ t: 'L', a: j * bw + g, c: (j + 1) * bw - g, b: 0, d, p: .5 }); } return P;
  }
  if (A.pb === 'vieja') {
    const n = Math.max(1, Math.round(W / 2.9)), bw = W / n, pu = Math.floor(A.rr[2] * n), al = Math.min(h - .55, 3.1); for (let j = 0; j < n; j++) { const c = (j + .5) * bw, L = A.neg && (j !== pu || n === 1) && A.rr[3 + j % 6] < .62; if (L) { const a = Math.min(bw * .38, 1.05); P.push({ t: 'L', a: c - a, c: c + a, b: 0, d: Math.min(al, 2.6), p: .5, v: 1 }); } else if (j === pu) { const a = Math.min(bw * .34, .85); P.push({ t: 'g', a: c - a, c: c + a, b: 0, d: al, p: .32 }); } else { const a = Math.min(bw * .26, .58); P.push({ t: 't', a: c - a, c: c + a, b: .62, d: al, p: .28 }); } } return P;
  }
  if (A.pb === 'mixta') for (let k = 0; k < Math.max(1, Math.min(nl, 3)); k++) add('L', lim(W * .3, 1.8, 2.9), 0, Math.min(h - .68, 2.4), .5);
  if (A.zag) add('z', lim(W * .34, 2.1, 3.1), 0, hz, .14); add('p', .95, 0, 2.12, .13); const mx = Math.max(4, W / 2); while (P.length < mx && w > 1.2) { if (w > 5.5 && r() < .3) { if (!add('z', 2.6, 0, hz, .14)) break; } else { const b = .95 + .2 * r(); if (!add('v', lim(.8 + r() * 1.15, .7, w - .38), b, Math.min(h - .3, b + 1.05 + .25 * r()), .1)) break; } }
  for (let i = P.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [P[i], P[j]] = [P[j], P[i]]; } const sw = P.reduce((a, q) => a + q.w, 0), g = (W - sw) / (P.length + 1); let x = g; for (const q of P) { q.a = x; q.c = x + q.w; x = q.c + g; } return P;
}
const MERC = [[206, 60, 44], [232, 170, 50], [110, 160, 70], [222, 120, 40], [236, 228, 210], [90, 130, 190], [200, 90, 130], [150, 110, 70]];
/** cajas de fruta, cubetas y exhibidores a un lado de la entrada */
function mercancia(F, a, c, r) { const m = F.m; let u = a; while (u < c - .3) { const w = .32 + .26 * r(), h = .28 + .55 * r(), d = .3 + .14 * r(); if (r() < .8) { m.usa(r() < .5 ? M.madera : M.liso, r() < .5 ? [190, 150, 104] : elige(r, MERC), 150); F.caja(u, 0, .05, u + w, h, d, false); m.usa(M.liso, elige(r, MERC), 190); F.caja(u + .03, h, .08, u + w - .03, h + .07, d - .03, false); } u += w + .05; } }
function vano(C, F, A, q, r, k) {
  const m = F.m, { a, b, c, d } = q, w = c - a, s = A.s + k * 17;
  if (q.t === 'z') { m.usa(M.porton, A.zc, (s * 7) & 127); F.ruv(a, 0, c, d, -.12, 0, 0, w, d); if (!A.vol && A.rr[4] < .3) { m.usa(M.concreto, GRIS, 0); F.caja(a - .2, d + .1, 0, c + .2, d + .22, .6); } }
  else if (q.t === 'p') { m.usa(M.porton, A.zc, 130 + (s & 63)); F.ruv(a, 0, c, d, -q.p + .02, 0, 0, w, d); if (A.marco) moldura(F, a, 0, c, d, .1, .03, A.mm, A.c2, false); m.usa(M.concreto, GRIS, 0); F.caja(a - .1, 0, 0, c + .1, .12, .28, false); }
  else if (q.t === 'v') { const sal = A.herr && r() < .75; ventana(F, a, b, c, d, -.08, A.tv | (!sal && r() < .55 ? 8 : 0) | (r() < .6 ? 64 : 0), s); if (A.marco) moldura(F, a, b, c, d, .11, .03, A.mm, A.c2); else { m.usa(M.concreto, A.c2, 0); F.caja(a - .06, b - .07, 0, c + .06, b, .08, false); } if (sal) herreria(F, a - .05, b - .04, c + .05, d + .05, .1 + .12 * A.rr[5], A.hc, A.dib, s); }
  else if (q.t === 'L') { const ab = r() < (C.cerrado ? .12 : .64), cz = r() < .7 ? A.cz : elige(r, CORT); cortina(F, a, c, d, cz, s & 255, ab, q.gi); if (ab && r() < .4) { const z = Math.min(w * .42, 1); r() < .5 ? mercancia(F, a + .04, a + z, r) : mercancia(F, c - z, c - .04, r); } if (q.v) marcoV(F, a, 0, c, d, .16, .05, M.sillar, [255, 252, 246]); }
  else if (q.t === 'g') { m.usa(M.porton, MADERA[A.s % 6], 200); F.ruv(a, 0, c, d, -q.p + .02, 0, 0, w, d); marcoV(F, a, 0, c, d, .2, .07, A.s & 1 ? M.tabique : M.sillar, [255, 250, 244]); m.usa(M.sillar, [235, 226, 212], 0); F.caja(a - .15, 0, 0, c + .15, .13, .3, false); }
  else if (q.t === 't') { ventana(F, a, b, c, d, -.24, 2 | 32 | (r() < .5 ? 64 : 0), s); marcoV(F, a, b, c, d, .18, .06, A.s & 1 ? M.tabique : M.sillar, [255, 250, 244]); herreria(F, a - .06, b, c + .06, A.rr[6] < .5 ? d - .05 : b + .95, .16, 1, A.dib & 1 ? 7 : 1, s); }
}
/** reparte letreros: los negocios reales primero y rotulos genericos en los locales que sobran; deja en cada local su giro */
function reparte(A, W, P, real, F) {
  const O = [], ocupa = (u, w) => O.some(o => u + w / 2 > o.u - o.w / 2 + .1 && u - w / 2 < o.u + o.w / 2 - .1); let lim1 = W / Math.max(1, real.length) - .12; for (const q of real) { const w = lim(.9 + q.n.length * .24, 1.7, Math.min(4.4, lim1)), u = lim(q.t * W, w / 2 + .05, W - w / 2 - .05); O.push({ u, w, q }); }
  P.filter(q => q.t === 'L').forEach((q, j) => { const u = (q.a + q.c) / 2, w = q.c - q.a + .22, e = O.find(o => o.q && u + w / 2 > o.u && u - w / 2 < o.u); if (e) { q.gi = giroCat(e.q.c); return; } const a = A.rr[(j * 3) % 12], t = A.rr[(j * 5 + 2) % 12]; if (t > .9) return; const k = queRotulo(t > .74 ? 'lona' : 'negocio', a); if (t <= .74) q.gi = giroDe(k); if (!ocupa(u, w)) O.push({ u, w, k, t }); }); return O;
}
function anuncios(C, A, G, O, v, h) { for (const o of O) { if (o.q) letrero(C, G, o.u, v, o.w, h, o.q); else if (o.t > .74) rotulo(G, o.u, v - .02, o.w, h, o.k, { d: .02, marco: false }); else rotulo(G, o.u, v, o.w, h, o.k, { d: .1, luz: o.t < .3, marco: o.t < .5 ? [70, 72, 74] : [214, 212, 206] }); } }

// ---------- pisos altos
function pisos(C, A, G, r, W, niv, e) {
  const m = C.m, nb = Math.max(1, Math.round(W / A.bw)), bw = W / nb, be = Math.floor(A.rr[7] * nb), vit = !A.cen && nb > 2 && A.rr[8] < .3 ? Math.floor(A.rr[9] * nb) : -1;
  for (let f = 1; f < A.n; f++) {
    const v0 = niv[f - 1], v1 = niv[f], al = v1 - v0, cru = f >= A.obra, mu = () => cru ? m.usa(M.block, [255, 255, 255], A.s) : m.usa(A.mat, A.c1, A.s), s = A.s + f * 31, tope = al - .22;
    if (A.vt === 'panel' && !cru) { mu(); G.r(0, v0, W, v1); m.usa(M.panel, A.cp, A.s); G.caja(.12, v0 + .12, 0, W - .12, v1 - .08, .09, true); continue; }
    if (A.vt === 'corrida' && !cru && W > 2.6) { const b0 = v0 + .92, b1 = v0 + Math.min(tope, 2.35), g = .16; mu(); pared(G, 0, W, v0, v1, [[g, b0, W - g, b1, .12]]); ventana(G, g, b0, W - g, b1, -.1, A.tv & 7 | 32 | (A.rr[10] < .6 ? 64 : 0), s); if (A.rr[11] < .45) { m.usa(A.rr[11] < .2 ? M.azulejo : M.aplanado, A.cp, A.s); G.r(g, v0 + .14, W - g, b0 - .09, .016); } m.usa(M.aplanado, A.c2, 0); G.caja(-.02, b0 - .08, 0, W + .02, b0, .1, true); G.caja(-.02, b1, 0, W + .02, b1 + .1, .1, true); continue; }
    const V = [], D = [];
    for (let j = 0; j < nb; j++) {
      const c = (j + .5) * bw, w = lim(bw * A.av, .55, 2.1) / 2;
      if (j === vit) { V.push([c - .38, v0 + .25, c + .38, v0 + tope, .06]); D.push(['k', c - .38, v0 + .25, c + .38, v0 + tope]); continue; }
      if (A.vt === 'balcones') { const a = Math.min(bw * .3, .58), d = v0 + Math.min(tope - .25, 2.75); V.push([c - a, v0 + .08, c + a, d, .24]); D.push(['b', c - a, v0 + .08, c + a, d]); continue; }
      if (A.vt === 'balcon' && j === be && bw > 2 && !cru) { const a = Math.min(bw * .36, 1), d = v0 + Math.min(tope, 2.25); V.push([c - a, v0 + .05, c + a, d, .16]); D.push(['B', c - a, v0 + .05, c + a, d]); continue; }
      const b0 = v0 + A.sill, b1 = v0 + Math.min(tope, A.dint);
      if (A.vt === 'salediza' && j === be && bw > 2.1 && !cru) { D.push(['S', c - Math.min(bw * .36, .95), v0 + .55, c + Math.min(bw * .36, .95), v0 + Math.min(tope, 2.4)]); continue; }
      if (A.vt === 'doble' && bw > 2.3) { const a = Math.min(bw * .17, .48), g = a + .1; for (const o of [-g, g]) { V.push([c + o - a, b0, c + o + a, b1, .11]); D.push(['v', c + o - a, b0, c + o + a, b1]); } continue; }
      V.push([c - w, b0, c + w, b1, .11]); D.push(['v', c - w, b0, c + w, b1]);
    }
    mu(); pared(G, 0, W, v0, v1, V);
    D.forEach(([t, a, b, c, d], k) => {
      if (t === 'v') { if (cru && A.rr[k % 12] < .45) { m.usa(M.liso, [22, 24, 26], 220); G.r(a, b, c, d, -.1); return; } const sal = A.herr && f === 1 && A.rr[(k + 3) % 12] < .6; ventana(G, a, b, c, d, -.08, A.tv | (A.rr[(k + 5) % 12] < .72 ? 64 : 0) | (!sal && f === 1 && A.rr[(k + 1) % 12] < .28 ? 8 : 0), s + k * 5); if (A.marco && !cru) moldura(G, a, b, c, d, .11, .03, A.mm, A.c2); else { m.usa(M.concreto, cru ? GRIS : A.c2, 0); G.caja(a - .06, b - .07, 0, c + .06, b, .08, false); } if (sal && !cru) herreria(G, a - .05, b - .04, c + .05, d + .05, .12, A.hc, A.dib, s + k); }
      else if (t === 'k') ventana(G, a, b, c, d, -.04, 4 | 48, s + k);
      else if (t === 'b') { ventana(G, a, b, c, d, -.22, 2 | 32 | 64, s + k * 5); marcoV(G, a, b, c, d, .16, .06, M.sillar, [255, 252, 246]); balcon(G, a - .26, c + .26, b, .48, [34, 36, 38], .95); }
      else if (t === 'B') { ventana(G, a, b, c, d, -.12, A.tv & 7 | 16 | 64, s + k); balcon(G, a - .3, c + .3, b, .8, METAL[A.s % 7]); if (A.marco) moldura(G, a, b, c, d, .11, .03, A.mm, A.c2, false); }
      else if (t === 'S') { m.usa(M.aplanado, A.c2, A.s); G.caja(a - .08, b - .12, 0, c + .08, b, .56); G.caja(a - .08, d, 0, c + .08, d + .12, .6); const H = G.sale(.48); ventana(H, a, b, c, d, 0, A.tv & 7 | 32 | 64, s + k); m.usa(M.liso, [70, 82, 88], 30); G.lado(a, b, d, 0, .48, -1, .9); G.lado(c, b, d, 0, .48, 1, .9); m.usa(A.mat, A.c1, A.s); }
    });
    if (A.losa && !cru) { m.usa(M.aplanado, A.c2, 0); G.caja(-.02, v0 - .1, 0, W + .02, v0 + .05, .07, true); }
  }
}
/** edificios de oficinas y comercio de los anos 50 a 80: franjas, parteluces, reticula de concreto, mosaico o cristal ahumado */
function pisosBloque(C, A, G, r, W, niv) {
  const m = C.m, k = Math.max(1, Math.round(W / 3.3)), bw = W / k, t = A.mb, H = niv[A.n - 1], sp = t === 1 ? [M.aparente, [250, 246, 238]] : t === 3 ? [M.tabique, [255, 255, 255]] : [M.aplanado, A.c1], tv = A.tv & 7;
  for (let f = 1; f < A.n; f++) { const v = niv[f - 1], v1 = niv[f], s = A.s + f * 13, tp = Math.min(v1 - .3, v + 2.65);
    if (t === 4) { ventana(G, 0, v + .35, W, v1, -.06, 1 | 32, s); m.usa(M.metal, [150, 152, 154], 0); G.r(0, v, W, v + .35, -.02); continue; }
    m.usa(sp[0], sp[1], A.s);
    if (t === 0 || t === 2) { pared(G, 0, W, v, v1, [[.02, v + .95, W - .02, tp, .2]]); for (let j = 0; j < k; j++) ventana(G, j * bw, v + .95, (j + 1) * bw, tp, -.18, tv | (A.rr[j % 12] < .5 ? 32 : 16) | 64, s + j * 11); if (t === 2) { m.usa(M.azulejo, A.cp, A.s); G.r(.02, v + .12, W - .02, v + .88, .016); } m.usa(M.aplanado, A.c2, 0); G.caja(-.02, v - .12, 0, W + .02, v + .08, .22, true); }
    else { const V = [], a = bw * (t === 1 ? .41 : .33); for (let j = 0; j < k; j++) V.push([(j + .5) * bw - a, v + (t === 1 ? .5 : .9), (j + .5) * bw + a, tp, t === 1 ? .35 : .16]); pared(G, 0, W, v, v1, V); V.forEach((q, j) => ventana(G, q[0], q[1], q[2], q[3], -q[4] + .03, tv | 32 | (A.rr[(j + f) % 12] < .5 ? 64 : 0), s + j * 7)); if (t === 1) { m.usa(M.aparente, [240, 236, 228], 0); G.caja(-.02, v - .15, 0, W + .02, v + .1, .12, true); } }
  }
  if (t === 0 || t === 4) { m.usa(t ? M.metal : M.aparente, t ? [176, 178, 180] : [240, 236, 228], 0); const g = t ? .035 : .12, pr = t ? .07 : .34; for (let j = 0; j <= k; j++) G.caja(lim(j * bw - g, 0, W - g * 2), A.hp, 0, lim(j * bw + g, g * 2, W), H, pr, true); }
}

// ---------- lados del predio
function frente(C, e, B, A, i, F, H, top, niv) {
  const r = C.rnd, m = C.m, W = F.L, real = e.let.filter(q => q.ed === i), P = programa(A, W, r, real.length), G = A.vol ? F.sale(A.vol) : F, loc = P.some(q => q.t === 'L');
  if (B.base > .02) { m.usa(M.concreto, GRIS, 0); F.r(0, -B.base, W, 0, 0, .5); } m.usa(A.mat, A.cb, A.s); pared(F, 0, W, 0, A.hp, P.map(q => [q.a, q.b, q.c, q.d, q.p]));
  if (A.dado) { m.usa(M.aplanado, A.dado, A.s); let x = 0; const fr = (a, c, h) => { if (c > a + .02 && h > .05) F.r(a, 0, c, h, .016); }; for (const q of P) { fr(x, q.a, A.hd); fr(q.a, q.c, Math.min(q.b - .09, A.hd)); x = q.c; } fr(x, W, A.hd); }
  const O = reparte(A, W, P, real, F); P.forEach((q, k) => vano(C, F, A, q, r, k));
  if (A.n > 1) { if (A.vt === 'bloque') pisosBloque(C, A, G, r, W, niv); else pisos(C, A, G, r, W, niv, e); }
  const cru = A.obra < 99, ml = cru ? [M.block, [255, 255, 255]] : [A.mat, A.c1];
  if (A.vol) { m.usa(ml[0], ml[1], A.s); F.lado(0, A.hp, top, 0, A.vol, -1, .95); F.lado(W, A.hp, top, 0, A.vol, 1, .95); m.usa(M.concreto, osc(A.c1, .92), 0); F.abajo(0, W, A.hp, 0, A.vol, .5); m.usa(M.imper, B.cr, 0); F.arriba(0, W, H, 0, A.vol, .9); m.usa(ml[0], ml[1], 0); const I = new Marco(m, ...[G.P(W, 0), G.P(0, 0)].flatMap(q => [q[0], q[2]]), B.y0); I.r(0, H, W, top, -.14); m.usa(M.concreto, GRIS, 0); G.arriba(0, W, top, -.14, 0); }
  // pretil y remate
  m.usa(ml[0], ml[1], A.s); G.r(0, H, W, top); if (A.vt === 'bloque' || !A.vol && A.n > 1 && A.pb === 'local') { m.usa(M.concreto, GRIS, 0); G.caja(-.02, A.hp - .14, 0, W + .02, A.hp + .02, A.t === 'bloque' ? .7 : .35); }
  if (!cru) { const R = A.rem; if (R === 'liso') { m.usa(M.aplanado, A.c2, 0); G.caja(-.02, top - .1, 0, W + .02, top, .05); } else if (R === 'cornisa') { m.usa(M.sillar, [250, 244, 236], 0); G.caja(-.02, H - .05, 0, W + .02, H + .12, .16); G.caja(-.02, top - .14, 0, W + .02, top, .1); } else if (R === 'tejaban') tejado(G, -.05, W + .05, top - .5, .6, .42); else if (R === 'teja') tejado(G, -.05, W + .05, top - .06, .34, .16); else if (R === 'baranda') { m.usa(M.baranda, METAL[A.s % 5], 0); G.ruv(0, top, W, top + .9, -.07, 0, 0, W, .9); } else if (R === 'escalon' && W > 5) { const a = W * .24; m.usa(A.mat, A.c1, A.s); G.caja(a, top, -.14, W - a, top + .7, 0, false); m.usa(M.aplanado, A.c2, 0); G.caja(a - .03, top + .6, -.16, W - a + .03, top + .7, .05); } }
  // negocio: letreros y toldo
  const ld = loc ? Math.max(...P.filter(q => q.t === 'L').map(q => q.d)) : 2.4; if (loc || real.length) { const alto = A.pb === 'local' ? Math.min(.85, A.hp - ld - .18) : Math.min(.66, A.hp - ld - .06), slab = A.vol > .3; if (slab) anuncios(C, A, G, O, A.hp + .02, .72); else anuncios(C, A, F, O, ld + .09, Math.max(.5, alto)); }
  if (loc && A.toldo) { const L = P.filter(q => q.t === 'L'), d = .85 + .5 * A.rr[0], uno = L.length > 1 && A.rr[1] < .4 && A.pb === 'local'; if (uno) toldo(F, L[0].a - .06, L[L.length - 1].c + .06, ld - .2, d, .42, A.cl, A.sl); else L.forEach((q, j) => { if (A.rr[(j + 2) % 12] < .6) toldo(F, q.a - .06, q.c + .06, ld - .2, d, .42, A.rr[(j + 4) % 12] < .6 ? A.cl : elige(r, LONAS), (A.sl + j * 90) & 255); }); }
  // instalaciones y avisos
  if (A.t !== 'bloque') { const libre = []; let x = 0; for (const q of P) { if (q.a - x > .4) libre.push([x, q.a]); x = q.c; } if (W - x > .4) libre.push([x, W]); const k = libre[Math.floor(r() * libre.length)]; if (k) { if (r() < .6) mufa(C, F, (k[0] + k[1]) / 2, A.vol ? A.hp - .05 : Math.min(top + .5, 6.2)); else if (r() < .3 && A.pb !== 'local') rotulo(F, (k[0] + k[1]) / 2, 1.5, .62, .38, queRotulo('aviso', r()), { d: .02, marco: false }); } if (r() < .35 && !A.vol) bajada(F, r() < .5 ? .1 : W - .1, top - .3, r() < .5 ? [236, 234, 228] : osc(A.c1, .85)); }
  if (A.n > 1 && e.cls < 3 && (A.t === 'local' || A.t === 'bloque') && A.rr[6] < .07 && W > 7) { const p = G.P(W / 2, H, -1.9); espectacular(C, p[0], p[1], p[2], F.nx, F.nz, Math.min(W * .95, 9.5), 4, 2.4 + A.pre, queRotulo('espectacular', A.rr[5])); }
}
/** costado que se ve desde la calle o la plaza: mismo color, ventanas chicas, bardas pintadas con anuncios */
function lateral(C, A, F, B, H, top, niv, r) {
  const m = C.m, W = F.L, pin = A.lat === 1 || A.met || A.cen && A.rr[2] < .62, ml = pin ? [A.mat, A.cb] : matLat(A), m2 = pin ? [A.mat, A.c1] : ml; if (B.base > .02) { m.usa(M.concreto, GRIS, 0); F.r(0, -B.base, W, 0, 0, .5); }
  const nb = Math.max(1, Math.round(W / 4.2)), bw = W / nb, V = f => { const o = []; if (W < 3) return o; for (let j = 0; j < nb; j++) { if (r() < (f ? .28 : .45)) continue; const c = (j + .3 + .4 * r()) * bw, w = lim(bw * .24, .4, .85), v0 = f ? niv[f - 1] : 0, b = v0 + (f ? .95 : 1.25); o.push([Math.max(.15, c - w), b, Math.min(W - .15, c + w), v0 + 2.12, .11]); } return o; }, V0 = V(0); m.usa(ml[0], ml[1], A.s); pared(F, 0, W, 0, A.hp, V0); let k = 0; const pon = Q => Q.forEach(q => { ventana(F, q[0], q[1], q[2], q[3], -.08, A.tv | (r() < .5 ? 8 : 0) | 64, A.s + 90 + k++ * 7); m.usa(M.concreto, pin ? A.c2 : GRIS, 0); F.caja(q[0] - .06, q[1] - .07, 0, q[2] + .06, q[1], .07, false); }); pon(V0);
  for (let f = 1; f < A.n; f++) { const Q = V(f); m.usa(m2[0], m2[1], A.s); pared(F, 0, W, niv[f - 1], niv[f], Q); pon(Q); } m.usa(m2[0], m2[1], A.s); F.r(0, H, W, top); if (!pin) castillos(F, W, niv, H); else { if (A.dado) { m.usa(M.aplanado, A.dado, A.s); F.r(0, 0, W, A.hd, .016); } m.usa(M.aplanado, A.c2, 0); F.caja(-.02, top - .1, 0, W + .02, top, .05); }
  if (!V0.length && W > 4) { const h = Math.min(A.hp * .5, 1.7); rotulo(F, W * (.4 + .2 * r()), .95, Math.min(W * .8, h * 3.2), h, r() < .6 ? queRotulo('muro', r()) : queRotulo('lona', r()), { d: .018, marco: false, cal: false }); }
}
/** colindancia: block, tabique o aplanado con castillos y trabes; a veces un anuncio pintado en lo alto */
function ciega(A, F, B, H, top, niv, ve, r) { const m = F.m, ml = matLat(A); m.usa(ml[0], ml[1], A.s); F.muro(0, -B.base, F.L, top); if (ve && ml[0] !== M.aplanado && F.L > 1.6) castillos(F, F.L, niv, H); }
function trasera(C, A, F, B, H, top, niv, r) { // hacia el patio
  const m = C.m, W = F.L, ml = matLat(A); m.usa(ml[0], ml[1], A.s); F.muro(0, -B.base, W, A.hp); const nb = Math.max(1, Math.round(W / 3.6)), bw = W / nb; for (let f = 1; f < A.n; f++) { const V = []; for (let j = 0; j < nb; j++) { const c = (j + .5) * bw, w = lim(bw * .2, .3, .8); V.push([c - w, niv[f - 1] + .95, c + w, niv[f - 1] + 2.1, .1]); } m.usa(ml[0], ml[1], A.s); pared(F, 0, W, niv[f - 1], niv[f], V); V.forEach((q, j) => ventana(F, q[0], q[1], q[2], q[3], -.08, A.tv | 64, A.s + j * 5 + f * 31)); } m.usa(ml[0], ml[1], A.s); F.r(0, H, W, top);
}
export function predio(C, e, B, A) {
  const r = C.rnd, H = A.hp + (A.n - 1) * A.hu, top = H + A.pre, niv = []; for (let f = 1; f <= A.n; f++) niv.push(A.hp + (f - 1) * A.hu);
  for (let i = 0; i < B.n; i++) { const F = B.F(i), f = e.f[i]; if (F.L < .05) continue; if (f === 1 && F.L > 2.2) frente(C, e, B, A, i, F, H, top, niv); else if (f === 3 && F.L > 2.2) lateral(C, A, F, B, H, top, niv, r); else if (f === 2 && A.n < 5 && F.L > 1.6) trasera(C, A, F, B, H, top, niv, r); else ciega(A, F, B, H, top, niv, e.x ? e.x[i] : 1, r); }
  const ml = matLat(A), viv = A.pb === 'casa' || A.pb === 'mixta'; azotea(C, B.p, B.y0 + H, A.pre, M.imper, B.cr, ml[1], ml[0], { caseta: A.n > 1 ? .32 : .16, tinaco: A.t === 'bloque' ? .9 : .82, varilla: A.t === 'res' || A.t === 'bloque' || A.met ? 0 : A.crudo ? .7 : .2, ropa: viv ? .34 : .05, antena: viv ? .4 : .15, cuarto: viv && !A.cen ? .16 : .06 });
  if (C.per && viv && A.pre < .55 && A.n < 4 && A.rr[10] < .085) for (let i = 0; i < B.n; i++) if (e.f[i] === 1 && B.L(i) > 3) { const F = B.F(i), a = F.P(F.L * (.3 + .4 * A.rr[11]), H, -.42), b = F.P(F.L * .5, H, 1), c = F.P(F.L * .5, H, 0); C.per.push(a[0], a[1], a[2], Math.atan2(b[0] - c[0], c[2] - b[2])); break; }
}

// ---------- de lejos
/** mismo predio con pocos triangulos: los vanos los dibuja el sombreador (M.fachada + estilo) */
export function predioLejos(C, e, B, A, lod) {
  const m = C.m, H = A.hp + (A.n - 1) * A.hu, top = H + A.pre, ml = matLat(A), lat = ml[0] === M.aplanado || ml[0] === M.viejo ? A.c1 : ml[0] === M.block ? [176, 174, 168] : [168, 104, 82], cf = A.mat === M.block ? [176, 174, 168] : A.mat === M.tabique ? [168, 104, 82] : A.c1, cb = A.mat === M.aplanado || A.mat === M.viejo ? A.cb : cf;
  const k = A.pb === 'vieja' ? 3 : A.t === 'bloque' ? 4 : A.pb === 'local' ? 2 : A.pb === 'mixta' ? 1 : A.t === 'res' ? 9 : 0, ka = A.vt === 'corrida' || A.vt === 'bloque' ? 4 : k === 1 || k === 2 ? 0 : k;
  for (let i = 0; i < B.n; i++) {
    const F = B.F(i), f = e.f[i], W = F.L; if (W < .05) continue;
    if (lod > 1) { m.usa(M.fachada + 15, f === 1 || f === 3 ? cf : lat, A.s); F.ruv(0, -1.5, W, top, 0, 0, 0, W, H, .9); continue; }
    if (f === 1 && W > 2.2) {
      const nb = Math.max(1, Math.round(W / (k === 2 ? 3.1 : 2.9))), G = A.vol ? F.sale(A.vol) : F; m.usa(M.fachada + k, cb, A.s); F.ruv(0, 0, W, A.hp, 0, 0, 0, nb, 1, .85); if (A.vt === 'panel' && A.n > 1) { m.usa(M.panel, A.cp, A.s); G.r(0, A.hp, W, H); } else if (A.n > 1) { m.usa(M.fachada + ka, cf, A.s); G.ruv(0, A.hp, W, H, 0, 0, 1, Math.max(1, Math.round(W / (ka === 4 ? 3.3 : A.bw))), A.n); }
      if (A.vol) { m.usa(M.aplanado, cf, A.s); F.lado(0, A.hp, top, 0, A.vol, -1, .95); F.lado(W, A.hp, top, 0, A.vol, 1, .95); F.abajo(0, W, A.hp, 0, A.vol, .5); m.usa(M.imper, B.cr, 0); F.arriba(0, W, H, 0, A.vol, .9); } m.usa(M.aplanado, cf, A.s); G.r(0, H, W, top); F.r(0, -1.5, W, 0, 0, .6); if (A.rem === 'tejaban' || A.rem === 'teja') { m.usa(M.teja, [255, 250, 245], 0); const c = A.rem === 'teja' ? [top - .06, .34, .16] : [top - .5, .6, .42], l = Math.hypot(c[1], c[2]), ny = c[1] / l, nd = c[2] / l; m.cuad(G.vt(0, c[0], c[1], 0, ny, nd, 0, 0, 1), G.vt(W, c[0], c[1], 0, ny, nd, W, 0, 1), G.vt(W, c[0] + c[2], 0, 0, ny, nd, W, l, 1), G.vt(0, c[0] + c[2], 0, 0, ny, nd, 0, l, 1)); }
      if (A.neg && !e.let.length) { const d = A.pb === 'local' ? Math.min(A.hp - .8, 2.3 + .3 * A.rr[1]) : 2.35, n = A.pb === 'local' ? Math.max(1, Math.round(W / (2.7 + 1.1 * A.rr[0]))) : 1, bw = W / n, S = A.vol > .3 ? G : F, v = A.vol > .3 ? A.hp + .02 : d + .09; for (let j = 0; j < n; j++) { const t = A.rr[(j * 5 + 2) % 12]; if (t <= .74) rotulo(S, (j + .5) * bw, v, Math.min(bw, 3), .68, queRotulo('negocio', A.rr[(j * 3) % 12]), { d: .03, marco: false, luz: t < .3 }); } }
    } else if (f === 3) { m.usa(M.fachada, A.lat === 1 || A.met ? cb : lat, A.s + 40); F.ruv(0, 0, W, H, 0, 0, 1, Math.max(1, Math.round(W / 4.2)), A.n + 1); m.usa(M.aplanado, lat, A.s); F.r(0, H, W, top); F.r(0, -1.5, W, 0, 0, .6); }
    else { m.usa(ml[0], ml[1], A.s); F.r(0, -1.5, W, top); }
  }
  m.usa(lod > 1 ? M.fachada + 15 : M.imper, B.cr, A.s); losa(m, [B.p], B.y0 + H + (lod > 1 ? A.pre : 0), true, .9); if (lod > 1) return;
  const p = B.p, n = B.n; m.usa(ml[0], ml[1], 0); for (let i = 0; i < n; i++) { const j = (i + 1) % n; new Marco(m, p[j * 2], p[j * 2 + 1], p[i * 2], p[i * 2 + 1], B.y0 + H).r(0, 0, B.L(i), A.pre, 0, .9); } if (A.rr[9] < .7) { const b = caja2(p); m.usa(M.liso, [30, 31, 33], 100); cilindro(m, b.cx, B.y0 + H, b.cz, .6, .5, 1.6, 6); }
}

// ---------- que ve cada muro
/** marca los muros pegados a otro edificio (0), al patio (1) o a la calle (2) y convierte en fachada los que dan a la banqueta; sup = mapa de suelo de 0.5 m */
export function mirada(R, sup) {
  const N = 512, id = new Uint16Array(N * N), xs = [];
  R.edif.forEach((e, k) => { const p = e.p, n = p.length; let a = 1e9, b = -1e9; for (let i = 1; i < n; i += 2) { a = Math.min(a, p[i]); b = Math.max(b, p[i]); } for (let j = Math.max(0, Math.floor(a * 2)); j < Math.min(N, Math.ceil(b * 2)); j++) { const z = (j + .5) / 2; xs.length = 0; for (let i = 0, q = n - 2; i < n; q = i, i += 2) { const z0 = p[q + 1], z1 = p[i + 1]; if (z0 > z !== z1 > z) xs.push(p[q] + (p[i] - p[q]) * (z - z0) / (z1 - z0)); } xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.max(0, Math.ceil(xs[i] * 2 - .5)), f = Math.min(N - 1, Math.floor(xs[i + 1] * 2 - .5)); x <= f; x++) id[j * N + x] = k + 1; } });
  R.edif.forEach((e, k) => {
    const p = e.p, n = e.f.length; e.x = new Uint8Array(n); const sin = !e.f.includes(1); for (let i = 0; i < n; i++) {
      if (e.f[i] === 1) { e.x[i] = 2; continue; } const j = (i + 1) % n, ax = p[i * 2], az = p[i * 2 + 1], dx = p[j * 2] - ax, dz = p[j * 2 + 1] - az, L = Math.hypot(dx, dz); if (L < .6) continue; const nx = -dz / L, nz = dx / L; let ca = 0, pa = 0, di = 99, fu = 0;
      for (const u of [.2, .5, .8]) { const x0 = ax + dx * u, z0 = az + dz * u; let t = .7; for (; t < 13; t += .5) { const X = Math.floor((x0 + nx * t) * 2), Y = Math.floor((z0 + nz * t) * 2); if (X < 0 || Y < 0 || X >= N || Y >= N) { fu++; break; } const q = id[Y * N + X]; if (q && q !== k + 1) { if (t < 1.8) pa++; break; } const s = sup[Y * N + X]; if (!q && (s < 4 || s === 6 || s === 7)) { ca++; di = Math.min(di, t); break; } } }
      e.x[i] = pa > 1 ? 0 : ca > 1 ? 2 : 1; if (ca > 1 && e.s < 20 && L > 2.2) { const cerca = di < (sin ? 4.5 : 2.6); e.f[i] = cerca ? 1 : 3; }
    }
  }); return id;
}
