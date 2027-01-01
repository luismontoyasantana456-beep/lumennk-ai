// Faroles, bancas y botes en los andadores de plazas y parques que no los traen en los datos.
import { sobre } from './datos.js';
import { objeto } from './calle.js';
import { azar } from './mate.js';
// [x0, z0, x1, z1, separacion de faroles]: Plaza de los Martires, atrio y Catedral, Alameda, Rectoria, Cosmovitral, centro de Metepec
const ZONAS = [[-94, -76, 104, 76, 19], [-130, 76, 110, 200, 20], [-720, 130, -400, 440, 23], [240, 660, 440, 880, 20], [220, -200, 440, -20, 22], [5390, 4420, 5570, 4600, 18]];
const BLANDO = new Set([4, 8, 9, 12]), DURO = new Set([1, 3, 5, 6, 7, 10]);

export function jardines(C, R) {
  const { m, ox, oz, lod } = C, E = C.B.porBloque.get(C.cx + 1000 * C.cz); if (!E || !C.U) return;
  const ed = E.filter(e => !e.br && !e.tu && (e.c === 7 || (e.c === 8 || e.c === 9) && ZONAS.some(z => { const k = (e.p.length >> 2) * 2, x = e.p[k], y = e.p[k + 1]; return x > z[0] && x < z[2] && y > z[1] && y < z[3]; }))); if (!ed.length) return;
  const dentro = (p, x, z) => { let k = false; for (let i = 0, n = p.length, j = n - 2; i < n; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) k = !k; return k; };
  const caj = p => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); c = Math.max(c, p[i]); b = Math.min(b, p[i + 1]); d = Math.max(d, p[i + 1]); } return [a, b, c, d]; };
  const pisos = R.suelo.map(s => [s, caj(s.an[0].p)]), casas = R.edif.map(e => [e.p, caj(e.p)]);
  const tipo = (x, z) => { let t = 10; for (const [s, b] of pisos) { if (x < b[0] || z < b[1] || x > b[2] || z > b[3]) continue; let k = false; for (const a of s.an) if (dentro(a.p, x, z)) k = !k; if (k) t = s.m; } return t; };
  const casa = (x, z, r) => { for (const [p, b] of casas) { if (x < b[0] - r || z < b[1] - r || x > b[2] + r || z > b[3] + r) continue; for (const [i, j] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) if (dentro(p, x + i, z + j)) return true; } return false; };
  const puestos = [], libre = (x, z, r) => { if (x < .3 || z < .3 || x > 255.7 || z > 255.7 || casa(x, z, .7)) return false; for (const o of R.obj) if (Math.hypot(o[0] - x, o[1] - z) < (o[2] === 12 ? r : 1.6)) return false; for (let i = 0; i < R.arb.length; i += 4) if (Math.hypot(R.arb[i] - x, R.arb[i + 1] - z) < .9) return false; for (const q of puestos) if (Math.hypot(q[0] - x, q[1] - z) < (q[2] === 12 ? r : 1.9)) return false; return true; };
  const pon = (x, z, t, a) => { puestos.push([x, z, t]); objeto(m, [x, z, t, a, 0, 0], C.yS, lod, C.luces, C.circ, azar(Math.round(x * 7 + z * 13))); };
  // borde del piso hacia un lado: donde empieza el pasto, o una distancia fija si todo es plaza
  const borde = (q, l, hw) => { for (let d = Math.max(.6, hw * .7); d < 6.5; d += .35) { const t = tipo(q[0] - ox - q[3] * l * d, q[1] - oz + q[2] * l * d); if (BLANDO.has(t)) return [d, true]; if (!DURO.has(t)) return [Math.max(.8, d - .9), false]; } return [Math.max(2.6, hw - .5), false]; };
  const q = [0, 0, 0, 0, 0], lugar = (q, l, d) => [q[0] - ox - q[3] * l * d, q[1] - oz + q[2] * l * d];
  for (const e of ed) {
    const z = ZONAS.find(z => e.p[0] > z[0] - 60 && e.p[0] < z[2] + 60 && e.p[1] > z[1] - 60 && e.p[1] < z[3] + 60), paso = z ? z[4] : 21, n = Math.max(1, Math.round(e.l / paso)); if (e.l < 6) continue;
    for (let i = 0; i < n; i++) {
      const s = e.l * (i + .5) / n, l = (i + e.i) & 1 ? 1 : -1; sobre(e, s, q); const [d, pasto] = borde(q, l, e.hw), p = lugar(q, l, pasto ? d + .45 : d); if (libre(p[0], p[1], 10)) pon(p[0], p[1], 12, 0);
      if (lod || !z) continue;
      for (const [ds, k] of [[-paso * .24, -l], [paso * .22, l]]) { if (s + ds < 3 || s + ds > e.l - 3) continue; sobre(e, s + ds, q); const [d, pa] = borde(q, k, e.hw); if (d < 1.7 && !pa) continue; const p = lugar(q, k, pa ? d + .3 : d), X = -q[3] * k, Z = q[2] * k; if (!libre(p[0], p[1], 1.8)) continue; pon(p[0], p[1], 3, Math.atan2(X, -Z)); if ((i + e.i) % 3 === 0) { const b = [p[0] + q[2] * 1.5, p[1] + q[3] * 1.5]; if (libre(b[0], b[1], 1)) pon(b[0], b[1], 6, 0); } }
    }
  }
}
