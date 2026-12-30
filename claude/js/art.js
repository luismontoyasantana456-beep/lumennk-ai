// Ilustraciones de estudio, dibujadas en SVG. Son texto fijo: aquí nunca entra contenido de fuera.
import { SHRIMP } from './logo.js';

const R = '#D9381E', RD = '#A32411', H = '#F2A73B', V = '#7C5CFC', C = '#5BC8E8', S = '#0F4C5C', W = '#fff', K = '#2B1B17', CR = '#FBEBD3', WOOD = '#D9A066';
const svg = (w, h, body, cls = '') => `<svg class="arte ${cls}" viewBox="0 0 ${w} ${h}" aria-hidden="true">${body}</svg>`;
const rect = (x, y, w, h, f, r = 0, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" ${more}/>`;
const path = (d, f = 'none', more = '') => `<path d="${d}" fill="${f}" ${more}/>`;
const line = (d, c, w = 3) => path(d, 'none', `stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`);
const dot = (x, y, r, f, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${more}/>`;
const word = (x, y, s, f, size, more = '') => `<text x="${x}" y="${y}" fill="${f}" font-family="Poppins,sans-serif" font-weight="600" font-size="${size}" ${more}>${s}</text>`;

/** Libro acostado, visto de frente. */
const flat = (x, y, w, h, c, dark) => rect(x, y, w, h, c, 5) + rect(x + 14, y + 5, w - 14, h - 10, W) + line(`M${x + 18} ${y + h / 2}H${x + w - 4}`, '#E6DACA', 2) + rect(x, y, 16, h, dark, 5);
/** Libro de pie en un estante. */
const book = (x, base, w, h, c, i) => `<g class="lomo" style="--i:${i}">${rect(x, base - h, w, h, c, 3)}${rect(x + 4, base - h + 10, w - 8, 4, 'rgb(255 255 255/.55)', 2)}${rect(x + 4, base - 16, w - 8, 4, 'rgb(255 255 255/.55)', 2)}</g>`;
const shelf = (x, y, list) => { let at = x + 10; return list.map(([w, h, c], i) => { const b = book(at, y, w, h, c, i); at += w + 3; return b; }).join('') + rect(x, y, at - x + 8, 9, WOOD, 4); };
/** Libro abierto con una hoja que pasa. */
const open = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})">${path('M0 6Q-46 -12 -92 2V62Q-46 48 0 66Q46 48 92 62V2Q46 -12 0 6Z', RD)}${path('M0 4Q-44 -14 -86 0V54Q-44 40 0 58Z', W)}${path('M0 4Q44 -14 86 0V54Q44 40 0 58Z', '#FFF9F0')}
  ${[14, 24, 34].map((d) => line(`M-74 ${d - 4}Q-44 ${d - 14} -12 ${d + 2}`, '#D9CBBB', 2.5) + line(`M12 ${d + 2}Q44 ${d - 14} 74 ${d - 4}`, '#D9CBBB', 2.5)).join('')}<g class="hoja">${path('M0 4Q44 -14 86 0V54Q44 40 0 58Z', '#F6EBDC')}</g></g>`;

/** Escena principal: el camarón anuncia desde una pila de libros y de la trompeta salen los temas. */
export const scene = () => svg(640, 470, `
  ${path('M70 90Q160 -10 330 26T600 130Q650 260 570 380H60Q-10 220 70 90Z', '#FBF1E1', 'class="mancha"')}
  ${shelf(56, 132, [[20, 74, S], [16, 62, H], [24, 82, R], [18, 68, V], [22, 76, C], [16, 58, RD]])}
  <g class="lampara">${path('M112 262L36 402H214L150 250Z', 'url(#luz)', 'class="luz"')}${line('M76 402L62 316L118 252', K, 7)}${path('M94 246L134 218Q166 226 164 262L108 284Z', R)}${rect(44, 396, 66, 10, K, 5)}</g>
  ${open(262, 340, 1)}
  ${flat(384, 372, 190, 34, S, '#0A3641')}${flat(400, 338, 168, 34, H, '#C97F16')}${flat(390, 308, 180, 30, V, '#5A3FD0')}
  <g class="toca"><g transform="translate(396 118) scale(5.9)" shape-rendering="crispEdges" class="camaron">${SHRIMP}</g></g>
  <g class="temas">${[['π', R, 44, -70, -120], ['E=mc²', S, 28, -190, -80], ['H₂O', V, 32, -60, -40], ['Aa', '#C97F16', 36, -150, -10], ['∑', S, 40, -20, -165], ['x²', V, 34, -118, -170]].map(([t, c, s, x, y], i) => `<g class="vuela" style="--i:${i};--x:${x}px;--y:${y}px">${word(384, 218, t, c, s, 'text-anchor="middle"')}</g>`).join('')}</g>
  ${rect(20, 406, 600, 14, WOOD, 7)}${rect(56, 420, 14, 50, '#BE8650')}${rect(570, 420, 14, 50, '#BE8650')}
  <defs><linearGradient id="luz" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#FFD98A" stop-opacity=".85"/><stop offset="1" stop-color="#FFD98A" stop-opacity=".1"/></linearGradient></defs>`, 'escena');

/* Ilustraciones de cada sección, 200 x 150 */
const pencil = (x, y, a) => `<g transform="translate(${x} ${y}) rotate(${a})"><g class="lapiz">${rect(-7, -70, 14, 56, H)}${rect(-7, -80, 14, 12, R, 4)}${path('M-7 -14H7L0 4Z', CR)}${path('M-3 -4H3L0 4Z', K)}</g></g>`;
export const SECTION = {
  investigacion: () => svg(200, 150, flat(24, 112, 140, 24, S, '#0A3641') + flat(34, 88, 124, 24, R, RD) + flat(28, 66, 118, 22, C, '#2F9CBD') + `<g class="lupa">${line('M128 72L160 108', K, 11)}${dot(106, 48, 34, 'rgb(219 243 250/.85)', `stroke="${K}" stroke-width="8"`)}${line('M88 40Q94 28 108 27', W, 5)}</g>`),
  examenes: () => svg(200, 150, rect(48, 12, 100, 128, W, 8, `stroke="${K}" stroke-width="4"`) + rect(76, 4, 44, 18, H, 6) + [44, 72, 100].map((y, i) => rect(62, y - 9, 18, 18, CR, 4) + `<path class="palomita" style="--i:${i}" pathLength="1" d="M65 ${y}l5 6 10-13" fill="none" stroke="${i === 2 ? R : '#1D7A4C'}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>` + line(`M90 ${y}H${132 - i * 8}`, '#D9CBBB', 5)).join('') + pencil(158, 126, 24)),
  documentos: () => svg(200, 150, `<g class="abanico" style="--g:-9deg">${rect(52, 24, 84, 108, C, 8)}</g><g class="abanico" style="--g:6deg">${rect(60, 20, 84, 108, H, 8)}</g>` + rect(56, 26, 88, 110, W, 8, `stroke="${K}" stroke-width="4"`) + rect(68, 40, 40, 8, R, 4) + [60, 74, 88, 102, 116].map((y, i) => line(`M70 ${y}H${[128, 118, 130, 110, 122][i]}`, '#D9CBBB', 5)).join('') + `<g class="marca">${path('M118 22h18v38l-9-8-9 8z', V)}</g>`),
  progreso: () => svg(200, 150, [[34, 46, C], [72, 70, V], [110, 98, R]].map(([x, h, c], i) => rect(x, 136 - h, 30, h, c, 5, `class="barra" style="--i:${i}"`)).join('') + rect(22, 134, 134, 8, K, 4) + `<g class="birrete">${path('M150 22L196 40L150 58L104 40Z', K)}${path('M126 50V68Q150 80 174 68V50L150 60Z', S)}${line('M188 43V70', H, 4)}${dot(188, 74, 5, H)}</g>`),
  ajustes: () => svg(200, 150, open(100, 66, 0.9)),
};

/* Materias, 120 x 90 */
export const SUBJECTS = [
  ['Matemáticas', '#E9E4FF', path('M18 74L78 74L78 18Z', V) + path('M58 62H66V54', 'none', `stroke="${W}" stroke-width="3"`) + dot(94, 34, 15, 'none', `stroke="${R}" stroke-width="5"`) + word(86, 78, 'π', K, 30)],
  ['Física', '#DDF3FA', [0, 60, 120].map((a) => `<ellipse cx="60" cy="45" rx="44" ry="15" fill="none" stroke="${S}" stroke-width="3.5" transform="rotate(${a} 60 45)"/>`).join('') + dot(60, 45, 8, R) + `<g class="orbita">${dot(104, 45, 5, H)}${dot(38, 7, 5, H)}</g>`],
  ['Química', '#FFE9D6', path('M50 12H70V38L92 76Q94 82 88 82H32Q26 82 28 76L50 38Z', W, `stroke="${K}" stroke-width="4"`) + path('M42 56H78L88 75Q89 78 86 78H34Q31 78 32 75Z', H) + [[50, 70], [62, 66], [70, 72]].map(([x, y], i) => dot(x, y, 4, W, `class="burbuja" style="--i:${i}"`)).join('') + line('M46 12H74', K, 5)],
  ['Biología', '#E2F2E4', path('M60 82Q22 66 30 20Q74 18 88 48Q90 74 60 82Z', '#3E9B5F') + line('M36 26Q56 48 62 84M46 38L62 36M54 54L76 52M50 46L42 56M57 62L50 70', '#E2F2E4', 3)],
  ['Historia', '#FBEBD3', path('M20 34L60 12L100 34Z', R) + rect(22, 34, 76, 7, RD) + [28, 47, 66, 85].map((x) => rect(x, 43, 9, 30, WOOD, 2)).join('') + rect(18, 74, 84, 9, RD, 2)],
  ['Lengua y literatura', '#FDE1DB', open(60, 34, 0.56) + `<g class="pluma">${path('M96 6Q74 14 66 46Q92 40 96 6Z', S)}${line('M92 12L60 54', K, 2.5)}</g>`],
  ['Inglés', '#DDF3FA', path('M14 16H70Q76 16 76 22V48Q76 54 70 54H36L24 66V54H20Q14 54 14 48Z', S) + word(24, 45, 'Hi!', W, 24) + path('M62 40H102Q108 40 108 46V66Q108 72 102 72H98V82L86 72H62Q56 72 56 66V46Q56 40 62 40Z', H) + word(64, 65, '¡Hola!', K, 14)],
  ['Programación', '#E9E4FF', rect(16, 14, 88, 56, K, 6) + rect(22, 20, 76, 44, '#3B2A55', 3) + line('M42 32L32 42L42 52M78 32L88 42L78 52', C, 4) + line('M64 30L56 54', H, 4) + rect(8, 72, 104, 9, '#8C7B75', 4)],
].map(([name, bg, art]) => ({ name, bg, art: svg(120, 90, art) }));

/** Libro que pasa las hojas mientras se espera. */
export const loader = () => svg(120, 90, open(60, 28, 0.6), 'libro');
