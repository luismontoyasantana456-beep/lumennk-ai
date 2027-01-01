// Lectura de los archivos de la ciudad: base (relieve, calles, tren, rutas) y c_X_Z (bloques de 256 m).
// Viajan dentro de PNG de grises (ver herramientas/empaca.py) para que el sitio los entregue como imagenes.
import { lim } from './mate.js';
export const CH = 256, NX = 60, NZ = 38, X0 = -6144, Z0 = -4096, X1 = 9216, Z1 = 5632;
export const RAIZ = new URL('../datos/', import.meta.url).href;

export async function inflar(u8) { const s = new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate')); return new Uint8Array(await new Response(s).arrayBuffer()); }
export class Lector {
  constructor(b) { this.b = b; this.i = 0; }
  u() { const b = this.b; let v = 0, s = 1, c; do { c = b[this.i++]; v += (c & 127) * s; s *= 128; } while (c > 127); return v; }
  z() { const v = this.u(); return v & 1 ? -(v + 1) / 2 : v / 2; }
  t() { const n = this.u(), s = TD.decode(this.b.subarray(this.i, this.i + n)); this.i += n; return s; }
}
const TD = new TextDecoder();
/** Saca los bytes guardados en un PNG de grises de 8 bits sin filtros: une los IDAT, infla y quita el byte de filtro de cada fila. */
export async function desempaca(u8) {
  const v = new DataView(u8.buffer, u8.byteOffset, u8.length), p = []; if (v.getUint32(0) !== 0x89504e47) return u8; let w = 0, h = 0;
  for (let i = 8; i < u8.length;) { const n = v.getUint32(i), t = v.getUint32(i + 4); if (t === 0x49484452) { w = v.getUint32(i + 8); h = v.getUint32(i + 12); } else if (t === 0x49444154) p.push(u8.subarray(i + 8, i + 8 + n)); else if (t === 0x49454e44) break; i += 12 + n; }
  const f = new Uint8Array(await new Response(new Blob(p).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()), o = new Uint8Array(w * h); for (let y = 0; y < h; y++) o.set(f.subarray(y * (w + 1) + 1, (y + 1) * (w + 1)), y * w);
  const n = o[0] + o[1] * 256 + o[2] * 65536 + o[3] * 16777216; return o.slice(4, 4 + n);
}
export async function bajar(url, alBajar) {
  for (let n = 0; ; n++) try {
    const r = await fetch(url); if (!r.ok) throw new Error(r.status + ' ' + url);
    const fin = u => url.endsWith('.png') ? desempaca(u) : u; if (!alBajar || !r.body) return await fin(new Uint8Array(await r.arrayBuffer()));
    const l = r.body.getReader(), p = []; let t = 0; for (;;) { const { done, value } = await l.read(); if (done) break; p.push(value); t += value.length; alBajar(t); }
    const o = new Uint8Array(t); let k = 0; for (const x of p) { o.set(x, k); k += x.length; } return await fin(o);
  } catch (e) { if (n > 3) throw e; await new Promise(r => setTimeout(r, 400 * 2 ** n)); }
}

/** Terreno: malla de 16 m en triangulos; la misma superficie se dibuja y se pisa. */
export class Terreno {
  constructor(alt) { // alt: {w,h,x0,z0,paso,v:Float32Array} con la malla original de 32 m
    this.crudo = alt; const W = this.W = (X1 - X0) / 16 + 1, H = this.H = (Z1 - Z0) / 16 + 1, g = this.g = new Float32Array(W * H);
    const tx = new Float32Array(W * 5), b = f => [(1 - f) ** 3 / 6, (3 * f ** 3 - 6 * f * f + 4) / 6, (-3 * f ** 3 + 3 * f * f + 3 * f + 1) / 6, f ** 3 / 6];
    for (let i = 0; i < W; i++) { const q = (X0 + i * 16 - alt.x0) / alt.paso, k = Math.floor(q); tx[i * 5] = k; tx.set(b(q - k), i * 5 + 1); }
    for (let j = 0; j < H; j++) {
      const q = (Z0 + j * 16 - alt.z0) / alt.paso, k = Math.floor(q), by = b(q - k);
      for (let i = 0; i < W; i++) { const kx = tx[i * 5]; let s = 0; for (let m = 0; m < 4; m++) { const f = lim(k - 1 + m, 0, alt.h - 1) * alt.w; let r = 0; for (let n = 0; n < 4; n++) r += tx[i * 5 + 1 + n] * alt.v[f + lim(kx - 1 + n, 0, alt.w - 1)]; s += r * by[m]; } g[j * W + i] = s; }
    }
  }
  /** altura del terreno natural */
  y(x, z) {
    let a = (x - X0) / 16, b = (z - Z0) / 16; a = lim(a, 0, this.W - 1.0001); b = lim(b, 0, this.H - 1.0001); const i = a | 0, j = b | 0, k = j * this.W + i, g = this.g; a -= i; b -= j;
    return a > b ? g[k] + (g[k + 1] - g[k]) * a + (g[k + this.W + 1] - g[k + 1]) * b : g[k] + (g[k + this.W] - g[k]) * b + (g[k + this.W + 1] - g[k + this.W]) * a;
  }
  /** pendiente suavizada [dy/dx, dy/dz] */
  pend(x, z) { const d = 14; return [(this.y(x + d, z) - this.y(x - d, z)) / (2 * d), (this.y(x, z + d) - this.y(x, z - d)) / (2 * d)]; }
}
function malla16(u8, w, h) { const o = new Int32Array(w * h), n = w * h; for (let j = 0, k = 0; j < h; j++) { let a = 0; for (let i = 0; i < w; i++, k++) { a += (u8[k] | u8[n + k] << 8) << 16 >> 16; o[k] = a; } } return o; }

export async function abrirBase(u8) {
  const n = new DataView(u8.buffer, u8.byteOffset).getUint32(4, true), H = JSON.parse(TD.decode(u8.subarray(8, 8 + n))), S = {};
  await Promise.all(Object.entries(H.s).map(async ([k, [o, l]]) => { S[k] = await inflar(u8.subarray(8 + n + o, 8 + n + o + l)); }));
  const B = { nom: JSON.parse(TD.decode(S.nom)) }; let [w, h, x0, z0, paso, base, esc] = H.alt;
  B.alt = { w, h, x0, z0, paso, v: Float32Array.from(malla16(S.alt, w, h), v => v / esc + base) };
  { const [w, h, x0, z0, paso, base, esc] = H.lej; B.lej = { w, h, x0, z0, paso, v: Float32Array.from(malla16(S.lej, w, h), v => v / esc + base) }; }
  let L = new Lector(S.nod), x = 0, z = 0; B.nx = new Float32Array(L.u()); B.nz = new Float32Array(B.nx.length);
  for (let i = 0; i < B.nx.length; i++) { x += L.z(); z += L.z(); B.nx[i] = x / 16; B.nz[i] = z / 16; }
  L = new Lector(S.cal); const ne = L.u(), E = B.cal = new Array(ne); let a = 0;
  for (let i = 0; i < ne; i++) {
    a += L.z(); const b = a + L.z(), c = L.u(), f = L.u(), e = { i, a, b, c, ow: f & 1, br: f >> 1 & 1, link: f >> 2 & 1, tu: f >> 3 & 1, sup: f >> 4 & 3, hw: L.u() / 16, sw: L.u() / 16, n: L.u(), oa: L.u() / 16, ob: L.u() / 16, sa: -1, sb: -1 };
    if (f >> 6 & 1) e.sa = L.u(); if (f >> 7 & 1) e.sb = L.u();
    const m = L.u(), p = e.p = new Float32Array(m * 2); let x = 0, z = 0, l = 0; for (let j = 0; j < m; j++) { x += L.z(); z += L.z(); p[j * 2] = x / 16; p[j * 2 + 1] = z / 16; if (j) l += Math.hypot(p[j * 2] - p[j * 2 - 2], p[j * 2 + 1] - p[j * 2 - 1]); } e.l = l; E[i] = e;
  }
  L = new Lector(S.rie); B.rie = Array.from({ length: L.u() }, () => { const t = L.u(), m = L.u(), p = new Float32Array(m * 2); let x = 0, z = 0; for (let j = 0; j < m; j++) { x += L.z(); z += L.z(); p[j * 2] = x / 16; p[j * 2 + 1] = z / 16; } return { t, p }; });
  L = new Lector(S.rut); B.rut = Array.from({ length: L.u() }, () => { const li = L.t(), no = L.t(), m = L.u(), r = []; let a = 0; for (let j = 0; j < m; j++) { a += L.z(); r.push(a, L.u()); } return { li, no, r }; });
  for (const k of ['par', 'cru']) { L = new Lector(S[k]); B[k] = Array.from({ length: L.u() }, () => [L.z() / 4, L.z() / 4]); }
  prepararRed(B); return B;
}
/** Adyacencia, retranqueo en cruces e indice espacial de calles por bloque. */
function prepararRed(B) {
  const E = B.cal, n = B.nx.length, ini = new Int32Array(n + 1); for (const e of E) { ini[e.a + 1]++; ini[e.b + 1]++; } for (let i = 0; i < n; i++) ini[i + 1] += ini[i];
  const ady = new Int32Array(ini[n]), q = ini.slice(); for (const e of E) { ady[q[e.a]++] = e.i * 2; ady[q[e.b]++] = e.i * 2 + 1; } B.ini = ini; B.ady = ady;
  const dir = (e, f) => { const p = e.p, m = p.length; let k = f ? m - 4 : 2; const x = f ? p[m - 2] : p[0], z = f ? p[m - 1] : p[1]; let dx = p[k] - x, dz = p[k + 1] - z; if (Math.hypot(dx, dz) < 2 && m > 4) { k = f ? m - 6 : 4; dx = p[k] - x; dz = p[k + 1] - z; } const l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; };
  for (const e of E) { e.da = dir(e, 0); e.db = dir(e, 1); e.ra = e.rb = 0; e.ga = e.gb = 0; }
  for (let v = 0; v < n; v++) for (let i = ini[v]; i < ini[v + 1]; i++) {
    const e = E[ady[i] >> 1], f = ady[i] & 1; if (e.c > 7) continue; const d = f ? e.db : e.da; let r = 0, g = 0;
    for (let j = ini[v]; j < ini[v + 1]; j++) { if (j === i) continue; const o = E[ady[j] >> 1]; if (o.c > 7) continue; g++; const w = ady[j] & 1 ? o.db : o.da, c = d[0] * w[0] + d[1] * w[1], s = Math.abs(d[0] * w[1] - d[1] * w[0]); if (c < -.93) continue; r = Math.max(r, s < .25 ? 9 : Math.min(18, (o.hw + e.hw * Math.max(c, 0)) / s)); }
    if (f) { e.rb = r; e.gb = g; } else { e.ra = r; e.ga = g; }
  }
  const C = B.porBloque = new Map();
  for (const e of E) { const s = new Set(), p = e.p; for (let j = 2; j < p.length; j += 2) { const l = Math.hypot(p[j] - p[j - 2], p[j + 1] - p[j - 1]), k = Math.ceil(l / 40); for (let t = 0; t <= k; t++) { const x = p[j - 2] + (p[j] - p[j - 2]) * t / k, z = p[j - 1] + (p[j + 1] - p[j - 1]) * t / k; for (const a of [-12, 12]) for (const b of [-12, 12]) s.add(Math.floor((x + a - X0) / CH) + 1000 * Math.floor((z + b - Z0) / CH)); } } for (const k of s) { let l = C.get(k); if (!l) C.set(k, l = []); l.push(e); } }
}
/** punto a distancia d sobre la arista: [x,z,dx,dz,altura extra] */
export function sobre(e, d, o = [0, 0, 0, 0, 0]) {
  const p = e.p; let r = lim(d, 0, e.l); for (let j = 2; j < p.length; j += 2) { const dx = p[j] - p[j - 2], dz = p[j + 1] - p[j - 1], l = Math.hypot(dx, dz); if (r <= l || j === p.length - 2) { const t = l ? r / l : 0; o[0] = p[j - 2] + dx * t; o[1] = p[j - 1] + dz * t; o[2] = dx / (l || 1); o[3] = dz / (l || 1); break; } r -= l; } o[4] = extra(e, d); return o;
}
/** altura sobre el terreno a lo largo de una arista (puentes y rampas), suavizada */
export function extra(e, d) { if (!e.oa && !e.ob) return 0; const t = lim(d / e.l); return e.oa + (e.ob - e.oa) * t; }
/** Descompone un bloque ya inflado. Coordenadas locales en metros (x este, z sur). */
export function leerBloque(u8) {
  const L = new Lector(u8), R = { suelo: [], edif: [], bardas: [], arb: [], obj: [], cab: [] }; let n = L.u();
  while (n--) { const m = L.u(), nr = L.u(), alto = !(m < 3 || m === 11 || m === 15), an = []; for (let r = 0; r < nr; r++) { const k = L.u(); if (!k) continue; const p = new Float32Array(k * 2); let x = 0, z = 0; for (let i = 0; i < k; i++) { x += L.z(); z += L.z(); p[i * 2] = x / 32; p[i * 2 + 1] = z / 32; } let f = null; if (alto) { f = u8.subarray(L.i, L.i + k); L.i += k; } an.push({ p, f }); } if (an.length) R.suelo.push({ m, an }); }
  n = L.u();
  while (n--) { const e = { s: L.u(), pisos: L.u(), h: L.u() / 10, cls: L.u() }, k = L.u(), p = e.p = new Float32Array(k * 2); let x = 0, z = 0; for (let i = 0; i < k; i++) { x += L.z(); z += L.z(); p[i * 2] = x / 32; p[i * 2 + 1] = z / 32; } e.f = new Uint8Array(k); for (let i = 0; i < k; i += 3) { const v = L.u(); for (let q = 0; q < 3 && i + q < k; q++) e.f[i + q] = v >> 2 * q & 3; } const t = L.u(); e.let = []; for (let i = t >> 1; i--;) e.let.push({ ed: L.u(), t: L.u() / 63, c: L.u(), n: L.t() }); if (t & 1) e.nom = L.t(); R.edif.push(e); }
  n = L.u(); let x = 0, z = 0; while (n--) { x += L.z(); z += L.z(); const b = [x / 32, z / 32, 0, 0, 0, 0]; x += L.z(); z += L.z(); b[2] = x / 32; b[3] = z / 32; b[4] = L.u(); b[5] = L.u() / 10; R.bardas.push(b); }
  n = L.u(); x = z = 0; while (n--) { x += L.z(); z += L.z(); R.arb.push(x / 4, z / 4, L.u() / 2, L.u()); }
  n = L.u(); x = z = 0; while (n--) { x += L.z(); z += L.z(); R.obj.push([x / 32, z / 32, L.u(), L.u() / 64 * Math.PI * 2]); }
  n = L.u(); while (n--) R.cab.push([L.u(), L.z() / 32, L.z() / 32]); return R;
}
/** Tabla de un archivo de 8x8 bloques: devuelve los 64 tramos comprimidos. */
export function partirArchivo(u8) { const d = new DataView(u8.buffer, u8.byteOffset), o = []; let p = 256; for (let i = 0; i < 64; i++) { const l = d.getUint32(i * 4, true); o.push(l ? u8.subarray(p, p + l) : null); p += l; } return o; }
