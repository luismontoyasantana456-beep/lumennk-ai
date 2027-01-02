// Suelo de un bloque: poligonos sobre el terreno, guarniciones, pintura vial, topes, puentes y viaducto del tren.
import earcut from './earcut.js';
import { Malla, Marco, M, tubo, cilindro, area } from './geo.js';
import { CH, X0, Z0, sobre } from './datos.js';
import { azar, lim, hash2 } from './mate.js';
// material visual, tinte y elevacion por tipo de suelo
const S = [[M.asfalto, [255, 255, 255]], [M.adoquin, [255, 250, 245]], [M.terraceria, [235, 225, 210]], [M.banqueta, [255, 253, 248]], [M.pasto, [255, 255, 255]], [M.concreto, [235, 232, 225]], [M.cantera, [255, 255, 255]], [M.andador, [255, 250, 245]], [M.pasto, [255, 255, 255]], [M.seco, [255, 255, 255]], [M.concreto, [215, 208, 196]], [M.asfalto, [225, 225, 228]], [M.pasto, [235, 255, 225]], [M.concreto, [120, 165, 135]], [M.seco, [215, 205, 180]], [M.agua, [255, 255, 255]], [M.concreto, [225, 218, 205]], [M.grava, [255, 255, 255]], [M.concreto, [190, 92, 70]], [M.pasto, [235, 245, 225]], [M.tabique, [255, 226, 214]], [M.asfalto, [205, 207, 210]], [M.adoquin, [206, 198, 194]], [M.sintetico, [255, 255, 255]]];
export const elev = m => m < 3 || m === 11 ? 0 : m === 15 ? -.35 : .15;

/** Recorta un triangulo contra la malla de 16 m (y su diagonal) para que siga exactamente el terreno. */
function porTerreno(T, ox, oz, tri, emite) {
  const G = 16; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of tri) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
  const i0 = Math.floor(x0 / G + 1e-6), i1 = Math.ceil(x1 / G - 1e-6), j0 = Math.floor(z0 / G + 1e-6), j1 = Math.ceil(z1 / G - 1e-6);
  for (let i = i0; i < i1; i++) { let P = corta(corta(tri, 0, i * G, 1), 0, (i + 1) * G, -1); if (P.length < 3) continue; for (let j = j0; j < j1; j++) { const Q = corta(corta(P, 1, j * G, 1), 1, (j + 1) * G, -1); if (Q.length < 3) continue; const a = cortaD(Q, i * G - j * G, 1), b = cortaD(Q, i * G - j * G, -1); if (a.length > 2) emite(a); if (b.length > 2) emite(b); } }
}
export function corta(P, e, v, s) { const o = []; for (let i = 0, n = P.length; i < n; i++) { const a = P[i], b = P[(i + 1) % n], da = (a[e] - v) * s, db = (b[e] - v) * s; if (da >= 0) o.push(a); if (da > 0 && db < 0 || da < 0 && db > 0) { const t = da / (da - db); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } return o; }
function cortaD(P, v, s) { const o = []; for (let i = 0, n = P.length; i < n; i++) { const a = P[i], b = P[(i + 1) % n], da = (a[0] - a[1] - v) * s, db = (b[0] - b[1] - v) * s; if (da > -1e-6) o.push(a); if (da > 1e-6 && db < -1e-6 || da < -1e-6 && db > 1e-6) { const t = da / (da - db); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } return o; }
/** parametros donde un segmento cruza la malla del terreno */
function cortes(ax, az, bx, bz) { const r = [0, 1], G = 16, f = (a, b) => { const d = b - a; if (Math.abs(d) < 1e-6) return; const i = Math.min(a, b), j = Math.max(a, b); for (let k = Math.ceil(i / G); k * G < j; k++) { const t = (k * G - a) / d; if (t > 1e-4 && t < .9999) r.push(t); } }; f(ax, bx); f(az, bz); f(ax - az, bx - bz); return r.sort((a, b) => a - b); }

export function suelo(R, T, cx, cz, yb, lod) {
  const m = new Malla(6000), ox = X0 + cx * CH, oz = Z0 + cz * CH, tabla = new Map(), rnd = azar(cx * 7919 + cz * 104729);
  for (const pg of R.suelo) {
    const [mat, tin] = S[pg.m], e = elev(pg.m) + (pg.dy || 0); m.usa(mat, tin, pg.m * 8); tabla.clear(); const d = [], h = []; let n = 0; pg.an.forEach((a, i) => { if (i) h.push(n); for (const v of a.p) d.push(v); n += a.p.length / 2; });
    const t = earcut(d, h), vt = (x, z) => { const k = Math.round(x * 32) * 20000 + Math.round(z * 32); let i = tabla.get(k); if (i === undefined) { const X = ox + x, Z = oz + z, g = T.pend(X, Z), l = Math.hypot(g[0], g[1], 1); i = m.vert(x, T.y(X, Z) + e - yb, z, -g[0] / l, 1 / l, -g[1] / l, x, z, 1); tabla.set(k, i); } return i; };
    for (let i = 0; i < t.length; i += 3) porTerreno(T, ox, oz, [[d[t[i] * 2], d[t[i] * 2 + 1]], [d[t[i + 1] * 2], d[t[i + 1] * 2 + 1]], [d[t[i + 2] * 2], d[t[i + 2] * 2 + 1]]], P => { let s = 0; for (let k = 2; k < P.length; k++) s += (P[k - 1][0] - P[0][0]) * (P[k][1] - P[0][1]) - (P[k][0] - P[0][0]) * (P[k - 1][1] - P[0][1]); if (Math.abs(s) < 1e-4) return; const q = P.map(p => vt(p[0], p[1])); for (let k = 2; k < q.length; k++) if (q[0] !== q[k] && q[k] !== q[k - 1] && q[0] !== q[k - 1]) s > 0 ? m.tri(q[0], q[k], q[k - 1]) : m.tri(q[0], q[k - 1], q[k]); });
    if (lod < 2 && e > 0) for (const a of pg.an) { // guarnicion
      const p = a.p, k = p.length / 2, inv = area(p) > 0 === (a === pg.an[0]); for (let i = 0; i < k; i++) {
        if (!a.f[i]) continue; const j0 = (i + 1) % k, ia = inv ? j0 : i, j = inv ? i : j0, ax = p[ia * 2], az = p[ia * 2 + 1], bx = p[j * 2], bz = p[j * 2 + 1], L = Math.hypot(bx - ax, bz - az); if (L < .05) continue; const tx = (bx - ax) / L, tz = (bz - az) / L, nx = -tz, nz = tx, am = hash2(Math.floor((ox + (ax + bx) / 2) / 46) * 7 + 3, Math.floor((oz + (az + bz) / 2) / 46) * 13 + 5) % 100 < (pg.m === 4 ? 62 : 74); m.usa(am ? M.pintura : M.concreto, am ? [214, 168, 42] : [222, 218, 208], am ? 90 : 0);
        const c = lod ? [0, 1] : cortes(ax, az, bx, bz); for (let q = 1; q < c.length; q++) { const X = ax + (bx - ax) * c[q - 1], Z = az + (bz - az) * c[q - 1], U = ax + (bx - ax) * c[q], V = az + (bz - az) * c[q], y0 = T.y(ox + X, oz + Z) - yb, y1 = T.y(ox + U, oz + V) - yb, u0 = c[q - 1] * L, u1 = c[q] * L; m.cuad(m.vert(X, y0 - .05, Z, nx, 0, nz, u0, 0, .6), m.vert(U, y1 - .05, V, nx, 0, nz, u1, 0, .6), m.vert(U, y1 + .155, V, nx, 0, nz, u1, .2, .95), m.vert(X, y0 + .155, Z, nx, 0, nz, u0, .2, .95)); if (!lod) m.cuad(m.vert(X, y0 + .155, Z, 0, 1, 0, u0, 0), m.vert(U, y1 + .155, V, 0, 1, 0, u1, 0), m.vert(U - nx * .15, y1 + .158, V - nz * .15, 0, 1, 0, u1, .15), m.vert(X - nx * .15, y0 + .158, Z - nz * .15, 0, 1, 0, u0, .15)); }
      }
    }
  }
  // tierra bajo todo el bloque: tapa las rendijas entre poligonos vecinos
  if (lod < 2) { m.usa(M.seco, [150, 138, 120], 0); const v = []; for (let j = 0; j <= 16; j++) for (let i = 0; i <= 16; i++) v.push(m.vert(i * 16, T.y(ox + i * 16, oz + j * 16) - .5 - yb, j * 16, 0, 1, 0, i * 16, j * 16, .6)); for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { const a = v[j * 17 + i], b = v[j * 17 + i + 1], c = v[j * 17 + i + 18], d = v[j * 17 + i + 17]; m.tri(a, c, b); m.tri(a, d, c); } }
  return m;
}

const BL = [232, 230, 222], AM = [222, 172, 44];
/** Pintura sobre el pavimento, topes y coladeras de las calles que pasan por el bloque. */
export function vialidad(m, topes, B, T, cx, cz, yb) {
  const ox = X0 + cx * CH, oz = Z0 + cz * CH, es = B.porBloque.get(cx + 1000 * cz) || [], o = [0, 0, 0, 0, 0], E = Math.floor;
  const mio = (x, z) => x >= ox && x < ox + CH && z >= oz && z < oz + CH;
  const tira = (e, s0, s1, l, w, c, al = .012) => { // franja paralela al eje entre s0 y s1 a distancia lateral l
    for (let s = s0; s < s1 - .01; s += 4) { const t = Math.min(s + 4, s1); sobre(e, (s + t) / 2, o); if (!mio(o[0], o[1])) continue; sobre(e, s, o); const a = [o[0], o[1], -o[3], o[2]], ea = o[4]; sobre(e, t, o); const b = [o[0], o[1], -o[3], o[2]], eb = o[4]; m.usa(M.vial, c, 128); const q = (p, k, ex, u, v) => { const x = p[0] + p[2] * k, z = p[1] + p[3] * k; return m.vert(x - ox, T.y(x, z) + al + ex - yb, z - oz, 0, 1, 0, u, v); }; m.cuad(q(a, l + w / 2, ea, s, w), q(b, l + w / 2, eb, t, w), q(b, l - w / 2, eb, t, 0), q(a, l - w / 2, ea, s, 0)); }
  };
  const cuadro = (e, s, l, ls, ll, c) => { sobre(e, s, o); if (!mio(o[0], o[1])) return; m.usa(M.vial, c, 128); const q = (a, b) => { const x = o[0] + o[2] * a - o[3] * b, z = o[1] + o[3] * a + o[2] * b; return m.vert(x - ox, T.y(x, z) + .013 + o[4] - yb, z - oz, 0, 1, 0, a, b); }; m.cuad(q(-ls / 2, l + ll / 2), q(ls / 2, l + ll / 2), q(ls / 2, l - ll / 2), q(-ls / 2, l - ll / 2)); };
  for (const e of es) {
    if (e.tu || e.c > 6) continue; const L = e.l, a = Math.min(e.ra + .5, L * .45), b = Math.max(L - e.rb - .5, L * .55), W = e.hw * 2, rnd = azar(e.i * 31 + 7); if (L < 7 || e.sup) continue;
    const ne = e.ow ? Math.max(1, Math.round(W / 3.35)) : Math.max(2, 2 * Math.round(W / 6.9)), ca = W / ne, za = e.ga > 1 && a < L * .4, zb = e.gb > 1 && b > L * .6, im = e.c <= 3, paso = (e.c <= 2 || e.c === 3 && e.n % 3 === 0 || e.sa >= 0 || e.sb >= 0);
    const i0 = a + (za && paso ? 4.6 : 0), i1 = b - (zb && paso ? 4.6 : 0);
    if (im && i1 - i0 > 4) {
      if (!e.ow) { if (e.c <= 2) { tira(e, i0, i1, .14, .1, AM); tira(e, i0, i1, -.14, .1, AM); } else for (let s = i0; s < i1 - 2; s += 7) tira(e, s, Math.min(s + 3, i1), 0, .11, AM); } else if (e.c <= 1) { tira(e, i0, i1, -e.hw + .28, .1, AM); tira(e, i0, i1, e.hw - .28, .1, BL); }
      for (let k = 1; k < ne; k++) { const l = -e.hw + k * ca; if (!e.ow && Math.abs(l) < .3) continue; for (let s = i0 + 1; s < i1 - 1; s += 8) tira(e, s, Math.min(s + 3, i1), l, .1, BL); if (zb || za) tira(e, Math.max(i0, i1 - 12), i1, l, .1, BL); }
    }
    if (paso && L > 16) { const ceb = (s, al) => { const n = E((W - .5) / 1.0); for (let k = 0; k < n; k++) cuadro(e, s, -e.hw + .25 + (k + .5) * (W - .5) / n, 2.7, .5, e.n % 4 === 1 ? AM : BL); }; if (za) { ceb(a + 1.7); if (!e.ow) cuadro(e, a + 3.9, -e.hw / 2, .42, e.hw - .3, BL); } if (zb) { ceb(b - 1.7); cuadro(e, b - 3.9, e.ow ? 0 : e.hw / 2, .42, e.ow ? W - .5 : e.hw - .3, BL); } }
    if (e.c <= 2 && zb && L > 45) for (let k = 0; k < (e.ow ? ne : ne / 2); k++) for (const q of [14, 34]) { const l = (e.ow ? -e.hw : 0) + (k + .5) * ca, s = b - q; if (s < a + 8) continue; cuadro(e, s, l, 2.2, .14, BL); for (let t = 0; t < 4; t++) cuadro(e, s + 1.1 + t * .2, l, .2, .66 - t * .17, BL); if (k === 0 || k === ne - 1) { const d = k ? 1 : -1; cuadro(e, s - .2, l + d * .32, .14, .6, BL); for (let t = 0; t < 3; t++) cuadro(e, s - .2, l + d * (.68 + t * .1), .5 - t * .16, .1, BL); } }
    // topes: muy de aqui
    if (e.c >= 3 && e.c <= 5 && L > 62 && !e.oa && !e.ob && rnd() < (e.c === 3 ? .22 : .3)) { const s = L * (.3 + .4 * rnd()), g = .07 + .03 * rnd(); sobre(e, s, o); topes.push(o[0], o[1], o[2], o[3], e.hw, g); if (mio(o[0], o[1])) { const pr = [[-.62, 0], [-.4, .55], [-.15, .95], [.15, .95], [.4, .55], [.62, 0]], pi = rnd() < .75, n = Math.max(3, E(W / .8)); for (let k = 0; k < n; k++) for (let j = 1; j < pr.length; j++) { m.usa(pi ? M.pintura : M.concreto, pi ? ((k + (j > 2 ? 1 : 0)) % 2 ? [52, 50, 48] : [222, 172, 40]) : [160, 156, 150], 150); const q = (p, l) => { const x = o[0] + o[2] * p[0] - o[3] * l, z = o[1] + o[3] * p[0] + o[2] * l, dx = pr[j][1] - pr[j - 1][1], t = -dx * g / (pr[j][0] - pr[j - 1][0]), r = Math.hypot(1, t); return m.vert(x - ox, T.y(x, z) + .004 + p[1] * g - yb, z - oz, o[2] * t / r, 1 / r, o[3] * t / r, l, p[0]); }, l0 = -e.hw + k * W / n, l1 = l0 + W / n; m.cuad(q(pr[j - 1], l1), q(pr[j], l1), q(pr[j], l0), q(pr[j - 1], l0)); } } }
    // coladeras y registros
    for (let s = 12 + 20 * rnd(); s < L - 8; s += 38 + 20 * rnd()) { const l = (rnd() - .5) * e.hw; sobre(e, s, o); if (!mio(o[0], o[1]) || o[4]) continue; const x = o[0] - o[3] * l, z = o[1] + o[2] * l, y = T.y(x, z) + .009 - yb; m.usa(M.metal, [92, 84, 76], 30); const c = m.vert(x - ox, y, z - oz, 0, 1, 0, 0, 0, .8), k = m.nv; for (let i = 0; i <= 12; i++) { const g = i / 12 * 6.28318; m.vert(x - ox + Math.cos(g) * .31, y, z - oz + Math.sin(g) * .31, 0, 1, 0, Math.cos(g), Math.sin(g), .8); } for (let i = 0; i < 12; i++) m.tri(c, k + i + 1, k + i); }
  }
}

/** Puentes vehiculares, rampas y pasos elevados (calles con altura extra). */
export function puentes(m, B, T, cx, cz, yb, lod, seg) {
  const ox = X0 + cx * CH, oz = Z0 + cz * CH, es = B.porBloque.get(cx + 1000 * cz) || [], o = [0, 0, 0, 0, 0];
  for (const e of es) {
    const pe = e.c >= 7; if (pe || !(e.oa > .7 || e.ob > .7) || e.tu) continue; const n = Math.max(1, Math.ceil(e.l / 8)), H = e.hw + (pe ? 0 : .35), sec = [];
    for (let i = 0; i <= n; i++) { sobre(e, e.l * i / n, o); const ex = pe ? (e.oa || e.ob ? o[4] : 5.4) : o[4]; sec.push([o[0] - ox, T.y(o[0], o[1]) + ex - yb, o[1] - oz, -o[3], o[2], ex]); }
    for (let i = 0; i < n; i++) {
      const a = sec[i], b = sec[i + 1], mx = (a[0] + b[0]) / 2, mz = (a[2] + b[2]) / 2; if (mx < 0 || mz < 0 || mx >= CH || mz >= CH) continue; const u0 = e.l * i / n, u1 = e.l * (i + 1) / n, gr = Math.max(a[5], b[5]) > 4.4 || e.br ? 1.1 : Math.max(a[5], b[5]) + .6; seg.push(a[0] + ox, a[1] + yb, a[2] + oz, b[0] + ox, b[1] + yb, b[2] + oz, H);
      const P = (s, l, h) => [s[0] + s[3] * l, s[1] + h, s[2] + s[4] * l], C = (p, q, r, s, N, w) => m.cuad(m.vert(...p, ...N, u0, 0, .95), m.vert(...q, ...N, u1, 0, .95), m.vert(...r, ...N, u1, w, .95), m.vert(...s, ...N, u0, w, .95)), L1 = [a[3], 0, a[4]], L2 = [-a[3], 0, -a[4]];
      m.usa(pe ? M.concreto : M.asfalto, [255, 255, 255], 0); C(P(a, H, 0), P(b, H, 0), P(b, -H, 0), P(a, -H, 0), [0, 1, 0], H * 2); m.usa(M.aparente, [235, 232, 226], 0);
      C(P(b, H, -gr), P(a, H, -gr), P(a, -H, -gr), P(b, -H, -gr), [0, -1, 0], H * 2); const ph = pe ? .25 : .85;
      for (const s of [1, -1]) { const N = s > 0 ? L1 : L2, N2 = s > 0 ? L2 : L1, f = (p, q, r, t, N, w) => s > 0 ? C(q, p, t, r, N, w) : C(p, q, r, t, N, w); m.usa(M.aparente, [238, 234, 228], 0); f(P(b, s * H, -gr), P(a, s * H, -gr), P(a, s * H, ph), P(b, s * H, ph), N, gr + ph); f(P(a, s * (H - .22), 0), P(b, s * (H - .22), 0), P(b, s * (H - .22), ph), P(a, s * (H - .22), ph), N2, ph); f(P(a, s * (H - .22), ph), P(b, s * (H - .22), ph), P(b, s * H, ph), P(a, s * H, ph), [0, 1, 0], .2); if (!lod) { m.usa(M.metal, pe ? [60, 110, 90] : [150, 152, 155], 20); for (const hh of pe ? [.5, .8, 1.1, 1.4] : [1.02]) tubo(m, P(a, s * (H - .11), hh), P(b, s * (H - .11), hh), .04, 4); for (let k = 0; k < 4; k++) { const t = k / 4, q = [0, 1, 2].map(j => a[j] + (b[j] - a[j]) * t); tubo(m, [q[0] + a[3] * s * (H - .11), q[1] + .2, q[2] + a[4] * s * (H - .11)], [q[0] + a[3] * s * (H - .11), q[1] + (pe ? 1.4 : 1.02), q[2] + a[4] * s * (H - .11)], .03, 4); } } }
      if (i % 3 === 1 && Math.max(a[5], b[5]) > 3.4) { m.usa(M.aparente, [228, 224, 218], 0); const g = T.y(ox + mx, oz + mz) - yb, t = (a[1] + b[1]) / 2 - gr; for (const s of H > 4 ? [-.55, .55] : [0]) cilindro(m, mx + a[3] * s * H, g - .5, mz + a[4] * s * H, .55, .55, t - g + .5, lod ? 6 : 12, false); const c = new Marco(m, mx - a[3] * H * .9, mz - a[4] * H * .9, mx + a[3] * H * .9, mz + a[4] * H * .9, t - 1); c.caja(0, 0, -.65, c.L, 1, .65); new Marco(m, mx + a[3] * H * .9, mz + a[4] * H * .9, mx - a[3] * H * .9, mz - a[4] * H * .9, t - 1).r(0, 0, c.L, 1, .65); }
    }
  }
}
