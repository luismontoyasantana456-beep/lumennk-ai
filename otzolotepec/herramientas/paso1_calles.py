"""Paso 1: calles. Endereza las calles de Overture/OSM contra las casas reales y mide su ancho.

Cada vertice de la red se mueve lo minimo para que la calle quede centrada entre los paños de las casas
(las huellas y las calles vienen de imagenes distintas y a veces se enciman 1-3 m).
"""
import pickle
from collections import defaultdict
from comun import *
from PIL import Image, ImageDraw
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import lsqr

RES = 0.5
W, H = int((X1 - X0 + 400) / RES), int((Y1 - Y0 + 400) / RES)
OX, OY = X0 - 200, Y1 + 200


def raster(polys):
    im = Image.new('L', (W, H), 0); d = ImageDraw.Draw(im)
    for p in polys:
        c = shapely.get_coordinates(p.exterior)
        d.polygon([((x - OX) / RES, (OY - y) / RES) for x, y in c], fill=1)
    return np.asarray(im).astype(bool)


CLASES = {'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'service', 'unclassified', 'living_street', 'unknown', 'track', 'path', 'footway', 'pedestrian', 'cycleway', 'steps'}
MEDIA = {'secondary': 6.0, 'tertiary': 4.8, 'residential': 4.0, 'unclassified': 3.6, 'service': 3.0, 'unknown': 3.0, 'living_street': 3.6, 'track': 2.2, 'path': 1.3, 'footway': 1.2, 'pedestrian': 2.5, 'cycleway': 1.5, 'steps': 1.5}

g, t = leer('segment')
filas = t.to_pylist(); caja = mundo(150)
bg, bt = leer('building', ['geometry', 'sources'])
casas = [p for p in shapely.get_parts(bg) if p.area > 12 and caja.contains(p.centroid)]
occ = raster(casas); print('huellas', len(casas))

segs = []
for i, r in enumerate(filas):
    if r['subtype'] != 'road' or r['class'] not in CLASES or not g[i].intersects(caja): continue
    for q in shapely.get_parts(g[i].intersection(caja)):
        if q.geom_type != 'LineString' or q.length < 4: continue
        segs.append(dict(c=shapely.get_coordinates(q), cl=r['class'], n=(r['names'] or {}).get('primary'), id=r['id'], sub=r.get('subclass')))
print('tramos', len(segs))

# densificar; los cruces comparten exactamente la misma coordenada
nod, V = {}, []
def nodo(p):
    k = (round(p[0], 2), round(p[1], 2))
    if k not in nod: nod[k] = len(V); V.append(p)
    return nod[k]
for s in segs:
    ids = [nodo(s['c'][0])]
    for a, b in zip(s['c'][:-1], s['c'][1:]):
        L = np.hypot(*(b - a)); m = max(1, int(np.ceil(L / 12)))
        for k in range(1, m + 1):
            p = a + (b - a) * k / m if k < m else b
            j = nodo(p)
            if j != ids[-1]: ids.append(j)
    s['v'] = ids
V = np.array(V, float); print('vertices', len(V))
E = np.array([(a, b) for s in segs for a, b in zip(s['v'][:-1], s['v'][1:])]); ES = np.array([k for k, s in enumerate(segs) for _ in s['v'][1:]])
base = np.array([MEDIA[s['cl']] for s in segs])
OFF = np.arange(-14, 14.01, .25)


def perfiles(V):
    a, b = V[E[:, 0]], V[E[:, 1]]; d = b - a; L = np.maximum(np.hypot(d[:, 0], d[:, 1]), 1e-6); n = np.column_stack([-d[:, 1], d[:, 0]]) / L[:, None]
    lo, hi = np.full(len(E), np.nan), np.full(len(E), np.nan)
    acc = []
    for f in (.2, .5, .8):
        m = a + d * f
        P = m[:, None, :] + n[:, None, :] * OFF[None, :, None]
        c = ((P[..., 0] - OX) / RES).astype(int); r = ((OY - P[..., 1]) / RES).astype(int)
        o = occ[np.clip(r, 0, H - 1), np.clip(c, 0, W - 1)]
        acc.append(o)
    l, h = np.full((3, len(E)), np.nan), np.full((3, len(E)), np.nan)
    mid = len(OFF) // 2
    for k, o in enumerate(acc):
        for i in range(len(E)):
            row = o[i]; j = mid
            if row[j]:                                   # el eje cae dentro de una casa: buscar el hueco mas cercano
                fr = np.where(~row)[0]; fr = fr[abs(OFF[fr]) < 5]
                if not len(fr): continue
                j = fr[np.argmin(abs(fr - mid))]
            q = np.where(row[:j])[0]; l[k, i] = OFF[q[-1]] if len(q) else np.nan
            q = np.where(row[j:])[0]; h[k, i] = OFF[j + q[0]] if len(q) else np.nan
    with np.errstate(all='ignore'):
        import warnings; warnings.simplefilter('ignore')
        return np.nanmax(l, 0), np.nanmin(h, 0), n, L


# vecinos a lo largo de la calle para suavizar los bordes
ady = defaultdict(list)
for e, (a, b) in enumerate(E): ady[a].append(e); ady[b].append(e)
def vecinos(e, prof):
    vis = {e}; fr = [(e, E[e][0]), (e, E[e][1])]
    for _ in range(prof):
        nx = []
        for q, v in fr:
            u = V[E[q][1]] - V[E[q][0]]; u /= np.hypot(*u) + 1e-9
            for w in ady[v]:
                if w in vis: continue
                d = V[E[w][1]] - V[E[w][0]]; d /= np.hypot(*d) + 1e-9
                if abs(u @ d) < .9: continue
                vis.add(w); nx.append((w, E[w][0] if E[w][1] == v else E[w][1]))
        fr = nx
    return list(vis)
VEC = [vecinos(e, 3) for e in range(len(E))]
SIG = []
for e, vs in enumerate(VEC):
    u = V[E[e][1]] - V[E[e][0]]; SIG.append([1 if (V[E[w][1]] - V[E[w][0]]) @ u > 0 else -1 for w in vs])


def bordes(lo, hi):
    L_, H_ = np.full(len(E), np.nan), np.full(len(E), np.nan)
    for e, vs in enumerate(VEC):
        ls = [(lo[w] if s > 0 else -hi[w]) for w, s in zip(vs, SIG[e])]; hs = [(hi[w] if s > 0 else -lo[w]) for w, s in zip(vs, SIG[e])]
        ls = np.array(ls); hs = np.array(hs); ls = ls[np.isfinite(ls)]; hs = hs[np.isfinite(hs)]
        if len(ls) >= 2: L_[e] = np.percentile(ls, 75)
        if len(hs) >= 2: H_[e] = np.percentile(hs, 25)
    return L_, H_


D = np.zeros_like(V)
for it in range(3):
    lo, hi, n, L = perfiles(V + D); l, h = bordes(lo, hi)
    hb = base[ES]
    both = np.isfinite(l) & np.isfinite(h)
    c = np.where(both, (np.nan_to_num(l) + np.nan_to_num(h)) / 2, 0); w = np.where(both, 1.0, 0)
    sl = np.isfinite(l) & ~np.isfinite(h) & (l > -hb); c = np.where(sl, l + hb, c); w = np.where(sl, .5, w)
    sh = np.isfinite(h) & ~np.isfinite(l) & (h < hb); c = np.where(sh, h - hb, c); w = np.where(sh, .5, w)
    c = np.clip(c, -2.5, 2.5)
    R, C, X, B = [], [], [], []; k = 0
    for e in np.where(w > 0)[0]:
        for v in E[e]:
            for q in (0, 1): R.append(k); C.append(2 * v + q); X.append(w[e] * n[e, q])
            B.append(w[e] * (c[e] + n[e] @ D[v])); k += 1
    lam = 1.6
    for e, (a, b) in enumerate(E):
        for q in (0, 1): R += [k, k]; C += [2 * a + q, 2 * b + q]; X += [lam, -lam]; B.append(0); k += 1
    for v in range(len(V)):
        for q in (0, 1): R.append(k); C.append(2 * v + q); X.append(.12); B.append(0); k += 1
    s = lsqr(coo_matrix((X, (R, C)), shape=(k, 2 * len(V))).tocsr(), np.array(B), iter_lim=400)[0]
    D = np.clip(s.reshape(-1, 2), -5, 5)
    print('vuelta', it, 'ajuste medio', np.abs(D).mean().round(2), 'max', np.abs(D).max().round(2))
V2 = V + D
lo, hi, n, L = perfiles(V2); l, h = bordes(lo, hi)
ancho = np.where(np.isfinite(l) & np.isfinite(h), np.minimum(-l, h), np.nan)
solo = np.fmin(-l, h)
ancho = np.where(np.isfinite(ancho), ancho, np.minimum(np.nan_to_num(solo, nan=99), base[ES] + .6))
ancho = np.clip(ancho, base[ES] * .72, base[ES] * 1.6)
# construccion a los lados (0..1): decide banquetas, bardas y postes
lado = np.column_stack([np.isfinite(lo) & (lo > -12), np.isfinite(hi) & (hi < 12)]).astype(float)
urb = np.array([lado[vs].mean() for vs in VEC])
# suavizar el ancho
for _ in range(2): ancho = np.array([np.median(ancho[vs]) for vs in VEC])
pickle.dump(dict(V=V2, E=E, ES=ES, segs=segs, ancho=ancho, urb=urb, casas=casas), open(f'{TMP}/calles.pkl', 'wb'))
print('ancho medio', np.percentile(ancho, [5, 25, 50, 75, 95]).round(2), 'urbano', (urb > .4).mean().round(2))
