"""Cosas compartidas por los pasos que convierten los datos abiertos en el mapa del juego.

Coordenadas del juego: metros, x = este, y = norte (en el juego z = -y).
El origen queda a medio camino entre las dos iglesias.
"""
import json, os
import numpy as np
import shapely
import pyarrow.parquet as pq
from pyproj import Transformer

CRUDO = os.environ.get('OTZO_CRUDO', 'data')        # descargas (no se guardan en el repositorio)
TMP = os.environ.get('OTZO_TMP', 'work/tmp')         # resultados intermedios
JUEGO = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'juego')
os.makedirs(TMP, exist_ok=True)

E0, N0 = 441540.0, 2147740.0
X0, X1, Y0, Y1 = -1590, 1560, -1990, 1990            # limites del mundo
A_UTM = Transformer.from_crs(4326, 32614, always_xy=True)
A_GEO = Transformer.from_crs(32614, 4326, always_xy=True)
A_MERC = Transformer.from_crs(32614, 3857, always_xy=True)


def local(g):
    """Geometrias en grados -> metros del juego."""
    return shapely.transform(g, lambda c: np.column_stack(A_UTM.transform(c[:, 0], c[:, 1])) - [E0, N0])


def tabla(nombre, columnas=None):
    return pq.read_table(f'{CRUDO}/{nombre}.parquet', columns=columnas)


def leer(nombre, columnas=None):
    t = tabla(nombre, columnas)
    return local(shapely.from_wkb(t['geometry'].to_pylist())), t


def mundo(margen=0):
    return shapely.box(X0 - margen, Y0 - margen, X1 + margen, Y1 + margen)


def lineas_json(ruta, filas, cabecera=None):
    """Un arreglo JSON con un registro por renglon (facil de revisar y de comparar)."""
    with open(ruta, 'w', encoding='utf-8') as f:
        f.write('[\n')
        f.write(',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in filas))
        f.write('\n]\n')
    return os.path.getsize(ruta)


class Alturas:
    """Altura de edificios (Google Open Buildings 2.5D, 2023) muestreada en metros del juego."""
    def __init__(self):
        import glob
        self.t = []
        for f in glob.glob(f'{CRUDO}/obt_tile_*.npz'):
            z = np.load(f); a = z['a']
            if a.max() < 0: continue
            self.t.append((a[..., 1].astype(np.float32), float(z['x0']) - E0, float(z['y0']) - N0))

    def __call__(self, x, y):
        out = np.zeros(np.shape(x), np.float32)
        for h, x0, y0 in self.t:
            c = np.floor((np.asarray(x) - x0) * 2).astype(int); r = np.floor((y0 - np.asarray(y)) * 2).astype(int)
            ok = (c >= 0) & (r >= 0) & (c < h.shape[1]) & (r < h.shape[0])
            v = h[r[ok], c[ok]]; v[v < 0] = 0
            out[ok] = np.maximum(out[ok], v)
        return out


class Copas:
    """Altura de arboles a 1 m (Meta / WRI)."""
    def __init__(self):
        d = np.load(f'{CRUDO}/chm/chm.npz'); self.a = d['a']; self.x0 = float(d['x0']); self.y0 = float(d['y0']); self.s = float(d['s'])

    def __call__(self, x, y):
        mx, my = A_MERC.transform(np.asarray(x) + E0, np.asarray(y) + N0)
        c = ((mx - self.x0) / self.s).astype(int); r = ((self.y0 - my) / self.s).astype(int)
        return self.a[np.clip(r, 0, self.a.shape[0] - 1), np.clip(c, 0, self.a.shape[1] - 1)]


class Relieve:
    """Altura del suelo: Copernicus DEM suavizado (es modelo de superficie, asi que se quitan techos y copas)."""
    def __init__(self):
        import tifffile
        from scipy.ndimage import gaussian_filter, percentile_filter, map_coordinates
        t = tifffile.imread(f'{CRUDO}/dem/N19W100.tif').astype(np.float64)
        la0, lo0 = 19.47, -99.60
        self.r0 = int((20 - la0) * 3600); self.c0 = int((lo0 + 100) * 3600)
        w = t[self.r0:self.r0 + 330, self.c0:self.c0 + 330]
        w = percentile_filter(w, 30, size=5); w = gaussian_filter(w, 2.2)
        self.w = w; self.mc = map_coordinates

    def __call__(self, x, y):
        lo, la = A_GEO.transform(np.asarray(x) + E0, np.asarray(y) + N0)
        r = (20 - la) * 3600 - self.r0 - .5; c = (lo + 100) * 3600 - self.c0 - .5
        r, c = np.atleast_1d(r), np.atleast_1d(c)
        return self.mc(self.w, [r, c], order=3, mode='nearest').reshape(np.shape(x))
