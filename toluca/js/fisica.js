// Fisica del juego: altura del suelo, choques contra muros, peaton y vehiculos con suspension, neumaticos y transmision.
import { CH, X0, Z0 } from './datos.js';
import { lim, acerca, suave } from './mate.js';
const C = 16, CL = (x, z) => (Math.floor(z / C) + 4096) * 16384 + Math.floor(x / C) + 4096;
export const AGARRE = { 0: 1, 1: .96, 2: .74, 3: 1, 4: .68, 5: 1, 6: 1, 7: 1, 8: .66, 9: .68, 10: 1, 11: 1, 12: .68, 13: 1, 14: .58, 15: .4, 16: .95, 17: .6, 18: .95, 19: .66, 30: 1 };
export const altoDe = m => m < 3 || m === 11 ? 0 : m === 15 ? -.35 : .15;

export function crearFisica(W) {
  const R = new Map(), F = { celdas: R, W }, TOC = { y: 0, m: 0, d: null };
  const caja = (x0, z0, x1, z1, k, o, t) => { for (let j = Math.floor(z0 / C); j <= Math.floor(z1 / C); j++) for (let i = Math.floor(x0 / C); i <= Math.floor(x1 / C); i++) { const q = (j + 4096) * 16384 + i + 4096; let c = R.get(q); if (!c) R.set(q, c = { s: [], c: [], d: [], t: [] }); c[t].push(o); k.add(q); } };
  const meter = b => { // pasa los choques del bloque a celdas de 16 m del mundo
    const f = b.fis, k = b.cel = new Set(), x = b.x, z = b.z, y = f.yb; for (let i = 0; i < f.seg.length; i += 4) { const o = [f.seg[i] + x, f.seg[i + 1] + z, f.seg[i + 2] + x, f.seg[i + 3] + z, -1e9, 1e9, b.k]; caja(Math.min(o[0], o[2]), Math.min(o[1], o[3]), Math.max(o[0], o[2]), Math.max(o[1], o[3]), k, o, 's'); }
    for (let i = 0; i < f.muh.length; i += 6) { const m = f.muh, o = [m[i] + x, m[i + 1] + z, m[i + 2] + x, m[i + 3] + z, m[i + 4] + y - .2, m[i + 5] + y, b.k]; caja(Math.min(o[0], o[2]), Math.min(o[1], o[3]), Math.max(o[0], o[2]), Math.max(o[1], o[3]), k, o, 's'); }
    for (let i = 0; i < f.circ.length; i += 4) { const o = [f.circ[i] + x, f.circ[i + 1] + z, f.circ[i + 2], f.circ[i + 3] + y, b.k]; caja(o[0] - o[2], o[1] - o[2], o[0] + o[2], o[1] + o[2], k, o, 'c'); }
    for (let i = 0; i < f.cub.length; i += 7) { const q = f.cub, o = [q[i], q[i + 1], q[i + 2], q[i + 3], q[i + 4], q[i + 5], q[i + 6], b.k, 0], h = o[6]; o[8] = (o[3] - o[0]) ** 2 + (o[5] - o[2]) ** 2; caja(Math.min(o[0], o[3]) - h, Math.min(o[2], o[5]) - h, Math.max(o[0], o[3]) + h, Math.max(o[2], o[5]) + h, k, o, 'd'); }
    for (let i = 0; i < f.topes.length; i += 6) { const t = f.topes, o = [t[i], t[i + 1], t[i + 2], t[i + 3], t[i + 4], t[i + 5], b.k], h = o[4] + .7; caja(o[0] - h, o[1] - h, o[0] + h, o[1] + h, k, o, 't'); }
  }, sacar = b => { if (!b.cel) return; for (const q of b.cel) { const c = R.get(q); if (!c) continue; c.s = c.s.filter(o => o[6] !== b.k); c.c = c.c.filter(o => o[4] !== b.k); c.d = c.d.filter(o => o[7] !== b.k); c.t = c.t.filter(o => o[6] !== b.k); if (!c.s.length && !c.c.length && !c.d.length && !c.t.length) R.delete(q); } b.cel = null; };
  const s0 = W.alSubir, q0 = W.alSoltar; W.alSubir = (b, S) => { if (s0) s0(b, S); if (S.lod === 0) { sacar(b); meter(b); } }; W.alSoltar = (b, S) => { if (q0) q0(b, S); if (S.lod === 0) sacar(b); };
  const celda = (x, z) => R.get(CL(x, z));
  /** hay datos finos de choque en este punto */
  F.listo = (x, z) => { const b = W.bloques.get(Math.floor((x - X0) / CH) + 1000 * Math.floor((z - Z0) / CH)); return !!(b && b.fis); };
  F.tipo = (x, z) => { const i = Math.floor((x - X0) / CH), j = Math.floor((z - Z0) / CH), b = W.bloques.get(i + 1000 * j); return b && b.fis ? b.fis.sup[Math.floor((z - b.z) * 2) * 512 + Math.floor((x - b.x) * 2)] : 10; };
  /** altura pisable en x,z sin pasar de yMax. Devuelve {y,m,d} (d: puente o piso elevado) */
  F.suelo = (x, z, yMax = 1e9, o = TOC) => {
    const m = F.tipo(x, z), c = celda(x, z); let y = W.T.y(x, z) + altoDe(m), k = null; if (c) { for (const q of c.d) { const dx = q[3] - q[0], dz = q[5] - q[2], t = q[8] ? ((x - q[0]) * dx + (z - q[2]) * dz) / q[8] : 0; if (t < -.004 || t > 1.004) continue; const ex = x - q[0] - dx * t, ez = z - q[2] - dz * t; if (ex * ex + ez * ez > q[6] * q[6]) continue; const h = q[1] + (q[4] - q[1]) * t; if (h > y && h <= yMax) { y = h; k = q; } } if (!k) for (const t of c.t) { const dx = x - t[0], dz = z - t[1], s = Math.abs(dx * t[2] + dz * t[3]); if (s < .62 && Math.abs(dz * t[2] - dx * t[3]) < t[4]) y += t[5] * (s < .15 ? 1 : suave(.62, .12, s)); } }
    o.y = y; o.m = k ? 30 : m; o.d = k; return o;
  };
  /** recorre contactos de un circulo; fn(nx,nz,penetracion,px,pz) */
  F.toca = (x, z, r, y0, y1, fn) => {
    for (let j = Math.floor((z - r) / C); j <= Math.floor((z + r) / C); j++) for (let i = Math.floor((x - r) / C); i <= Math.floor((x + r) / C); i++) { const c = R.get((j + 4096) * 16384 + i + 4096); if (!c) continue;
      for (const s of c.s) { if (y0 > s[5] || y1 < s[4]) continue; const dx = s[2] - s[0], dz = s[3] - s[1], l = dx * dx + dz * dz; if (l < 1e-6) continue; const t = lim(((x - s[0]) * dx + (z - s[1]) * dz) / l), ex = x - s[0] - dx * t, ez = z - s[1] - dz * t, d = ex * ex + ez * ez; if (d >= r * r) continue; const q = Math.sqrt(d); if (q > 1e-4) fn(ex / q, ez / q, r - q, x - ex, z - ez); else { const h = Math.sqrt(l); fn(-dz / h, dx / h, r, x, z); } }
      for (const s of c.c) { if (y0 > s[3] - .1) continue; const ex = x - s[0], ez = z - s[1], d = ex * ex + ez * ez, k = r + s[2]; if (d >= k * k) continue; const q = Math.sqrt(d) || 1e-3; fn(ex / q, ez / q, k - q, s[0] + ex / q * s[2], s[1] + ez / q * s[2]); } }
  };
  /** primer muro entre dos puntos: fraccion 0..1 */
  F.rayo = (x0, z0, x1, z1, y) => {
    let m = 1; const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(L / 6)), v = new Set(); for (let i = 0; i <= n; i++) { const q = CL(x0 + dx * i / n, z0 + dz * i / n); if (v.has(q)) continue; v.add(q); const c = R.get(q); if (!c) continue; for (const s of c.s) { if (y > s[5] || y < s[4]) continue; const ex = s[2] - s[0], ez = s[3] - s[1], D = dx * ez - dz * ex; if (Math.abs(D) < 1e-9) continue; const t = ((s[0] - x0) * ez - (s[1] - z0) * ex) / D, u = ((s[0] - x0) * dz - (s[1] - z0) * dx) / D; if (t > 0 && t < m && u >= 0 && u <= 1) m = t; } } return m;
  };
  return F;
}

// ---------- peaton
export function crearPeaton(F) {
  const P = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, v1: 2.1, v2: 6.3, r: .27, h: 1.72, ojo: 1.62, suelo: true, m: 3, paso: 0, vel: 0, agua: false, cayo: 0 }, o = { y: 0, m: 0, d: null };
  P.pon = (x, z, y) => { P.x = x; P.z = z; P.vx = P.vy = P.vz = 0; P.y = F.suelo(x, z, y ?? F.W.T.y(x, z) + 1.5, o).y; };
  /** ix,iz: direccion deseada en el mundo (largo 0..1) */
  P.mover = (dt, ix, iz, rapido, salta, cuerpos) => {
    const v = rapido ? P.v2 : P.v1, k = P.suelo ? (ix || iz ? 9 : 12) : 1.5; P.vx = acerca(P.vx, ix * v, k, dt); P.vz = acerca(P.vz, iz * v, k, dt); if (salta && P.suelo) { P.vy = 4.3; P.suelo = false; P.salto = true; } const n = Math.max(1, Math.ceil(Math.hypot(P.vx, P.vz) * dt / .12)), h = dt / n;
    for (let i = 0; i < n; i++) { P.x += P.vx * h; P.z += P.vz * h; for (let q = 0; q < 3; q++) { let px = 0, pz = 0, mx = 0; F.toca(P.x, P.z, P.r, P.y + .35, P.y + P.h, (nx, nz, d) => { if (d > mx) { mx = d; px = nx; pz = nz; } }); if (!mx) break; P.x += px * (mx + 1e-3); P.z += pz * (mx + 1e-3); const c = P.vx * px + P.vz * pz; if (c < 0) { P.vx -= px * c; P.vz -= pz * c; } } }
    if (cuerpos) for (const B of cuerpos) { // coches y camiones: empujan al peaton
      const dx = P.x - B.x, dz = P.z - B.z, L = B.D.L / 2 + 1; if (dx * dx + dz * dz > L * L || P.y > B.y + B.D.H * .92 || P.y + P.h < B.y) continue; const s = Math.sin(B.yaw), c = -Math.cos(B.yaw), lo = dx * s + dz * c, la = dx * -c + dz * s, pe = B.D.L / 2 + P.r - Math.abs(lo), pa = B.D.W / 2 + P.r - Math.abs(la); if (pe <= 0 || pa <= 0) continue; const e = pa < pe, g = e ? Math.sign(la) || 1 : Math.sign(lo) || 1, nx = e ? -c * g : s * g, nz = e ? s * g : c * g, d = e ? pa : pe; P.x += nx * d; P.z += nz * d; const vn = (P.vx - (B.vx || 0)) * nx + (P.vz - (B.vz || 0)) * nz; if (vn < 0) { P.vx -= nx * vn; P.vz -= nz * vn; if (vn < -4) { P.vy = Math.min(4, -vn * .35); P.suelo = false; P.golpe = -vn; } }
    }
    F.suelo(P.x, P.z, P.y + .62, o); P.cayo = 0; if (P.suelo && P.vy <= 0 && o.y > P.y - .55) { P.y = o.y > P.y ? Math.min(o.y, P.y + Math.max(3.4, Math.hypot(P.vx, P.vz) * 1.1) * dt) : Math.max(o.y, P.y - Math.max(4, Math.hypot(P.vx, P.vz) * 1.4) * dt); P.vy = 0; } else { P.vy -= 9.78 * dt; P.y += P.vy * dt; P.suelo = false; if (P.y <= o.y) { P.cayo = -P.vy; P.y = o.y; P.vy = 0; P.suelo = true; } }
    P.m = o.m; P.agua = o.m === 15; P.vel = Math.hypot(P.vx, P.vz); if (P.suelo && !P.pies) P.paso += P.vel * dt / (rapido ? 1.18 : .74); return P;
  };
  return P;
}

// ---------- vehiculos
const BASE = { m: 1120, P: 78e3, vmax: 46, g: .98, dir: .62, cg: .52, cd: .68, sus: 9.6, am: .34, rel: [3.6, 2.05, 1.38, 1.03, .82], fin: 3.9 };
export const FICHAS = {
  tsuru: { m: 1010, P: 78e3, vmax: 48 }, taxi: { m: 1030, P: 78e3, vmax: 46 }, taxi2: { m: 1130, P: 80e3, vmax: 47 }, sedan: { m: 1240, P: 98e3, vmax: 53, g: 1.03 }, hatch: { m: 1060, P: 74e3, vmax: 46 }, suv: { m: 1560, P: 122e3, vmax: 51, cg: .68, sus: 8.6 }, pickup: { m: 1720, P: 128e3, vmax: 48, cg: .7, sus: 8.4, g: .9 }, combi: { m: 1520, P: 72e3, vmax: 37, cg: .78, sus: 8, g: .86 }, vocho: { m: 830, P: 36e3, vmax: 35, g: .88, sus: 8.8, rel: [3.8, 2.06, 1.26, .88], fin: 4.1 },
  grande: { m: 11800, P: 176e3, vmax: 27, g: .78, dir: .7, cg: 1.12, cd: 4.2, sus: 7.2, am: .3, rel: [6.9, 4.1, 2.45, 1.52, 1], fin: 4.9 }, midi: { m: 8200, P: 142e3, vmax: 28, g: .8, dir: .7, cg: 1.02, cd: 3.7, sus: 7.4, am: .3, rel: [6.5, 3.9, 2.4, 1.5, 1], fin: 4.7 },
};
const pac = a => Math.sin(1.42 * Math.atan(9.2 * a));

/** cuerpo rigido de un vehiculo. v: entrada de dibujo; D: medidas del modelo */
export function crearAuto(F, v, D, modelo) {
  const f = { ...BASE, ...(FICHAS[modelo] || {}) }, A = { v, D, f, x: v.x, z: v.z, y: v.y, yaw: Math.atan2(-v.b[0], v.b[2]), vx: 0, vz: 0, w: 0, vy: 0, pi: 0, vpi: 0, ro: 0, vro: 0, dir: 0, u: 0, lat: 0, marcha: 1, rpm: 800, acel: 0, freno: 0, der: 0, golpe: 0, gx: 0, gz: 0, aire: 0, m: 0, sup: [0, 0, 0, 0], ga: [0, 0, 0, 0], giro: v.giro ? [...v.giro] : [0, 0, 0, 0], listo: false, tc: 0, atras: false, km: 0 }, o = { y: 0, m: 0, d: null }, I = f.m * (D.L * D.L + D.W * D.W) / 12 * 1.05, a = D.e1, b = -D.e2, wb = a + b, ky = (D.L * .29) ** 2, kx = (D.W * .42) ** 2, R = D.W / 2 * .96, nc = Math.max(3, Math.ceil((D.L - 2 * R) / (R * 1.1)) + 1);
  A.centros = Array.from({ length: nc }, (_, i) => -D.L / 2 + R + (D.L - 2 * R) * i / (nc - 1)); A.R = R; const rue = [[-D.via, a], [D.via, a], [-D.via, -b], [D.via, -b]];
  const impulso = (nx, nz, px, pz, e = .12, mu = .35) => { const rx = px - A.x, rz = pz - A.z, vx = A.vx - A.w * rz, vz = A.vz + A.w * rx, vn = vx * nx + vz * nz; if (vn >= 0) return 0; const c = rx * nz - rz * nx, j = -(1 + e) * vn / (1 / f.m + c * c / I), tx = -nz, tz = nx, vt = vx * tx + vz * tz, ct = rx * tz - rz * tx, jt = lim(-vt / (1 / f.m + ct * ct / I), -mu * j, mu * j); A.vx += (nx * j + tx * jt) / f.m; A.vz += (nz * j + tz * jt) / f.m; A.w += (c * j + ct * jt) / I; A.golpe = Math.max(A.golpe, -vn); A.gx = px; A.gz = pz; return j; }; A.impulso = impulso; A.I = I;
  /** acel, freno 0..1, giro -1..1, mano 0/1 */
  A.paso = (dt, c, otros, moj = 0) => {
    const n = Math.max(1, Math.ceil(dt / .0084)), h = dt / n; A.golpe = 0; A.acel = acerca(A.acel, c.acel, 7, dt); for (let i = 0; i < n; i++) sub(h, c, moj); // choques
    for (let q = 0; q < 3; q++) { const s = Math.sin(A.yaw), k = -Math.cos(A.yaw); let t = false; for (const e of A.centros) { const x = A.x + s * e, z = A.z + k * e; let mx = 0, nx = 0, nz = 0, px = 0, pz = 0; F.toca(x, z, R, A.y + .32, A.y + D.H * .8, (a, b, d, u, w) => { if (d > mx) { mx = d; nx = a; nz = b; px = u; pz = w; } }); if (mx > 0) { A.x += nx * (mx + .002); A.z += nz * (mx + .002); impulso(nx, nz, px, pz); t = true; } } if (!t) break; }
    if (otros) for (const B of otros) { if (B === A || B.v === v) continue; const dx = B.x - A.x, dz = B.z - A.z, L = D.L / 2 + B.D.L / 2 + 1; if (dx * dx + dz * dz > L * L || Math.abs(B.y - A.y) > 2.6) continue; const s = Math.sin(A.yaw), k = -Math.cos(A.yaw), s2 = Math.sin(B.yaw), k2 = -Math.cos(B.yaw); let mx = 0, nx, nz, px, pz; for (const e of A.centros) for (const g of B.centros) { const x = A.x + s * e, z = A.z + k * e, X = B.x + s2 * g, Z = B.z + k2 * g, ex = x - X, ez = z - Z, q = Math.hypot(ex, ez) || 1e-3, p = R + B.R - q; if (p > mx) { mx = p; nx = ex / q; nz = ez / q; px = X + nx * B.R; pz = Z + nz * B.R; } } if (mx > 0) { const mB = B.f ? B.f.m : 1100, t = mB / (mB + f.m); A.x += nx * mx * t; A.z += nz * mx * t; B.x -= nx * mx * (1 - t); B.z -= nz * mx * (1 - t); const rx = px - A.x, rz = pz - A.z, qx = px - B.x, qz = pz - B.z, vx = A.vx - A.w * rz - (B.vx - B.w * qz), vz = A.vz + A.w * rx - (B.vz + B.w * qx), vn = vx * nx + vz * nz; if (vn < 0) { const c1 = rx * nz - rz * nx, c2 = qx * nz - qz * nx, IB = B.I || mB * 2.2, j = -1.14 * vn / (1 / f.m + 1 / mB + c1 * c1 / I + c2 * c2 / IB); A.vx += nx * j / f.m; A.vz += nz * j / f.m; A.w += c1 * j / I; B.vx -= nx * j / mB; B.vz -= nz * j / mB; B.w -= c2 * j / IB; A.golpe = Math.max(A.golpe, -vn); A.gx = px; A.gz = pz; if (B.alGolpe) B.alGolpe(-vn); } } }
    vestir(dt); return A;
  };
  const sub = (h, c, moj) => {
    const s = Math.sin(A.yaw), k = -Math.cos(A.yaw), u = A.vx * s + A.vz * k, l = A.vx * -k + A.vz * s, au = Math.abs(u); A.u = u; A.lat = l; // suelo bajo cada rueda
    let na = 0, mu = 0, sc = 0, fh = 0, fp = 0, fr = 0; for (let i = 0; i < 4; i++) { const [rx, rf] = rue[i], x = A.x + s * rf - k * rx, z = A.z + k * rf + s * rx; F.suelo(x, z, A.y + .7 + Math.abs(A.pi) * 3, o); let g = o.y; if (!A.listo) A.ga[i] = g; else { const d = g - A.ga[i], t = (2.2 + au * .55) * h; g = A.ga[i] + lim(d, -3 * t - .2, t); } const vg = (g - A.ga[i]) / h; A.ga[i] = g; A.sup[i] = o.m; const pl = A.y + rf * Math.sin(A.pi) - rx * Math.sin(A.ro), vp = A.vy + rf * A.vpi - rx * A.vro, x0 = g - pl, q = lim(x0, -.16, .2); let fz = 9.81 / 4; if (x0 < -.16) fz = 0; else { fz += f.sus * f.sus / 4 * q + 2 * f.am * f.sus / 4 * lim(vg - vp, -6, 6); if (x0 > .1) fz += (x0 - .1) * 620; if (fz < 0) fz = 0; na++; mu += (AGARRE[o.m] || .8) * fz; sc += fz; } fh += fz; fp += fz * rf; fr += fz * -rx; }
    if (!A.listo) { A.y = (A.ga[0] + A.ga[1] + A.ga[2] + A.ga[3]) / 4 + 0; A.pi = Math.atan2((A.ga[0] + A.ga[1] - A.ga[2] - A.ga[3]) / 2, wb); A.ro = Math.atan2((A.ga[0] + A.ga[2] - A.ga[1] - A.ga[3]) / 2, D.via * 2); A.listo = true; fh = 9.81; fp = fr = 0; }
    A.aire = na ? 0 : A.aire + h; mu = sc ? mu / sc * f.g * (1 - .3 * moj) : 0; // traccion
    const sig = u < -.15 ? -1 : 1; let F1 = 0; const ac = A.acel, P0 = f.P; if (c.reversa) { const t = Math.min(f.m * 4.2 * mu, P0 * .5 / Math.max(au, 2)); F1 = u > -7.5 ? -t * ac : 0; } else { const t = Math.min(f.m * (D.bus ? 2.3 : 5.4) * Math.max(mu, .2), P0 * .64 / Math.max(au, 1.5)) * lim((f.vmax - au) / 3 + .04); F1 = t * ac; } const fb = (c.freno * .96 + (c.mano ? .35 : 0)) * mu * f.m * 9.81, arr = .47 * f.cd * u * au + sig * Math.min(au * 400, f.m * 9.81 * (A.sup[2] === 2 || A.sup[2] === 9 || A.sup[2] === 8 || A.sup[2] === 14 ? .045 : .013)) + (ac < .05 && !c.reversa ? f.m * .5 * sig * lim(au / 3) : 0); let Fx = (na ? F1 : 0) - arr; const fr2 = Math.min(fb, f.m * au / h * .9); Fx -= sig * fr2 * (na ? 1 : 0);
    const pend = -9.81 * f.m * Math.sin(A.pi) * (na ? 1 : 0); Fx += pend; if (!ac && au < .25 && Math.abs(pend) < f.m * 2.2) { Fx = -u * f.m / h * .5; } // neumaticos
    const dm = f.dir / (1 + (au / 15) ** 2 * 1.05), vd = 2.7 / (1 + au * .035); A.dir += lim(c.giro * dm - A.dir, -vd * h, vd * h); const Nf = f.m * 9.81 * (b / wb) - Fx * f.cg / wb * .5, Nr = f.m * 9.81 * (a / wb) + Fx * f.cg / wb * .5, den = Math.max(au, 1.6), af = Math.atan2(l + A.w * a, den) - A.dir * sig, ar = Math.atan2(l - A.w * b, den), use = Math.min(.96, Math.abs(F1) / (mu * Nr + 1)), fb2 = lim(fr2 / (mu * f.m * 9.81 + 1)), Gf = mu * Nf * Math.sqrt(1 - .6 * fb2 * fb2), Gr = mu * Nr * Math.sqrt(1 - .5 * use * use - .3 * fb2 * fb2) * (c.mano ? .42 : 1.04), Ff = -pac(af) * Gf, Fr = -pac(ar) * Gr; A.der = lim(Math.abs(ar) * 2.4 - .25, 0, 1) * lim(au / 6) + (c.freno > .85 && au > 6 ? .6 : 0) + (c.mano && au > 4 ? .5 : 0) + (use > .9 && au < 5 && ac > .9 && !D.bus ? .35 : 0);
    const cd = Math.cos(A.dir), sd = Math.sin(A.dir); let fu = Fx - Math.abs(Ff * sd) * sig * .5, fl = Ff * cd + Fr, tq = a * Ff * cd - b * Fr; if (!na) { fl = tq = 0; } A.vx += (s * fu - k * fl) / f.m * h; A.vz += (k * fu + s * fl) / f.m * h; A.w += tq / I * h; if (na) { const q = suave(4.2, 1, au); if (q > 0) { const wk = u * Math.tan(A.dir) / wb, lk = wk * b; A.w += (wk - A.w) * q * Math.min(1, h * 26); const l2 = A.vx * -k + A.vz * s, dl = (lk - l2) * q * Math.min(1, h * 26); A.vx += -k * dl; A.vz += s * dl; } } A.w *= 1 - .25 * h; A.x += A.vx * h; A.z += A.vz * h; A.yaw += A.w * h; A.km += au * h / 1000;
    // cabeceo, balanceo y altura
    const axl = (fu - pend) / f.m, al = fl / f.m; A.vy += (fh - 9.81) * h; A.vpi += (fp + axl * f.cg * .75) / ky * h; A.vro += (fr - al * f.cg * .75) / kx * h; if (!na) { A.vpi *= 1 - .6 * h; A.vro *= 1 - .6 * h; } A.y += A.vy * h; A.pi = lim(A.pi + A.vpi * h, -.75, .75); A.ro = lim(A.ro + A.vro * h, -.6, .6); const mn = Math.min(...A.ga); if (A.y < mn - .3) { A.y = mn - .3; A.vy = Math.max(A.vy, 0); }
    const rr = u / D.Rw; for (let i = 0; i < 4; i++) A.giro[i] += (i > 1 && c.mano ? 0 : rr * (i > 1 && use > .9 && au < 6 ? 1.8 : 1)) * h; // caja automatica
    const r = f.rel; if (c.reversa) { A.marcha = 0; A.rpm = 850 + au / D.Rw * 3.4 * f.fin * 9.55; } else { if (A.marcha < 1) A.marcha = 1; const g = r[A.marcha - 1]; A.rpm = au / D.Rw * g * f.fin * 9.55; A.tc -= h; const hi = D.bus ? 2050 : 3000 + 2300 * ac, lo = D.bus ? 1050 : 1450 + 900 * ac; if (A.tc <= 0) { if (A.rpm > hi && A.marcha < r.length) { A.marcha++; A.tc = D.bus ? .7 : .45; } else if (A.rpm < lo && A.marcha > 1) { A.marcha--; A.tc = .4; } } } const rl = D.bus ? 620 : 820; A.rpm = Math.max(rl + ac * (D.bus ? 500 : 1100) * suave(3, 0, au), A.rpm);
  };
  const vestir = dt => { const cy = Math.cos(A.yaw), sy = Math.sin(A.yaw), cp = Math.cos(A.pi), sp = Math.sin(A.pi), fx = [sy * cp, sp, -cy * cp], cr = Math.cos(A.ro), sr = Math.sin(A.ro), r0 = [cy, 0, sy], u0 = [r0[1] * -fx[2] - r0[2] * -fx[1], r0[2] * -fx[0] - r0[0] * -fx[2], r0[0] * -fx[1] - r0[1] * -fx[0]], n = i => r0[i] * cr - u0[i] * sr, r = [n(0), n(1), n(2)], b = [-fx[0], -fx[1], -fx[2]], u = [b[1] * r[2] - b[2] * r[1], b[2] * r[0] - b[0] * r[2], b[0] * r[1] - b[1] * r[0]]; v.a = { x: v.x, y: v.y, z: v.z, r: v.r, u: v.u, b: v.b }; v.x = A.x; v.y = A.y; v.z = A.z; v.r = r; v.u = u; v.b = b; v.dir = A.dir; v.giroA = v.giro; v.giro = [...A.giro]; v.vel = A.u; v.sus = A.ga.map((g, i) => lim(g - (A.y + rue[i][1] * sp - rue[i][0] * sr), -.13, .12)); };
  A.vestir = vestir; A.listo = false; return A;
}
