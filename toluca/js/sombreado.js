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
const nm = 64, TAB = Array.from({ length: nm }, () => [18, 2, 0]); for (const k in MAT) TAB[M[k]] = MAT[k];
const pon = (k, b, e, r) => { TAB[M[k]] = [MAT[b][0], e || MAT[b][1], r]; };
pon('ventana', 'metal', 2, 0); pon('cortina', 'metal', 2, 1); pon('porton', 'metal', 2, 1); pon('letrero', 'metal', 2, 0); pon('vial', 'asfalto', 4, 1); pon('vidrio', 'metal', 2, 0); pon('liso', 'metal', 2, .4); pon('agua', 'metal', 2, 0);
pon('reja', 'metal', 1, .5); pon('baranda', 'metal', 1, .5); pon('malla', 'metal', 1, .5); pon('pintura', 'concreto', 4, 1); pon('vitral', 'metal', 2, 0); for (let i = 0; i < 16; i++) TAB[M.fachada + i] = [MAT.aplanado[0], 4, 1]; TAB.forEach(t => { if (t[2] && t[2] < .2) t[2] = 1; });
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
export const PIEZAS = `
float cajaS(vec2 p,vec4 r,vec2 w){ vec2 a=smoothstep(r.xy-w,r.xy+w,p)*(1.-smoothstep(r.zw-w,r.zw+w,p)); return a.x*a.y; }
float linea(float x,float p,float g,float w){ float d=abs(fract(x/p+.5)-.5)*p; float c=min(1.,2.*g/max(p,1e-4)); return mix(smoothstep(g+w,g-w,d),c,smoothstep(.25*p,.6*p,w)); }
vec3 pared(float s){ vec3 h=h13(s*91.7); return h.x<.4?vec3(.82,.79,.72):h.x<.55?vec3(.75,.62,.45):h.x<.7?vec3(.55,.66,.68):h.x<.82?vec3(.72,.5,.44):vec3(.6,.66,.5); }
// cuarto visto por la ventana. d.z>0 hacia adentro
vec3 cuarto(vec2 p,vec2 W,vec3 d,float s,bool tie,float noche,float pren,out float emi){
 float D=tie?4.+4.*h11(s*37.):2.6+2.2*h11(s*53.); vec2 a=vec2(-.45,tie?-.02:-.92),b=W+vec2(.45,tie?.55:.5); d.xy+=vec2(1e-5);
 float tx=((d.x>0.?b.x:a.x)-p.x)/d.x,ty=((d.y>0.?b.y:a.y)-p.y)/d.y,tz=D/max(d.z,1e-4),t=min(min(tx,ty),tz); vec3 h=vec3(p,0.)+d*t; vec3 pa=pared(s),c; emi=0.;
 if(t==ty){ if(d.y>0.){ c=vec3(.8); vec2 l=abs(vec2(h.x-W.x*.5,mod(h.z,2.2)-1.1)); float f=tie?step(l.x,.62)*step(l.y,.07):step(length(vec2(h.x-W.x*.5,h.z-D*.45)),.13); emi=f*(tie?6.:noche*pren*8.); c=mix(c,vec3(1.,.97,.9),f); } else { vec2 g=floor(h.xz*3.); c=mix(vec3(.45,.38,.3),vec3(.62,.58,.5),mod(g.x+g.y,2.)*.35+.3*h11(s*11.)); } }
 else { vec2 q=t==tz?vec2(h.x,h.y-a.y):vec2(h.z+7.,h.y-a.y); c=pa*(.9+.1*sin(q.y*.7));
  if(tie){ float al=b.y-a.y-.75; float fi=floor(q.y/.38),fy=fract(q.y/.38); if(q.y<al&&q.y>.12){ float an=.09+.12*h21(vec2(fi,s*31.)); float k=floor(q.x/an),r0=h11(s*23.7); vec3 r=h13(floor(k/(1.+floor(r0*3.)))*7.3+fi*31.+s*517.); float al2=.45+.45*r.y; vec3 pr=r0<.35?mix(vec3(.72,.68,.6),vec3(.2,.16,.13),step(.5,r.x))*(.6+.5*r.y):mix(vec3(r.x*r.x,r.z*.8,.15+.5*r.y),vec3(.85,.8,.72),.35+.3*r.y); pr=mix(pr,vec3(.7,.13,.08),step(.86,r.z)); c=fy<al2&&fract(q.x/an)>.08?pr*(.75+.25*fy):vec3(.11,.1,.1); c=mix(c,vec3(.72,.72,.7),step(.93,fy)); } }
  else if(t==tz){ float mx=W.x*h11(s*71.); vec2 m=abs(q-vec2(mx,.95)); vec3 r=h13(s*171.); if(m.x<.55&&q.y<1.+r.x*.9) c=mix(vec3(.32,.2,.12),vec3(.5,.42,.35),r.y)*(.8+.2*step(.02,abs(m.x-.27))); else { vec2 cu=abs(q-vec2(mx+1.1-2.2*r.z,1.75)); if(cu.x<.28&&cu.y<.2) c=cu.x>.25||cu.y>.17?vec3(.15,.1,.07):mix(vec3(.3,.4,.5),vec3(.7,.5,.3),r.x); } }
  else if(q.y<.1) c*=.6; }
 float prof=h.z/D; c*=mix(1.,.55,prof)*(1.-.35*smoothstep(.25,0.,min(min(h.x-a.x,b.x-h.x),min(h.y-a.y,b.y-h.y))));
 float lu=tie?.55:.5*exp(-h.z*.5)+.045; if(pren>0.&&emi<.5) emi=max(emi,(tie?1.1:noche*.9)*mix(1.,.5,prof)); return c*mix(lu,1.,step(.02,emi)); }
struct Sup{ vec3 al,n; float ru,me,ao,em,ax; int cl; };
// p: metros desde la esquina; W: ancho,alto; d: vista en el marco de la fachada
void ventanaS(inout Sup S,vec2 p,vec2 W,int ti,float s,vec3 d,mat3 F){
 vec2 w=max(fwidth(p),1e-4)*.6; int co=ti&7,dv=(ti>>4)&3; bool tie=(ti&128)!=0; float n=tie?max(1.,floor(W.x/1.5)):dv==0?1.:dv==1?(W.x>.95?2.:1.):dv==2?max(1.,floor(W.x/1.15+.5)):max(2.,floor(W.x/.42+.5)); float cw=W.x/n,cx=mod(p.x,cw),pa=floor(p.x/cw); float g=dv==3?.03:.045;
 float m=max(max(linea(p.x,cw,g*.6,w.x),smoothstep(g+w.x,g-w.x,min(p.x,W.x-p.x))),smoothstep(g+w.y,g-w.y,min(p.y,W.y-p.y))); if(dv>=2&&W.y>1.3) m=max(m,smoothstep(g*.6+w.y,g*.6-w.y,abs(p.y-W.y*(dv==3?.5:.74)))); if(dv==3) m=max(m,linea(p.y,W.y/max(2.,floor(W.y/.45)),.012,w.y));
 vec3 cm=co==0?vec3(.62,.63,.64):co==1?vec3(.055,.055,.06):co==2?vec3(.2,.115,.06):co==3?vec3(.17,.12,.07):co==4?vec3(.16,.3,.24):vec3(.75);
 float noche=solC.w,hs=h11(s*131.+3.1),pren=step(hs,tie?mix(.9,.45,smoothstep(21.,23.5,hor.x)+step(hor.x,7.)):hor.z); float em; vec3 dd=d; dd.z=max(dd.z,.05); vec3 c=cuarto(p,W,dd,s,tie,noche,pren,em);
 // cortinas detras del vidrio
 if((ti&64)!=0||(!tie&&h11(s*17.)<.55)){ vec2 q=p+dd.xy/dd.z*.08; float k=h11(s*29.),ab=k<.35?1.:k<.75?.33:.0; float cv=step(min(q.x,W.x-q.x),W.x*.5*ab+.02); if(k>.9) cv=step(W.y*(.35+.4*h11(s*5.)),q.y); if(cv>.5){ float pl=sin(q.x*46.+sin(q.x*13.+s*40.)*2.); vec3 tc=h11(s*67.)<.6?vec3(.85,.83,.78):h11(s*67.)<.75?vec3(.5,.16,.14):h11(s*67.)<.88?vec3(.35,.42,.5):vec3(.72,.6,.42); c=tc*(.42+.13*pl); em=pren*noche*.55; if(co==1&&dv==2){ c=vec3(.7)*(.45+.25*linea(q.y,.05,.014,w.y)); } } }
 vec3 tin=co==1&&dv==2?vec3(.62,.7,.72):vec3(.9,.94,.92); S.al=c*tin; S.cl=3; S.ru=.045; S.me=0.; S.em=em; S.ax=0.; S.ao=1.; vec2 il=vec2(h11(s*41.+pa)-.5,h11(s*43.+pa)-.5)*.012+.0016*vec2(sin(p.y*7.+s*30.),sin(p.x*6.+s*20.)); S.n=normalize(F*vec3(il,1.));
 float mug=smoothstep(.25,.0,min(p.y,.3))*.25; S.al=mix(S.al,vec3(.35,.33,.3),mug*.5); S.ru+=mug*.3;
 if(m>.5){ S.al=cm; S.cl=0; S.ru=co==2?.7:.42; S.me=co<2?.5:.1; S.em=0.; S.n=F*normalize(vec3((cx<cw*.5?1.:-1.)*.25*(1.-smoothstep(0.,g,abs(min(cx,cw-cx)-g*.5))),0.,1.)); }
 if((ti&8)!=0){ vec2 q=p-dd.xy/dd.z*.07; float b=max(linea(q.x,.115,.0075,w.x),max(smoothstep(.014+w.y,.014-w.y,abs(q.y-.1)),max(smoothstep(.014+w.y,.014-w.y,abs(q.y-W.y+.1)),smoothstep(.01+w.y,.01-w.y,abs(q.y-W.y*.5))))); if(h11(s*19.)<.4){ vec2 r=vec2(mod(q.x,.23)-.115,q.y-W.y*.5); b=max(b,smoothstep(.01+w.x,.01-w.x,abs(length(r)-.1))); } float sm=max(linea(p.x+.05,.115,.0075,w.x),0.); S.al*=1.-.35*sm; if(b>.5||(b>.12&&b>ignT(gl_FragCoord.xy))){ S.al=co==0?vec3(.72):vec3(.035); S.cl=0; S.ru=.55; S.me=.2; S.em=0.; S.n=F[2]; } }
}
`;

export const FS_BLOQUE = CUADRO + GSALIDA + TABLA + PIEZAS + `
in vec3 vR,vN; in vec4 vC; in vec2 vU; in float vAO; flat in int vM; uniform sampler2DArray tA,tB,tLe; uniform sampler2D tMa; uniform float uDis; uniform vec2 uBl;
mat3 marcoTBN(vec3 N,vec3 p,vec2 u){ vec3 a=dFdx(p),b=dFdy(p); vec2 c=dFdx(u),d=dFdy(u); vec3 q=cross(b,N),r=cross(N,a); vec3 T=q*c.x+r*d.x,B=q*c.y+r*d.y; float i=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20)); return mat3(T*i,B*i,N); }
void main(){
 int m=vM; vec2 px=gl_FragCoord.xy;
#ifdef DISUELVE
 { float z=ign(px+37.*mod(jit.w,8.)); if(uDis>0.?z>uDis:z<1.+uDis) discard; }
#endif
 vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; vec3 V=normalize(-vR); vec3 tb=TAB[m]; bool piso=N.y>.7; vec2 uvb=vU; float dist=length(vR);
 vec2 uvt=uvb*tb.y; if(!piso&&m<48) uvt+=vec2(h11(vC.a*77.),h11(vC.a*31.)*.5); vec4 a=texture(tA,vec3(uvt,tb.x)),b=texture(tB,vec3(uvt,tb.x));
 vec2 uvm=piso?uvb/32.:vec2(uvb.x/17.+vC.a*7.3,uvb.y/23.+vC.a*3.1); vec4 ma=texture(tMa,uvm);
 if(piso&&m<24){ vec2 r=mat2(.8,.6,-.6,.8)*uvb*tb.y*.37; vec4 a2=texture(tA,vec3(r,tb.x)); float k=m==${M.banqueta}||m==${M.cantera}||m==${M.andador}||m==${M.adoquin}?.0:smoothstep(.3,.7,ma.b)*.75; a=mix(a,a2,k); }
 Sup S; S.al=a.rgb*vC.rgb; S.n=N; S.ru=b.z; S.me=m==${M.lamina}?.75:m==${M.metal}?.55:0.; S.ao=vAO*b.a; S.em=0.; S.ax=0.; S.cl=0; mat3 F=marcoTBN(N,vR,uvb); vec3 nt=vec3((b.xy*2.-1.)*tb.z*(piso?.5:m==8||m==5?.22:.62),0.); float h=a.a; bool tex=true; vec3 vc=vC.rgb; float s=vC.a; int si=int(vC.a*255.+.5);
 if(m==${M.asfalto}){ float gr=ma.r*smoothstep(.38,.62,texture(tMa,uvb/83.).b)*.8,pa=ma.g; S.al*=mix(1.,.62,step(.3,pa)*(.5+.5*pa)); S.al*=1.-.5*gr; h-=gr*.5; S.al=mix(S.al,vec3(.2,.185,.16),smoothstep(.55,.85,ma.b)*.3); S.ru=mix(S.ru,.97,gr); }
 else if(m==${M.banqueta}||m==${M.concreto}||m==${M.cantera}){ S.al*=1.-.55*ma.r*(m==${M.cantera}?.3:1.); S.al*=mix(.78,1.06,ma.b); }
 else if(m==${M.pasto}||m==${M.seco}){ vec4 m2=texture(tMa,uvb/113.); S.al*=mix(.86,1.1,ma.b)*mix(.8,1.2,m2.b); S.al=mix(S.al,S.al*vec3(1.22,1.06,.74),smoothstep(.42,.66,m2.a)*.8); nt*=.55; S.ru=.95; }
 else if(m==${M.aplanado}){ float y=uvb.y; float ch=texture(tMa,vec2(uvb.x/2.7+s*3.,uvb.y/46.)).b; float mu=smoothstep(.9,.0,y)*.5*smoothstep(.25,.75,ma.b+.2)+smoothstep(.56,.85,ch)*.32; S.al=mix(S.al,S.al*vec3(.5,.46,.4),clamp(mu,0.,.75)*step(-.5,y)); float de=smoothstep(.70,.74,ma.b*.72+ma.a*.28+.12*smoothstep(1.2,.0,y))*step(.35,h11(s*9.)); vec3 co=vec3(.40,.375,.335)*(.8+.4*a.g); S.al=mix(S.al,co,de*(1.-float(piso))); S.al*=1.-.28*ma.r*step(.72,h11(s*13.)); h-=de*.4; }
 else if(m==${M.block}||m==${M.tabique}||m==${M.aparente}){ float ch=texture(tMa,vec2(uvb.x/3.1+s*5.,uvb.y/40.)).b; S.al*=mix(1.05,.62,smoothstep(.5,.85,ch)); S.al*=mix(.8,1.1,ma.b); S.al=mix(S.al,S.al*vec3(.6,.62,.5),smoothstep(.7,.0,uvb.y)*.6*float(!piso)); }
 else if(m==${M.imper}){ S.al*=mix(.75,1.1,ma.b); S.ru=mix(S.ru,.35,smoothstep(.6,.72,ma.a)*.0); }
 else if(m==${M.metal}){ S.al=vc*mix(.78,1.05,ma.b)*mix(1.,a.r,.25); S.ru=.5; } else if(m==${M.lamina}){ S.al*=mix(.82,1.06,ma.b); }
 else if(m==${M.ventana}){ vec3 D=-V; ventanaS(S,uvb,vc.rg*8.,int(vc.b*255.+.5),s,vec3(dot(D,F[0]),dot(D,F[1]),-dot(D,N)),F); tex=false; }
 else if(m==${M.cortina}){ float w=fwidth(uvb.y),f=fract(uvb.y/.085)-.5,lo=smoothstep(.03,.008,w); nt=vec3(nt.x*.3,lo*(abs(f)>.4?-1.6*sign(f):f*1.1),0.); S.al=vc*mix(.78,1.,ma.b)*(.93+.14*a.r)*mix(1.,.55,smoothstep(.43,.5,abs(f))*lo); S.al=mix(S.al,vec3(.26,.15,.09)*a.r*1.5,smoothstep(.66,.8,ma.b*.6+ma.a*.4+.25*smoothstep(.5,0.,uvb.y))*.8); S.al*=mix(1.,.6,step(uvb.y,.1)); S.me=.35; S.ru=.5+.2*ma.b; }
 else if(m==${M.porton}){ float t=h11(floor(s*255./7.)*3.7); vec2 w=fwidth(uvb); float le=t<.5?1.18:1.4; vec2 q=vec2(mod(uvb.x,le),uvb.y); float ma2=max(smoothstep(.035+w.x,.035-w.x,min(q.x,le-q.x)),smoothstep(.03+w.y,.03-w.y,min(abs(q.y-.9),min(abs(q.y-1.85),abs(q.y-.06))))); float ny=0.,nx=0.; bool vi=false; if(ma2<.5){ if(t<.34){ float f=fract(q.y/.1)-.5; ny=f*1.4*smoothstep(.06,.015,w.y); } else if(t<.7){ float f=fract(q.x/.1)-.5; nx=f*1.5*smoothstep(.06,.015,w.x); } else { vec2 f=abs(fract(vec2(q.x/le*3.,q.y/.45))-.5); float e=max(f.x,f.y); nx=(f.x>f.y?sign(fract(q.x/le*3.)-.5):0.)*smoothstep(.34,.4,e)*.7; ny=(f.y>f.x?sign(fract(q.y/.45)-.5):0.)*smoothstep(.34,.4,e)*.7; } vi=q.y>1.88&&t>.2; } nt=vec3(nx,ny,0.)+nt*.4; S.al=vc*(.86+.2*a.r)*mix(.8,1.05,ma.b); S.al=mix(S.al,vec3(.25,.13,.07),smoothstep(.72,.86,ma.b*.5+ma.a*.5+.28*smoothstep(.35,0.,uvb.y))*.8); S.me=.1; S.ru=.48; if(vi){ S.al=vec3(.09,.1,.1); S.cl=3; S.ru=.12; nt*=.2; } vec2 ch=uvb-vec2(le*.9,1.05); if(s*255.>129.&&abs(uvb.x-.82)<.025&&abs(uvb.y-1.)<.09){ S.al=vec3(.6,.55,.4); S.me=.9; S.ru=.3; } }
 else if(m==${M.letrero}){ float sl=floor(vc.r*255.+.5),ly=floor(vc.g*255.+.5); vec2 u=(vec2(mod(sl,8.),floor(sl/8.))+clamp(vec2(uvb.x,1.-uvb.y),.006,.994))*vec2(.125,.03125); vec2 gx=dFdx(uvb)*vec2(.125,-.03125),gy=dFdy(uvb)*vec2(.125,-.03125); vec3 t=textureGrad(tLe,vec3(u,ly),gx,gy).rgb; S.al=t*.9*mix(.85,1.,ma.b); S.ru=.38; S.me=0.; S.em=vc.b>.5?solC.w*2.2:0.; tex=false; }
 else if(m==${M.luz}){ S.al=vc; S.ru=.3; tex=false; float e; if(si>=200){ int q=si-200,f=q/3,k=q-f*3; e=semaforo(uvb.x,f,cam.w)==k?26.:0.; if(e==0.) S.al*=.13; } else if(si==1) { e=hor.y*60.; S.al=mix(vec3(.75),vc,hor.y); } else e=si==120?6.+hor.y*12.:hor.y*30.; S.em=e; }
 else if(m==${M.vial}){ float de=smoothstep(.28,.62,h*.55+ma.b*.5-.35*ma.r+.18); if(de<.35+.3*ign(px+jit.w*3.)) discard; S.al=vc*vc*(.72+.2*a.r)*mix(.72,1.,ma.b); S.ru=.62; nt*=.6; }
 else if(m==${M.vidrio}){ vec2 pa=floor(uvb/vec2(1.55,1.58)); float r=h21(pa+s*97.); S.al=vc*.16*(.7+.6*r); S.cl=3; S.ru=.03; S.n=normalize(F*vec3((h21(pa+3.)-.5)*.018,(h21(pa+9.)-.5)*.018,1.)); S.em=step(r,hor.z*.7)*solC.w*.8; if(S.em>0.) S.al=vec3(.9,.8,.6)*.8; tex=false; vec2 f=abs(fract(uvb/vec2(1.55,1.58))-.5); vec2 w=fwidth(uvb)/1.5; if(max(f.x+w.x,f.y+w.y)>.488){ S.al=vec3(.3); S.cl=0; S.ru=.4; S.me=.6; S.em=0.; } }
 else if(m==${M.liso}){ S.al=vc*(.93+.1*ma.b); S.ru=max(.12,s); S.me=0.; S.al=mix(S.al,S.al*.7,smoothstep(.55,.8,ma.b)*.3); }
 else if(m==${M.pintura}){ float de=smoothstep(.36,.6,h*.5+ma.b*.55+.06); vec3 co=a.rgb*vec3(.9,.88,.84); S.al=mix(co,vc*vc*.95*(.75+.3*a.r),de); S.ru=mix(.9,.6,de); }
 else if(m==${M.agua}){ vec2 q=vR.xz+cam.xz; float t=cam.w; vec2 g=vec2(0); for(int i=0;i<4;i++){ float f=1.3*exp2(float(i)*.9),an=float(i)*2.1+.5; vec2 di=vec2(cos(an),sin(an)); g+=di*cos(dot(q,di)*f*2.+t*(1.2+float(i)*.7))*.03; } S.n=normalize(vec3(-g.x,1.,-g.y)); S.al=vec3(.035,.06,.05); S.ru=.05; S.cl=2; S.ax=1.; tex=false; }
 else if(m==${M.vitral}){ vec2 q=uvb*1.15; vec2 w=q+.35*vec2(sin(q.y*1.7+s*9.),cos(q.x*1.3)); vec2 i=floor(w*2.2),f=fract(w*2.2); float d1=9.,d2=9.,id=0.; for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=vec2(x,y),o=vec2(h21(i+g),h21(i+g+51.)); float d=length(g+o-f); if(d<d1){d2=d1;d1=d;id=h21(i+g+9.);}else if(d<d2)d2=d; } float te=.5+.5*sin(q.x*.28+1.5*sin(q.y*.35+s*6.)); vec3 c=mix(vec3(.75,.1,.03),vec3(.95,.45,.05),id); c=mix(c,mix(vec3(.05,.12,.5),vec3(.1,.45,.6),id),smoothstep(.55,.75,te)); c=mix(c,vec3(.9,.75,.25),step(.9,id)); float pl=smoothstep(.03,.07,d2-d1); S.al=mix(vec3(.02),c*.42,pl); S.cl=pl>.5?3:0; S.ru=.14; S.em=pl*(solC.w*3.5+.02); S.n=normalize(F*vec3((id-.5)*.05,(h11(id*99.)-.5)*.05,1.)); if(S.em>.1) S.al=c; tex=false; }
 else if(m>=${M.fachada}&&m<48){ int k=m-${M.fachada}; vec2 q=uvb; float lej=0.; if(k==15){ q=uvb/vec2(3.1,2.85); k=0; lej=1.; } if(piso&&lej>.5){ S.al=vc*mix(.7,1.05,ma.b); S.ru=.9; } else {
  vec2 c=floor(q),f=q-c,w=max(fwidth(q),1e-4)*.55; float r=h21(c+s*193.),r2=h21(c+s*77.+5.); bool pb=c.y<.5; vec4 v=k==3?vec4(.31,.04,.69,.74):k==4||k==5||k==11?vec4(.04,.33,.96,.85):k==2?vec4(.14,.3,.86,.82):k==6?vec4(.14,.28,.86,.78):vec4(.26,.34,.74,.77); int pz=0; vec3 cp=vec3(.5);
  if(lej<.5&&pb){ if(k==0||k==9){ float t=h21(vec2(c.x*3.1,s*51.)); if(t<.36){ v=vec4(.1,0.,.9,.83); pz=1; } else if(t<.58){ v=vec4(.34,0.,.66,.73); pz=1; } else v=vec4(.27,.32,.73,.73); } else if(k==1||k==2||k==4){ v=vec4(.07,0.,.93,.74); pz=h21(vec2(c.x,s*91.))<.55?2:3; } else if(k==3){ v=h21(vec2(c.x,s*3.))<.4?vec4(.17,0.,.83,.71):vec4(.31,.23,.69,.74); pz=v.y<.01?1:0; } else v=vec4(.12,.24,.88,.73); cp=pz==1?(h21(vec2(s*13.,c.x))<.4?vec3(.75):h21(vec2(s*13.,c.x))<.75?vec3(.06):vec3(.16,.1,.06)):vec3(.55)*mix(vec3(1),h13(s*29.),.25); }
  float me=cajaS(f,v,w),bo=cajaS(f,v+vec4(-.03,-.03,.03,.03),w)-me; if(k!=3) bo*=.5; float y=q.y; S.al*=mix(1.,.72,smoothstep(.35,.0,y)*.6); S.al=mix(S.al,k==3?vec3(.66,.6,.54):S.al*.72,bo);
  if(me>.5){ tex=false; float pre=step(h21(c+s*311.),hor.z)*solC.w; if(pz==1||pz==3){ S.al=cp*(.85+.3*fract(f.y*9.)); S.ru=.5; S.me=.2; } else { S.cl=3; S.ru=.06; S.al=pz==2?mix(vec3(.05,.05,.05),h13(r*99.)*.5,.5*step(.3,fract(f.x*7.+r)))*.6:mix(vec3(.035,.045,.05),vec3(.33,.31,.28),step(.62,r)*.8); S.em=pz==2?max(.25,pre*2.):pre*.9; if(S.em>.3) S.al=mix(vec3(1.,.72,.4),vec3(.9,.95,1.),step(.7,r2))*.75; if(pz==2&&S.em<=.3) S.em=0.; S.n=normalize(F*vec3((r-.5)*.02,(r2-.5)*.02,1.)); float mr=max(smoothstep(.035+w.x,.035-w.x,abs(f.x-.5*(v.x+v.z))),0.)*.6; S.al=mix(S.al,vec3(.4),mr*(1.-min(1.,S.em))); } } } }
#ifdef RECORTE
 else if(m==${M.reja}){ vec2 w=fwidth(uvb)*.6; float y=uvb.y; float b=max(linea(uvb.x,.115,.009,w.x),max(linea(y-.12,1.12,.02,w.y),smoothstep(.02+w.y,.02-w.y,abs(y-.12)))); if(b<.5&&b<ignT(px)) discard; S.al=vc*(.9+.15*ma.b); S.ru=.5; S.me=.2; S.n=normalize(N+F[0]*(fract(uvb.x/.115+.5)-.5)*3.*smoothstep(.01,.002,w.x)); tex=false; }
 else if(m==${M.baranda}){ vec2 w=fwidth(uvb)*.6; float y=uvb.y; float b=max(linea(uvb.x,.12,.007,w.x),max(smoothstep(.07+w.y,.07-w.y,abs(y-.0)),0.)); b=max(b,smoothstep(.022+w.y,.022-w.y,abs(y-.96))); b=max(b,smoothstep(.01+w.y,.01-w.y,abs(y-.78))); vec2 r=vec2(mod(uvb.x,.24)-.12,y-.87); b=max(b,smoothstep(.008+w.x,.008-w.x,abs(length(r)-.07))); if(b<.5&&b<ignT(px)) discard; S.al=vc; S.ru=.5; S.me=.2; S.n=normalize(N+F[0]*(fract(uvb.x/.12+.5)-.5)*3.*smoothstep(.01,.002,w.x)); tex=false; }
 else if(m==${M.malla}){ vec2 q=mat2(.7071,.7071,-.7071,.7071)*uvb; vec2 w=fwidth(q)*.6; float b=max(linea(q.x,.055,.0022,w.x),linea(q.y,.055,.0022,w.y)); if(b<.5&&b<ignT(px)) discard; S.al=vc*.8; S.ru=.45; S.me=.7; tex=false; }
#endif
 if(tex){ float fl=smoothstep(60.,20.,dist)*.6+.4; S.n=normalize(F*vec3(nt.xy*fl,1.)); }
 // lluvia: todo lo que mira al cielo se moja; charcos en lo plano
 float moj=cli.x*smoothstep(-.2,.5,N.y+.3*ma.b)*step(.3,vAO); if(moj>0.&&S.cl!=3){ float po=m<24&&piso?smoothstep(.62-.3*cli.z,.70-.3*cli.z,ma.a+.10*(1.-h))*cli.z*step(.97,N.y):0.; S.al*=mix(1.,.55,moj*(1.-S.me)*step(S.ax,.5)); S.ru=mix(S.ru,mix(S.ru*.45,.04,po),moj); vec3 np=N; if(po>.01&&cli.y>.0){ vec2 q=(vR.xz+cam.xz)*2.2; vec2 g=vec2(0); for(int i=0;i<2;i++){ vec2 c=floor(q),f=fract(q)-.5; float r=h21(c+float(i)*17.),t=fract(cam.w*1.4+r); float d=length(f); g+=f/max(d,.01)*sin(d*40.-t*26.)*exp(-d*7.)*(1.-t)*cli.y; q=q*1.37+3.1; } np=normalize(vec3(g.x*.22,1.,g.y*.22)); } S.n=normalize(mix(S.n,np,po*moj)); S.ax=max(S.ax,moj*(.35+.65*po)); if(S.cl==0) S.cl=2; }
 if(S.cl==0) S.ax=0.;
 salida(S.al,S.n,S.ru,S.me,S.ao,S.em,S.ax,S.cl); }`;

export const VS_SOMBRA = CUADRO + `layout(location=0) in vec4 aP; layout(location=3) in vec2 aU; uniform vec3 uO; uniform mat4 uSM; out vec2 vU; flat out int vM; void main(){ vU=aU/64.; vM=int(aP.w+.5); gl_Position=uSM*vec4(aP.xyz/64.+uO,1.); if(gl_Position.z<(RZ==1?0.:-1.)) gl_Position.z=RZ==1?0.:-1.; }`;
export const FS_SOMBRA_REC = `in vec2 vU; flat in int vM; void main(){ vec2 u=vU; float p=vM==${M.malla}?.055:.115; if(vM==${M.malla}) u=mat2(.7071,.7071,-.7071,.7071)*u; float x=abs(fract(u.x/p+.5)-.5)*p; bool b=x<.011||(vM==${M.baranda}&&abs(u.y-.96)<.03)||(vM==${M.reja}&&abs(u.y-.12)<.03); if(!b) discard; }`;
export { RUIDO };
