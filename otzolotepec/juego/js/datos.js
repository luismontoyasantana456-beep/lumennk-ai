// Carga de archivos con avance real.
export async function cargaDatos(nombres, avance) {
  const pes = { pisos: 2346, casas: 884, bardas: 523, milpas: 348, calles: 323, guarniciones: 296, arboles: 122, sierra: 93, fuera: 86, postes: 77, relieve: 52, marco: 23, zonas: 3, texturas: 2 }, tot = nombres.reduce((s, n) => s + (pes[n] || 20), 0); let va = 0; const D = {};
  await Promise.all(nombres.map(async n => { const r = await fetch(`datos/${n}.json`); if (!r.ok) throw new Error(`No se pudo leer ${n} (${r.status})`); D[n] = await r.json(); va += pes[n] || 20; avance(va / tot, n); })); return D;
}
export const ARCHIVOS = ['relieve', 'pisos', 'guarniciones', 'calles', 'casas', 'bardas', 'postes', 'arboles', 'milpas', 'fuera', 'marco', 'sierra', 'zonas', 'texturas'];
