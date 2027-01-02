// Cielo, sol, luna, nubes y luz ambiental según la hora (latitud real de Otzolotepec, equinoccio de septiembre).
import * as THREE from '../lib/three.module.js';
import { UNI } from './materiales.js';

// elevación del sol -> colores (lineales)
const CL = [
  { e: -18, cen: [.002, .0032, .010], hor: [.006, .0085, .018], nl: [.014, .018, .030], ns: [.003, .004, .008], sol: [.42, .55, .95], i: .22 },
  { e: -8, cen: [.006, .013, .048], hor: [.085, .052, .070], nl: [.095, .052, .058], ns: [.014, .016, .032], sol: [.42, .55, .95], i: .18 },
  { e: -2, cen: [.026, .052, .165], hor: [.58, .25, .13], nl: [.80, .34, .19], ns: [.10, .078, .105], sol: [1, .42, .18], i: .05 },
  { e: 3, cen: [.050, .112, .30], hor: [.88, .50, .25], nl: [1.2, .64, .34], ns: [.22, .18, .20], sol: [1, .50, .20], i: 1.6 },
  { e: 10, cen: [.060, .158, .42], hor: [.76, .62, .46], nl: [1.3, 1.0, .74], ns: [.33, .32, .36], sol: [1, .74, .46], i: 3.0 },
  { e: 25, cen: [.050, .165, .50], hor: [.54, .65, .75], nl: [1.34, 1.24, 1.10], ns: [.42, .46, .54], sol: [1, .89, .73], i: 3.7 },
  { e: 60, cen: [.038, .142, .50], hor: [.44, .61, .80], nl: [1.38, 1.36, 1.32], ns: [.46, .51, .60], sol: [1, .95, .87], i: 4.1 },
];
export class Cielo {
  constructor(escena, fondo, renderer, nubes) {
    this.escena = escena; this.fondo = fondo; this.renderer = renderer; this.hora = 16.3; this.elev = 30;
    this.u = { uCen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uNl: { value: new THREE.Color() }, uNs: { value: new THREE.Color() }, uSolC: { value: new THREE.Color() }, uSol: { value: new THREE.Vector3(0, 1, 0) }, uNubes: { value: nubes }, uT: UNI.uTiempo, uCob: { value: .50 }, uEnv: { value: 0 }, uEst: { value: 0 }, uLuna: { value: new THREE.Vector3(.4, .6, -.5).normalize() }, uDisco: { value: 1 } };
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: this.u,
      vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 vD; uniform vec3 uCen, uHor, uNl, uNs, uSolC, uSol, uLuna; uniform sampler2D uNubes; uniform float uT, uCob, uEnv, uEst, uDisco;
float nube(vec2 p) { p += (texture2D(uNubes, p * .9).gb - .5) * .09; float a = texture2D(uNubes, p * .42 + uT * .0011).r, b = texture2D(uNubes, p * 1.31 - uT * .0009).g, c = texture2D(uNubes, p * 3.3 + uT * .0013).g; return a * .84 + b * .13 + c * .03; }
float azar(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
void main() {
  vec3 d = normalize(vD); float h = max(d.y, 0.), s = max(dot(d, uSol), 0.); vec3 c = mix(uHor, uCen, 1. - pow(1. - min(1., h * 1.12), 3.1)); c = mix(c, uHor * 1.04, exp(-h * 16.) * .55);
  c += uSolC * (pow(s, 5.) * .07 + pow(s, 32.) * .14 + pow(s, 260.) * .32); float dia = smoothstep(-.05, .06, uSol.y); c += uSolC * uDisco * dia * smoothstep(.99988, .99995, s) * 14.;
  if (uEst > .01 && d.y > 0.) { vec3 q = d * 210., i = floor(q); float z = azar(i); if (z > .9965) { float r = length(fract(q) - .5); c += vec3(.75, .85, 1.) * uEst * smoothstep(.34, .0, r) * (z - .9965) * 420. * (.7 + .3 * sin(uT * 3. + z * 900.)) * smoothstep(0., .25, d.y); } float l = dot(d, uLuna); c += uEst * (vec3(.95, .93, .84) * smoothstep(.99962, .99972, l) * 1.5 + vec3(.25, .32, .5) * pow(max(l, 0.), 420.) * .18); }
  if (d.y > .004) { vec2 p = d.xz / (d.y + .13) * .9; float n = nube(p), k = smoothstep(uCob - .07, uCob + .33, n); k *= .5 + .5 * k * (3. - 2. * k); float n2 = nube(p + uSol.xz * .085), n3 = nube(p + uSol.xz * .2); float luz = clamp(.62 + (n - n2) * 2.6 + (n - n3) * 1.1 - k * .24, 0., 1.); vec3 nc = mix(uNs, uNl, luz) + uSolC * pow(s, 10.) * .30 * (1. - k * .6); float f = smoothstep(.0, .13, d.y);
    float ci = texture2D(uNubes, p * .13 + uT * .0004).b; c = mix(c, uNl * .92, smoothstep(.52, 1., ci) * .34 * f); nc = mix(uHor, nc, smoothstep(0., .22, d.y)); c = mix(c, nc, k * f * .96); }
  if (d.y < 0.) c = mix(uHor * .9, uEnv > .5 ? (uCen + uHor + uSolC * max(uSol.y, 0.) * 2.2) * vec3(.25, .225, .175) : uHor * .55, smoothstep(0., -.09, d.y));
  if (uEnv > .5) { c = mix(vec3(dot(c, vec3(.3, .55, .15))), c, .48); }
  gl_FragColor = vec4(uEnv > .5 ? min(c, vec3(6.)) : c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });
    this.domo = new THREE.Mesh(new THREE.SphereGeometry(10, 40, 24), mat); this.domo.frustumCulled = false; this.domo.renderOrder = -100; fondo.add(this.domo);
    this.sol = new THREE.DirectionalLight(0xffffff, 3); escena.add(this.sol); escena.add(this.sol.target); escena.fog = fondo.fog = new THREE.FogExp2(0xffffff, 1 / 15000); this.sol2 = new THREE.DirectionalLight(0xffffff, 3); fondo.add(this.sol2); fondo.add(this.sol2.target);
    this.pmrem = new THREE.PMREMGenerator(renderer); this.eEnv = new THREE.Scene(); this.domoEnv = new THREE.Mesh(this.domo.geometry, mat.clone()); this.domoEnv.material.uniforms = { ...this.u, uEnv: { value: 1 }, uDisco: { value: 0 } }; this.domoEnv.frustumCulled = false; this.eEnv.add(this.domoEnv); this.dir = new THREE.Vector3(0, 1, 0);
  }
  sombra(lado, mapa) { this.lado = lado; const s = this.sol; s.castShadow = mapa > 0; if (!mapa) return; s.shadow.mapSize.set(mapa, mapa); const c = s.shadow.camera; c.left = c.bottom = -lado; c.right = c.top = lado; c.near = 1; c.far = 420; c.updateProjectionMatrix(); s.shadow.bias = -.00025; s.shadow.normalBias = .035; s.shadow.radius = 1.6; if (s.shadow.map) { s.shadow.map.dispose(); s.shadow.map = null; } }
  ponHora(h) {
    this.hora = ((h % 24) + 24) % 24; const f = 19.425 * Math.PI / 180, de = .6 * Math.PI / 180, H = (this.hora - 12.52) * 15 * Math.PI / 180, x = -Math.cos(de) * Math.sin(H), n = Math.sin(de) * Math.cos(f) - Math.cos(de) * Math.cos(H) * Math.sin(f), y = Math.sin(f) * Math.sin(de) + Math.cos(f) * Math.cos(de) * Math.cos(H);
    this.elev = Math.asin(y) * 180 / Math.PI; const e = Math.min(60, Math.max(-18, this.elev)); let k = 0; while (k < CL.length - 2 && CL[k + 1].e < e) k++; const A = CL[k], B = CL[k + 1], t = Math.min(1, Math.max(0, (e - A.e) / (B.e - A.e))), m = q => A[q].map((v, i) => v + (B[q][i] - v) * t), u = this.u;
    u.uCen.value.setRGB(...m('cen')); u.uHor.value.setRGB(...m('hor')); u.uNl.value.setRGB(...m('nl')); u.uNs.value.setRGB(...m('ns')); u.uSol.value.set(x, y, -n); const so = m('sol'), I = A.i + (B.i - A.i) * t; u.uSolC.value.setRGB(...(this.elev > -6 ? so.map(v => v * Math.min(1, I / 3)) : [0, 0, 0])); u.uEst.value = Math.min(1, Math.max(0, (-4 - this.elev) / 8));
    const luna = this.elev < -3; this.dir.copy(luna ? u.uLuna.value : u.uSol.value); if (!luna && this.dir.y < .045) { this.dir.y = .045; this.dir.normalize(); } this.sol.color.setRGB(...so); this.sol.intensity = I; this.sol2.color.copy(this.sol.color); this.sol2.intensity = I; this.sol2.position.copy(this.dir).multiplyScalar(100); UNI.uSolDir.value.copy(u.uSol.value); UNI.uSolNiebla.value.setRGB(...so.map((v, i) => this.elev > -5 ? (u.uHor.value.toArray()[i] * .8 + v * .55 * Math.min(1, I / 2)) : u.uHor.value.toArray()[i]));
    this.escena.fog.color.copy(u.uHor.value).multiplyScalar(.96); UNI.uNoche.value = Math.min(1, Math.max(0, (2.5 - this.elev) / 7)); const c = u.uCen.value, ho = u.uHor.value, kA = 1.75; UNI.uAmbA.value.setRGB((c.r * .62 + ho.r * .38) * kA, (c.g * .62 + ho.g * .38) * kA, (c.b * .62 + ho.b * .38) * kA); const g = Math.max(0, y) * I * .30; UNI.uAmbB.value.setRGB((g * so[0] + ho.r * .5) * .30, (g * so[1] + ho.g * .5) * .27, (g * so[2] + ho.b * .5) * .21);
    const rt = this.pmrem.fromScene(this.eEnv, 0, .1, 50); if (this.env) this.env.dispose(); this.env = rt; this.escena.environment = rt.texture; this.escena.environmentIntensity = 1.0; this.renderer.toneMappingExposure = this.elev > 4 ? .92 : this.elev > -8 ? 1.0 + (4 - this.elev) * .06 : 1.8; this.ult = null;
  }
  sigue(p, forzar) {                              // la sombra acompaña a la persona, en pasos de texel para que no tiemble
    if (!this.sol.castShadow) { this.sol.target.position.copy(p); this.sol.position.copy(p).addScaledVector(this.dir, 200); return; }
    if (!forzar && this.ult && this.ult.distanceToSquared(p) < 9) return; this.ult = (this.ult || new THREE.Vector3()).copy(p);
    const d = this.dir, r = new THREE.Vector3(0, 1, 0).cross(d).normalize(), a = d.clone().cross(r), t = 2 * this.lado / this.sol.shadow.mapSize.x, pr = Math.round(p.dot(r) / t) * t, pa = Math.round(p.dot(a) / t) * t, pd = p.dot(d); const q = r.multiplyScalar(pr).addScaledVector(a, pa).addScaledVector(d, pd); this.sol.target.position.copy(q); this.sol.position.copy(q).addScaledVector(d, 210); this.sol.target.updateMatrixWorld(); this.sol.updateMatrixWorld(); this.sol.shadow.needsUpdate = true;
  }
  cuadro(cam) { this.domo.position.copy(cam.position); }
}
