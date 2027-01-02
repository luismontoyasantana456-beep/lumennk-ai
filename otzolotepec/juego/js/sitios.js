// Lugares por descubrir y puntos de viaje rápido. g = hacia dónde se mira al llegar (grados desde el norte).
import { aMundoVC } from './iglesia_vc.js';
import { aMundoSM } from './sanmateo.js';
import { KIOSCO } from './atrio_sm.js';
import { QUIOSCO, ARCO } from './centro.js';

const SM = 'San Mateo Mozoquilpan', VC = 'Villa Cuauhtémoc', vc = (a, c) => { const p = aMundoVC(a, c); return { x: p[0], n: p[1] }; }, sm = (a, c) => { const p = aMundoSM(a, c); return { x: p[0], n: p[1] }; };
export const TORRE = { ...sm(1.12, -.425), alto: 6.98, puerta: { x: 232.6, n: 734.0 } };     // campanario de San Mateo
export const LUGARES = [
  { id: 'igsm', nom: 'Iglesia de San Mateo Apóstol', loc: SM, x: 222, n: 725.5, r: 9, v: [205.6, 725.5, 93], txt: 'Capilla dedicada en 1743; el edificio actual es de alrededor de 1753 a 1763 y está catalogado por el INAH. En 2022 era amarilla, en 2024 blanca con ocre y desde 2025 es blanca con rojo. En el menú puedes verla de los tres colores.' },
  { id: 'nave', nom: 'Dentro de San Mateo', loc: SM, ...sm(5.95, -16), r: 7, txt: 'La fiesta grande del pueblo es el 21 de septiembre, día de San Mateo. El 1 y 2 de septiembre se celebra a la Virgen de los Remedios.' },
  { id: 'torre', nom: 'Campanario de San Mateo', loc: SM, x: TORRE.x, n: TORRE.n, r: 1.6, alto: true, txt: 'Desde aquí se ven las milpas, las azoteas de Mozoquilpan y, hacia el suroeste, el Nevado de Toluca. Toca la campana.' },
  { id: 'kiosco', nom: 'Kiosco del atrio', loc: SM, x: KIOSCO.x, n: KIOSCO.n, r: 5, txt: 'Bancas de hierro, jardineras y sombra para platicar frente a la iglesia.' },
  { id: 'alm', nom: 'Calle Adolfo López Mateos', loc: SM, x: 168, n: 883, r: 20, v: [192, 878.4, 281], txt: 'Unos 800 metros de concreto claro, desde el centro de San Mateo hasta la secundaria: casas de block, bardas largas y milpas entre lote y lote. Está armada cuadra por cuadra con vistas de calle de 2023 y 2024.' },
  { id: 'almc', nom: 'La esquina de los vinos y licores', loc: SM, x: 137.4, n: 1261, r: 16, v: [139.3, 1256.8, 331], txt: 'A media calle López Mateos: la vinatería con andamios, la casa amarilla del triple arco y, atrás, la casa naranja con cisnes en el balcón.' },
  { id: 'sec', nom: 'Secundaria Adolfo López Mateos', loc: SM, x: 205, n: 1562, r: 26, v: [184.6, 1478, 8], txt: 'La calle termina junto a la secundaria que lleva su mismo nombre, entre milpas y con los cerros de fondo.' },
  { id: 'milpa', nom: 'Las milpas', loc: SM, x: 0, n: 0, r: 0, milpa: true, txt: 'El maíz crece entre las casas de Mozoquilpan. Puedes caminar entre los surcos.' },
  { id: 'arco', nom: 'Arco de Otzolotepec', loc: VC, x: ARCO.x, n: ARCO.n, r: 11, v: [-501.5, -557.8, 321], txt: 'Piedra volcánica y arcos de tabique en la entrada por la calle Industria. El medallón lleva el glifo del municipio: en náhuatl, Otzolotepec es «en el cerro del ocelote».' },
  { id: 'plaza', nom: 'Plaza Hidalgo', loc: VC, x: -229, n: -756, r: 11, v: [-226.5, -768.5, 8], txt: 'El corazón de Villa Cuauhtémoc, cabecera de Otzolotepec: árboles grandes, jardineras y el asta bandera, entre el palacio, la parroquia y los portales.' },
  { id: 'quiosco', nom: 'Quiosco de la plaza', loc: VC, x: QUIOSCO.x, n: QUIOSCO.n, r: 5.6, txt: 'Ocho columnas de piedra rojiza y techo de teja con linternilla. En modo fiesta, aquí toca la banda.' },
  { id: 'mosaico', nom: 'Mosaico de Otzolotepec', loc: VC, x: -227.6, n: -731.2, r: 5.5, txt: 'Una jardinera ovalada e inclinada, cubierta con el nombre del municipio en mosaico.' },
  { id: 'letras', nom: 'Letras de Villa Cuauhtémoc', loc: VC, x: -222, n: -743, r: 6, v: [-229.5, -747.6, 58], txt: 'Las letras rojas de la plaza, con la torre de San Bartolomé atrás: la foto obligada.' },
  { id: 'portales', nom: 'Los portales', loc: VC, x: -256.5, n: -749, r: 7, v: [-247.6, -755, 318], txt: 'Corredores de arcos rebajados sobre columnas cuadradas. Debajo están los comercios; camina por la sombra.' },
  { id: 'palacio', nom: 'Palacio Municipal', loc: VC, x: -200.5, n: -760, r: 9, v: [-214, -762, 80], txt: 'Fachada crema de dos niveles, balcones corridos y un remate ondulado con reloj al centro.' },
  { id: 'patio', nom: 'Patio del palacio', loc: VC, x: -177, n: -756, r: 9, txt: 'La puerta está abierta: cruza el zaguán y llegas a un patio de arcos con fuente.' },
  { id: 'angeles', nom: 'Andador de los ángeles', loc: VC, ...vc(0, 34), r: 8, txt: 'El camino a la parroquia va entre cipreses y dos filas de ángeles blancos sobre pilares.' },
  { id: 'parroquia', nom: 'Parroquia de San Bartolomé Apóstol', loc: VC, ...vc(0, 9), r: 9, v: [...aMundoVC(0, 46.5), 79], txt: 'Parroquia desde 1708. Torre de dos cuerpos, portada de cantera y cúpula roja con cruces blancas. El sismo de 2017 la dañó. Su fiesta es el 24 de agosto.' },
  { id: 'retablo', nom: 'Retablo mayor', loc: VC, ...vc(0, -37), r: 9, txt: 'Madera tallada y dorada de Francisco Xavier de Olivares (1724 a 1726), con pinturas de José de Ibarra. Al centro, San Bartolomé.' },
];
// nombre del lugar donde se está parado cuando no hay calle
export function zona(x, n, D, dentro) { const Z = D.zonas, P = k => { if (!P[k]) { const a = []; for (let i = 0; i < Z[k].length; i += 2) a.push([Z[k][i], Z[k][i + 1]]); P[k] = a; } return P[k]; }; if (x > 202 && x < 255 && n > 698 && n < 750) return 'Atrio de San Mateo'; if (x > -199 && x < -155 && n > -778 && n < -735) return 'Palacio Municipal'; if (dentro(P('plaza'), x, n)) return 'Plaza Hidalgo'; if (dentro(P('san_bartolome'), x, n)) return 'Atrio de San Bartolomé'; return null; }
export const localidad = n => n > 330 ? SM : n < -330 ? VC : 'Entre la Villa y San Mateo';
