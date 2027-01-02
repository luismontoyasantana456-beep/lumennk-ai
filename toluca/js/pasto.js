// Pasto en 3D: matas sembradas en teselas de 8 m alrededor de la camara, solo donde el suelo es pasto, cancha, tierra o cultivo.
// Cada tesela guarda sus matas en orden de baja discrepancia: dibujar solo el principio de la lista siempre reparte parejo.
import { gl, prog, usar, bufer } from './gl.js';
import { CUADRO, GSALIDA } from './sombreado.js';
import { X0, Z0, CH } from './datos.js';
import { azar, cajaVisible } from './mate.js';

const TE = 8, LADO = CH / TE;
// alto de hoja (m), densidad, capa de textura (4 pasto, 22 pasto seco), tinte
const TIPOS = { 4: [.088, 1, 4, [.94, 1, .9]], 8: [.072, 1, 4, [.94, 1, .9]], 12: [.045, 1, 4, [.88, 1, .84]], 19: [.075, .9, 4, [.92, .96, .88]], 9: [.12, .22, 22, [1, 1, 1]], 14: [.22, .5, 22, [.84, .8, .7]] };

const VS = `layout(location=0) in vec3 aP; layout(location=1) in vec4 aI; layout(location=2) in vec4 aJ; layout(location=3) in vec3 aT;
uniform vec3 uO; uniform vec2 uB; uniform vec3 uRg; uniform sampler2DArray tA; uniform sampler2D tMa; out vec3 vN; out vec4 vC;
float hp(float x){ return fract(sin(x)*43758.5453); }
void main(){
 vec3 b=aI.xyz+uO; float d=length(b.xz),k=min(1.,pow(uRg.x/max(d,.01),1.45))*smoothstep(uRg.y,uRg.y*.68,d),vi=smoothstep(k,k*.8,aJ.y); vN=vec3(0,1,0); vC=vec4(0); vec2 uv=aI.xz+uB,zo=vec2(0); float mm=textureLod(tMa,uv/113.,1.).a; if(aJ.z*255.<5.){ float zs=textureLod(tMa,uv/53.+.37,1.).b,zt=textureLod(tMa,uv/17.+.61,1.).b; zo=vec2(smoothstep(.45,.72,zs*.6+mm*.4),smoothstep(.58,.7,zt*.55+zs*.3+.075)); } vi*=1.-zo.y*(.72+.28*step(.35,aJ.x)); if(vi<=0.){ gl_Position=vec4(2.,2.,2.,1.); return; }
 float r1=hp(aP.z*12.9898+aJ.x*78.233),r2=hp(aP.z*39.346+aJ.x*11.135),an=aJ.x*6.2832+aP.z*2.39996+r2; vec2 di=vec2(cos(an),sin(an)),la=vec2(-di.y,di.x); float t=aP.y,H=aI.w*(.6+.75*r1)*vi,in_=.3+1.05*r2*r2; float le=smoothstep(3.,16.,d);
 vec2 w=b.xz+cam.xz; float o1=sin(dot(w,vie.xy)*.42-cam.w*2.3+sin(w.x*.31+w.y*.23)*1.7)*.5+.5,o2=sin(cam.w*(5.+3.*r1)+aJ.x*40.); float vt=cli.w*(.12+.75*o1*o1)+cli.w*.1*o2;
 vec2 of=di*(.008+.075*r1)+di*in_*H*t*t+vie.xy*H*t*t*vt; float an_=uRg.z*(.65+.7*r2)*min(3.4,pow(1./max(k,.02),.6))*(1.-t*t*.96); vec3 p=b+vec3(of.x+la.x*aP.x*an_,H*t*(1.-.3*in_*t-.25*vt*t),of.y+la.y*aP.x*an_);
 vec4 ma=textureLod(tMa,uv/32.,1.),m2=textureLod(tMa,uv/113.,1.); vec3 c=textureLod(tA,vec3(uv*.5,aJ.z*255.),4.5).rgb*aT; c*=mix(.9,1.08,ma.b)*mix(.86,1.14,m2.b); c=mix(c,c*vec3(1.2,1.06,.76),smoothstep(.36,.72,m2.a)*.7); c=mix(c,c*vec3(1.75,1.28,.95)+vec3(.05,.035,.012),zo.x*.62);
 c*=mix(mix(.6,1.32,t),1.,le)*mix(mix(.8,1.22,r1),1.,le*.7); c=mix(c,vec3(dot(c,vec3(.4,.5,.1)))*vec3(1.35,1.16,.62),step(.93,r2)*.7*t*(1.-le)); vC=vec4(c,mix(mix(.5,1.,t),.95,le)); vN=normalize(vec3(di.x*.42*(1.-t*.5)+la.x*aP.x*.3,1.,di.y*.42*(1.-t*.5)+la.y*aP.x*.3)); gl_Position=VP*vec4(p,1.); }`;
const FS = `in vec3 vN; in vec4 vC; void main(){ salida(vC.rgb,normalize(vN),mix(.72,.4,cli.x),0.,vC.a,0.,.55,1); }`;

/** hojas de una mata: n hojas de s tramos; (lado, altura 0-1, indice) */
function mata(n, s) { const v = [], i = []; for (let h = 0; h < n; h++) { const b = v.length / 3; for (let k = 0; k < s; k++) v.push(-1, k / s, h, 1, k / s, h); v.push(0, 1, h); for (let k = 0; k < s; k++) { const a = b + k * 2; if (k === s - 1) i.push(a, a + 1, a + 2); else i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } return { v: new Float32Array(v), i: new Uint16Array(i) }; }

export function crearPasto(R, W, cal) {
  let den = cal.pasto || 0; const dMax = Math.max(den, .5);
  const P = prog('pasto', CUADRO + VS, CUADRO + GSALIDA + FS), G = { tri: 0, n: 0 }, N = Math.round(4200 * Math.min(1.3, dMax)), mallas = [mata(9, 2), mata(5, 1)].map(m => ({ n: m.i.length, v: bufer(m.v), i: bufer(m.i, gl.ELEMENT_ARRAY_BUFFER) })), tes = new Map(), libres = [], lis = [];
  let R1 = 0, R0 = 0; const ajusta = () => { den = Math.min(cal.pasto || 0, dMax); R1 = 20 + 20 * den; R0 = 1.7 + 2.3 * den; };
  const nueva = () => { const b = gl.createBuffer(), va = mallas.map(m => { const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, m.v); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, b); for (const [k, n, t, o] of [[1, 4, gl.FLOAT, 0], [2, 4, gl.UNSIGNED_BYTE, 16], [3, 4, gl.UNSIGNED_BYTE, 20]]) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, n, t, k > 1, 24, o); gl.vertexAttribDivisor(k, 1); } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i); return v; }); gl.bindVertexArray(null); return { b, va }; };
  const d = new Float32Array(N * 6), e = new Uint8Array(d.buffer), siembra = (i, j, b) => { // tesela i,j contada desde la esquina del mapa
    const S = b.fis.sup, x0 = X0 + i * TE, z0 = Z0 + j * TE, lx = x0 - b.x, lz = z0 - b.z, y0 = W.T.y(x0 + 4, z0 + 4), r = azar(i * 7919 + j * 104729 + 3), a0 = r(), b0 = r(); let n = 0, lo = 1e9, hi = -1e9;
    for (let k = 0; k < N; k++) { const q = r(), h = r(), x = ((a0 + k * .7548776662 + r() * .022) % 1) * TE, z = ((b0 + k * .569840291 + r() * .022) % 1) * TE, T = TIPOS[S[((lz + z) * 2 | 0) * 512 + ((lx + x) * 2 | 0)]]; if (!T || q > T[1]) continue; const y = W.T.y(x0 + x, z0 + z) + .145 - y0, o = n++ * 6, p = o * 4 + 16; lo = Math.min(lo, y); hi = Math.max(hi, y); d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = T[0] * (.8 + .4 * h); e[p] = h * 255; e[p + 1] = (k + .5) / N * 255; e[p + 2] = T[2]; for (let c = 0; c < 3; c++) e[p + 4 + c] = T[3][c] * 255; }
    const q = { n, x: x0, y: y0, z: z0, lx, lz, lo, hi, f: b.fis, g: null }; if (n) { q.g = libres.pop() || nueva(); gl.bindBuffer(gl.ARRAY_BUFFER, q.g.b); gl.bufferData(gl.ARRAY_BUFFER, d.subarray(0, n * 6), gl.STATIC_DRAW); } return q;
  };
  R.previo.push(ctx => { ajusta(); if (!den) { G.L = []; return; } const c = ctx.cam, i0 = Math.floor((c.x - X0 - R1) / TE), i1 = Math.floor((c.x - X0 + R1) / TE), j0 = Math.floor((c.z - Z0 - R1) / TE), j1 = Math.floor((c.z - Z0 + R1) / TE); lis.length = 0; let hay = 5;
    const bajo = c.y - W.T.y(c.x, c.z); if (bajo > 60) { G.L = []; return; }
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = X0 + i * TE, z = Z0 + j * TE, dx = Math.max(x - c.x, 0, c.x - x - TE), dz = Math.max(z - c.z, 0, c.z - z - TE), di = Math.hypot(dx, dz); if (di > R1) continue; lis.push([di, i, j]); }
    lis.sort((a, b) => a[0] - b[0]); G.L = []; for (const [di, i, j] of lis) { const k = i + j * 4096, b = W.bloques.get(Math.floor(i / LADO) + 1000 * Math.floor(j / LADO)); let t = tes.get(k); if (!b || !b.fis) continue; if (t && t.f !== b.fis) { if (t.g) libres.push(t.g); tes.delete(k); t = null; } if (!t) { if (hay-- <= 0) continue; t = siembra(i, j, b); tes.set(k, t); } if (t.n) G.L.push(t, di); }
    if (tes.size > lis.length + 160) for (const [k, t] of tes) if (Math.hypot(t.x + 4 - c.x, t.z + 4 - c.z) > R1 + 30) { if (t.g) libres.push(t.g); tes.delete(k); }
  });
  R.gbuffer.push(ctx => { const L = G.L || [], c = ctx.cam; G.tri = G.n = 0; if (!L.length) return; gl.disable(gl.CULL_FACE); usar(P, { tA: R.mats.A, tMa: R.mats.M, uRg: [R0, R1, .0036 + .0013 / Math.max(den, .3)] });
    for (let k = 0; k < L.length; k += 2) { const t = L[k], di = L[k + 1], ox = t.x - c.x, oy = t.y - c.y, oz = t.z - c.z; if (!cajaVisible(ctx.P, ox, oy + t.lo, oz, ox + TE, oy + t.hi + .4, oz + TE)) continue; const f = Math.min(1, Math.pow(R0 / Math.max(di, .01), 1.45)), n = Math.ceil(t.n * f), l = di < 9 + 4 * den ? 0 : 1; P.u.uO([ox, oy, oz]); P.u.uB([t.lx, t.lz]); gl.bindVertexArray(t.g.va[l]); gl.drawElementsInstanced(gl.TRIANGLES, mallas[l].n, gl.UNSIGNED_SHORT, 0, n); G.n += n; G.tri += n * mallas[l].n / 3; }
    gl.bindVertexArray(null); gl.enable(gl.CULL_FACE); });
  return G;
}
