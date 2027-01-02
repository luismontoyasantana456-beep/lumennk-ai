// Postes y cables de luz y telefono: lineas entre postes, acometidas a las casas y la segunda acera de las avenidas.
import { sobre, X0, Z0, CH } from './datos.js';

const h1 = x => { const s = Math.sin(x * 12.9898) * 43758.5453; return s - Math.floor(s); };

/** anade postes de concreto con cables en la acera contraria a las luminarias de las avenidas; en el primer cuadro el cableado va por abajo */
export function avenidas(R, B, cx, cz) {
  const ox = X0 + cx * CH, oz = Z0 + cz * CH, o = [0, 0, 0, 0, 0], lado = e => e.ow ? 1 : (e.n || e.i) % 2 ? -1 : 1, vale = e => e.c === 2 && !e.tu && !e.br && !e.oa && !e.ob && e.l > 24 && e.sw > .9 && e.n;
  const pun = (e, s, k) => { sobre(e, s, o); const nx = -o[3] * k, nz = o[2] * k, d = e.hw + .5; return [o[0] + nx * d, o[1] + nz * d, Math.atan2(-nz, -nx)]; }, dist = e => { const a = Math.min(e.ra + 2, e.l * .4), b = Math.max(e.l - e.rb - 2, e.l * .6), n = Math.max(1, Math.round((b - a) / 33)), r = []; for (let i = 0; i <= n; i++) r.push(a + (b - a) * i / n); return r; };
  const nuc = (x, z) => Math.hypot(x - 20, z - 40) < 340, mio = p => p[0] >= ox && p[1] >= oz && p[0] < ox + CH && p[1] < oz + CH;
  for (const e of B.porBloque.get(cx + 1000 * cz) || []) { if (!vale(e)) continue; const k = lado(e), D = dist(e), P = D.map(s => pun(e, s, k));
    P.forEach((p, i) => { if (!mio(p) || nuc(p[0], p[1])) return; const x = p[0] - ox, z = p[1] - oz; if (R.obj.some(q => Math.hypot(q[0] - x, q[1] - z) < 1.6)) return; const j = R.obj.length; R.obj.push([x, z, 0, p[2], 0, 0]); let q = P[i + 1]; if (!q) { // brinca el cruce hasta la siguiente cuadra de la misma calle
        let m = 46; for (let u = B.ini[e.b]; u < B.ini[e.b + 1]; u++) { const f = B.cal[B.ady[u] >> 1], fin = B.ady[u] & 1; if (f === e || f.n !== e.n || !vale(f) || fin && f.i < e.i) continue; const d = dist(f), w = pun(f, fin ? d[d.length - 1] : d[0], lado(f)), l = Math.hypot(w[0] - p[0], w[1] - p[1]); if (l < m && l > 4) { m = l; q = w; } } }
      if (q && !nuc(q[0], q[1])) R.cab.push([j, q[0] - p[0], q[1] - p[1]]); }); }
}
const LINEA = [[-.95, 8.9, 1, .011], [-.35, 8.9, 1, .011], [.95, 8.9, 1, .011], [.12, 7.2, 1.25, .018], [.1, 6.6, 1.7, .03], [.14, 6.3, 2.1, .022], [.13, 6.05, 1.5, .016], [.1, 5.8, 2.4, .034], [.16, 5.62, 1.9, .014]];
/** catenarias [x,y,z, x2,y2,z2, grosor, vaiven] por tramo; vaiven: cuanto cuelga en cada punta (1/400 m, 10 bits cada una) y fase (4 bits), para mecerlo con el viento */
export function cables(R, yS, mufa, hilo = []) {
  const o = [], tiende = (x0, y0, z0, x1, y1, z1, f, n, g) => { const fa = Math.floor(h1(x0 * .37 + z0 * .73 + g * 61) * 16); let a = null, ma = 0; for (let t = 0; t <= n; t++) { const u = t / n, q = 4 * f * u * (1 - u), v = [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u - q, z0 + (z1 - z0) * u], mb = Math.min(1023, Math.round(q * 400)); if (a) o.push(...a, ...v, g, ma + 1024 * mb + 1048576 * fa); a = v; ma = mb; } }, ps = R.obj.filter(q => !q[2]); for (let i = 0; i < hilo.length; i += 7) { for (let j = 0; j < 7; j++) o.push(hilo[i + j]); o.push(0); }
  for (const [x, y, z] of mufa) { let d = 27, p = null; for (const q of ps) { const l = Math.hypot(q[0] - x, q[1] - z); if (l < d) { d = l; p = q; } } if (p && d > 1.5) { tiende(p[0], yS(p[0], p[1]) + 6.75, p[1], x, y, z, .25 + d * .02, 4, .012); if (h1(x * 3.1 + z) < .6) tiende(p[0], yS(p[0], p[1]) + 6, p[1], x + .1, y - .15, z, .4 + d * .03, 4, .008); } }
  for (const [i, dx, dz] of R.cab) { const p = R.obj[i]; if (!p || p[2] === 99) continue; const x0 = p[0], z0 = p[1], y0 = yS(x0, z0), y1 = yS(x0 + dx, z0 + dz), c = Math.cos(p[3]), s = Math.sin(p[3]), L = Math.hypot(dx, dz), f = L * .022; for (let k = 0; k < 9; k++) { const [q, h, e, g] = LINEA[k], v = h1(x0 * 1.7 + z0 * 2.3 + k * 9.1); if (k > 5 && v < .25) continue; tiende(x0 + c * q, y0 + h, z0 + s * q, x0 + dx + c * q, y1 + h, z0 + dz + s * q, Math.min(1.9, f * e * (k > 3 ? .75 + .6 * v : 1)), 6, g); } }
  return new Float32Array(o);
}
