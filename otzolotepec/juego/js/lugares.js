// Ajustes hechos a mano sobre los datos: casas parroquiales y árboles que se reconocen en los atrios y plazas.
import { dentro, ESPECIE } from './plantas.js';

import { aMundoVC } from './iglesia_vc.js';
import { CASAS_VC, QUITA, ARBOLES_PZ, ARCO, estorbaPortal } from './centro.js';

const E = ESPECIE, vc = (a, c, h, e) => [...aMundoVC(a, c), h, e];
// [x, n, alto, especie]
export const ARBOLES = [
  // San Mateo: los cedros grandes del poniente, el ciprés podado, los italianos del jardín y las palmas del sur
  [208.6, 741.8, 17.4, E.cedroviejo], [205.6, 733.2, 14.8, E.cedroviejo], [206.4, 746.6, 13.2, E.cedroviejo], [212.8, 746.4, 12.4, E.cedroviejo], [214.3, 729.4, 12.6, E.cedroviejo], [228.0, 744.6, 4.2, E.huevo], [226.3, 738.4, 3.9, E.huevo], [240.4, 739.2, 12.6, E.cipres], [243.6, 744.6, 13.4, E.cipres], [247.6, 738.6, 12.2, E.cipres], [251.2, 744.8, 13, E.cipres], [235.9, 745.6, 11, E.cipres],
  [251.6, 711.2, 7.8, E.palma], [252.4, 705.4, 7, E.palma], [207.2, 703.2, 8.5, E.cedro], [216.4, 702.4, 5.2, E.frutal], [223.6, 702.2, 6, E.fresno], [237.2, 706.3, 5, E.frutal], [229.6, 706.5, 3.8, E.huevo], [235.4, 701.4, 4.6, E.frutal],
  // San Bartolomé: cipreses italianos del andador, palma canaria, pinos del patio sur
  vc(6.2, 41, 11, E.cipres), vc(7.6, 36, 8.6, E.cipres), vc(6.4, 32.4, 7.2, E.cipres), vc(6.1, 28, 7.6, E.cipres), vc(5.7, 20.4, 12.6, E.cipres), vc(-6.5, 46.2, 11, E.cipres), vc(-9, 41, 12, E.cipres), vc(-6, 38.8, 12, E.cipres), vc(-17, 28.5, 8, E.cipres), vc(-5.6, 27, 7.6, E.cipres), vc(-7.4, 23.6, 9, E.cipres), vc(-5.6, 20.3, 12.8, E.cipres), vc(-17, 20, 7, E.cipres), vc(-19.4, 18.9, 7.4, E.cipres), vc(-20, 45, 6.2, E.huevo), vc(-19.5, 35, 4, E.frutal),
  vc(14.2, 43.4, 8.6, E.palma), vc(14.4, -5.6, 11.5, E.casuarina), vc(21.6, 3, 5.6, E.fresno), vc(21.8, 9, 5.2, E.frutal), vc(21.4, -3.6, 6.2, E.fresno), vc(16.5, -14, 7.2, E.cedro), vc(20.5, -21, 6.4, E.frutal), vc(15.5, -29, 8, E.cedro), vc(-20.5, -7.6, 6.6, E.fresno), vc(-15.6, -11.4, 4.2, E.frutal), vc(-10.2, -17.6, 5, E.frutal), vc(-12.4, -56, 6, E.frutal),
];
const rect = (a0, c0, a1, c1) => [[a0, c0], [a0, c1], [a1, c1], [a1, c0]].flatMap(p => aMundoVC(p[0], p[1]).map(v => Math.round(v * 10)));
// misma ficha que casas.json: [contorno dm, lados, pisos, tipo, techo, semilla, extra]
export const CASAS = [
  [[2545, 7085, 2675, 7085, 2675, 7180, 2545, 7180], '3031', 2, 0, 0, 8101, { c: '#f4f5f4', z: '#2b62a6', m: '#2b62a6', w: 0, r: 'losa', f: ['A P A', 'A A A'], marco: '#2b62a6' }],
  [[2540, 7316, 2672, 7316, 2672, 7490, 2540, 7490], '0001', 1, 0, 0, 8102, { c: '#f5f3ec', z: '#8c2b26', m: '#6d3a2c', w: 0, r: 'losa', f: ['V P V V A'], marco: '#8c2b26' }],
  [[2425, 6984, 2525, 6984, 2525, 7028, 2425, 7028], '0010', 1, 0, 0, 8103, { c: '#f5f3ec', z: '#8c2b26', m: '#8c2b26', w: 0, r: 'losa', f: ['P'], marco: '#8c2b26' }],
  // cuartos de la parroquia de San Bartolomé sobre la calle Abasolo
  [rect(-20.4, -19.6, -13.6, -14), '3330', 2, 0, 0, 8201, { c: '#a8875c', w: 2, r: 'losa', f: ['V V', 'V v'] }],
  [rect(-25.5, -34.4, -12.6, -19.7), '1033', 1, 3, 0, 8202, { c: '#b08c60', w: 2, f: ['V P V V'] }],
  [rect(-25.6, -66.4, -17.6, -34.5), '1033', 1, 5, 0, 8203, { c: '#efe7d2', z: '#8c2b26', w: 0, r: 'teja', f: ['V P V V Z V V P V'] }],
  [rect(-17.5, -53, -10.6, -46), '0330', 1, 5, 0, 8204, { c: '#efe7d2', z: '#8c2b26', w: 0, r: 'teja', f: ['P V'] }],
];
// bardas que se vieron en el recorrido: [x, n, material, alto dm] (5 = block azul claro con castillos, 6 = escuela)
const BARDAS = [[184.5, 1505, 5, 24], [191.4, 1531, 5, 24], [194, 1541, 5, 24], [187.6, 1549.6, 6, 27], [178.2, 1553, 6, 27], [170.5, 1559, 6, 27]];
export function ajusta(D, zonas = D.zonas) {
  for (const [x, n, mat, h] of BARDAS) { let k = -1, d = 6; D.bardas.forEach((b, i) => { const q = Math.hypot((b[0] + b[2]) / 20 - x, (b[1] + b[3]) / 20 - n); if (q < d) { d = q; k = i; } }); if (k >= 0) { const b = D.bardas[k]; b[5] = mat; b[4] = h; if (mat === 6) b.length = 7, b[7] = 0; } }
  // manzana de la plaza: se quitan las casas que aquí se modelan con portales
  const q = new Set(QUITA); D.casas[142][2] = 4; D.casas[142][6] = { ...D.casas[142][6], c: '#f3f5f6', z: '#2b62a6', m: '#2b62a6', w: 0, n: 4, marco: '#2b62a6' }; D.casas[30][6] = { ...D.casas[30][6], c: '#efe2c4', z: '#8c3b2c', w: 0, r: 'teja' }; D.casas = D.casas.filter((_, i) => !q.has(i)); D.casas.push(...CASAS_VC);
  D.bardas = D.bardas.filter(b => Math.hypot((b[0] + b[2]) / 20 - ARCO.x, (b[1] + b[3]) / 20 - ARCO.n) > 15 && !estorbaPortal(b[0] / 10, b[1] / 10, b[2] / 10, b[3] / 10)); D.milpas = D.milpas.filter(m => { let x = 0, n = 0, k = (m.length - 1) / 2; for (let i = 1; i < m.length; i += 2) { x += m[i] / 10 / k; n += m[i + 1] / 10 / k; } return !(x > -125 && x < -85 && n > -775 && n < -728); });
  const Z = Object.values(zonas).map(z => { const q = []; for (let i = 0; i < z.length; i += 2) q.push([z[i], z[i + 1]]); return q; });
  D.arboles = D.arboles.filter(a => !Z.some(q => dentro(q, a[0] / 10, a[1] / 10))); for (const a of [...ARBOLES, ...ARBOLES_PZ(E)]) D.arboles.push([a[0] * 10, a[1] * 10, a[2] * 10, a[3]]); for (const c of CASAS) D.casas.push(c); D.Z = Z; return D;
}
export const enZona = (D, x, n) => D.Z.some(q => dentro(q, x, n));
