// Relieve, calles, banquetas, alrededores y sierra.
import * as THREE from '../lib/three.module.js';
import { Malla, CAPA, METROS, MEDIA, hex } from './malla.js';
import { UNI, MUNDO, materialMate } from './materiales.js';

let R;                                        // relieve: {x0,y0,paso,nx,ny,z}
export function ponRelieve(r) { R = r; R.h = Float32Array.from(r.z, v => v / r.k); }
// altura exacta del suelo natural; x = este, n = norte
export function suelo(x, n) {
  const u = Math.min(R.nx - 1.0001, Math.max(0, (x - R.x0) / R.paso)), v = Math.min(R.ny - 1.0001, Math.max(0, (n - R.y0) / R.paso)), i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * R.nx + i, h = R.h, a = h[k], b = h[k + 1], c = h[k + R.nx], e = h[k + R.nx + 1];
  return f >= g ? a + (b - a) * f + (e - b) * g : a + (e - c) * f + (c - a) * g;
}

export function mallasTerreno(mat) {
  const gr = new THREE.Group(), B = 10, nx = R.nx - 1, ny = R.ny - 1;
  for (let bi = 0; bi < nx; bi += B) for (let bj = 0; bj < ny; bj += B) {
    const w = Math.min(B, nx - bi), h = Math.min(B, ny - bj), pos = new Float32Array((w + 1) * (h + 1) * 3), nor = new Float32Array(pos.length), idx = []; let p = 0;
    for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) {
      const gi = bi + i, gj = bj + j, x = R.x0 + gi * R.paso, n = R.y0 + gj * R.paso, H = (a, b) => R.h[Math.min(ny, Math.max(0, b)) * R.nx + Math.min(nx, Math.max(0, a))];
      pos[p] = x; pos[p + 1] = H(gi, gj); pos[p + 2] = -n; const dx = (H(gi + 1, gj) - H(gi - 1, gj)) / (2 * R.paso), dn = (H(gi, gj + 1) - H(gi, gj - 1)) / (2 * R.paso), l = Math.hypot(dx, 1, dn); nor[p] = -dx / l; nor[p + 1] = 1 / l; nor[p + 2] = dn / l; p += 3;
    }
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = j * (w + 1) + i, b = a + 1, c = a + w + 1, e = c + 1; idx.push(a, b, e, a, e, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(idx); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.matrixAutoUpdate = false; gr.add(m);
  }
  return gr;
}

// calles y banquetas: los polígonos ya vienen cortados con la malla del relieve
const ALTO = { asfalto: .035, concreto: .04, estampado: .04, tierra: .02, andador: .05, banqueta: .16 };
const TONO = { asfalto: [96, 97, 99], concreto: [176, 173, 165], estampado: [150, 141, 128], tierra: [150, 124, 92], andador: [184, 168, 142], banqueta: [186, 180, 168] };
const TEX = { asfalto: 'asfalto', concreto: 'losa', estampado: 'abanico', tierra: 'tierra', andador: 'adoquin', banqueta: 'banqueta' };
export function mallasPisos(filas, mat, guarn) {
  const gr = new THREE.Group(), por = new Map(), S = 350;
  const de = (i, j) => { const k = i * 100 + j; if (!por.has(k)) por.set(k, new Malla(6000)); return por.get(k); };
  for (const [nom, si, sj, pts, idx] of filas) {
    const m = de(si, sj), x0 = R.x0 + si * S, n0 = R.y0 + sj * S, b = m.n; m.marco(0, 0, 0, 1, 0).pinta(TEX[nom], TONO[nom]); const e = nom === 'concreto' ? .55 : 1;
    for (let i = 0; i < pts.length; i += 2) { const x = x0 + pts[i] / 50, n = n0 + pts[i + 1] / 50; m.vert(x, suelo(x, n) + ALTO[nom], -n, 0, 1, 0, x * m.mu * e, n * m.mv * e); }
    for (let i = 0; i < idx.length; i += 3) m.tri(b + idx[i], b + idx[i + 1], b + idx[i + 2]);
  }
  for (const g of guarn) {                     // canto de la guarnición, pintado de amarillo por tramos
    const am = ((g[0] * 7 + g[1] * 13) % 100 + 100) % 100;
    for (let i = 0; i + 3 < g.length; i += 2) {
      const x0 = g[i] / 10, n0 = g[i + 1] / 10, x1 = g[i + 2] / 10, n1 = g[i + 3] / 10, L = Math.hypot(x1 - x0, n1 - n0); if (L < .05) continue; const c = Math.max(1, Math.ceil(L / 9));
      for (let k = 0; k < c; k++) {
        const ax = x0 + (x1 - x0) * k / c, an = n0 + (n1 - n0) * k / c, bx = x0 + (x1 - x0) * (k + 1) / c, bn = n0 + (n1 - n0) * (k + 1) / c, m = de(Math.min(8, Math.max(0, Math.floor((ax - R.x0) / S))), Math.min(11, Math.max(0, Math.floor((an - R.y0) / S))));
        const pint = am < 62; m.pinta('losa', pint ? [226, 176, 40] : [168, 164, 154]); const ya = suelo(ax, an), yb = suelo(bx, bn), nx = (bn - an), nz = (bx - ax), l = Math.hypot(nx, nz), i0 = m.n, A = nx / l, B = nz / l, t = L / c, w = .17;
        m.vert(ax, ya, -an, A, 0, B, 0, 0, .7); m.vert(bx, yb, -bn, A, 0, B, t / 4, 0, .7); m.vert(bx, yb + .165, -bn, A, 0, B, t / 4, .04); m.vert(ax, ya + .165, -an, A, 0, B, 0, .04); m.tri(i0, i0 + 1, i0 + 2); m.tri(i0, i0 + 2, i0 + 3);
        const j = m.n; m.vert(ax, ya + .165, -an, 0, 1, 0, 0, 0); m.vert(bx, yb + .165, -bn, 0, 1, 0, t / 4, 0); m.vert(bx - A * w, yb + .168, -(bn) - B * w, 0, 1, 0, t / 4, .05); m.vert(ax - A * w, ya + .168, -(an) - B * w, 0, 1, 0, 0, .05); m.tri(j, j + 1, j + 2); m.tri(j, j + 2, j + 3);
      }
    }
  }
  for (const m of por.values()) { const g = m.geometria(); if (!g) continue; const me = new THREE.Mesh(g, mat); me.receiveShadow = true; me.matrixAutoUpdate = false; gr.add(me); }
  return gr;
}

// ---- lo que se ve más allá del mundo ----
export function mallasLejos(marco, sierra, texLejos, imgSierra, fuera) {
  const gr = new THREE.Group(), n = marco.n, F = marco.f, bx = [], bn = [], ix = R.nx - 1, iy = R.ny - 1;
  for (let i = 0; i < ix; i++) { bx.push(R.x0 + i * R.paso); bn.push(R.y0); } for (let j = 0; j < iy; j++) { bx.push(R.x0 + ix * R.paso); bn.push(R.y0 + j * R.paso); } for (let i = ix; i > 0; i--) { bx.push(R.x0 + i * R.paso); bn.push(R.y0 + iy * R.paso); } for (let j = iy; j > 0; j--) { bx.push(R.x0); bn.push(R.y0 + j * R.paso); }
  const pos = new Float32Array(n * F.length * 3), uv = new Float32Array(n * F.length * 2), idx = [];
  F.forEach((f, k) => { for (let i = 0; i < n; i++) { const q = k * n + i, x = marco.cx + (bx[i] - marco.cx) * f, no = marco.cy + (bn[i] - marco.cy) * f; pos[q * 3] = x; pos[q * 3 + 1] = marco.z[q] / 10; pos[q * 3 + 2] = -no; uv[q * 2] = (x + 7600) / 15200; uv[q * 2 + 1] = (no + 7600) / 15200; if (k) { const a = (k - 1) * n + i, b = (k - 1) * n + (i + 1) % n, c = k * n + i, d = k * n + (i + 1) % n; idx.push(a, c, b, b, c, d); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const mm = materialMate({ map: texLejos }), a = new THREE.Mesh(g, mm); a.matrixAutoUpdate = false; gr.add(a);
  // sierra
  const na = sierra.na, rr = sierra.r, cv = document.createElement('canvas'); cv.width = imgSierra.image.width; cv.height = imgSierra.image.height; const cx = cv.getContext('2d'); cx.drawImage(imgSierra.image, 0, 0); const d = cx.getImageData(0, 0, cv.width, cv.height).data, P = new Float32Array(na * rr.length * 3), Co = new Float32Array(P.length), I = [];
  const li = v => Math.pow(v / 255, 2.2);
  rr.forEach((r, k) => { for (let i = 0; i < na; i++) { const q = k * na + i, t = i / na * Math.PI * 2; P[q * 3] = Math.sin(t) * r; P[q * 3 + 1] = sierra.z[q] - (k ? 0 : 60); P[q * 3 + 2] = -Math.cos(t) * r; Co[q * 3] = li(d[q * 4]); Co[q * 3 + 1] = li(d[q * 4 + 1]); Co[q * 3 + 2] = li(d[q * 4 + 2]); if (k) { const A = (k - 1) * na + i, B = (k - 1) * na + (i + 1) % na, C = k * na + i, D = k * na + (i + 1) % na; I.push(A, B, C, B, D, C); } } });
  const gs = new THREE.BufferGeometry(); gs.setAttribute('position', new THREE.BufferAttribute(P, 3)); gs.setAttribute('color', new THREE.BufferAttribute(Co, 3)); gs.setIndex(I); gs.computeVertexNormals();
  const ms = materialMate({ vertexColors: true }), b = new THREE.Mesh(gs, ms); b.matrixAutoUpdate = false; b.frustumCulled = false; gr.add(b);
  // casas de fuera del mundo: bloques sencillos sobre el terreno del marco
  if (fuera && fuera.length) {
    const ray = (x, no) => {                   // altura sobre el marco: se busca el anillo por factor
      const fx = Math.max(Math.abs((x - marco.cx) / (MUNDO.ancho / 2)), Math.abs((no - marco.cy) / (MUNDO.fondo / 2))); let k = 1; while (k < F.length - 1 && F[k] < fx) k++; const px = marco.cx + (x - marco.cx) / fx, pn = marco.cy + (no - marco.cy) / fx; let i;
      const ex = Math.round((px - R.x0) / R.paso), ey = Math.round((pn - R.y0) / R.paso); if (Math.abs(pn - R.y0) < 1) i = ex; else if (Math.abs(px - (R.x0 + ix * R.paso)) < 1) i = ix + ey; else if (Math.abs(pn - (R.y0 + iy * R.paso)) < 1) i = ix + iy + (ix - ex); else i = 2 * ix + iy + (iy - ey); i = ((i % n) + n) % n; const t = (fx - F[k - 1]) / (F[k] - F[k - 1]); return (marco.z[(k - 1) * n + i] * (1 - t) + marco.z[k * n + i] * t) / 10; };
    const N = fuera.length / 3, ge = new THREE.BoxGeometry(1, 1, 1); ge.translate(0, .5, 0); const im = new THREE.InstancedMesh(ge, materialMate({}), N), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
    const pal = ['#b8b2a6', '#9d9a94', '#c9b9a0', '#a9745a', '#d5cfc2', '#b56a50', '#cdbb8f', '#a7b3b0'];
    for (let i = 0; i < N; i++) { const x = fuera[i * 3], no = fuera[i * 3 + 1], l = fuera[i * 3 + 2], h = (i * 7919 % 10) < 6 ? 3.2 : 5.9; Q.setFromAxisAngle(Y, .14); M.compose(new THREE.Vector3(x, ray(x, no) - .4, -no), Q, new THREE.Vector3(l, h, l * (.7 + (i % 5) * .12))); im.setMatrixAt(i, M); im.setColorAt(i, c.set(pal[i * 31 % pal.length])); }
    im.frustumCulled = false; gr.add(im);
  }
  return gr;
}

// mapa de luz de los faroles (R = luz, G = altura del suelo)
export function mapaFaroles(luces) {
  const w = 788, h = 998, d = new Float32Array(w * h * 2), sx = MUNDO.ancho / w, sz = MUNDO.fondo / h;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) d[(j * w + i) * 2 + 1] = suelo(MUNDO.x0 + (i + .5) * sx, -(MUNDO.z0 + (j + .5) * sz));
  for (const [x, n, f] of luces) { const R0 = 19, ci = (x - MUNDO.x0) / sx, cj = (-n - MUNDO.z0) / sz; for (let j = Math.max(0, cj - R0 / sz | 0); j < Math.min(h, cj + R0 / sz); j++) for (let i = Math.max(0, ci - R0 / sx | 0); i < Math.min(w, ci + R0 / sx); i++) { const r2 = ((i + .5 - ci) * sx) ** 2 + ((j + .5 - cj) * sz) ** 2; if (r2 < R0 * R0) { const k = 1 - r2 / (R0 * R0); d[(j * w + i) * 2] = Math.min(2.2, d[(j * w + i) * 2] + (f || 1) * 1.5 * k * k / (1 + r2 / 26)); } } }
  const hf = new Uint16Array(d.length); for (let i = 0; i < d.length; i++) hf[i] = THREE.DataUtils.toHalfFloat(d[i]); const t = new THREE.DataTexture(hf, w, h, THREE.RGFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; UNI.uFarol.value = t;
}
