// Constructor de mallas: vertice de 20 bytes (posicion 1/64 m + material, normal+oclusion, color+semilla, uv 1/64).
import earcut from './earcut.js';
import { MAT } from './materiales.js';
export const M = Object.fromEntries(Object.entries(MAT).map(([k, v]) => [k, v[0]]));
// materiales especiales resueltos en el sombreador
Object.assign(M, { ventana: 24, cortina: 25, porton: 26, letrero: 27, luz: 28, vial: 29, vidrio: 30, liso: 31, fachada: 32, agua: 48, reja: 49, baranda: 50, hoja: 51, pintura: 52, llanta: 53, cromo: 54, vitral: 55, hule: 56, malla: 57, faro: 58, interior: 59, reloj: 60, trasluz: 61, seto: 62, panel: 63, butaca: 64, mural: 65, herreria: 66, lona: 67, viejo: 68, volcan: 69, pintab: 70, sintetico: 71 });

export class Malla {
  constructor(n = 2048) { this.cap = n; this.buf = new ArrayBuffer(n * 20); this.v(); this.ind = new Uint32Array(n * 2); this.nv = 0; this.ni = 0; this.mat = 0; this.cr = this.cg = this.cb = 255; this.cs = 0; this.esc = 64; }
  v() { this.p = new Int16Array(this.buf); this.n = new Int8Array(this.buf); this.c = new Uint8Array(this.buf); }
  color(c, s) { this.cr = c[0]; this.cg = c[1]; this.cb = c[2]; if (s !== undefined) this.cs = s; return this; }
  usa(mat, c, s) { this.mat = mat; if (c) this.color(c, s); return this; }
  vert(x, y, z, nx, ny, nz, u, v, ao = 1) {
    if (this.nv >= this.cap) { this.cap = this.cap * 2; const b = new ArrayBuffer(this.cap * 20); new Uint8Array(b).set(new Uint8Array(this.buf)); this.buf = b; this.v(); }
    const i = this.nv * 10, j = this.nv * 20, p = this.p, e = this.esc; p[i] = Math.round(x * e); p[i + 1] = Math.round(y * e); p[i + 2] = Math.round(z * e); p[i + 3] = this.mat;
    const n = this.n, c = this.c; n[j + 8] = nx * 127; n[j + 9] = ny * 127; n[j + 10] = nz * 127; n[j + 11] = ao * 127; c[j + 12] = this.cr; c[j + 13] = this.cg; c[j + 14] = this.cb; c[j + 15] = this.cs; p[i + 8] = u * 64; p[i + 9] = v * 64; return this.nv++;
  }
  tri(a, b, c) { if (this.ni + 3 > this.ind.length) { const q = new Uint32Array(this.ind.length * 2); q.set(this.ind); this.ind = q; } const i = this.ind; i[this.ni++] = a; i[this.ni++] = b; i[this.ni++] = c; }
  cuad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
  /** poligono plano [x,y,z]... con normal dada y uv por funcion */
  plano(ps, n, uv, ao = 1) { const k = ps.map((p, i) => this.vert(p[0], p[1], p[2], n[0], n[1], n[2], uv[i][0], uv[i][1], ao)); for (let i = 2; i < k.length; i++) this.tri(k[0], k[i - 1], k[i]); }
  cerrar() { return { v: this.buf.slice(0, this.nv * 20), i: this.ind.slice(0, this.ni).buffer, nv: this.nv, ni: this.ni }; }
}

/** Marco de fachada: u a lo largo (izquierda a derecha visto desde afuera), v altura, d hacia la calle. */
export class Marco {
  constructor(m, ax, az, bx, bz, y) { this.m = m; const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1; this.L = l; this.x = ax; this.z = az; this.tx = dx / l; this.tz = dz / l; this.nx = -dz / l; this.nz = dx / l; this.y = y; this.ao0 = 2.4; this.sl = 0; }
  sale(d) { const f = Object.create(Marco.prototype); Object.assign(f, this); f.x += this.nx * d; f.z += this.nz * d; return f; }
  P(u, v, d = 0) { return [this.x + this.tx * u + this.nx * d, this.y + v + this.sl * u, this.z + this.tz * u + this.nz * d]; }
  ao(v) { return v < this.ao0 ? .55 + .45 * Math.max(0, v) / this.ao0 : 1; }
  vt(u, v, d, nu, nv, nd, s, t, ao) { return this.m.vert(this.x + this.tx * u + this.nx * d, this.y + v + this.sl * u, this.z + this.tz * u + this.nz * d, this.tx * nu + this.nx * nd, nv, this.tz * nu + this.nz * nd, s, t, ao); }
  /** rectangulo de frente */
  r(u0, v0, u1, v1, d = 0, ao) { if (u1 - u0 < .004 || v1 - v0 < .004) return; const a = ao ?? this.ao(v0), b = ao ?? this.ao(v1); this.m.cuad(this.vt(u0, v0, d, 0, 0, 1, u0, v0, a), this.vt(u1, v0, d, 0, 0, 1, u1, v0, a), this.vt(u1, v1, d, 0, 0, 1, u1, v1, b), this.vt(u0, v1, d, 0, 0, 1, u0, v1, b)); }
  /** muro con oclusion correcta cerca del piso */
  muro(u0, v0, u1, v1, d = 0) { const k = this.ao0; if (v0 < 0) { this.r(u0, v0, u1, 0, d, .55); v0 = 0; } if (v0 < k && v1 > k) { this.r(u0, v0, u1, k, d); this.r(u0, k, u1, v1, d); } else this.r(u0, v0, u1, v1, d); }
  /** rectangulo de frente con uv propios (0..su,0..sv) */
  ruv(u0, v0, u1, v1, d, s0, t0, s1, t1, ao = 1) { this.m.cuad(this.vt(u0, v0, d, 0, 0, 1, s0, t0, ao), this.vt(u1, v0, d, 0, 0, 1, s1, t0, ao), this.vt(u1, v1, d, 0, 0, 1, s1, t1, ao), this.vt(u0, v1, d, 0, 0, 1, s0, t1, ao)); }
  lado(u, v0, v1, d0, d1, s, ao = .85) { const m = this.m; if (s > 0) m.cuad(this.vt(u, v0, d1, 1, 0, 0, 0, v0, ao), this.vt(u, v0, d0, 1, 0, 0, d1 - d0, v0, ao), this.vt(u, v1, d0, 1, 0, 0, d1 - d0, v1, ao), this.vt(u, v1, d1, 1, 0, 0, 0, v1, ao)); else m.cuad(this.vt(u, v0, d0, -1, 0, 0, 0, v0, ao), this.vt(u, v0, d1, -1, 0, 0, d1 - d0, v0, ao), this.vt(u, v1, d1, -1, 0, 0, d1 - d0, v1, ao), this.vt(u, v1, d0, -1, 0, 0, 0, v1, ao)); }
  arriba(u0, u1, v, d0, d1, ao = 1) { this.m.cuad(this.vt(u0, v, d1, 0, 1, 0, u0, 0, ao), this.vt(u1, v, d1, 0, 1, 0, u1, 0, ao), this.vt(u1, v, d0, 0, 1, 0, u1, d1 - d0, ao), this.vt(u0, v, d0, 0, 1, 0, u0, d1 - d0, ao)); }
  abajo(u0, u1, v, d0, d1, ao = .5) { this.m.cuad(this.vt(u0, v, d0, 0, -1, 0, u0, 0, ao), this.vt(u1, v, d0, 0, -1, 0, u1, 0, ao), this.vt(u1, v, d1, 0, -1, 0, u1, d1 - d0, ao), this.vt(u0, v, d1, 0, -1, 0, u0, d1 - d0, ao)); }
  /** rectangulo visto desde atras */
  atras(u0, v0, u1, v1, d, ao = .85) { this.m.cuad(this.vt(u1, v0, d, 0, 0, -1, u0, v0, ao), this.vt(u0, v0, d, 0, 0, -1, u1, v0, ao), this.vt(u0, v1, d, 0, 0, -1, u1, v1, ao), this.vt(u1, v1, d, 0, 0, -1, u0, v1, ao)); }
  /** caja que sobresale: frente, lados, tapa y fondo; si no nace del muro tambien lleva espalda */
  caja(u0, v0, d0, u1, v1, d1, piso = true, ao) { this.r(u0, v0, u1, v1, d1, ao); if (Math.abs(d0) > .029) this.atras(u0, v0, u1, v1, d0, ao); this.lado(u1, v0, v1, d0, d1, 1, ao ?? .9); this.lado(u0, v0, v1, d0, d1, -1, ao ?? .9); this.arriba(u0, u1, v1, d0, d1); if (piso) this.abajo(u0, u1, v0, d0, d1); }
  /** muro u0..u1,v0..v1 con hueco a0..a1,b0..b1 y derrames de profundidad p */
  hueco(u0, v0, u1, v1, a0, b0, a1, b1, p) {
    this.r(u0, v0, u1, b0); this.r(u0, b1, u1, v1); this.r(u0, b0, a0, b1); this.r(a1, b0, u1, b1); if (p <= 0) return;
    this.lado(a0, b0, b1, -p, 0, 1, .7); this.lado(a1, b0, b1, -p, 0, -1, .7); if (b0 > v0 + .01) this.arriba(a0, a1, b0, -p, 0, .8); this.abajo(a0, a1, b1, -p, 0, .45);
  }
}
/** caja orientada suelta con 5 caras (sin fondo) */
export function caja(m, x, y, z, w, h, l, yaw = 0, ao = 1, fondo = false) {
  const c = Math.cos(yaw), s = Math.sin(yaw), q = (a, b) => [x + a * c - b * s, z + a * s + b * c], e = [q(-w / 2, -l / 2), q(w / 2, -l / 2), q(w / 2, l / 2), q(-w / 2, l / 2)];
  for (let i = 0; i < 4; i++) { const a = e[i], b = e[(i + 3) % 4], f = new Marco(m, a[0], a[1], b[0], b[1], y); f.ao0 = 0; f.r(0, 0, f.L, h, 0, ao); }
  const t = [3, 2, 1, 0].map(i => [e[i][0], y + h, e[i][1]]); m.plano(t, [0, 1, 0], [[0, 0], [w, 0], [w, l], [0, l]], ao);
  if (fondo) m.plano([0, 1, 2, 3].map(i => [e[i][0], y, e[i][1]]), [0, -1, 0], [[0, 0], [w, 0], [w, l], [0, l]], ao * .5);
}
/** cilindro o cono vertical truncado */
export function cilindro(m, x, y, z, r0, r1, h, n = 10, tapa = true, ao = 1) {
  const k0 = m.nv, sl = (r0 - r1) / h, ln = Math.hypot(1, sl); for (let i = 0; i <= n; i++) { const a = i / n * 6.28318, c = Math.cos(a), s = Math.sin(a), u = i / n * 6.28 * Math.max(r0, r1); m.vert(x + c * r0, y, z + s * r0, c / ln, sl / ln, s / ln, u, 0, ao * .85); m.vert(x + c * r1, y + h, z + s * r1, c / ln, sl / ln, s / ln, u, h, ao); }
  for (let i = 0; i < n; i++) { const a = k0 + i * 2; m.cuad(a + 2, a, a + 1, a + 3); }
  if (tapa && r1 > .01) { const c = m.vert(x, y + h, z, 0, 1, 0, 0, 0, ao), k = m.nv; for (let i = 0; i <= n; i++) { const a = i / n * 6.28318; m.vert(x + Math.cos(a) * r1, y + h, z + Math.sin(a) * r1, 0, 1, 0, Math.cos(a) * r1, Math.sin(a) * r1, ao); } for (let i = 0; i < n; i++) m.tri(c, k + i + 1, k + i); }
}
/** tubo entre dos puntos */
export function tubo(m, a, b, r, n = 5, ao = 1) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, t = d.map(v => v / l), u = Math.abs(t[1]) < .9 ? [-t[2], 0, t[0]] : [1, 0, 0], ul = Math.hypot(...u), U = u.map(v => v / ul), V = [t[1] * U[2] - t[2] * U[1], t[2] * U[0] - t[0] * U[2], t[0] * U[1] - t[1] * U[0]], k = m.nv;
  for (let i = 0; i <= n; i++) { const g = i / n * 6.28318, c = Math.cos(g), s = Math.sin(g), N = [0, 1, 2].map(j => U[j] * c + V[j] * s); m.vert(a[0] + N[0] * r, a[1] + N[1] * r, a[2] + N[2] * r, N[0], N[1], N[2], i / n, 0, ao); m.vert(b[0] + N[0] * r, b[1] + N[1] * r, b[2] + N[2] * r, N[0], N[1], N[2], i / n, l, ao); }
  for (let i = 0; i < n; i++) { const q = k + i * 2; m.cuad(q, q + 2, q + 3, q + 1); }
}
/** superficie de revolucion: perfil [[r,y],...] de abajo hacia arriba */
export function revolucion(m, x, y, z, perf, n = 16, ao = 1, a0 = 0, a1 = 6.28318) {
  const k = m.nv, P = perf.length; for (let j = 0; j < P; j++) { const p = perf[Math.max(0, j - 1)], q = perf[Math.min(P - 1, j + 1)], dr = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dr, dy) || 1, nr = dy / l, ny = -dr / l; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, c = Math.cos(a), s = Math.sin(a); m.vert(x + c * perf[j][0], y + perf[j][1], z + s * perf[j][0], c * nr, ny, s * nr, i / n * 6.28 * Math.max(...perf.map(f => f[0])), perf[j][1], ao); } }
  for (let j = 0; j < P - 1; j++) for (let i = 0; i < n; i++) { const a = k + j * (n + 1) + i, b = a + n + 1; m.cuad(a + 1, a, b, b + 1); }
}
/** techo o losa: poligono horizontal a altura y (funcion o numero) */
export function losa(m, an, y, arriba = true, ao = 1, esc = 1) {
  const d = [], h = []; let n = 0; an.forEach((r, i) => { if (i) h.push(n); for (let k = 0; k < r.length; k++) d.push(r[k]); n += r.length / 2; }); const t = earcut(d, h), f = typeof y === 'function' ? y : () => y, k = m.nv;
  for (let i = 0; i < n; i++) m.vert(d[i * 2], f(d[i * 2], d[i * 2 + 1]), d[i * 2 + 1], 0, arriba ? 1 : -1, 0, d[i * 2] * esc, d[i * 2 + 1] * esc, ao);
  for (let i = 0; i < t.length; i += 3) { let [a, b, c] = [t[i], t[i + 1], t[i + 2]]; const s = (d[b * 2] - d[a * 2]) * (d[c * 2 + 1] - d[a * 2 + 1]) - (d[c * 2] - d[a * 2]) * (d[b * 2 + 1] - d[a * 2 + 1]); if ((s > 0) === arriba) [b, c] = [c, b]; m.tri(k + a, k + b, k + c); }
}
/** poligono desplazado hacia adentro (d>0) con ingletes limitados */
export function desfase(p, d) {
  const n = p.length / 2, o = new Float32Array(p.length); for (let i = 0; i < n; i++) { const a = (i + n - 1) % n, b = (i + 1) % n; let x1 = p[i * 2] - p[a * 2], z1 = p[i * 2 + 1] - p[a * 2 + 1], x2 = p[b * 2] - p[i * 2], z2 = p[b * 2 + 1] - p[i * 2 + 1]; const l1 = Math.hypot(x1, z1) || 1, l2 = Math.hypot(x2, z2) || 1; const nx = z1 / l1 + z2 / l2, nz = -x1 / l1 - x2 / l2, q = Math.max(.35, (nx * nx + nz * nz) / 2); o[i * 2] = p[i * 2] + nx * d / q; o[i * 2 + 1] = p[i * 2 + 1] + nz * d / q; } return o;
}
export const area = p => { let s = 0; for (let i = 0, n = p.length / 2; i < n; i++) { const j = (i + 1) % n; s += p[i * 2] * p[j * 2 + 1] - p[j * 2] * p[i * 2 + 1]; } return s / 2; };
export function dentro(p, x, z) { let r = false; for (let i = 0, n = p.length / 2, j = n - 1; i < n; j = i++) { const a = p[i * 2 + 1], b = p[j * 2 + 1]; if ((a > z) !== (b > z) && x < (p[j * 2] - p[i * 2]) * (z - a) / (b - a) + p[i * 2]) r = !r; } return r; }
/** rectangulo minimo orientado: {cx,cz,ux,uz,l,w} con l el lado largo */
export function caja2(p) {
  let m = null; const n = p.length / 2; for (let i = 0; i < n; i++) { const j = (i + 1) % n; let ux = p[j * 2] - p[i * 2], uz = p[j * 2 + 1] - p[i * 2 + 1]; const l = Math.hypot(ux, uz); if (l < .5) continue; ux /= l; uz /= l; let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let k = 0; k < n; k++) { const s = p[k * 2] * ux + p[k * 2 + 1] * uz, t = -p[k * 2] * uz + p[k * 2 + 1] * ux; a = Math.min(a, s); b = Math.max(b, s); c = Math.min(c, t); d = Math.max(d, t); } const A = (b - a) * (d - c); if (!m || A < m.A - .01) { const s = (a + b) / 2, t = (c + d) / 2; m = { A, cx: s * ux - t * uz, cz: s * uz + t * ux, ux, uz, l: b - a, w: d - c }; } }
  if (m.w > m.l) { [m.l, m.w] = [m.w, m.l]; [m.ux, m.uz] = [-m.uz, m.ux]; } return m;
}
