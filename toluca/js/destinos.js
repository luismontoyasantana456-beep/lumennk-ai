// Lugares para viajar: texto del letrero, nombre completo, punto de llegada (x este, z sur), rumbo y, si hace falta, inclinacion de la vista (v) en grados.
// c: pareja de colores del letrero, como los que llevan los camiones en el parabrisas.
export const COLOR_LETRERO = { rojo: ['#fbfcf8', '#c4161f'], azul: ['#fbfcf8', '#1b489c'], negro: ['#f6f23a', '#101010'], verde: ['#1a6b3b', '#fdfef6'], naranja: ['#ff8a1f', '#101010'], blanco: ['#1b489c', '#fbfcf8'], guinda: ['#fbfcf8', '#7c1332'] };
export const DESTINOS = [
  { id: 'centro', t: 'CENTRO', n: 'Plaza de los Mártires', g: 'Centro de Toluca', c: 'rojo', x: 5, z: 30, a: 355, r: 190, p: 1 },
  { id: 'catedral', t: 'CATEDRAL', n: 'Catedral de Toluca', g: 'Centro de Toluca', c: 'rojo', x: -20, z: 40, a: 195, v: 11, r: 70 },
  { id: 'portales', t: 'PORTALES', n: 'Los Portales', g: 'Centro de Toluca', c: 'rojo', x: -20, z: 170, a: 140, r: 110 },
  { id: 'cosmo', t: 'COSMOVITRAL', n: 'Cosmovitral', g: 'Centro de Toluca', c: 'blanco', x: 276, z: -75, a: 56, r: 90, p: 1 },
  { id: 'bellas', t: 'BELLAS ARTES', n: 'Museo de Bellas Artes', g: 'Centro de Toluca', c: 'rojo', x: 27, z: -146, a: 52, v: 7, r: 50 },
  { id: 'teatro', t: 'TEATRO MORELOS', n: 'Teatro Morelos', g: 'Centro de Toluca', c: 'guinda', x: -197, z: 93, a: 305, r: 70 },
  { id: 'alameda', t: 'ALAMEDA', n: 'Parque Cuauhtémoc, La Alameda', g: 'Centro de Toluca', c: 'verde', x: -622, z: 292, a: 85, r: 150 },
  { id: 'mercado', t: 'MERCADO 16', n: 'Mercado 16 de Septiembre', g: 'Centro de Toluca', c: 'naranja', x: 551, z: -246, a: 326, r: 90 },
  { id: 'estadio', t: 'ESTADIO', n: 'Estadio Nemesio Díez', g: 'Centro de Toluca', c: 'rojo', x: -1118, z: 529, a: 132, r: 140, p: 1 },
  { id: 'galt', t: 'GALERÍAS TOLUCA', n: 'Galerías Toluca', g: 'Plazas', c: 'negro', x: 3583, z: 447, a: 355, r: 200, p: 1 },
  { id: 'galm', t: 'GALERÍAS METEPEC', n: 'Galerías Metepec', g: 'Plazas', c: 'negro', x: 3830, z: 3928, a: 353, r: 330, p: 1 },
  { id: 'town', t: 'TOWN SQUARE', n: 'Town Square Metepec', g: 'Plazas', c: 'negro', x: 5364, z: 2838, a: 5, r: 190, p: 1 },
  { id: 'p2', t: 'PREPA 2', n: 'Plantel Nezahualcóyotl', g: 'UAEMéx', c: 'verde', x: 2529, z: 1238, a: 347, r: 130, p: 1 },
  { id: 'p1', t: 'PREPA 1', n: 'Plantel Adolfo López Mateos', g: 'UAEMéx', c: 'verde', x: -40, z: 1524, a: 345, r: 130 },
  { id: 'p3', t: 'PREPA 3', n: 'Plantel Cuauhtémoc', g: 'UAEMéx', c: 'verde', x: 1279, z: -1463, a: 270, r: 130 },
  { id: 'p4', t: 'PREPA 4', n: 'Plantel Ignacio Ramírez', g: 'UAEMéx', c: 'verde', x: -1440, z: -273, a: 335, r: 130 },
  { id: 'p5', t: 'PREPA 5', n: 'Plantel Ángel María Garibay', g: 'UAEMéx', c: 'verde', x: 1244, z: 3587, a: 318, r: 130 },
  { id: 'rectoria', t: 'RECTORÍA', n: 'Edificio de Rectoría', g: 'UAEMéx', c: 'verde', x: 262, z: 690, a: 150, v: 4, r: 100 },
  { id: 'cu', t: 'C.U.', n: 'Ciudad Universitaria', g: 'UAEMéx', c: 'verde', x: -2050, z: 815, a: 280, r: 420, p: 1 },
  { id: 'terminal', t: 'TERMINAL', n: 'Terminal de Autobuses', g: 'Transporte y más', c: 'naranja', x: 1445, z: 1640, a: 290, r: 190, p: 1 },
  { id: 'tren', t: 'TREN INSURGENTE', n: 'Estación Toluca Centro', g: 'Transporte y más', c: 'guinda', x: 1694, z: 2415, a: 231, r: 150, p: 1, anden: 'Toluca Centro' },
  { id: 'torres', t: 'LAS TORRES', n: 'Torres Bicentenario', g: 'Transporte y más', c: 'azul', x: 2952, z: 627, a: 327, v: 9, r: 130 },
  { id: 'metepec', t: 'METEPEC', n: 'Centro de Metepec', g: 'Transporte y más', c: 'azul', x: 5462, z: 4503, a: 125, r: 170 },
  { id: 'calvario', t: 'CALVARIO', n: 'Cerro del Calvario, Metepec', g: 'Transporte y más', c: 'azul', x: 5427, z: 4618, a: 196, r: 130 },
];
