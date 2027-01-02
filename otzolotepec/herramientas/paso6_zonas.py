"""Paso 6: contorno de los tres lugares modelados a mano (atrio de San Mateo, atrio de San Bartolome y Plaza Hidalgo)."""
import pickle, json
from comun import *

d = pickle.load(open(f'{TMP}/casas.pkl', 'rb')); sal = {}
for k, n in (('Z_SM', 'san_mateo'), ('Z_VC', 'san_bartolome'), ('Z_PL', 'plaza')):
    g = d[k]; g = max(shapely.get_parts(g), key=lambda p: p.area) if g.geom_type != 'Polygon' else g
    g = shapely.geometry.polygon.orient(g.simplify(.05), 1.)
    sal[n] = [round(float(v), 2) for v in np.array(g.exterior.coords)[:-1].ravel()]
    print(n, [round(v, 1) for v in g.bounds], round(g.area), len(sal[n]) // 2, 'puntos', sal[n])
json.dump(sal, open(os.path.join(JUEGO, 'datos', 'zonas.json'), 'w'), separators=(',', ':'))
