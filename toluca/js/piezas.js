// Piezas de fachada que comparten todos los edificios: vanos, herreria, balcones, tejados, toldos, letreros y azoteas.
import { Marco, M, caja, cilindro, tubo, losa, desfase, area, dentro, caja2 } from './geo.js';
import { lim } from './mate.js';
import { razonRotulo } from './rotulos.js';

export const elige = (r, a) => a[Math.floor(r() * a.length)];
export const osc = (c, k) => c.map(v => Math.round(Math.min(255, v * k))), BLANCO = [240, 238, 233], GRIS = [200, 197, 190];
export const METAL = [[250, 248, 244], [58, 60, 62], [96, 62, 44], [30, 32, 34], [150, 152, 156], [72, 88, 70], [110, 40, 36]];
const ROPA = [[236, 234, 228], [40, 46, 66], [176, 44, 48], [92, 132, 176], [226, 190, 196], [52, 54, 58], [214, 176, 72], [112, 150, 116], [196, 120, 70], [150, 150, 154], [232, 226, 206], [90, 62, 110]];

// ---------- muros y vanos
/** muro u0..u1, v0..v1 con vanos [izquierda, abajo, derecha, arriba, profundidad] ordenados de izquierda a derecha */
export function pared(F, u0, u1, v0, v1, H) {
  let x = u0; for (const [a, b, c, d, p] of H) {
    if (a > x + .004) F.r(x, v0, a, v1); if (b > v0 + .004) F.r(a, v0, c, b); if (d < v1 - .004) F.r(a, d, c, v1); x = c; if (!p) continue;
    if (b > v0 + .004) F.arriba(a, c, b, -p, 0, .8); F.abajo(a, c, d, -p, 0, .45); F.lado(a, b, d, -p, 0, 1, .7); F.lado(c, b, d, -p, 0, -1, .7);
  }
  if (x < u1 - .004) F.r(x, v0, u1, v1);
}
/** ventana: color = (ancho/8, alto/8, tipo) ; tipo: bits 0-2 color de marco, 3 reja, 4-5 division, 6 cortina */
export function ventana(F, a0, b0, a1, b1, d, tipo, s) { const m = F.m; m.usa(M.ventana, [lim(Math.round((a1 - a0) * 31.875), 1, 255), lim(Math.round((b1 - b0) * 31.875), 1, 255), tipo], s); F.ruv(a0, b0, a1, b1, d, 0, 0, a1 - a0, b1 - b0); }
/** moldura plana alrededor de un vano, con repison si no es puerta */
export function moldura(F, a0, b0, a1, b1, g, d, mat, c, rep = true) { const m = F.m; m.usa(mat, c, 0); F.r(a0 - g, b1, a1 + g, b1 + g, d, 1); F.r(a0 - g, b0, a0, b1, d, 1); F.r(a1, b0, a1 + g, b1, d, 1); if (rep) F.caja(a0 - g - .03, b0 - .09, 0, a1 + g + .03, b0, d + .05, false); }
export function marcoV(F, a0, b0, a1, b1, g, d, mat, c) { const m = F.m; m.usa(mat, c, 0); F.caja(a0 - g, b1, 0, a1 + g, b1 + g, d, true); F.caja(a0 - g, b0 - g * .7, 0, a1 + g, b0, d * 1.5, true); F.caja(a0 - g, b0, 0, a0, b1, d, false); F.caja(a1, b0, 0, a1 + g, b1, d, false); }
/** herreria que sobresale del muro: frente y costados calados; c: 0 blanca 1 negra 2 cafe 3 gris 4 verde 5 dorada; dib 0-7 dibujo */
export function herreria(F, a0, b0, a1, b1, d, c, dib, s) {
  const m = F.m, w = a1 - a0, h = b1 - b0, k = x => lim(Math.round(x * 31.875), 1, 255); m.usa(M.herreria, [k(w), k(h), dib * 16 + c], s); F.ruv(a0, b0, a1, b1, d, 0, 0, w, h);
  m.usa(M.herreria, [k(d), k(h), c], s); m.cuad(F.vt(a1, b0, d, 1, 0, 0, 0, 0, 1), F.vt(a1, b0, 0, 1, 0, 0, d, 0, 1), F.vt(a1, b1, 0, 1, 0, 0, d, h, 1), F.vt(a1, b1, d, 1, 0, 0, 0, h, 1)); m.cuad(F.vt(a0, b0, 0, -1, 0, 0, 0, 0, 1), F.vt(a0, b0, d, -1, 0, 0, d, 0, 1), F.vt(a0, b1, d, -1, 0, 0, d, h, 1), F.vt(a0, b1, 0, -1, 0, 0, 0, h, 1));
}
export function balcon(F, a0, a1, v, d, c, h = 1) { const m = F.m; m.usa(M.concreto, GRIS, 0); F.caja(a0, v - .14, 0, a1, v, d); m.usa(M.baranda, c, 0); F.ruv(a0, v, a1, v + h, d - .04, 0, 0, a1 - a0, h); F.sale(0); m.cuad(F.vt(a1, v, d - .04, 1, 0, 0, 0, 0, 1), F.vt(a1, v, 0, 1, 0, 0, d, 0, 1), F.vt(a1, v + h, 0, 1, 0, 0, d, h, 1), F.vt(a1, v + h, d - .04, 1, 0, 0, 0, h, 1)); m.cuad(F.vt(a0, v, 0, -1, 0, 0, 0, 0, 1), F.vt(a0, v, d - .04, -1, 0, 0, d, 0, 1), F.vt(a0, v + h, d - .04, -1, 0, 0, d, h, 1), F.vt(a0, v + h, 0, -1, 0, 0, 0, h, 1)); }
export function tejado(F, u0, u1, v, d, h) { const m = F.m; m.usa(M.teja, [255, 250, 245], 0); const l = Math.hypot(d, h), ny = d / l, nd = h / l; m.cuad(F.vt(u0, v, d, 0, ny, nd, u0, 0, 1), F.vt(u1, v, d, 0, ny, nd, u1, 0, 1), F.vt(u1, v + h, 0, 0, ny, nd, u1, l, 1), F.vt(u0, v + h, 0, 0, ny, nd, u0, l, 1)); m.usa(M.madera, [120, 84, 58], 0); F.abajo(u0, u1, v, 0, d, .5); F.r(u0, v - .08, u1, v + .01, d); m.usa(M.teja, [235, 225, 215], 0); m.tri(F.vt(u1, v, d, 1, 0, 0, 0, 0), F.vt(u1, v, 0, 1, 0, 0, d, 0), F.vt(u1, v + h, 0, 1, 0, 0, d, h)); m.tri(F.vt(u0, v, 0, -1, 0, 0, 0, 0), F.vt(u0, v, d, -1, 0, 0, d, 0), F.vt(u0, v + h, 0, -1, 0, 0, 0, h)); }
/** toldo de lona; s < 128 liso, si no a rayas */
export function toldo(F, u0, u1, v, d, h, c, s = 60) { const m = F.m; m.usa(M.lona, c, s); const l = Math.hypot(d, h), ny = d / l, nd = h / l, q = s => { const a = F.vt(u0, v, d, 0, ny * s, nd * s, u0, 0, .95), b = F.vt(u1, v, d, 0, ny * s, nd * s, u1, 0, .95), e = F.vt(u1, v + h, 0, 0, ny * s, nd * s, u1, l, .95), f = F.vt(u0, v + h, 0, 0, ny * s, nd * s, u0, l, .95); s > 0 ? m.cuad(a, b, e, f) : m.cuad(b, a, f, e); }; q(1); q(-1); if (m.tel) { const a = F.P(u0, v, d + .004), b = F.P(u1, v, d + .004), n = Math.max(1, Math.round((u1 - u0) / 1.6)); for (let i = 0; i < n; i++) m.tel.push(a[0] + (b[0] - a[0]) * i / n, a[1], a[2] + (b[2] - a[2]) * i / n, .26, (b[0] - a[0]) / n, 0, (b[2] - a[2]) / n, 8, (c[0] / 255) ** 2.2, (c[1] / 255) ** 2.2, (c[2] / 255) ** 2.2, (s > 127 ? 1 : 0) + .05 + .9 * ((s * 37 % 101) / 101)); } else { F.r(u0, v - .24, u1, v, d, 1); F.atras(u0, v - .24, u1, v, d, .8); } }
/** marco de concreto a la vista en muros sin aplanar: castillos cada ~3.3 m y una trabe por piso */
export function castillos(F, W, niv, H, c = [206, 202, 194]) { F.m.usa(M.concreto, c, 0); const n = Math.max(1, Math.round(W / 3.3)); for (let i = 0; i <= n; i++) { const u = lim(i * W / n - .09, 0, W - .18); F.r(u, 0, u + .18, H, .016); } for (const v of niv) F.r(0, v - .2, W, v, .03); }
/** medidor de luz con su tubo y mufa; anota la punta para amarrar la acometida */
export function mufa(C, F, u, v1) { const m = F.m; m.usa(M.metal, [170, 172, 172], 0); F.caja(u - .13, 1.35, 0, u + .13, 1.8, .13, false); F.caja(u - .022, 1.8, .015, u + .022, v1, .06, false); if (C.mufa) C.mufa.push(F.P(u, v1 - .03, .05)); }
export function bajada(F, u, v1, c) { F.m.usa(M.liso, c, 120); F.caja(u - .045, .1, .01, u + .045, v1, .1, false); }
export function cortina(F, u0, u1, v1, c, s, abierta, giro = -1) { const m = F.m; if (abierta) { ventana(F, u0, 0, u1, v1 - .35, -.5, 129 | (giro < 0 ? 0 : 8 | giro << 4), s); m.usa(M.metal, [120, 122, 124], 0); F.r(u0, v1 - .35, u1, v1, -.12); F.abajo(u0, u1, v1 - .35, -.5, -.12, .4); } else { m.usa(M.cortina, c, s); F.ruv(u0, 0, u1, v1, -.12, 0, 0, u1 - u0, v1); } }

// ---------- letreros
/** letrero con texto; lo dibuja obrero.js en un lienzo */
export function letrero(C, F, u, v, w, h, L, prof = .12) { const m = F.m; if (!L.x) { w = Math.min(w, F.L - .1); u = lim(u, w / 2 + .05, F.L - w / 2 - .05); } if (L.c > 40) { C.letreros.push({ n: L.n, c: L.c, w, h, k: m.nv }); m.usa(M.letrero, [255, 255, 255], 254); F.ruv(u - w / 2, v, u + w / 2, v + h, prof, 0, 0, 1, 1); return; } m.usa(M.metal, [70, 72, 74], 0); F.caja(u - w / 2, v, 0, u + w / 2, v + h, prof); C.letreros.push({ n: L.n, c: L.c, w, h, k: m.nv }); m.usa(M.letrero, [255, 255, 255], 255); F.ruv(u - w / 2 + .03, v + .03, u + w / 2 - .03, v + h - .03, prof + .012, 0, 0, 1, 1); }
/** rotulo de la lamina comun (rotulos.js): no gasta memoria, sirve en toda la ciudad. o: {d, marco, luz, cal} */
export function rotulo(F, u, v, w, h, k, o = {}) {
  const m = F.m, d = o.d ?? .1, ra = razonRotulo(k); if (w / h > ra * 1.25) w = h * ra * 1.25; else if (w / h < ra * .8) h = w / (ra * .8); w = Math.min(w, F.L - .1); u = lim(u, w / 2 + .05, F.L - w / 2 - .05);
  if (o.marco !== false && d > .03) { m.usa(M.metal, o.marco || [70, 72, 74], 0); F.caja(u - w / 2, v, 0, u + w / 2, v + h, d); } const g = o.marco === false || d <= .03 ? 0 : .025; m.usa(M.letrero, [k, 0, o.luz ? 255 : 0], o.cal ? 254 : 255); F.ruv(u - w / 2 + g, v + g, u + w / 2 - g, v + h - g, d + .012, 0, 0, 1, 1); return h;
}
/** anuncio espectacular sobre estructura: x,y,z al pie, mira hacia (nx,nz) */
export function espectacular(C, x, y, z, nx, nz, w, h, alto, k) {
  const m = C.m, tx = -nz, tz = nx, ya = Math.atan2(tz, tx); m.usa(M.metal, [112, 116, 118], 0); for (const g of [-.36, 0, .36]) { tubo(m, [x + tx * w * g, y, z + tz * w * g], [x + tx * w * g, y + alto + h, z + tz * w * g], .07, 4); tubo(m, [x + tx * w * g - nx * 1.5, y, z + tz * w * g - nz * 1.5], [x + tx * w * g, y + alto + h * .6, z + tz * w * g], .045, 3); } caja(m, x + nx * .12, y + alto - .1, z + nz * .12, w + .1, h + .2, .16, ya, 1, true);
  const p = (a, b, d) => [x + tx * a + nx * d, y + b, z + tz * a + nz * d]; m.usa(M.letrero, [k, 0, 255], 255); m.plano([p(-w / 2, alto, .215), p(w / 2, alto, .215), p(w / 2, alto + h, .215), p(-w / 2, alto + h, .215)], [nx, 0, nz], [[0, 0], [1, 0], [1, 1], [0, 1]]);
}
/** reparte letreros del lado ed a la altura v */
export function ponLetreros(C, F, e, ed, v, h, d = 0) { const l = e.let.filter(q => q.ed === ed); if (!l.length) return false; const G = d ? F.sale(d) : F, mx = Math.min(4.3, F.L / l.length - .15); for (const q of l) letrero(C, G, q.t * F.L, v, lim(.9 + q.n.length * .24, 1.6, mx), h, q); return true; }

// ---------- azotea
export function azotea(C, p, H, pre, mat, col, mcol, mmat, k) {
  const m = C.m, q = desfase(p, .14), n = p.length / 2; m.usa(mat, col, 0); losa(m, [pre > .05 ? q : p], H, true, .9);
  if (pre > .05) { for (let i = 0; i < n; i++) { const j = (i + 1) % n, F = new Marco(m, q[j * 2], q[j * 2 + 1], q[i * 2], q[i * 2 + 1], H); m.usa(mmat, mcol, 0); F.ao0 = .6; F.r(0, 0, F.L, pre); const y = H + pre; m.usa(M.concreto, [214, 210, 202], 0); m.cuad(m.vert(p[i * 2], y, p[i * 2 + 1], 0, 1, 0, 0, 0), m.vert(p[j * 2], y, p[j * 2 + 1], 0, 1, 0, 1, 0), m.vert(q[j * 2], y, q[j * 2 + 1], 0, 1, 0, 1, .14), m.vert(q[i * 2], y, q[i * 2 + 1], 0, 1, 0, 0, .14)); } }
  if (!k) return; const r = C.rnd, b = caja2(p), A = Math.abs(area(p)), pon = (fx, fz) => { for (let t = 0; t < 6; t++) { const a = (fx + (r() - .5) * .3) * b.l, c = (fz + (r() - .5) * .3) * b.w, x = b.cx + a * b.ux - c * b.uz, z = b.cz + a * b.uz + c * b.ux; if (dentro(q, x, z)) return [x, z]; } return null; }, yaw = Math.atan2(b.uz, b.ux); let t;
  if (r() < k.caseta && A > 45 && (t = pon(-.28, -.15))) { const c = r() < .5 ? [M.block, [255, 255, 255]] : [M.aplanado, mcol]; m.usa(c[0], c[1], 0); caja(m, t[0], H, t[1], 2.5, 2.35, 2.6, yaw); m.usa(M.imper, col, 0); }
  for (let i = 0; i < (A > 160 ? 3 : 1); i++) if (r() < k.tinaco && (t = pon(.25 - i * .3, .22 - i * .2))) { const hb = r() < .4 ? 1.6 : .35; m.usa(M.block, [245, 245, 245], 0); caja(m, t[0], H, t[1], 1.25, hb, 1.25, yaw); m.usa(M.liso, r() < .72 ? [26, 27, 29] : [206, 190, 158], 120); cilindro(m, t[0], H + hb, t[1], .54, .54, 1.02, 12, false); cilindro(m, t[0], H + hb + 1.02, t[1], .54, .2, .24, 12); cilindro(m, t[0], H + hb + 1.26, t[1], .22, .2, .07, 8); }
  if (r() < .55 * k.tinaco && (t = pon(.1, -.3))) { m.usa(M.liso, r() < .5 ? [236, 236, 232] : [190, 192, 192], 90); const c = Math.cos(yaw) * .55, s = Math.sin(yaw) * .55; tubo(m, [t[0] - c, H + .45, t[1] - s], [t[0] + c, H + .45, t[1] + s], .28, 10); for (const g of [-1, 1]) cilindro(m, t[0] + c * g * .6, H, t[1] + s * g * .6, .05, .05, .25, 4, false); }
  if (r() < .5 && (t = pon(-.1, .3))) { m.usa(M.metal, [150, 150, 150], 0); const h = 1.6 + 2 * r(); tubo(m, [t[0], H, t[1]], [t[0], H + h, t[1]], .022, 4); for (let i = 0; i < 4; i++) tubo(m, [t[0] - .4 + i * .05, H + h - .1 - i * .16, t[1]], [t[0] + .4 - i * .05, H + h - .1 - i * .16, t[1]], .012, 3); }
  if (r() < k.varilla) for (let i = 0; i < n; i++) if (r() < .7) { m.usa(M.corteza, [150, 86, 56], 0); const x = q[i * 2] * .97 + b.cx * .03, z = q[i * 2 + 1] * .97 + b.cz * .03, h = .6 + .7 * r(); m.usa(M.concreto, GRIS, 0); caja(m, x, H, z, .24, pre + .25, .24, yaw); m.usa(M.corteza, [170, 92, 58], 0); for (const a of [-.07, .07]) for (const c of [-.07, .07]) tubo(m, [x + a, H + pre + .2, z + c], [x + a * 1.6, H + pre + .25 + h, z + c * 1.6], .011, 3); }
  if (k.ropa && r() < k.ropa && A > 40 && C.tel && (t = pon(-.05, .05))) { // tendedero: postes, mecate y ropa que se mueve con el viento
    const L = 2.6 + 2.2 * r(), c = Math.cos(yaw) * L / 2, s = Math.sin(yaw) * L / 2, y = H + 1.75; m.usa(M.metal, [150, 148, 144], 0); for (const g of [-1, 1]) tubo(m, [t[0] + c * g, H, t[1] + s * g], [t[0] + c * g, y + .05, t[1] + s * g], .02, 3);
    m.usa(M.liso, [200, 200, 196], 200); tubo(m, [t[0] - c, y, t[1] - s], [t[0] + c, y, t[1] + s], .006, 3); let a = -L / 2 + .15; while (a < L / 2 - .5) { const w = .35 + .55 * r(), h = .45 + .75 * r(), g = a / L * 2; const q = r(), co = ROPA[Math.floor(r() * ROPA.length)], ti = q < .36 ? 0 : q < .76 ? 1 : 2, k2 = ti === 1 ? [.62, .66] : ti === 2 ? [.42, .95] : [w, h]; C.tel.push(t[0] + c * g, y, t[1] + s * g, k2[1], Math.cos(yaw) * k2[0], 0, Math.sin(yaw) * k2[0], ti, (co[0] / 255) ** 2.2, (co[1] / 255) ** 2.2, (co[2] / 255) ** 2.2, r()); a += k2[0] + .08; } }
  if (k.antena && r() < k.antena && (t = pon(.3, -.25))) { m.usa(M.metal, [140, 142, 144], 0); tubo(m, [t[0], H, t[1]], [t[0], H + .75, t[1]], .025, 4); m.usa(M.liso, r() < .7 ? [214, 214, 210] : [92, 94, 98], 120); const n = [.28, .62, .73], a = [], b = []; for (let i = 0; i < 8; i++) { const q = i / 8 * 6.283, x = Math.cos(q) * .34, w = Math.sin(q) * .34; a.push([t[0] + x, H + .95 + w * .76, t[1] + .1 - w * .65]); b.unshift(a[i]); } const uv = a.map(q => [q[0], q[1]]); m.plano(b, n, uv, 1); m.plano(a, n.map(q => -q), uv, .8); }
  if (k.cuarto && r() < k.cuarto && A > 70 && (t = pon(-.2, -.22))) { const w = 2.8 + 1.4 * r(), l = 2.8 + 1.2 * r(), h = 2.3; m.usa(r() < .6 ? M.block : M.tabique, [255, 255, 255], 30); caja(m, t[0], H, t[1], w, h, l, yaw); m.usa(M.lamina, r() < .5 ? [214, 214, 210] : [176, 120, 96], 0); caja(m, t[0], H + h, t[1], w + .5, .07, l + .5, yaw + .02); m.usa(M.liso, [40, 44, 48], 60); const c = Math.cos(yaw), s = Math.sin(yaw); caja(m, t[0] - s * (l / 2), H + .95, t[1] + c * (l / 2), .9, .8, .05, yaw); }
}
