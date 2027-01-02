"""Paso 3: lo que va entre casa y calle (bardas, zaguanes, cercas), postes con cables, arboles y uso del suelo."""
import pickle, time
from comun import *
from PIL import Image, ImageDraw
from scipy import ndimage as ni
from shapely import STRtree
from shapely.geometry import Point, LineString

T0 = time.time(); rng = np.random.default_rng(21091743)
d = pickle.load(open(f'{TMP}/casas.pkl', 'rb'))
V, E, ES, segs, corr, arroyo_t, casas, alt = (d[k] for k in ('V', 'E', 'ES', 'segs', 'corr', 'arroyo_t', 'casas', 'alt'))
zonas = [d['Z_SM'], d['Z_VC'], d['Z_PL']]
RES = .5; W, H = int((X1 - X0) / RES), int((Y1 - Y0) / RES)


def pinta(polys, val=1, res=RES, out=None):
    im = Image.fromarray(out) if out is not None else Image.new('L', (int((X1 - X0) / res), int((Y1 - Y0) / res)), 0)
    dr = ImageDraw.Draw(im)
    for g in polys:
        for p in shapely.get_parts(g):
            if p.geom_type != 'Polygon': continue
            dr.polygon([((x - X0) / res, (Y1 - y) / res) for x, y in p.exterior.coords], fill=val)
            for h in p.interiors: dr.polygon([((x - X0) / res, (Y1 - y) / res) for x, y in h.coords], fill=0)
    return np.asarray(im)


def px(x, y, res=RES): return np.clip(((Y1 - np.asarray(y)) / res).astype(int), 0, int((Y1 - Y0) / res) - 1), np.clip(((np.asarray(x) - X0) / res).astype(int), 0, int((X1 - X0) / res) - 1)


occ = pinta(casas).astype(bool); arro = pinta([arroyo_t]).astype(bool); zint = pinta([z.buffer(-1.5) for z in zonas]).astype(bool)
den = ni.gaussian_filter(occ[::4, ::4].astype(np.float32), 9)            # densidad de construccion (sigma 18 m)
def dens(x, y): r, c = px(x, y, 2.0); return den[np.minimum(r, den.shape[0] - 1), np.minimum(c, den.shape[1] - 1)]
tc = STRtree(casas); M = (V[E[:, 0]] + V[E[:, 1]]) / 2; te = STRtree(shapely.points(M))
zu = shapely.union_all(zonas)

# --- bardas ---------------------------------------------------------------------------------
bardas = []
anillos = []
for p in shapely.get_parts(corr): anillos += [(p.exterior, False)] + [(h, True) for h in p.interiors]
for an, hueco in anillos:
    L = an.length
    if L < 8: continue
    n = int(L / .8); s = np.arange(n) * L / n
    cv = shapely.get_coordinates(an); cs_ = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(cv, axis=0).T))]); s *= cs_[-1] / L
    P = np.column_stack([np.interp(s, cs_, cv[:, 0]), np.interp(s, cs_, cv[:, 1])])
    dentro = (P[:, 0] > X0 + 3) & (P[:, 0] < X1 - 3) & (P[:, 1] > Y0 + 3) & (P[:, 1] < Y1 - 3)
    T = np.roll(P, -1, 0) - np.roll(P, 1, 0); T /= np.hypot(*T.T)[:, None] + 1e-9; N = np.column_stack([-T[:, 1], T[:, 0]])
    if bool(shapely.is_ccw(an)) != hueco: N = -N                            # normal hacia afuera de la calle
    pts = shapely.points(P); idx = tc.query(pts, predicate='dwithin', distance=.75); cub = np.zeros(n, bool); cub[idx[0]] = True
    zz = shapely.distance(pts, zu) < 1.5
    ray = np.arange(1, 16, .5); R = P[:, None] + N[:, None] * ray[None, :, None]; r, c = px(R[..., 0], R[..., 1]); hit = occ[r, c]
    fondo = np.where(hit.any(1), ray[hit.argmax(1)], 99)
    libre = ~cub & dentro & ~zz
    i = 0
    while i < n:
        if not libre[i]: i += 1; continue
        j = i; acum = 0
        lote = rng.uniform(9, 21)
        while j + 1 < n and libre[j + 1] and (j + 1 - i) * L / n < lote:
            if T[j] @ T[j + 1] < .9: break
            if abs(T[i][0] * T[j + 1][1] - T[i][1] * T[j + 1][0]) > .28 and (j - i) > 2: break
            j += 1
        if (j - i) * L / n > .9:
            m = (i + j) // 2
            bardas.append(dict(a=P[i], b=P[min(j + 1, n - 1)], n=N[m], den=float(dens(*P[m])), fondo=float(np.min(fondo[i:j + 1]))))
        i = j + 1
print('anillos', len(anillos)); print('tramos libres', len(bardas), round(time.time() - T0), 's')

e_de = lambda p: te.nearest(Point(*p))
fin = []
for b in bardas:
    m = (b['a'] + b['b']) / 2; L = np.hypot(*(b['b'] - b['a'])); e = e_de(m); rur = d['sup'][e] in (3, 4); q = rng.random(); D = b['den']
    if D > .15: t = 'barda' if q < .93 else 'abierto'
    elif D > .07: t = 'barda' if q < .66 else 'cerca' if q < .84 else 'abierto'
    elif D > .025: t = 'barda' if q < .3 else 'cerca' if q < .62 else 'abierto'
    else: t = 'cerca' if q < .22 else 'abierto'
    if rur and t == 'barda' and rng.random() < .55: t = 'cerca' if rng.random() < .5 else 'abierto'
    if L < 3 and t == 'cerca': t = 'abierto'
    if t == 'abierto': continue
    if t == 'cerca': mat = 9; h = 1.3
    else:
        mat = int(rng.choice([0, 1, 2, 3, 4], p=[.5, .24, .1, .05, .11])); h = float(np.clip(rng.normal(2.35, .3), 1.7, 3.1))
    g = 0; gw = 0; gp = 0
    if t == 'barda' and b['fondo'] < 40 and L > 2.2:
        if L > 4.6 and rng.random() < .72: g = 1; gw = float(rng.choice([2.6, 3.0, 3.4, 3.8]))
        elif rng.random() < .6: g = 2; gw = float(rng.choice([.95, 1.1, 1.3]))
        gw = min(gw, L - .8); gp = float(rng.uniform(.5 * gw + .3, L - .5 * gw - .3)) if gw > .8 else 0
        if gw < .8: g = 0
    fin.append([*b['a'], *b['b'], h, mat, int(rng.integers(0, 1000)), g, gw, gp])
bardas = fin; print('bardas', len(bardas), 'con puerta', sum(1 for b in bardas if b[7]))

# --- postes y cables --------------------------------------------------------------------------
postes, lig = [], []
por_nodo = {}
for k, s in enumerate(segs):
    es = np.where(ES == k)[0]
    if not len(es) or s['cl'] in ('path', 'footway', 'cycleway', 'steps', 'track') or d['urb'][es].mean() < .12: continue
    pts = V[s['v']]; ln = LineString(pts); L = ln.length
    if L < 22: continue
    lado = 1 if (hash(s['n'] or s['id']) & 1) else -1
    if (pts[-1] - pts[0]) @ np.array([.3, 1.]) < 0: lado = -lado                     # mismo lado aunque el tramo venga al reves
    nn = max(1, round(L / 37)); prev = None
    for q in (np.arange(nn) + .5) * L / nn:
        p = np.array(ln.interpolate(q).coords[0]); u = np.array(ln.interpolate(min(L, q + .5)).coords[0]) - np.array(ln.interpolate(max(0, q - .5)).coords[0]); u /= np.hypot(*u)
        e = es[np.argmin(np.hypot(*(M[es] - p).T))]; bq = d['banq'][e]; o = d['arroyo'][e] + .28 if bq > 0 else d['ancho'][e] - .2
        for ss in (lado, -lado):
            x = p + np.array([-u[1], u[0]]) * ss * o
            if not (X0 + 5 < x[0] < X1 - 5 and Y0 + 5 < x[1] < Y1 - 5): x = None; continue
            r, c = px(*x)
            if not occ[max(0, r - 1):r + 2, max(0, c - 1):c + 2].any() and not (bq > 0 and arro[r, c]) and not zint[r, c]: break
            x = None
        if x is None: continue
        if postes and min(np.hypot(x[0] - a[0], x[1] - a[1]) for a in postes[-400:]) < 15: continue
        postes.append([float(x[0]), float(x[1]), int(rng.random() < .3), 0, float(np.arctan2(u[1], u[0]))])
        i = len(postes) - 1
        if prev is not None: lig.append((prev, i))
        prev = i
P = np.array([p[:2] for p in postes]); gr = np.bincount(np.array(lig).ravel(), minlength=len(P))
ta = STRtree(shapely.points(P)); ya = {tuple(sorted(x)) for x in lig}
for i in np.argsort(gr):                                                     # unir tramos en los cruces
    if gr[i] >= 2: continue
    c = [j for j in ta.query(Point(*P[i]), predicate='dwithin', distance=50) if j != i and tuple(sorted((i, j))) not in ya]
    c.sort(key=lambda j: np.hypot(*(P[i] - P[j])) + 12 * max(0, gr[j] - 1))
    for j in c[:3]:
        ln = np.linspace(P[i], P[j], 60); r, q = px(ln[:, 0], ln[:, 1])
        if occ[r, q].mean() > .12: continue
        lig.append((int(i), int(j))); ya.add(tuple(sorted((i, j)))); gr[i] += 1; gr[j] += 1; break
for i, p in enumerate(postes): p[3] = int(dens(*p[:2]) > .1 and rng.random() < .62)
print('postes', len(postes), 'cables', len(lig), 'lamparas', sum(p[3] for p in postes), round(time.time() - T0), 's')

# --- arboles ------------------------------------------------------------------------------------
C = Copas(); xs = np.arange(X0 + .5, X1, 1.); ys = np.arange(Y1 - .5, Y0, -1.); cop = np.zeros((len(ys), len(xs)), np.float32)
for i in range(0, len(ys), 400): gx, gy = np.meshgrid(xs, ys[i:i + 400]); cop[i:i + 400] = C(gx.ravel(), gy.ravel()).reshape(gx.shape)
sm = ni.gaussian_filter(cop, .8); mx = ni.maximum_filter(sm, size=5)
pk = (sm == mx) & (sm > 2.6); r, c = np.where(pk); ht = cop[r, c]; o = np.argsort(-ht); r, c, ht = r[o], c[o], ht[o]
calle = pinta([arroyo_t], res=1.).astype(bool); casa1 = pinta(casas, res=1.).astype(bool)
zon1 = pinta([z.buffer(-1) for z in zonas], res=1.).astype(bool)
arb = []; tomado = np.zeros_like(casa1)
ld = ni.distance_transform_edt(~(calle | casa1), return_indices=True)[1]
agua = leer('water')[0]; agua = agua[shapely.intersects(agua, mundo())]; canal = shapely.union_all([a for a in agua]).buffer(14) if len(agua) else Point(1e9, 0).buffer(1)
for a, b, h in zip(r, c, ht):
    if zon1[a, b]: continue
    if calle[a, b] or casa1[a, b]:                                            # el tronco no puede salir de un techo ni de la calle
        ok = ~(calle | casa1); q0, q1 = max(0, a - 6), max(0, b - 6); w = np.argwhere(ok[q0:a + 7, q1:b + 7])
        if not len(w): continue
        w = w + [q0, q1]; w = w[np.argmin(((w - [a, b]) ** 2).sum(1))]; a, b = w
    R = int(np.clip(h * .22, 2, 4))
    if tomado[max(0, a - R):a + R + 1, max(0, b - R):b + R + 1].any(): continue
    tomado[a, b] = True
    arb.append([float(xs[b] + rng.uniform(-.3, .3)), float(ys[a] + rng.uniform(-.3, .3)), float(h)])
print('arboles de satelite', len(arb), round(time.time() - T0), 's')
A = np.array(arb); junto = shapely.contains_xy(canal, A[:, 0], A[:, 1])
# especies: 0 cedro blanco, 1 cipres, 2 eucalipto, 3 casuarina, 4 frutal/capulin, 5 sauce llorón, 6 fresno, 7 palma, 8 maguey, 9 nopal, 10 arbusto
for i, a in enumerate(arb):
    h = a[2]; q = rng.random()
    if junto[i]: e = 5 if q < .55 else 2 if q < .75 else 6
    elif h > 11: e = 2 if q < .45 else 0 if q < .8 else 3
    elif h > 6: e = 0 if q < .42 else 6 if q < .62 else 2 if q < .76 else 4 if q < .93 else 3
    else: e = 4 if q < .52 else 0 if q < .78 else 6 if q < .9 else 1
    a.append(e); a[2] = h * rng.uniform(1.0, 1.25) + .4
ok = ~(calle | casa1 | zon1)
ocup = ni.binary_dilation(calle | casa1, iterations=1)
for p in casas:                                                              # jardines: lo que el satelite no alcanza a ver
    if rng.random() > .62: continue
    q = p.centroid; rr = np.sqrt(p.area) * .5 + rng.uniform(1.5, 7); th = rng.uniform(0, 6.283); x, y = q.x + rr * np.cos(th), q.y + rr * np.sin(th)
    if not (X0 + 3 < x < X1 - 3 and Y0 + 3 < y < Y1 - 3): continue
    a, b = int(Y1 - y), int(x - X0)
    if ocup[a, b] or zon1[a, b]: continue
    z = rng.random(); e = 4 if z < .3 else 10 if z < .55 else 9 if z < .72 else 8 if z < .84 else 1 if z < .95 else 7
    h = {4: rng.uniform(2.4, 4.6), 10: rng.uniform(.7, 1.8), 9: rng.uniform(1.2, 2.4), 8: rng.uniform(.9, 1.7), 1: rng.uniform(3, 8), 7: rng.uniform(3.5, 7)}[e]
    arb.append([x, y, h, e])
print('con jardines', len(arb))

# --- uso del suelo (2 m por pixel): 0 patio, 1 milpa, 2 pasto, 3 barbecho, 4 calle, 5 plaza ------
U = 2.; cs = pinta(casas, res=U).astype(bool); cl = pinta([corr], res=U).astype(bool); z2 = pinta(zonas, res=U).astype(bool)
patio = ni.distance_transform_edt(~cs) * U < 8.5
campo = ~patio & ~cl & ~z2 & ~cs; campo = ni.binary_opening(campo, iterations=3)
lab, nl = ni.label(campo); ar = ni.sum(campo, lab, np.arange(nl + 1)) * U * U; campo &= ar[lab] > 900
uso = np.zeros(cs.shape, np.uint8)
yy, xx = np.mgrid[0:cs.shape[0], 0:cs.shape[1]]; X = X0 + (xx + .5) * U; Y = Y1 - (yy + .5) * U
th = np.radians(8.); u = X * np.cos(th) + Y * np.sin(th); v = -X * np.sin(th) + Y * np.cos(th)
gr = 260.; ci, cj = np.floor(u / gr).astype(int), np.floor(v / gr).astype(int)      # cada bloque decide si sus tablas corren N-S u O-E
def hh(*a):
    h = np.zeros(np.broadcast(*a).shape, np.uint32)
    for k, q in enumerate(a): h = (h * np.uint32(2654435761) + (np.asarray(q).astype(np.int64) & 0xffffffff).astype(np.uint32) * np.uint32(40503 + 2 * k) + np.uint32(97)) ; h ^= h >> 13
    return (h % 10007) / 10007.
ns = hh(ci, cj) < .6; an = 16 + 16 * hh(ci, cj, ci * 0 + 5); la = 85 + 90 * hh(ci, cj, ci * 0 + 9)
pa = np.where(ns, np.floor(u / an), np.floor(v / an)); pb = np.where(ns, np.floor(v / la), np.floor(u / la)); hp = hh(ci, cj, pa, pb)
cult = np.where(hp < .62, 1, np.where(hp < .86, 2, 3))
uso[campo] = cult[campo]; uso[cl] = 4; uso[z2] = 5
# la milpa grande de la esquina sur de Adolfo Lopez Mateos (se ve en Street View)
zlm = (X > 20) & (X < 112) & (Y > 872) & (Y < 932) & campo; uso[zlm] = 1
print('uso %', {k: round(float((uso == k).mean() * 100), 1) for k in range(6)}, round(time.time() - T0), 's')
pickle.dump(dict(bardas=bardas, postes=postes, lig=lig, arb=arb, uso=uso, ns=ns, hp=hp, dens=den), open(f'{TMP}/lotes.pkl', 'wb'))
