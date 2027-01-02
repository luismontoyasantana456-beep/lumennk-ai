"""Texturas del pueblo, hechas por computadora (todas se repiten sin costura salvo puertas y ventanas).

Salida: juego/img/color.webp y juego/img/relieve.webp (mosaicos de 8 columnas) + juego/datos/texturas.json
  color:   sRGB, normalizado para que el promedio lineal sea .42 en cada canal (el juego multiplica por el tinte)
  relieve: R,G = normal, B = rugosidad
"""
import os, sys, json, time
import numpy as np
from scipy import ndimage as ni
from scipy.spatial import cKDTree
from PIL import Image, ImageDraw, ImageFilter
from concurrent.futures import ProcessPoolExecutor

N = 1024; T = 512; TN = 256
JUEGO = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'juego')
yy, xx = np.mgrid[0:N, 0:N].astype(np.float32); U = (xx + .5) / N; Vv = 1 - (yy + .5) / N      # V hacia arriba
K = np.hypot(np.fft.fftfreq(N)[:, None] * N, np.fft.fftfreq(N)[None] * N); K[0, 0] = 1


def fbm(seed, lo=2, hi=400, b=1.0, an=1.0):
    """Ruido periodico con espectro 1/f^b entre las frecuencias lo y hi (ciclos por loseta); an estira en vertical."""
    r = np.random.default_rng(seed); k = np.hypot(np.fft.fftfreq(N)[:, None] * N / an, np.fft.fftfreq(N)[None] * N * an); k[0, 0] = 1
    f = np.fft.fft2(r.normal(size=(N, N))) * k ** -(b + .0) * (1 - np.exp(-(k / lo) ** 4)) * np.exp(-(k / hi) ** 2)
    a = np.real(np.fft.ifft2(f)).astype(np.float32); return (a - a.mean()) / (a.std() + 1e-9)


def celdas(pts, warp=0, seed=0, k=3, esc=(1, 1)):
    """Distancias a las k semillas mas cercanas en una loseta periodica. pts en 0..1."""
    p = np.concatenate([pts + [i, j] for i in (-1, 0, 1) for j in (-1, 0, 1)]); ids = np.tile(np.arange(len(pts)), 9); e = np.array(esc)
    u, v = U, 1 - Vv
    if warp: u = u + fbm(seed + 1, 3, 60) * warp; v = v + fbm(seed + 2, 3, 60) * warp
    d, i = cKDTree(p * e).query(np.column_stack([u.ravel(), v.ravel()]) * e, k=k, workers=1)
    return d.reshape(N, N, k).astype(np.float32), ids[i].reshape(N, N, k)


def suave(a, b, x): t = np.clip((x - a) / (b - a + 1e-9), 0, 1); return t * t * (3 - 2 * t)
def mez(a, b, t): t = t[..., None] if np.ndim(t) == 2 else t; return np.asarray(a, np.float32) * (1 - t) + np.asarray(b, np.float32) * t
def rgb(*c): return np.broadcast_to(np.array(c, np.float32) / 255, (N, N, 3)).copy()
def gris(v): return np.repeat(np.asarray(v, np.float32)[..., None], 3, 2)
def por_id(idx, seed, s=.1, n=None): r = np.random.default_rng(seed).normal(0, s, (idx.max() + 1 if n is None else n)); return r[idx].astype(np.float32)


def hiladas(nx, ny, jx, jy, traba=.5, seed=0, temb=0., var=0.):
    """Piezas rectangulares cuatrapeadas. Devuelve borde (0 junta .. 1 pieza), id, coordenadas dentro de la pieza."""
    w = fbm(seed + 9, 4, 120) * temb; w2 = fbm(seed + 10, 4, 120) * temb
    v = (Vv + w) * ny; f = np.floor(v).astype(int) % ny; fv = v - np.floor(v); off = (f % 2) * traba
    if var: off = off + np.random.default_rng(seed + 3).uniform(-var, var, ny)[f]
    u = (U + w2) * nx + off; c = np.floor(u).astype(int) % nx; fu = u - np.floor(u)
    ex = np.minimum(fu, 1 - fu) / nx; ey = np.minimum(fv, 1 - fv) / ny
    return np.minimum(suave(jx * .35, jx, ex), suave(jy * .35, jy, ey)), f * nx + c, fu, fv


CAPAS = {}
def capa(nombre, metros, media, rugos=.9, fuerza=1.0, absoluta=False):
    def dec(fn): CAPAS[nombre] = (fn, metros, media, rugos, fuerza, absoluta); return fn
    return dec


@capa('liso', (3, 3), (235, 232, 224), .86, .8)
def _():
    a, b, c = fbm(1, 1, 8), fbm(2, 6, 90), fbm(3, 60, 500, .4); esc = fbm(4, 2, 60, 1, .35); g = .9 + .018 * a + .016 * b + .012 * c + .02 * np.minimum(esc, 0)
    d, _ = celdas(np.random.default_rng(5).random((9, 2)), .02, 5); gr = np.exp(-((d[..., 1] - d[..., 0]) / .0011) ** 2) * (fbm(6, 1, 5) > .75)
    return gris(g - .10 * gr), .25 * b + .18 * c - 1.6 * gr, None


@capa('rugoso', (2, 2), (230, 224, 210), .95, 2.2)
def _():
    a = fbm(11, 18, 140, .6); h = np.clip(a, -.6, 1.6); h = ni.gaussian_filter(h, 1.2, mode='wrap'); return gris(.82 + .075 * h + .03 * fbm(12, 1, 7)), h * 1.3 + .15 * fbm(13, 100, 500, .3), None


@capa('block', (2.4, 2.4), (150, 149, 145), .96, 1.9)
def _():
    e, i, fu, fv = hiladas(6, 12, .0050, .0050, .5, 20, .0009); po = fbm(21, 90, 480, .25); m = .60 + por_id(i, 22, .035) + .05 * po + .02 * fbm(23, 2, 20); g = np.where(po < -1.5, m - .12, m)
    mo = .66 + .05 * fbm(24, 20, 400, .5); col = gris(mo * (1 - e) + g * e) * np.array([1.0, .995, .97]); return col, e * 1.5 + .22 * po * e + .2 * fbm(25, 30, 300, .5) * (1 - e), None


@capa('tabique', (2, 2), (164, 88, 62), .93, 1.9)
def _():
    e, i, fu, fv = hiladas(8, 24, .0062, .0062, .5, 30, .0016); r = np.random.default_rng(31); n = i.max() + 1; t = r.random(n)[i]; base = mez(mez(rgb(172, 84, 56), rgb(146, 66, 46), suave(.5, .95, t)), rgb(190, 112, 74), suave(.3, 0, t))
    base = base * (1 + .05 * fbm(32, 40, 400, .4) + por_id(i, 33, .05))[..., None]; q = fbm(34, 4, 60); base = mez(base, rgb(96, 58, 48), np.clip(q - 1.3, 0, .6))
    mo = rgb(176, 168, 154) * (1 + .06 * fbm(35, 20, 400, .5))[..., None]; return mez(mo, base, e), e * 1.3 + .25 * fbm(36, 30, 400, .5), None


@capa('mamposteria', (3, 3), (142, 130, 114), .95, 2.6)
def _():
    r = np.random.default_rng(40); n = 11; g = (np.stack(np.meshgrid(np.arange(n), np.arange(n)), -1).reshape(-1, 2) + .5 + r.uniform(-.38, .38, (n * n, 2))) / n; g = np.concatenate([g, r.random((40, 2))])
    d, i = celdas(g % 1, .012, 41, 3, (1, 1.25)); b = d[..., 1] - d[..., 0]; e = suave(.004, .016, b); t = r.random(len(g))[i[..., 0]]
    c = mez(mez(rgb(128, 122, 116), rgb(104, 96, 92), suave(.55, .8, t)), rgb(150, 120, 98), suave(.3, .1, t)); c = mez(c, rgb(138, 92, 80), (t > .9) * .8); c = c * (1 + .09 * fbm(42, 12, 300, .6) + por_id(i[..., 0], 43, .1, len(g)))[..., None]
    mo = rgb(178, 168, 148) * (1 + .07 * fbm(44, 10, 400, .5))[..., None]; return mez(mo, c, e), e * 1.7 + 6 * np.minimum(b, .05) + .32 * fbm(45, 12, 300, .6), None


@capa('canteria', (2.4, 2.4), (146, 142, 136), .9, 1.5)
def _():
    e, i, fu, fv = hiladas(4, 6, .0035, .0035, .5, 50, .0006, .12); po = fbm(51, 50, 480, .3); c = rgb(150, 146, 140) * (1 + por_id(i, 52, .07) + .045 * po + .05 * fbm(53, 3, 30))[..., None]; c = mez(c, rgb(112, 104, 96), np.clip(fbm(54, 2, 40) - 1.1, 0, .5)); c = np.where((po < -1.7)[..., None], c * .7, c)
    return mez(rgb(120, 114, 104), c, e), e * 1.1 + .25 * np.minimum(po, .4) + .2 * fbm(55, 6, 60), None


@capa('teja', (2, 2), (172, 94, 62), .9, 2.4)
def _():
    nx, ny = 10, 6; w = fbm(60, 3, 40) * .0015; u = (U + w) * nx; c = np.floor(u).astype(int) % nx; fu = u - np.floor(u); v = Vv * ny + np.random.default_rng(61).uniform(-.12, .12, nx)[c]; f = np.floor(v).astype(int) % ny; fv = v - np.floor(v)
    arco = np.sqrt(np.clip(1 - (2 * fu - 1) ** 2 * 1.08, 0, 1)); i = f * nx + c; t = np.random.default_rng(62).random(nx * ny)[i]; h = arco * 2.6 + (1 - fv) * .9
    col = mez(mez(rgb(178, 92, 58), rgb(150, 74, 50), suave(.5, 1, t)), rgb(200, 128, 88), suave(.3, 0, t)) * (1 + por_id(i, 63, .07) + .06 * fbm(64, 20, 300, .5))[..., None]
    col = col * (.34 + .66 * suave(0, .5, arco))[..., None] * (1 - .45 * np.exp(-((1 - fv) / .05) ** 2))[..., None]; return mez(col, rgb(84, 80, 62), np.clip(fbm(65, 2, 30) - .9, 0, .5)), h, None


@capa('losa', (4, 4), (158, 154, 146), .93, .9)
def _():
    a, b = fbm(70, 1, 14), fbm(71, 20, 400, .5); c = rgb(160, 156, 148) * (1 + .055 * a + .05 * b)[..., None]; c = mez(c, rgb(112, 108, 102), np.clip(fbm(73, 1, 24, 1.1) - 1.0, 0, 1) * .45); c = mez(c, rgb(190, 186, 176), np.clip(fbm(72, 2, 60, 1.) - 1.1, 0, 1) * .35); return c, .3 * b + .2 * a, None


@capa('lamina', (2.28, 2.28), (172, 174, 176), .5, 2.0)
def _():
    o = np.cos(U * 30 * 2 * np.pi); ox = np.clip(fbm(80, 2, 60, 1, .5) - .9, 0, 1); c = rgb(178, 181, 184) * (.9 + .1 * o + .03 * fbm(81, 3, 200))[..., None]; c = mez(c, rgb(140, 82, 50), ox * .8); t = suave(.006, .002, np.abs(Vv - .5)) * .25; c = c * (1 - t)[..., None]
    return c, o * 1.5, .42 + .45 * ox


@capa('asfalto', (3, 3), (88, 89, 91), .95, 1.0)
def _():
    g = fbm(90, 120, 500, .1); c = rgb(88, 89, 91) * (1 + .13 * g + .022 * fbm(91, 1, 10))[..., None]; c = np.where((g > 2.0)[..., None], c * 1.35, c); d, _ = celdas(np.random.default_rng(92).random((7, 2)), .03, 93); gr = np.exp(-((d[..., 1] - d[..., 0]) / .0016) ** 2) * (fbm(94, 1, 5) > .3)
    return c * (1 - .5 * gr)[..., None], .5 * g - 2 * gr, None


@capa('concreto', (3.5, 4), (166, 163, 155), .93, 1.0)
def _():
    jx = np.minimum(U, 1 - U) * 3.5; jy = np.minimum(Vv, 1 - Vv) * 4; j = np.maximum(suave(.016, .009, jx), suave(.016, .009, jy)); ray = np.sin((Vv + .0012 * fbm(100, 2, 30)) * 2 * np.pi * 96); g = fbm(101, 40, 480, .35); m = fbm(102, 1, 12)
    c = rgb(168, 165, 157) * (1 + .032 * ray + .035 * g + .045 * m)[..., None]; hu = np.exp(-((np.abs(U - .5) - .22) / .09) ** 2) * (.6 + .4 * fbm(103, 1, 8)); c = c * (1 - .07 * np.clip(hu, 0, 1))[..., None]; ac = np.clip(fbm(104, 2, 20) - 1.5, 0, .5) * np.exp(-((U - .5) / .16) ** 2)
    d, _ = celdas(np.random.default_rng(105).random((3, 2)), .03, 106); gr = np.exp(-((d[..., 1] - d[..., 0]) / .0013) ** 2) * (fbm(107, 1, 5) > .6); c = mez(c, rgb(84, 80, 74), np.clip(ac + .75 * j + .5 * gr, 0, 1)); return c, .42 * ray + .25 * g - 3 * j - 1.5 * gr, None


@capa('abanico', (2, 2), (146, 136, 122), .88, 1.7)
def _():
    R = .5; x = U * 2; y = Vv * 2; best = np.full((N, N), -1, np.int32); dx = np.zeros((N, N), np.float32); dy = np.zeros((N, N), np.float32)
    for k in range(9, -3, -1):                                                 # escamas: la fila de abajo tapa a la de arriba
        cy = k * .25; of = (k % 2) * .5; cx = np.floor((x - of) / 1.0 + .5) * 1.0 + of; r = np.hypot(x - cx, (y - cy)); m = (r < R) & (y >= cy - 1e-6) & (best < 0)
        m = (r < R) & (y >= cy); best[m] = k * 10 + (np.round(cx[m]).astype(int) % 2); dx[m] = (x - cx)[m]; dy[m] = (y - cy)[m]
    r = np.hypot(dx, dy); an = np.arctan2(dy, dx); na = 7; ar = r / R * na; ri = np.floor(ar); fr = ar - ri; npi = np.maximum(4, np.round((ri + .5) * 2.1)); t = an / np.pi * npi + (ri % 2) * .5; ti = np.floor(t); ft = t - ti; lar = np.pi * np.maximum(r, .03) / npi
    e = np.minimum(suave(.006, .018, np.minimum(fr, 1 - fr) * R / na * 2), suave(.006, .018, np.minimum(ft, 1 - ft) * lar * 2)); i = ((best % 20) * 131 + ri * 17 + ti * 7).astype(int) % 997
    c = rgb(150, 139, 124) * (1 + por_id(i, 110, .055, 997) + .05 * fbm(111, 30, 400, .5) + .05 * fbm(112, 1, 10))[..., None]; return mez(rgb(98, 90, 80), c, e), e * 1.2 + .25 * fbm(113, 20, 300, .6), None


@capa('banqueta', (2.4, 2.4), (178, 172, 160), .93, 1.0)
def _():
    fu, fv = (U * 2) % 1, (Vv * 2) % 1; b = np.minimum(np.minimum(fu, 1 - fu), np.minimum(fv, 1 - fv)) * 1.2; j = suave(.011, .005, b); liso = suave(.07, .06, b); es = fbm(120, 60, 480, .2, .25); i = (np.floor(U * 2) + 2 * np.floor(Vv * 2)).astype(int)
    c = rgb(180, 174, 162) * (1 + .035 * es * (1 - liso) + .05 * fbm(121, 1, 16) + np.array([.02, -.03, -.01, .03], np.float32)[i])[..., None]; c = mez(c, rgb(118, 110, 98), np.clip(fbm(122, 2, 30) - 1.4, 0, .45)); return mez(c, rgb(96, 90, 80), j * .9), .3 * es * (1 - liso) - 2.5 * j, None


@capa('adoquin', (2, 2), (176, 158, 134), .9, 1.5)
def _():
    e, i, fu, fv = hiladas(10, 20, .0035, .0035, .5, 130, .0005); t = np.random.default_rng(131).random(200)[i]; c = mez(mez(rgb(184, 164, 138), rgb(160, 142, 122), suave(.5, .9, t)), rgb(190, 150, 124), suave(.2, 0, t)) * (1 + .05 * fbm(132, 30, 450, .4) + .04 * fbm(133, 1, 9))[..., None]; return mez(rgb(112, 100, 84), c, e), e + .2 * fbm(134, 40, 400, .4), None


@capa('pasto', (2.4, 2.4), (92, 118, 50), .97, 1.5)
def _():
    r = np.random.default_rng(140); im = Image.new('RGB', (N, N), (58, 74, 34)); dr = ImageDraw.Draw(im); hi = Image.new('L', (N, N), 0); dh = ImageDraw.Draw(hi); n = 15000; par = fbm(141, 2, 12)
    for k in range(n):
        x, y = r.random(2) * N; a = r.uniform(0, 6.283); L = r.uniform(12, 34); t = k / n; q = par[int(y), int(x)]; b = .55 + .6 * t + r.uniform(-.1, .1); c = (int((84 + 26 * (q > .8) + r.integers(-8, 16)) * b), int((112 + r.integers(-10, 14)) * b), int(46 * b)); ex, ey = np.cos(a) * L, np.sin(a) * L; w = int(r.integers(1, 4))
        for ox in (-N, 0, N):
            for oy in (-N, 0, N):
                if -40 < x + ox < N + 40 and -40 < y + oy < N + 40: dr.line([x + ox, y + oy, x + ox + ex, y + oy + ey], fill=c, width=w); dh.line([x + ox, y + oy, x + ox + ex, y + oy + ey], fill=int(70 + 185 * t), width=w)
    return np.asarray(im, np.float32) / 255, np.asarray(hi, np.float32) / 70, None


@capa('tierra', (3, 3), (142, 118, 88), .97, 1.4)
def _():
    a, b = fbm(150, 1, 30), fbm(151, 30, 480, .5); c = rgb(146, 120, 90) * (1 + .07 * a + .07 * b)[..., None]; r = np.random.default_rng(152); p = r.random((900, 2)); d, i = celdas(p, .004, 153, 2); s = r.uniform(.002, .0075, 900)[i[..., 0]]; pi = suave(s, s * .7, d[..., 0]) * (r.random(900) > .35)[i[..., 0]]
    return mez(c, rgb(158, 148, 134) * (1 + por_id(i[..., 0], 154, .16, 900))[..., None], pi), .5 * a + .35 * b + 2.2 * pi, None


@capa('surcos', (3.2, 3.2), (118, 94, 68), .97, 2.2)
def _():
    w = fbm(160, 2, 20) * .006; o = np.cos((U + w) * 4 * 2 * np.pi); b = fbm(161, 20, 300, .8); c = rgb(122, 97, 70) * (1 + .18 * o + .09 * b)[..., None]; v = np.clip(fbm(162, 10, 90) - 1.3, 0, 1) * suave(.2, .9, o); return mez(c, rgb(98, 112, 54), v), 2.2 * o + .7 * b, None


def hoja(dr, x, y, a, L, w, cae, c, n=9, hi=None, oh=0):
    """Hoja de maiz: cinta que se arquea."""
    p = []; q = [x, y]; da = cae / n
    for k in range(n + 1): p.append((*q, a)); q = [q[0] + np.cos(a) * L / n, q[1] - np.sin(a) * L / n]; a += da
    l, r = [], []
    for k, (px, py, an) in enumerate(p): t = k / n; h = w * (np.sin(np.pi * min(1, .25 + t * .9)) ** .8) * (1 - t ** 4); l.append((px + np.sin(an) * h, py + np.cos(an) * h)); r.append((px - np.sin(an) * h, py - np.cos(an) * h))
    dr.polygon(l + r[::-1], fill=c); dr.line([(a_, b_) for a_, b_, _ in p], fill=tuple(min(255, int(v * 1.22)) for v in c), width=max(1, int(w * .3)))


@capa('milpa', (3.2, 3.2), (78, 104, 44), .8, 2.2)
def _():
    r = np.random.default_rng(170); im = Image.new('RGB', (N, N), (34, 50, 21)); dr = ImageDraw.Draw(im); e = N / 3.2
    for k in range(4 * 12 * 3):
        cap = k // 48; col, fil = (k % 48) % 4, (k % 48) // 4; x = (col + .5) * .8 * e + r.normal(0, .05 * e); y = (fil + .5) * .2667 * e + r.normal(0, .05 * e)
        for j in range(7):
            a = r.uniform(0, 6.283); L = r.uniform(.42, .78) * e * (1.15 - cap * .2); b = (.66, .88, 1.12)[cap] * r.uniform(.88, 1.12); c = (int(84 * b), int(116 * b), int(44 * b)); ca = r.uniform(-.9, .9)
            for ox in (-N, 0, N):
                for oy in (-N, 0, N):
                    if -260 < x + ox < N + 260 and -260 < y + oy < N + 260: hoja(dr, x + ox, y + oy, a, L, .034 * e, ca, c)
        if cap == 2 and r.random() < .75:
            for j in range(7): a = r.uniform(0, 6.283); dr.line([x, y, x + np.cos(a) * .1 * e, y + np.sin(a) * .1 * e], fill=(188, 164, 92), width=5)
    a = np.asarray(im, np.float32) / 255; return a, a.mean(-1) * 9, None


@capa('milpa_lado', (3.2, 2.2), (66, 90, 38), .85, 1.5)
def _():
    r = np.random.default_rng(180); im = Image.new('RGB', (N, N), (20, 27, 12)); dr = ImageDraw.Draw(im); ex, ey = N / 3.2, N / 2.2
    for cap in range(3):
        b = (.45, .7, 1.0)[cap]; n = 13
        for k in range(n):
            x = (k + .5 + cap * .33) * N / n + r.normal(0, 8); al = r.uniform(1.72, 2.1) * ey
            for ox in (-N, 0, N):
                if not -220 < x + ox < N + 220: continue
                rr = np.random.default_rng(1800 + cap * 50 + k); dr.line([x + ox, N, x + ox + 3, N - al], fill=(int(112 * b), int(124 * b), int(58 * b)), width=9)
                for j in range(11): h = (.18 + .8 * j / 11) * al; s = 1 if j % 2 else -1; an = np.pi / 2 - s * rr.uniform(.45, .8); q = b * rr.uniform(.82, 1.14); hoja(dr, x + ox, N - h, an, rr.uniform(.48, .8) * ex, .036 * ex, -s * rr.uniform(1.2, 2.3), (int(86 * q), int(120 * q), int(46 * q)))
                if cap: 
                    for j in range(6): an = np.pi / 2 + rr.uniform(-.6, .6); dr.line([x + ox + 3, N - al, x + ox + np.cos(an) * 34, N - al - np.sin(an) * 62], fill=(int(190 * b), int(166 * b), int(98 * b)), width=4)
    a = np.asarray(im, np.float32) / 255; return a, a.mean(-1) * 6, None


@capa('madera', (1.2, 1.2), (118, 80, 50), .72, 1.4)
def _():
    n = 6; c = np.floor(U * n).astype(int); fu = U * n - c; j = suave(.05, .02, np.minimum(fu, 1 - fu)); w = fbm(190, 2, 30, 1, .2); ve = np.sin((fu * 5 + w * .7 + np.random.default_rng(191).random(n)[c] * 9) * 2 * np.pi); f = fbm(192, 30, 480, .4, .12)
    g = 1 + .07 * ve + .07 * f + np.random.default_rng(193).normal(0, .07, n)[c]; return rgb(122, 82, 52) * (g * (1 - .6 * j))[..., None], .35 * ve + .4 * f - 2.2 * j, None


@capa('piso', (1.2, 1.2), (176, 140, 110), .38, .6)
def _():
    k = (np.floor(U * 4) + np.floor(Vv * 4)).astype(int) % 2; b = np.minimum(np.minimum((U * 4) % 1, 1 - (U * 4) % 1), np.minimum((Vv * 4) % 1, 1 - (Vv * 4) % 1)); j = suave(.022, .012, b); c = np.where((k == 0)[..., None], rgb(196, 176, 146), rgb(158, 92, 66)) * (1 + .05 * fbm(200, 2, 60) + .04 * fbm(201, 60, 400, .3))[..., None]; return mez(c, rgb(120, 104, 88), j), -1.2 * j, .34 + .4 * j


@capa('retablo', (1.5, 1.5), (196, 148, 62), .36, 3.0)
def _():
    im = Image.new('L', (N, N), 0); dr = ImageDraw.Draw(im); r = np.random.default_rng(210)              # roleos y hojas de acanto, en espejo
    def punto(x, y, w, v):
        for ox in (-N, 0, N):
            for oy in (-N, 0, N):
                for sx in (x, N - x): dr.ellipse([sx + ox - w, y + oy - w, sx + ox + w, y + oy + w], fill=v)
    def roleo(x, y, a, R, gi, w0):
        for k in range(150):
            t = k / 150; rr = R * (1 - t) ** 1.15; an = a + gi * t * 10.5; w = w0 * (1 - .72 * t); punto(x + np.cos(an) * rr, y + np.sin(an) * rr, w, int(150 + 105 * t))
        punto(x, y, w0 * .95, 255)
        for k in range(7):                                                     # hojitas hacia afuera
            an = a + gi * (.3 + k * .8); hx, hy = x + np.cos(an) * R * (1 - .07 * k), y + np.sin(an) * R * (1 - .07 * k)
            for q in range(14): t = q / 14; b = an + gi * (.5 - 1.1 * t); punto(hx + np.cos(b) * R * .52 * t, hy + np.sin(b) * R * .52 * t, w0 * 1.05 * np.sin(np.pi * (t * .85 + .12)), int(130 + 90 * np.sin(np.pi * t)))
    for (x, y, a, R, g, w) in [(300, 250, 2.4, 150, 1, 19), (270, 700, -2.0, 165, -1, 20), (430, 480, 1.0, 92, -1, 14), (90, 480, 0, 84, 1, 13), (440, 930, -.6, 88, 1, 13), (95, 960, 1.5, 90, -1, 13)]: roleo(x, y, a, R, g, w)
    for y in range(0, N, 64): punto(512, y, 17, 235); punto(4, y + 32, 15, 215)
    h = ni.gaussian_filter(np.asarray(im, np.float32) / 255, 4, mode='wrap') + .05 * fbm(214, 20, 200)
    c = mez(rgb(112, 70, 26), rgb(228, 182, 88), suave(.05, .75, h)); return c, h * 9, .55 - .28 * suave(.2, .8, h)


@capa('corteza', (1, 1.6), (112, 94, 76), .96, 2.4)
def _():
    a = fbm(220, 6, 160, .8, .28); h = np.abs(a); c = mez(rgb(66, 54, 44), rgb(136, 116, 94), suave(.05, 1.1, h)); return c * (1 + .06 * fbm(221, 40, 400, .4))[..., None], h * 1.8, None


@capa('azulejo', (1, 1), (190, 120, 90), .3, .9)
def _():
    d, i = celdas(np.random.default_rng(230).random((420, 2)), 0, 0, 2); e = suave(.0035, .008, d[..., 1] - d[..., 0]); pal = np.array([(206, 52, 44), (232, 178, 44), (38, 104, 168), (240, 236, 224), (38, 132, 86), (226, 110, 40), (30, 30, 34)], np.float32) / 255; c = pal[np.random.default_rng(231).integers(0, 7, 420)][i[..., 0]] * (1 + por_id(i[..., 0], 232, .08, 420))[..., None]; return mez(rgb(176, 170, 158), c, e), e * 1.3, .22 + .6 * (1 - e)


# --- piezas completas (0..1) -------------------------------------------------------------------------
class Pieza:
    """Dibujo por rectangulos con altura y brillo."""
    def __init__(s, c, h=0., r=.5): s.c = rgb(*c); s.h = np.full((N, N), h, np.float32); s.r = np.full((N, N), r, np.float32)
    def caja(s, x0, y0, x1, y1, c=None, h=None, r=None, b=.004):
        m = suave(x0 - b, x0 + b, U) * suave(x1 + b, x1 - b, U) * suave(y0 - b, y0 + b, Vv) * suave(y1 + b, y1 - b, Vv)
        if c is not None: s.c = mez(s.c, rgb(*c), m)
        if h is not None: s.h = s.h * (1 - m) + h * m
        if r is not None: s.r = s.r * (1 - m) + r * m
        return m
    def sombra(s, m, k): s.c *= (1 - k * m)[..., None]


def vidrio(p, x0, y0, x1, y1, seed, cort=.5, claro=(214, 208, 192)):
    m = p.caja(x0, y0, x1, y1, None, -2.2, .06); g = (Vv - y0) / (y1 - y0); c = mez(rgb(26, 32, 38), rgb(74, 92, 108), np.clip(g * .9 + .12 * fbm(seed, 1, 4), 0, 1)); cx = (U - x0) / (x1 - x0)
    pli = .8 + .2 * np.sin(cx * 70 + 2 * fbm(seed + 1, 1, 5)); cu = suave(cort + .02, cort - .02, cx) + suave(1 - cort * .55 - .02, 1 - cort * .55 + .02, cx); c = mez(c, rgb(*claro) * pli[..., None] * .62, np.clip(cu, 0, 1) * .72); ref = np.exp(-((cx - g * .5 - .2) / .07) ** 2) * .13 + np.exp(-((cx - g * .5 - .42) / .03) ** 2) * .1; c = c + ref[..., None]
    p.c = mez(p.c, c, m); som = (suave(.05, 0, y1 - Vv) + suave(.035, 0, U - x0)) * m; p.sombra(np.clip(som, 0, 1), .5); return m


@capa('ventana', (1, 1), (150, 152, 152), .4, 1.3, True)
def _():
    p = Pieza((226, 228, 228), 1, .42); w = .045; vidrio(p, w, w, .5 - w / 2, 1 - w, 240, .46); p.caja(.5 - .03, 0, .5 + .03, 1, (222, 224, 224), 1.5); vidrio(p, .5 + w / 2 + .01, w, 1 - w, 1 - w, 243, .2); p.caja(0, 0, 1, .03, (200, 200, 198), 1.4); return p.c, p.h, p.r


@capa('reja', (1, 1), (120, 122, 122), .45, 1.5, True)
def _():
    p = Pieza((224, 222, 216), 1, .5); w = .05; vidrio(p, w, w, .5 - .02, 1 - w, 250, .5, (226, 196, 170)); vidrio(p, .5 + .02, w, 1 - w, 1 - w, 253, .5, (226, 196, 170)); s = np.zeros((N, N), np.float32); b = np.zeros((N, N), np.float32)
    for k in range(9): x = .06 + k * .11; b = np.maximum(b, suave(.0095, .006, np.abs(U - x))); s = np.maximum(s, suave(.016, .008, np.abs(U - x - .016)))
    for y in (.1, .36, .64, .9): b = np.maximum(b, suave(.0095, .006, np.abs(Vv - y))); s = np.maximum(s, suave(.016, .008, np.abs(Vv - y + .016)))
    for x in (.28, .5, .72): r = np.hypot(U - x, Vv - .5); b = np.maximum(b, suave(.0095, .005, np.abs(r - .1))); r2 = np.abs(U - x) + np.abs(Vv - .5); b = np.maximum(b, suave(.012, .006, np.abs(r2 - .06)))
    p.sombra(s, .5); p.c = mez(p.c, rgb(38, 36, 36), b); p.h = p.h * (1 - b) + 3.2 * b; p.r = p.r * (1 - b) + .55 * b; return p.c, p.h, p.r


@capa('puerta', (1, 1), (150, 150, 148), .5, 1.4, True)
def _():
    p = Pieza((176, 176, 174), 0, .5); p.caja(.05, .02, .95, .985, (196, 196, 194), 1.2); p.caja(.14, .60, .86, .93, (120, 120, 118), .2); vidrio(p, .16, .615, .84, .915, 260, .0)
    for k in range(6): x = .23 + k * .108; p.caja(x - .012, .6, x + .012, .93, (188, 188, 186), 1.9)
    p.caja(.14, .75, .86, .765, (188, 188, 186), 1.9)
    for (a, b) in ((.07, .28), (.32, .55)): p.caja(.14, a, .86, b, (168, 168, 166), .3); p.caja(.18, a + .03, .82, b - .03, (204, 204, 202), 1.5, None, .012)
    p.caja(.86, .47, .92, .56, (70, 66, 60), 2.2, .3); p.c *= (1 + .03 * fbm(263, 2, 40) - .10 * suave(.16, 0, Vv))[..., None]; return p.c, p.h, p.r


@capa('zaguan', (1, 1), (150, 150, 148), .5, 1.5, True)
def _():
    p = Pieza((184, 184, 182), 0, .48); cos = np.cos(U * 2 * np.pi * 34); z = suave(.06, .07, Vv) * suave(.66, .65, Vv); p.h += .9 * cos * z; p.c *= (1 + .10 * cos * z)[..., None]; m = p.caja(.03, .70, .97, .95, (62, 64, 66), -1.2, .35); p.c = mez(p.c, rgb(150, 156, 158), m * .35 * (.6 + .4 * Vv))
    for k in range(31): x = .035 + k * .031; p.caja(x - .0045, .69, x + .0045, .96, (190, 190, 188), 1.9, None, .002)
    for x0, x1 in ((.0, .03), (.485, .515), (.97, 1.0), (.245, .262), (.738, .755)): p.caja(x0, 0, x1, 1, (198, 198, 196), 2)
    for y0, y1 in ((0, .055), (.33, .355), (.66, .70), (.95, 1)): p.caja(0, y0, 1, y1, (198, 198, 196), 2)
    p.caja(.497, 0, .503, 1, (48, 48, 48), -1, None, .001); p.caja(.52, .44, .548, .52, (60, 56, 52), 3, .3); p.c *= (1 + .035 * fbm(270, 2, 60) - .16 * suave(.10, 0, Vv))[..., None]; return p.c, p.h, p.r


@capa('cortina', (1, 1), (168, 168, 166), .5, 1.8)
def _():
    f = (Vv * 24) % 1; o = np.sin(f * np.pi) ** .6; c = rgb(176, 176, 174) * (.66 + .34 * o)[..., None]; c = c * (1 + .03 * fbm(280, 1, 12) + .05 * np.minimum(fbm(281, 2, 60, 1, .4), 0))[..., None]; b = suave(.045, .04, Vv); c = mez(c, rgb(122, 122, 120), b); c = c * (1 - .2 * suave(.12, 0, Vv))[..., None]; return c, o * 1.6 * (1 - b) + b * 1.5, .42 + .12 * (1 - o)


@capa('porton', (1, 1), (112, 72, 42), .6, 2.0, True)
def _():
    p = Pieza((92, 58, 34), 0, .62)
    for k in range(2):
        for i in range(2):
            for j in range(6): x0 = k * .5 + .035 + i * .225; y0 = .03 + j * .162; p.caja(x0, y0, x0 + .195, y0 + .135, (74, 44, 26), -.8, None, .006); m = p.caja(x0 + .025, y0 + .02, x0 + .17, y0 + .115, (118, 76, 44), 1.4, None, .018); r = np.hypot((U - x0 - .0975) * 1.0, (Vv - y0 - .0675)); p.h += 1.0 * suave(.035, .012, r); p.c *= (1 + .18 * suave(.035, .012, r))[..., None]
    p.caja(.494, 0, .506, 1, (36, 22, 14), -2, None, .002); f = fbm(290, 20, 480, .4, .12); p.c *= (1 + .09 * f - .2 * suave(.12, 0, Vv))[..., None]
    for y in (.17, .5, .83):
        for k in range(8): x = .06 + k * .126; r = np.hypot(U - x, Vv - y); p.c = mez(p.c, rgb(52, 46, 42), suave(.011, .008, r)); p.h += 2 * suave(.012, .004, r)
    return p.c, p.h, p.r


@capa('ventanal', (1, 1), (110, 116, 120), .35, 1.3, True)
def _():
    p = Pieza((232, 230, 222), 1, .5); vidrio(p, .05, .04, .95, .96, 300, 0)
    for k in range(1, 4): x = .05 + k * .225; p.caja(x - .012, 0, x + .012, 1, (228, 226, 218), 1.4)
    for k in range(1, 6): y = .04 + k * .153; p.caja(0, y - .008, 1, y + .008, (228, 226, 218), 1.3)
    return p.c, p.h, p.r


def genera(k):
    n = list(CAPAS)[k]; fn, me, media, ru, fu, ab = CAPAS[n]; t = time.time(); c, h, r = fn(); c = np.clip(c, 0, 1).astype(np.float32); h = h.astype(np.float32)
    amb = h - ni.gaussian_filter(h, 7, mode='nearest' if ab else 'wrap'); c = c * np.clip(1 + .10 * np.tanh(amb * .8), .7, 1.2)[..., None]                      # las hendiduras se oscurecen
    lin = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
    if not ab: lin = lin / lin.reshape(-1, 3).mean(0) * .42
    lin = np.clip(lin.reshape(T, 2, T, 2, 3).mean((1, 3)), 0, 1); s = np.where(lin <= .0031308, lin * 12.92, 1.055 * lin ** (1 / 2.4) - .055)
    q = N // TN; g = ni.gaussian_filter(h, 1.2, mode='nearest' if ab else 'wrap'); gx = (np.roll(g, -1, 1) - np.roll(g, 1, 1)) * .5; gy = (np.roll(g, -1, 0) - np.roll(g, 1, 0)) * .5; e = fu * 1.5; nx, ny, nz = -gx * e, gy * e, np.ones_like(g)
    if ab: nx[:, [0, -1]] = 0; ny[[0, -1]] = 0
    v = np.stack([nx, ny, nz], -1).reshape(TN, q, TN, q, 3).mean((1, 3)); v /= np.linalg.norm(v, axis=-1, keepdims=True); rr = np.full((N, N), ru, np.float32) if r is None else np.broadcast_to(np.asarray(r, np.float32), (N, N)); rr = rr.reshape(TN, q, TN, q).mean((1, 3))
    return n, (s * 255).round().astype(np.uint8), np.dstack([(v[..., 0] * .5 + .5) * 255, (v[..., 1] * .5 + .5) * 255, np.clip(rr, 0, 1) * 255]).round().astype(np.uint8), time.time() - t


if __name__ == '__main__':
    sol = sys.argv[1:]; nom = list(CAPAS); cols = 8; filas = -(-len(nom) // cols); C = Image.new('RGB', (cols * T, filas * T)); R = Image.new('RGB', (cols * TN, filas * TN))
    with ProcessPoolExecutor(min(os.cpu_count(), 8)) as ex:
        for k, (n, c, r, t) in enumerate(ex.map(genera, range(len(nom)))): C.paste(Image.fromarray(c), (k % cols * T, k // cols * T)); R.paste(Image.fromarray(r), (k % cols * TN, k // cols * TN)); print(n, round(t, 1), end=' | ')
    os.makedirs(f'{JUEGO}/img', exist_ok=True); C.save(f'{JUEGO}/img/color.webp', quality=84, method=5); R.save(f'{JUEGO}/img/relieve.webp', quality=86, method=5)
    json.dump([dict(n=n, m=CAPAS[n][1], c=CAPAS[n][2], a=int(CAPAS[n][5])) for n in nom], open(f'{JUEGO}/datos/texturas.json', 'w'), indent=0, separators=(',', ':'))
    print('\n', len(nom), 'capas', os.path.getsize(f'{JUEGO}/img/color.webp') // 1000, 'kB +', os.path.getsize(f'{JUEGO}/img/relieve.webp') // 1000, 'kB')
