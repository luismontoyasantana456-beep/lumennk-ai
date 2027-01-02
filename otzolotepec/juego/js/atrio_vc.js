// Atrio de San Bartolomé, Villa Cuauhtémoc: explanada, andador de los ángeles, jardines, barda de herrería y patios.
// Marco de la parroquia: a = hacia el sur, b = arriba, c = hacia el poniente (calle Independencia).
import { FR, AT, IZ, DE, AR, AB, LADOS, SINAB, TODAS, arco, aclara, azar, HOJA } from './malla.js';
import { cornisa, cornisaCuadro, faja, dovelas, farol, banca, topiario, flores, rosal, barandal, imagen } from './piezas.js';
import { EPOCAS_VC, marcoVC, aMundoVC, SUELO_VC } from './iglesia_vc.js';
import { AUTOS } from './autos.js';

const Y = SUELO_VC, mu = { pintado: 1 };
// borde norte de la manzana (calle Abasolo) medido en el marco de la parroquia
const NORTE = [[50.1, -21.7], [39.2, -22.9], [29.8, -24.1], [-5.2, -25.9], [-15.5, -26.45], [-38.7, -25.55], [-67.8, -26.07]];
export const nb = c => { for (let i = 0; i < NORTE.length - 1; i++) { const p = NORTE[i], q = NORTE[i + 1]; if (c <= p[0] && c >= q[0]) return p[1] + (q[1] - p[1]) * (p[0] - c) / (p[0] - q[0]) + .35; } return c > 0 ? -21.3 : -25.7; };
const CO = 48.75;                                // línea de la barda poniente
// jardines: -1 = piso (sin hierba), 2 = césped recortado
export function cespedVC(x, n) {
  if (x < -214 || x > -97 || n < -736 || n > -670) return 0; const dx = x + 160.19, dn = n + 708.89, a = dx * .18858 - dn * .98206, c = -dx * .98206 - dn * .18858; if (a < -27 || a > 24 || c > 49.6) return 0;
  if (c > 17.6 && c < 48.3) { if (a > nb(c) + .5 && a < -4) return Math.hypot(a + 12, c - 31) < 1.9 || Math.abs(a + 12) < .85 ? -1 : 2; if (a > 4 && a < 16.2) return 2; return -1; }
  if (c > -12 && c < -2.6 && a < -13.6 && a > nb(c) + .6) return 2; if (c < -7 && c > -44 && a > 12.6 && a < 23) return 2; return -1;
}
const mh = (m, h) => Object.assign(h, { ox: m.ox, oy: m.oy, oz: m.oz, ux: m.ux, uz: m.uz, wx: m.wx, wz: m.wz });

function suelos(m, mun) {
  const pl = (q, y, t) => { if (mun) mun.plataforma(q.map(p => aMundoVC(p[0], p[1])), Y + y, t); }, po = (q, y, capa, col, t) => { m.pinta(capa, col); m.tapa(q.flat(), y); if (t) pl(q, y, t); };
  const GR = [176, 172, 163], GR2 = [162, 158, 150]; pl([[24, -66], [24, 49.2], [-26.4, 49.2], [-26.4, -66]], .05, 'pasto');
  // explanada de losas de concreto, en tableros
  const C0 = -2, C1 = 17, tab = 4.75; for (let i = 0; i < 4; i++) { const c0 = C0 + i * tab, c1 = c0 + tab, n0 = nb(c0), n1 = nb(c1), K = 7; for (let j = 0; j < K; j++) { const a0 = n0 + (20 - n0) * j / K, a1 = n0 + (20 - n0) * (j + 1) / K, b0 = n1 + (20 - n1) * j / K, b1 = n1 + (20 - n1) * (j + 1) / K; m.pinta('concreto', aclara(GR, .93 + ((i * 7 + j * 5) % 6) * .022)); m.cuad([b0, .07, c1], [b1, .07, c1], [a1, .07, c0], [a0, .07, c0]); } } pl([[20, C0], [20, C1], [nb(C1), C1], [nb(C0), C0]], .07, 'concreto'); m.pinta('liso', [104, 100, 94]); for (let i = 1; i < 4; i++) { const c = C0 + i * tab; m.cuad([nb(c), .074, c + .02], [20, .074, c + .02], [20, .074, c - .02], [nb(c), .074, c - .02]); }
  po([[-8, -14], [-8, -2], [nb(-2), -2], [nb(-14), -14]], .068, 'concreto', GR2, 'concreto');
  // gradas y plataforma frente a la portada
  for (const [c, b] of [[9.9, .17], [9.5, .26], [9.1, .35]]) { m.pinta('losa', aclara([186, 181, 171], .94 + b * .3)); m.caja(-6.3, .0, -1, 10.5, b, c, FR | IZ | DE | AR, [.7, 1]); pl([[-6.3, -1], [10.5, -1], [10.5, c], [-6.3, c]], b, 'concreto'); } m.pinta('liso', [176, 62, 50], mu).caja(-6.3, .3, 9.02, 10.5, .353, 9.12, FR | AR);
  // andador de los ángeles
  for (let c = 17; c < 48.5; c += 3.95) { m.pinta('abanico', aclara([164, 160, 152], .95 + (Math.round(c) % 3) * .03)); const e = Math.min(49.4, c + 3.95); m.cuad([-3, .072, e], [3, .072, e], [3, .072, c], [-3, .072, c]); } pl([[-3.1, 17], [3.1, 17], [3.1, 49.8], [-3.1, 49.8]], .072, 'concreto');
  // césped
  m.pinta('pasto', [100, 124, 60]); for (let c = 17.2; c < 48.6; c += 5.2) { const e = Math.min(48.6, c + 5.2); m.cuad([nb(e) + .2, .05, e], [-3.5, .05, e], [-3.5, .05, c], [nb(c) + .2, .05, c]); m.cuad([3.5, .05, e], [16.5, .05, e], [16.5, .05, c], [3.5, .05, c]); } po([[-12.6, -13.4], [-12.6, -2.6], [nb(-2.6) + .3, -2.6], [nb(-13.4) + .3, -13.4]], .1, 'pasto', [100, 124, 60]);
  m.pinta('concreto', GR2); m.cuad([-12.8, .066, 46], [-11.2, .066, 46], [-11.2, .066, 17.2], [-12.8, .066, 17.2]); m.guarda().mueve(-12, 0, 31); m.prismaN([[2, .068], [0, .07]], 0, 0, 20); m.saca(); pl([[-12.8, 17.2], [-11.2, 17.2], [-11.2, 46], [-12.8, 46]], .066, 'concreto');
  // paso de servicio junto al palacio y patio sur
  po([[16.7, 17], [16.7, 48.6], [23.6, 48.6], [23.6, 12.4], [20, 12.4], [20, 17]], .064, 'concreto', GR2, 'concreto'); m.pinta('concreto', GR2); m.cuad([20, .063, 12.4], [24, .063, 12.4], [24, .063, -6], [20, .063, -6]); m.cuad([6.5, .062, -2], [20, .062, -2], [20, .062, -6.4], [6.5, .062, -6.4]); m.cuad([6.9, .062, -6.4], [12, .062, -6.4], [12, .062, -46], [6.9, .062, -46]); m.pinta('pasto', [112, 122, 66]); m.cuad([12, .05, -6.4], [23.6, .05, -6.4], [23.6, .05, -45], [12, .05, -45]);
  // patio norte, entre la nave y los cuartos de Abasolo
  m.pinta('tierra', [150, 132, 108]); m.cuad([-17.5, .05, -14], [-6.5, .05, -14], [-6.5, .05, -66], [-17.5, .05, -66]); m.pinta('concreto', GR2); m.cuad([-16.5, .064, -30], [-8.4, .064, -30], [-8.4, .064, -46], [-16.5, .064, -46]);
}

// pilar blanco con moldura roja y remate piramidal, como los de la calle Abasolo
function pilar(m, T, a, c, h = 2.72, w = .24) {
  m.pinta('liso', '#f3f2ec', mu).prismaN([[w * 1.38, -.1], [w * 1.38, h]], a, c, 4, Math.PI / 4); m.pinta('liso', T.cap, mu); cornisaCuadro(m, a - w, c - w, a + w, c + w, h - .04, [[-.01, 0], [.05, .03], [.05, .2], [.13, .25], [.13, .33], [.04, .36]]); m.pinta('liso', T.pin, mu); cornisaCuadro(m, a - w, c - w, a + w, c + w, h + .31, [[.03, 0], [.03, .07], [.09, .1], [.09, .14], [-w + .05, .16]]);
  m.pinta('liso', '#f3f2ec', mu); m.prismaN([[w * 1.22, h + .45], [w * .5, h + 1.02]], a, c, 4, Math.PI / 4); m.pinta('liso', T.cap, mu); m.prismaN([[w * .5, h + 1.0], [w * .8, h + 1.03], [w * .8, h + 1.1], [0, h + 1.17]], a, c, 4, Math.PI / 4);
}
// tramo de barda: a corre a lo largo, c mira a la calle
function barda(m, hj, T, L, o = {}) {
  const n = Math.max(1, Math.round(L / 4.2)), w = L / n, r = .24, fe = [58, 36, 34]; for (let i = o.sin0 ? 1 : 0; i <= (o.sin1 ? n - 1 : n); i++) pilar(m, T, i * w, 0);
  for (let i = 0; i < n; i++) {
    const a0 = i * w + r, a1 = (i + 1) * w - r, q = a1 - a0, f = t => .42 + .95 * (1 - Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2))), P = []; for (let k = 0; k <= 18; k++) { const t = .5 - .5 * Math.cos(k / 18 * Math.PI); P.push([a0 + q * t, f(t)]); }
    m.pinta('liso', T.valla, mu).figura([[a0, .2], [a1, .2], ...P.slice().reverse()], [], -.14, .14, { atras: true, sinBase: .25 }); m.pinta('liso', T.zoc, mu).caja(a0, -.2, -.17, a1, .24, .17, FR | AT | AR);
    m.pinta('lamina', fe); const nb_ = Math.round(q / .27); for (let k = 0; k <= nb_; k++) { const t = k / nb_, a = a0 + q * t, lg = k % 2 ? 2.74 : 2.98; m.barra([a, f(t) - .02, 0], [a, lg - .14, 0], .0125, 4); m.barra([a, lg - .14, 0], [a, lg - .11, 0], .01, 4, .03); m.barra([a, lg - .11, 0], [a, lg, 0], .03, 4, .002); } m.caja(a0, 2.27, -.012, a1, 2.32, .012, TODAS); m.tubo(P.map(p => [p[0], p[1] + .035, 0]), .014, 4);
    mh(m, hj); hj.tono(fe); const nc = Math.max(1, Math.round(q / 1.05)); for (let k = 0; k < nc; k++) { const x = a0 + q * k / nc, y = a0 + q * (k + 1) / nc, u = [0, .8, 1, .97], v = [0, .97, 1, .8]; hj.carta(HOJA.espiral, [x, 2.3, 0], [y, 2.3, 0], [y, 2.52, 0], [x, 2.52, 0], [0, .2, 1], v); hj.carta(HOJA.espiral, [x, 1.72, 0], [y, 1.72, 0], [y, 2.29, 0], [x, 2.29, 0], [0, .2, 1], [0, .5, 1, .97]); }
    const ns = 9; for (let k = 0; k < ns; k++) { const t0 = .07 + .86 * k / ns, t1 = .07 + .86 * (k + 1) / ns, x = a0 + q * t0, y = a0 + q * t1, s = Math.round(q * .86 / 1.05) / ns, u0 = k * s, u1 = u0 + s, fl = Math.floor(u0 + 1e-6); hj.carta(HOJA.espiral, [x, f(t0) + .04, 0], [y, f(t1) + .04, 0], [y, f(t1) + .3, 0], [x, f(t0) + .3, 0], [0, .2, 1], [u0 - fl, .05, Math.min(1, u1 - fl), .25]); }
  }
}
// pilar del andador con su ángel blanco
function angel(m, T, a, c, giro, h = 2.0) {
  const w = .21, B = [246, 245, 240]; m.pinta('liso', '#f6f5ef', mu).caja(a - w, 0, c - w, a + w, h, c + w, LADOS); m.pinta('liso', T.pin, mu); cornisaCuadro(m, a - w, c - w, a + w, c + w, h - .05, [[0, 0], [.03, .03], [.1, .1], [.13, .12], [.13, .22], [-w, .24]]);
  m.pinta('liso', B, mu).torno([[.2, h + .18], [.21, h + .26], [.16, h + .3]], a, c, 10); imagen(m, a, h + .29, c, 1.06, B, aclara(B, .96), { giro, piel: B, pelo: aclara(B, .93), alas: [250, 249, 245] });
}
function andador(m, hj, T, mun) {
  const n = 6, c0 = 18.2, c1 = 48.0, w = (c1 - c0) / n, ch = (a, c, b, d, h) => { if (!mun) return; const p = aMundoVC(a, c), q = aMundoVC(b, d); mun.choque(p[0], p[1], q[0], q[1], Y - 1, Y + h); };
  for (const s of [-1, 1]) { const a = s * 3.42; m.pinta('tabique', [150, 66, 54]).caja(a - .3, 0, c0 - .35, a + .3, .3, c1 + .3, LADOS); m.pinta('liso', [176, 74, 60], mu).caja(a - .33, .28, c0 - .38, a + .33, .36, c1 + .33, TODAS - AB); ch(a - s * .3, c0 - .3, a - s * .3, c1 + .3, 1.3); ch(a + s * .3, c0 - .3, a + s * .3, c1 + .3, 1.3); ch(a - .3, c0 - .3, a + .3, c0 - .3, 1.3);
    for (let i = 0; i <= n; i++) angel(m, T, a, c0 + i * w, s > 0 ? -Math.PI / 2 : Math.PI / 2, 2.05); m.guarda().mueve(a, 0, c0, -Math.PI / 2); for (let i = 0; i < n; i++) verja(m, i * w + .24, (i + 1) * w - .24, .36); m.saca(); }
}
function verja(m, a0, a1, b) { m.pinta('liso', [244, 243, 238], mu); const k = Math.round((a1 - a0) / .2); for (let i = 0; i <= k; i++) { const a = a0 + (a1 - a0) * i / k; m.barra([a, b, 0], [a, b + .74, 0], .014, 4); m.barra([a, b + .74, 0], [a, b + .84, 0], .03, 4, .003); } for (const y of [.14, .6]) m.caja(a0 - .05, b + y, -.014, a1 + .05, b + y + .035, .014, TODAS); for (let i = 0; i < k; i++) { const a = a0 + (a1 - a0) * (i + .5) / k, e = (a1 - a0) / k / 2; for (let j = 0; j < 4; j++) { const t = Math.PI * j / 4, u = Math.PI * (j + 1) / 4; m.barra([a + Math.cos(t) * e, b + .46 + Math.sin(t) * .11, 0], [a + Math.cos(u) * e, b + .46 + Math.sin(u) * .11, 0], .008, 3); } } }

// portón del andador: dos pilares mayores y hojas de herrería abiertas
function porton(m, hj, T, mun) {
  const fe = [58, 36, 34]; for (const s of [-1, 1]) { pilar(m, T, s * 3.5, CO, 3.25, .33); m.guarda().mueve(s * 3.16, 0, CO - .05, s > 0 ? Math.PI / 2 + .12 : -Math.PI / 2 - .12); const a0 = s > 0 ? 0 : -2.9, a1 = s > 0 ? 2.9 : 0; m.pinta('lamina', fe); for (let i = 0; i <= 16; i++) { const a = a0 + (a1 - a0) * i / 16, t = s > 0 ? i / 16 : 1 - i / 16, h = 2.3 + .55 * (1 - t) ** 1.6; m.barra([a, .1, 0], [a, h, 0], .0135, 4); m.barra([a, h, 0], [a, h + .13, 0], .028, 4, .002); } for (const y of [.14, 1.1, 2.12]) m.caja(a0, y, -.016, a1, y + .045, .016, TODAS); m.caja(a0, .1, -.02, a0 + .05, 2.5, .02, LADOS); m.caja(a1 - .05, .1, -.02, a1, 2.5, .02, LADOS); mh(m, hj); hj.tono(fe); for (let k = 0; k < 3; k++) { const x = a0 + (a1 - a0) * k / 3, y = a0 + (a1 - a0) * (k + 1) / 3; hj.carta(HOJA.espiral, [x, 1.15, 0], [y, 1.15, 0], [y, 2.12, 0], [x, 2.12, 0], [0, .2, 1]); hj.carta(HOJA.espiral, [x, .18, 0], [y, .18, 0], [y, 1.1, 0], [x, 1.1, 0], [0, .2, 1]); } m.saca(); if (mun) { const p = aMundoVC(s * 3.16, CO), q = aMundoVC(s * 3.45, CO - 2.9); mun.choque(p[0], p[1], q[0], q[1], Y - 1, Y + 2.5); } }
}
// arquito de cantera junto al contrafuerte sur
function arquito(m, hj, T, mun) {
  const c = -.7, a = 12.0; m.guarda().mueve(a, 0, c); m.pinta('liso', T.muro, mu); m.figura([[-1.5, 0], [-.82, 0], ...arco(0, 2.15, .82, Math.PI, 0, 14), [.82, 0], [1.5, 0], [1.5, 2.75], [0, 3.35], [-1.5, 2.75]], [], -.28, .28, { atras: true, sinBase: .01 }); m.pinta('liso', T.rib, mu); dovelas(m, 0, 2.15, .82, 1.02, .28, .05, { n: 14 }); for (const q of [[[-1.6, 2.72], [0, 3.36], [0, 3.54], [-1.6, 2.9]], [[0, 3.36], [1.6, 2.72], [1.6, 2.9], [0, 3.54]]]) m.figura(q, [], -.38, .38, { atras: true }); for (const s of [-1, 1]) { m.pinta('liso', '#f4f2ea', mu).caja(s * 1.42 - .24, 0, -.34, s * 1.42 + .24, 2.82, .34, LADOS); m.pinta('liso', T.cap, mu); cornisaCuadro(m, s * 1.42 - .24, -.34, s * 1.42 + .24, .34, 2.78, [[0, 0], [.08, .05], [.08, .15], [0, .17]]); m.prismaN([[.36, 2.95], [.05, 3.6], [.09, 3.65], [0, 3.75]], s * 1.42, 0, 4, Math.PI / 4); }
  m.pinta('lamina', [52, 40, 40]); for (let i = 0; i <= 10; i++) { const x = -.8 + i * .16, h = 2.12 + Math.sqrt(Math.max(0, .64 - x * x)); m.barra([x, .05, 0], [x, h, 0], .012, 4); } for (const y of [.2, 1.1, 2.1]) m.caja(-.82, y, -.015, .82, y + .04, .015, TODAS); mh(m, hj); hj.tono([52, 40, 40]).carta(HOJA.espiral, [-.8, 1.14, 0], [.8, 1.14, 0], [.8, 2.1, 0], [-.8, 2.1, 0], [0, .2, 1], [0, 0, .75, 1]); m.saca(); m.guarda().mueve(13.7, 0, c); barandal(m, 0, 6.2, 0, 0, { h: .95, paso: .24 }); m.saca(); for (const x of [13.75, 16.8, 19.9]) { m.pinta('liso', '#f4f2ea', mu).caja(x - .17, 0, c - .17, x + .17, 1.1, c + .17, LADOS); m.pinta('liso', T.cap, mu); cornisaCuadro(m, x - .17, c - .17, x + .17, c + .17, 1.07, [[0, 0], [.06, .04], [.06, .12], [-.17, .15]]); m.pinta('canteria', [188, 180, 166]).torno([[.1, 1.2], [.2, 1.34], [.24, 1.5], [.2, 1.52], [0, 1.48]], x, c, 10); mh(m, hj); flores(m, hj, x, 1.45, c, .5, 3); }
  if (mun) { const ch = (p, q, h) => { const A = aMundoVC(...p), B = aMundoVC(...q); mun.choque(A[0], A[1], B[0], B[1], Y - 1, Y + h); }; ch([10.3, c], [20, c], 1.3); }
}
// yuca alta del jardín sur
function yuca(m, a, c, h) { const r = azar(31); m.pinta('corteza', [128, 108, 82]).tubo([[a, 0, c], [a + .05, h * .5, c + .03], [a - .05, h, c]], t => .3 - t * .08, 9); for (let i = 0; i < 150; i++) { const t = i / 150, w = i * 2.39996, e = 1.35 - t * 2.1 + (r() - .5) * .25, L = 1.0 + r() * .5, y = h - .9 + t * 1.15, d = [Math.cos(w) * Math.cos(e), Math.sin(e), Math.sin(w) * Math.cos(e)], s = [-Math.sin(w) * .045, 0, Math.cos(w) * .045], p = [a, y, c], q = [a + d[0] * L * .45, y + d[1] * L * .45, c + d[2] * L * .45], f = [a + d[0] * L, y + d[1] * L - .05, c + d[2] * L]; m.pinta('liso', t > .8 ? [150, 128, 84] : aclara([92, 122, 78], .8 + r() * .35), mu); for (const k of [1, -1]) { m.cuad([p[0] - s[0] * k, p[1], p[2] - s[2] * k], [q[0] - s[0] * k * 1.3, q[1], q[2] - s[2] * k * 1.3], [q[0] + s[0] * k * 1.3, q[1], q[2] + s[2] * k * 1.3], [p[0] + s[0] * k, p[1], p[2] + s[2] * k]); m.cuad([q[0] - s[0] * k * 1.3, q[1], q[2] - s[2] * k * 1.3], f, f, [q[0] + s[0] * k * 1.3, q[1], q[2] + s[2] * k * 1.3]); } } }
function fuente(m, a, c, mun) { m.guarda().mueve(a, 0, c); m.pinta('canteria', [206, 202, 194]); m.prismaN([[1.45, 0], [1.5, .08], [1.42, .14], [1.42, .5], [1.52, .54], [1.52, .62], [1.3, .63], [1.28, .2], [0, .2]], 0, 0, 8, Math.PI / 8); m.pinta('liso', [96, 138, 148], { brillo: 1 }); m.prismaN([[1.28, .46], [0, .46]], 0, 0, 8, Math.PI / 8); m.pinta('canteria', [214, 210, 202]); m.torno([[.26, .2], [.3, .34], [.16, .5], [.13, .85], [.2, .98], [.62, 1.14], [.7, 1.22], [.66, 1.24], [.14, 1.16], [.1, 1.5], [.16, 1.58], [.34, 1.68], [.36, 1.74], [.1, 1.72], [.07, 1.95], [.12, 2.05], [0, 2.2]], 0, 0, 16); m.saca(); if (mun) { const p = aMundoVC(a, c); mun.redondo(p[0], p[1], 1.5, Y - 1, Y + .7); } }

export function atrioVC(m, hj, ep, mun) {
  const T = EPOCAS_VC[ep] || EPOCAS_VC[2025]; marcoVC(m, Y); marcoVC(hj, Y); suelos(m, mun); const ch = (a, c, b, d, h = 3) => { if (!mun) return; const p = aMundoVC(a, c), q = aMundoVC(b, d); mun.choque(p[0], p[1], q[0], q[1], Y - 1, Y + h); };
  // bardas: Independencia al poniente y Abasolo al norte
  const tr = (a0, c0, a1, c1, o) => { const L = Math.hypot(a1 - a0, c1 - c0); m.guarda().mueve(a0, 0, c0, Math.atan2(-(c1 - c0), a1 - a0)); barda(m, hj, T, L, o); m.saca(); ch(a0, c0, a1, c1); }; const e = (c, k = .1) => nb(c) + k;
  tr(e(CO), CO, -3.5, CO, { sin1: 1 }); tr(3.5, CO, 16.9, CO, { sin0: 1 }); tr(e(39.2), 39.2, e(CO), CO, { sin1: 1 }); tr(e(29.8), 29.8, e(39.2), 39.2, { sin1: 1 }); tr(e(-5.2), -5.2, e(29.8), 29.8, { sin1: 1 }); tr(e(-13.6), -13.6, e(-5.2), -5.2, { sin1: 1 }); porton(m, hj, T, mun); andador(m, hj, T, mun); arquito(m, hj, T, mun);
  // jardinera con ángeles al pie de la torre
  for (const [a0, c0, a1, c1, g] of [[-12.5, -2.5, nb(-2.5) + .5, -2.5, Math.PI], [-12.5, -13.5, -12.5, -2.5, -Math.PI / 2]]) { const L = Math.hypot(a1 - a0, c1 - c0), n = Math.round(L / 3.4); m.pinta('tabique', [150, 66, 54]).caja(Math.min(a0, a1) - .16, 0, Math.min(c0, c1) - .16, Math.max(a0, a1) + .16, .32, Math.max(c0, c1) + .16, SINAB); m.guarda().mueve(a0, 0, c0, g); for (let i = 0; i < n; i++) verja(m, L * i / n + .24, L * (i + 1) / n - .24, .32); m.saca(); for (let i = 0; i <= n; i++) angel(m, T, a0 + (a1 - a0) * i / n, c0 + (c1 - c0) * i / n, c0 === c1 ? 0 : Math.PI / 2, 1.75); ch(a0, c0, a1, c1, 1.4); }
  // setos, macizos y rosales
  const r = azar(91), bola = (a, c, s = .5, h = .95) => topiario(m, hj, a, .05, c, s, h, 'bola', r); for (let c = 19; c < 47.5; c += 1.5) { bola(4.6, c, .45, .75); if (Math.abs(c - 31) > 1.6) bola(-4.6, c, .45, .75); } for (let c = 18.4; c < 48; c += 2.1) bola(15.6, c, .62, 1.15); for (let c = 20; c < 47; c += 3.1) bola(nb(c) + 1.5, c, .6, 1.2); for (let a = 5.4; a < 15; a += 1.9) { bola(a, 47.3, .55, 1); bola(-a - .6, 47.3, .55, 1); } for (let i = 0; i < 26; i++) { const c = 19.5 + r() * 27, a = i % 2 ? 6 + r() * 8 : -6 - r() * 4.4; (i % 3 ? flores : rosal)(m, hj, a, .04, c, .55 + r() * .4, 3, [[255, 255, 255], [255, 235, 200], [255, 220, 235]][i % 3]); } for (let i = 0; i < 12; i++) flores(m, hj, -13.6 - r() * 10, .1, -3.2 - r() * 9.5, .6 + r() * .4, 3);
  yuca(m, 9.2, 37.5, 5.6); { const p = aMundoVC(9.2, 37.5); if (mun) mun.redondo(p[0], p[1], .32, Y - 1, Y + 6); } fuente(m, -12, 31, mun);
  for (const [a, c] of [[-4.9, 24], [-4.9, 42], [4.9, 24], [4.9, 42], [18.6, 15.2], [-10.2, 15.5], [-15, 38], [-15, 24], [15.9, 45]]) { farol(m, a, c, { h: 4.1, globos: 1 }); if (mun) { const p = aMundoVC(a, c); mun.redondo(p[0], p[1], .14, Y - 1, Y + 4); } }
  for (const [a, c, g] of [[-10.6, 27, -Math.PI / 2], [-10.6, 35, -Math.PI / 2], [-13.4, 27, Math.PI / 2], [-13.4, 35, Math.PI / 2], [-14, 15.6, Math.PI], [-19, 15.6, Math.PI], [16.5, 15.6, Math.PI]]) { banca(m, hj, a, c, g, [44, 46, 48]); marcoVC(hj, Y); ch(a - Math.abs(Math.cos(g)) * .75, c - Math.abs(Math.sin(g)) * .75, a + Math.abs(Math.cos(g)) * .75, c + Math.abs(Math.sin(g)) * .75, .95); }
  // cochera de lámina en el patio norte
  m.pinta('lamina', [226, 228, 228]); m.cuad([-16.4, 2.75, -38], [-10.6, 3.0, -38], [-10.6, 3.0, -45.4], [-16.4, 2.75, -45.4]); m.cuad([-16.4, 2.7, -45.4], [-10.6, 2.95, -45.4], [-10.6, 2.95, -38], [-16.4, 2.7, -38], [.5, .5, .6, .6]); for (const a of [-16.2, -10.8]) for (const c of [-38.2, -45.2]) m.barra([a, 0, c], [a, 2.8, c], .05, 6); m.guarda().mueve(-13.5, .07, -41.6, -Math.PI / 2); AUTOS.camioneta(m, [206, 208, 210]); m.saca(); ch(-14.5, -44.2, -14.5, -39, 1.6); ch(-12.5, -44.2, -12.5, -39, 1.6); ch(-14.5, -39, -12.5, -39, 1.6); ch(-14.5, -44.2, -12.5, -44.2, 1.6);
}
