// Hilo de trabajo: convierte datos de un bloque en mallas, colisiones, arboles, autos estacionados y letreros.
import { peatonales, despeja } from './pasos.js';
import { abrirBase, Terreno, leerBloque, inflar, CH, X0, Z0, sobre } from './datos.js';
import { Malla, M } from './geo.js';
import { suelo, vialidad, puentes, elev } from './suelo.js';
import { edificio, UTILES } from './edificios.js';
import { mirada } from './fachadas.js';
import { adornos } from './adornos.js';
import { puestos } from './puestos.js';
import { avenidas, cables } from './cableado.js';
import { libraTorres, barda, objeto, semaforos, BANCAS } from './calle.js';
import { pintaLetrero } from './rotulos.js';
import { extrasLugar, arregla } from './lugares.js';
import { jardines } from './jardines.js';
import { azar, hash2 } from './mate.js';
let B, T; const SW = 256, SH = 64; let lz, cx2;
const GR = new Uint8Array(256); GR[M.baranda] = GR[M.reja] = GR[M.malla] = GR[M.hoja] = GR[M.herreria] = 1; GR[M.vial] = 2; for (const k of ['ventana', 'letrero', 'luz', 'vidrio', 'agua', 'vitral', 'reloj', 'trasluz', 'seto', 'mural']) GR[M[k]] = 4; for (let i = 0; i < 16; i++) GR[M.fachada + i] = 4; const NG = 5;

self.onmessage = async ev => {
  const d = ev.data; try {
    if (d.t === 'base') { B = await abrirBase(d.b); T = new Terreno(B.alt); self.postMessage({ t: 'listo' }); }
    else if (d.t === 'bloque') { const t0 = performance.now(), R = leerBloque(await inflar(d.b)), r = bloque(R, d.cx, d.cz, d.lod); r.ms = performance.now() - t0; r.id = d.id; r.t = 'bloque'; r.lod = d.lod; self.postMessage(r, r.tr); }
  } catch (e) { self.postMessage({ t: 'error', id: d.id, m: e.message + '\n' + e.stack }); }
};
export function usarBase(b, t) { B = b; T = t; }

export function bloque(R, cx, cz, lod) {
  const ox = X0 + cx * CH, oz = Z0 + cz * CH; let lo = 1e9; for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) lo = Math.min(lo, T.y(ox + i * 32, oz + j * 32)); const yb = Math.floor(lo), yS = (x, z) => T.y(ox + x, oz + z) + .15 - yb;
  BANCAS.length = 0; arregla(R, ox, oz); if (lod < 2) avenidas(R, B, cx, cz); despeja(R, B, ox, oz); if (lod < 2) libraTorres(R, B, cx, cz, ox, oz); const S = { lod, yb, tr: [] }, m = lod < 2 ? suelo(R, T, cx, cz, yb, lod) : new Malla(4096), niS = m.ni, circ = [], luces = [], cub = [], topes = [], C = { m, T, ox, oz, yb, lod, letreros: [], cub, circ, luces, B, cx, cz, yS, muros: [], muh: [], arb: [], chor: [], cuar: [], mufa: [], tel: lod ? null : [], hilo: [], pue: [], per: lod ? null : [], R, U: UTILES }, sup = superficie(R), idE = mirada(R, sup); m.tel = C.tel;
  for (const e of R.edif) edificio(e, C);
  extrasLugar(C, R);
  if (lod < 2) { puentes(m, B, T, cx, cz, yb, lod, cub); peatonales(m, B, T, cx, cz, yb, lod, cub, circ); const r = azar(cx * 91 + cz * 7); for (const b of R.bardas) barda(m, b, yS, lod, r); R.obj.forEach((o, i) => objeto(m, o, yS, lod, luces, circ, azar(hash2(Math.round((ox + o[0]) * 8), Math.round((oz + o[1]) * 8))))); jardines(C, R); semaforos(m, B, T, cx, cz, yb, ox, oz, circ, lod); }
  if (lod < 2) puestos(C, R, B, cx, cz, idE, sup); if (!lod) adornos(C, R, B, cx, cz, idE);
  if (!lod) { vialidad(m, topes, B, T, cx, cz, yb); rayas(m, R, ox, oz, yb); }
  // ordenar triangulos por grupo (muro, recortado, pintura, suelo, especial) y por celda para descartar lo que no se ve
  const nc = lod ? lod > 1 ? 1 : 2 : 4, NC = nc * nc, tc = CH / nc, id = m.ind, p = m.p, n = m.ni, cub_ = new Int32Array(NG * NC + 1), lla = new Uint8Array(n / 3), caj = new Float32Array(NG * NC * 8); for (let i = 0; i < NG * NC; i++) { caj[i * 8 + 2] = caj[i * 8 + 3] = caj[i * 8 + 4] = 1e9; caj[i * 8 + 5] = caj[i * 8 + 6] = caj[i * 8 + 7] = -1e9; }
  for (let i = 0; i < n; i += 3) { const a = id[i] * 10, b = id[i + 1] * 10, c = id[i + 2] * 10, g = i < niS ? 3 : GR[p[a + 3]], x = (p[a] + p[b] + p[c]) / 192, z = (p[a + 2] + p[b + 2] + p[c + 2]) / 192, k = g * NC + Math.min(nc - 1, Math.max(0, x / tc | 0)) + nc * Math.min(nc - 1, Math.max(0, z / tc | 0)), q = k * 8; lla[i / 3] = k; cub_[k + 1] += 3; for (const v of [a, b, c]) for (let e = 0; e < 3; e++) { const w = p[v + e] / 64; if (w < caj[q + 2 + e]) caj[q + 2 + e] = w; if (w > caj[q + 5 + e]) caj[q + 5 + e] = w; } }
  for (let i = 0; i < NG * NC; i++) { caj[i * 8] = cub_[i]; caj[i * 8 + 1] = cub_[i + 1]; cub_[i + 1] += cub_[i]; } const o = new Uint32Array(n), q = cub_.slice(); for (let i = 0; i < n; i += 3) { const a = q[lla[i / 3]]; q[lla[i / 3]] += 3; o[a] = id[i]; o[a + 1] = id[i + 1]; o[a + 2] = id[i + 2]; }
  let y0 = 1e9, y1 = -1e9; for (let i = 1; i < m.nv * 10; i += 10) { const y = p[i]; if (y < y0) y0 = y; if (y > y1) y1 = y; } S.y0 = y0 / 64; S.y1 = y1 / 64; S.nc = NC; S.caj = caj; S.nv = m.nv; S.v = m.buf.slice(0, m.nv * 20); S.i = m.nv < 65536 ? new Uint16Array(o).buffer : o.buffer; S.i16 = m.nv < 65536; S.tr.push(S.v, S.i, caj.buffer);
  {
    const na = R.arb.length / 4, A = new Float32Array((na + C.arb.length / 5) * 6); for (let i = 0, k = 0; i < R.arb.length; i += 4) { const x = R.arb[i], z = R.arb[i + 1], h = hash2(Math.round((ox + x) * 4), Math.round((oz + z) * 4)); A[k++] = ox + x; A[k++] = T.y(ox + x, oz + z) + .1; A[k++] = oz + z; A[k++] = R.arb[i + 2]; A[k++] = R.arb[i + 3]; A[k++] = (h & 1023) / 1023; if (!lod) circ.push(x, z, .16 + R.arb[i + 2] * .012, 1e3); } for (let i = 0, k = na * 6; i < C.arb.length; i += 5) { const q = C.arb; A[k++] = ox + q[i]; A[k++] = yb + q[i + 4]; A[k++] = oz + q[i + 1]; A[k++] = q[i + 2]; A[k++] = q[i + 3]; A[k++] = (hash2(Math.round(q[i] * 9), Math.round(q[i + 1] * 9)) & 1023) / 1023; if (!lod) circ.push(q[i], q[i + 1], .14, 1e3); } S.arb = A; S.tr.push(A.buffer); if (lod < 2) { S.autos = autos(R, cx, cz, ox, oz); S.luces = new Float32Array(luces); S.tr.push(S.autos.buffer, S.luces.buffer); }
  }
  if (!lod) {
    S.ban = new Float32Array(BANCAS); for (let i = 0; i < S.ban.length; i += 4) { S.ban[i] += ox; S.ban[i + 1] += yb; S.ban[i + 2] += oz; } S.tr.push(S.ban.buffer); S.chor = new Float32Array(C.chor); S.tr.push(S.chor.buffer); S.cuar = C.cuar.map(q => [q[0] + ox, q[1] + yb, q[2] + oz, ...q.slice(3)]); for (const b of R.bardas) { const y = yS((b[0] + b[2]) / 2, (b[1] + b[3]) / 2); C.muh.push(b[0], b[1], b[2], b[3], y - 2, y + b[5]); } S.muh = new Float32Array(C.muh); S.tr.push(S.muh.buffer); S.cab = cables(R, yS, C.mufa, C.hilo); S.tel = new Float32Array(C.tel); for (let i = 0; i < S.tel.length; i += 12) { S.tel[i] += ox; S.tel[i + 1] += yb; S.tel[i + 2] += oz; } S.tr.push(S.tel.buffer); S.pue = new Float32Array(C.pue); S.tr.push(S.pue.buffer); S.per = C.per; for (let i = 0; i < S.per.length; i += 4) { S.per[i] += ox; S.per[i + 1] += yb; S.per[i + 2] += oz; } S.topes = new Float32Array(topes); S.cub = new Float32Array(cub); S.circ = new Float32Array(circ); const sg = []; for (const e of R.edif) { if (e.s === 13 || e.s === 14 || e.abierto) continue; const k = e.f.length; for (let i = 0; i < k; i++) { const j = (i + 1) % k; sg.push(e.p[i * 2], e.p[i * 2 + 1], e.p[j * 2], e.p[j * 2 + 1]); } } for (let i = 0; i < C.muros.length; i++) sg.push(C.muros[i]); S.seg = new Float32Array(sg); S.sup = sup; S.tr.push(S.cab.buffer, S.topes.buffer, S.cub.buffer, S.circ.buffer, S.seg.buffer, S.sup.buffer);
    if (C.letreros.length) { const k = C.letreros.length; lz = lz || (typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(SW, SH) : null); S.let = C.letreros.map(l => l.k); if (lz) { cx2 = cx2 || lz.getContext('2d', { willReadFrequently: true }); const D = [0, 1, 2, 3, 4].map(i => new Uint8Array((SW >> i) * (SH >> i) * 4 * k)); C.letreros.forEach((l, i) => { const W = SH * Math.max(1, l.w / l.h); cx2.setTransform(SW / W, 0, 0, 1, 0, 0); pintaLetrero(cx2, W, SH, l); let a = cx2.getImageData(0, 0, SW, SH).data, w = SW, h = SH; D[0].set(a, i * SW * SH * 4); for (let n = 1; n < 5; n++) { const w2 = w >> 1, h2 = h >> 1, b = new Uint8Array(w2 * h2 * 4); for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) for (let e = 0; e < 4; e++) { const g = (y * 2 * w + x * 2) * 4 + e; b[(y * w2 + x) * 4 + e] = (a[g] + a[g + 4] + a[g + w * 4] + a[g + w * 4 + 4]) / 4; } D[n].set(b, i * b.length); a = b; w = w2; h = h2; } }); S.letD = D; for (const x of D) S.tr.push(x.buffer); } }
  }
  return S;
}
/** mapa de superficie de 0.5 m: material de suelo por celda, para fisica y sonido */
function superficie(R) {
  const N = 512, o = new Uint8Array(N * N).fill(10), xs = []; for (const g of R.suelo) { let a = 1e9, b = -1e9; for (const r of g.an) for (let i = 1; i < r.p.length; i += 2) { a = Math.min(a, r.p[i]); b = Math.max(b, r.p[i]); } for (let j = Math.max(0, Math.floor(a * 2)); j < Math.min(N, Math.ceil(b * 2)); j++) { const z = (j + .5) / 2; xs.length = 0; for (const r of g.an) { const p = r.p, n = p.length; for (let i = 0, k = n - 2; i < n; k = i, i += 2) { const z0 = p[k + 1], z1 = p[i + 1]; if (z0 > z !== z1 > z) xs.push(p[k] + (p[i] - p[k]) * (z - z0) / (z1 - z0)); } } xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) { const u = Math.max(0, Math.ceil(xs[i] * 2 - .5)), v = Math.min(N - 1, Math.floor(xs[i + 1] * 2 - .5)); for (let x = u; x <= v; x++) o[j * N + x] = g.m; } } } return o;
}
/** cajones de un estacionamiento: filas dobles cada 17 m a lo largo de su lado mas largo; x,z al centro, a y c al azar, fin si no hay otro cajon al lado */
function cajones(s) {
  const L = []; L.den = 0; const p = s.an[0].p, n = p.length / 2; let b = null; for (let i = 0; i < n; i++) { const j = (i + 1) % n, l = Math.hypot(p[j * 2] - p[i * 2], p[j * 2 + 1] - p[i * 2 + 1]); if (!b || l > b.l) b = { l, ux: (p[j * 2] - p[i * 2]) / l, uz: (p[j * 2 + 1] - p[i * 2 + 1]) / l, x: p[i * 2], z: p[i * 2 + 1] }; } if (!b || b.l < 8) return L;
  const r = azar(Math.round(b.x * 8 + b.z * 131)), ins = (x, z) => { let k = false; for (const a of s.an) { const p = a.p; for (let i = 0, n = p.length, j = n - 2; i < n; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) k = !k; } return k; }; L.den = .25 + .5 * r(); L.ux = b.ux; L.uz = b.uz;
  for (let f = -9; f < 10; f++) for (const k of [0, 1]) { const v = f * 17 + (k ? 8.6 : 3); let ant = null; for (let u = -90; u < 90; u += 2.7) { const a = r(), c = r(), x = b.x + b.ux * u - b.uz * v, z = b.z + b.uz * u + b.ux * v, t = x >= 1 && z >= 1 && x <= CH - 1 && z <= CH - 1 && [[-1.1, -2.6], [1.1, -2.6], [1.1, 2.6], [-1.1, 2.6]].every(([i, j]) => ins(x + b.ux * i - b.uz * j, z + b.uz * i + b.ux * j)); if (!t) { ant = null; continue; } if (ant) ant.fin = false; L.push(ant = { x, z, a, c, k, fin: true }); } }
  return L;
}
/** rayas blancas que separan los cajones */
function rayas(m, R, ox, oz, yb) {
  for (const s of R.suelo) if (s.m === 11) { const L = cajones(s); if (L.length < 3) continue; const { ux, uz } = L, q = (c, a, b) => { const x = c.x + ux * a - uz * b, z = c.z + uz * a + ux * b; return m.vert(x, T.y(ox + x, oz + z) + .013 - yb, z, 0, 1, 0, a, b); }, raya = (c, a) => { m.usa(M.vial, [226, 224, 214], 128); m.cuad(q(c, a - .055, 2.5), q(c, a + .055, 2.5), q(c, a + .055, -2.5), q(c, a - .055, -2.5)); }; for (const c of L) { raya(c, -1.35); if (c.fin) raya(c, 1.35); } }
}
/** autos estacionados en calles y estacionamientos: [x,y,z,guinada,semilla] */
function autos(R, cx, cz, ox, oz) {
  const o = [], q = [0, 0, 0, 0, 0]; for (const e of B.porBloque.get(cx + 1000 * cz) || []) { if (e.tu || e.oa || e.ob || e.c < 3 || e.c > 5 || e.l < 20 || e.hw < 2.75) continue; const r = azar(e.i * 17 + 3), den = e.c === 3 ? .25 : .46, la = r() < .5 ? 1 : -1; for (const l of e.hw > 3.9 ? [1, -1] : [la]) for (let s = e.ra + 5; s < e.l - e.rb - 5; s += 5.6 + r() * 1.2) { const u = r(), k = r(), j = r(); if (u > den) continue; sobre(e, s, q); const d = e.hw - .98 + (j - .5) * .16, x = q[0] - q[3] * l * d, z = q[1] + q[2] * l * d; if (x < ox || z < oz || x >= ox + CH || z >= oz + CH) continue; const g = e.ow ? 1 : l; o.push(x, T.y(x, z), z, Math.atan2(q[2] * g, -q[3] * g) + (j - .5) * .05, k); } }
  for (const s of R.suelo) if (s.m === 11) { const L = cajones(s); for (const q of L) if (q.a <= L.den) o.push(ox + q.x, T.y(ox + q.x, oz + q.z), oz + q.z, Math.atan2(L.uz, L.ux) + (q.a * 100 % 1 < .5 ? 0 : Math.PI) + (q.c - .5) * .06, q.c); }
  return new Float32Array(o);
}
