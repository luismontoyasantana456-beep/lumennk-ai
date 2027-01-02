"""Paso 4: escribe los archivos que lee el juego (juego/datos)."""
import pickle, time, sys
from comun import *
import mapbox_earcut as earcut
from scipy import ndimage as ni
from shapely import STRtree
from shapely.geometry import Point, Polygon, box
from lugares import LETREROS, CASAS_REALES

T0 = time.time(); D = os.path.join(JUEGO, 'datos'); os.makedirs(D, exist_ok=True)
d = pickle.load(open(f'{TMP}/casas.pkl', 'rb')); l = pickle.load(open(f'{TMP}/lotes.pkl', 'rb'))
V, E, ES, segs, corr, casas, alt = (d[k] for k in ('V', 'E', 'ES', 'segs', 'corr', 'casas', 'alt'))
rng = np.random.default_rng(1753)
dm = lambda v: [int(round(float(q) * 10)) for q in v]
def di(t): print(f'{time.time() - T0:5.1f}s', t, flush=True)

# ---- relieve: malla de 35 m --------------------------------------------------------------------
P = 35.; GX = np.arange(-1590, 1560 + 1, P); GY = np.arange(-1995, 1995 + 1, P); nx, ny = len(GX), len(GY)
R = Relieve(); gx, gy = np.meshgrid(GX, GY); Z = ni.gaussian_filter(R(gx, gy), .8, mode='nearest')
def plano(zona, r0, r1):                                              # terrazas planas donde estan las iglesias
    global Z
    dd = shapely.distance(shapely.points(gx.ravel(), gy.ravel()), zona).reshape(gx.shape); c = zona.centroid
    z = float(R(c.x, c.y)); w = np.clip((r1 - dd) / (r1 - r0), 0, 1); w = w * w * (3 - 2 * w); Z = Z * (1 - w) + z * w
plano(d['Z_SM'], 42, 150); plano(d['Z_VC'].union(d['Z_PL']), 42, 170)
Z0 = 2500.; Zi = np.round((Z - Z0) * 20).astype(int)                   # pasos de 5 cm
json.dump(dict(x0=-1590, y0=-1995, paso=35, nx=nx, ny=ny, z0=Z0, k=20, z=Zi.ravel().tolist()), open(f'{D}/relieve.json', 'w'), separators=(',', ':'))
Zg = Zi / 20.
def suelo(x, y):
    """Altura exacta sobre los triangulos de la malla (misma diagonal que en el juego)."""
    u = np.clip((np.asarray(x) - GX[0]) / P, 0, nx - 1.0001); v = np.clip((np.asarray(y) - GY[0]) / P, 0, ny - 1.0001)
    i, j = np.floor(u).astype(int), np.floor(v).astype(int); f, g = u - i, v - j
    a, b, c, e = Zg[j, i], Zg[j, i + 1], Zg[j + 1, i], Zg[j + 1, i + 1]
    return np.where(f >= g, a + (b - a) * f + (e - b) * g, a + (e - c) * f + (c - a) * g)
di(f'relieve {nx}x{ny} de {Zg.min():.1f} a {Zg.max():.1f}')

# ---- milpas: tablas rectas dentro del campo libre ------------------------------------------------
campo = mundo(-4).difference(shapely.union_all([p.buffer(8.5, 3) for p in casas])).difference(corr.buffer(1.2, 3)).difference(shapely.union_all([d['Z_SM'], d['Z_VC'], d['Z_PL']]).buffer(3))
campo = campo.buffer(-3, join_style=2).buffer(3, join_style=2).simplify(.8)
agua = leer('water')[0]; campo = campo.difference(shapely.union_all([a for a in agua if a.intersects(mundo())]).buffer(4.5, 3))
th = np.radians(8.); rot = np.array([[np.cos(th), -np.sin(th)], [np.sin(th), np.cos(th)]]); G = 260.
def hh(*a):
    h = np.zeros(np.broadcast(*a).shape, np.uint32)
    for k, q in enumerate(a): h = (h * np.uint32(2654435761) + (np.asarray(q).astype(np.int64) & 0xffffffff).astype(np.uint32) * np.uint32(40503 + 2 * k) + np.uint32(97)); h ^= h >> 13
    return float(((h % 10007) / 10007.).ravel()[0])
piezas = [p for p in shapely.get_parts(campo) if p.area > 300]; tp = STRtree(piezas); parcelas = []
A1 = np.array([1])
for ci in range(-10, 10):
    for cj in range(-10, 10):
        c0 = rot @ [(ci + .5) * G, (cj + .5) * G]
        if abs(c0[0]) > 1900 or abs(c0[1]) > 2300: continue
        a_, b_ = np.array([ci]), np.array([cj]); ns = hh(a_, b_) < .6; an = 16 + 16 * hh(a_, b_, a_ * 0 + 5); la = 85 + 90 * hh(a_, b_, a_ * 0 + 9)
        for pa in range(int(np.floor((ci if ns else cj) * G / an)) - 1, int((((ci if ns else cj) + 1) * G) / an) + 2):
            for pb in range(int(np.floor((cj if ns else ci) * G / la)) - 1, int((((cj if ns else ci) + 1) * G) / la) + 2):
                u0, u1 = max(pa * an, (ci if ns else cj) * G), min((pa + 1) * an, ((ci if ns else cj) + 1) * G); v0, v1 = max(pb * la, (cj if ns else ci) * G), min((pb + 1) * la, ((cj if ns else ci) + 1) * G)
                if u1 - u0 < 5 or v1 - v0 < 12: continue
                q = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]; q = q if ns else [(y, x) for x, y in q][::-1]
                h = hh(a_, b_, np.array([pa]), np.array([pb])); cl = 1 if h < .62 else 2 if h < .86 else 3
                poly = Polygon(np.array(q) @ rot.T).buffer(-.55, join_style=2)
                for k in tp.query(poly, predicate='intersects'):
                    for g in shapely.get_parts(poly.intersection(piezas[k])):
                        if g.geom_type == 'Polygon' and g.area > 120 and g.buffer(-2.4).area > 20:
                            c = g.centroid; cc = 1 if (20 < c.x < 112 and 872 < c.y < 932) else cl
                            parcelas.append((cc, int(ns), Polygon(g.exterior).simplify(.5)))
di(f'parcelas {len(parcelas)}, milpa {sum(p[2].area for p in parcelas if p[0] == 1) / 1e4:.0f} ha')
lineas_json(f'{D}/milpas.json', [[n, *dm(np.array(p.exterior.coords)[:-1].ravel())] for c, n, p in parcelas if c == 1])

# ---- pisos: poligonos cortados con la malla del relieve, para que asienten exactos -----------------
CAPAS = [('asfalto', d['tipos'][0]), ('concreto', d['tipos'][1]), ('estampado', d['tipos'][2]), ('tierra', d['tipos'][3]), ('andador', d['tipos'][4]), ('banqueta', d['band'])]
zonas = shapely.union_all([d['Z_SM'], d['Z_VC'], d['Z_PL']])
S = 350.; NSX, NSY = 9, 12
tri_sup = lambda x, y: Polygon([(x, y), (x + P, y), (x + P, y + P)]); tri_inf = lambda x, y: Polygon([(x, y), (x + P, y + P), (x, y + P)])
filas = []; ntri = 0
for nombre, g in CAPAS:
    if nombre == 'banqueta': g = g.difference(shapely.union_all([d['Z_SM'], d['Z_VC'], d['Z_PL']]).buffer(-.02))
    for si in range(NSX):
        for sj in range(NSY):
            x0, y0 = GX[0] + si * S, GY[0] + sj * S; q = shapely.clip_by_rect(g, x0, y0, x0 + S, y0 + S)
            if q.is_empty: continue
            pts, idx, mapa = [], [], {}
            for i in range(10):
                for j in range(10):
                    cx, cy = x0 + i * P, y0 + j * P; w = shapely.clip_by_rect(q, cx, cy, cx + P, cy + P)
                    if w.is_empty: continue
                    if not w.is_valid: w = w.buffer(0)
                    for t in (tri_sup(cx, cy), tri_inf(cx, cy)):
                        for m in shapely.get_parts(w.intersection(t)):
                            if m.geom_type != 'Polygon' or m.area < .02: continue
                            rings = [np.array(m.exterior.coords)[:-1], *[np.array(h.coords)[:-1] for h in m.interiors]]; c = np.concatenate(rings)
                            tr = earcut.triangulate_float64(c, np.cumsum([len(r) for r in rings]).astype(np.uint32)).reshape(-1, 3)
                            li = []
                            for x, y in c:
                                k = (round((x - x0) * 50), round((y - y0) * 50))
                                if k not in mapa: mapa[k] = len(pts) // 2; pts += k
                                li.append(mapa[k])
                            for a, b, e in tr:
                                a, b, e = li[a], li[b], li[e]
                                if a == b or b == e or a == e: continue
                                ar = (pts[2 * b] - pts[2 * a]) * (pts[2 * e + 1] - pts[2 * a + 1]) - (pts[2 * e] - pts[2 * a]) * (pts[2 * b + 1] - pts[2 * a + 1])
                                if ar == 0: continue
                                idx += [a, b, e] if ar > 0 else [a, e, b]
            if idx: filas.append([nombre, si, sj, pts, idx]); ntri += len(idx) // 3
lineas_json(f'{D}/pisos.json', filas); di(f'pisos: {len(filas)} bloques, {ntri} triangulos')
# guarniciones: contorno de las banquetas que da al arroyo
bd = d['arroyo_t'].boundary.intersection(d['band'].buffer(.12)); bd = shapely.line_merge(bd) if bd.geom_type != 'LineString' else bd
gu = [np.array(s.coords) for s in shapely.get_parts(bd.simplify(.05)) if s.length > 1.2]
# se orientan con la banqueta a la izquierda
bt = STRtree(shapely.get_parts(d['band'])); parts = shapely.get_parts(d['band']); g2 = []
for c in gu:
    k = len(c) // 2; a, b = c[k - 1], c[k]; u = (b - a) / (np.hypot(*(b - a)) + 1e-9); m = (a + b) / 2 + np.array([-u[1], u[0]]) * .25
    g2.append(c if len(bt.query(Point(*m), predicate='within')) else c[::-1])
lineas_json(f'{D}/guarniciones.json', [dm(c.ravel()) for c in g2]); di(f'guarniciones {len(g2)}')

# ---- calles con nombre, ancho y superficie ----------------------------------------------------------
filas = []
for k, s in enumerate(segs):
    es = np.where(ES == k)[0]
    if not len(es): continue
    filas.append([s['n'] or '', s['cl'], int(np.bincount(d['sup'][es], minlength=5).argmax()), dm(np.append(d['arroyo'][es], d['arroyo'][es][-1])), dm(np.append(d['banq'][es], d['banq'][es][-1])), dm(V[s['v']].ravel())])
lineas_json(f'{D}/calles.json', filas)

# ---- casas ------------------------------------------------------------------------------------------
import paso3_util as pu
occ = pu.pinta(casas).astype(bool); px = pu.px
cen = np.array([[p.centroid.x, p.centroid.y] for p in casas]); tc = STRtree(casas); cb = corr.boundary
te = STRtree(shapely.linestrings(np.stack([V[E[:, 0]], V[E[:, 1]]], 1)))
s2 = np.load(f'{CRUDO}/s2_jul26.npz'); sa = s2['a'].astype(np.float32); c = ((cen[:, 0] + E0 - s2['x0']) / s2['s']).astype(int); r = ((s2['y0'] - cen[:, 1] - N0) / s2['s']).astype(int)
rgb = sa[r, c]; rojo = rgb[:, 0] / (rgb[:, 1] + 1); luz = rgb.mean(1); qr = rojo.argsort().argsort() / len(rojo); ql = luz.argsort().argsort() / len(luz)
def cerca_de(x, y):
    i = tc.query_nearest(Point(x, y)); return int(i[0])
reales = {}
for (x, y), e in CASAS_REALES: i = cerca_de(x, y); reales[i] = {**reales.get(i, {}), **e}
# letreros: a la fachada mas cercana
ltr = {}
filas = []; front = []
M1 = shapely.get_coordinates
losa = {}
def pared(p):                                                              # borde de calle cercano
    k = (int(p.x // 120), int(p.y // 120))
    if k not in losa: losa[k] = shapely.clip_by_rect(corr, k[0] * 120 - 60, k[1] * 120 - 60, k[0] * 120 + 180, k[1] * 120 + 180)
    return losa[k]
for i, p in enumerate(casas):
    if not p.exterior.is_ccw: p = p.reverse() if hasattr(p, 'reverse') else Polygon(list(p.exterior.coords)[::-1])
    c = np.array(p.exterior.coords)[:-1]; n = len(c); q = np.roll(c, -1, 0); u = q - c; L = np.hypot(*u.T) + 1e-9; nn = np.column_stack([u[:, 1], -u[:, 0]]) / L[:, None]; m = (c + q) / 2
    zona = pared(p.centroid); dc = shapely.distance(shapely.points(m + nn * .25), zona)
    e = te.nearest(p.centroid); pa, pb = V[E[e][0]], V[E[e][1]]; t = np.clip(((cen[i] - pa) @ (pb - pa)) / (((pb - pa) ** 2).sum() + 1e-9), 0, 1); hacia = pa + (pb - pa) * t - cen[i]; dist = np.hypot(*hacia); hacia /= dist + 1e-9
    f = ''
    sale = m + nn * 1.3; r, k = px(sale[:, 0], sale[:, 1]); tapada = occ[r, k]; sale = m + nn * .7; r, k = px(sale[:, 0], sale[:, 1]); pegada = occ[r, k]
    for j in range(n):
        if dc[j] < .9 and L[j] > 1.6 and abs(nn[j] @ hacia) > .25: f += '1'
        elif pegada[j]: f += 'x'
        elif tapada[j] or L[j] < 1.8: f += '0'
        elif nn[j] @ hacia > .7 and dist < 45: f += '2'
        else: f += '3'
    h = alt[i]; area = p.area; u1 = rng.random(); ex = reales.get(i)
    pisos = int(np.clip(round((h - .3) / 2.75), 1, 4)); pisos = 1 if area < 22 else pisos
    sobre = d['urb'][e]; calle_f = '1' in f
    if area > 420 and pisos <= 2 and ql[i] > .55: t = 3                          # nave de lamina
    elif area < 26 and u1 < .5: t = 6                                            # cuartito de lamina
    elif calle_f and sobre > .5 and u1 < (.5 if d['sup'][e] in (0, 2) else .24) and area > 26: t = 1     # local comercial
    elif u1 > .9 and pisos >= 1: t = 4                                           # obra en proceso
    elif qr[i] > .72 and pisos <= 2 and 35 < area < 260 and rng.random() < .3: t = 5   # techo de teja
    else: t = 0
    techo = 1 if qr[i] > .7 and rng.random() < .75 else 2 if ql[i] > .86 and rng.random() < .6 else 0    # 0 losa, 1 impermeabilizante rojo, 2 blanco
    rec = [dm(c.ravel()), f, pisos, t, techo, int(rng.integers(1, 9999))]
    if ex: rec.append(ex)
    filas.append(rec)
# letreros en la fachada que da a la calle
usados = {}
for nom, x, y, clase in LETREROS:
    mejor = None
    for i in tc.query(Point(x, y), predicate='dwithin', distance=26):
        if i in usados or filas[i][1].count('1') == 0: continue
        dd = casas[i].distance(Point(x, y)) - 2 * (filas[i][3] == 1)
        if mejor is None or dd < mejor[0]: mejor = (dd, i)
    if mejor is None: print('   sin fachada:', nom); continue
    i = mejor[1]; usados[i] = 1; e = filas[i][6] if len(filas[i]) > 6 else {}
    e.update(l=nom, k=clase)
    if len(filas[i]) < 7: filas[i].append(e)
    if filas[i][3] not in (2, 7) and clase != 'hotel': filas[i][3] = 1
    if clase == 'hotel': filas[i][3] = 7; filas[i][2] = max(3, filas[i][2])
    if clase == 'escuela': filas[i][3] = 2
n = lineas_json(f'{D}/casas.json', filas); di(f'casas {len(filas)} ({n // 1000} kB) tipos {np.bincount([f[3] for f in filas])} letreros {len(usados)}/{len(LETREROS)} reales {len(reales)}')

# ---- bardas, postes, arboles -------------------------------------------------------------------------
n = lineas_json(f'{D}/bardas.json', [[*dm(b[:4]), int(b[4] * 10), b[5], b[6], b[7], *( [int(b[8] * 10), int(b[9] * 10)] if b[7] else [])] for b in l['bardas'] if not zonas.buffer(1.).intersects(Point((b[0] + b[2]) / 2, (b[1] + b[3]) / 2))])
po = [[*dm(p[:2]), p[2], p[3], int(round(np.degrees(p[4])))] for p in l['postes']]
json.dump(dict(postes=po, cables=[list(map(int, q)) for q in l['lig']]), open(f'{D}/postes.json', 'w'), separators=(',', ':'))
lineas_json(f'{D}/arboles.json', [[*dm(a[:3]), int(a[3])] for a in l['arb']])
# casas de fuera del mundo, como bloques para el fondo
g, t = leer('building'); ce = shapely.centroid(g); xy = shapely.get_coordinates(ce); ar = shapely.area(g)
m = ~shapely.contains_xy(mundo(6), xy[:, 0], xy[:, 1]) & shapely.contains_xy(mundo(1100), xy[:, 0], xy[:, 1]) & (ar > 45); k = np.where(m)[0]; k = k[rng.random(len(k)) < min(1, 6500 / max(1, len(k)))]
json.dump([v for i in k for v in (*[int(round(q)) for q in xy[i]], int(round(np.sqrt(ar[i]))))], open(f'{D}/fuera.json', 'w'), separators=(',', ':'))
di(f'fuera {len(k)}')
pickle.dump(dict(parcelas=parcelas, Zg=Zg, GX=GX, GY=GY), open(f'{TMP}/export.pkl', 'wb'))
