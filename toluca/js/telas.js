// Telas que mueve el viento: ropa tendida, papel picado, banderines, banderas, faldones de toldos y papeles sueltos. Todo cabe en dos dibujos.
import { gl, prog, usar } from './gl.js';
import { CUADRO, GSALIDA } from './sombreado.js';

/** reales por tela: x,y,z (esquina de arriba), alto, dx,dy,dz (orilla de arriba), tipo, r,g,b, fase */
export const NTE = 12;
// tipos: 0 sabana o toalla, 1 playera, 2 pantalon, 3 papel picado, 4 banderin, 5 bandera, 6 lona amarrada, 7 bandera de anuncio, 8 faldon de toldo, 9 papel suelto
const TELA = `layout(location=0) in vec2 aU; layout(location=1) in vec4 i0; layout(location=2) in vec4 i1; layout(location=3) in vec4 i2;
vec3 punto(vec2 u,float t){ int k=int(i1.w+.5); float h=i0.w,f=i2.w*6.2832,V=clamp(cli.w*1.5,.1,1.5);
 if(k==9){ vec3 v=i1.xyz; float a=t*(1.7+2.3*V)*(.6+i2.w)+f,b=t*(1.1+1.9*V)+f*3.; vec3 x=vec3(cos(a),.35*sin(b),sin(a)),y=normalize(vec3(-sin(a)*sin(b),.5+.5*cos(b),cos(a)*sin(b))); return v*(t-cam.w)+(x*(u.x-.5)*1.3+y*(u.y-.5)+y*.35*(u.x-.5)*(u.x-.5)*sin(a*1.7))*h; }
 vec3 D=i1.xyz; float w=length(D.xz)+1e-4; vec3 e=vec3(D.x,0.,D.z)/w,N=vec3(-e.z,0.,e.x); float raf=.62+.38*sin(t*.83+dot(i0.xz,vec2(.041,.033)))*sin(t*1.57+f*.4+dot(i0.xz,vec2(.09,.05)));
 if(k==5||k==7){ vec2 q=vie.xy; q-=e.xz*min(dot(q,e.xz)-.3,0.); q=normalize(q); vec3 o=vec3(q.x,0.,q.y),s=vec3(-q.y,0.,q.x); float c=k==7?1.:clamp(.22+V*.95*raf,.2,1.),ve=3.4+4.2*V,a=(k==7?.05:.10)*(.5+V)*w*u.x; vec3 p=o*(u.x*w*c); p.y-=u.y*h+u.x*w*sqrt(max(0.,1.-c*c))*.82; p+=s*a*(sin(u.x*6.5-t*ve+u.y*1.4+f)+.45*sin(u.x*13.-t*ve*1.6-u.y*2.3+f)+.3*sin(u.y*5.+t*2.1)); return p; }
 float wn=dot(vie.xy,N.xz),wt=dot(vie.xy,e.xz);
 if(k==6){ vec3 p=D*u.x; p.y-=u.y*h; float b=sin(3.1416*u.x)*sin(3.1416*u.y); p+=N*b*min(w,h)*(.10*wn*V*raf+.035*V*sin(t*3.1+f+u.x*5.)+.02*sin(t*5.3+f*2.+u.y*7.)); return p; }
 float lig=k==3||k==4?1.55:k==8?1.25:1.,am=V*(.16+.12*lig),a=wn*V*raf*.95*lig+am*sin(t*(2.1+1.4*V)*lig+f+u.x*w*2.4+dot(i0.xz,vec2(.7,.5)))+am*.45*sin(t*(4.3+2.*V)+f*2.7-u.x*w*5.); a=clamp(a,-1.35,1.35)*mix(.5,1.,u.y); float y=u.y*h; vec3 p=D*u.x+N*sin(a)*y; p.y-=cos(a)*y; p+=e*wt*V*raf*.22*y*lig; p+=N*.05*min(h,.6)*V*sin(u.x*w*9.+f*3.-t*6.)*u.y; return p; }
`;
const VS = CUADRO + TELA + `out vec2 vU,vM; out vec3 vN,vR; flat out vec4 vC; flat out int vK; flat out vec2 vW; out vec4 vAc,vAn; void main(){ float t=cam.w; vec3 b=i0.xyz-cam.xyz,p=punto(aU,t),x=punto(aU+vec2(.02,0.),t)-p,y=punto(aU+vec2(0.,.02),t)-p; vN=normalize(cross(y,x)); vR=b+p; vU=aU; vC=i2; vK=int(i1.w+.5); vW=vec2(vK==9?i0.w*1.3:length(i1.xyz),i0.w); vM=aU*vW; gl_Position=VP*vec4(vR,1.); vAc=VPn*vec4(vR,1.); vAn=VPa*vec4(b+punto(aU,t-dcam.w)+dcam.xyz,1.); }`;
const CORTE = `float ca(vec2 p,vec2 b){ vec2 d=abs(p)-b; return max(d.x,d.y); }
bool fuera(int k,vec2 u,vec2 w,float f,float px){ float x=abs(u.x-.5)*2.;
 if(k==1){ float y=u.y; if(x<.24&&y<.05+.05*(1.-x/.24)||x>.97||y<(x-.24)*.13) return true; return x>.60+.03*y&&(y<(x-.5)*.34||y>.35+(x-.6)*.16); }
 if(k==2) return x>.72+.24*u.y||(u.y>.40&&x<.05+.16*(u.y-.4));
 if(k==4) return x>1.-u.y;
 if(k==3){ float n=5.,c=abs(fract(u.x*n)-.5)*2.; if(u.y>.88+.11*sqrt(max(0.,1.-c*c))) return true; if(px>.012) return false; vec2 q=(u-vec2(.5,.47))*vec2(w.x/w.y,1.); float r=length(q),a=atan(q.y,q.x); int d=int(f*3.99); if(length((vec2(fract(u.x*n)-.5,0.)*w.x/n+vec2(0.,(u.y-.90)*w.y)))<.012) return true; if(u.y<.10) return false;
  float pe=d==1?6.:d==2?10.:8.; if(r<.055) return true; if(r>.085&&r<.24&&cos(a*pe)>.45+.5*abs(r-.165)/.08) return true; if(r>.27&&r<.315&&cos(a*pe*2.)>.1) return true; vec2 g=vec2(fract(u.x*9.)-.5,fract(u.y*6.5)-.5); return x>.68&&u.y<.84&&abs(g.x)+abs(g.y)<.32; }
 if(k==7){ vec2 m=u*w; float r=w.x*.9; if(m.y<r&&m.x>w.x-r&&length(m-vec2(w.x-r,r))>r) return true; return m.x>w.x*(1.-.55*smoothstep(.72,1.,u.y)); }
 if(k==8){ float c=abs(fract(u.x*max(1.,floor(w.x/.24+.5)))-.5)*2.; return fract(f*13.)<.55&&u.y>.68+.31*sqrt(max(0.,1.-c*c)); }
 return false; }`;
const FS = CUADRO + GSALIDA + CORTE + `in vec2 vU,vM; in vec3 vN,vR; flat in vec4 vC; flat in int vK; flat in vec2 vW; void main(){ float px=length(vR)*ext.x*2.*res.w,f=vC.a; if(fuera(vK,vU,vW,f,px)) discard; vec3 n=normalize(vN),c=vC.rgb; if(dot(n,vR)>0.) n=-n; float ru=.86,ax=.5; vec2 m=vM;
 if(vK==0){ float q=fract(f*7.3); if(q<.3) c=mix(c,vec3(.83,.82,.78),step(.5,fract(m.y*7.))*.8); else if(q<.45) c=mix(c,c*.55+.3,step(.5,fract(m.x*9.))*.5+step(.5,fract(m.y*9.))*.5); if(vU.y<.05||vU.y>.95) c*=.86; }
 else if(vK==1){ if(fract(f*5.7)<.35&&abs(vU.x-.5)<.14&&vU.y>.3&&vU.y<.52) c=mix(c,vec3(1.)-c,.75); if(vU.y<.07) c*=.8; }
 else if(vK==2){ c*=.9+.1*sin(m.x*900.)*step(px,.002); if(vU.y<.07) c*=.72; }
 else if(vK==5){ if(vC.r<0.){ c=vU.x<.3333?vec3(.0,.137,.063):vU.x<.6667?vec3(.86,.85,.82):vec3(.55,.008,.027); vec2 q=(vU-.5)*vW/vW.y; float r=length(q); if(r<.17){ float a=atan(q.x,q.y); c=r>.125&&a<2.2&&a>-2.2&&q.y<.07?vec3(.05,.2,.05):r<.11&&q.y<.07-abs(q.x)*.5?vec3(.19,.09,.035):c; } } }
 else if(vK==7){ float y=vU.y; c=y>.62?mix(c,vec3(.86,.85,.82),step(.62+.05*sin(vU.x*6.+1.),y)):c; float r=length(m-vec2(vW.x*.5,vW.y*.2)); if(r<vW.x*.27) c=vec3(.88,.87,.83); if(r<vW.x*.17) c=vC.rgb*.8; }
 else if(vK==8){ if(f>=1.){ float a=.2; c=mix(c,vec3(.80,.78,.74),step(.5,fract(m.x/a*.5))); } if(vU.y>.9) c*=.9; ax=.4; ru=.7; }
 else if(vK==9){ c=fract(f*9.)<.5?vec3(.78,.77,.73):c; ru=.6; }
 float hi=px<.0016?.95+.05*sin(m.x*2400.)*sin(m.y*2400.):1.; salida(c*hi,n,ru,0.,1.,0.,ax,1); }`;
const VS_S = CUADRO + TELA + `uniform mat4 uSM; uniform vec3 uCm; out vec2 vU; flat out int vK; flat out vec2 vW; flat out float vF; void main(){ vU=aU; vK=int(i1.w+.5); vW=vec2(length(i1.xyz),i0.w); vF=i2.w; gl_Position=uSM*vec4(i0.xyz-uCm+punto(aU,cam.w),1.); if(gl_Position.z<(RZ==1?0.:-1.)) gl_Position.z=RZ==1?0.:-1.; }`;
const FS_S = CUADRO + CORTE + `in vec2 vU; flat in int vK; flat in vec2 vW; flat in float vF; void main(){ if(fuera(vK,vU,vW,vF,1.)) discard; }`;

const malla = (nu, nv) => { const v = [], i = []; for (let b = 0; b <= nv; b++) for (let a = 0; a <= nu; a++) v.push(a / nu, b / nv); for (let b = 0; b < nv; b++) for (let a = 0; a < nu; a++) { const p = b * (nu + 1) + a, q = p + nu + 1; i.push(p, q, p + 1, p + 1, q, q + 1); } return [new Float32Array(v), new Uint16Array(i)]; };
const FINA = new Set([0, 1, 2, 5, 6, 7]);

export function crearTelas(R, W, F, cal) {
  const MAX = [cal.alta ? 260 : 150, cal.alta ? 1500 : 800], LEJ = cal.alta ? 115 : 85, P = { g: prog('telas', VS, FS, { def: '#define MUEVE\n' }), s: prog('telas-sombra', VS_S, FS_S) };
  const G = [malla(8, 6), malla(3, 3)].map(([v, i], k) => { const va = gl.createVertexArray(), b = gl.createBuffer(), e = gl.createBuffer(), n = gl.createBuffer(), d = new Float32Array(MAX[k] * NTE); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, n); gl.bufferData(gl.ARRAY_BUFFER, d.byteLength, gl.DYNAMIC_DRAW); for (let j = 0; j < 3; j++) { gl.enableVertexAttribArray(1 + j); gl.vertexAttribPointer(1 + j, 4, gl.FLOAT, false, NTE * 4, j * 16); gl.vertexAttribDivisor(1 + j, 1); } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, i, gl.STATIC_DRAW); gl.bindVertexArray(null); return { va, n, d, ni: i.length, c: 0, cs: 0, max: MAX[k] }; });
  const TE = { n: 0, pap: [], G }, NP = cal.alta ? 9 : 5, COL = [[.80, .78, .72], [.62, .10, .12], [.10, .22, .48], [.84, .80, .30], [.75, .75, .76]], Y0 = { y: 0, m: 0, d: null }; let tR = 0, cx = 1e9, cz = 1e9;
  /** arma la lista de telas cercanas */
  const junta = cam => {
    for (const g of G) g.c = g.cs = 0; for (const b of W.orden || []) { if (b.d > LEJ) break; const a = b.tel; if (!a) continue; for (let i = 0; i < a.length; i += NTE) { const d = Math.hypot(a[i] - cam.x, a[i + 2] - cam.z), k = FINA.has(a[i + 7]) ? 0 : 1, g = G[k]; if (d > (k ? LEJ * .8 : LEJ) || g.c >= g.max) continue; const o = g.c++ * NTE; for (let j = 0; j < NTE; j++) g.d[o + j] = a[i + j]; } }
    for (const g of G) if (g.c) { gl.bindBuffer(gl.ARRAY_BUFFER, g.n); gl.bufferSubData(gl.ARRAY_BUFFER, 0, g.d, 0, g.c * NTE); } TE.n = G[0].c + G[1].c; cx = cam.x; cz = cam.z;
  };
  /** papeles y bolsas que arrastra el viento */
  const papeles = (cam, dt) => {
    const g = G[1], V = R.viento[2], q = TE.pap; if (R.lluvia > .15 || V < .12) { q.length = 0; return 0; } while (q.length < NP) { const a = Math.random() * 6.283, d = 6 + Math.random() * 30, x = cam.x + Math.cos(a) * d, z = cam.z + Math.sin(a) * d; if (!F.listo(x, z)) break; F.suelo(x, z, cam.y + 1, Y0); q.push({ x, z, y: Y0.y + .1, vx: 0, vy: 0, vz: 0, s: .12 + .16 * Math.random(), f: Math.random(), c: COL[Math.floor(Math.random() * COL.length)], t: 0, p: Y0.y }); }
    let n = 0; for (let i = q.length - 1; i >= 0; i--) { const p = q[i]; p.t -= dt; if (p.t < 0) { p.t = .25; if (Math.hypot(p.x - cam.x, p.z - cam.z) > 48 || !F.listo(p.x, p.z)) { q.splice(i, 1); continue; } F.suelo(p.x, p.z, p.y + 1, Y0); p.p = Y0.y; if (F.rayo(p.x, p.z, p.x + p.vx * .5, p.z + p.vz * .5, p.y + .2) < 1) { p.vx *= -.35; p.vz *= -.35; p.vy += .5; } }
      const r = Math.sin(R.t * .9 + p.f * 40) * .5 + .5, w = V * 4.2 * (.25 + r * r), gi = Math.sin(R.t * 1.9 + p.f * 91); p.vx += (R.viento[0] * w - R.viento[1] * gi * V - p.vx) * Math.min(1, dt * 1.3); p.vz += (R.viento[1] * w + R.viento[0] * gi * V - p.vz) * Math.min(1, dt * 1.3); p.vy += (-1.5 + r * r * V * 3.6 + (p.y < p.p + .15 ? r * 1.4 : 0) - p.vy) * Math.min(1, dt * 1.6); if (p.y > p.p + 3.5) p.vy = Math.min(p.vy, -.3); p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < p.p + .06) { p.y = p.p + .06; p.vy = 0; p.vx *= 1 - dt * 2; p.vz *= 1 - dt * 2; }
      if (g.c + n >= g.max) break; const o = (g.c + n) * NTE, d = g.d; d[o] = p.x; d[o + 1] = p.y; d[o + 2] = p.z; d[o + 3] = p.s; d[o + 4] = p.vx; d[o + 5] = p.vy; d[o + 6] = p.vz; d[o + 7] = 9; d[o + 8] = p.c[0]; d[o + 9] = p.c[1]; d[o + 10] = p.c[2]; d[o + 11] = p.f; n++; }
    if (n) { gl.bindBuffer(gl.ARRAY_BUFFER, g.n); gl.bufferSubData(gl.ARRAY_BUFFER, g.c * NTE * 4, g.d, g.c * NTE, n * NTE); } return n;
  };
  R.previo.push(ctx => { const c = ctx.cam, dt = Math.min(.05, ctx.dt ?? .016); tR -= dt; if (tR < 0 || Math.hypot(c.x - cx, c.z - cz) > 12) { tR = .6; junta(c); } G[1].p = papeles(c, dt); G[0].p = 0; });
  const dib = (Q, u, sombra) => { let q = false; for (const g of G) { const n = g.c + (sombra ? 0 : g.p || 0); if (!n) continue; if (!q) { q = true; gl.disable(gl.CULL_FACE); usar(Q, u); } gl.bindVertexArray(g.va); gl.drawElementsInstanced(gl.TRIANGLES, g.ni, gl.UNSIGNED_SHORT, 0, n); } if (q) { gl.bindVertexArray(null); gl.enable(gl.CULL_FACE); } };
  R.gbuffer.push(c => { c.movil(); dib(P.g); c.fijo(); }); R.somb.push(c => { if (c.i < (cal.alta ? 2 : 1)) dib(P.s, { uSM: c.M, uCm: [c.cam.x, c.cam.y, c.cam.z] }, true); });
  TE.junta = junta; return TE;
}
