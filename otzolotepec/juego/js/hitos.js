// Monumentos (iglesias, palacio, plaza, arco): de cerca completos, de lejos sólo sus piezas grandes.
import * as THREE from '../lib/three.module.js';
import { Malla, MallaHojas } from './malla.js';
import { suelo } from './terreno.js';
import { iglesiaSM, EPOCAS } from './sanmateo.js';
import { atrioSM } from './atrio_sm.js';
import { parroquia } from './iglesia_vc.js';
import { atrioVC } from './atrio_vc.js';
import { centro, arcoVilla } from './centro.js';

// mismo arreglo de vértices, pero sólo con los triángulos que se alcanzan a ver de lejos
function resumen(g, lado, area) {
  const I = g.index.array, P = g.attributes.position.array, o = []; for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], l = Math.max(ux * ux + uy * uy + uz * uz, vx * vx + vy * vy + vz * vz); if (l < lado * lado) continue; const q = uy * vz - uz * vy, r = uz * vx - ux * vz, s = ux * vy - uy * vx; if (q * q + r * r + s * s < 4 * area * area) continue; o.push(I[i], I[i + 1], I[i + 2]); }
  const e = new THREE.BufferGeometry(); for (const k in g.attributes) e.setAttribute(k, g.attributes[k]); e.setIndex(new THREE.BufferAttribute(new Uint32Array(o), 1)); e.boundingSphere = g.boundingSphere; return e;
}
const nada = () => {}, MUDO = { choque: nada, redondo: nada, plataforma: nada, agregaExtra: nada };   // al repintar no se repiten los choques
const SITIOS = [
  { id: 'sm', x: 226, n: 722, v: 210, arma: (m, h, mi, hi, ep, mun) => { iglesiaSM(m, h, EPOCAS[ep], suelo(231, 726) + .03, mun); atrioSM(m, h, ep, mun); } },
  { id: 'vc', x: -165, n: -712, v: 210, dentro: 95, arma: (m, h, mi, hi, ep, mun) => { parroquia(m, h, mi, hi, ep, mun); atrioVC(m, h, ep, mun); } },
  { id: 'centro', x: -215, n: -752, v: 230, arma: (m, h, mi, hi, ep, mun, D) => centro(m, h, D, mun) },
  { id: 'arco', x: -513, n: -543, v: 260, arma: (m, h, mi, hi, ep, mun) => arcoVilla(m, h, mun) },
];
export class Hitos {
  constructor(esc, mats, D, mun) { this.esc = esc; this.mats = mats; this.D = D; this.mun = mun; this.S = SITIOS.map(s => ({ ...s, ms: null })); this.k = 1; }
  // arma cada sitio; los choques se registran sólo la primera vez
  *arma(ep, solo) {
    let k = 0; for (const s of this.S) { if (solo && !solo.includes(s.id)) continue; const m = new Malla(60000), h = new MallaHojas(3000), mi = new Malla(s.dentro ? 60000 : 16), hi = new MallaHojas(s.dentro ? 2000 : 16); s.arma(m, h, mi, hi, ep, s.ms ? MUDO : this.mun, this.D); if (s.ms) for (const o of s.ms) { this.esc.remove(o.me); o.me.geometry.dispose(); }
      s.ms = []; const pon = (g, mat, tipo, som) => { if (!g) return; g.computeBoundingSphere(); const me = new THREE.Mesh(g, mat); me.matrixAutoUpdate = false; me.castShadow = som; me.receiveShadow = true; me.visible = false; this.esc.add(me); s.ms.push({ me, tipo }); }; const g = m.geometria(), gh = h.geometria(); pon(g, this.mats.pueblo, 'cerca', true); pon(gh, this.mats.hojas, 'cerca', true); if (g) { g.computeBoundingSphere(); pon(resumen(g, .95, .11), this.mats.pueblo, 'lejos', false); } pon(mi.geometria(), this.mats.pueblo, 'dentro', false); pon(hi.geometria(), this.mats.hojas, 'dentro', false); yield ++k / this.S.length; }
  }
  actualiza(p) { for (const s of this.S) { if (!s.ms) continue; const d = Math.hypot(p.x - s.x, -p.z - s.n), ce = d < s.v * this.k; for (const o of s.ms) o.me.visible = o.tipo === 'cerca' ? ce : o.tipo === 'lejos' ? !ce : d < s.dentro; } }
}
