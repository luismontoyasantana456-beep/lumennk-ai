// Casas, bardas, postes y demás piezas de calle. Cada casa usa su huella real y un estilo repetible según su número.
import { FR, AT, IZ, DE, AR, AB, LADOS, SINAB, TODAS, azar, hex, mezcla, aclara, arco, HOJA, CAPA } from './malla.js';
import { suelo } from './terreno.js';
import { letrero, GENERICOS } from './letreros.js';

export const PISO = 2.75;
const pesa = l => { const s = []; for (const [c, k] of l) for (let i = 0; i < k; i++) s.push(hex(c)); return s; };
const PINT = pesa([['#f3efe4', 10], ['#efe3c6', 8], ['#f4d6a4', 6], ['#f0b489', 5], ['#e59762', 4], ['#d06a39', 3], ['#efcb58', 4], ['#e3ab34', 3], ['#cadcc2', 4], ['#8dc196', 3], ['#579f86', 2], ['#bdd7e4', 5], ['#7aaccf', 3], ['#3c79b0', 2], ['#e6a5b3', 4], ['#d4628a', 2], ['#b93a2e', 3], ['#a24737', 2], ['#b6a4cb', 2], ['#8a7aaa', 1], ['#d7ccb6', 6], ['#b6a388', 4], ['#c6c4be', 5]]);
const ZOC = pesa([['#8a3b2b', 4], ['#6b6a68', 4], ['#a8763e', 3], ['#3d5f86', 2], ['#4b7a57', 2], ['#7b5a43', 3], ['#b04a33', 2], ['#d9d2c2', 2]]);
const PUER = pesa([['#f2f2ee', 5], ['#2f3033', 5], ['#6d4a33', 5], ['#8b2f27', 3], ['#2d5f9a', 3], ['#2f7a4f', 3], ['#8c8f92', 4], ['#c8a04c', 2], ['#4d4f52', 3]]);
const CORT = pesa([['#c9ccce', 6], ['#8e9295', 3], ['#f0eee8', 4], ['#2e68a8', 2], ['#b3352b', 2], ['#2f8250', 2], ['#d9a63a', 1], ['#6c4a3a', 1]]);
const CAN = pesa([['#f4f4f2', 7], ['#c99f5c', 4], ['#4a4a4c', 4], ['#7a5640', 3]]);
const TOLDO = pesa([['#c2362c', 4], ['#2d62a3', 4], ['#2f8a53', 3], ['#e2b13a', 3], ['#f1efe9', 2], ['#8b3f86', 1]]);
const pick = (l, r) => l[Math.min(l.length - 1, Math.floor(r() * l.length))];

// deja lista una casa del archivo
export function prepara(f) {
  const [q, fr, n, t, te, s, x] = f, P = []; let a = 0, cx = 0, cn = 0, k = q.length / 2; for (let i = 0; i < q.length; i += 2) { P.push([q[i] / 10, q[i + 1] / 10]); cx += q[i] / 10 / k; cn += q[i + 1] / 10 / k; } for (let i = 0; i < k; i++) { const A = P[i], B = P[(i + 1) % k]; a += (A[0] * B[1] - B[0] * A[1]) / 2; }
  let y = 0; for (const p of P) y += suelo(p[0], p[1]) / k; return { P, fr, n, t, te, s, x: x || {}, a: Math.abs(a), cx, cn, y };
}
export function estilo(c) {
  if (c.E) return c.E; const r = azar(c.s), x = c.x, E = { n: x.n || c.n, t: x.t !== undefined ? x.t : c.t }, u = r(), u2 = r(), crudo = E.t === 4 || (E.t === 0 && u < .27) || (E.t === 1 && u < .1); const te = r();
  if (x.w === 2 || (x.w === undefined && crudo && u2 < .72 && !x.c)) { E.acab = 'block'; E.col = x.c ? hex(x.c) : aclara([158, 157, 153], .92 + r() * .16); E.pint = false; } else if (x.w === 3 || (x.w === undefined && crudo && !x.c)) { E.acab = 'tabique'; E.col = x.c ? hex(x.c) : aclara([166, 92, 66], .92 + r() * .18); E.pint = false; } else { E.acab = x.w === 1 || (x.w === undefined && r() < .14) ? 'rugoso' : r() < .12 ? 'block' : 'liso'; E.col = x.c ? hex(x.c) : aclara(pick(PINT, r), .94 + r() * .1); E.pint = true; }
  E.crudo = !E.pint; const ig = r() < .34 || !!x.c; E.lado = ig || E.crudo ? E.acab : r() < .74 ? 'block' : 'tabique'; E.colL = ig || E.crudo ? E.col : E.lado === 'block' ? [156, 155, 151] : [162, 92, 68]; E.pinL = ig && E.pint; E.zoc = x.z ? hex(x.z) : E.pint && r() < .62 ? pick(ZOC, r) : null; E.zh = .5 + r() * .55; E.can = pick(CAN, r); E.puer = x.m ? hex(x.m) : pick(PUER, r); E.cort = x.m ? hex(x.m) : pick(CORT, r);
  E.pret = E.t === 3 || E.t === 6 || E.t === 5 || x.r ? 0 : r() < .3 ? .12 : .3 + r() * .65; E.alto = E.t === 3 ? 4.6 + r() * 1.4 : E.t === 6 ? 2.15 + r() * .3 : PISO; if (E.t === 3 || E.t === 6) E.n = 1; E.techo = x.r || (E.t === 5 ? 'teja' : E.t === 3 || E.t === 6 ? 'lamina' : 'losa'); E.colT = x.ct ? hex(x.ct) : c.te === 1 ? aclara([168, 74, 54], .9 + r() * .2) : c.te === 2 ? [226, 226, 220] : aclara([164, 160, 152], .88 + r() * .2);
  E.vol = E.n > 1 && E.t !== 2 && !x.x && r() < .42 ? .45 + r() * .45 : 0; E.var = E.t === 4 || r() < .34; E.tin = E.t !== 6 && E.t !== 3 && c.a > 30 ? (r() < .78 ? 1 : 0) + (r() < .16 ? 1 : 0) : 0; E.marco = E.pint && r() < .36 ? mezcla(E.col, r() < .6 ? [255, 255, 255] : [120, 60, 40], .62) : null; E.H = E.n * E.alto + E.pret; E.teA = te; if (x.marco) E.marco = hex(x.marco); return c.E = E;
}

// ---- lectura simple: fuera del radio de detalle ----
export function casaLejos(m, c) {
  const E = estilo(c), P = c.P, k = P.length, y = c.y; 
  for (let i = 0; i < k; i++) { const A = P[i], B = P[(i + 1) % k], L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (L < .3) continue; const f = c.fr[i], fre = f === '1' || f === '2'; m.marco(A[0], y, -A[1], (B[0] - A[0]) / L, -(B[1] - A[1]) / L);
    if (fre && E.t !== 3 && E.t !== 6 && L > 2.4) { m.pinta('lejana', E.col, { pintado: 1 }); m.fl = 1; const w = Math.max(1, Math.round(L / 3)), h = E.n * E.alto; m.panel(0, 0, L, h, 0, [.75, .75, 1, 1], [0, 0, w, 0, w, E.n, 0, E.n]); if (E.pret > .05) { m.pinta(E.acab, E.col, { pintado: E.pint }); m.panel(0, h, L, h + E.pret, 0); } }
    else { m.pinta(fre ? E.acab : E.lado, fre ? E.col : E.colL, { pintado: fre ? E.pint : E.pinL }); m.panel(0, -.5, L, E.n * E.alto + E.pret, 0, [.75, .75, 1, 1]); } }
  techo(m, null, c, E, y, true);
}

export const ANCHO = { V: 1.4, W: 2.1, v: .6, A: 1.1, T: 2.35, P: .95, Z: 3, C: 2.6, B: 1.5, L: 2.3, '-': .6 };
function reparte(L, E, p, r, x, calle) {
  let t; if (x.f && calle) { const q = x.f[Math.min(p, x.f.length - 1)]; t = q ? q.split(' ') : []; if (x.f.length <= p) t = []; }
  else if (E.t === 3) t = p ? [] : L > 4 ? ['Z'] : []; else if (E.t === 6) t = L > 1.8 ? ['P'] : [];
  else if (E.t === 2) { const k = Math.max(1, Math.floor((L - 1) / 2.6)); t = Array(k).fill('W'); if (!p) t[k - 1] = 'P'; }
  else if (E.t === 7) { const k = Math.max(1, Math.floor((L - .6) / 2.3)); t = Array(k).fill(p ? (r() < .5 ? 'B' : 'V') : 'L'); if (!p) t[k >> 1] = 'P'; }
  else if (E.t === 1 && calle && !p) { const k = Math.max(1, Math.floor((L - .3) / 3.2)); t = Array(k).fill(0).map(() => r() < .58 ? 'L' : 'C'); if (L - k * 2.9 > 1.5) t.splice(r() < .5 ? 0 : k, 0, 'P'); }
  else if (p) { const k = Math.max(1, Math.round((L - .4) / 3)), u = r(); t = Array(k).fill(u < .62 ? 'V' : u < .78 ? 'W' : 'A'); if (r() < .34) t[Math.floor(r() * k)] = 'B'; if (E.t === 4 && p === E.n - 1 && r() < .5) t = t.map(() => '-'); }
  else if (L > 6.4) t = pick([['Z', 'P', 'V'], ['V', 'P', 'V'], ['Z', 'V'], ['V', 'P', 'Z'], ['V', 'V', 'P'], ['W', 'P', 'V'], ['A', 'P', 'A']], r).slice(); else if (L > 4.3) t = pick([['P', 'V'], ['V', 'P'], ['Z'], ['P', 'W'], ['V', 'P', 'v']], r).slice(); else if (L > 1.9) t = pick([['P'], ['V'], ['P', 'v'], ['V']], r).slice(); else t = [];
  if (!x.f && L > 10.5 && !p && E.t !== 1 && E.t !== 2 && E.t !== 7) t.push('V', r() < .5 ? 'V' : 'v'); let s = 0; const W = t.map(q => ANCHO[q] || 1); W.forEach(w => s += w); while (t.length && s + .22 * (t.length + 1) > L) { const e = (L - .22 * (t.length + 1)) / s; if (e > .74) { for (let i = 0; i < W.length; i++) W[i] *= e; s *= e; break; } s -= W.pop(); t.pop(); }
  const g = (L - s) / (t.length + 1), o = []; let a = g; t.forEach((q, i) => { o.push({ t: q, a0: a, a1: a + W[i] }); a += W[i] + g; }); return o.filter(q => q.t !== '-');
}
export const ALTO = { V: [.95, 2.15], W: [.92, 2.2], v: [1.7, 2.22], A: [.8, 1.62], T: [.85, 1.7], P: [.15, 2.25], Z: [.12, 2.5], C: [.14, 2.5], L: [.14, 2.5], B: [.03, 2.16] };

// muro con vanos: se parte en franjas verticales
export function muro(m, L, b0, b1, H, c, ao0, ao1) {
  const K = b => ao0 + (ao1 - ao0) * Math.min(1, (b - b0) / (b1 - b0)), q = (a0, u0, a1, u1) => { if (a1 - a0 > .004 && u1 - u0 > .004) m.panel(a0, u0, a1, u1, c, [K(u0), K(u0), K(u1), K(u1)]); }; let a = 0;
  for (const h of H) { q(a, b0, h.a0, b1); q(h.a0, b0, h.a1, h.b0); if (h.arco) { const n = 8, ce = (h.a0 + h.a1) / 2, R = (h.a1 - h.a0) / 2, P = arco(ce, h.b1, R, Math.PI, 0, n, h.arco); for (let i = 0; i < n; i++) m.cuad([P[i][0], P[i][1], c], [P[i + 1][0], P[i + 1][1], c], [P[i + 1][0], b1, c], [P[i][0], b1, c]); } else q(h.a0, h.b1, h.a1, b1); a = h.a1; } q(a, b0, L, b1);
}
export function vano(m, hj, h, E, r, p, c, x) {
  const { t, a0, a1, b0, b1 } = h, w = a1 - a0, d = t === 'L' ? .95 : .15, nn = r() < .5 ? 120 + r() * 135 : 0; m.pinta(E.acab, aclara(E.col, .96), { pintado: E.pint });
  if (h.arco) { const P = arco((a0 + a1) / 2, b1, w / 2, 0, Math.PI, 8, h.arco), top = b1 + h.arco; m.cuad([a0, b0, c], [a0, b0, c - d], [a0, b1, c - d], [a0, b1, c]); m.cuad([a1, b0, c - d], [a1, b0, c], [a1, b1, c], [a1, b1, c - d]); m.cuad([a0, b0, c], [a1, b0, c], [a1, b0, c - d], [a0, b0, c - d]); for (let i = 0; i < 8; i++) m.cuad([P[i][0], P[i][1], c - d], [P[i][0], P[i][1], c], [P[i + 1][0], P[i + 1][1], c], [P[i + 1][0], P[i + 1][1], c - d], [.6, .8, .8, .6]); m.pinta('reja', E.can, { noche: nn }).lamina(a0, b0, a1, top, c - d); if (E.marco) { m.pinta('liso', E.marco, { pintado: 1 }); const Q = arco((a0 + a1) / 2, b1, w / 2 + .11, 0, Math.PI, 8, h.arco + .11); for (let i = 0; i < 8; i++) m.cuad([P[i][0], P[i][1], c + .03], [Q[i][0], Q[i][1], c + .03], [Q[i + 1][0], Q[i + 1][1], c + .03], [P[i + 1][0], P[i + 1][1], c + .03]); m.caja(a0 - .11, b0, c, a0, b1, c + .03, FR | IZ | DE); m.caja(a1, b0, c, a1 + .11, b1, c + .03, FR | IZ | DE); } return; }
  m.nicho(a0, b0, a1, b1, d, c);
  if (t === 'V' || t === 'W' || t === 'v') { const re = p ? r() < .22 : r() < .7; m.pinta(re ? 'reja' : 'ventana', re && E.can[0] > 200 ? [235, 235, 232] : E.can, { noche: nn }); if (t === 'W' && !re) { m.lamina(a0, b0, (a0 + a1) / 2, b1, c - d); m.lamina((a0 + a1) / 2, b0, a1, b1, c - d); } else m.lamina(a0, b0, a1, b1, c - d); m.pinta('losa', E.marco || [186, 182, 172]).caja(a0 - .07, b0 - .06, c, a1 + .07, b0, c + .07, FR | IZ | DE | AR | AB); if (E.marco) { m.pinta('liso', E.marco, { pintado: 1 }); m.caja(a0 - .1, b0, c, a0, b1 + .1, c + .03, FR | IZ | DE | AR); m.caja(a1, b0, c, a1 + .1, b1 + .1, c + .03, FR | IZ | DE | AR); m.caja(a0, b1, c, a1, b1 + .1, c + .03, FR | AR | AB); } if (hj && p && r() < .2) hj.tono([255, 255, 255], .2).carta(HOJA.flores, [a0, b0, c + .16], [a1, b0, c + .16], [a1, b0 + .55, c + .2], [a0, b0 + .55, c + .2]); }
  else if (t === 'P') { const ma = r() < .28; m.pinta(ma ? 'porton' : 'puerta', ma ? [226, 190, 160] : E.puer, { noche: nn * .5 }).lamina(a0, b0, a1, b1, c - d); if (b0 < .3) m.pinta('losa', [170, 166, 158]).caja(a0 - .15, -.1, c, a1 + .15, b0, c + .3, SINAB); }
  else if (t === 'Z') m.pinta('zaguan', E.puer).lamina(a0, b0, a1, b1, c - d);
  else if (t === 'C') { m.pinta('cortina', E.cort, { pintado: 1 }); m.panel(a0, b0, a1, b1, c - d, [.8, .8, .9, .9], [0, 0, 1, 0, 1, .98, 0, .98]); }
  else if (t === 'L') { const f = c - d; m.pinta('estantes', [255, 255, 255], { luz: .5, ao: .5 }); const k = Math.max(1, Math.round(w / 2)); for (let i = 0; i < k; i++) m.lamina(a0 + w * i / k, b0, a0 + w * (i + 1) / k, b1 - .1, f); const q = r(); m.pinta(q < .5 ? 'madera' : 'liso', q < .5 ? [130, 92, 62] : pick(TOLDO, r), { pintado: q < .5 ? 0 : 1 }).caja(a0 + .1, b0, c - .55, a0 + w * .66, b0 + .95, c - .25, SINAB, [.7, 1]); m.pinta('cortina', E.cort, { pintado: 1 }).caja(a0, b1 - .26, c - .3, a1, b1, c - .02, FR | AB); }
  else if (t === 'B') { m.pinta('ventana', E.can, { noche: nn }).lamina(a0, b0, a1, b1, c - d); m.pinta('losa', E.marco || [196, 190, 178]).caja(a0 - .4, b0 - .15, c, a1 + .4, b0, c + .8, TODAS - AT); if (x.x === 'cisnes') balaustre(m, a0 - .36, a1 + .36, b0, c + .74, c); else if (hj) { hj.reja(a0 - .38, b0, a1 + .38, b0 + .98, c + .77, E.can[0] > 200 ? '#ededea' : '#2a2a2e'); for (const s of [a0 - .38, a1 + .38]) { hj.tono(E.can[0] > 200 ? '#ededea' : '#2a2a2e').carta(HOJA.herreria, [s, b0, c], [s, b0, c + .77], [s, b0 + .98, c + .77], [s, b0 + .98, c], null, [0, 0, .4, 1]); } } }
}
export function balaustre(m, a0, a1, b, c, cm, col = '#f6f4ec') {              // balaustrada blanca
  m.pinta('liso', col, { pintado: 1 }); const pf = [[.05, .08], [.075, .2], [.04, .36], [.035, .46], [.06, .6], [.045, .68]], n = Math.max(2, Math.round((a1 - a0) / .2)); for (let i = 0; i <= n; i++) m.torno(pf, a0 + (a1 - a0) * i / n, c, 6, {}), 0; const g = m.n; m.caja(a0 - .06, b, c - .07, a1 + .06, b + .08, c + .07); m.caja(a0 - .06, b + .68, c - .08, a1 + .06, b + .8, c + .08); return g;
}

function fachada(m, hj, c, i, L, E, r, calle) {
  const x = calle ? c.x : {}, n = E.n, v = calle && L > 3.4 ? E.vol : 0;
  for (let p = 0; p < n; p++) {
    const b0 = p * E.alto, cc = p ? v : 0, ul = p === n - 1, obra = E.t === 4 && ul && n > 1 && c.s % 5 < 2; let H = obra ? [] : reparte(L, E, p, r, x, calle); const top = obra ? b0 + 1.1 + (c.s % 7) * .14 : b0 + E.alto + (ul ? E.pret : 0); const ve = [];
    for (const h of H) { if (h.t === 'T') { const w = (h.a1 - h.a0 - .24) / 3; for (let k = 0; k < 3; k++) ve.push({ t: 'A', a0: h.a0 + k * (w + .12), a1: h.a0 + k * (w + .12) + w, b0: b0 + .85, b1: b0 + 1.72, arco: w / 2 }); continue; } const [u, w] = ALTO[h.t]; h.b0 = b0 + u; h.b1 = b0 + Math.min(E.alto - .12, w + (E.t === 3 ? 1 : 0)); if (h.t === 'A') h.arco = (h.a1 - h.a0) / 2; if (p && h.t === 'P') h.b0 = b0 + .04; ve.push(h); }
    m.pinta(E.acab, E.col, { pintado: E.pint }); muro(m, L, p ? b0 : -.5, top, ve, cc, p ? .94 : .68, !p && v ? .72 : 1); for (const h of ve) vano(m, hj, h, E, r, p, cc, x);
    if (E.zoc && !p && x.x !== 'muro') { const zh = x.x === 'piedra' ? 1.1 : E.zh; m.pinta(x.x === 'piedra' ? 'mamposteria' : 'liso', E.zoc, { pintado: x.x !== 'piedra' }); let a = 0; for (const h of [...ve, { a0: L, b0: 0 }]) { if (h.b0 > zh && h.a0 < L) continue; if (h.a0 - a > .05) m.caja(a, -.3, 0, h.a0, zh, .022, FR | AR, [.66, .95]); a = h.a1; } }
    if (E.crudo || obra || x.x === 'trabe') castillos(m, L, b0, top, cc, ve, obra || ul);
    if (calle && !ul && !v) m.pinta('losa', E.marco || (E.crudo ? [172, 170, 164] : aclara(E.col, 1.06))).caja(-.02, b0 + E.alto - .15, 0, L + .02, b0 + E.alto, .09, FR | IZ | DE | AR | AB);
    if (ul && E.pret > .25 && E.pint && !obra) m.pinta('losa', E.marco || aclara(E.col, .8)).caja(-.03, top - .09, cc, L + .03, top, cc + .06, FR | IZ | DE | AR | AB);
  }
  if (v) { const b = E.alto, t = n * E.alto + E.pret; m.pinta('losa', [180, 176, 166]).cuad([0, b, 0], [L, b, 0], [L, b, v], [0, b, v], [.5, .5, .75, .75]); m.pinta(E.acab, E.col, { pintado: E.pint }); m.cuad([0, b, 0], [0, b, v], [0, t, v], [0, t, 0]); m.cuad([L, b, v], [L, b, 0], [L, t, 0], [L, t, v]); m.pinta('losa', E.marco || aclara(E.col, 1.05)).caja(-.02, b - .02, v, L + .02, b + .16, v + .05, FR | IZ | DE | AR | AB); }
  if (calle && E.t === 1) comercio(m, hj, c, L, E, r, v);
  if (calle && hj && r() < .13 && E.t !== 1) bugambilia(hj, r() < .5 ? .6 : L - .6, E.H * .72, .25 + v, 1.3 + r() * 1.2, r);
  if (x.x) especial(m, hj, c, L, E, r, x.x);
}
function castillos(m, L, b0, b1, c, ve, ult) { m.pinta('losa', [176, 174, 168]); const k = Math.max(1, Math.round(L / 3.3)); for (let i = 0; i <= k; i++) { let a = L * i / k - .08; a = Math.max(0, Math.min(L - .16, a)); if (ve.some(h => a + .16 > h.a0 && a < h.a1)) continue; m.caja(a, b0 - (b0 ? 0 : .3), c, a + .16, b1, c + .014, FR | IZ | DE, [.75, 1]); } const t = Math.min(b1, b0 + PISO); if (b1 - b0 > 2) m.caja(0, t - .2, c, L, t, c + .018, FR | AR | AB); }
function comercio(m, hj, c, L, E, r, v) {
  const nom = c.x.l || (r() < .6 ? GENERICOS[Math.floor(r() * GENERICOS.length)] : null), b = 2.56, k = .03 + (v ? 0 : .08);
  if (nom) { const l = letrero(nom), w = Math.min(L - .3, c.x.l ? 4.4 : 3.2), h = Math.min(.62, w / 7.4), a = (L - w) / 2; m.pinta('losa', [90, 90, 92]).caja(a - .04, b - .04, .0, a + w + .04, b + h + .04, k, TODAS - AT - FR); m.pinta(l.capa, null, { noche: 46 }).panel(a - .04, b - .04, a + w + .04, b + h + .04, k, undefined, [0, l.v0, 1, l.v0, 1, l.v1, 0, l.v1]); }
  if (r() < .36 && !v && L > 2.6) { const t = pick(TOLDO, r), w = Math.min(L - .2, 3.4), a = (L - w) / 2, d = 1.05, y0 = 2.5, y1 = 2.14, N = Math.round(w / .35); for (let i = 0; i < N; i++) { m.pinta('liso', i % 2 ? [244, 242, 236] : t, { pintado: 1 }); const p = a + w * i / N, q = a + w * (i + 1) / N; m.cuad([p, y1, d], [q, y1, d], [q, y0, .03], [p, y0, .03]); m.cuad([p, y0 - .02, .03], [q, y0 - .02, .03], [q, y1 - .02, d], [p, y1 - .02, d], [.6, .6, .7, .7]); m.cuad([p, y1 - .2, d + .005], [q, y1 - .2, d + .005], [q, y1, d + .005], [p, y1, d + .005]); } }
}
export function bugambilia(h, a, b, c, e, r) { for (let i = 0; i < 20; i++) { const t = r() * 6.28, q = e * (.42 + r() * .36), d = Math.sqrt(r()) * e * .62, g = r() * 6.28, x = a + Math.cos(g) * d * 1.15, y = b + Math.sin(g) * d * .95 - (r() < .3 ? e * .35 : 0), z = c + .06 + r() * .32 * (1 - d / e), u = Math.cos(t) * .5 * q, v = Math.sin(t) * .5 * q, w = (r() - .5) * .5 * q; h.tono(aclara(i % 4 === 3 ? [150, 255, 120] : [255, 255, 255], .74 + r() * .3), .35, .78 + r() * .2); h.carta(HOJA.bugambilia, [x - u + v, y - v - u, z + w], [x + u + v, y + v - u, z - w], [x + u - v, y + v + u, z - w * .4], [x - u - v, y - v + u, z + w * .6], [(x - a) / e * .6, .4 + (y - b) / e * .4, .8]); } }

function especial(m, hj, c, L, E, r, x) {
  if (x === 'muro') { m.pinta('losa', [196, 192, 182]); for (let a = 0; a <= L + .01; a += L / Math.round(L / 3.1)) m.caja(Math.min(a, L - .24), -.3, 0, Math.min(a, L - .24) + .24, E.H + .05, .06, FR | IZ | DE | AR); m.caja(0, E.H - .06, -.1, L, E.H + .1, .1, SINAB); }
  if (x === 'escalones') { m.pinta('losa', [178, 174, 166]); for (let k = 0; k < 3; k++) m.caja(.1, -.2, 0, L - .1, .14 - k * .0 - k * .045, .32 + k * .3, SINAB); }
  if (x === 'obra') { m.pinta('madera', [168, 130, 88]); for (let a = .3; a < L; a += 1.7) { m.barra([a, 0, 1.1], [a + .05, 5.4, 1.05], .045, 5); m.barra([a, 2.9, .1], [a, 2.9, 1.15], .04, 4); } for (const b of [2.95, 4.3]) m.caja(.1, b, .35, L - .1, b + .04, 1.0); }
  if (x === 'trabe') m.pinta('losa', [158, 156, 150]).caja(-.1, 2.6, 0, L + .3, 2.95, .35);
  if (x === 'arcos') { const n = Math.max(3, Math.round(L / 2.6)), w = L / n; for (let p = 0; p < 2; p++) { const b = p * PISO, k = 1.5; m.pinta('liso', [248, 246, 238], { pintado: 1 }); for (let i = 0; i <= n; i++) m.torno([[.16, b + .1], [.16, b + .25], [.11, b + .3], [.1, b + 1.7], [.15, b + 1.8], [.16, b + 1.9]], i * w, k, 10); m.pinta('liso', E.col, { pintado: 1 }); for (let i = 0; i < n; i++) { const P = arco((i + .5) * w, b + 1.9, w / 2 - .14, 0, Math.PI, 10, .55); m.figura([[i * w, b + 1.9], ...P.slice().reverse(), [(i + 1) * w, b + 1.9], [(i + 1) * w, b + 2.75], [i * w, b + 2.75]], [], k - .14, k + .14, { atras: true }); } m.pinta('losa', [244, 240, 230]).caja(0, b + 2.68, 0, L, b + 2.8, k + .22); if (p && hj) hj.reja(0, b + .05, L, b + 1, k, '#1d1d20'); } }
  if (x === 'portal') { const n = Math.max(2, Math.round(L / 2.6)); m.pinta('tabique'); for (let i = 0; i <= n; i++) { const a = Math.min(L - .4, L * i / n); m.caja(a, -.1, 1.75, a + .4, 2.35, 2.15, SINAB, [.7, 1]); } m.pinta('madera', [96, 62, 40]).caja(-.1, 2.35, 1.8, L + .1, 2.55, 2.1); m.pinta('teja').cuad([-.3, 2.5, 2.5], [L + .3, 2.5, 2.5], [L + .3, 3.5, 0], [-.3, 3.5, 0]); m.pinta('madera', [90, 62, 42]).cuad([-.3, 3.42, 0], [L + .3, 3.42, 0], [L + .3, 2.42, 2.5], [-.3, 2.42, 2.5], [.5, .5, .7, .7]); }
}

// ---- techos ----
function caja2(P) { let mx = 0, d = [1, 0]; const k = P.length; for (let i = 0; i < k; i++) { const A = P[i], B = P[(i + 1) % k], l = Math.hypot(B[0] - A[0], B[1] - A[1]); if (l > mx) { mx = l; d = [(B[0] - A[0]) / l, (B[1] - A[1]) / l]; } } let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const p of P) { const u = p[0] * d[0] + p[1] * d[1], v = -p[0] * d[1] + p[1] * d[0]; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); } if (v1 - v0 > u1 - u0) { d = [-d[1], d[0]]; [u0, u1, v0, v1] = [v0, v1, -u1, -u0]; } return { d, u0, u1, v0, v1, l: u1 - u0, w: v1 - v0 }; }
function techo(m, hj, c, E, y, lejos) {
  const P = c.P, h = E.n * E.alto, pts = []; for (const p of P) pts.push(p[0], -p[1]);
  const o = E.techo === 'losa' ? null : caja2(P), rect = o && c.a / (o.l * o.w) > .8;
  if (o && rect) {                               // dos aguas (teja, naves) o una (lámina)
    const teja = E.techo === 'teja', ov = teja ? .4 : .28, dos = teja || E.t === 3, ta = teja ? .46 : E.t === 3 ? .16 : .1, v = dos ? o.w / 2 : o.w, al = v * ta, [dx, dn] = o.d, x0 = o.u0 * dx - o.v0 * dn, n0 = o.u0 * dn + o.v0 * dx; m.marco(x0, y + h, -n0, dx, -dn); // c positivo = hacia afuera del lado v0
    const W = o.w, S = Math.hypot(v, al), g = .07, tc = c.x.ct ? hex(c.x.ct) : teja ? aclara([172, 94, 62], .9 + E.teA * .2) : E.teA < .25 ? [176, 96, 74] : aclara([186, 188, 190], .85 + E.teA * .2), q = (a0, b0, c0, a1, b1, c1, l) => { const t = l / (teja ? 2 : 2.28), w = (a1 - a0) / (teja ? 2 : 2.28); m.cuad([a0, b0, c0], [a1, b0, c0], [a1, b1, c1], [a0, b1, c1], undefined, [0, 0, w, 0, w, t, 0, t]); };
    m.pinta(teja ? 'teja' : 'lamina', tc); q(-ov, -ov * ta + g, ov, o.l + ov, al + g, -v, S + ov); if (dos) { m.guarda().mueve(o.l, 0, -W, Math.PI); q(-ov, -ov * ta + g, ov, o.l + ov, al + g, -v, S + ov); m.saca(); } else if (!lejos) { m.cuad([-ov, al + g - .05, -W - ov], [o.l + ov, al + g - .05, -W - ov], [o.l + ov, -ov * ta + g - .05, ov], [-ov, -ov * ta + g - .05, ov], [.5, .5, .6, .6]); }
    m.pinta(E.lado, E.colL, { pintado: E.pinL }); if (dos) { const T = (a, s) => { const i = m.n; const C = [[a, 0, 0], [a, 0, -W], [a, al, -v]]; for (const p of C) m.vert(p[0], p[1], p[2], s, 0, 0, p[2] * m.mu, p[1] * m.mv); s > 0 ? m.tri(i, i + 1, i + 2) : m.tri(i, i + 2, i + 1); }; T(0, -1); T(o.l, 1); } else { m.cuad([0, 0, -W], [0, 0, 0], [0, 0, 0], [0, al, -W]); m.cuad([o.l, 0, 0], [o.l, 0, -W], [o.l, al, -W], [o.l, 0, 0]); m.cuad([o.l, 0, -W], [0, 0, -W], [0, al, -W], [o.l, al, -W]); }
    if (!lejos) { m.pinta(teja ? 'madera' : 'lamina', teja ? [112, 76, 50] : [150, 150, 150]); for (const s of [0, 1]) { if (s && !dos) break; m.guarda(); if (s) m.mueve(o.l, 0, -W, Math.PI); m.cuad([o.l + ov, -ov * ta + g, ov], [-ov, -ov * ta + g, ov], [-ov, -ov * ta + g, ov], [o.l + ov, -ov * ta + g, ov]); m.cuad([-ov, -ov * ta, ov], [o.l + ov, -ov * ta, ov], [o.l + ov, -ov * ta + g, ov], [-ov, -ov * ta + g, ov], [.7, .7, .7, .7]); m.cuad([-ov, .0, 0], [o.l + ov, .0, 0], [o.l + ov, -ov * ta, ov], [-ov, -ov * ta, ov], [.4, .4, .6, .6]); m.saca(); } if (teja) { m.pinta('teja', aclara(tc, .92)); m.guarda().mueve(0, al + g - .02, -v); m.barra([-ov, 0, 0], [o.l + ov, 0, 0], .11, 6); m.saca(); } }
    return;
  }
  m.marco(0, y + h, 0, 1, 0).pinta(E.techo === 'teja' ? 'losa' : E.techo === 'lamina' ? 'lamina' : 'losa', E.techo === 'teja' ? [172, 82, 58] : E.colT); m.tapa(pts, 0, true);
}
function azotea(m, hj, c, E, r) {
  const y = c.y + E.n * E.alto, P = c.P, k = P.length; if (E.techo !== 'losa') return;
  if (E.pret > .1) { for (let i = 0; i < k; i++) { const A = P[i], B = P[(i + 1) % k], L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (L < .3) continue; m.marco(A[0], y, -A[1], (B[0] - A[0]) / L, -(B[1] - A[1]) / L).pinta('losa', [168, 164, 156]); m.cuad([L, 0, -.13], [0, 0, -.13], [0, E.pret, -.13], [L, E.pret, -.13], [.6, .6, 1, 1]); m.cuad([0, E.pret, 0], [L, E.pret, 0], [L, E.pret, -.13], [0, E.pret, -.13]); } }
  const dentro = (x, n) => { let s = false; for (let i = 0, j = k - 1; i < k; j = i++) { const A = P[i], B = P[j]; if ((A[1] > n) !== (B[1] > n) && x < (B[0] - A[0]) * (n - A[1]) / (B[1] - A[1]) + A[0]) s = !s; } return s; };
  const sitio = e => { for (let i = 0; i < 8; i++) { const q = P[Math.floor(r() * k)], t = .25 + r() * .4, x = q[0] + (c.cx - q[0]) * t, n = q[1] + (c.cn - q[1]) * t; if (dentro(x, n) && dentro(x + e, n) && dentro(x - e, n) && dentro(x, n + e) && dentro(x, n - e)) return [x, n]; } return null; };
  for (let i = 0; i < E.tin + (c.x.x === 'tinacos' ? 2 : 0); i++) { const s = sitio(.8); if (!s) continue; const be = r() < .4, b = r() < .55 ? .9 + r() * .9 : .18; m.marco(s[0], y, -s[1], .99, .14); m.pinta('block'); if (b > .5) { m.caja(-.62, 0, .3, .62, b, .5, LADOS, [.7, 1]); m.caja(-.62, 0, -.5, .62, b, -.3, LADOS, [.7, 1]); m.pinta('losa').caja(-.72, b, -.68, .72, b + .1, .68); } else m.caja(-.6, 0, -.6, .6, b, .6, SINAB); tinaco(m, 0, b + (b > .5 ? .1 : 0), 0, be ? [214, 196, 160] : [42, 43, 46]); }
  if (E.var) for (const q of P) { if (r() < .25) continue; const t = .1, x = q[0] + (c.cx - q[0]) * t * .5, n = q[1] + (c.cn - q[1]) * t * .5, a = .5 + r() * .8; m.marco(x, y + E.pret - .05, -n, 1, 0).pinta('lamina', [112, 66, 46]); for (const [u, v] of [[-.06, -.06], [.06, -.06], [-.06, .06], [.06, .06]]) m.barra([u, 0, v], [u + (r() - .5) * .14, a * (.8 + r() * .3), v + (r() - .5) * .14], .009, 3); }
  if (r() < .3) { const s = sitio(.3); if (s) { m.marco(s[0], y, -s[1], 1, 0).pinta('lamina', [170, 172, 174]); if (r() < .5) { m.barra([0, 0, 0], [0, 2.4, 0], .02, 4); for (let i = 0; i < 6; i++) m.barra([-.45 + i * .05, 2.3, -.5 + i * .2], [.45 - i * .05, 2.3, -.5 + i * .2], .008, 3); m.barra([0, 2.3, -.55], [0, 2.3, .6], .012, 3); } else { m.barra([0, 0, 0], [0, .6, 0], .025, 5); m.guarda().mueve(0, .7, 0, r() * 6); m.pinta('liso', [214, 214, 210]); m.torno([[0, 0], [.18, .03], [.32, .1], [.38, .16]], 0, .1, 12); m.saca(); } } }
  if (r() < .22 && hj && c.a > 50) { const s = sitio(1.5); if (s) { m.marco(s[0], y, -s[1], Math.cos(r() * 6), Math.sin(.5)); const a = r() * 3.1; m.marco(s[0], y, -s[1], Math.cos(a), Math.sin(a)).pinta('lamina', [120, 120, 120]); m.barra([-1.6, 0, 0], [-1.6, 1.7, 0], .025, 4); m.barra([1.6, 0, 0], [1.6, 1.7, 0], .025, 4); for (let i = 0; i < 6; i++) { const u = -1.4 + i * .48; m.pinta('liso', pick(PINT, r), { pintado: 1 }); const h = .55 + r() * .45; m.panel(u, 1.62 - h, u + .4, 1.62, 0); m.cuad([u + .4, 1.62 - h, -.004], [u, 1.62 - h, -.004], [u, 1.62, -.004], [u + .4, 1.62, -.004]); } } }
}
export function tinaco(m, a, b, c, col) { m.pinta('liso', col, { pintado: 1 }); m.guarda().mueve(a, b, c); m.torno([[.54, 0], [.56, .06], [.56, .3], [.58, .33], [.56, .36], [.56, .66], [.58, .69], [.56, .72], [.56, .98], [.48, 1.14], [.24, 1.27], [.24, 1.35], [0, 1.37]], 0, 0, 12); m.saca(); }

export function casaCerca(m, hj, c) {
  const E = estilo(c), P = c.P, k = P.length, r = azar(c.s * 3 + 1); m.du = (c.s % 97) / 97; m.dv = 0;
  for (let i = 0; i < k; i++) {
    const A = P[i], B = P[(i + 1) % k], L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (L < .05) continue; const f = c.fr[i]; m.marco(A[0], c.y, -A[1], (B[0] - A[0]) / L, -(B[1] - A[1]) / L); if (hj) Object.assign(hj, { ox: m.ox, oy: m.oy, oz: m.oz, ux: m.ux, uz: m.uz, wx: m.wx, wz: m.wz });
    if (f === '1' || f === '2') fachada(m, hj, c, i, L, E, r, f === '1' || (c.x.f && !c.fr.includes('1')));
    else { const t = E.H, al = E.n * E.alto, H = []; m.pinta(E.lado, E.colL, { pintado: E.pinL }); if (f === '3' && L > 3 && E.t !== 3 && E.t !== 6) for (let p = 0; p < E.n; p++) if (r() < .45) { const a = .5 + r() * (L - 2), q = r() < .5 ? { t: 'v', a0: a, a1: a + .6, b0: p * PISO + 1.6, b1: p * PISO + 2.15 } : { t: 'V', a0: a, a1: a + 1.3, b0: p * PISO + .95, b1: p * PISO + 2.1 }; H.push([p, q]); }
      if (!H.length) m.panel(0, -.5, L, t, 0, [.66, .66, 1, 1]); else for (let p = 0; p < E.n; p++) { m.pinta(E.lado, E.colL, { pintado: E.pinL }); const v = H.filter(q => q[0] === p).map(q => q[1]), e2 = { ...E, acab: E.lado, col: E.colL, pint: E.pinL, marco: null }; muro(m, L, p ? p * PISO : -.5, (p + 1) * PISO + (p === E.n - 1 ? E.pret : 0), v, 0, p ? .94 : .68, 1); for (const q of v) vano(m, null, q, e2, r, p, 0, {}); }
      if (E.lado !== 'liso' && E.lado !== 'rugoso' && !E.pinL) castillos(m, L, 0, t, 0, H.map(q => q[1]), true); }
  }
  m.du = 0; techo(m, hj, c, E, c.y, false); azotea(m, hj, c, E, r);
}

// ---- bardas y cercas -----------------------------------------------------------------------------------------
export function barda(m, hj, b) {
  const [ax, an, bx, bn, h10, mat, s, pu, pw = 0, pp = 0] = b, r = azar(s + ax * 7 + an * 13), x0 = ax / 10, n0 = an / 10, dx = bx / 10 - x0, dn = bn / 10 - n0, L = Math.hypot(dx, dn), h = h10 / 10, y = (suelo(x0, n0) + suelo(x0 + dx, n0 + dn)) / 2; if (L < .3) return; m.marco(x0, y, -n0, dx / L, -dn / L);
  if (mat === 9) { m.pinta('madera', [134, 112, 88]); const k = Math.max(1, Math.round(L / 2.6)); for (let i = 0; i <= k; i++) { const a = L * i / k; m.barra([a, -.3, 0], [a + (r() - .5) * .12, 1.25 + r() * .2, (r() - .5) * .1], .045, 5, .035, true); } m.pinta('lamina', [120, 118, 114]); for (const q of [.35, .75, 1.12]) m.barra([0, q, 0], [L, q, 0], .007, 3); return; }
  if (mat === 6) { // barda de escuela: block, castillos y malla oscura
    const k = Math.max(1, Math.round(L / 3)); m.pinta('block', [158, 157, 152]).caja(0, -.5, -.08, L, .95, .08, LADOS, [.65, 1]); m.pinta('losa', [180, 177, 170]).caja(0, .93, -.11, L, 1.05, .11, TODAS); for (let i = 0; i <= k; i++) { const a = Math.min(L - .2, L * i / k); m.caja(a, -.4, -.11, a + .2, 2.75, .11, SINAB, [.7, 1]); } m.caja(0, 2.62, -.06, L, 2.74, .06); m.pinta('lamina', [46, 50, 54]); for (let i = 0, n = Math.round(L / .16); i < n; i++) { const a = L * i / n; m.barra([a, 1.05, 0], [a, 2.62, 0], .006, 3); } for (let b0 = 1.16; b0 < 2.6; b0 += .16) m.barra([0, b0, 0], [L, b0, 0], .006, 3); return; }
  const T = ['block', 'liso', 'tabique', 'mamposteria', 'block', 'block'][mat], pint = mat === 1 || mat === 4 || mat === 5, col = mat === 5 ? [168, 205, 228] : pint ? aclara(pick(PINT, r), .95) : mat === 0 ? aclara([156, 155, 150], .92 + r() * .14) : mat === 2 ? [164, 92, 66] : [146, 134, 118], w = .08, tr = pu ? [[0, pp / 10 - pw / 20], [pp / 10 + pw / 20, L]] : [[0, L]]; m.du = r();
  for (const [a, e] of tr) { if (e - a < .05) continue; m.pinta(T, col, { pintado: pint }); m.caja(a, -.5, -w, e, h, w, LADOS, [.62, 1]); m.pinta('losa', pint && mat !== 5 ? aclara(col, .86) : [178, 175, 168]); m.caja(a, h, -w - .03, e, h + .07, w + .03, TODAS); if ((!pint || mat === 5) && mat !== 3) { const k = Math.max(1, Math.round((e - a) / 3.1)); for (let i = 0; i <= k; i++) { const q = Math.min(e - .16, Math.max(a, a + (e - a) * i / k - .08)); m.caja(q, -.3, -w - .012, q + .16, h, w + .012, LADOS, [.7, 1]); } } }
  m.du = 0;
  if (pu) { const a = pp / 10 - pw / 20, e = pp / 10 + pw / 20, H = pu === 1 ? 2.45 : 2.15, cp = pick(PUER, r), t = Math.max(h, H + .2); m.pinta('losa', [186, 182, 172]); for (const q of [a - .22, e]) m.caja(q, -.4, -.14, q + .22, t, .14, SINAB, [.7, 1]); if (r() < .6) { m.caja(a - .3, t, -.3, e + .3, t + .14, .45); if (r() < .4) { m.pinta('teja').cuad([a - .35, t + .12, .6], [e + .35, t + .12, .6], [e + .35, t + .5, -.1], [a - .35, t + .5, -.1]); m.cuad([e + .35, t + .12, -.8], [a - .35, t + .12, -.8], [a - .35, t + .5, -.1], [e + .35, t + .5, -.1]); } } m.pinta(pu === 1 ? 'zaguan' : 'puerta', cp); m.lamina(a, .05, e, H, .03); m.cuad([e, .05, -.03], [a, .05, -.03], [a, H, -.03], [e, H, -.03], undefined, [0, 0, 1, 0, 1, 1, 0, 1]); }
  if (hj && h > 1.9 && r() < .10 && L > 3) { Object.assign(hj, { ox: m.ox, oy: m.oy, oz: m.oz, ux: m.ux, uz: m.uz, wx: m.wx, wz: m.wz }); bugambilia(hj, .8 + r() * (L - 1.6), h, 0, 1.2 + r() * .9, r); }
}

// ---- postes ----
export const ALTO_POSTE = [9.2, 8.2];
export function poste(m, p, i) {
  const [x10, n10, madera, lamp, gr] = p, x = x10 / 10, n = n10 / 10, y = suelo(x, n), r = azar(i * 31 + 5), a = gr * Math.PI / 180, h = ALTO_POSTE[madera]; m.marco(x, y, -n, Math.cos(a), -Math.sin(a));   // a = a lo largo de la calle
  if (madera) m.pinta('corteza', [138, 112, 86]).barra([0, -.3, 0], [0, h, 0], .13, 7, .09, true); else m.pinta('losa', [184, 181, 174]).barra([0, -.3, 0], [0, h, 0], .16, 8, .085, true);
  m.pinta('madera', [126, 104, 82]).caja(-.05, h - .55, -.95, .05, h - .43, .95); m.pinta('liso', [120, 74, 52]); for (const c of [-.85, -.3, .3, .85]) m.barra([0, h - .43, c], [0, h - .26, c], .035, 5, .025, true); m.pinta('lamina', [150, 152, 154]).caja(-.03, 6.1, -.16, .03, 7.3, .16);
  if (!madera && r() < .17) { m.pinta('lamina', [168, 172, 174]); m.guarda().mueve(.42, h - 2.3, 0); m.torno([[.0, 0], [.3, 0], [.31, .05], [.31, .85], [.27, .93], [0, .95]], 0, 0, 12); m.barra([-.1, .9, .1], [-.1, 1.15, .1], .03, 5); m.barra([.1, .9, -.1], [.1, 1.15, -.1], .03, 5); m.saca(); }
  if (lamp) { const s = r() < .5 ? 1 : -1, c = 1.5 * s; m.pinta('lamina', [176, 178, 180]); m.barra([0, 6.6, 0], [0, 7.1, c * .9], .028, 5); m.caja(-.09, 7.06, Math.min(c * .8, c * 1.25), .09, 7.16, Math.max(c * .8, c * 1.25)); m.pinta('liso', [255, 244, 214], { noche: 255 }); m.cuad([-.07, 7.05, Math.min(c * .84, c * 1.2)], [.07, 7.05, Math.min(c * .84, c * 1.2)], [.07, 7.05, Math.max(c * .84, c * 1.2)], [-.07, 7.05, Math.max(c * .84, c * 1.2)]); }
}
