"""Pintar poligonos en una rejilla del mundo."""
from comun import *
from PIL import Image, ImageDraw


def pinta(polys, val=1, res=.5, out=None):
    im = Image.fromarray(out) if out is not None else Image.new('L', (int((X1 - X0) / res), int((Y1 - Y0) / res)), 0)
    dr = ImageDraw.Draw(im)
    for g in polys:
        for p in shapely.get_parts(g):
            if p.geom_type != 'Polygon': continue
            dr.polygon([((x - X0) / res, (Y1 - y) / res) for x, y in p.exterior.coords], fill=val)
            for h in p.interiors: dr.polygon([((x - X0) / res, (Y1 - y) / res) for x, y in h.coords], fill=0)
    return np.asarray(im)


def px(x, y, res=.5):
    return np.clip(((Y1 - np.asarray(y)) / res).astype(int), 0, int((Y1 - Y0) / res) - 1), np.clip(((np.asarray(x) - X0) / res).astype(int), 0, int((X1 - X0) / res) - 1)
