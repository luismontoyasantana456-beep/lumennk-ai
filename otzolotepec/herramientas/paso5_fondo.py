"""Paso 5: color del suelo, pesos de textura, terreno de los alrededores y montañas del horizonte."""
import pickle, time, sys
from comun import *
import tifffile
import paso3_util as pu
from PIL import Image
from scipy import ndimage as ni

T0 = time.time(); D = os.path.join(JUEGO, 'datos'); IM = os.path.join(JUEGO, 'img'); os.makedirs(IM, exist_ok=True)
def di(t): print(f'{time.time() - T0:5.1f}s', t, flush=True)
d = pickle.load(open(f'{TMP}/casas.pkl', 'rb')); ex = pickle.load(open(f'{TMP}/export.pkl', 'rb')); rng = np.random.default_rng(8)
parte = sys.argv[1] if len(sys.argv) > 1 else 'todo'


def ruido(h, w, s, seed):
    r = np.random.default_rng(seed).normal(size=(h // max(1, int(s // 2)) + 4, w // max(1, int(s // 2)) + 4)).astype(np.float32); k = max(1, int(s // 2))
    r = ni.zoom(ni.gaussian_filter(r, 1), k, order=1)[:h, :w]; return (r - r.mean()) / r.std()


if parte in ('suelo', 'todo'):
    res = 1.5; H, W = 2660, 2100; yy, xx = np.mgrid[0:H, 0:W]; X = -1590 + (xx + .5) * res; Y = 1995 - (yy + .5) * res
    def pint(polys, v=1):                                                   # igual que pinta(), pero con el marco de 1995
        from PIL import ImageDraw
        im = Image.new('L', (W, H), 0); dr = ImageDraw.Draw(im)
        for g in polys:
            for p in shapely.get_parts(g):
                if p.geom_type != 'Polygon': continue
                dr.polygon([((x + 1590) / res, (1995 - y) / res) for x, y in p.exterior.coords], fill=v)
                for h in p.interiors: dr.polygon([((x + 1590) / res, (1995 - y) / res) for x, y in h.coords], fill=0)
        return np.asarray(im).astype(bool)
    casa = pint(d['casas']); base = np.zeros((H, W, 3), np.float32); base[:] = (142, 126, 98)
    den = ni.gaussian_filter(casa.astype(np.float32), 14); n1 = ruido(H, W, 10, 1); n2 = ruido(H, W, 40, 2); n3 = ruido(H, W, 3, 3)
    verde = np.clip(.5 + .33 * n1 + .22 * n2 - 1.5 * den, 0, 1)[..., None]; base = base * (1 - verde) + np.array([104, 116, 66]) * verde
    cem = np.clip(den * 2.4 - .35 + .12 * n1, 0, .75)[..., None]; base = base * (1 - cem) + np.array([150, 146, 137]) * cem
    col = {1: (84, 98, 48), 2: (118, 134, 66), 3: (136, 110, 80)}; pes = np.zeros((H, W, 3), np.float32); pes[..., 0] = verde[..., 0] * .8
    for cl, ns, p in ex['parcelas']:
        c0, c1 = int((p.bounds[0] + 1590) / res) - 1, int((p.bounds[2] + 1590) / res) + 2; r0, r1 = int((1995 - p.bounds[3]) / res) - 1, int((1995 - p.bounds[1]) / res) + 2; c0, r0 = max(0, c0), max(0, r0)
        s = (slice(r0, r1), slice(c0, c1)); m = shapely.contains_xy(p, X[s], Y[s]); q = np.array(col[cl], np.float32) * rng.uniform(.9, 1.12) * (1 + rng.normal(0, .03, 3))
        base[s][m] = q; pes[s][m] = (1, 0, 0) if cl == 2 else (0, 1, 0) if ns else (0, 0, 1)
    agua = shapely.union_all([a for a in leer('water')[0] if a.intersects(mundo())]); ag = pint([agua.buffer(2.2)]); ori = pint([agua.buffer(6)]); base[ori] = (92, 112, 54); pes[ori] = (1, 0, 0); base[ag] = (74, 84, 70); pes[ag] = 0
    s2 = np.load(f'{CRUDO}/s2_jul26.npz'); a = ni.gaussian_filter(s2['a'].astype(np.float32), (1, 1, 0)); c = (X + E0 - s2['x0']) / s2['s'] - .5; r = (s2['y0'] - Y - N0) / s2['s'] - .5
    S = np.stack([ni.map_coordinates(a[..., k], [r, c], order=1, mode='nearest') for k in range(3)], -1); S *= np.array([118, 116, 86]) / S.reshape(-1, 3).mean(0)
    camp = (pes.sum(-1) > .99)[..., None]; base = np.where(camp, base * .72 + S * .28, base * .78 + S * .22)
    for k, q in {0: (92, 93, 95), 1: (163, 160, 152), 2: (140, 132, 120), 3: (146, 120, 88), 4: (170, 158, 134)}.items(): m = pint([d['tipos'][k]]); base[m] = q; pes[m] = 0
    m = pint([d['band']]); base[m] = (176, 170, 158); pes[m] = 0
    for z, q in ((d['Z_SM'], (150, 150, 120)), (d['Z_VC'], (160, 152, 138)), (d['Z_PL'], (158, 150, 136))): m = pint([z]); base[m] = q; pes[m] = 0
    base *= (1 + .045 * n3 + .03 * n1)[..., None]; ao = ni.distance_transform_edt(~casa) * res; base *= (1 - .3 * np.exp(-ao / 1.7))[..., None]
    Image.fromarray(np.clip(base, 0, 255).astype(np.uint8)).save(f'{IM}/suelo.jpg', quality=80, optimize=True)
    w = ni.zoom(pes, (.75, .75, 1), order=1); w = np.round(ni.gaussian_filter(w, (.6, .6, 0)) * 4) * 63.75
    Image.fromarray(np.clip(w, 0, 255).astype(np.uint8)).save(f'{IM}/pesos.webp', lossless=True, method=6); di(f"suelo {os.path.getsize(IM + '/suelo.jpg') // 1000} kB, pesos {os.path.getsize(IM + '/pesos.webp') // 1000} kB")

if parte in ('sierra', 'todo'):
    filas = []
    for la in (19, 18): filas.append(np.concatenate([tifffile.imread(f'{CRUDO}/dem/N{la}W{lo}.tif').astype(np.float32) for lo in ('101', '100', '099')], 1))
    DEM = np.concatenate(filas, 0); di(f'DEM {DEM.shape}')                     # lat 20..18, lon -101..-98
    def alt(x, y, im=None):
        lo, la = A_GEO.transform(np.asarray(x) + E0, np.asarray(y) + N0); im = DEM if im is None else im
        return ni.map_coordinates(im, [(20 - la) * 3600 - .5, (lo + 101) * 3600 - .5], order=1, mode='nearest')
    # marco: anillos que continuan el borde del mundo hacia afuera
    Zg, GX, GY = ex['Zg'], ex['GX'], ex['GY']; nx, ny = len(GX), len(GY)
    bi = [(i, 0) for i in range(nx - 1)] + [(nx - 1, j) for j in range(ny - 1)] + [(i, ny - 1) for i in range(nx - 1, 0, -1)] + [(0, j) for j in range(ny - 1, 0, -1)]
    bx = np.array([GX[i] for i, j in bi]); by = np.array([GY[j] for i, j in bi]); bz = np.array([Zg[j, i] for i, j in bi])
    F = [1, 1.02, 1.05, 1.09, 1.15, 1.23, 1.34, 1.49, 1.7, 2.0, 2.45, 3.1, 4.0]
    lo, la = A_GEO.transform(E0, N0); r0, c0 = int((20 - la) * 3600), int((lo + 101) * 3600); sub = DEM.copy(); q = 420
    sub[r0 - q:r0 + q, c0 - q:c0 + q] = ni.gaussian_filter(ni.percentile_filter(DEM[r0 - q:r0 + q, c0 - q:c0 + q], 30, size=5), 2.2)
    cx, cy = -15., 0.; mar = []
    for k, f in enumerate(F):
        x, y = cx + (bx - cx) * f, cy + (by - cy) * f; z = alt(x, y, sub) - 2500; w = min(1, (f - 1) / .15); mar.append(bz * (1 - w) + z * w)
    json.dump(dict(f=F, cx=cx, cy=cy, n=len(bi), z=np.round(np.array(mar) * 10).astype(int).ravel().tolist()), open(f'{D}/marco.json', 'w'), separators=(',', ':'))
    # color de los alrededores (±8 km)
    s2 = np.load(f'{CRUDO}/s2_jul26.npz'); n = 1024; L = 7600.; g = -L + (np.arange(n) + .5) * 2 * L / n; X, Y = np.meshgrid(g, g[::-1]); c = (X + E0 - s2['x0']) / s2['s']; r = (s2['y0'] - Y - N0) / s2['s']
    a = ni.gaussian_filter(s2['a'].astype(np.float32), (.7, .7, 0)); S = np.stack([ni.map_coordinates(a[..., k], [r, c], order=1, mode='nearest') for k in range(3)], -1); S *= np.array([112, 116, 82]) / S.reshape(-1, 3).mean(0); S = 255 * (np.clip(S, 0, 255) / 255) ** .95
    Image.fromarray(np.clip(S, 0, 255).astype(np.uint8)).save(f'{IM}/lejos.jpg', quality=78, optimize=True)
    # sierra: abanico polar
    NA = 900; rr = 4600 * (47000 / 4600) ** (np.arange(28) / 27); az = np.arange(NA) * 2 * np.pi / NA; h = np.zeros((len(rr), NA), np.float32)
    dsm = ni.gaussian_filter(DEM, 1.2)
    for k, R in enumerate(rr):
        q = rr[1] / rr[0]; sub_r = R * q ** np.linspace(-.5, .5, 7)[:, None]; v = alt(sub_r * np.sin(az), sub_r * np.cos(az), dsm); w = np.exp(-np.linspace(-1.4, 1.4, 7)[:, None] ** 2)
        h[k] = .55 * v.max(0) + .45 * (v * w).sum(0) / w.sum()
    h -= rr[:, None] ** 2 / (2 * 6371000 * 1.15)                               # curvatura de la Tierra con refraccion
    json.dump(dict(na=NA, r=np.round(rr).astype(int).tolist(), z=np.round(h - 2500).astype(int).ravel().tolist()), open(f'{D}/sierra.json', 'w'), separators=(',', ':'))
    ov = np.load(f'{CRUDO}/ov_2.npz'); a = ni.gaussian_filter(ov['a'].astype(np.float32), (.6, .6, 0)); R, A = np.meshgrid(rr, az, indexing='ij'); x, y = R * np.sin(A), R * np.cos(A); c = (x + E0 - 399960) / ov['s']; r = (2200020 - y - N0) / ov['s']
    S = np.stack([ni.map_coordinates(a[..., k], [r, c], order=1, mode='nearest') for k in range(3)], -1); S = np.clip(S / 255, 0, 1); campo = np.clip((S[..., 0] - S[..., 1]) * 9 + .35, 0, 1)[..., None] * (h[..., None] < 3100)
    S = S ** .8 * 1.25; S = S * (1 - .45 * campo) + np.array([.40, .46, .27]) * .45 * campo
    Image.fromarray((np.clip(S, 0, 1) * 255).astype(np.uint8)).save(f'{IM}/sierra.png', optimize=True)
    i = np.unravel_index((h - 0).argmax(), h.shape); di(f'cumbre mas alta {h.max():.0f} m a {rr[i[0]] / 1000:.1f} km, rumbo {i[1] * 360 / NA:.0f}')
    ang = np.degrees(np.arctan2(h - 2600, rr[:, None])).max(0); print('angulo del horizonte por rumbo:', {int(k * 30): round(float(ang[int(k * 75)]), 1) for k in range(12)})
    # vista rapida del horizonte
    sk = np.full((220, 1800, 3), (190, 210, 235), np.uint8)
    for k in range(len(rr) - 1, -1, -1):
        e = np.degrees(np.arctan2(h[k] - 2602, rr[k])); hz = min(.8, rr[k] / 45000)
        for j in range(1800):
            t = int(np.clip(200 - e[j // 2] * 22, 0, 219)); sk[t:, j] = (S[k, j // 2] * 255 * (1 - hz) + np.array([176, 200, 226]) * hz).clip(0, 255)
    Image.fromarray(sk).save(f'{TMP}/horizonte.png')
