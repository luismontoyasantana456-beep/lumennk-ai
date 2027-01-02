"""Ruido para las nubes (canales: cúmulo, detalle, cirro) y juego/img/nubes.webp."""
import os, numpy as np
from PIL import Image
from texturas import fbm, JUEGO, N
from scipy import ndimage as ni
def n01(a): lo, hi = np.percentile(a, [.5, 99.5]); return np.clip((a - lo) / (hi - lo), 0, 1)
a = fbm(300, 2, 300, 1.75); b = np.abs(fbm(301, 8, 400, 1.3)); c = fbm(302, 3, 300, 1.35, .35); cum = n01(a + .55 * (1 - b) + .12 * fbm(303, 30, 400, .9))
im = np.stack([cum, n01(1 - b + .4 * fbm(304, 20, 500, .9)), n01(c)], -1)
Image.fromarray((im * 255).astype(np.uint8)).save(f'{JUEGO}/img/nubes.webp', quality=82, method=5); print(os.path.getsize(f'{JUEGO}/img/nubes.webp') // 1000, 'kB')
