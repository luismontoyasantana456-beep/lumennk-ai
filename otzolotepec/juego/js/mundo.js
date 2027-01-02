// El mundo por cuadrantes: lejos, bloques sencillos; cerca, cada casa completa. También guarda los choques.
import * as THREE from '../lib/three.module.js';
import { Malla, MallaHojas, azar } from './malla.js';
import { UNI, MUNDO } from './materiales.js';
import { suelo } from './terreno.js';
import { hierba } from './pavimento.js';
import { prepara, estilo, casaLejos, casaCerca, barda, poste, ALTO_POSTE, PISO } from './casas.js';

export const L = 70, NX = 45, NN = 57, SB = 350;
const ci = x => Math.min(NX - 1, Math.max(0, Math.floor((x - MUNDO.x0) / L))), cj = n => Math.min(NN - 1, Math.max(0, Math.floor((n + 1995) / L)));

export class Mundo {
  constructor(esc, mats, D, op) {
    this.esc = esc; this.mats = mats; this.op = op; this.C = new Array(NX * NN); this.extras = []; this.porExtra = new Map();
    for (let i = 0; i < this.C.length; i++) this.C[i] = { i: i % NX, j: Math.floor(i / NX), casas: [], bardas: [], postes: [], estado: 0, ch: false };
    this.casas = D.casas.map(prepara); for (const c of this.casas) this.C[cj(c.cn) * NX + ci(c.cx)].casas.push(c); for (const b of D.bardas) this.C[cj((b[1] + b[3]) / 20) * NX + ci((b[0] + b[2]) / 20)].bardas.push(b); this.P = D.postes.postes; this.P.forEach((p, i) => this.C[cj(p[1] / 10) * NX + ci(p[0] / 10)].postes.push(i)); this.cab = D.postes.cables;
    this.act = new Uint8Array(NX * NN); const t = new THREE.DataTexture(this.act, NX, NN, THREE.RedFormat, THREE.UnsignedByteType); t.unpackAlignment = 1; t.needsUpdate = true; UNI.uActivo.value = t; this.tAct = t; this.cola = []; this.obra = null; this.seg = new Map(); this.cir = new Map(); this.pla = new Map();
  }
  // ---- lectura lejana, por bloques de 350 m ----
  *lejania() {
    const nb = Math.ceil(NX * L / SB), nn = Math.ceil(NN * L / SB), k = SB / L;
    for (let bi = 0; bi < nb; bi++) for (let bj = 0; bj < nn; bj++) {
      const m = new Malla(12000), tr = []; for (let i = bi * k; i < Math.min(NX, (bi + 1) * k); i++) for (let j = bj * k; j < Math.min(NN, (bj + 1) * k); j++) { const c = this.C[j * NX + i], a = m.n; for (const h of c.casas) casaLejos(m, h); for (const b of c.bardas) bardaLejos(m, b); for (const q of c.postes) posteLejos(m, this.P[q]); if (m.n > a) tr.push([a, m.n, i, j]); }
      const g = m.geometria(); if (g) { const ce = new Uint8Array(m.n * 4); for (const [a, b, i, j] of tr) for (let v = a; v < b; v++) { ce[v * 4] = i; ce[v * 4 + 1] = j; } g.setAttribute('celda', new THREE.BufferAttribute(ce, 4)); const me = new THREE.Mesh(g, this.mats.lejos); me.matrixAutoUpdate = false; me.receiveShadow = true; this.esc.add(me); }
      const ca = []; for (const [a, b] of this.cab) { const A = this.P[a]; if (Math.floor((A[0] / 10 - MUNDO.x0) / SB) === bi && Math.floor((A[1] / 10 + 1995) / SB) === bj) this.cable(ca, a, b); } if (ca.length) { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ca), 3)); const l = new THREE.LineSegments(q, this.mats.cable); l.matrixAutoUpdate = false; this.esc.add(l); }
      yield (bi * nn + bj + 1) / (nb * nn);
    }
  }
  punta(i, c, h) { const p = this.P[i], a = p[4] * Math.PI / 180, x = p[0] / 10, n = p[1] / 10; return [x + c * Math.sin(a), suelo(x, n) + h, -n + c * Math.cos(a)]; }
  cable(out, a, b) {
    const A = this.P[a], B = this.P[b], s = Math.cos((A[4] - B[4]) * Math.PI / 180) < 0 ? -1 : 1, ha = ALTO_POSTE[A[2]] - .26, hb = ALTO_POSTE[B[2]] - .26;
    for (const [c, da, db, f] of [[-.85, ha, hb, .012], [.3, ha, hb, .013], [.85, ha, hb, .012], [.13, 7.25, 7.25, .016], [.13, 6.9, 6.9, .018], [.13, 6.45, 6.45, .02], [-.12, 5.95, 5.9, .024], [-.12, 5.7, 5.8, .03]]) catenaria(out, this.punta(a, c, da), this.punta(b, c * s, db), f, 7);
  }
  // ---- detalle cercano ----
  celdaDe(x, n) { return cj(n) * NX + ci(x); }
  agregaExtra(x, n, fn) { const k = cj(n) * NX + ci(x); if (!this.porExtra.has(k)) this.porExtra.set(k, []); this.porExtra.get(k).push(fn); }
  *construye(c) {
    const m = new Malla(24000), h = new MallaHojas(3000), l = new Malla(3000), li = []; let k = 0; for (const q of c.casas) { casaCerca(m, h, q); if (++k % 2 === 0) yield; } for (const b of c.bardas) { barda(m, h, b); if (b[5] !== 9 && b[6] % 3) hierba(h, b[0] / 10, b[1] / 10, b[2] / 10, b[3] / 10, azar(b[6] + b[0]), b[6] % 3 === 1 ? .5 : .9); if (++k % 12 === 0) yield; }
    for (const i of c.postes) { poste(m, this.P[i], i); this.acometidas(li, i, c); } yield; for (const f of this.porExtra.get(c.j * NX + c.i) || []) { f(m, h, l); yield; }
    for (const [a, b] of this.cab) if (c.postes.includes(a)) this.mazos(m, a, b); const g = m.geometria(), gh = h.geometria(), gl = l.geometria(); c.ms = []; if (gl) { const me = new THREE.Mesh(gl, this.mats.losa); me.receiveShadow = true; me.matrixAutoUpdate = false; c.ms.push(me); } if (g) { const me = new THREE.Mesh(g, this.mats.pueblo); me.castShadow = me.receiveShadow = true; me.matrixAutoUpdate = false; c.ms.push(me); } if (gh) { const me = new THREE.Mesh(gh, this.mats.hojas); me.castShadow = me.receiveShadow = true; me.matrixAutoUpdate = false; c.ms.push(me); } if (li.length) { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array(li), 3)); const l = new THREE.LineSegments(q, this.mats.cable); l.matrixAutoUpdate = false; c.ms.push(l); } c.nv = m.n + h.n;
  }
  mazos(m, a, b) { m.marco(0, 0, 0, 1, 0).pinta('liso', [34, 33, 36], { pintado: 1 }); const A = this.P[a], B = this.P[b], s = Math.cos((A[4] - B[4]) * Math.PI / 180) < 0 ? -1 : 1, r = azar(a * 7 + b); for (let i = 0; i < 3; i++) { const o = [], h = 5.35 + i * .22 + r() * .1, c = i % 2 ? .16 : -.15; catenaria(o, this.punta(a, c, h), this.punta(b, c * s, h + (r() - .5) * .2), .022 + r() * .016, 8); for (let k = 0; k < o.length; k += 6) m.barra([o[k], o[k + 1], o[k + 2]], [o[k + 3], o[k + 4], o[k + 5]], .012 + r() * .011, 3); } }
  acometidas(out, i, c) {
    const p = this.P[i], x = p[0] / 10, n = p[1] / 10, l = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const q = this.C[(c.j + b) * NX + c.i + a]; if (!q || c.i + a < 0 || c.i + a >= NX) continue; for (const h of q.casas) { if (!h.fr.includes('1') && !h.fr.includes('2')) continue; const d = Math.hypot(h.cx - x, h.cn - n); if (d < 30) l.push([d, h]); } } l.sort((a, b) => a[0] - b[0]);
    for (const [, h] of l.slice(0, 5)) { const E = estilo(h); let m = null, mj = 1e9; for (const q of h.P) { const d = Math.hypot(q[0] - x, q[1] - n); if (d < mj) { mj = d; m = q; } } catenaria(out, this.punta(i, 0, 6.3 - (h.s % 5) * .12), [m[0], h.y + Math.min(E.H, E.n * PISO) - .15, -m[1]], .035, 5); }
  }
  quita(c) { for (const m of c.ms || []) { this.esc.remove(m); m.geometry.dispose(); } c.ms = null; c.estado = 0; this.act[c.j * NX + c.i] = 0; this.tAct.needsUpdate = true; }
  planea(p) {
    const x = p.x, n = -p.z, R = this.op.detalle; if (this.pp && Math.hypot(x - this.pp[0], n - this.pp[1]) < 12) return; this.pp = [x, n]; const d = c => { const a = Math.max(0, Math.abs(MUNDO.x0 + (c.i + .5) * L - x) - L / 2), b = Math.max(0, Math.abs(-1995 + (c.j + .5) * L - n) - L / 2); return Math.hypot(a, b); };
    this.cola = []; for (const c of this.C) { const q = d(c); if (c.estado === 2 && q > R + 45) this.quita(c); else if (c.estado === 0 && q < R) { c.d = q; this.cola.push(c); } } this.cola.sort((a, b) => a.d - b.d);
    if (this.obra && d(this.obra.c) > R + 45) { this.obra.c.estado = 0; this.obra = null; }
  }
  // trabaja unos milisegundos por cuadro
  trabaja(ms) {
    const t = performance.now(); let hizo = false; while (performance.now() - t < ms) { if (!this.obra) { const c = this.cola.shift(); if (!c) break; if (c.estado) continue; c.estado = 1; this.obra = { c, g: this.construye(c) }; } if (this.obra.g.next().done) { const c = this.obra.c; for (const m of c.ms) this.esc.add(m); c.estado = 2; this.act[c.j * NX + c.i] = 255; this.tAct.needsUpdate = true; this.obra = null; hizo = true; } } return hizo;
  }
  faltan(r) { return !!((this.obra && this.obra.c.d < r) || (this.cola[0] && this.cola[0].d < r)); }
  get pendiente() { return this.cola.length + (this.obra ? 1 : 0); }
  // ---- choques: segmentos y círculos en cuadrícula de 8 m ----
  choque(x0, n0, x1, n1, y0, y1) { const s = [x0, n0, x1, n1, y0, y1], e = .8, k = 8; for (let a = Math.floor((Math.min(x0, x1) - e) / k); a <= Math.floor((Math.max(x0, x1) + e) / k); a++) for (let b = Math.floor((Math.min(n0, n1) - e) / k); b <= Math.floor((Math.max(n0, n1) + e) / k); b++) { const q = a * 4000 + b; let l = this.seg.get(q); if (!l) this.seg.set(q, l = []); l.push(s); } return s; }
  redondo(x, n, r, y0, y1) { const k = 8, s = [x, n, r, y0, y1]; for (let a = Math.floor((x - r - .8) / k); a <= Math.floor((x + r + .8) / k); a++) for (let b = Math.floor((n - r - .8) / k); b <= Math.floor((n + r + .8) / k); b++) { const q = a * 4000 + b; let l = this.cir.get(q); if (!l) this.cir.set(q, l = []); l.push(s); } }
  // pisos elevados por donde se camina: pts = [[x,n],...]; y = altura fija o función (x,n)
  plataforma(pts, y, tipo = 'piso') { let x0 = 1e9, x1 = -1e9, n0 = 1e9, n1 = -1e9; for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); n0 = Math.min(n0, p[1]); n1 = Math.max(n1, p[1]); } const s = { pts, y, tipo, x0, x1, n0, n1 }, k = 8; for (let a = Math.floor(x0 / k); a <= Math.floor(x1 / k); a++) for (let b = Math.floor(n0 / k); b <= Math.floor(n1 / k); b++) { const q = a * 4000 + b; let l = this.pla.get(q); if (!l) this.pla.set(q, l = []); l.push(s); } return s; }
  plataformas(x, n) { return this.pla.get(Math.floor(x / 8) * 4000 + Math.floor(n / 8)) || []; }
  asegura(x, n) { const a = ci(x), b = cj(n); for (let i = Math.max(0, a - 1); i <= Math.min(NX - 1, a + 1); i++) for (let j = Math.max(0, b - 1); j <= Math.min(NN - 1, b + 1); j++) { const c = this.C[j * NX + i]; if (c.ch) continue; c.ch = true; for (const h of c.casas) { const E = estilo(h), k = h.P.length; for (let q = 0; q < k; q++) { const A = h.P[q], B = h.P[(q + 1) % k]; this.choque(A[0], A[1], B[0], B[1], h.y - 2, h.y + E.H); } } for (const w of c.bardas) this.choque(w[0] / 10, w[1] / 10, w[2] / 10, w[3] / 10, suelo(w[0] / 10, w[1] / 10) - 2, suelo(w[0] / 10, w[1] / 10) + w[4] / 10); for (const q of c.postes) { const p = this.P[q], x = p[0] / 10, n = p[1] / 10; this.redondo(x, n, .15, suelo(x, n) - 1, suelo(x, n) + 9); } } }
  segmentos(x, n) { return this.seg.get(Math.floor(x / 8) * 4000 + Math.floor(n / 8)) || []; }
  circulos(x, n) { return this.cir.get(Math.floor(x / 8) * 4000 + Math.floor(n / 8)) || []; }
}
function catenaria(out, a, b, f, k) { const Lg = Math.hypot(b[0] - a[0], b[2] - a[2]), s = Lg * f; let p = a; for (let i = 1; i <= k; i++) { const t = i / k, q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 4 * s * t * (1 - t), a[2] + (b[2] - a[2]) * t]; out.push(...p, ...q); p = q; } }
const CB = [[156, 155, 150], [224, 204, 170], [164, 92, 66], [146, 134, 118], [190, 180, 160], [168, 205, 228], [156, 155, 150]];
function bardaLejos(m, b) { const mat = b[5], h = mat === 6 ? .9 : b[4] / 10; if (mat === 9) return; const x0 = b[0] / 10, n0 = b[1] / 10, dx = b[2] / 10 - x0, dn = b[3] / 10 - n0, l = Math.hypot(dx, dn); if (l < 2) return; const y = (suelo(x0, n0) + suelo(x0 + dx, n0 + dn)) / 2; m.marco(x0, y, -n0, dx / l, -dn / l).pinta(['block', 'liso', 'tabique', 'mamposteria', 'block', 'block', 'block'][mat], CB[mat]); m.panel(0, -.4, l, h, .05, [.7, .7, 1, 1]); m.cuad([l, -.4, -.05], [0, -.4, -.05], [0, h, -.05], [l, h, -.05], [.7, .7, 1, 1]); }
function posteLejos(m, p) { const x = p[0] / 10, n = p[1] / 10, a = p[4] * Math.PI / 180, h = ALTO_POSTE[p[2]]; m.marco(x, suelo(x, n), -n, Math.cos(a), -Math.sin(a)).pinta(p[2] ? 'corteza' : 'losa', p[2] ? [138, 112, 86] : [184, 181, 174]); m.barra([0, -.3, 0], [0, h, 0], .14, 3, .09); m.caja(-.05, h - .55, -.95, .05, h - .43, .95, 15); }
