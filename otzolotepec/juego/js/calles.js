// Índice de calles: nombre de la calle donde estás, tipo de piso y altura de la banqueta.
import { suelo } from './terreno.js';
const C = 40;
export class Calles {
  constructor(filas) {
    this.F = filas; this.g = new Map(); filas.forEach((f, k) => { const p = f[5]; for (let i = 0; i + 3 < p.length; i += 2) { const j = i / 2, s = { k, x0: p[i] / 10, n0: p[i + 1] / 10, x1: p[i + 2] / 10, n1: p[i + 3] / 10, w0: f[3][j] / 10, w1: f[3][j + 1] / 10, b0: f[4][j] / 10, b1: f[4][j + 1] / 10 }; s.dx = s.x1 - s.x0; s.dn = s.n1 - s.n0; s.L2 = s.dx * s.dx + s.dn * s.dn || 1e-6; const m = Math.max(s.w0 + s.b0, s.w1 + s.b1) + 1; for (let a = Math.floor((Math.min(s.x0, s.x1) - m) / C); a <= Math.floor((Math.max(s.x0, s.x1) + m) / C); a++) for (let b = Math.floor((Math.min(s.n0, s.n1) - m) / C); b <= Math.floor((Math.max(s.n0, s.n1) + m) / C); b++) { const q = a * 1000 + b; if (!this.g.has(q)) this.g.set(q, []); this.g.get(q).push(s); } } });
  }
  nombre(k) { return this.F[k][0]; }
  superficie(k) { return this.F[k][2]; }
  // qué hay debajo de los pies: {d, calle, zona: 'arroyo'|'banqueta'|null, alto}
  en(x, n) {
    let r = null, mejor = 1e9; for (const s of this.g.get(Math.floor(x / C) * 1000 + Math.floor(n / C)) || []) { const t = Math.max(0, Math.min(1, ((x - s.x0) * s.dx + (n - s.n0) * s.dn) / s.L2)), d = Math.hypot(x - s.x0 - s.dx * t, n - s.n0 - s.dn * t), w = s.w0 + (s.w1 - s.w0) * t, b = s.b0 + (s.b1 - s.b0) * t, e = d < w ? d - w - 50 : d < w + b ? d - w : 1e9; if (e < mejor) { mejor = e; r = { k: s.k, d, w, zona: d < w ? 'arroyo' : 'banqueta', alto: d < w ? .035 : .16, t, s }; } } return r;
  }
  cerca(x, n, R) {          // segmento más próximo dentro de R
    let r = null, m = R; const k = Math.ceil(R / C); for (let a = -k; a <= k; a++) for (let b = -k; b <= k; b++) for (const s of this.g.get((Math.floor(x / C) + a) * 1000 + Math.floor(n / C) + b) || []) { const t = Math.max(0, Math.min(1, ((x - s.x0) * s.dx + (n - s.n0) * s.dn) / s.L2)), d = Math.hypot(x - s.x0 - s.dx * t, n - s.n0 - s.dn * t); if (d < m) { m = d; r = { k: s.k, d, t, s, x: s.x0 + s.dx * t, n: s.n0 + s.dn * t }; } } return r;
  }
}
