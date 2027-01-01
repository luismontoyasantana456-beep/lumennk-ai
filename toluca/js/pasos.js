// Pasos peatonales: los que cruzan una avenida van elevados, con pilas fuera del arroyo y escaleras; los demas son puentecitos bajos.
import { X0, Z0, CH } from './datos.js';
import { Marco, M, cilindro, tubo } from './geo.js';
const GIRA = new Set([19449]), ALTO = 5.6, COL = [[64, 116, 92], [206, 210, 208], [52, 92, 148], [150, 154, 158], [196, 92, 44]];

/** polilinea con longitudes acumuladas */
function linea(p) {
  const n = p.length / 2, a = [0]; for (let i = 1; i < n; i++) a.push(a[i - 1] + Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]));
  return { p, a, L: a[n - 1], en(s) { let i = 1; while (i < n - 1 && s > a[i]) i++; const l = a[i] - a[i - 1] || 1, t = (s - a[i - 1]) / l, dx = (p[i * 2] - p[i * 2 - 2]) / l, dz = (p[i * 2 + 1] - p[i * 2 - 1]) / l; return [p[i * 2 - 2] + dx * t * l, p[i * 2 - 1] + dz * t * l, dx, dz]; } };
}
/** distancias sobre p donde la cruza q, con el seno del angulo */
function cruces(p, q) {
  const o = []; let s = 0; for (let i = 2; i < p.length; i += 2) { const ax = p[i - 2], az = p[i - 1], bx = p[i] - ax, bz = p[i + 1] - az, l = Math.hypot(bx, bz); for (let j = 2; j < q.length; j += 2) { const cx = q[j - 2], cz = q[j - 1], dx = q[j] - cx, dz = q[j + 1] - cz, k = bx * dz - bz * dx; if (Math.abs(k) < 1e-6) continue; const t = ((cx - ax) * dz - (cz - az) * dx) / k, u = ((cx - ax) * bz - (cz - az) * bx) / k; if (t >= 0 && t <= 1 && u >= 0 && u <= 1) o.push([s + t * l, Math.max(.35, Math.abs(k) / l / Math.hypot(dx, dz))]); } s += l; } return o;
}
let base = null, tramos = [];
/** todos los pasos de la ciudad, una vez por hilo: {g linea, w medio ancho, h perfil [[s, altura]], col, r0, r1, pil} */
export function lista(B) {
  if (base === B) return tramos; base = B; tramos = []; const E = B.cal, pe = E.filter(e => e.c >= 7 && e.br && !e.tu), vec = (v, e) => { const o = []; for (let i = B.ini[v]; i < B.ini[v + 1]; i++) { const f = E[B.ady[i] >> 1]; if (f !== e) o.push([f, B.ady[i] & 1]); } return o; }, I = new Map();
  for (const e of pe) { const v = new Set(), p = e.p, x = []; for (let i = 0; i < p.length; i += 2) for (const f of B.porBloque.get(Math.floor((p[i] - X0) / CH) + 1000 * Math.floor((p[i + 1] - Z0) / CH)) || []) if (f.c < 7 && !f.tu) v.add(f); for (const f of v) for (const [s, k] of cruces(p, f.p)) x.push([s, (f.hw + .9) / k]); x.sort((a, b) => a[0] - b[0]); I.set(e, { x, alto: x.length > 0 }); }
  for (let k = 0; k < 4; k++) for (const e of pe) if (!I.get(e).alto && [e.a, e.b].some(v => vec(v, e).some(([f]) => I.get(f)?.alto))) I.get(e).alto = true;
  for (const e of pe) {
    const { x, alto } = I.get(e), g = linea(e.p), L = g.L, w = Math.min(e.hw, 2.2), col = COL[e.i % COL.length]; if (!alto) { if (L > 3) tramos.push({ g, w: Math.min(e.hw, 6), h: [[0, .1], [L, .1]], col, bajo: 1, r0: 0, r1: 0 }); continue; }
    const t = { g, w, h: [], col, r0: 0, r1: 0, pil: [] }, fin = [null, null];
    for (const k of [0, 1]) {
      const v = k ? e.b : e.a, o = vec(v, e); if (o.some(([f]) => I.get(f)?.alto)) { fin[k] = 0; continue; }
      const d = x.length ? (k ? L - x[x.length - 1][0] - x[x.length - 1][1] : x[0][0] - x[0][1]) : L, es = o.filter(([f]) => f.c === 10 && !f.br), q = g.en(k ? L : 0), fx = k ? q[2] : -q[2], fz = k ? q[3] : -q[3];
      if (!es.length && d >= 8) { fin[k] = Math.min(d, 42); continue; } fin[k] = 0;
      const sale = es.slice(0, 2).map(([f, r]) => { let p = Array.from(f.p); if (r) { const a = []; for (let i = p.length - 2; i >= 0; i -= 2) a.push(p[i], p[i + 1]); p = a; } return p; }); if (!sale.length) { const s = e.i & 1 ? GIRA.has(e.i) ? -1 : 1 : -1; sale.push([q[0], q[1], q[0] - fz * s * 10, q[1] + fx * s * 10]); }
      for (let p of sale) { let l = linea(p); const lib = 9.6 + w; if (l.L < lib) { const m = p.length, u = l.en(l.L), f = lib - l.L; p = p.concat([p[m - 2] + u[2] * f, p[m - 1] + u[3] * f]); l = linea(p); } const u = l.en(0), rec = u[2] * fx + u[3] * fz > .8, a = rec ? 0 : w; if (!rec) t[k ? 'r1' : 'r0'] = 2 * w; tramos.push({ g: l, w: 1.05, h: [[0, ALTO], [a + .05, ALTO], [Math.min(l.L, 26 + a), 0]], col, r0: a, r1: .2, pil: [a + .6] }); }
    }
    const a = fin[0] || 0, b = fin[1] || 0; t.h = a ? [[0, 0], [a, ALTO]] : [[0, ALTO]]; if (b) { if (L - b > a) t.h.push([L - b, ALTO]); t.h.push([L, 0]); } else t.h.push([L, ALTO]);
    // pilas: en las puntas y en camellones, nunca sobre el arroyo
    let u = -99; for (let s = a || .5; s <= L - (b || .5) + .01; s += .5) if (!x.some(([c, m]) => Math.abs(c - s) < m) && (s - u > 9 || s + .5 > L - (b || .5) && s - u > 4)) { const p = g.en(s), as = alt(t.h, s); let lib = true; for (let r = 0; r <= L && lib; r += 1) if (Math.abs(r - s) > 3 && alt(t.h, r) < as - .8) { const q = g.en(r); if (Math.hypot(q[0] - p[0], q[1] - p[1]) < w + .8) lib = false; } if (lib) { t.pil.push(s); u = s; } } tramos.push(t);
  }
  for (const t of tramos) { const p = t.g.p, c = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i < p.length; i += 2) { c[0] = Math.min(c[0], p[i]); c[1] = Math.min(c[1], p[i + 1]); c[2] = Math.max(c[2], p[i]); c[3] = Math.max(c[3], p[i + 1]); } t.caja = c; } return tramos;
}
const alt = (h, s) => { let i = 1; while (i < h.length - 1 && s > h[i][0]) i++; const a = h[i - 1], b = h[i]; return a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, (s - a[0]) / (b[0] - a[0] || 1))); };

/** quita casas y arboles encimados en las escaleras y puentes (las huellas vienen de imagen satelital y a veces los incluyen) */
export function despeja(R, B, ox, oz) {
  const ts = lista(B).filter(t => !t.bajo && t.caja[0] < ox + CH + 20 && t.caja[2] > ox - 20 && t.caja[1] < oz + CH + 20 && t.caja[3] > oz - 20); if (!ts.length) return; const q = []; for (const t of ts) for (let s = 0, F = t.h[t.h.length - 1][0]; s <= F; s += .6) { const p = t.g.en(s); q.push([p[0] - ox, p[1] - oz, alt(t.h, s)]); }
  R.edif = R.edif.filter(e => { if (e.s > 15) return true; const p = e.p, n = p.length; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < n; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); } for (const [x, z, h] of q) { if (x < x0 - .5 || x > x1 + .5 || z < z0 - .5 || z > z1 + .5 || h > e.h + 1) continue; let k = false; for (let i = 0, j = n - 2; i < n; j = i, i += 2) { if (p[i + 1] > z !== p[j + 1] > z && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) k = !k; const dx = p[j] - p[i], dz = p[j + 1] - p[i + 1], t = Math.max(0, Math.min(1, ((x - p[i]) * dx + (z - p[i + 1]) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(x - p[i] - dx * t, z - p[i + 1] - dz * t) < .42) return false; } if (k) return false; } return true; });
  const a = []; for (let i = 0; i < R.arb.length; i += 4) if (!q.some(p => Math.hypot(p[0] - R.arb[i], p[1] - R.arb[i + 1]) < 1.9)) a.push(R.arb[i], R.arb[i + 1], R.arb[i + 2], R.arb[i + 3]); R.arb = a; R.bardas = R.bardas.filter(b => b[4] > 1 || !q.some(p => { if (p[2] > b[5]) return false; const dx = b[2] - b[0], dz = b[3] - b[1], t = Math.max(0, Math.min(1, ((p[0] - b[0]) * dx + (p[1] - b[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(p[0] - b[0] - dx * t, p[1] - b[1] - dz * t) < .6; }));
}

export function peatonales(m, B, T, cx, cz, yb, lod, cub, circ) {
  const ox = X0 + cx * CH, oz = Z0 + cz * CH;
  for (const t of lista(B)) {
    const c = t.caja; if (c[0] > ox + CH || c[2] < ox || c[1] > oz + CH || c[3] < oz) continue; const { g, w, h, col } = t, F = h[h.length - 1][0], cor = new Set([0, F]); for (const a of g.a) if (a < F) cor.add(a); for (const [s] of h) cor.add(s); if (t.r0) cor.add(t.r0); if (t.r1) cor.add(F - t.r1); const q = [...cor].filter(s => s >= 0 && s <= F).sort((a, b) => a - b), S = []; for (let i = 1; i < q.length; i++) { const n = Math.max(1, Math.ceil((q[i] - q[i - 1]) / 6)); for (let j = 0; j < n; j++) S.push(q[i - 1] + (q[i] - q[i - 1]) * j / n); } S.push(F);
    const Y = s => { const p = g.en(s); return T.y(p[0], p[1]) + alt(h, s) + .12 - yb; };
    for (let i = 1; i < S.length; i++) {
      const s0 = S[i - 1], s1 = S[i]; if (s1 - s0 < .03) continue; const sm = (s0 + s1) / 2, p = g.en(s0 + 1e-3), r = g.en(s1 - 1e-3), ax = p[0] - ox, az = p[1] - oz, bx = r[0] - ox, bz = r[1] - oz, mx = (ax + bx) / 2, mz = (az + bz) / 2; if (mx < 0 || mz < 0 || mx >= CH || mz >= CH) continue;
      const ya = Y(s0), ye = Y(s1), l = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / l, dz = (bz - az) / l, pen = (ye - ya) / l, gr = t.bajo ? .3 : .22, v = (u, a, k) => [ax + dx * u - dz * a, ya + pen * u + k, az + dz * u + dx * a]; cub.push(ax + ox, ya + yb, az + oz, bx + ox, ye + yb, bz + oz, w);
      // quad entre dos distancias u y dos pares (lado, altura)
      const Q = (a0, k0, a1, k1, nx, ny, nz, vv, e0 = 0, e1 = 0) => { const V = (u, a, k, s) => { const o = v(u, a, k); return m.vert(o[0], o[1], o[2], nx, ny, nz, s0 + u, s, .92); }; m.cuad(V(-e0, a0, k0, 0), V(l + e1, a0, k0, 0), V(l + e1, a1, k1, vv), V(-e0, a1, k1, vv)); }, N = 1 / Math.hypot(1, pen), es = Math.abs(pen) > .3 && !lod;
      m.usa(M.concreto, [236, 234, 230], 0);
      if (es) { const n = Math.max(1, Math.round(l / .3)), e = l / n, sube = pen > 0; for (let j = 0; j < n; j++) { const y = ya + pen * (sube ? j + 1 : j) * e, a = j * e, b = a + e, P = (u, s, yy) => [ax + dx * u - dz * s, yy, az + dz * u + dx * s], f = sube ? a : b, k = sube ? -1 : 1, yy = y - Math.abs(pen) * e - .02; m.cuad(m.vert(...P(a, w, y), 0, 1, 0, a, 0, .95), m.vert(...P(b, w, y), 0, 1, 0, b, 0, .95), m.vert(...P(b, -w, y), 0, 1, 0, b, w * 2, .95), m.vert(...P(a, -w, y), 0, 1, 0, a, w * 2, .95)); const A = [P(f, -w * k, yy), P(f, w * k, yy), P(f, w * k, y), P(f, -w * k, y)].map((o, i) => m.vert(o[0], o[1], o[2], dx * k, 0, dz * k, i === 1 || i === 2 ? w * 2 : 0, i > 1 ? .18 : 0, .7)); k > 0 ? m.cuad(A[1], A[0], A[3], A[2]) : m.cuad(A[1], A[0], A[3], A[2]); } }
      else Q(w, 0, -w, 0, -dx * pen * N, N, -dz * pen * N, w * 2);
      if (!t.bajo) { m.usa(M.liso, col.map(x => x * .8), 130); Q(-w, -gr, w, -gr, 0, -1, 0, w * 2); }
      for (const z of [1, -1]) { // larguero, pasamanos y barandal
        const nx = -dz * z, nz = dx * z, a = z * w, f = (a0, k0, a1, k1, n, vv) => z > 0 ? Q(a0, k0, a1, k1, ...n, vv) : Q(a1, k1, a0, k0, ...n, vv), hb = t.bajo ? .34 : .62; m.usa(M.liso, col, 120); f(a, -hb, a, .1, [nx, 0, nz], .6); f(a - z * .07, .1, a - z * .07, es ? -.3 : 0, [-nx, 0, -nz], .1); f(a, .1, a - z * .07, .1, [0, 1, 0], .07);
        if (sm > t.r0 && sm < F - t.r1) { if (lod) { m.usa(M.liso, col, 120); tubo(m, v(0, a - z * .04, 1.1), v(l, a - z * .04, 1.1), .04, 3); continue; } m.usa(M.liso, col, 110); for (const k of [1.12, .62]) tubo(m, v(0, a - z * .04, k), v(l, a - z * .04, k), .03, 5); const n = Math.max(1, Math.round(l / 1.9)); for (let j = 0; j < n; j++) { const o = v(l * j / n, a - z * .04, .05); tubo(m, o, [o[0], o[1] + 1.07, o[2]], .028, 5); } m.usa(M.malla, [212, 216, 216], 0); Q(a - z * .04, .1, a - z * .04, 1.1, nx, 0, nz, 1); }
      }
    }
    // tapas del piso donde la escalera sale de lado
    for (const [k, s] of [[t.r0, 0], [t.r1 > .3 ? t.r1 : 0, F]]) if (k && t.pil && w > 1.06) { const p = g.en(s), x = p[0] - ox, z = p[1] - oz; if (x < 0 || z < 0 || x >= CH || z >= CH) continue; const d = s ? 1 : -1, y = Y(s), a = [x - p[3] * w, y, z + p[2] * w], b = [x + p[3] * w, y, z - p[2] * w]; m.usa(M.liso, col, 110); for (const e of [1.12, .62]) tubo(m, [a[0], y + e, a[2]], [b[0], y + e, b[2]], .03, 5); for (const q of [a, b]) tubo(m, q, [q[0], y + 1.12, q[2]], .035, 5); const G = s ? new Marco(m, a[0], a[2], b[0], b[2], y) : new Marco(m, b[0], b[2], a[0], a[2], y); G.caja(0, -.62, -.05, G.L, .1, .03); if (!lod) { m.usa(M.malla, [212, 216, 216], 0); G.ruv(0, .1, G.L, 1.1, 0, 0, 0, G.L, 1); } }
    if (t.pil) for (const s of t.pil) { const p = g.en(s), x = p[0] - ox, z = p[1] - oz; if (x < 0 || z < 0 || x >= CH || z >= CH || alt(h, s) < 2.6) continue; const y = Y(s) - .62, b = T.y(p[0], p[1]) - yb - .4, k = w > 1.06 ? .36 : .2; m.usa(M.aparente, [232, 228, 222], 0); cilindro(m, x, b, z, k, k, y - b - .3, lod ? 6 : 12, false); const G = new Marco(m, x + p[3] * w, z - p[2] * w, x - p[3] * w, z + p[2] * w, y - .34); G.caja(0, 0, -.25, G.L, .34, .25); circ.push(x, z, k + .05, y); }
  }
}
