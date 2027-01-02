// Adornos que mueve el viento, por bloque: papel picado y banderines de banqueta a banqueta, banderas de anuncio y banderas de escuelas y oficinas.
import { M, tubo } from './geo.js';
import { sobre, X0, Z0, CH } from './datos.js';
import { azar, hash2, lim } from './mate.js';

const PICADO = [[.84, .02, .30], [.36, .05, .52], [.93, .30, .02], [.02, .40, .18], [.01, .24, .62], [.94, .66, .03], [.72, .02, .05], [.02, .52, .60]], PATRIO = [[.0, .22, .09], [.86, .85, .82], [.62, .01, .03]], ANUN = [[.75, .02, .03], [.01, .16, .55], [.95, .55, .02], [.02, .36, .14], [.80, .02, .30], [.05, .05, .06]];
/** probabilidad de que una calle este adornada: mas en los centros y en las colonias de pueblo */
const fiesta = (x, z) => Math.hypot(x - 5472, z - 4513) < 620 ? .5 : Math.hypot(x - 20, z - 60) < 620 ? .2 : Math.hypot(x - 494, z + 310) < 320 ? .4 : .085;

/** C: contexto del bloque; id: mapa de 0.5 m con el numero de edificio (+1) en cada celda */
export function adornos(C, R, B, cx, cz, id) {
  const ox = X0 + cx * CH, oz = Z0 + cz * CH, N = 512, O = [0, 0, 0, 0, 0], { tel, hilo, yS, m } = C, de = (x, z) => { const a = Math.floor(x * 2), b = Math.floor(z * 2); return a < 0 || b < 0 || a >= N || b >= N ? -1 : id[b * N + a]; };
  const cuelga = (a, b, f, paso, w, h, tipo, pal, r) => { // cuerda con panos; f: cuanto cae al centro
    const L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(4, Math.floor(L / paso)), P = u => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - 4 * f * u * (1 - u), a[2] + (b[2] - a[2]) * u]; let k = Math.floor(r() * pal.length), q = P(0); for (let i = 1; i <= 8; i++) { const p = P(i / 8); hilo.push(...q, ...p, .006); q = p; }
    for (let i = 0; i < n; i++) { const u = (i + .5 - w / paso / 2) / n, p = P(u), s = P(Math.min(1, u + w / L)), c = pal[(k + i) % pal.length]; tel.push(p[0], p[1], p[2], h, s[0] - p[0], s[1] - p[1], s[2] - p[2], tipo, c[0], c[1], c[2], r()); } };
  for (const e of B.porBloque.get(cx + 1000 * cz) || []) {
    if (e.tu || e.br || e.oa || e.ob || e.c < 3 || e.c > 7 || e.l < 24) continue; const r = azar(hash2(e.i * 31 + 7, e.n || e.i)), mx = e.p[e.p.length >> 2 << 1], mz = e.p[(e.p.length >> 2 << 1) + 1]; if (r() > fiesta(mx, mz)) continue;
    const pic = r() < .62, pal = pic ? PICADO : r() < .45 ? PATRIO : PICADO.slice(0, 4 + Math.floor(r() * 4)), paso = 7.5 + 3.5 * r(), a = e.ra + 3, n = Math.floor((e.l - e.ra - e.rb - 6) / paso);
    for (let i = 0; i <= n; i++) { const q = azar(hash2(e.i * 97 + i, 5)); sobre(e, a + i * paso, O); const x = O[0] - ox, z = O[1] - oz; if (x < 0 || z < 0 || x >= CH || z >= CH || q() < .12) continue; const nx = -O[3], nz = O[2], ex = []; for (const s of [-1, 1]) { let t = e.hw * .6, k = 0; for (; t < e.hw + 7; t += .25) { k = de(x + nx * s * t, z + nz * s * t); if (k) break; } if (k < 1) break; const ed = R.edif[k - 1], y = yS(x + nx * s * t, z + nz * s * t); ex.push([x + nx * s * (t - .18), y, z + nz * s * (t - .18), ed.h || 3]); } if (ex.length < 2) continue;
      const P = ex.map(p => { const al = lim(p[3] - .25, 4.9, 6.1 + q() * .4); if (p[3] < 5.1) { m.usa(M.metal, [120, 120, 122], 0); tubo(m, [p[0], p[1] + Math.max(2.4, p[3] - .8), p[2]], [p[0], p[1] + al + .05, p[2]], .022, 4); } return [p[0], p[1] + al, p[2]]; }), L = Math.hypot(P[0][0] - P[1][0], P[0][2] - P[1][2]); if (L < 5 || L > 26) continue;
      if (pic) cuelga(P[0], P[1], L * .035, .56, .46, .34, 3, pal, q); else cuelga(P[0], P[1], L * .04, .42, .24, .33, 4, pal, q); }
  }
  // banderas de anuncio frente a comercios de avenida y astas de escuelas y oficinas
  R.edif.forEach((e, k) => {
    if (e.s >= 16) return; const r = azar(hash2(Math.round(ox + e.p[0]), Math.round(oz + e.p[1]) + 77)), of = e.s === 8 || e.s === 11, tie = (e.s === 2 || e.s === 1 || e.s === 7) && e.cls <= 4; if (!of && !(tie && r() < (e.s === 7 ? .16 : .055))) return; const n = e.f.length; let b = -1, l = 4; for (let i = 0; i < n; i++) { const j = (i + 1) % n, d = Math.hypot(e.p[j * 2] - e.p[i * 2], e.p[j * 2 + 1] - e.p[i * 2 + 1]); if (e.f[i] === 1 && d > l) { l = d; b = i; } } if (b < 0) return;
    const j = (b + 1) % n, ax = e.p[b * 2], az = e.p[b * 2 + 1], dx = (e.p[j * 2] - ax) / l, dz = (e.p[j * 2 + 1] - az) / l, nx = -dz, nz = dx;
    if (of) { const u = l * .5 + .01, x = ax + dx * u, z = az + dz * u, y = yS(x, z) + Math.min((e.h || 7) - .6, 6.4), X = x + nx * 1.5, Z = z + nz * 1.5; m.usa(M.liso, [214, 214, 210], 70); tubo(m, [x, y, z], [X, y + 1.5, Z], .025, 6); tel.push(X - nx * .1, y + 1.42, Z - nz * .1, .8, nx * 1.4, 0, nz * 1.4, 5, -1, 0, 0, r()); return; }
    const c = ANUN[Math.floor(r() * ANUN.length)], nb = r() < .4 ? 2 : 1; for (let i = 0; i < nb; i++) { const u = nb > 1 ? .9 + i * (l - 1.8) : r() < .5 ? .7 : l - .7, x = ax + dx * u + nx * .75, z = az + dz * u + nz * .75; if (de(x, z)) continue; const y = yS(x, z); m.usa(M.liso, [40, 42, 46], 90); tubo(m, [x, y, z], [x, y + 3.15, z], .018, 5); m.usa(M.metal, [90, 92, 96], 0); tubo(m, [x - dx * .22, y + .02, z - dz * .22], [x + dx * .22, y + .02, z + dz * .22], .02, 4); tel.push(x, y + 3.1, z, 2.25, dx * .6, 0, dz * .6, 7, ...c, r()); } });
}
