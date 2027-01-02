// Materiales PBR sintetizados en la GPU: color+altura en un arreglo sRGB y normal+rugosidad+oclusion en otro.
import { gl, prog, tex, fbo, pantalla, mips, borrarTex, borrarFbo, VS_PANT } from './gl.js';

// indice, tamano del mosaico en metros, relieve en metros
export const MAT = {
  asfalto: [0, 4, .0032], adoquin: [1, 2, .02], terraceria: [2, 4, .05], banqueta: [3, 4, .008], pasto: [4, 2, .05], concreto: [5, 4, .004],
  cantera: [6, 4, .008], andador: [7, 2, .012], aplanado: [8, 4, .0012], block: [9, 1.6, .012], tabique: [10, 1.28, .01], sillar: [11, 2.4, .02],
  tezontle: [12, 2, .03], imper: [13, 4, .004], lamina: [14, 2, .03], azulejo: [15, 1.2, .003], teja: [16, 2, .07], madera: [17, 2, .006],
  metal: [18, 2, .001], corteza: [19, 1, .03], grava: [20, 2, .05], marmol: [21, 2.4, .001], seco: [22, 4, .04], aparente: [23, 2.4, .006],
};
export const NCAPA = 24;

export const RUIDO = `
uint hu(uvec2 p){ p=p*uvec2(1597334673u,3812015801u); uint n=(p.x^p.y)*1597334673u; return n^(n>>15); }
float hs(vec2 p){ ivec2 i=ivec2(floor(p)); return float(hu(uvec2(i))&0xffffffu)/16777215.; }
vec2 hs2(vec2 p){ uint n=hu(uvec2(ivec2(floor(p)))); return vec2(n&0xffffu,(n*747796405u)>>16)/65535.; }
float vn(vec2 p,float q){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); vec2 j=mod(i+1.,q); i=mod(i,q);
  return mix(mix(hs(i),hs(vec2(j.x,i.y)),f.x),mix(hs(vec2(i.x,j.y)),hs(j),f.x),f.y); }
float fbm(vec2 p,float q,int o){ float a=.5,s=0.,n=0.; for(int i=0;i<o;i++){ s+=a*vn(p+float(i)*17.,q); n+=a; a*=.5; p*=2.; q*=2.; } return s/n; }
vec3 vor(vec2 p,float q){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.,id=0.; for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=vec2(x,y),c=mod(i+g,q),o=hs2(c),r=g+o-f; float d=dot(r,r); if(d<a){b=a;a=d;id=hs(c+91.);}else if(d<b)b=d; } return vec3(sqrt(a),sqrt(b)-sqrt(a),id); }
`;
const FS_COLOR = RUIDO + `
in vec2 uv; uniform int uC; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
vec3 gr(float x){return vec3(x);}
// hiladas de piezas: devuelve xy local, z distancia a la junta, w identificador
vec4 pz(vec2 u,vec2 n,float corr){ vec2 p=u*n; float f=floor(p.y); p.x+=corr*mod(f,2.); vec2 i=vec2(mod(floor(p.x),n.x),mod(f,n.y)),l=fract(p); vec2 d=min(l,1.-l)/n; return vec4(l,min(d.x,d.y),hs(i+7.)); }
void main(){ vec2 u=uv; vec3 c=gr(.5); float h=.5,r=.8,met=0.; float g1=fbm(u*4.,4.,6),g2=fbm(u*16.+3.,16.,5),fino=vn(u*512.,512.);
 if(uC==0){ vec3 v=vor(u*340.,340.),w=vor(u*150.+9.,150.); float p=smoothstep(.66,.2,v.x),q=smoothstep(.42,.15,w.x)*step(.35,w.z); c=mix(gr(.082),mix(vec3(.122,.12,.115),vec3(.165,.158,.145),v.z)*(.8+.4*v.z),p*.8); c=mix(c,vec3(.2,.19,.175)*(.7+.5*w.z),q*.3); c*=.8+.4*g1; c*=.94+.12*g2; h=.35+.35*p+.25*q-.2*g2; r=.92-.1*p; }
 else if(uC==1){ vec4 b=pz(u,vec2(10.,20.),.5); float m=smoothstep(.0,.006,b.z),e=smoothstep(0.,.02,b.z); c=mix(vec3(.2,.185,.17),vec3(.34,.27,.24),b.w)*(.7+.5*g2); c=mix(vec3(.12,.11,.095)*(.6+.8*fino),c,m); h=m*(.55+.3*e+.15*b.w)+.1*g2; r=mix(.95,.78,m); }
 else if(uC==2){ vec3 v=vor(u*60.,60.); float p=smoothstep(.4,.1,v.x)*step(.55,v.z); c=mix(vec3(.28,.2,.13),vec3(.42,.33,.24),g1)*(.75+.5*g2); c=mix(c,vec3(.45,.42,.37)*(.6+.6*v.z),p); h=.4*g1+.3*g2+.35*p; r=.96; }
 else if(uC==3){ vec2 k=abs(fract(u*2.)-.5); float j=smoothstep(.496,.489,max(k.x,k.y)); float esc=sin(u.y*1256.6+6.*g2)*.5+.5; vec2 ce=floor(u*2.); float t=hs(ce+3.); c=mix(vec3(.3,.29,.27),vec3(.4,.385,.355),t)*(.72+.5*g1)*(.86+.28*g2)*(.93+.14*fino); float man=smoothstep(.62,.8,fbm(u*9.+5.,9.,4)); c*=1.-.35*man; c=mix(gr(.135),c,j); h=j*(.7+.014*esc)+.12*g2; r=mix(.95,.84+.08*g2,j); }
 else if(uC==4||uC==22){ float a=0.,s=0.; for(int i=0;i<5;i++){ float fi=float(i); vec2 q=u*mat2(1,.0,.0,1)*vec2(150.,46.)+vec2(0.,fi*9.7); q.x+=3.*vn(u*12.+fi*3.,12.); float z=vn(vec2(q.x,q.y),150.); vec3 v=vor(u*(64.+fi*16.)+fi*5.,64.+fi*16.); s=max(s,smoothstep(.5,.0,v.x)*(.55+.45*v.z)); a+=z; } a/=5.;
   vec3 ve=mix(vec3(.055,.095,.022),vec3(.15,.2,.05),s*.8+.3*a),se=mix(vec3(.3,.24,.12),vec3(.46,.38,.2),s); float d=smoothstep(.3,.8,fbm(u*5.+2.,5.,5)); c=uC==4?mix(ve,se*.75,d*.3):mix(se,ve,d*.3); float ti=smoothstep(.56,.8,fbm(u*7.+11.,7.,5)); c=mix(c,vec3(.24,.18,.12)*(.7+.6*g2),ti*(uC==4?.3:.8)); h=s*(1.-.6*ti)+.2*g1; r=.92; }
 else if(uC==5){ float po=smoothstep(.16,.05,vor(u*70.,70.).x)*step(.6,hs(floor(u*70.))); c=gr(.42)*vec3(1.,.98,.94)*(.74+.42*g1)*(.9+.2*g2); c*=1.-.4*po; h=.6+.3*g2-.6*po; r=.86; }
 else if(uC==6){ vec4 b=pz(u,vec2(5.,8.),.5); float m=smoothstep(.0,.0016,b.z); vec3 v=vor(u*120.,120.); c=mix(vec3(.3,.285,.265),vec3(.44,.415,.385),b.w)*(.78+.3*g2)*(.9+.22*g1); c*=1.-.3*smoothstep(.35,.1,v.x)*step(.5,v.z); c=mix(gr(.1),c,m); h=m*(.75+.1*b.w)+.1*g2; r=mix(.95,.68+.16*g2,m); }
 else if(uC==7){ vec4 b=pz(u,vec2(10.,20.),.5); float m=smoothstep(.0,.0035,b.z); c=mix(vec3(.33,.15,.1),vec3(.45,.25,.17),b.w)*(.72+.5*g2); c=mix(vec3(.2,.18,.15),c,m); h=m*(.7+.2*b.w)+.12*g2; r=.88; }
 else if(uC==8){ float gr_=fbm(u*230.,230.,3),pa=fbm(u*vec2(14.,10.),14.,4); c=gr(.84+.1*gr_)*(.93+.12*g1); h=.45*gr_+.4*pa+.1*fino; r=.88+.06*gr_; }
 else if(uC==9){ vec4 b=pz(u,vec2(4.,8.),.5); float m=smoothstep(.0,.0062,b.z); vec3 v=vor(u*150.,150.); float po=smoothstep(.4,.12,v.x)*step(.45,v.z); c=mix(vec3(.34,.335,.325),vec3(.45,.44,.42),b.w)*(.82+.3*g2); c*=1.-.35*po; c=mix(vec3(.52,.5,.47)*(.8+.3*g2),c,m); h=mix(.45+.2*g2,.9-.25*po,m); r=.94; }
 else if(uC==10){ vec4 b=pz(u,vec2(5.,16.),.5); float m=smoothstep(.0,.0065,b.z); c=mix(vec3(.36,.13,.075),vec3(.52,.24,.14),b.w)*(.72+.5*g2); c=mix(vec3(.5,.47,.42)*(.75+.4*g2),c,m); h=mix(.3+.2*g2,.9-.15*g2,m); r=.9; }
 else if(uC==11){ vec4 b=pz(u,vec2(4.,7.),.5); float m=smoothstep(.0,.004,b.z),e=smoothstep(0.,.02,b.z); vec3 v=vor(u*90.,90.); c=mix(vec3(.36,.33,.3),vec3(.5,.455,.41),b.w)*(.74+.42*g2)*(.88+.24*g1); c*=1.-.22*smoothstep(.4,.1,v.x)*step(.5,v.z); c=mix(vec3(.3,.28,.25),c,m); h=m*(.5+.35*e)+.2*g2; r=.88; }
 else if(uC==12){ vec3 v=vor(u*9.+.35*vec2(g2,g1),9.); float m=smoothstep(.03,.11,v.y); vec3 w=vor(u*150.,150.); float po=smoothstep(.45,.1,w.x); c=mix(vec3(.13,.045,.035),vec3(.27,.1,.075),v.z)*(.7+.6*g2); c*=1.-.5*po; c=mix(vec3(.42,.38,.33)*(.7+.5*g2),c,m); h=mix(.25,.65+.3*v.z-.3*po,m); r=.95; }
 else if(uC==13){ float ju=smoothstep(.492,.484,abs(fract(u.x*4.)-.5)); float br=fbm(vec2(u.x*30.,u.y*6.),30.,4); c=vec3(.95,.93,.9)*(.7+.35*g1)*(.84+.25*br); float ch=smoothstep(.6,.74,fbm(u*6.+4.,6.,5)); c=mix(c,gr(.45)*(.7+.6*g2),ch*.6); c*=mix(.72,1.,ju); h=.5+.25*br+.2*(1.-ju); r=.8+.12*ch; }
 else if(uC==14){ float o=sin(u.x*6.28318*26.)*.5+.5; float he=step(.985,fract(u.y*2.)); c=gr(.62)*(.8+.3*g1)*vec3(1.,1.01,1.02); float ox=smoothstep(.56,.8,fbm(u*vec2(7.,3.)+2.,7.,6)); c=mix(c,vec3(.25,.1,.045)*(.6+.8*g2),ox); h=o*.9+.1*he; r=mix(.42,.9,ox)+.1*g2; met=.85*(1.-ox); }
 else if(uC==15){ vec4 b=pz(u,vec2(6.,6.),0.); float m=smoothstep(.0,.0035,b.z); c=gr(.86+.1*b.w)*(.95+.07*g1); c=mix(gr(.35),c,m); h=m; r=mix(.9,.16+.1*g2,m); }
 else if(uC==16){ vec2 p=u*vec2(9.,5.); float f=floor(p.y); vec2 l=fract(p); float cu=sin(l.x*3.14159); float id=hs(vec2(mod(floor(p.x),9.),mod(f,5.))); c=mix(vec3(.38,.15,.08),vec3(.56,.27,.15),id)*(.65+.55*g2)*(.55+.45*cu); c=mix(c,vec3(.12,.13,.07),smoothstep(.62,.8,g1)*.5); h=cu*.75+.25*(1.-l.y); r=.9; }
 else if(uC==17){ float t=floor(u.x*12.); float v=fbm(vec2(u.x*90.+t*7.,u.y*5.),90.,5),j=smoothstep(.0,.03,min(fract(u.x*12.),1.-fract(u.x*12.))); c=mix(vec3(.55,.5,.45),vec3(.9,.85,.78),v)*(.75+.4*hs(vec2(t,3.))); c*=mix(.35,1.,j); h=.3*v+.6*j; r=.72; }
 else if(uC==18){ float ra=smoothstep(.6,.85,fbm(u*vec2(30.,4.),30.,4)); c=gr(.9)*(.92+.1*g1); float ox=smoothstep(.72,.86,fbm(u*8.+8.,8.,6)); c=mix(c,vec3(.3,.13,.06)*(.6+.8*g2),ox*.85); h=.6+.2*g2-.3*ox; r=mix(.45+.1*ra,.9,ox); }
 else if(uC==19){ float v=fbm(vec2(u.x*14.+2.*g1,u.y*3.),14.,6),e=smoothstep(.35,.65,v); c=mix(vec3(.1,.075,.055),vec3(.34,.28,.22),e)*(.7+.6*g2); h=e*.8+.2*g2; r=.95; }
 else if(uC==20){ vec3 v=vor(u*44.,44.); float p=sqrt(max(0.,1.-v.x*v.x*1.6)); c=mix(vec3(.22,.21,.2),vec3(.42,.4,.37),v.z)*(.45+.6*p)*(.8+.35*g2); h=p*(.5+.5*v.z); r=.9; }
 else if(uC==21){ vec4 b=pz(u,vec2(3.,4.),0.); float m=smoothstep(.0,.0012,b.z); float ve=abs(fbm(u*5.+2.*g2,5.,6)-.5); c=mix(gr(.45),gr(.86),smoothstep(.0,.07,ve))*(.86+.16*b.w)*vec3(1.,.985,.95); c=mix(gr(.3),c,m); h=m; r=mix(.7,.14+.06*g2,m); }
 else { vec4 b=pz(u,vec2(2.,1.),0.); float m=smoothstep(.0,.004,b.z); vec2 q=abs(fract(u*4.)-.5); float ag=smoothstep(.035,.02,length(fract(u*vec2(4.,4.))-.5)); float ta=fbm(vec2(u.x*3.,u.y*40.),40.,4); c=vec3(.46,.445,.42)*(.76+.3*g1)*(.95+.07*ta)*(.9+.2*g2); c*=1.-.7*ag; float po=smoothstep(.2,.05,vor(u*60.,60.).x)*step(.7,hs(floor(u*60.)+2.)); c*=1.-.45*po; h=.7*m+.05*ta-.5*ag-.4*po; r=.88; }
 o0=vec4(clamp(c,0.,1.),clamp(h,0.,1.)); o1=vec4(r,met,h,1.); }`;
const FS_NORMAL = `
in vec2 uv; uniform sampler2D tH; uniform float uE,uT; out vec4 o;
void main(){ vec2 s=1./vec2(textureSize(tH,0)); float h=textureLod(tH,uv,0.).b; vec2 d=vec2(0);
 d.x=textureLod(tH,fract(uv+vec2(s.x,0)),0.).b-textureLod(tH,fract(uv-vec2(s.x,0)),0.).b; d.y=textureLod(tH,fract(uv+vec2(0,s.y)),0.).b-textureLod(tH,fract(uv-vec2(0,s.y)),0.).b;
 vec3 n=normalize(vec3(-d*uE/(2.*s*uT),1.)); float a=0.,b=0.; for(int i=0;i<12;i++){ float f=float(i)*2.4,q=(.5+float(i))*s.x*1.3; a+=textureLod(tH,fract(uv+vec2(cos(f),sin(f))*q),0.).b; } a/=12.; float ao=clamp(1.-max(a-h,0.)*1.7*clamp(uE/.004,.2,1.),.25,1.);
 o=vec4(n.xy*.5+.5,textureLod(tH,uv,0.).r,ao); }`;
// mapa macro de 32 m: grietas, bacheo, mugre y charcos
const FS_MACRO = RUIDO + `in vec2 uv; out vec4 o; float gri(vec2 u,float q){ vec2 w=u*q+.9*vec2(fbm(u*q*2.,q*2.,4),fbm(u*q*2.+9.,q*2.,4)); vec3 v=vor(w,q); return v.y; }
void main(){ vec2 u=uv; float m=fbm(u*6.,6.,6); float g=smoothstep(.028,.0,gri(u,7.))*smoothstep(.4,.58,m)+.75*smoothstep(.05,.0,gri(u+.3,26.))*smoothstep(.56,.7,fbm(u*5.+3.,5.,4))+.8*smoothstep(.014,.0,gri(u+.7,4.));
 float b=0.; for(int i=0;i<2;i++){ float q=i==0?6.:11.; vec2 p=u*q+float(i)*.5,c=mod(floor(p),q); vec2 h=hs2(c+float(i)*31.); if(h.x>.8){ vec2 l=abs(fract(p)-.5-.2*(hs2(c+5.)-.5)); vec2 t=vec2(.12+.26*h.y,.1+.25*hs(c+8.)); b=max(b,step(l.x,t.x)*step(l.y,t.y)*(.5+.5*hs(c+2.))); } }
 float su=fbm(u*11.+2.,11.,7); float ch=fbm(u*5.+7.,5.,5)*.75+.25*fbm(u*24.,24.,4); o=vec4(clamp(g,0.,1.),b,su,ch); }`;

export function crearMateriales(tam, alAvanzar) {
  const A = tex({ f: 'srgb', w: tam, h: tam, d: NCAPA, arr: true, mip: true, rep: true, aniso: 8 }), B = tex({ f: 'rgba8', w: tam, h: tam, d: NCAPA, arr: true, mip: true, rep: true, aniso: 4 });
  const tmp = tex({ f: 'rgba16f', w: tam, h: tam, lin: false }), pc = prog('mat-color', VS_PANT, FS_COLOR), pn = prog('mat-normal', VS_PANT, FS_NORMAL), pm = prog('mat-macro', VS_PANT, FS_MACRO);
  const info = Object.values(MAT); let i = 0;
  const M = tex({ f: 'rgba8', w: tam * 2, h: tam * 2, mip: true, rep: true, aniso: 4 });
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
  const paso = () => {
    if (i < NCAPA) {
      const [c, t, e] = info[i], f = fbo([[A, c], tmp]), g = fbo([[B, c]]);
      pantalla(pc, { uC: c }, f); pantalla(pn, { tH: tmp, uE: e, uT: t }, g); borrarFbo(f); borrarFbo(g); i++;
    } else if (i === NCAPA) { const f = fbo([M]); pantalla(pm, {}, f); borrarFbo(f); mips(A); mips(B); mips(M); borrarTex(tmp); i++; }
    alAvanzar && alAvanzar(i / (NCAPA + 1)); return i > NCAPA;
  };
  return { A, B, M, paso };
}
