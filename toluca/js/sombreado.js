// GLSL compartido: bloque de datos por cuadro, empaquetado del bufer geometrico y materiales de la ciudad.
import { MAT, RUIDO } from './materiales.js';
import { M } from './geo.js';

export const CUADRO = `
layout(std140) uniform Cuadro{ mat4 VP,VPn,VPa,VPi,VM; vec4 cam,dcam,sol,solC,res,jit,cli,vie,hor,ext; mat4 SM[4]; vec4 SR[4]; };
// cam: posicion,tiempo | dcam: avance,dt | sol: direccion luz,1=sol 0=luna | solC: color,noche | res: ancho,alto,inv | jit: temblor ndc,cerca,cuadro
// cli: mojado,lluvia,charcos,viento | vie: dir viento xz,nublado,neblina | hor: hora,lamparas,ventanas encendidas,calidad | ext: tan(fovy/2),aspecto,-,-
float lineal(float d){ return RZ==1?jit.z/max(d,1e-9):jit.z/max(1.-d,1e-7); }
bool esCielo(float d){ return RZ==1?d<=0.:d>=1.; }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
float ignT(vec2 p){ return ign(p+5.588238*mod(jit.w,64.)); }
float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 h13(float p){ vec3 q=fract(vec3(p)*vec3(.1031,.103,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
vec2 octE(vec3 n){ n/=abs(n.x)+abs(n.y)+abs(n.z); vec2 p=n.xz; if(n.y<0.) p=(1.-abs(p.yx))*vec2(p.x>=0.?1.:-1.,p.y>=0.?1.:-1.); return p*.5+.5; }
vec3 octN(vec2 e){ e=e*2.-1.; vec3 v=vec3(e.x,1.-abs(e.x)-abs(e.y),e.y); if(v.y<0.) v.xz=(1.-abs(v.zx))*vec2(v.x>=0.?1.:-1.,v.z>=0.?1.:-1.); return normalize(v); }
vec3 puntoRel(vec2 uv,float d){ vec4 w=VPi*vec4(uv*2.-1.,RZ==1?max(d,1e-7):d*2.-1.,1.); return w.xyz/w.w; }
// luz de semaforo: ciclo de 62 s, dos fases
int semaforo(float ctl,int fase,float t){ float c=mod(t+ctl*9.7,62.); if(fase==1) c=mod(c+31.,62.); return c<25.?2:c<28.5?1:0; }
`;
export const GSALIDA = `
layout(location=0) out vec4 g0; layout(location=1) out vec4 g1; layout(location=2) out vec4 g2;
#ifdef MUEVE
layout(location=3) out vec2 g3; in vec4 vAc,vAn;
#endif
float codE(float i){ return log2(1.+max(i,0.))/10.; }
void salida(vec3 alb,vec3 n,float ru,float met,float ao,float emi,float aux,int clase){
 vec3 nx=dFdx(n),ny=dFdy(n); float va=min((dot(nx,nx)+dot(ny,ny))*.35,.16); ru=clamp(sqrt(ru*ru+va*(clase==3?.12:1.)),.03,1.);
 g0=vec4(sqrt(clamp(alb,0.,1.)),ao); g1=vec4(octE(n),ru,(float(clase)+.25)/3.); g2=vec4(met,clamp(codE(emi),0.,1.),aux,1.);
#ifdef MUEVE
 g3=vAc.xy/vAc.w-vAn.xy/vAn.w;
#endif
}
`;
// tabla de materiales -> capa, tamano, relieve
const nm = 72, TAB = Array.from({ length: nm }, () => [18, 2, 0]); for (const k in MAT) TAB[M[k]] = MAT[k];
const pon = (k, b, e, r) => { TAB[M[k]] = [MAT[b][0], e || MAT[b][1], r]; };
pon('ventana', 'metal', 2, 0); pon('cortina', 'metal', 2, 1); pon('porton', 'metal', 2, 1); pon('letrero', 'metal', 2, 0); pon('vial', 'asfalto', 4, 1); pon('vidrio', 'metal', 2, 0); pon('liso', 'metal', 2, 0); pon('agua', 'metal', 2, 0);
pon('reja', 'metal', 1, .5); pon('baranda', 'metal', 1, .5); pon('malla', 'metal', 1, .5); pon('pintura', 'concreto', 4, 1); pon('vitral', 'metal', 2, 0); pon('trasluz', 'metal', 2, 0); pon('seto', 'metal', 2, 0); pon('reloj', 'metal', 2, 0); pon('interior', 'metal', 2, 0); pon('panel', 'metal', 2, 0); pon('butaca', 'metal', 2, 0); pon('mural', 'concreto', 4, 1); pon('herreria', 'metal', 1, .5); pon('lona', 'metal', 2, 1); pon('viejo', 'aplanado', 4, 1); pon('volcan', 'tezontle', 2, 1); pon('pintab', 'tabique', 0, 1); pon('sintetico', 'pasto', 0, .6); for (let i = 0; i < 16; i++) TAB[M.fachada + i] = [MAT.aplanado[0], 4, 1]; TAB.forEach(t => { if (t[2] && t[2] < .2) t[2] = 1; }); TAB[M.metal] = [18, 2, .3];
export const TABLA = `const vec3 TAB[${nm}]=vec3[${nm}](${TAB.map(t => `vec3(${t[0]}.,${(1 / t[1]).toFixed(5)},${t[2].toFixed(2)})`).join(',')});`;

export const VS_BLOQUE = CUADRO + `
layout(location=0) in vec4 aP; layout(location=1) in vec4 aN; layout(location=2) in vec4 aC; layout(location=3) in vec2 aU;
uniform vec3 uO; out vec3 vR,vN; out vec4 vC; out vec2 vU; out float vAO; flat out int vM;
void main(){ vR=aP.xyz/64.+uO; vN=aN.xyz; vAO=aN.w; vC=aC; vU=aU/64.; vM=int(aP.w+.5); gl_Position=VP*vec4(vR,1.); 
#ifdef PINTURA
 gl_Position.z+=(RZ==1?1.:-1.)*gl_Position.w*.00002+(RZ==1?1.:-2.)*jit.z*.0006;
#endif
}`;

/** interiores, ventanas y demas piezas dibujadas por el sombreador */
export const PIEZA0 = `
struct Sup{ vec3 al,n; float ru,me,ao,em,ax; int cl; };
float cajaS(vec2 p,vec4 r,vec2 w){ vec2 a=smoothstep(r.xy-w,r.xy+w,p)*(1.-smoothstep(r.zw-w,r.zw+w,p)); return a.x*a.y; }
float linea(float x,float p,float g,float w){ float d=abs(fract(x/p+.5)-.5)*p; float c=min(1.,2.*g/max(p,1e-4)); return mix(smoothstep(g+w,g-w,d),c,smoothstep(.25*p,.6*p,w)); }
`;
const PIEZAS = `#ifdef ESPECIAL
vec3 pared(float s){ vec3 h=h13(s*91.7); return h.x<.4?vec3(.82,.79,.72):h.x<.55?vec3(.75,.62,.45):h.x<.7?vec3(.55,.66,.68):h.x<.82?vec3(.72,.5,.44):vec3(.6,.66,.5); }
bool gAula=false;
vec3 ropa(float k){ vec3 h=h13(k*713.+3.); return h.x<.24?vec3(.86,.85,.82):h.x<.42?vec3(.05,.05,.06):h.x<.56?vec3(.1,.15,.28):h.x<.66?vec3(.42,.38,.32):h.x<.76?vec3(.5,.08,.09):h.x<.84?vec3(.18,.28,.2):h.x<.92?vec3(.72,.56,.42):vec3(.7,.42,.5); }
// mobiliario del local en un plano: maniquies, percheros, mesas y mostradores. q en metros desde el piso
vec4 muebles(vec2 q,float k,int tp){ float c=floor(q.x/1.45),x=mod(q.x,1.45)-.725,y=q.y; vec3 r=h13(c*17.3+k*311.),o=vec3(0); float a=0.;
 if(tp==0&&r.x<.52){ x+=(r.y-.5)*.4; y-=.16; float s=smoothstep(.24,-.24,x+.06)*.45+.6; float wl=.055,lg=step(abs(abs(x)-.085),wl)*step(0.,y)*step(y,.96),to=step(abs(x),mix(.125,.2,smoothstep(1.,1.4,y)))*step(.9,y)*step(y,1.47-.35*abs(x)),ar=step(abs(abs(x)-mix(.285,.215,smoothstep(.8,1.42,y))),.038)*step(.78,y)*step(y,1.42),fa=step(abs(x),mix(.27,.14,smoothstep(.38,.98,y)))*step(.38,y)*step(y,1.); float hd=step(length(vec2(x,(y-1.63)*.78)),.092)+step(abs(x),.045)*step(1.4,y)*step(y,1.6);
  if(lg>0.||ar>0.||hd>0.){ o=vec3(.84,.8,.76); a=1.; } if(lg>0.&&r.y<.55){ o=ropa(fract(r.z*5.3))*.75; } if(fa>0.&&r.y>=.55){ o=ropa(fract(r.z*5.3)); a=1.; } if(to>0.||(ar>0.&&y>1.02&&r.z>.3)){ o=ropa(r.z); a=1.; } o*=s; if(q.y<.16&&abs(x)<.33){ o=vec3(.82); a=1.; } }
 else if(tp==0){ if(abs(x)<.68&&(abs(y-1.44)<.014||(abs(abs(x)-.66)<.014&&y<1.44))){ o=vec3(.55); a=1.; } float n=floor(x/.06),f=fract(x/.06),l=.55+.35*h11(c*3.+floor(n/4.)+k); if(abs(x)<.62&&y<1.4&&y>1.4-l){ o=ropa(h11(floor(n/3.)*1.7+c*9.+k))*(.45+.6*sin(f*3.1416)); a=1.; } }
 else if(tp==1){ if(y<.82&&abs(x)<.6){ o=y>.76?vec3(.8):abs(x)>.54||y<.06?vec3(.55,.42,.3):vec3(.62,.47,.34)*(.7+.3*step(.03,mod(y,.25))); a=1.; } float n=floor(x/.3),f=(fract(x/.3)-.5)*.3; vec3 g=h13(n*7.+c*31.+k*9.); float hh=.1+.22*g.x; if(abs(x)<.58&&y>=.82&&y<.82+hh&&abs(f)<.05+.07*g.y*(1.-.5*(y-.82)/hh)){ o=mix(ropa(g.z),vec3(.8,.75,.65),.25)*(.7+.3*smoothstep(-.1,.1,-f)); a=1.; } }
 else if(tp==2){ if(y<.9&&abs(x)<.64){ o=y>.86?vec3(.9):vec3(.78)*(.9+.1*step(.02,abs(x))); a=1.; } float n=floor(x/.34),f=(fract(x/.34)-.5)*.34; if(abs(x)<.6&&y>=.9&&y<1.12&&abs(f)<.13){ vec3 g=h13(n*3.+c*13.+k); o=abs(f)<.118&&y>.925&&y<1.105?mix(vec3(.2,.45,.9),vec3(.9,.5,.3),g.x)*(.5+.8*fract(y*9.+g.y)):vec3(.04); a=abs(f)<.118?2.:1.; } }
 else if(tp==4){ float n=floor(q.x/.72),xx=mod(q.x,.72)-.36; vec3 mt=vec3(.13,.14,.15),pl=r.y<.5?vec3(.12,.22,.42):vec3(.16,.34,.26); if(abs(xx+.02)<.2&&y>.43&&y<.47){ o=pl; a=1.; } else if(abs(xx-.16)<.025&&y>.47&&y<.86){ o=pl*.8; a=1.; } else if(xx>-.34&&xx<-.02&&y>.7&&y<.735){ o=vec3(.62,.46,.3); a=1.; } else if((abs(xx+.17)<.012||abs(xx-.17)<.012)&&y<.44){ o=mt; a=1.; } }
 else { if(y<1.08){ o=y>1.03?vec3(.3,.24,.2):y>.6?vec3(.85,.78,.66)*(.55+.5*fract(floor(x*6.)*.37+floor(y*9.)*.61)):ropa(k*3.1)*(.75+.25*step(.02,abs(fract(x/.12)-.5)*.12)); a=1.; } else if(y<1.5&&abs(x+.2)<.16){ o=vec3(.7,.71,.72)*(.6+.4*smoothstep(.16,-.1,x+.2)); a=1.; } }
 return vec4(o,a); }
// cuarto visto por la ventana. d.z>0 hacia adentro
vec3 cuarto(vec2 p,vec2 W,vec3 d,float s,bool tie,int gi,float noche,float pren,out float emi){
 float D=tie?4.+4.*h11(s*37.):2.6+2.2*h11(s*53.); vec2 a=vec2(-.45,tie?-.02:-.92),b=W+vec2(.45,tie?.55:.5); d.xy+=vec2(1e-5);
 float tx=((d.x>0.?b.x:a.x)-p.x)/d.x,ty=((d.y>0.?b.y:a.y)-p.y)/d.y,tz=D/max(d.z,1e-4),t=min(min(tx,ty),tz); vec3 h=vec3(p,0.)+d*t; vec3 pa=pared(s),c; emi=0.; int tp=int(h11(s*77.1)*3.99); if(tp==1&&h11(s*5.3)<.4) tp=0; if(gi>=0) tp=gi; if(gAula) tp=4; bool luzT=tie&&!gAula;
 if(tie){ for(int i=0;i<2;i++){ float z=i==0?.7+.5*h11(s*19.):D*.56,u=z/max(d.z,1e-4); if(u<t&&(i==1||tp!=3)){ vec2 q=p+d.xy*u-vec2(0.,a.y); if(q.x>.05&&q.x<W.x-.05){ vec4 f=muebles(q,s+float(i)*3.7,gi<0&&tp==1&&i==0&&h11(s*3.3)<.5?0:tp); if(f.a>0.){ emi=gAula?pren*noche*.9:f.a>1.5?2.2:1.35; return f.rgb*(i==0?1.:.8)*(gAula&&emi<.02?.5:1.); } } } } }
 if(t==ty){ if(d.y>0.){ c=vec3(.8); vec2 l=abs(vec2(h.x-W.x*.5,mod(h.z,2.2)-1.1)); float f=tie?step(l.x,.62)*step(l.y,.07):step(length(vec2(h.x-W.x*.5,h.z-D*.45)),.13); emi=f*(luzT?6.:noche*pren*8.); c=mix(c,vec3(1.,.97,.9),f); } else { vec2 g=floor(h.xz*3.); c=mix(vec3(.45,.38,.3),vec3(.62,.58,.5),mod(g.x+g.y,2.)*.35+.3*h11(s*11.)); } }
 else { vec2 q=t==tz?vec2(h.x,h.y-a.y):vec2(h.z+7.,h.y-a.y); c=pa*(.9+.1*sin(q.y*.7));
  if(tie&&tp==3&&q.y>1.9){ float n=floor(q.x/1.2); if(abs(mod(q.x,1.2)-.6)<.54&&q.y<2.55){ vec2 g=vec2(mod(q.x,1.2)-.1,q.y-1.95); c=g.x<.42?mix(vec3(.8,.4,.15),vec3(.3,.55,.2),h11(n+s))*(.6+.5*fract(g.x*5.+g.y*3.)):vec3(.06)+.8*step(.55,fract(g.y/.09))*step(g.x,.55+.4*h11(floor(g.y/.09)+n)); emi=1.9; } }
  else if(tie&&tp==0&&t==tz){ float y2=mod(q.y-.3,1.25),n=floor(q.x/.065),f=fract(q.x/.065); c=vec3(.72,.7,.66)*(.9+.1*h11(floor(q.x/1.3))); if(y2<1.05&&q.y>.3&&q.y<2.75&&y2>.25+.25*h11(floor(q.x/1.3)+floor(q.y/1.25)*3.)&&abs(mod(q.x,1.3)-.65)<.56) c=ropa(h11(floor(n/4.)*1.3+floor(q.y/1.25)*7.+s*3.))*(.45+.6*sin(f*3.1416)); }
  else if(gAula){ c=q.y<1.?vec3(.2,.42,.32):vec3(.84,.82,.75); if(t==tz){ vec2 k=abs(q-vec2(W.x*.5,1.65)); if(k.x<1.5&&k.y<.6) c=k.x>1.44||k.y>.54?vec3(.4,.3,.2):vec3(.9,.91,.92); } }
  else if(tie&&tp==3){ c=q.y<1.05?mix(vec3(.5,.12,.08),vec3(.12,.3,.3),step(.5,h11(s*9.1)))*(.85+.15*step(.02,mod(q.x,.2))):c; vec2 k=abs(vec2(mod(q.x,1.3)-.65,q.y-1.75)); if(k.x<.34&&k.y<.24) c=k.x>.31||k.y>.21?vec3(.1):mix(vec3(.75,.5,.2),vec3(.3,.45,.6),h11(floor(q.x/1.3)+s*3.)); }
  else if(tie){ float al=b.y-a.y-.75; float fi=floor(q.y/.38),fy=fract(q.y/.38); if(q.y<al&&q.y>.12){ float an=.09+.12*h21(vec2(fi,s*31.)); float k=floor(q.x/an),r0=h11(s*23.7); vec3 r=h13(floor(k/(1.+floor(r0*3.)))*7.3+fi*31.+s*517.); float al2=.45+.45*r.y; vec3 pr=r0<.35?mix(vec3(.72,.68,.6),vec3(.2,.16,.13),step(.5,r.x))*(.6+.5*r.y):mix(vec3(r.x*r.x,r.z*.8,.15+.5*r.y),vec3(.85,.8,.72),.35+.3*r.y); pr=mix(pr,vec3(.7,.13,.08),step(.86,r.z)); c=fy<al2&&fract(q.x/an)>.08?pr*(.75+.25*fy):vec3(.11,.1,.1); c=mix(c,vec3(.72,.72,.7),step(.93,fy)); } }
  else if(t==tz){ float mx=W.x*h11(s*71.); vec2 m=abs(q-vec2(mx,.95)); vec3 r=h13(s*171.); if(m.x<.55&&q.y<1.+r.x*.9) c=mix(vec3(.32,.2,.12),vec3(.5,.42,.35),r.y)*(.8+.2*step(.02,abs(m.x-.27))); else { vec2 cu=abs(q-vec2(mx+1.1-2.2*r.z,1.75)); if(cu.x<.28&&cu.y<.2) c=cu.x>.25||cu.y>.17?vec3(.15,.1,.07):mix(vec3(.3,.4,.5),vec3(.7,.5,.3),r.x); } }
  else if(q.y<.1) c*=.6; }
 float prof=h.z/D; c*=mix(1.,.55,prof)*(1.-.35*smoothstep(.25,0.,min(min(h.x-a.x,b.x-h.x),min(h.y-a.y,b.y-h.y))));
 float lu=tie?.55:.5*exp(-h.z*.5)+.045; if(pren>0.&&emi<.5) emi=max(emi,(luzT?1.1:noche*.9)*mix(1.,.5,prof)); return c*mix(lu,1.,step(.02,emi)); }
// p: metros desde la esquina; W: ancho,alto; d: vista en el marco de la fachada
void ventanaS(inout Sup S,vec2 p,vec2 W,int ti,float s,vec3 d,mat3 F,vec2 fw){
 gAula=(ti&7)==5;  vec2 w=max(fw,1e-4)*.6; int co=ti&7,dv=(ti>>4)&3; bool tie=(ti&128)!=0; int gi=tie&&(ti&8)!=0?dv:-1; if(gi>=0) dv=0; float n=tie?max(1.,floor(W.x/1.5)):dv==0?1.:dv==1?(W.x>.95?2.:1.):dv==2?max(1.,floor(W.x/1.15+.5)):max(2.,floor(W.x/.42+.5)); float cw=W.x/n,cx=mod(p.x,cw),pa=floor(p.x/cw); float g=dv==3?.03:.045;
 float m=max(max(linea(p.x,cw,g*.6,w.x),smoothstep(g+w.x,g-w.x,min(p.x,W.x-p.x))),smoothstep(g+w.y,g-w.y,min(p.y,W.y-p.y))); if(dv>=2&&W.y>1.3) m=max(m,smoothstep(g*.6+w.y,g*.6-w.y,abs(p.y-W.y*(dv==3?.5:.74)))); if(dv==3) m=max(m,linea(p.y,W.y/max(2.,floor(W.y/.45)),.012,w.y));
 vec3 cm=co==0?vec3(.62,.63,.64):co==1?vec3(.055,.055,.06):co==2?vec3(.2,.115,.06):co==3?vec3(.17,.12,.07):co==4?vec3(.16,.3,.24):vec3(.75);
 float noche=solC.w,hs=h11(s*131.+3.1),pren=step(hs,gAula?.05:tie?mix(.9,.45,smoothstep(21.,23.5,hor.x)+step(hor.x,7.)):hor.z); float em; vec3 dd=d; dd.z=max(dd.z,.05); vec3 c=cuarto(p,W,dd,s,tie||gAula,gi,noche,pren,em);
 // cortinas detras del vidrio
 if((ti&64)!=0||(!tie&&!gAula&&h11(s*17.)<.55)){ vec2 q=p+dd.xy/dd.z*.08; float k=h11(s*29.),ab=k<.35?1.:k<.75?.33:.0; float cv=step(min(q.x,W.x-q.x),W.x*.5*ab+.02); if(k>.9) cv=step(W.y*(.35+.4*h11(s*5.)),q.y); if(cv>.5){ float pl=sin(q.x*46.+sin(q.x*13.+s*40.)*2.); vec3 tc=h11(s*67.)<.6?vec3(.85,.83,.78):h11(s*67.)<.75?vec3(.5,.16,.14):h11(s*67.)<.88?vec3(.35,.42,.5):vec3(.72,.6,.42); c=tc*(.42+.13*pl); em=pren*noche*.55; if(co==1&&dv==2){ c=vec3(.7)*(.45+.25*linea(q.y,.05,.014,w.y)); } } }
 vec3 tin=co==1&&dv==2?vec3(.62,.7,.72):vec3(.9,.94,.92); S.al=c*tin; S.cl=3; S.ru=.045; S.me=0.; S.em=em; S.ax=0.; S.ao=1.; vec2 il=vec2(h11(s*41.+pa)-.5,h11(s*43.+pa)-.5)*.012+.0016*vec2(sin(p.y*7.+s*30.),sin(p.x*6.+s*20.)); S.n=normalize(F*vec3(il,1.));
 float mug=smoothstep(.25,.0,min(p.y,.3))*.25; S.al=mix(S.al,vec3(.35,.33,.3),mug*.5); S.ru+=mug*.3;
 if(m>.5){ S.al=cm; S.cl=0; S.ru=co==2?.7:.42; S.me=co<2?.5:.1; S.em=0.; S.n=F*normalize(vec3((cx<cw*.5?1.:-1.)*.25*(1.-smoothstep(0.,g,abs(min(cx,cw-cx)-g*.5))),0.,1.)); }
 if((ti&8)!=0&&!tie){ vec2 q=p-dd.xy/dd.z*.07; float b=max(linea(q.x,.115,.0075,w.x),max(smoothstep(.014+w.y,.014-w.y,abs(q.y-.1)),max(smoothstep(.014+w.y,.014-w.y,abs(q.y-W.y+.1)),smoothstep(.01+w.y,.01-w.y,abs(q.y-W.y*.5))))); if(h11(s*19.)<.4){ vec2 r=vec2(mod(q.x,.23)-.115,q.y-W.y*.5); b=max(b,smoothstep(.01+w.x,.01-w.x,abs(length(r)-.1))); } float sm=max(linea(p.x+.05,.115,.0075,w.x),0.); S.al*=1.-.35*sm; if(b>.5||(b>.12&&b>ignT(gl_FragCoord.xy))){ S.al=co==0?vec3(.72):vec3(.035); S.cl=0; S.ru=.55; S.me=.2; S.em=0.; S.n=F[2]; } }
}
#endif
`;

export const FS_BLOQUE = CUADRO + GSALIDA + TABLA + PIEZA0 + PIEZAS + `
in vec3 vR,vN; in vec4 vC; in vec2 vU; in float vAO; flat in int vM; uniform sampler2DArray tA,tB,tLe; uniform sampler2D tMa; uniform float uDis; uniform vec2 uBl;
mat3 marcoTBN(vec3 N,vec3 p,vec2 u){ vec3 a=dFdx(p),b=dFdy(p); vec2 c=dFdx(u),d=dFdy(u); vec3 q=cross(b,N),r=cross(N,a); vec3 T=q*c.x+r*d.x,B=q*c.y+r*d.y; float i=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20)); return mat3(T*i,B*i,N); }
void main(){
 int m=vM; vec2 px=gl_FragCoord.xy;
#ifdef DISUELVE
 { float z=ign(px+37.*mod(jit.w,8.)); if(uDis>0.?z>uDis:z<1.+uDis) discard; }
#endif
 vec2 fw=fwidth(vU),gx=dFdx(vU),gy=dFdy(vU); vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; vec3 V=normalize(-vR); vec3 tb=TAB[m]; bool piso=N.y>.7; vec2 uvb=vU; float dist=length(vR);
 vec2 uvt=uvb*tb.y; if(!piso&&m<48) uvt+=vec2(h11(vC.a*77.),h11(vC.a*31.)*.5); vec4 a=texture(tA,vec3(uvt,tb.x)),b=texture(tB,vec3(uvt,tb.x));
 vec2 uvm=piso?uvb/32.:vec2(uvb.x/17.+vC.a*7.3,uvb.y/23.+vC.a*3.1); vec4 ma=texture(tMa,uvm); float lq=log2(max(.5*(fw.x+fw.y),1e-6)*float(textureSize(tMa,0).x));
#define MA(q,k) textureLod(tMa,q,lq+(k))
#ifdef SUELO
 { vec2 r=mat2(.8,.6,-.6,.8)*uvb*tb.y*.37; vec4 a2=texture(tA,vec3(r,tb.x)); float k=m>=24||m==${M.banqueta}||m==${M.cantera}||m==${M.andador}||m==${M.adoquin}?.0:smoothstep(.3,.7,ma.b)*.75; a=mix(a,a2,k); }
#endif
 Sup S; S.al=a.rgb*vC.rgb; S.n=N; S.ru=b.z; S.me=m==${M.lamina}?.75:m==${M.metal}?.55:0.; S.ao=vAO*b.a; S.em=0.; S.ax=0.; S.cl=0; mat3 F=marcoTBN(N,vR,uvb); vec3 nt=vec3((b.xy*2.-1.)*tb.z*(piso?.5:m==8?.09:m==5?.2:.62),0.); float h=a.a; bool tex=true; vec3 vc=vC.rgb; float s=vC.a; int si=int(vC.a*255.+.5);
 if(m<0){}
#ifdef SUELO
 else if(m==${M.asfalto}){ float gr=ma.r*smoothstep(.42,.7,MA(uvb/83.,-6.4).b)*.6,pa=ma.g; S.al*=mix(1.,.77,step(.3,pa)*(.5+.5*pa)); S.al*=1.-.5*gr; h-=gr*.5; S.al=mix(S.al,vec3(.2,.185,.16),smoothstep(.55,.85,ma.b)*.3); S.ru=mix(S.ru,.97,gr); }
 else if(m==${M.banqueta}||m==${M.concreto}||m==${M.cantera}){ S.al*=1.-.34*ma.r*(m==${M.cantera}?.4:1.); S.al*=mix(.78,1.06,ma.b); }
 else if(m==${M.pasto}||m==${M.seco}){ float la=log2(max(.5*(fw.x+fw.y),1e-6)*tb.y*float(textureSize(tA,0).x)); vec4 m2=MA(uvb/113.,-6.8); vec3 a2=textureLod(tA,vec3(mat2(.8,.6,-.6,.8)*uvb*tb.y*.43,tb.x),la-1.2).rgb,a3=textureLod(tA,vec3(mat2(.3,-.95,.95,.3)*uvb*tb.y*1.9,tb.x),la+.9).rgb; S.al=vc*(S.al/max(vc,vec3(.01))*.3+a2*.35+a3*.35); S.al*=mix(.9,1.08,ma.b)*mix(.86,1.14,m2.b); S.al=mix(S.al,S.al*vec3(1.2,1.06,.76),smoothstep(.36,.72,m2.a)*.7); if(m==${M.pasto}){ float zs=MA(uvb/53.+.37,-5.7).b,zt=MA(uvb/17.+.61,-4.1).b,se=smoothstep(.45,.72,zs*.6+m2.a*.4),pe=smoothstep(.6,.72,zt*.55+zs*.3+h*.15); S.al=mix(S.al,S.al*vec3(1.75,1.28,.95)+vec3(.05,.035,.012),se*.62); S.al=mix(S.al,textureLod(tA,vec3(uvb*.25,2.),la-1.).rgb*vec3(.9,.86,.8),pe*.85); h-=pe*.3; } nt*=.55; S.ru=.95; }
 else if(m==${M.sintetico}){ float l=dot(a.rgb,vec3(.33)); S.al=vec3(.068,.105,.046)*(.45+5.*l)*mix(.86,1.1,MA(uvb/31.,-4.6).b); S.ru=.86; }
 else if(m==${M.marmol}){ S.ru*=.6; }
 else if(m==${M.agua}){ vec2 q=vR.xz+cam.xz; float t=cam.w; vec2 g=vec2(0); for(int i=0;i<4;i++){ float f=1.3*exp2(float(i)*.9),an=float(i)*2.1+.5; vec2 di=vec2(cos(an),sin(an)); g+=di*cos(dot(q,di)*f*2.+t*(1.2+float(i)*.7))*.03; } S.n=normalize(vec3(-g.x,1.,-g.y)); S.al=vec3(.035,.06,.05); S.ru=.05; S.cl=2; S.ax=1.; tex=false; }
#endif
#if defined(SUELO)||defined(MURO)
 else if(m==${M.pintura}){ float de=smoothstep(.27,.43,h*.35+ma.b*.55+.06); vec3 co=a.rgb*vec3(.9,.88,.84); S.al=mix(co,vc*vc*.95*(.75+.3*a.r),de); S.ru=mix(.9,.6,de); }
#endif
#ifdef MURO
 else if(m==${M.aplanado}){ float y=uvb.y; float ch=MA(vec2(uvb.x/2.7+s*3.,uvb.y/46.),-2.4).b; float mu=smoothstep(.9,.0,y)*.5*smoothstep(.25,.75,ma.b+.2)+smoothstep(.56,.85,ch)*.32; S.al=mix(S.al,S.al*vec3(.5,.46,.4),clamp(mu,0.,.75)*step(-.5,y)); float de=smoothstep(.70,.74,ma.b*.72+ma.a*.28+.12*smoothstep(1.2,.0,y))*step(.35,h11(s*9.)); vec3 co=vec3(.40,.375,.335)*(.8+.4*a.g); S.al=mix(S.al,co,de*(1.-float(piso))); S.al*=1.-.28*ma.r*step(.72,h11(s*13.)); h-=de*.4; }
 else if(m==${M.liso}){ S.al=vc*(.93+.1*ma.b); S.ru=max(.12,s); S.me=0.; S.al=mix(S.al,S.al*.7,smoothstep(.55,.8,ma.b)*.3); }
 else if(m==${M.metal}){ S.al=mix(S.al,vc*.72*mix(.86,1.05,ma.b),.72); if(si>249){ S.al=vc*(.66+.16*ma.b); S.me=.8; S.ru=.30+.14*ma.b; nt*=.1; } }
 else if(m==${M.volcan}){ vec2 q=uvb*3.1,c=floor(q); float d1=9.,d2=9.; vec2 id=c; for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g=c+vec2(i,j),o=.5+.45*(2.*vec2(h21(g),h21(g+17.3))-1.),r=g+o-q; float d=dot(r,r); if(d<d1){ d2=d1; d1=d; id=g; } else if(d<d2) d2=d; } float e=sqrt(d2)-sqrt(d1),wm=max(fw.x,fw.y)*3.1,j=1.-smoothstep(.05-wm*.5,.10+wm,e),r=h21(id+3.); S.al=mix(vec3(.030,.032,.036)*(.6+1.1*r)+.05*a.r*a.r,vec3(.74,.73,.69)*mix(.8,1.,ma.b),j); S.ru=mix(.62,.95,j); nt*=1.3; }
 else if(m==${M.pintab}){ float l=dot(a.rgb,vec3(.33)); S.al=vc*(.84+.16*smoothstep(.05,.35,l))*mix(.9,1.03,ma.b); float ch=MA(vec2(uvb.x/3.1+s*5.,uvb.y/40.),-2.6).b; S.al*=mix(1.,.72,smoothstep(.55,.85,ch)); S.al=mix(S.al,S.al*vec3(.62,.6,.5),smoothstep(.5,.0,uvb.y)*.55*step(-.5,uvb.y)); S.ru=.8; }
 else if(m==${M.sillar}){ S.al=min(S.al*1.3,vec3(.82)); }
 else if(m==${M.banqueta}||m==${M.concreto}||m==${M.cantera}){ S.al*=1.-.34*ma.r*(m==${M.cantera}?.4:1.); S.al*=mix(.78,1.06,ma.b); }
 else if(m==${M.block}||m==${M.tabique}||m==${M.aparente}){ float ch=MA(vec2(uvb.x/3.1+s*5.,uvb.y/40.),-2.6).b; S.al*=mix(1.05,.62,smoothstep(.5,.85,ch)); S.al*=mix(.8,1.1,ma.b); S.al=mix(S.al,S.al*vec3(.6,.62,.5),smoothstep(.7,.0,uvb.y)*.6*float(!piso)); }
 else if(m==${M.imper}){ S.al*=mix(.75,1.1,ma.b); S.ru=mix(S.ru,.35,smoothstep(.6,.72,ma.a)*.0); }
 else if(m==${M.lamina}){ S.al*=mix(.82,1.06,ma.b); }
 else if(m==${M.cortina}){ float w=fw.y,f=fract(uvb.y/.085)-.5,lo=smoothstep(.03,.008,w); nt=vec3(nt.x*.3,lo*(abs(f)>.4?-1.6*sign(f):f*1.1),0.); S.al=vc*mix(.78,1.,ma.b)*(.93+.14*a.r)*mix(1.,.55,smoothstep(.43,.5,abs(f))*lo); S.al=mix(S.al,vec3(.26,.15,.09)*a.r*1.5,smoothstep(.66,.8,ma.b*.6+ma.a*.4+.25*smoothstep(.5,0.,uvb.y))*.8); S.al*=mix(1.,.6,step(uvb.y,.1)); if(h11(s*41.)<.38){ float g1=MA(uvb*vec2(.052,.075)+s*11.3,-.1).b,g2=MA(uvb*.019+s*3.1,-1.4).b; float l=smoothstep(.0075+fw.x*.08,.0025,abs(g1-.5))*smoothstep(.47,.5,g2)*smoothstep(.25,.4,uvb.y)*smoothstep(2.05,1.8,uvb.y); float gc=h11(s*97.); S.al=mix(S.al,gc<.45?vec3(.03):gc<.65?vec3(.05,.1,.45):gc<.8?vec3(.5,.04,.05):vec3(.62),l*.85); } S.me=.35; S.ru=.5+.2*ma.b; }
 else if(m==${M.porton}){ float t=h11(floor(s*255./7.)*3.7); vec2 w=fw; float le=t<.5?1.18:1.4; vec2 q=vec2(mod(uvb.x,le),uvb.y); float ma2=max(smoothstep(.035+w.x,.035-w.x,min(q.x,le-q.x)),smoothstep(.03+w.y,.03-w.y,min(abs(q.y-.9),min(abs(q.y-1.85),abs(q.y-.06))))); float ny=0.,nx=0.; bool vi=false; if(ma2<.5){ if(t<.34){ float f=fract(q.y/.1)-.5; ny=f*1.4*smoothstep(.06,.015,w.y); } else if(t<.7){ float f=fract(q.x/.1)-.5; nx=f*1.5*smoothstep(.06,.015,w.x); } else { vec2 f=abs(fract(vec2(q.x/le*3.,q.y/.45))-.5); float e=max(f.x,f.y); nx=(f.x>f.y?sign(fract(q.x/le*3.)-.5):0.)*smoothstep(.34,.4,e)*.7; ny=(f.y>f.x?sign(fract(q.y/.45)-.5):0.)*smoothstep(.34,.4,e)*.7; } vi=q.y>1.88&&t>.2; } nt=vec3(nx,ny,0.)+nt*.4; S.al=vc*(.86+.2*a.r)*mix(.8,1.05,ma.b); S.al=mix(S.al,vec3(.25,.13,.07),smoothstep(.72,.86,ma.b*.5+ma.a*.5+.28*smoothstep(.35,0.,uvb.y))*.8); S.me=.1; S.ru=.48; if(vi){ S.al=vec3(.09,.1,.1); S.cl=3; S.ru=.12; nt*=.2; } vec2 ch=uvb-vec2(le*.9,1.05); if(s*255.>129.&&abs(uvb.x-.82)<.025&&abs(uvb.y-1.)<.09){ S.al=vec3(.6,.55,.4); S.me=.9; S.ru=.3; } }
 else if(m==${M.panel}){ vec2 q=uvb/vec2(2.44,1.22),c=floor(q),f=fract(q),e=min(f,1.-f)*vec2(2.44,1.22),w=fw; float wm=max(w.x,w.y),j=smoothstep(.011+wm,.011-wm*.2,min(e.x,e.y))*min(1.,.03/max(wm,.03)),r=h21(c+s*91.); S.al=vc*(.94+.07*r)*mix(.88,1.02,ma.b); float ch=MA(vec2(uvb.x/2.9+s*5.,uvb.y/44.),-2.5).b; S.al*=1.-.16*smoothstep(.55,.85,ch); S.al=mix(S.al,S.al*.22,j); S.ru=.36+.1*ma.b; S.me=.2; S.n=normalize(F*vec3((r-.5)*.014,(h11(r*57.)-.5)*.014,1.)); tex=false; }
 else if(m==${M.marmol}){ S.ru*=.6; }
 else if(m==${M.lona}){ float an=.16+.15*h11(s*31.),x=uvb.x/an,w=fw.x/an; float ra=s>.5?mix(smoothstep(.5+w,.5-w,abs(fract(x*.5)*2.-1.)),.5,smoothstep(.4,1.2,w)):0.; vec3 c=mix(vc,vec3(.80,.78,.74),ra); float ch=MA(vec2(uvb.x/3.+s*5.,uvb.y/9.),-2.5).b; S.al=c*mix(.74,1.04,ma.b)*(1.-.32*smoothstep(.5,.85,ch)); S.ru=.7; S.cl=1; S.ax=.4; nt=vec3(.10*sin(uvb.x*7.+s*40.+2.*sin(uvb.x*2.3)),.05*sin(uvb.y*9.),0.); }
 else if(m==${M.viejo}){ float y=uvb.y; float q=ma.b*.55+MA(uvb/6.3+s*3.7,1.45).b*.45+.16*smoothstep(1.7,.0,y)*smoothstep(-.2,.15,y),um=mix(.6,.74,h11(s*19.)),de=smoothstep(um,um+.02,q); vec2 ut=s<.5?uvb/1.28:uvb/vec2(2.9,2.2); float es=s<.5?1./1.28:.4; vec3 tz=textureGrad(tA,vec3(ut,TAB[${M.tabique}].x),gx*es,gy*es).rgb; if(s>=.5) tz=vec3(.34,.25,.17)*(.45+2.*dot(tz,vec3(.33))); float ch=MA(vec2(uvb.x/2.7+s*3.,uvb.y/46.),-2.4).b; vec3 pi=mix(vc,mix(vc,vec3(.72,.70,.64),.55),smoothstep(um-.1,um-.085,q))*(.84+.3*a.g); pi*=mix(1.,.62,smoothstep(.55,.85,ch)*.6); pi*=mix(.62,1.,smoothstep(.0,.9,y+.5*ma.b-.2)); S.al=mix(pi,tz*mix(.7,1.05,ma.b),de); S.al*=1.-.45*smoothstep(um-.012,um+.004,q)*(1.-smoothstep(um+.012,um+.035,q)); S.al*=1.-.3*ma.r; h-=de*.5; S.ru=.93; }
 else if(m==${M.butaca}){ vec2 w=fw; float c=floor(uvb.x/.52),f=fract(uvb.x/.52),r=h21(vec2(c,s*99.)); float g=smoothstep(.035+w.x,.035,min(f,1.-f)*.52)*min(1.,.05/max(w.x,.05)); float cur=(f-.5)*2.; S.al=vc*(.84+.22*r)*mix(.85,1.04,ma.b); S.al=mix(S.al,vec3(.02),g); S.ru=.42; S.n=normalize(F*vec3(cur*.35*smoothstep(.3,.05,w.x),0.,1.)); tex=false; } else if(m==${M.interior}){ S.al=vc*mix(.93,1.,ma.b); S.ru=.62; S.n=N; tex=false; }
#endif
#ifdef PINTURA
 else if(m==${M.vial}){ float de=smoothstep(.28,.62,h*.55+ma.b*.5-.35*ma.r+.18); if(de<.35+.3*ign(px+jit.w*3.)) discard; S.al=vc*vc*(.72+.2*a.r)*mix(.72,1.,ma.b); S.ru=.62; nt*=.6; }
#endif
#ifdef ESPECIAL
 else if(m==${M.ventana}){ vec3 D=-V; ventanaS(S,uvb,vc.rg*8.,int(vc.b*255.+.5),s,vec3(dot(D,F[0]),dot(D,F[1]),-dot(D,N)),F,fw); tex=false; }
 else if(m>=${M.fachada}&&m<48){ int k=m-${M.fachada}; vec2 q=uvb; float lej=0.; if(k==15){ q=uvb/vec2(3.1,2.85); k=0; lej=1.; } if(piso&&lej>.5){ S.al=vc*mix(.7,1.05,ma.b); S.ru=.9; } else {
  vec2 c=floor(q),f=q-c,w=max(lej>.5?fw/vec2(3.1,2.85):fw,1e-4)*.55; float r=h21(c+s*193.),r2=h21(c+s*77.+5.); bool pb=c.y<.5; vec4 v=k==3?vec4(.31,.04,.69,.74):k==4||k==5||k==11?vec4(.04,.33,.96,.85):k==2?vec4(.14,.3,.86,.82):k==6?vec4(.14,.28,.86,.78):vec4(.26,.34,.74,.77); int pz=0; vec3 cp=vec3(.5);
  if(lej<.5&&pb){ if(k==0||k==9){ float t=h21(vec2(c.x*3.1,s*51.)); if(t<.36){ v=vec4(.1,0.,.9,.83); pz=1; } else if(t<.58){ v=vec4(.34,0.,.66,.73); pz=1; } else v=vec4(.27,.32,.73,.73); } else if(k==1||k==2||k==4){ v=vec4(.07,0.,.93,.74); pz=h21(vec2(c.x,s*91.))<.55?2:3; } else if(k==3){ v=h21(vec2(c.x,s*3.))<.4?vec4(.17,0.,.83,.71):vec4(.31,.23,.69,.74); pz=v.y<.01?1:0; } else v=vec4(.12,.24,.88,.73); cp=pz==1?(h21(vec2(s*13.,c.x))<.4?vec3(.75):h21(vec2(s*13.,c.x))<.75?vec3(.06):vec3(.16,.1,.06)):vec3(.55)*mix(vec3(1),h13(s*29.),.25); }
  float me=cajaS(f,v,w),bo=cajaS(f,v+vec4(-.03,-.03,.03,.03),w)-me; if(k!=3) bo*=.5; float y=q.y; S.al*=mix(1.,.72,smoothstep(.35,.0,y)*.6); S.al=mix(S.al,k==3?vec3(.66,.6,.54):S.al*.72,bo);
  if(me>.5){ tex=false; float pre=step(h21(c+s*311.),hor.z)*solC.w; if(pz==1||pz==3){ S.al=cp*(.85+.3*fract(f.y*9.)); S.ru=.5; S.me=.2; } else { S.cl=3; S.ru=.06; S.al=pz==2?mix(vec3(.05,.05,.05),h13(r*99.)*.5,.5*step(.3,fract(f.x*7.+r)))*.6:mix(vec3(.035,.045,.05),vec3(.33,.31,.28),step(.62,r)*.8); S.em=pz==2?max(.25,pre*2.):pre*.9; if(S.em>.3) S.al=mix(vec3(1.,.72,.4),vec3(.9,.95,1.),step(.7,r2))*.75; if(pz==2&&S.em<=.3) S.em=0.; S.n=normalize(F*vec3((r-.5)*.02,(r2-.5)*.02,1.)); float mr=max(smoothstep(.035+w.x,.035-w.x,abs(f.x-.5*(v.x+v.z))),0.)*.6; S.al=mix(S.al,vec3(.4),mr*(1.-min(1.,S.em))); } } } }
 else if(m==${M.letrero}){ float sl=floor(vc.r*255.+.5),ly=floor(vc.g*255.+.5); vec2 u=(vec2(mod(sl,8.),floor(sl/8.))+clamp(vec2(uvb.x,1.-uvb.y),.006,.994))*vec2(.125,.03125); vec4 t=textureGrad(tLe,vec3(u,ly),gx*vec2(.125,-.03125),gy*vec2(.125,-.03125)); if(si==254&&t.a<.5) discard; if(si==254) t.rgb/=max(t.a,.3); S.al=t.rgb*.9*mix(.85,1.,ma.b); S.ru=.38; S.me=0.; S.em=vc.b>.5?solC.w*2.2:0.; if(vc.b>.5){ float q=h11(sl*.731+ly*5.17+.3); if(q<.07) S.em*=mix(1.,.12+.88*step(.5,h11(floor(cam.w*13.)*.37+q*91.)),step(.62,h11(floor(cam.w*.7)*.71+q*33.))); } tex=false; }
 else if(m==${M.luz}){ S.al=vc; S.ru=.3; tex=false; float e; if(si>=200){ int q=si-200,f=q/3,k=q-f*3; e=semaforo(uvb.x,f,cam.w)==k?26.:0.; if(e==0.) S.al*=.13; } else if(si==1) { e=hor.y*60.; S.al=mix(vec3(.75),vc,hor.y); } else e=si==120?6.+hor.y*12.:hor.y*30.; S.em=e; }
 else if(m==${M.vidrio}){ vec2 pa=floor(uvb/vec2(1.55,1.58)); float r=h21(pa+s*97.); S.al=vc*.16*(.7+.6*r); S.cl=3; S.ru=.03; S.n=normalize(F*vec3((h21(pa+3.)-.5)*.018,(h21(pa+9.)-.5)*.018,1.)); S.em=step(r,hor.z*.7)*solC.w*.8; if(S.em>0.) S.al=vec3(.9,.8,.6)*.8; tex=false; vec2 f=abs(fract(uvb/vec2(1.55,1.58))-.5); vec2 w=fw/1.5; if(max(f.x+w.x,f.y+w.y)>.488){ S.al=vec3(.3); S.cl=0; S.ru=.4; S.me=.6; S.em=0.; } }
 else if(m==${M.agua}){ vec2 q=vR.xz+cam.xz; float t=cam.w; vec2 g=vec2(0); for(int i=0;i<4;i++){ float f=1.3*exp2(float(i)*.9),an=float(i)*2.1+.5; vec2 di=vec2(cos(an),sin(an)); g+=di*cos(dot(q,di)*f*2.+t*(1.2+float(i)*.7))*.03; } S.n=normalize(vec3(-g.x,1.,-g.y)); S.al=vec3(.035,.06,.05); S.ru=.05; S.cl=2; S.ax=1.; tex=false; }
 else if(m==${M.trasluz}){ vec2 g=abs(fract(uvb/vec2(1.22,2.44))-.5)*vec2(1.22,2.44),w=fw; float l=smoothstep(.045+w.x,.045,.61-g.x)+smoothstep(.05+w.y,.05,1.22-g.y); l=min(1.,l); float dia=1.-solC.w; S.al=mix(vc*.86,vec3(.3,.3,.29),l); S.ru=.5; S.em=(1.-l)*(dia*4.2+hor.y*(s>.5?2.6:.25)); tex=false; }
 else if(m==${M.seto}){ vec3 p=vR+mod(cam.xyz,128.),an=abs(N); vec2 q=(an.y>.62?p.xz:an.x>an.z?p.zy:p.xy)*8.5+s*40.; vec2 i=floor(q),f=fract(q); float d1=9.,id=0.; vec2 g1=vec2(0); for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=vec2(x,y),k=mod(i+g,512.),o=vec2(h21(k),h21(k+51.))*.9; vec2 e=g+o-f; float an2=h21(k+7.)*6.28; e=mat2(cos(an2),sin(an2),-sin(an2),cos(an2))*e; e.y*=1.9; float d=length(e); if(d<d1){ d1=d; id=h21(k+9.); g1=vec2(h21(k+13.),h21(k+17.))-.5; } } float le=smoothstep(.95,.35,d1),de=smoothstep(40.,9.,dist); S.al=vc*vc*mix(1.,.55+.75*id,de)*mix(1.,mix(.28,1.,le),de)*mix(.75,1.1,ma.b); S.ru=.62; S.ao*=mix(.85,mix(.5,1.,le),de); S.cl=1; S.ax=.35; S.n=normalize(F*vec3(g1*2.1*de,1.)); tex=false; }
 else if(m==${M.reloj}){ vec2 p=uvb*2.-1.; float r=length(p),an=atan(p.x,p.y),w=2.*fw.x; if(r>1.) discard; float h1=mod(hor.x,12.)/12.*6.28318,h2=fract(hor.x)*6.28318; vec3 ca=vec3(.84,.81,.72); float mi=abs(fract(an/6.28318*60.+.5)-.5)/60.*6.28318*r,ho=abs(fract(an/6.28318*12.+.5)-.5)/12.*6.28318*r; float t=step(.86,r)*step(r,.93)*smoothstep(.012+w,.012-w,mi)+step(.66,r)*step(r,.9)*smoothstep(.03+w,.03-w,ho); vec2 d1=vec2(sin(h1),cos(h1)),d2=vec2(sin(h2),cos(h2)); float a1=dot(p,d1),b1=abs(dot(p,vec2(d1.y,-d1.x))),a2=dot(p,d2),b2=abs(dot(p,vec2(d2.y,-d2.x))); t=max(t,step(-.12,a1)*step(a1,.52)*smoothstep(.045+w,.045-w,b1)); t=max(t,step(-.15,a2)*step(a2,.8)*smoothstep(.028+w,.028-w,b2)); t=max(t,smoothstep(.95-w,.95+w,r)); S.al=mix(ca,vec3(.03),clamp(t,0.,1.)); S.ru=.3; S.em=(1.-clamp(t,0.,1.))*hor.y*1.6; tex=false; }
 else if(m==${M.vitral}){ int te=int(vC.g*3.+.5); bool fu=vC.r>.5; vec3 c; float pl=1.,id; vec2 q=uvb;
  if(te==3){ vec2 p=q-vec2(4.5,4.1); p.x*=vC.b>.5?-1.:1.; float r=length(p),an=atan(p.y,p.x); vec2 a=vec2(abs(p.x),p.y); float cu=min(length(a-vec2(0.,2.35))-.42,min(length(a-vec2(0.,clamp(a.y,.2,1.5)))-.47,min(length(a-mix(vec2(.3,1.5),vec2(1.9,2.75),clamp(dot(a-vec2(.3,1.5),vec2(1.6,1.25))/4.12,0.,1.)))-.19,length(a-mix(vec2(.2,.1),vec2(.85,-2.7),clamp(dot(a-vec2(.2,.1),vec2(.65,-2.8))/8.26,0.,1.)))-.27)));
   float ra=an*3.8197+.8*sin(r*1.5+2.*sin(an*3.)),b1=ra*1.5,bi=floor(b1),tr=r*1.15+h11(mod(bi,36.)*7.7)*5.,ti=floor(tr); id=h21(vec2(mod(bi,36.),ti)); float e1=min(fract(b1),1.-fract(b1))*r*.17,e2=min(fract(tr),1.-fract(tr))*.87; float f=clamp(r/5.2+.35*(id-.5),0.,1.); c=mix(vec3(1.,.9,.42),vec3(1.,.55,.06),smoothstep(.1,.35,f)); c=mix(c,vec3(.86,.14,.03),smoothstep(.35,.6,f)); c=mix(c,id<.5?vec3(.10,.10,.42):vec3(.30,.05,.25),smoothstep(.72,.9,f)); float w=fw.x*.7; pl=smoothstep(.012-w,.02+w,min(e1,e2)); if(cu<0.){ vec2 k=floor(p*2.1+.4*sin(p.yx*3.)); id=h21(k+31.); c=mix(vec3(1.,.97,.82),vec3(1.,.82,.45),id); vec2 g=abs(fract(p*2.1+.4*sin(p.yx*3.))-.5); pl=smoothstep(.5,.47,max(g.x,g.y)); } pl*=smoothstep(.0,.045,abs(cu)); }
  else { vec2 w=q*.52+vec2(s*37.,s*3.); w+=.6*vec2(sin(w.y*1.7+1.3*sin(w.x*.7)),sin(w.x*1.25+s*9.)); w+=.2*vec2(sin(w.y*4.3+2.),cos(w.x*3.9)); float b1=(w.x*1.15+w.y*.95)*2.5,bi=floor(b1),tr=(w.y*1.1-w.x*.8)*(1.1+.9*h11(bi*3.1))+h11(bi*7.7)*9.,ti=floor(tr); id=h21(vec2(bi,ti)); vec2 fv=vec2((fw.x*1.15+fw.y*.95)*1.9,(fw.y*1.1+fw.x*.8)*1.15)*.7; float l1=smoothstep(.035-fv.x,.05+fv.x,min(fract(b1),1.-fract(b1))),l2=smoothstep(.022-fv.y,.034+fv.y,min(fract(tr),1.-fract(tr))); pl=l1*l2*mix(1.,.9,smoothstep(.2,.8,fv.x));
   float zo=.5+.5*sin(q.x*.16+1.6*sin(q.y*.3+s*6.)+s*40.+bi*.13),k=fract(id*7.3); c=mix(vec3(.62,.05,.02),vec3(.95,.27,.03),smoothstep(.1,.6,k)); c=mix(c,vec3(1.,.66,.1),smoothstep(.62,.95,k)); vec3 fr=mix(vec3(.04,.07,.42),vec3(.06,.42,.72),k); fr=mix(fr,vec3(.34,.12,.52),step(.8,fract(id*13.7))); c=mix(c,fr,smoothstep(.60,.72,zo+(id-.5)*.25)*(te==0?.9:.0)); if(te==1) c=mix(fr,vec3(.75,.9,1.),step(.86,k)); c=mix(c,vec3(.97,.93,.78),step(.94,fract(id*23.1))); c*=.72+.4*a.r; }
  float dia=(1.-solC.w)*smoothstep(-.02,.25,cli.x*0.+abs(sol.y)); vec3 ve=c; if(fu){ S.al=mix(vec3(.018),ve*ve*.36+.012,pl); S.cl=pl>.5?3:0; S.ru=.12; S.em=pl*solC.w*hor.y*5.; if(S.em>.1) S.al=ve; } else { S.al=mix(vec3(.012),ve,pl); S.cl=0; S.ru=.3; S.em=pl*mix(solC.w*.5,7.,dia); }
  S.n=normalize(F*vec3((id-.5)*.06,(h11(id*99.)-.5)*.06,1.)); tex=false; }
 else if(m==${M.mural}){ vec2 q=uvb; float w=max(fw.x,fw.y); vec3 c; if(vC.b<.5){ vec2 p=q-vec2(5.7,.2),b=vec2(abs(p.x),p.y); c=mix(vec3(.90,.80,.58),vec3(.97,.90,.72),smoothstep(0.,4.3,q.y)); float li=max(b.x-.17+p.y*.025,p.y-3.7),ho=1e3;
   for(int i=0;i<5;i++){ float fi=float(i); vec2 o=vec2(.5+fi*.98,.95+fi*.36),d=b-o; float R=.78+fi*.14,l=length(d),an=atan(d.y,d.x); li=min(li,abs(l-R)-.04); float n=10.+fi*2.,f=fract(an*n/6.28318+.3*fi)-.5; vec2 e=vec2(f*6.28318*R/n,abs(l-R)-.15); ho=min(ho,length(e*vec2(1.,1.9)+vec2(.35*e.y,0.))-.13); }
   c=mix(c,vec3(.07,.33,.14),smoothstep(w,-w,ho)); c=mix(c,vec3(.27,.14,.05),smoothstep(w,-w,li)); vec2 g=vec2(.98,.86),k=floor(b/g),f=(fract(b/g)-.5)*g; float id=h21(k+7.),r=length(f),an=atan(f.y,f.x),pe=.23+.06*cos(an*floor(5.+id*3.)+id*6.); if(id>.22&&r<pe){ float t=fract(id*7.7); c=t<.25?vec3(.78,.05,.06):t<.5?vec3(.93,.52,.06):t<.7?vec3(.10,.22,.62):t<.88?vec3(.86,.22,.44):vec3(.93,.91,.84); if(r<.085) c=vec3(.95,.74,.10); else if(r<.11) c*=.35; }
   vec2 v=p-vec2(0.,3.35); if(length(v*vec2(1.,1.15))<.42){ float z=length(v*vec2(1.,1.15))/.42; c=z<.5?vec3(.95,.90,.74):vec3(.95,.66,.08); } vec2 bo=min(q,vec2(11.4,4.3)-q); float m1=min(bo.x,bo.y); if(m1<.3){ float u=(bo.x<bo.y?q.y:q.x)*2.33; c=mix(vec3(.93,.92,.86),vec3(.05,.15,.50),step(.42,abs(fract(u)-.5)+.6*abs(m1/.3-.5))); } vec2 tq=q/.215,ti=floor(tq),tf=min(fract(tq),1.-fract(tq))*.215; float ju=smoothstep(.006+w,.003,min(tf.x,tf.y))*min(1.,.012/max(w,.012)); S.al=mix(c*c*(.86+.2*h21(ti)),vec3(.42,.38,.32),ju); S.ru=mix(.16,.8,ju); S.n=normalize(F*vec3((h21(ti+3.)-.5)*.02,(h21(ti+9.)-.5)*.02,1.)); S.me=0.; }
  else { vec2 p=vec2(q.x-64.,q.y); p+=vec2(ma.r-.5,ma.b-.5)*1.6; float b=p.y*.082+1.2*sin(p.x*.046+.6)+.55*sin(p.x*.105-p.y*.06+1.)+.22*sin(p.x*.21+p.y*.13),k=floor(b*1.8),f=fract(b*1.8); int ci=int(mod(k+70.,7.)); c=ci==0?vec3(.88,.86,.78):ci==1?vec3(.06,.17,.50):ci==2?vec3(.84,.27,.06):ci==3?vec3(.93,.66,.13):ci==4?vec3(.05,.05,.06):ci==5?vec3(.58,.08,.07):vec3(.22,.50,.70); c=mix(c,vec3(.04),smoothstep(.07,.045,min(f,1.-f))*.8);
   vec2 v=p-vec2(27.,74.); float r=length(v),an=atan(v.y,v.x),ra=17.+2.6*sin(an*12.)+1.2*sin(an*5.+1.); if(r<ra){ float z=r/ra; c=z<.3?vec3(.97,.94,.80):z<.55?vec3(.97,.74,.12):z<.78?vec3(.93,.42,.06):vec3(.72,.10,.05); } c=mix(c,vec3(.04),smoothstep(.5,.25,abs(r-ra)));
   float hu=1e3; vec4 ca[7]=vec4[7](vec4(-16.,14.,-8.,46.),vec4(-21.,-8.,-17.,16.),vec4(-3.,-8.,-12.,16.),vec4(-6.,48.,6.,60.),vec4(6.,60.,18.,68.),vec4(-12.,47.,-27.,60.),vec4(-27.,60.,-23.,75.)); float gr[7]=float[7](7.6,4.7,4.7,3.5,2.6,3.3,2.5); for(int i=0;i<7;i++){ vec2 A0=ca[i].xy,d=ca[i].zw-A0; hu=min(hu,length(p-A0-d*clamp(dot(p-A0,d)/dot(d,d),0.,1.))-gr[i]); } hu=min(hu,length((p-vec2(-4.5,60.))*vec2(1.,.82))-5.2); if(hu<0.){ float t=mod(floor(p.x*.34+p.y*.2+1.5*sin(p.y*.16)),3.); c=t<1.?vec3(.90,.87,.78):t<2.?vec3(.80,.38,.10):vec3(.93,.78,.44); } c=mix(c,vec3(.03),smoothstep(.85,.5,abs(hu)));
   float bo=min(min(q.x,128.-q.x),80.-q.y)-(q.y>29.5?7.*ma.r+2.5*a.r:-9.),de=smoothstep(.22,.6,h*.45+ma.b*.5+.12)*smoothstep(0.,1.2,bo); vec3 ro=a.rgb*mix(vec3(.60,.52,.42),vec3(.34,.40,.18),smoothstep(.35,.75,ma.b*.6+a.r*.25+.45*smoothstep(78.,96.,q.y)+.5*smoothstep(4.,-18.,min(q.x,128.-q.x)))); S.al=mix(q.y>29.5?ro:a.rgb*vec3(.72,.70,.66),c*c*.95*(.78+.3*a.r),de); S.ru=mix(.92,.7,de); } tex=false; }
#endif
#ifdef RECORTE
 else if(m==${M.reja}){ vec2 w=fw*.6; float y=uvb.y; float b=max(linea(uvb.x,.115,.009,w.x),max(linea(y-.12,1.12,.02,w.y),smoothstep(.02+w.y,.02-w.y,abs(y-.12)))); if(b<.5&&b<ignT(px)) discard; S.al=vc*(.9+.15*ma.b); S.ru=.5; S.me=.2; S.n=normalize(N+F[0]*(fract(uvb.x/.115+.5)-.5)*3.*smoothstep(.01,.002,w.x)); tex=false; }
 else if(m==${M.herreria}){ vec2 w=fw*.6,W=vc.rg*8.,p=uvb; int k=int(vc.b*255.+.5),d=k>>4,c=k&15; float v=linea(p.x-W.x*.5,.115,.0062,w.x),b=v;
  float mar=max(smoothstep(.013+w.x,.013-w.x,min(p.x,W.x-p.x)),smoothstep(.013+w.y,.013-w.y,min(p.y,W.y-p.y)));
  if(d==1){ float y=p.y-W.y*.5,x=mod(p.x-W.x*.5,.23)-.115; b=max(v*step(.1,abs(y)),smoothstep(.007+w.x,.007-w.x,abs(length(vec2(x,y))-.095))); b=max(b,smoothstep(.007+w.y,.007-w.y,abs(abs(y)-.107))); }
  else if(d==2){ vec2 q=mat2(.7071,.7071,-.7071,.7071)*(p-W*.5); b=max(linea(q.x,.17,.006,w.x),linea(q.y,.17,.006,w.y)); }
  else if(d==3){ vec2 q=abs(fract((p-W*.5)/.32)-.5)*.32; b=max(linea(p.x-W.x*.5,.32,.007,w.x),linea(p.y-W.y*.5,.32,.007,w.y)); b=max(b,smoothstep(.007+w.x,.007-w.x,abs(max(q.x,q.y)-.085))); }
  else if(d==4){ b=linea(p.x-W.x*.5+.03*sin(p.y*13.),.15,.0065,w.x); b=max(b,linea(p.y-W.y*.5,W.y*.5,.008,w.y)); }
  else if(d==5){ b=max(linea(p.y,.1,.007,w.y),linea(p.x-W.x*.5,.6,.009,w.x)); }
  else if(d==6){ vec2 q=abs(p-W*.5)/(W*.5); float e=q.x+q.y-.82; b=max(v*step(0.,e),smoothstep(.014+w.x,.014-w.x,abs(e)*.42*min(W.x,W.y))); b=max(b,linea(p.x-W.x*.5,.23,.006,w.x)); }
  else if(d==7){ vec2 q=vec2(mod(p.x-W.x*.5,.24)-.12,mod(p.y-W.y*.5,.24)-.12); float r=length(q),e=abs(fract(r*17.+atan(q.y,q.x)*.15915)-.5)*.0588; b=max(smoothstep(.0235-w.x,.0235+w.x*.5,e)*step(r,.112),linea(p.x-W.x*.5,.24,.0062,w.x)); }
  else b=max(v,smoothstep(.007+w.y,.007-w.y,abs(abs(p.y-W.y*.5)-W.y*.2)));
  b=max(b,mar); if(b<.5&&b<ignT(px)) discard; S.al=(c==0?vec3(.74):c==1?vec3(.022):c==2?vec3(.10,.055,.03):c==3?vec3(.28):c==4?vec3(.05,.14,.09):vec3(.42,.30,.12))*(.85+.3*ma.b); S.me=.15; S.ru=.5; nt*=.3; }
 else if(m==${M.baranda}){ vec2 w=fw*.6; float y=uvb.y; float b=max(linea(uvb.x,.12,.007,w.x),max(smoothstep(.07+w.y,.07-w.y,abs(y-.0)),0.)); b=max(b,smoothstep(.022+w.y,.022-w.y,abs(y-.96))); b=max(b,smoothstep(.01+w.y,.01-w.y,abs(y-.78))); vec2 r=vec2(mod(uvb.x,.24)-.12,y-.87); b=max(b,smoothstep(.008+w.x,.008-w.x,abs(length(r)-.07))); if(b<.5&&b<ignT(px)) discard; S.al=vc; S.ru=.5; S.me=.2; S.n=normalize(N+F[0]*(fract(uvb.x/.12+.5)-.5)*3.*smoothstep(.01,.002,w.x)); tex=false; }
 else if(m==${M.malla}){ vec2 q=mat2(.7071,.7071,-.7071,.7071)*uvb; vec2 w=vec2(fw.x+fw.y)*.42; float b=max(linea(q.x,.055,.0022,w.x),linea(q.y,.055,.0022,w.y)); if(b<.5&&b<ignT(px)) discard; S.al=vc*.8; S.ru=.45; S.me=.7; tex=false; }
#endif
 if(tex){ float fl=smoothstep(60.,20.,dist)*.6+.4; S.n=normalize(F*vec3(nt.xy*fl,1.)); }
 // lluvia: todo lo que mira al cielo se moja; charcos en lo plano
 float moj=cli.x*smoothstep(-.2,.5,N.y+.3*ma.b)*step(.3,vAO); if(moj>0.&&S.cl!=3){ float po=m<24&&piso?smoothstep(.62-.17*cli.z,.69-.17*cli.z,ma.a+.10*(1.-h))*cli.z*step(.97,N.y)*(m==4||m==22?.22:1.):0.; S.al*=mix(1.,.55,moj*(1.-S.me)*step(S.ax,.5)); S.ru=mix(S.ru,mix(S.ru*.45,.04,po),moj); vec3 np=N; if(po>.01&&cli.y>.0){ vec2 q=(vR.xz+cam.xz)*2.2; vec2 g=vec2(0); for(int i=0;i<2;i++){ vec2 c=floor(q),f=fract(q)-.5; float r=h21(c+float(i)*17.),t=fract(cam.w*1.4+r); float d=length(f); g+=f/max(d,.01)*sin(d*40.-t*26.)*exp(-d*7.)*(1.-t)*cli.y; q=q*1.37+3.1; } np=normalize(vec3(g.x*.22,1.,g.y*.22)); } S.n=normalize(mix(S.n,np,po*moj)); S.ax=max(S.ax,moj*(.35+.65*po)); if(S.cl==0) S.cl=2; }
 if(S.cl==0) S.ax=0.;
 salida(S.al,S.n,S.ru,S.me,S.ao,S.em,S.ax,S.cl); }`;

export const VS_SOMBRA = CUADRO + `layout(location=0) in vec4 aP; layout(location=3) in vec2 aU; uniform vec3 uO; uniform mat4 uSM; out vec2 vU; flat out int vM; void main(){ vU=aU/64.; vM=int(aP.w+.5); gl_Position=uSM*vec4(aP.xyz/64.+uO,1.); if(gl_Position.z<(RZ==1?0.:-1.)) gl_Position.z=RZ==1?0.:-1.; }`;
export const FS_SOMBRA_REC = `in vec2 vU; flat in int vM; void main(){ vec2 u=vU; float p=vM==${M.malla}?.055:.115; if(vM==${M.malla}) u=mat2(.7071,.7071,-.7071,.7071)*u; float x=abs(fract(u.x/p+.5)-.5)*p; bool b=x<.011||(vM==${M.baranda}&&abs(u.y-.96)<.03)||(vM==${M.reja}&&abs(u.y-.12)<.03); if(!b) discard; }`;
export { RUIDO };
