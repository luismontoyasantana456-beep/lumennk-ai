"""Paso 2: banquetas, arroyo de la calle y huellas limpias de las casas (pegadas al paño de la calle)."""
import pickle
from comun import *
from shapely import STRtree
from shapely.geometry import LineString, Polygon, Point, MultiPolygon
from shapely.ops import unary_union
from shapely.ops import nearest_points
import time; T0 = time.time()

d = pickle.load(open(f'{TMP}/calles.pkl', 'rb'))
V, E, ES, segs, ancho, urb = d['V'], d['E'], d['ES'], d['segs'], d['ancho'].copy(), d['urb']
a, b = V[E[:, 0]], V[E[:, 1]]; M = (a + b) / 2
nom = np.array([segs[k]['n'] or '' for k in ES]); cl = np.array([segs[k]['cl'] for k in ES])

# --- manzanas modeladas a mano -------------------------------------------------------------
def cerca(x, y, r): return np.hypot(M[:, 0] - x, M[:, 1] - y) < r
LM = (nom == 'Calle Adolfo López Mateos') & (M[:, 0] > 60) & (M[:, 0] < 300) & (M[:, 1] > 840)
REV = (nom == 'Calle Revolución') & (M[:, 0] > 120)
ancho[REV] = np.clip(ancho[REV], 4.4, 6.2)
ancho[LM] = np.clip(ancho[LM], 3.6, 4.6)
centro = cerca(-180, -740, 210)
ancho[centro & np.isin(nom, ['Calle Hidalgo', 'Calle Aldama', 'Calle Mariano Abasolo', 'Avenida Independencia', 'Avenida Benito Juárez'])] = np.clip(ancho[centro & np.isin(nom, ['Calle Hidalgo', 'Calle Aldama', 'Calle Mariano Abasolo', 'Avenida Independencia', 'Avenida Benito Juárez'])], 4.2, 6.0)

# --- superficie: 0 asfalto, 1 concreto, 2 concreto estampado, 3 terraceria, 4 andador --------
sup = np.full(len(E), 1)
sup[np.isin(cl, ['secondary', 'tertiary', 'trunk', 'primary'])] = 0
sup[np.isin(cl, ['path', 'footway', 'cycleway', 'steps', 'pedestrian'])] = 4
rural = (urb < .18) & np.isin(cl, ['residential', 'service', 'unclassified', 'unknown', 'track'])
sup[rural] = 3; sup[cl == 'track'] = 3
sup[centro & ~np.isin(cl, ['service', 'footway', 'path'])] = 2
sup[REV] = 1; sup[LM] = 1
sup[LM & (M[:, 1] > 1470)] = 0
# que la superficie no cambie a cada rato: voto por tramo
for k in np.unique(ES):
    m = np.where(ES == k)[0]
    if segs[k]['n'] in ('Calle Adolfo López Mateos',) or len(m) < 2: continue
    v = np.bincount(sup[m], minlength=5); sup[m] = v.argmax()
banq = np.where((urb > .34) & (sup != 3) & (sup != 4), np.clip((ancho - 2.9) * .8, 0, 1.7), 0.)
banq[(banq < .55)] = 0
banq[LM & (M[:, 1] < 1180)] = 0                       # aqui hay guarnicion y pasto, sin banqueta
banq[LM & (M[:, 1] > 1180)] = .9
banq[REV & (M[:, 1] > 640) & (M[:, 1] < 1100)] = np.clip((ancho - 2.9) * .8, .9, 1.6)[REV & (M[:, 1] > 640) & (M[:, 1] < 1100)]
arroyo = ancho - banq


def cinta(idx, w):
    """Union de rectangulos + circulos con ancho variable."""
    ps = []
    for e in idx:
        p, q = a[e], b[e]; u = q - p; L = np.hypot(*u)
        if L < 1e-3: continue
        n = np.array([-u[1], u[0]]) / L * w[e]
        ps.append(Polygon([p + n, q + n, q - n, p - n])); ps.append(Point(*p).buffer(w[e], 8)); ps.append(Point(*q).buffer(w[e], 8))
    return unary_union(ps)


tipos = {}
usado = None
for s in (0, 2, 1, 3, 4):
    g = cinta(np.where(sup == s)[0], arroyo)
    g = g.buffer(2.2, 6).buffer(-2.2, 6).buffer(-.3).buffer(.3)
    if usado is not None: g = g.difference(usado)
    tipos[s] = g.simplify(.06); usado = g if usado is None else usado.union(g)
arroyo_t = usado
con = np.where(banq > 0)[0]
corr = cinta(range(len(E)), ancho).union(arroyo_t.buffer(.01))
corr = corr.buffer(1.2, 6).buffer(-1.2, 6)
band = cinta(con, ancho).buffer(1.2, 6).buffer(-1.2, 6).difference(arroyo_t.buffer(.0)).simplify(.05)
band = MultiPolygon([p for p in shapely.get_parts(band) if p.area > 1.2 and p.buffer(-.18).area > .3])
print(round(time.time() - T0), 's'); print('arroyo ha', round(arroyo_t.area / 1e4, 2), 'banqueta ha', round(band.area / 1e4, 2))

# --- zonas a mano ---------------------------------------------------------------------------
libres = [p for p in shapely.get_parts(mundo().difference(corr)) if p.area > 30]
arb = STRtree(libres)
def manzana(x, y):
    i = [k for k in arb.query(Point(x, y)) if libres[k].contains(Point(x, y))]
    return libres[i[0]] if i else None
Z_SM = manzana(240, 726)
blq = manzana(-130, -700)
# la manzana de San Bartolome: se modela a mano la parte oeste (atrio, parroquia, palacio, auditorio)
corte = Polygon([(-300, -620), (-98, -620), (-98.5, -700), (-97, -735), (-112, -732), (-116, -800), (-300, -800)])
Z_VC = blq.intersection(corte); Z_PL = manzana(-236, -735)
print('San Mateo manzana', [round(v, 1) for v in Z_SM.bounds], round(Z_SM.area), '| parroquia', [round(v, 1) for v in Z_VC.bounds], '| plaza', [round(v, 1) for v in Z_PL.bounds], round(Z_PL.area))
zonas = unary_union([Z_SM, Z_VC, Z_PL]).buffer(.5)

# --- casas ------------------------------------------------------------------------------------
# la calle se corta en losetas para no comparar cada casa con toda la red
LT = 120.
losetas = {}
def loseta(p):
    c = p.centroid; k = (int(np.floor(c.x / LT)), int(np.floor(c.y / LT)))
    if k not in losetas:
        x, y = k[0] * LT, k[1] * LT
        q = shapely.clip_by_rect(corr, x - 60, y - 60, x + LT + 60, y + LT + 60)
        if not q.is_valid: q = q.buffer(0)
        # el borde de la loseta no cuenta como paño de calle
        lin = q.boundary.difference(shapely.box(x - 59.9, y - 59.9, x + LT + 59.9, y + LT + 59.9).boundary.buffer(.2)) if not q.is_empty else q
        losetas[k] = (q.buffer(.02), lin)
    return losetas[k]
H = Alturas()
caja = mundo(); casas = [p for p in d['casas'] if caja.contains(p.centroid) and not zonas.intersects(p.centroid)]
mayor = lambda g: max((z for z in shapely.get_parts(g) if z.geom_type == 'Polygon'), key=lambda z: z.area, default=None)


def limpiar(p):
    q0, bor = loseta(p); A = p.area
    if q0.intersects(p):
        p = mayor(p.difference(q0))
        if p is None or p.area < 10 or p.area < .3 * A: return None
    if bor.is_empty: return p.simplify(.3)
    # pegar al paño los muros que quedan a menos de 2.2 m de la banqueta
    c = shapely.get_coordinates(p.exterior)[:-1]; pts = shapely.points(c); ds = shapely.distance(pts, bor); m = (ds < 2.2) & (ds > .03)
    if m.any() and (ds < 2.2).sum() >= 2:
        c = c.copy(); c[m] = [nearest_points(bor, q)[0].coords[0] for q in pts[m]]
        q = Polygon(c); q = q if q.is_valid else mayor(q.buffer(0))
        q = mayor(q.difference(q0)) if q is not None else None
        if q is not None and .6 * p.area < q.area < 1.8 * p.area + 20: p = q
    return p.simplify(.3)


partes = [q for q in map(limpiar, casas) if q is not None]
print('limpias', len(partes), round(time.time() - T0), 's')
# quitar encimes (las mas grandes mandan)
orden = np.argsort([-p.area for p in partes]); fin = []; 
tr = STRtree(partes); puesto = {}
for i in orden:
    p = partes[i]
    for j in tr.query(p):
        if j in puesto and j != i and puesto[j].intersects(p):
            q = p.difference(puesto[j].buffer(.03, join_style=2)); q = max(shapely.get_parts(q), key=lambda z: z.area, default=None)
            if q is None or q.geom_type != 'Polygon': p = None; break
            p = q
    if p is None or p.is_empty or p.area < 9 or p.area < .4 * partes[i].area: continue
    p = p.simplify(.35)
    if p.is_valid and p.geom_type == 'Polygon' and p.area > 9: puesto[i] = Polygon(p.exterior)
fin = list(puesto.values()); print('casas', len(casas), '->', len(fin))

# --- altura -> pisos ---------------------------------------------------------------------------
alt = []
for p in fin:
    x0, y0, x1, y1 = p.bounds; gx, gy = np.meshgrid(np.arange(x0 + .25, x1, .75), np.arange(y0 + .25, y1, .75)); gx, gy = gx.ravel(), gy.ravel()
    m = shapely.contains_xy(p, gx, gy)
    alt.append(np.percentile(H(gx[m], gy[m]), 70) if m.sum() > 2 else 3.)
alt = np.array(alt); print('alturas', np.percentile(alt, [5, 25, 50, 75, 90, 97, 99.5]).round(1))
pickle.dump(dict(V=V, E=E, ES=ES, segs=segs, ancho=ancho, urb=urb, sup=sup, banq=banq, arroyo=arroyo, tipos=tipos, band=band, corr=corr, arroyo_t=arroyo_t,
                 Z_SM=Z_SM, Z_VC=Z_VC, Z_PL=Z_PL, casas=fin, alt=alt, LM=LM, REV=REV, nom=nom), open(f'{TMP}/casas.pkl', 'wb'))
