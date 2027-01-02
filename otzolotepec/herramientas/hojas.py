"""Follaje y calados con transparencia: juego/img/hojas.webp (4 x 4 celdas de 512)."""
import os, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ni
from texturas import hoja, JUEGO
S = 1024; r = np.random.default_rng(5)
def nueva(): im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); return im, ImageDraw.Draw(im)
def tono(c, b): return tuple(int(min(255, max(0, v * b))) for v in c) + (255,)
def elip(dr, x, y, a, L, w, c, vena=True):
    p = []
    for k in range(13): t = k / 12; h = w * np.sin(np.pi * t ** .8) ; p.append((x + np.cos(a) * L * t - np.sin(a) * h, y - np.sin(a) * L * t - np.cos(a) * h))
    for k in range(12, -1, -1): t = k / 12; h = w * np.sin(np.pi * t ** .8); p.append((x + np.cos(a) * L * t + np.sin(a) * h, y - np.sin(a) * L * t + np.cos(a) * h))
    dr.polygon(p, fill=c)
    if vena: dr.line([x, y, x + np.cos(a) * L * .9, y - np.sin(a) * L * .9], fill=tono(c[:3], 1.25), width=2)
def rama(dr, x, y, a, L, w, c=(92, 76, 58)): dr.line([x, y, x + np.cos(a) * L, y - np.sin(a) * L], fill=c + (255,), width=w)

def ancha(c1, flor=None):
    im, dr = nueva(); n = 560
    for k in range(9): a = r.uniform(0, 6.283); rama(dr, S / 2, S / 2, a, r.uniform(200, 400), 9)
    for k in range(n):
        t = k / n; q = np.sqrt(r.random()) * 430 * (1 - .25 * t); a = r.uniform(0, 6.283); b = .55 + .6 * t + r.uniform(-.1, .1); x, y = S / 2 + np.cos(a) * q, S / 2 + np.sin(a) * q * .95
        if flor and r.random() < .62: 
            for j in range(3): elip(dr, x, y, a + j * 2.1, r.uniform(26, 40), 17, tono(flor, b * r.uniform(.85, 1.15)), False)
        else: elip(dr, x, y, a + r.uniform(-.9, .9), r.uniform(44, 74), r.uniform(13, 20), tono(c1, b))
    return im
def ramita(dr, x, y, a, L, b, cur=0., g=6, col=(76, 94, 44)):
    """ramita aplanada de ciprés: eje curvo con escamas a los lados, punta más clara"""
    n = max(5, int(L / 8)); px, py = x, y; q = r.uniform(.82, 1.15)
    for k in range(n):
        t = k / n; an0 = a + cur * t; nx, ny = px + np.cos(an0) * L / n, py - np.sin(an0) * L / n; c = tono((col[0] * q + 20 * t, col[1] + 26 * t, col[2]), b * (.8 + .45 * t)); dr.line([px, py, nx, ny], fill=c, width=g)
        l = L * .36 * np.sin(np.pi * min(1, .25 + t * .8)) + 5
        for z in (-1, 1): an = an0 + z * r.uniform(.5, .8); hx, hy = nx + np.cos(an) * l, ny - np.sin(an) * l; dr.line([nx, ny, hx, hy], fill=c, width=g - 1); mx, my = (nx + hx) / 2, (ny + hy) / 2; dr.line([mx, my, mx + np.cos(an0) * l * .42, my - np.sin(an0) * l * .42], fill=c, width=g - 2)
        px, py = nx, ny
def cedro():
    im, dr = nueva()
    for k in range(9): a = k * .7 + r.uniform(-.2, .2); rama(dr, S / 2, S / 2, a, r.uniform(230, 380), 8, (84, 68, 52))
    N_ = 300
    for k in range(N_):
        t = k / N_; a = r.uniform(0, 6.283); q = 400 * np.sqrt(r.random()) * (1 - .12 * t); x, y = S / 2 + np.cos(a) * q * .9, S / 2 - np.sin(a) * q * .9; ramita(dr, x, y, a + r.uniform(-.75, .75), r.uniform(70, 135), .46 + .62 * t, r.uniform(-.6, .6))
    return im
def cedro_cuelga():
    im, dr = nueva()
    for k in range(6): rama(dr, S / 2, 70, r.uniform(-.25, 3.39), r.uniform(200, 440), 9, (84, 68, 52))
    H = 30
    for k in range(H):
        x = 60 + (S - 120) * ((k * .618) % 1) + r.uniform(-20, 20); y = r.uniform(10, 150); L = r.uniform(430, 830) * (1 - .35 * abs(x / S - .5) * 2); b0 = .5 + .5 * k / H; f = r.uniform(0, 6)
        for j in range(int(L / 30)):
            t = j * 30 / L; px = x + 24 * np.sin(t * 3.2 + f); py = y + L * t; ramita(dr, px, py, -np.pi / 2 + r.uniform(-.75, .75), r.uniform(58, 112) * (1 - .35 * t), b0 + .22 * t + r.uniform(-.06, .06), r.uniform(-.5, .5), 6, (82, 98, 46))
    return im
def rosal():
    im, dr = nueva()
    for k in range(16): rama(dr, S / 2 + r.normal(0, 90), S, np.pi / 2 + r.uniform(-.7, .7), r.uniform(250, 560), 8, (86, 96, 56))
    for k in range(430): a = r.uniform(0, 3.1416); q = np.sqrt(r.random()) * 440; elip(dr, S / 2 + np.cos(a) * q, S - 60 - np.sin(a) * q * 1.25, r.uniform(0, 6.283), r.uniform(44, 76), r.uniform(15, 22), tono((74, 112, 52), .5 + .65 * k / 430))
    for k in range(34):
        a = r.uniform(.1, 3.04); q = np.sqrt(r.uniform(.12, 1)) * 430; x, y = S / 2 + np.cos(a) * q, S - 90 - np.sin(a) * q * 1.25; c = [(214, 40, 62), (236, 120, 150), (246, 236, 228), (232, 92, 112), (240, 186, 90)][r.integers(0, 5)]; R = r.uniform(32, 46)
        for j in range(4):
            for i in range(6): w = i * 1.047 + j * .5; d = R * (1 - j * .24) * .55; dr.ellipse([x + np.cos(w) * d - R * (.55 - j * .1), y + np.sin(w) * d - R * (.55 - j * .1), x + np.cos(w) * d + R * (.55 - j * .1), y + np.sin(w) * d + R * (.55 - j * .1)], fill=tono(c, .72 + j * .12 + r.uniform(-.05, .05)))
    return im
def cesped():
    im, dr = nueva()
    for k in range(950): x = r.uniform(-10, S + 10); hoja(dr, x, S, np.pi / 2 + r.normal(0, .28), r.uniform(190, 560), r.uniform(5, 9), r.uniform(-.7, .7), tono((98, 126, 54) if r.random() < .9 else (150, 148, 84), .5 + .6 * k / 950)[:3] + (255,))
    return im
def espirales():
    im, dr = nueva(); c = (255, 255, 255, 255)
    for y in (40, S - 70): dr.rectangle([0, y, S, y + 24], fill=c)
    def esp(x, y, R, v, s, t0): dr.line([(x + s * np.cos(t0 + t * v) * R * (1 - t * .86), y + np.sin(t0 + t * v) * R * (1 - t * .86)) for t in np.linspace(0, 1, 70)], fill=c, width=17, joint='curve')
    for k in range(4):
        x = k * 256 + 128; dr.rectangle([x - 137, 40, x - 119, S - 46], fill=c)
        for s in (-1, 1): esp(x + s * 50, 196, 58, 10.5, s, np.pi / 2); esp(x + s * 50, S - 220, 58, 10.5, s, -np.pi / 2); dr.line([(x + s * (50 - 46 * np.sin(t * np.pi)), 254 + (S - 220 - 58 - 254) * t) for t in np.linspace(0, 1, 30)], fill=c, width=17)
        dr.ellipse([x - 24, S / 2 - 30, x + 24, S / 2 + 18], outline=c, width=14)
    dr.rectangle([S - 9, 40, S, S - 46], fill=c); return im
def colgante(c1, n, L, w, curva):
    im, dr = nueva()
    for k in range(7): rama(dr, S / 2, 90, r.uniform(-.6, 3.74), r.uniform(150, 420), 8)
    for k in range(n):
        t = k / n; x, y = r.uniform(70, S - 70), r.uniform(20, S * .74); b = .55 + .6 * t + r.uniform(-.1, .1); a = -np.pi / 2 + r.uniform(-curva, curva); elip(dr, x, y, a, r.uniform(.7, 1.2) * L, w * r.uniform(.8, 1.2), tono(c1, b))
    return im
def agujas(c1):
    im, dr = nueva()
    for k in range(75):
        t = k / 75; a = r.uniform(0, 6.283); q = np.sqrt(r.random()) * 330; x, y = S / 2 + np.cos(a) * q, S / 2 + np.sin(a) * q; b = .5 + .6 * t; d0 = a + r.uniform(-.7, .7); rama(dr, x, y, d0 + 3.14, 60, 5)
        for j in range(34): an = d0 + r.normal(0, .62); l = r.uniform(80, 165); c = tono(c1, b * r.uniform(.85, 1.15)); dr.line([x, y, x + np.cos(an) * l, y - np.sin(an) * l + l * .12], fill=c, width=4)
    return im
def sauce():
    im, dr = nueva()
    for k in range(64):
        x = r.uniform(60, S - 60); y = r.uniform(0, 220); b = .55 + .6 * k / 64; x0 = x; L = r.uniform(560, 800); f = r.uniform(0, 6)
        for j in range(44):
            t = j / 44; px = x0 + 26 * np.sin(t * 3 + f); py = y + L * t; dr.line([px, py, px, py + L / 44 + 2], fill=(118, 116, 62, 255), width=3)
            for s in (-1, 1): elip(dr, px, py, -np.pi / 2 + s * r.uniform(.3, .8), r.uniform(36, 60), 6, tono((118, 146, 62), b * r.uniform(.85, 1.15)), False)
    return im
def maiz():
    im, dr = nueva(); al = 860
    dr.polygon([(S / 2 - 15, S), (S / 2 + 15, S), (S / 2 + 8, S - al), (S / 2 - 6, S - al)], fill=(120, 134, 62, 255))
    for cap in range(2):
        for j in range(13): h = (.07 + .86 * j / 13) * al; s = 1 if (j + cap) % 2 else -1; b = (.68, 1.05)[cap] * r.uniform(.86, 1.14); hoja(dr, S / 2, S - h, np.pi / 2 - s * r.uniform(.42, .8), r.uniform(330, 520) * (1 - .25 * j / 13), 26, -s * r.uniform(1.1, 2.2), tono((88, 124, 48), b)[:3] + (255,))
    for s, h in ((1, .46), (-1, .52)): elip(dr, S / 2 + s * 10, S - h * al, np.pi / 2 - s * .35, 150, 24, (142, 158, 78, 255)); dr.line([S / 2 + s * 62, S - h * al - 138, S / 2 + s * 84, S - h * al - 190], fill=(150, 96, 52, 255), width=14)
    for j in range(13): a = np.pi / 2 + r.uniform(-.65, .65); l = r.uniform(90, 160); dr.line([S / 2, S - al + 12, S / 2 + np.cos(a) * l, S - al - np.sin(a) * l], fill=(198, 172, 104, 255), width=8)
    return im
def palma():
    im, dr = nueva(); dr.line([S / 2, S, S / 2, 60], fill=(150, 140, 78, 255), width=15)
    for k in range(70):
        t = k / 70; y = S - 30 - (S - 110) * t; l = 420 * np.sin(np.pi * (.12 + .86 * t)) ** .7 * (1 - .35 * t)
        for s in (-1, 1): a = np.pi / 2 - s * (1.15 - .7 * t) ; elip(dr, S / 2, y, a, l * r.uniform(.9, 1.08), 9, tono((86, 116, 54), r.uniform(.75, 1.2)), False)
    return im
def zacate():
    im, dr = nueva()
    for k in range(260): x = S / 2 + r.normal(0, 190); a = np.pi / 2 + (S / 2 - x) * -.0012 + r.normal(0, .22); hoja(dr, x, S, a, r.uniform(260, 760), r.uniform(5, 10), r.uniform(-.8, .8), tono((112, 136, 58) if r.random() < .8 else (172, 158, 92), .55 + .6 * k / 260)[:3] + (255,))
    return im
def flores():
    im, dr = nueva()
    for k in range(170): a = r.uniform(.3, 2.84); elip(dr, S / 2 + r.normal(0, 210), S - r.uniform(0, 420), a, r.uniform(90, 170), 24, tono((84, 122, 52), .5 + .6 * k / 170))
    for k in range(85):
        x, y = S / 2 + r.normal(0, 220), S - r.uniform(240, 720); c = [(244, 150, 26), (250, 190, 40), (216, 48, 60), (244, 236, 226)][r.integers(0, 4)]; rama(dr, x, y, -np.pi / 2, 160, 5, (92, 122, 56))
        for j in range(11): elip(dr, x, y, j * .571, 40, 13, tono(c, r.uniform(.8, 1.15)), False)
        dr.ellipse([x - 12, y - 12, x + 12, y + 12], fill=(170, 110, 30, 255))
    return im
def picado():
    im = Image.new('RGBA', (S, S), (255, 255, 255, 255)); dr = ImageDraw.Draw(im); o = (0, 0, 0, 0)
    dr.rectangle([0, 0, S, 18], fill=(225, 225, 225, 255))
    for k in range(8): x = k * 128; dr.polygon([(x, S), (x + 64, S - 108), (x + 128, S)], fill=o) if k % 1 == 0 else None
    for k in range(8):
        for y in (70, S - 190): x = k * 128 + 64; dr.ellipse([x - 30, y - 30, x + 30, y + 30], fill=o)
    c = S / 2
    for k in range(8): a = k * np.pi / 4; x, y = c + np.cos(a) * 150, c - 30 + np.sin(a) * 150; dr.ellipse([x - 52, y - 52, x + 52, y + 52], fill=o)
    dr.ellipse([c - 62, c - 92, c + 62, c + 32], fill=o)
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = c + sx * 350, c - 30 + sy * 215
            for k in range(6): a = k * np.pi / 3; dr.ellipse([x + np.cos(a) * 66 - 29, y + np.sin(a) * 66 - 29, x + np.cos(a) * 66 + 29, y + np.sin(a) * 66 + 29], fill=o)
    for y in range(190, 820, 90):
        for sx in (70, S - 70): dr.polygon([(sx, y - 34), (sx + 26, y), (sx, y + 34), (sx - 26, y)], fill=o)
    return im
def herreria():
    im, dr = nueva(); c = (255, 255, 255, 255)
    for y in (26, S - 60, 250): dr.rectangle([0, y, S, y + 20], fill=c)
    for k in range(8): x = k * 128 + 64; dr.rectangle([x - 8, 26, x + 8, S - 40], fill=c)
    for k in range(4):
        x = k * 256 + 128
        for s in (-1, 1):
            p = [(x + s * (14 + 100 * np.sin(t * np.pi) * (1 - .25 * t)) , 290 + 400 * t) for t in np.linspace(0, 1, 30)]; dr.line(p, fill=c, width=15)
            q = [(x + s * (62 - (46 * (1 - t)) * np.cos(t * 9)), 760 + 46 * (1 - t) * np.sin(t * 9) + 50 * t) for t in np.linspace(0, 1, 44)]; dr.line(q, fill=c, width=13)
        dr.ellipse([x - 42, 96, x + 42, 180], outline=c, width=14)
    return im

celdas = [ancha((96, 128, 56)), cedro(), colgante((110, 136, 92), 620, 150, 13, .55), agujas((92, 110, 62)), sauce(), maiz(), palma(), ancha((88, 120, 50), (206, 34, 118)), zacate(), flores(), picado(), herreria(), cedro_cuelga(), rosal(), cesped(), espirales()]
A = Image.new('RGBA', (2048, 2048))
for k, im in enumerate(celdas):
    a = np.asarray(im.resize((512, 512), Image.LANCZOS)).astype(np.float32); al = a[..., 3:] / 255; c = a[..., :3].copy()
    idx = ni.distance_transform_edt(al[..., 0] < .6, return_distances=False, return_indices=True); c = c[idx[0], idx[1]]                                  # color hasta la orilla, sin halo
    if k not in (10, 11, 15): al = np.clip((al - .2) * 1.5, 0, 1)
    A.paste(Image.fromarray(np.concatenate([c, al * 255], -1).round().clip(0, 255).astype(np.uint8)), (k % 4 * 512, k // 4 * 512))
A.save(f'{JUEGO}/img/hojas.webp', quality=82, alpha_quality=80, method=5, exact=True); print('hojas', os.path.getsize(f'{JUEGO}/img/hojas.webp') // 1000, 'kB')
B = Image.new('RGB', A.size, (150, 180, 210)); B.paste(A, (0, 0), A); B.resize((1024, 1024)).save(os.environ.get('OTZO_TMP', '.') + '/hojas.png')
