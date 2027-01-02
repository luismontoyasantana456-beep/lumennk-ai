// Materiales: un solo material para todo lo construido (arreglo de texturas) + hojas + suelo + lejanía.
import * as THREE from '../lib/three.module.js';
import { CAPA, registraCapas, capaNueva } from './malla.js';

export const MUNDO = { x0: -1590, z0: -1995, ancho: 3150, fondo: 3990 };
const c3 = (r, g, b) => new THREE.Color().setRGB(r, g, b);
export const UNI = {
  uColor: { value: null }, uRelieve: { value: null }, uHojas: { value: null }, uSuelo: { value: null }, uPesos: { value: null }, uFarol: { value: null }, uActivo: { value: null },
  uMundo: { value: new THREE.Vector4(MUNDO.x0, MUNDO.z0, 1 / MUNDO.ancho, 1 / MUNDO.fondo) }, uNoche: { value: 0 }, uInterior: { value: 1 }, uTiempo: { value: 0 }, uFuerza: { value: 1 },
  uColFarol: { value: c3(1, .66, .34) }, uColInterior: { value: c3(1, .80, .56) }, uSolDir: { value: new THREE.Vector3(0, 1, 0) }, uSolNiebla: { value: c3(1, .9, .75) }, uJugador: { value: new THREE.Vector3() },
  uRadio: { value: 40 }, uViento: { value: .5 }, uAmbA: { value: c3(.5, .6, .75) }, uAmbB: { value: c3(.25, .22, .18) }, uPixel: { value: .0013 },
};

// ---- neblina con color según hacia dónde está el sol -------------------------------------------------
const C = THREE.ShaderChunk;
C.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vNiebla;\n#endif';
C.fog_vertex = '#ifdef USE_FOG\n vNiebla = transpose(mat3(viewMatrix)) * mvPosition.xyz;\n#endif';
C.fog_pars_fragment = '#ifdef USE_FOG\n uniform vec3 fogColor; uniform float fogDensity; uniform vec3 uSolDir; uniform vec3 uSolNiebla; varying vec3 vNiebla;\n#endif';
C.fog_fragment = `#ifdef USE_FOG
 float nd = length(vNiebla); vec3 nv = vNiebla / max(nd, .001); float nf = 1. - exp(-nd * fogDensity * mix(1., .55, smoothstep(.0, .35, nv.y)));
 float ns = pow(max(dot(nv, uSolDir), 0.), 6.); gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(fogColor, uSolNiebla, ns * .55), nf);
#endif`;

// revelado propio: contraste de película con colores menos chillones
C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\( vec3 color \) \{ return color; \}/, 'vec3 CustomToneMapping( vec3 color ) { return mix(ACESFilmicToneMapping(color), AgXToneMapping(color), .34); }');

export function parcha(mat, clave, fn, defs) {
  mat.onBeforeCompile = s => { for (const k in UNI) s.uniforms[k] = UNI[k]; if (defs) s.defines = Object.assign(s.defines || {}, defs); fn(s); };
  mat.customProgramCacheKey = () => clave; return mat;
}
const pon = (s, a, b) => { if (!s.includes(a)) console.warn('falta', a); return s.replace(a, b); };

const LUZ_FAROL = `
uniform sampler2D uFarol; uniform vec4 uMundo; uniform float uNoche; uniform vec3 uColFarol;
vec3 farol(vec3 p, vec3 n) { if (uNoche < .01) return vec3(0.); vec2 f = texture2D(uFarol, (p.xz - uMundo.xy) * uMundo.zw).rg; float h = p.y - f.g; return uColFarol * (f.r * uNoche * smoothstep(9.5, 4.5, h) * (.42 + .58 * clamp(n.y * .8 + .35, 0., 1.))); }`;

const TBN = `
 vec2 nn = (rT.rg * 2. - 1.) * uFuerza; vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vT), s1 = dFdy(vT); vec3 q1p = cross(q1, normal), q0p = cross(normal, q0);
 vec3 Tt = q1p * s0.x + q0p * s1.x, Bt = q1p * s0.y + q0p * s1.y; float dt = max(dot(Tt, Tt), dot(Bt, Bt)); float es = dt == 0. ? 0. : inversesqrt(dt);
 normal = normalize(Tt * (nn.x * es) + Bt * (nn.y * es) + normal * sqrt(max(.05, 1. - dot(nn, nn))));`;

export function materialPueblo(o = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, side: o.doble ? THREE.DoubleSide : THREE.FrontSide });
  if (o.sesgo) { m.polygonOffset = true; m.polygonOffsetFactor = o.sesgo; m.polygonOffsetUnits = o.sesgo * 4; }
  return parcha(m, 'pueblo' + (o.lejos ? 'L' : '') + (o.simple ? 'S' : '') + (o.alza ? 'A' : ''), s => {
    s.vertexShader = pon(s.vertexShader, '#include <common>', `#include <common>
attribute vec4 tinte; attribute vec4 ext; varying vec2 vT; varying vec3 vTin; varying vec3 vALN; varying vec3 vMundo; flat varying ivec2 vCF;
#ifdef LEJOS
attribute vec2 celda; uniform sampler2D uActivo;
#endif`);
    s.vertexShader = pon(s.vertexShader, '#include <begin_vertex>', `#include <begin_vertex>
 vT = uv; vTin = pow(tinte.rgb, vec3(2.2)); vALN = vec3(ext.y / 255., tinte.a, ext.z / 255.); vCF = ivec2(int(ext.x + .5), int(ext.w + .5));
#ifdef ALZA
 transformed.y += min(.35, distance(transformed.xz, cameraPosition.xz) * .00045);
#endif`);
    s.vertexShader = pon(s.vertexShader, '#include <fog_vertex>', `#include <fog_vertex>
#ifdef USE_INSTANCING
 vMundo = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;
 #ifdef USE_INSTANCING_COLOR
 if (vCF.y >= 8) vTin *= instanceColor.rgb;
 #endif
#else
 vMundo = (modelMatrix * vec4(transformed, 1.)).xyz;
#endif
#ifdef LEJOS
 if (texelFetch(uActivo, ivec2(celda + .5), 0).r > .5) gl_Position = vec4(2., 2., 2., 1.);
#endif`);
    let f = s.fragmentShader;
    f = pon(f, '#include <common>', `#include <common>
uniform sampler2DArray uColor; uniform sampler2DArray uRelieve; uniform float uFuerza; uniform float uInterior; uniform vec3 uColInterior; varying vec2 vT; varying vec3 vTin; varying vec3 vALN; varying vec3 vMundo; flat varying ivec2 vCF;` + LUZ_FAROL);
    f = pon(f, '#include <map_fragment>', `vec3 cT = texture(uColor, vec3(vT, float(vCF.x))).rgb; vec3 rT = texture(uRelieve, vec3(vT, float(min(vCF.x, 31)))).rgb;
 if ((vCF.y & 1) != 0) cT = vec3(dot(cT, vec3(.3, .6, .1))); if ((vCF.y & 4) != 0) { cT = vec3(.42); rT = vec3(.5, .5, .24); } diffuseColor.rgb = vTin * ((vCF.y & 2) != 0 ? cT : cT * 2.381);`);
    f = pon(f, '#include <color_fragment>', '');           // el color por copia ya se aplicó sólo donde toca
    f = pon(f, '#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(rT.b, .05, 1.);');
    f = pon(f, '#include <normal_fragment_maps>', o.simple ? '' : TBN);
    f = pon(f, '#include <emissivemap_fragment>', `vec3 nM = inverseTransformDirection(normal, viewMatrix);
 totalEmissiveRadiance += diffuseColor.rgb * (uColInterior * (vALN.y * uInterior * 1.5) + farol(vMundo, nM) * vALN.x);
 if (vALN.z > .2) totalEmissiveRadiance += vec3(1., .62, .28) * ((vCF.y & 2) != 0 ? smoothstep(.3, .1, rT.b) : 1.) * vALN.z * uNoche * 1.3; else if (vALN.z > 0.) totalEmissiveRadiance += diffuseColor.rgb * uColFarol * (vALN.z * 3.4 * uNoche * vALN.x);`);
    f = pon(f, '#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= vALN.x; reflectedLight.indirectSpecular *= vALN.x * vALN.x; reflectedLight.directDiffuse *= mix(1., vALN.x, .3);');
    s.fragmentShader = f;
  }, Object.assign({}, o.lejos ? { LEJOS: 1 } : {}, o.alza ? { ALZA: 1 } : {}));
}

const AMB = ' reflectedLight.indirectDiffuse += diffuseColor.rgb * mix(uAmbB, uAmbA, inverseTransformDirection(normal, viewMatrix).y * .5 + .5);';
// materiales sencillos (lejanía, objetos sueltos)
export function materialMate(o = {}) {
  return parcha(new THREE.MeshLambertMaterial(o), 'mate' + (o.map ? 'm' : '') + (o.vertexColors ? 'v' : ''), s => { s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uAmbA; uniform vec3 uAmbB;').replace('#include <aomap_fragment>', AMB); });
}

// hojas, hierro forjado y papel picado (con recorte)
export function materialHojas(tex, o = {}) {
  const m = new THREE.MeshLambertMaterial({ map: tex, alphaTest: o.corte || .42, side: THREE.DoubleSide }); m.alphaToCoverage = !!o.msaa;
  return parcha(m, 'hojas' + (o.maiz ? 'M' : '') + (o.msaa ? 'm' : ''), s => {
    s.vertexShader = pon(s.vertexShader, '#include <common>', `#include <common>
attribute vec4 tinte; attribute vec4 ext; varying vec3 vTin; varying vec2 vAL; varying vec3 vMundo; uniform float uTiempo; uniform float uViento; uniform vec3 uJugador; uniform float uRadio;`);
    s.vertexShader = pon(s.vertexShader, '#include <begin_vertex>', `#include <begin_vertex>
 vTin = pow(tinte.rgb, vec3(2.2)); vAL = vec2(ext.y / 255., tinte.a); vec3 pw = transformed;
#ifdef USE_INSTANCING
 pw = (instanceMatrix * vec4(transformed, 1.)).xyz;
 #ifdef USE_INSTANCING_COLOR
 vTin *= instanceColor.rgb;
 #endif
#endif
 float vi = ext.x / 255. * uViento; float fz = dot(pw.xz, vec2(.21, .17)); transformed.x += vi * (.10 * sin(uTiempo * 1.5 + fz) + .05 * sin(uTiempo * 3.7 + fz * 5. + pw.y)); transformed.z += vi * (.08 * sin(uTiempo * 1.2 + fz * 1.4 + 1.7) + .04 * sin(uTiempo * 4.3 + fz * 6.));`);
    s.vertexShader = pon(s.vertexShader, '#include <fog_vertex>', `#include <fog_vertex>
 vMundo = pw;`);
    let f = s.fragmentShader;
    f = pon(f, '#include <common>', '#include <common>\nvarying vec3 vTin; varying vec2 vAL; varying vec3 vMundo; uniform vec3 uAmbA; uniform vec3 uAmbB;' + LUZ_FAROL);
    f = pon(f, '#include <map_fragment>', '#include <map_fragment>\n { vec2 dt = fwidth(vMapUv) * 2048.; diffuseColor.a *= 1. + .25 * max(0., log2(max(dt.x, dt.y))); } diffuseColor.rgb *= vTin;');
    f = pon(f, '#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);');
    f = pon(f, '#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * (farol(vMundo, vec3(0., 1., 0.)) + vAL.y);');
    f = pon(f, '#include <aomap_fragment>', AMB + ' reflectedLight.indirectDiffuse *= vAL.x; reflectedLight.directDiffuse *= mix(1., vAL.x, .55);');
    s.fragmentShader = f;
  });
}

// cables: de lejos se desvanecen según su grosor real
export function materialCable(color, grueso) {
  return parcha(new THREE.LineBasicMaterial({ color, transparent: true, depthWrite: false }), 'cable', s => { s.uniforms.uGrueso = { value: grueso }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGrueso; uniform float uPixel;').replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.a = clamp(uGrueso / (length(vNiebla) * uPixel), .0, 1.);'); });
}

// suelo natural: color del mapa + textura de cerca
export function materialSuelo() {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }); m.polygonOffset = true; m.polygonOffsetFactor = 1.5; m.polygonOffsetUnits = 6;
  return parcha(m, 'suelo', s => {
    s.vertexShader = pon(s.vertexShader, '#include <common>', '#include <common>\nvarying vec3 vMundo;');
    s.vertexShader = pon(s.vertexShader, '#include <fog_vertex>', '#include <fog_vertex>\n vMundo = (modelMatrix * vec4(transformed, 1.)).xyz;');
    let f = s.fragmentShader;
    f = pon(f, '#include <common>', `#include <common>
uniform sampler2DArray uColor; uniform sampler2DArray uRelieve; uniform sampler2D uSuelo; uniform sampler2D uPesos; varying vec3 vMundo;` + LUZ_FAROL);
    f = pon(f, '#include <map_fragment>', `vec2 uvS = (vMundo.xz - uMundo.xy) * uMundo.zw; vec3 base = texture2D(uSuelo, uvS).rgb; vec3 w = texture2D(uPesos, uvS).rgb; float dc = length(vViewPosition); float ce = 1. - smoothstep(25., 170., dc);
 vec2 p = vMundo.xz; float n1 = texture(uColor, vec3(p * .043, float(C_LOSA))).g, n2 = texture(uColor, vec3(p * .19, float(C_TIERRA))).g;
 vec3 tp = texture(uColor, vec3(p / 2.4, float(C_PASTO))).rgb, tt = texture(uColor, vec3(p / 3., float(C_TIERRA))).rgb; vec2 r8 = vec2(p.x * .9903 - p.y * .1392, p.x * .1392 + p.y * .9903) / 3.2;
 vec3 ts = texture(uColor, vec3(w.g > w.b ? r8 : r8.yx, float(C_SURCOS))).rgb; float su = smoothstep(.35, .65, max(w.g, w.b)); float pa = smoothstep(.36, .62, w.r + (n1 + n2 * .6 - .68) * 1.5) * (1. - su);
 float lu = dot(base, vec3(.3, .6, .1)); vec3 cer = mix(vec3(.250, .165, .092) * tt, vec3(.098, .155, .030) * tp, pa); cer = mix(cer, vec3(.165, .100, .050) * ts, su) * 2.381;
 cer *= clamp(lu / max(.02, dot(mix(mix(vec3(.25, .165, .092), vec3(.098, .155, .03), pa), vec3(.165, .1, .05), su), vec3(.3, .6, .1))), .6, 1.35);
 vec3 leja = base * mix(1., (mix(mix(tt, tp, pa), ts, su).g * 2.381), .6 * ce); diffuseColor.rgb = mix(leja, cer, ce * .8);`.replace(/C_(\w+)/g, (_, k) => CAPA[k.toLowerCase()]));
    f = pon(f, '#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * farol(vMundo, vec3(0., 1., 0.));');
    s.fragmentShader = f;
  });
}

// ---- carga de mosaicos -> arreglo de texturas -----------------------------------------------------------
const imagen = url => new Promise((ok, mal) => { const i = new Image(); i.decoding = 'async'; i.onload = () => ok(i); i.onerror = () => mal(new Error('No se pudo cargar ' + url)); i.src = url; });
export async function cargaTexturas(lista, lado, extras, aviso, maxAni) {
  registraCapas(lista); const n = lista.length, cols = 8, base = 32, total = base + extras.length;
  const cv = document.createElement('canvas'), ladoR = Math.min(256, lado), cx = (() => { cv.width = cv.height = lado; return cv.getContext('2d', { willReadFrequently: true }); })();
  const [ic, ir] = await Promise.all([imagen('img/color.webp'), imagen('img/relieve.webp')]); aviso && aviso('texturas');
  const dc = new Uint8Array(lado * lado * 4 * total), dr = new Uint8Array(ladoR * ladoR * 4 * base); cx.imageSmoothingQuality = 'high';
  const tc = ic.width / cols, tr = ir.width / cols;
  for (let k = 0; k < n; k++) { cx.drawImage(ic, k % cols * tc, Math.floor(k / cols) * tc, tc, tc, 0, 0, lado, lado); voltea(cx.getImageData(0, 0, lado, lado).data, dc, k * lado * lado * 4, lado); }
  for (let k = n; k < base; k++) dc.fill(255, k * lado * lado * 4, (k + 1) * lado * lado * 4);
  cv.width = cv.height = ladoR;
  for (let k = 0; k < n; k++) { cx.drawImage(ir, k % cols * tr, Math.floor(k / cols) * tr, tr, tr, 0, 0, ladoR, ladoR); voltea(cx.getImageData(0, 0, ladoR, ladoR).data, dr, k * ladoR * ladoR * 4, ladoR); }
  for (let i = n * ladoR * ladoR * 4; i < dr.length; i += 4) { dr[i] = dr[i + 1] = 128; dr[i + 2] = 130; dr[i + 3] = 255; }
  cv.width = cv.height = lado; cx.imageSmoothingQuality = 'high';
  extras.forEach((e, j) => { cx.setTransform(lado / 512, 0, 0, lado / 512, 0, 0); cx.clearRect(0, 0, 512, 512); e.dibuja(cx); cx.setTransform(1, 0, 0, 1, 0, 0); voltea(cx.getImageData(0, 0, lado, lado).data, dc, (base + j) * lado * lado * 4, lado); capaNueva(e.nombre, base + j); });
  const arr = (d, l, p, srgb) => { const t = new THREE.DataArrayTexture(d, l, l, p); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = maxAni; t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; t.needsUpdate = true; return t; };
  UNI.uColor.value = arr(dc, lado, total, true); UNI.uRelieve.value = arr(dr, ladoR, base, false); UNI.uRelieve.value.anisotropy = Math.min(4, maxAni);
}
function voltea(o, d, p, l) { const f = l * 4; for (let y = 0; y < l; y++) d.set(o.subarray((l - 1 - y) * f, (l - y) * f), p + y * f); }   // v hacia arriba
export async function cargaImagen(url, o = {}) {
  const i = await imagen(url), t = new THREE.Texture(i); t.colorSpace = o.lineal ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.wrapS = t.wrapT = o.repite ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.flipY = !!o.flip; t.anisotropy = o.ani || 1; t.generateMipmaps = o.mip !== false; t.minFilter = o.mip === false ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return t;
}
