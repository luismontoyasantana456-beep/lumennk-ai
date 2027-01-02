// Constructor de geometría: todo el pueblo se arma con estas piezas.
// Marco local: a = a lo largo de la fachada (hacia la derecha de quien la mira), b = hacia arriba, c = hacia afuera.
import * as THREE from '../lib/three.module.js';

export const CAPA = {};          // nombre -> número de capa
export const METROS = [];        // tamaño de la loseta de cada capa, en metros
export const MEDIA = [];         // color natural de cada capa [r,g,b] 0..255
export const ABSOLUTA = [];      // 1 = puertas y ventanas completas (UV 0..1)

export function registraCapas(lista) {
  lista.forEach((t, i) => { CAPA[t.n] = i; METROS[i] = t.m; MEDIA[i] = t.c; ABSOLUTA[i] = t.a; });
}
export function capaNueva(nombre, i, m = [1, 1]) { CAPA[nombre] = i; METROS[i] = m; MEDIA[i] = [255, 255, 255]; ABSOLUTA[i] = 1; }

const cacheHex = new Map();
export function hex(c) {
  if (typeof c !== 'string') return c;
  let v = cacheHex.get(c);
  if (!v) { const n = parseInt(c.slice(1), 16); v = [n >> 16, (n >> 8) & 255, n & 255]; cacheHex.set(c, v); }
  return v;
}
export const mezcla = (p, q, t) => { p = hex(p); q = hex(q); return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]; };
export const aclara = (c, k) => { c = hex(c); return [Math.min(255, c[0] * k), Math.min(255, c[1] * k), Math.min(255, c[2] * k)]; };
export function azar(s) {                       // generador repetible
  let a = (s * 2654435761) >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const giro = (P, q) => (P[q[1]].x - P[q[0]].x) * (P[q[2]].y - P[q[0]].y) - (P[q[2]].x - P[q[0]].x) * (P[q[1]].y - P[q[0]].y);

// caras de una caja
export const FR = 1, AT = 2, IZ = 4, DE = 8, AR = 16, AB = 32, LADOS = 15, SINAB = 31, TODAS = 63, SINAT = 61;

export class Malla {
  constructor(cap = 2048) {
    this.n = 0; this.m = 0; this.dim(cap, cap * 2);
    this.ox = 0; this.oy = 0; this.oz = 0; this.ux = 1; this.uz = 0; this.wx = 0; this.wz = 1;
    this.capa = 0; this.r = 255; this.g = 255; this.b_ = 255; this.ao = 255; this.luz = 0; this.noche = 0; this.fl = 0;
    this.nb = 0; this.du = 0; this.dv = 0; this.pila = []; this.mu = 1; this.mv = 1; this.recto = false;
  }
  dim(v, i) {
    const c = (T, n, old, k) => { const a = new T(n * k); if (old) a.set(old); return a; };
    this.P = c(Float32Array, v, this.P, 3); this.N = c(Int8Array, v, this.N, 4); this.T = c(Float32Array, v, this.T, 2); this.C = c(Uint8Array, v, this.C, 4); this.E = c(Uint8Array, v, this.E, 4); this.cv = v;
    if (i > (this.ci || 0)) { const a = new Uint32Array(i); if (this.I) a.set(this.I); this.I = a; this.ci = i; }
  }
  // ---- marcos ----
  marco(x, y, z, ux, uz) { this.ox = x; this.oy = y; this.oz = z; this.ux = ux; this.uz = uz; this.wx = -uz; this.wz = ux; return this; }   // c = u × arriba
  guarda() { this.pila.push([this.ox, this.oy, this.oz, this.ux, this.uz, this.wx, this.wz]); return this; }
  saca() { [this.ox, this.oy, this.oz, this.ux, this.uz, this.wx, this.wz] = this.pila.pop(); return this; }
  mueve(a, b, c, giro = 0) {                    // marco nuevo relativo al actual (giro en radianes, positivo = antihorario visto desde arriba)
    this.ox += a * this.ux + c * this.wx; this.oy += b; this.oz += a * this.uz + c * this.wz;
    if (giro) { const k = Math.cos(giro), s = Math.sin(giro), ux = this.ux * k + this.uz * s, uz = -this.ux * s + this.uz * k; this.ux = ux; this.uz = uz; this.wx = -uz; this.wz = ux; }
    return this;
  }
  aMundo(a, b, c) { return [this.ox + a * this.ux + c * this.wx, this.oy + b, this.oz + a * this.uz + c * this.wz]; }
  // ---- acabado ----
  pinta(capa, color, o) {
    const k = typeof capa === 'number' ? capa : CAPA[capa]; this.capa = k; const c = color ? hex(color) : ABSOLUTA[k] ? [255, 255, 255] : MEDIA[k];
    this.r = c[0]; this.g = c[1]; this.b_ = c[2]; this.mu = 1 / METROS[k][0]; this.mv = 1 / METROS[k][1]; this.fl = (ABSOLUTA[k] ? 2 : 0) | (o && o.pintado ? 1 : 0) | (o && o.brillo ? 4 : 0); this.noche = o && o.noche ? o.noche : this.nb;
    this.ao = o && o.ao !== undefined ? Math.min(1, o.ao) * 255 : 255; this.luz = o && o.luz ? o.luz * 255 : 0; return this;
  }
  vert(a, b, c, na, nb, nc, u, v, ao) {
    const i = this.n; if (i + 1 > this.cv) this.dim(this.cv * 2, 0); this.n++;
    const p = i * 3, q = i * 4, t = i * 2; this.P[p] = this.ox + a * this.ux + c * this.wx; this.P[p + 1] = this.oy + b; this.P[p + 2] = this.oz + a * this.uz + c * this.wz;
    this.N[q] = (na * this.ux + nc * this.wx) * 127; this.N[q + 1] = nb * 127; this.N[q + 2] = (na * this.uz + nc * this.wz) * 127;
    this.T[t] = u; this.T[t + 1] = v; this.C[q] = this.r; this.C[q + 1] = this.g; this.C[q + 2] = this.b_; this.C[q + 3] = this.luz;
    this.E[q] = this.capa; this.E[q + 1] = ao === undefined ? this.ao : ao * this.ao; this.E[q + 2] = this.noche; this.E[q + 3] = this.fl; return i;
  }
  tri(i, j, k) { if (this.m + 3 > this.ci) this.dim(this.cv, this.ci * 2); this.I[this.m++] = i; this.I[this.m++] = j; this.I[this.m++] = k; }
  // ---- caras ----
  // cuatro esquinas en sentido antihorario vistas desde afuera; uv automático según hacia dónde mira la cara
  cuad(p0, p1, p2, p3, ao, uv) {
    const ex = p1[0] - p0[0], ey = p1[1] - p0[1], ez = p1[2] - p0[2], fx = p3[0] - p0[0], fy = p3[1] - p0[1], fz = p3[2] - p0[2];
    let nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx;
    if (nx * nx + ny * ny + nz * nz < 1e-12) { const gx = p2[0] - p0[0], gy = p2[1] - p0[1], gz = p2[2] - p0[2]; nx = ey * gz - ez * gy; ny = ez * gx - ex * gz; nz = ex * gy - ey * gx; }
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; const P = [p0, p1, p2, p3], ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz), i0 = this.n;
    for (let k = 0; k < 4; k++) {
      const p = P[k]; let u, v;
      if (uv) { u = uv[k * 2]; v = uv[k * 2 + 1]; }
      else if (ay > .8) { u = p[0]; v = p[2]; } else if (az >= ax) { u = p[0]; v = ay > .2 ? p[2] * ny - p[1] * nz : p[1]; if (ay > .2) v = -v; } else { u = nx > 0 ? -p[2] : p[2]; v = p[1]; }
      if (!uv) { u = u * this.mu + this.du; v = v * this.mv + this.dv; }
      this.vert(p[0], p[1], p[2], nx, ny, nz, u, v, ao ? ao[k] : undefined);
    }
    this.tri(i0, i0 + 1, i0 + 2); this.tri(i0, i0 + 2, i0 + 3); return this;
  }
  // rectángulo en el plano de la fachada
  panel(a0, b0, a1, b1, c = 0, ao, uv) { return this.cuad([a0, b0, c], [a1, b0, c], [a1, b1, c], [a0, b1, c], ao, uv); }
  lamina(a0, b0, a1, b1, c = 0, ao) { return this.panel(a0, b0, a1, b1, c, ao, [0, 0, 1, 0, 1, 1, 0, 1]); }       // textura completa (puertas, letreros)
  caja(a0, b0, c0, a1, b1, c1, caras = TODAS, ao) {
    const x = ao || [1, 1], y = x[0], z = x[1];
    if (caras & FR) this.cuad([a0, b0, c1], [a1, b0, c1], [a1, b1, c1], [a0, b1, c1], [y, y, z, z]);
    if (caras & AT) this.cuad([a1, b0, c0], [a0, b0, c0], [a0, b1, c0], [a1, b1, c0], [y, y, z, z]);
    if (caras & DE) this.cuad([a1, b0, c1], [a1, b0, c0], [a1, b1, c0], [a1, b1, c1], [y, y, z, z]);
    if (caras & IZ) this.cuad([a0, b0, c0], [a0, b0, c1], [a0, b1, c1], [a0, b1, c0], [y, y, z, z]);
    if (caras & AR) this.cuad([a0, b1, c1], [a1, b1, c1], [a1, b1, c0], [a0, b1, c0], [z, z, z, z]);
    if (caras & AB) this.cuad([a0, b0, c0], [a1, b0, c0], [a1, b0, c1], [a0, b0, c1], [y, y, y, y]);
    return this;
  }
  // caras interiores de un vano remetido d metros (sin el fondo)
  nicho(a0, b0, a1, b1, d, c = 0, piso = true) {
    const e = c - d; this.cuad([a0, b0, c], [a0, b0, e], [a0, b1, e], [a0, b1, c], [.8, .6, .6, .8]); this.cuad([a1, b0, e], [a1, b0, c], [a1, b1, c], [a1, b1, e], [.6, .8, .8, .6]); this.cuad([a0, b1, e], [a1, b1, e], [a1, b1, c], [a0, b1, c], [.5, .5, .7, .7]);
    if (piso) this.cuad([a0, b0, c], [a1, b0, c], [a1, b0, e], [a0, b0, e], [.9, .9, .75, .75]); return this;
  }
  // polígono en planta: pts = [a,c, a,c, ...] en sentido antihorario visto desde arriba (con c hacia el observador eso es a→derecha)
  tapa(pts, b, arriba = true, ao) {
    const P = []; for (let i = 0; i < pts.length; i += 2) P.push(new THREE.Vector2(pts[i], -pts[i + 1]));
    const t = THREE.ShapeUtils.triangulateShape(P, []), i0 = this.n;
    for (let i = 0; i < pts.length; i += 2) this.vert(pts[i], b, pts[i + 1], 0, arriba ? 1 : -1, 0, pts[i] * this.mu + this.du, pts[i + 1] * this.mv + this.dv, ao);
    for (const q of t) (giro(P, q) > 0) === arriba ? this.tri(i0 + q[0], i0 + q[1], i0 + q[2]) : this.tri(i0 + q[0], i0 + q[2], i0 + q[1]); return this;
  }
  // figura en el plano de la fachada [[a,b],...] con huecos, extruida de c0 a c1; canto = capa/color opcional para el grosor
  figura(pts, huecos, c0, c1, o = {}) {
    const V = p => new THREE.Vector2(p[0], p[1]); let cont = pts.map(V), hs = (huecos || []).map(h => h.map(V));
    if (THREE.ShapeUtils.area(cont) < 0) { cont.reverse(); } hs.forEach(h => { if (THREE.ShapeUtils.area(h) > 0) h.reverse(); });
    const todo = cont.concat(...hs), t = THREE.ShapeUtils.triangulateShape(cont, hs).map(q => giro(todo, q) > 0 ? q : [q[0], q[2], q[1]]);
    if (o.frente !== false) { const i0 = this.n; for (const p of todo) this.vert(p.x, p.y, c1, 0, 0, 1, p.x * this.mu + this.du, p.y * this.mv + this.dv, o.ao ? o.ao(p.x, p.y) : undefined); for (const q of t) this.tri(i0 + q[0], i0 + q[1], i0 + q[2]); }
    if (o.atras) { const i0 = this.n; for (const p of todo) this.vert(p.x, p.y, c0, 0, 0, -1, p.x * this.mu + this.du, p.y * this.mv + this.dv); for (const q of t) this.tri(i0 + q[0], i0 + q[2], i0 + q[1]); }
    if (o.canto !== false) {
      if (o.cantoPinta) o.cantoPinta(this);
      for (const r of [cont, ...hs]) { let s = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length], l = p.distanceTo(q); if (l < 1e-5) continue; if (!(o.sinBase && Math.abs(p.y - q.y) < 1e-4 && p.y <= o.sinBase)) this.cuad([p.x, p.y, c0], [q.x, q.y, c0], [q.x, q.y, c1], [p.x, p.y, c1].slice(), o.aoCanto ? [o.aoCanto, o.aoCanto, 1, 1] : undefined, [0, s * this.mv, 0, (s + l) * this.mv, (c1 - c0) * this.mu, (s + l) * this.mv, (c1 - c0) * this.mu, s * this.mv]); s += l; } }
    }
    return this;
  }
  // sólido de revolución: perfil [[radio, altura],...] de abajo hacia arriba, centro (a,c)
  torno(perfil, a, c, seg = 12, o = {}) {
    const t0 = o.desde || 0, t1 = o.hasta === undefined ? Math.PI * 2 : o.hasta, rx = o.rx || 1, k = perfil.length, duro = o.duro; let s = 0;
    const rep = o.rep || Math.max(1, Math.round((perfil.reduce((m, p) => Math.max(m, p[0]), 0) * (t1 - t0)) * this.mu));
    for (let i = 0; i < k - 1; i++) {
      const [r0, b0] = perfil[i], [r1, b1] = perfil[i + 1], l = Math.hypot(r1 - r0, b1 - b0); if (l < 1e-6) continue;
      const nr = (b1 - b0) / l, nb = -(r1 - r0) / l; let n0 = [nr, nb], n1 = [nr, nb];
      if (!duro) { const sm = (j, h) => { const A = perfil[j], B = perfil[h]; if (!A || !B) return null; const L = Math.hypot(B[0] - A[0], B[1] - A[1]); return L < 1e-6 ? null : [(B[1] - A[1]) / L, -(B[0] - A[0]) / L]; }; const p = sm(i - 1, i), q = sm(i + 1, i + 2); if (p && p[0] * nr + p[1] * nb > .6) n0 = [p[0] + nr, p[1] + nb]; if (q && q[0] * nr + q[1] * nb > .6) n1 = [q[0] + nr, q[1] + nb]; for (const n of [n0, n1]) { const L = Math.hypot(n[0], n[1]) || 1; n[0] /= L; n[1] /= L; } }
      const i0 = this.n;
      for (let j = 0; j <= seg; j++) {
        const t = t0 + (t1 - t0) * j / seg, x = Math.sin(t), y = Math.cos(t), u = j / seg * rep; let fx = x, fy = y;
        if (o.plano) { const h = Math.PI * 2 / seg; } this.vert(a + x * r0 * rx, b0, c + y * r0, fx * n0[0], n0[1], fy * n0[0], u, s * this.mv, o.ao ? o.ao[0] : undefined); this.vert(a + x * r1 * rx, b1, c + y * r1, fx * n1[0], n1[1], fy * n1[0], u, (s + l) * this.mv, o.ao ? o.ao[1] : undefined);
      }
      for (let j = 0; j < seg; j++) { const q = i0 + j * 2; if (r0 > 1e-4) this.tri(q, q + 2, q + 1); if (r1 > 1e-4) this.tri(q + 1, q + 2, q + 3); } s += l;
    }
    return this;
  }
  // prisma de n lados con caras planas (pilares ochavados, torres): perfil igual que torno
  prismaN(perfil, a, c, lados, giro = 0, rx = 1) {
    for (let i = 0; i < perfil.length - 1; i++) {
      const [r0, b0] = perfil[i], [r1, b1] = perfil[i + 1];
      for (let j = 0; j < lados; j++) {
        const t = giro + j / lados * Math.PI * 2, u = giro + (j + 1) / lados * Math.PI * 2, f = (r, w) => [a + Math.sin(w) * r * rx, c + Math.cos(w) * r], A = f(r0, t), B = f(r0, u), C = f(r1, u), D = f(r1, t), L = Math.hypot(B[0] - A[0], B[1] - A[1]), L1 = Math.hypot(C[0] - D[0], C[1] - D[1]), h = Math.hypot(b1 - b0, r1 - r0);
        if (L < 1e-5 && L1 < 1e-5) continue; const m = Math.max(L, L1) * this.mu / 2, v0 = b0 * this.mv, v1 = v0 + h * this.mv;
        this.cuad([A[0], b0, A[1]], [B[0], b0, B[1]], [C[0], b1, C[1]], [D[0], b1, D[1]], undefined, [-L * this.mu / 2 + m, v0, L * this.mu / 2 + m, v0, L1 * this.mu / 2 + m, v1, -L1 * this.mu / 2 + m, v1]);
      }
    } return this;
  }
  // barra entre dos puntos (radio r0->r1, n lados)
  barra(p, q, r0, n = 4, r1 = r0, tapas = false) {
    const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], L = Math.hypot(dx, dy, dz) || 1, d = [dx / L, dy / L, dz / L]; let x = Math.abs(d[1]) < .9 ? [-d[2], 0, d[0]] : [1, 0, 0]; let l = Math.hypot(...x); x = x.map(v => v / l); const y = [d[1] * x[2] - d[2] * x[1], d[2] * x[0] - d[0] * x[2], d[0] * x[1] - d[1] * x[0]], i0 = this.n;
    const k = Math.max(1, Math.round(6.28 * r0 * this.mu));
    for (let j = 0; j <= n; j++) { const t = j / n * Math.PI * 2 + Math.PI / n, c = Math.cos(t), s = Math.sin(t), nx = x[0] * c + y[0] * s, ny = x[1] * c + y[1] * s, nz = x[2] * c + y[2] * s; this.vert(p[0] + nx * r0, p[1] + ny * r0, p[2] + nz * r0, nx, ny, nz, j / n * k, 0); this.vert(q[0] + nx * r1, q[1] + ny * r1, q[2] + nz * r1, nx, ny, nz, j / n * k, L * this.mv); }
    for (let j = 0; j < n; j++) { const a = i0 + j * 2; this.tri(a, a + 1, a + 2); this.tri(a + 1, a + 3, a + 2); }
    if (tapas) { const a = this.n; for (let j = 0; j < n; j++) { const t = j / n * Math.PI * 2 + Math.PI / n, c = Math.cos(t), s = Math.sin(t); this.vert(q[0] + (x[0] * c + y[0] * s) * r1, q[1] + (x[1] * c + y[1] * s) * r1, q[2] + (x[2] * c + y[2] * s) * r1, ...d, .5 + c * .5, .5 + s * .5); } for (let j = 1; j < n - 1; j++) this.tri(a, a + j + 1, a + j); }
    return this;
  }
  tubo(pts, r, n = 5) { for (let i = 0; i < pts.length - 1; i++) this.barra(pts[i], pts[i + 1], typeof r === 'function' ? r(i / (pts.length - 1)) : r, n, typeof r === 'function' ? r((i + 1) / (pts.length - 1)) : r); return this; }
  geometria() {
    const g = new THREE.BufferGeometry(), n = this.n; if (!n) return null;
    g.setAttribute('position', new THREE.BufferAttribute(this.P.slice(0, n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.N.slice(0, n * 4), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(this.T.slice(0, n * 2), 2));
    g.setAttribute('tinte', new THREE.BufferAttribute(this.C.slice(0, n * 4), 4, true)); g.setAttribute('ext', new THREE.BufferAttribute(this.E.slice(0, n * 4), 4)); g.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(this.I.subarray(0, this.m)) : this.I.slice(0, this.m), 1)); g.computeBoundingSphere(); return g;
  }
}

// curvas útiles para portadas
export function arco(ca, cb, r, t0, t1, n = 12, ry = r) { const p = []; for (let i = 0; i <= n; i++) { const t = t0 + (t1 - t0) * i / n; p.push([ca + Math.cos(t) * r, cb + Math.sin(t) * ry]); } return p; }
export function hueco(a0, b0, a1, bImp, n = 12, ry) { const r = (a1 - a0) / 2; return [[a0, b0], [a1, b0], ...arco((a0 + a1) / 2, bImp, r, 0, Math.PI, n, ry === undefined ? r : ry)]; }   // vano con arco de medio punto o rebajado

// ---- cartas con recorte (hojas, herrería, papel picado) ----
export const HOJA = { ancha: 0, cedro: 1, eucalipto: 2, aguja: 3, sauce: 4, maiz: 5, palma: 6, bugambilia: 7, zacate: 8, flores: 9, picado: 10, herreria: 11, cuelga: 12, rosal: 13, cesped: 14, espiral: 15 };
export class MallaHojas extends Malla {
  tono(color, viento = 0, ao = 1, luz = 0) { const c = hex(color); this.r = c[0]; this.g = c[1]; this.b_ = c[2]; this.capa = Math.min(1, viento) * 255; this.ao = Math.min(1, ao) * 255; this.luz = luz * 255; this.fl = 0; this.noche = 0; return this; }
  // p0..p3 antihorario desde abajo a la izquierda; n = normal opcional; r = [u0,v0,u1,v1] dentro de la celda
  carta(k, p0, p1, p2, p3, n, r, vientoAbajo) {
    const u = (k % 4) / 4, v = 1 - (Math.floor(k / 4) + 1) / 4, q = r || [0, 0, 1, 1], e = .002, U = x => u + e + x * (.25 - 2 * e), V = y => v + e + y * (.25 - 2 * e), i = this.n; let N = n;
    if (!N) { const a = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], b = [p3[0] - p0[0], p3[1] - p0[1], p3[2] - p0[2]]; N = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const l = Math.hypot(...N) || 1; N = N.map(x => x / l); }
    const w = this.capa; if (vientoAbajo !== undefined) this.capa = vientoAbajo * 255; this.vert(...p0, ...N, U(q[0]), V(q[1])); this.vert(...p1, ...N, U(q[2]), V(q[1])); this.capa = w; this.vert(...p2, ...N, U(q[2]), V(q[3])); this.vert(...p3, ...N, U(q[0]), V(q[3])); this.tri(i, i + 1, i + 2); this.tri(i, i + 2, i + 3); return this;
  }
  reja(a0, b0, a1, b1, c, color = '#26262a') { const L = Math.abs(a1 - a0), k = Math.max(1, Math.round(L / 1.9)); this.tono(color); for (let i = 0; i < k; i++) { const x = a0 + (a1 - a0) * i / k, y = a0 + (a1 - a0) * (i + 1) / k; this.carta(HOJA.herreria, [x, b0, c], [y, b0, c], [y, b1, c], [x, b1, c]); } return this; }
}
