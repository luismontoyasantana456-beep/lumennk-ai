// Matematica minima: matrices 4x4 por columnas, vectores y ruido determinista.
export const PI = Math.PI, TAU = PI * 2, lim = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mezcla = (a, b, t) => a + (b - a) * t;
export const suave = (a, b, x) => { x = lim((x - a) / (b - a)); return x * x * (3 - 2 * x); };
/** avanza de a hacia b sin pasarse de s */
export const hacia = (a, b, s) => a < b ? Math.min(b, a + s) : Math.max(b, a - s);
export const acerca = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
export const angDif = (a, b) => { let d = (b - a) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; return d; };
export const m4 = () => { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; };
export function mul(a, b, o = new Float32Array(16)) {
  const r = o === a || o === b ? new Float32Array(16) : o;
  for (let c = 0; c < 4; c++) for (let f = 0; f < 4; f++) r[c * 4 + f] = a[f] * b[c * 4] + a[4 + f] * b[c * 4 + 1] + a[8 + f] * b[c * 4 + 2] + a[12 + f] * b[c * 4 + 3];
  if (r !== o) o.set(r); return o;
}
export function inversa(m, o = new Float32Array(16)) {
  const [a, b, c, d, e, f, g, h, i, j, k, l, n, p, q, r] = m, A = a * f - b * e, B = a * g - c * e, C = a * h - d * e, D = b * g - c * f, E = b * h - d * f, F = c * h - d * g;
  const G = i * p - j * n, H = i * q - k * n, I = i * r - l * n, J = j * q - k * p, K = j * r - l * p, L = k * r - l * q; let t = A * L - B * K + C * J + D * I - E * H + F * G; t = t ? 1 / t : 0;
  o[0] = (f * L - g * K + h * J) * t; o[1] = (c * K - b * L - d * J) * t; o[2] = (p * F - q * E + r * D) * t; o[3] = (k * E - j * F - l * D) * t;
  o[4] = (g * I - e * L - h * H) * t; o[5] = (a * L - c * I + d * H) * t; o[6] = (q * C - n * F - r * B) * t; o[7] = (i * F - k * C + l * B) * t;
  o[8] = (e * K - f * I + h * G) * t; o[9] = (b * I - a * K - d * G) * t; o[10] = (n * E - p * C + r * A) * t; o[11] = (j * C - i * E - l * A) * t;
  o[12] = (f * H - e * J - g * G) * t; o[13] = (a * J - b * H + c * G) * t; o[14] = (p * B - n * D - q * A) * t; o[15] = (i * D - j * B + k * A) * t; return o;
}
/** Proyeccion infinita; con rz la profundidad es cerca/z (1 cerca, 0 lejos). */
export function perspectiva(fovY, asp, cerca, rz) {
  const f = 1 / Math.tan(fovY / 2), m = new Float32Array(16); m[0] = f / asp; m[5] = f; m[11] = -1;
  if (rz) m[14] = cerca; else { m[10] = -1; m[14] = -2 * cerca; } return m;
}
export function orto(l, r, b, t, n, f, rz) {
  const m = new Float32Array(16); m[0] = 2 / (r - l); m[5] = 2 / (t - b); m[12] = -(r + l) / (r - l); m[13] = -(t + b) / (t - b); m[15] = 1;
  if (rz) { m[10] = -1 / (f - n); m[14] = -n / (f - n); } else { m[10] = -2 / (f - n); m[14] = -(f + n) / (f - n); } return m;
}
/** Vista sin traslacion a partir de guinada/cabeceo/alabeo. Mira a -Z con guinada 0 (norte). */
export function vistaDe(yaw, pit, rol = 0) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pit), sp = Math.sin(pit), d = [sy * cp, sp, -cy * cp]; let r = [cy, 0, sy], u = [-sy * sp, cp, cy * sp];
  if (rol) { const c = Math.cos(rol), s = Math.sin(rol), r2 = r.map((v, i) => v * c + u[i] * s); u = u.map((v, i) => v * c - r[i] * s); r = r2; }
  return { m: new Float32Array([r[0], u[0], -d[0], 0, r[1], u[1], -d[1], 0, r[2], u[2], -d[2], 0, 0, 0, 0, 1]), r, u, d };
}
export const norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); }, punto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
/** Generador pseudoaleatorio con semilla (mulberry32). */
export function azar(s) { s |= 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const hash2 = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return (h ^ h >>> 16) >>> 0; };
/** Seis planos del frustum de una matriz vista-proyeccion (para descartar bloques). */
export function planos(m, rz) {
  const p = [], f = (a, s) => { const v = [m[3] + s * m[a], m[7] + s * m[4 + a], m[11] + s * m[8 + a], m[15] + s * m[12 + a]], l = Math.hypot(v[0], v[1], v[2]) || 1; p.push(v.map(x => x / l)); };
  f(0, 1); f(0, -1); f(1, 1); f(1, -1); if (!rz) f(2, 1); return p;
}
export function cajaVisible(P, x0, y0, z0, x1, y1, z1) {
  for (const p of P) if (p[0] * (p[0] > 0 ? x1 : x0) + p[1] * (p[1] > 0 ? y1 : y0) + p[2] * (p[2] > 0 ? z1 : z0) + p[3] < 0) return false; return true;
}
