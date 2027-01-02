// Cielo: dispersion atmosferica fisica (Rayleigh + Mie + ozono, multiple) y nubes volumetricas amortizadas.
import { gl, prog, tex, fbo, pantalla, mips, VS_PANT } from './gl.js';
import { RUIDO } from './materiales.js';
import { PI, lim, suave } from './mate.js';

export const E_SOL = 20; // irradiancia solar fuera de la atmosfera en unidades del juego
/** Biblioteca GLSL: LUTs de atmosfera. Altura en km sobre el nivel del mar; el valle esta a 2.6 km. */
export const ATM = `
const float PI=3.14159265,Rg=6362.6,Rt=6460.,R0=6360.; const vec3 ESOL=vec3(${E_SOL}.)*vec3(1.,.985,.955);
const vec3 bR=vec3(5.802,13.558,33.1)*1e-3; const vec3 bO=vec3(.65,1.881,.085)*1e-3;
uniform sampler2D tTr,tMs,tSv,tAp; uniform float uMie;
void medio(float r,out vec3 sR,out float sM,out vec3 ext){ float h=r-R0; float dR=exp(-h/8.),dM=exp(-max(h-2.6,0.)/1.1)*uMie,dO=max(0.,1.-abs(h-25.)/15.); sR=bR*dR; sM=3.9e-3*dM; ext=sR+vec3(4.5e-3*dM)+bO*dO; }
float esfera(float r,float mu,float R){ float d=r*r*(mu*mu-1.)+R*R; if(d<0.) return -1.; d=sqrt(d); float a=-r*mu-d,b=-r*mu+d; return a>0.?a:b; }
vec2 uvTr(float r,float mu){ float H=sqrt(Rt*Rt-Rg*Rg),rho=sqrt(max(r*r-Rg*Rg,0.)); float d=max(0.,-r*mu+sqrt(max(r*r*(mu*mu-1.)+Rt*Rt,0.))); float a=Rt-r,b=rho+H; return vec2((d-a)/(b-a),rho/H); }
vec3 transm(float r,float mu){ return textureLod(tTr,uvTr(r,mu),0.).rgb; }
vec3 transmSol(float r,float mu){ float s=-sqrt(max(1.-(Rg/r)*(Rg/r),0.)); return transm(r,max(mu,s))*smoothstep(s-.0047,s+.0047,mu); }
float fR(float c){ return 3./(16.*PI)*(1.+c*c); }
float fM(float c,float g){ float k=3./(8.*PI)*(1.-g*g)/(2.+g*g); return k*(1.+c*c)/pow(1.+g*g-2.*g*c,1.5); }
vec2 uvSv(float r,vec3 d,vec3 s){ float vh=sqrt(r*r-Rg*Rg),be=acos(vh/r),zh=PI-be,a=acos(clamp(d.y,-1.,1.)); float y=a<zh?(1.-sqrt(max(0.,1.-a/zh)))*.5:sqrt((a-zh)/be)*.5+.5; vec2 q=normalize(d.xz+vec2(1e-5,0)),w=normalize(s.xz+vec2(1e-5,0)); float c=-dot(q,w); return vec2(sqrt(clamp(c*.5+.5,0.,1.))*(191./192.)+.5/192.,y*(107./108.)+.5/108.); }
vec3 cieloLuz(vec3 d,vec3 s){ return textureLod(tSv,uvSv(Rg+.06,d,s),0.).rgb; }
// perspectiva aerea: atlas 32x32x32, distancia en km
vec4 aerea(vec2 uv,float km){ float s=sqrt(clamp(km/40.,0.,1.))*32.-.5,a=clamp(floor(s),0.,31.),b=min(a+1.,31.); vec2 q=(uv*31.+.5)/32.; vec4 x=textureLod(tAp,vec2((q.x+a)/32.,q.y),0.),y=textureLod(tAp,vec2((q.x+b)/32.,q.y),0.); vec4 o=mix(x,y,clamp(s-a,0.,1.)); float w=clamp(s+.5,0.,1.); return vec4(o.rgb*w*w,mix(1.,o.a,w*w)); }
`;
const INTEG = `
// integra dispersion simple+multiple a lo largo de un rayo; devuelve luz y transmitancia
vec3 integra(vec3 p,vec3 d,vec3 s,float tm,int n,out vec3 T){ T=vec3(1); vec3 L=vec3(0); float c=dot(d,s),pr=fR(c),pm=fM(c,.8)*.82+fM(c,-.2)*.18,t0=0.; for(int i=0;i<n;i++){ float f=(float(i)+.3)/float(n),t=tm*f*f*(1.5-.5*f),t1=tm*(float(i)+1.)/float(n); t1=t1/tm; t1=tm*t1*t1*(1.5-.5*t1); float dt=t1-t0; vec3 q=p+d*(t0+dt*.5); t0=t1; float r=length(q),mu=dot(q,s)/r; vec3 sR,e; float sM; medio(r,sR,sM,e); vec3 Ts=exp(-e*dt); vec3 ms=textureLod(tMs,vec2(mu*.5+.5,clamp((r-Rg)/(Rt-Rg),0.,1.))*(31./32.)+.5/32.,0.).rgb; vec3 S=transmSol(r,mu)*(sR*pr+sM*pm)+ms*(sR+sM); L+=T*(S-S*Ts)/max(e,vec3(1e-7)); T*=Ts; } return L*ESOL; }
`;
const FS_TR = ATM + `in vec2 uv; out vec4 o; void main(){ vec2 u=uv; float H=sqrt(Rt*Rt-Rg*Rg),rho=H*u.y,r=sqrt(rho*rho+Rg*Rg),a=Rt-r,b=rho+H,d=a+u.x*(b-a),mu=d==0.?1.:(H*H-rho*rho-d*d)/(2.*r*d); mu=clamp(mu,-1.,1.); vec3 od=vec3(0); float dt=d/40.; for(int i=0;i<40;i++){ float t=(float(i)+.5)*dt,q=sqrt(t*t+2.*r*mu*t+r*r); vec3 sR,e; float sM; medio(q,sR,sM,e); od+=e*dt; } o=vec4(exp(-od),1); }`;
const FS_MS = ATM + `in vec2 uv; out vec4 o; void main(){ vec2 u=clamp((uv-.5/32.)*32./31.,0.,1.); float mu=u.x*2.-1.,r=Rg+.01+u.y*(Rt-Rg-.02); vec3 s=vec3(sqrt(max(0.,1.-mu*mu)),mu,0),p=vec3(0,r,0),L2=vec3(0),f=vec3(0);
 for(int i=0;i<64;i++){ float a=(float(i/8)+.5)/8.,b=(float(i%8)+.5)/8.,ph=6.2831853*a,ct=1.-2.*b,st=sqrt(1.-ct*ct); vec3 d=vec3(cos(ph)*st,ct,sin(ph)*st); float tg=esfera(r,d.y,Rg),tt=esfera(r,d.y,Rt); bool gr=tg>0.&&d.y<0.; float tm=gr?tg:tt,dt=tm/20.; vec3 T=vec3(1),L=vec3(0),F=vec3(0);
  for(int k=0;k<20;k++){ vec3 q=p+d*((float(k)+.3)*dt); float R=length(q),m=dot(q,s)/R; vec3 sR,e; float sM; medio(R,sR,sM,e); vec3 Ts=exp(-e*dt),sc=sR+sM,S=transmSol(R,m)*sc/(4.*PI); L+=T*(S-S*Ts)/e; F+=T*(sc-sc*Ts)/e; T*=Ts; }
  if(gr){ vec3 q=p+d*tm; float m=dot(normalize(q),s); L+=T*transmSol(Rg+.01,m)*max(m,0.)*vec3(.14,.13,.11)/PI; } L2+=L/64.; f+=F/64.; } o=vec4(L2/(1.-f),1); }`;
const FS_SV = ATM + INTEG + `in vec2 uv; uniform vec3 uSol; out vec4 o; void main(){ vec2 u=vec2((uv.x-.5/192.)*192./191.,(uv.y-.5/108.)*108./107.); float r=Rg+.06,vh=sqrt(r*r-Rg*Rg),be=acos(vh/r),zh=PI-be,a; if(u.y<.5){ float c=1.-2.*u.y; a=zh*(1.-c*c); } else { float c=u.y*2.-1.; a=zh+be*c*c; } float cl=-(u.x*u.x*2.-1.),sl=sqrt(max(0.,1.-cl*cl)); float ms=clamp(uSol.y,-1.,1.); vec3 s=vec3(sqrt(1.-ms*ms),ms,0),d=vec3(sin(a)*cl,cos(a),sin(a)*sl),p=vec3(0,r,0); float tg=esfera(r,d.y,Rg),tt=esfera(r,d.y,Rt); float tm=(tg>0.&&d.y<0.)?tg:tt; vec3 T; o=vec4(integra(p,d,s,tm,34,T),1); }`;
const FS_AP = ATM + INTEG + `in vec2 uv; uniform vec3 uSol; uniform mat4 uVPi; uniform float uAlt,uGr; out vec4 o; void main(){ vec2 c=uv*vec2(1024.,32.); float k=floor(c.x/32.); vec2 q=(vec2(mod(c.x,32.),c.y)-.5)/31.; float km=(k+1.)/32.; km*=km*40.; vec4 w=uVPi*vec4(q*2.-1.,.5,1.); vec3 d=normalize(w.xyz/w.w); vec3 p=vec3(0,Rg+max(uAlt,.01),0); float tg=esfera(p.y,d.y,Rg-.25); if(d.y<0.&&tg>0.) km=min(km,tg); vec3 T; vec3 L=integra(p,d,uSol,km,10,T); L=mix(L,vec3(dot(L,vec3(.3,.59,.11)))*vec3(.84,.94,1.07)*.5,uGr); o=vec4(L,dot(T,vec3(.3,.45,.25))); }`;

// ---------- nubes
const FS_VOL = RUIDO + `in vec2 uv; uniform float uZ,uN; uniform int uT; out vec4 o;
uint h3(uvec3 p){ uint n=p.x*1597334673u^p.y*3812015801u^p.z*2798796415u; n^=n>>15; n*=2246822519u; return n^(n>>13); }
float h31(vec3 p){ return float(h3(uvec3(p))&0xffffffu)/16777215.; } vec3 h33(vec3 p){ uint n=h3(uvec3(p)); return vec3(n&1023u,(n>>10)&1023u,(n>>20)&1023u)/1023.; }
float v3(vec3 p,float q){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec3 j=mod(i+1.,q); i=mod(i,q); return mix(mix(mix(h31(i),h31(vec3(j.x,i.yz)),f.x),mix(h31(vec3(i.x,j.y,i.z)),h31(vec3(j.xy,i.z)),f.x),f.y),mix(mix(h31(vec3(i.xy,j.z)),h31(vec3(j.x,i.y,j.z)),f.x),mix(h31(vec3(i.x,j.yz)),h31(j),f.x),f.y),f.z); }
float w3(vec3 p,float q){ vec3 i=floor(p),f=fract(p); float a=9.; for(int z=-1;z<2;z++)for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec3 g=vec3(x,y,z),r=g+h33(mod(i+g,q))-f; a=min(a,dot(r,r)); } return 1.-min(1.,sqrt(a)); }
void main(){ vec3 p=vec3(uv,(uZ+.5)/uN); float v; if(uT==0){ float f=0.,a=.55,n=0.; for(int i=0;i<5;i++){ float q=4.*exp2(float(i)); f+=a*v3(p*q,q); n+=a; a*=.52; } f/=n; float w=w3(p*4.,4.)*.625+w3(p*9.,9.)*.25+w3(p*18.,18.)*.125; v=clamp((f-(w*-1.+1.)*-1.-1.+0.)*1.,0.,1.); v=clamp((f*.9+.1-(1.-w)*.55)/(1.-(1.-w)*.55),0.,1.); v=mix(v,w,.35); }
 else v=w3(p*3.,3.)*.55+w3(p*7.,7.)*.3+w3(p*14.,14.)*.15; o=vec4(v); }`;
const FS_CLIMA = RUIDO + `in vec2 uv; out vec4 o; void main(){ vec2 u=uv+.018*(vec2(fbm(uv*12.,12.,4),fbm(uv*12.+4.,12.,4))-.5); float a=1.-vor(u*17.,17.).x,b=1.-vor(u*9.+3.,9.).x,g=fbm(uv*5.+1.,5.,4); o=vec4(clamp(a*.42+b*.33+g*.34-.02,0.,1.),fbm(u*6.+5.,6.,4),fbm(u*22.+2.,22.,4),fbm(uv*16.+9.,16.,5)); }`;
export const NUBE = `
uniform sampler3D tBase,tDet; uniform sampler2D tCli; uniform vec4 uNub; // cobertura, desplazamiento xz km, densidad
const float CB=1.55,CT=4.1;
float rem(float x,float a,float b){ return clamp((x-a)/(b-a),0.,1.); }
float densN(vec3 p,bool fino){ float h=(p.y-CB)/(CT-CB); if(h<0.||h>1.) return 0.; vec2 w=p.xz+uNub.yz; vec3 m=textureLod(tCli,w/38.,0.).rgb; float cob=rem(m.r+.1*(m.b-.5),.94-uNub.x*.8,1.16-uNub.x*.72); if(cob<.01) return 0.; float c1=1.-cob,ce=c1*c1*mix(c1,1.,.15); float al=mix(.08,mix(.34,.98,m.g)*(.8+.4*m.b),1.-c1*mix(c1,1.,.3))*mix(.5,1.2,smoothstep(.1,.45,uNub.x)); if(h>al) return 0.; float pe=smoothstep(0.,.045,h)*(1.-smoothstep(al*.4,al,h)); float b=textureLod(tBase,vec3(w.x,p.y*1.1,w.y)/5.2,0.).r; b=mix(b,.9,.42*(1.-smoothstep(0.,al*.45,h))); float d=rem(b*pe*1.08,1.-mix(.12,.8,1.-ce),1.)*mix(.7,1.25,h); if(fino&&d>0.){ vec3 q=vec3(w.x,p.y-.02*uNub.y,w.y); float e=textureLod(tDet,q*1.15,0.).r*.64+textureLod(tDet,q*3.7+.3,0.).r*.36; d=rem(d,(h<.06?e:1.-e*.85)*.42,1.); } return d*uNub.w; }
vec2 octA(vec3 d){ d.xz/=abs(d.x)+abs(d.y)+abs(d.z); return vec2(d.x+d.z,d.x-d.z)*.5+.5; }
vec3 octD(vec2 u){ u=u*2.-1.; vec2 t=vec2(u.x+u.y,u.x-u.y)*.5; return normalize(vec3(t.x,1.-abs(t.x)-abs(t.y),t.y)); }`;
const FS_NUB = ATM + NUBE + `in vec2 uv; uniform vec3 uLuz; uniform float uF,uMz; uniform int uPasos; uniform sampler2D tPrev; out vec4 o;
float fase(float c,float g){ return (1.-g*g)/(12.566*pow(1.+g*g-2.*g*c,1.5)); }
void main(){ vec3 d=octD(uv); d.y=max(d.y,.004); float r=Rg+.06; float a=esfera(r,d.y,Rg+CB),b=esfera(r,d.y,Rg+CT); float L=min(b-a,13.); vec4 pv=textureLod(tPrev,uv,0.); if(a>75.){ o=vec4(0,0,1,a); return; } int n=uPasos; float dt=clamp(L/float(n)*1.1,.05,.2),df=max(dt*.2,.018); float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uF*.61803); float T=1.,S=0.,A=0.,D=0.,W=0.; float c=dot(d,uLuz); vec3 p0=vec3(0,r,0); float t=a+j*dt; bool fino=false; int vac=0; float te=b<a?a:a+L;
 for(int i=0;i<n*3;i++){ if(t>te) break; vec3 q=p0+d*t; vec3 p=vec3(q.x,length(q)-Rg,q.z); float de=densN(p,fino); if(!fino){ if(de>.0){ fino=true; t-=dt*(.9-.6*j); vac=0; continue; } t+=dt; continue; } float paso=df*(1.+.5*(t-a)/max(L,1.));
  if(de>.003){ vac=0; float h=(p.y-CB)/(CT-CB),tau=0.,ds=.06; vec3 l=p; for(int k=0;k<6;k++){ l+=uLuz*ds*.5; tau+=densN(l,k<3)*ds; l+=uLuz*ds*.5; ds*=1.7; } float ex=exp(-de*paso); float s=0.,x=1.,y=1.,g=1.; for(int k=0;k<4;k++){ s+=x*exp(-tau*y)*mix(fase(c,.8*g),fase(c,-.25*g),.3); x*=.55; y*=.3; g*=.5; } s*=1.-.55*exp(-de*.8)*(1.-.5*max(c,0.)); float am=(.3+.7*h)*mix(.5,1.,exp(-de*.3)); S+=T*s*(1.-ex); A+=T*am*(1.-ex); D+=T*(1.-ex)*t; W+=T*(1.-ex); T*=ex; if(T<.012) break; } else if(++vac>6){ fino=false; t+=dt*.5; continue; } t+=paso; }
 // cirros: velo de hielo a 7 km, en fibras peinadas por el viento
 if(T>.02&&d.y>.02){ float tc=esfera(r,d.y,Rg+7.); vec2 w=(d*tc).xz+uNub.yz*2.5,v=(textureLod(tCli,w/57.,0.).gb-.5)*vec2(4.,1.5); float re=smoothstep(.44,.66,textureLod(tCli,w/83.+.37,0.).g); vec2 u=mat2(.86,.5,-.5,.86)*w+v; float f=textureLod(tCli,u*vec2(.008,.036),0.).a*.6+textureLod(tCli,u*vec2(.021,.094)+.31,0.).a*.28+textureLod(tCli,u*vec2(.05,.19)+.7,0.).a*.12; float x=1.-exp(-re*pow(smoothstep(.4,.82,f),1.5)*mix(.55,.95,smoothstep(.05,.35,uNub.x))/sqrt(max(d.y,.1))*.55); S+=T*x*(fase(c,.7)*.7+.055); A+=T*x*.6; D+=T*x*min(tc,60.); W+=T*x; T*=1.-x; }
 o=vec4(S,A,T<.012?0.:T,W>0.?D/W:a); if(uMz<1.){ if(o.z>.995) o.w=pv.w; else if(pv.z>.995) pv.w=o.w; o=mix(pv,o,uMz); } }`;
const FS_SOMN = ATM + NUBE + `in vec2 uv; uniform vec3 uLuz; uniform vec2 uC; out vec4 o; void main(){ vec2 p=uC+(uv-.5)*24.; float t=0.; float y=max(uLuz.y,.08); for(int i=0;i<8;i++){ float h=CB+(CT-CB)*(float(i)+.5)/8.; t+=densN(vec3(p+uLuz.xz/y*h,h).xzy*1.,false); } o=vec4(exp(-t*(CT-CB)/8./max(y,.25)*.9)); }`;

/** Muestra el cielo completo (gas, sol, luna, estrellas, nubes) hacia una direccion. */
export const CIELO = ATM + NUBE + `
uniform sampler2D tNA,tNB; uniform float uNmix; uniform vec3 uSolD,uLunaD; uniform vec4 uNoche; // luz luna, resplandor ciudad, estrellas, tiempo
float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 estrellas(vec3 d){ vec3 a=abs(d); vec2 u=a.y>max(a.x,a.z)?d.xz/d.y:a.x>a.z?d.yz/d.x+7.:d.xy/d.z+13.; u*=180.; vec2 i=floor(u),f=fract(u)-.5; float h=h12(i); vec2 o=(vec2(h12(i+3.),h12(i+9.))-.5)*.7; float b=smoothstep(.13,.0,length(f-o))*step(.93,h)*pow(h12(i+5.),6.); return b*mix(vec3(1.,.75,.55),vec3(.7,.82,1.),h12(i+1.))*3.; }
vec3 cieloBase(vec3 d){ vec3 c=cieloLuz(d,uSolD)*1.3; float h=max(d.y,0.); c+=uNoche.x*vec3(.35,.5,.85)*.012*(.6+.8*exp(-h*3.))+uNoche.y*vec3(1.,.62,.34)*.02*exp(-h*5.5); return c; }
vec3 cieloTodo(vec3 d,float disco){ vec3 du=vec3(d.x,max(d.y,.003),d.z); vec3 c=cieloBase(du); float r=Rg+.06; if(disco>0.){ float cs=dot(d,uSolD); if(cs>.9999){ float x=acos(min(cs,1.))/.00465; if(x<1.2) c+=disco*transmSol(r,d.y)*ESOL*900.*smoothstep(1.1,.9,x)*(1.-.6*(1.-sqrt(max(0.,1.-min(x,1.)*min(x,1.))))); } float cl=dot(d,uLunaD); if(cl>.99995&&d.y>0.){ float x=acos(min(cl,1.))/.0052; vec3 q=(d-uLunaD)/.0052; float ma=.75+.25*sin(q.x*5.+sin(q.y*4.)*2.)*sin(q.y*6.+1.); c+=disco*uNoche.x*smoothstep(1.05,.95,x)*vec3(1.,.96,.88)*6.*ma; } c+=disco*uNoche.z*estrellas(d)*smoothstep(0.,.25,d.y)*.16*(1.-smoothstep(.7,.95,uNub.x)); }
 vec2 q=octA(normalize(vec3(du.x,max(du.y,.004),du.z))); vec4 n=mix(textureLod(tNA,q,0.),textureLod(tNB,q,0.),uNmix); float gr=smoothstep(.8,.97,uNub.x),to=smoothstep(.95,1.,uNub.x); c=mix(c,vec3(dot(c,vec3(.3,.59,.11)))*vec3(.84,.94,1.07)*mix(.75,.5,to),gr*.94); if(n.z<.999){ float rc=Rg+2.8; vec3 sol=transmSol(rc,uSolD.y+.02)*ESOL; vec3 am=cieloLuz(vec3(0,1,0),uSolD)*1.6+cieloLuz(normalize(vec3(uSolD.x,.25,uSolD.z)),uSolD)*.5; vec3 luz=n.x*(sol+uNoche.x*vec3(.55,.68,1.)*.5)*3.1+n.y*(am*1.05+uNoche.y*vec3(1.,.66,.4)*.035+uNoche.x*vec3(.4,.5,.8)*.012); float k=exp(-n.w*.021); luz=mix(luz,vec3(dot(luz,vec3(.3,.59,.11)))*vec3(.85,.94,1.06)*mix(.8,.46,to),gr); luz=mix(c*(1.-n.z),luz,k); c=c*n.z+luz; } return c; }`;
const FS_ENV = CIELO + `in vec2 uv; uniform vec3 uSuelo; out vec4 o; vec3 oct(vec2 e){ e=e*2.-1.; vec3 v=vec3(e.x,1.-abs(e.x)-abs(e.y),e.y); if(v.y<0.) v.xz=(1.-abs(v.zx))*vec2(v.x>=0.?1.:-1.,v.z>=0.?1.:-1.); return normalize(v); }
void main(){ vec3 d=oct(uv); vec3 c=cieloTodo(vec3(d.x,abs(d.y)<.01?.01:d.y,d.z),0.); if(d.y<0.){ vec3 s=transmSol(Rg+.01,uSolD.y)*ESOL*max(uSolD.y,0.); vec3 a=cieloLuz(vec3(0,1,0),uSolD)*3.1416*.9; c=mix(c,uSuelo*(s*.55+a)/3.1416+uNoche.y*vec3(1.,.7,.4)*.012,smoothstep(0.,.12,-d.y)); } o=vec4(min(c,vec3(400.)),1); }`;
const FS_SH = `in vec2 uv; uniform sampler2D tE; out vec4 o; vec3 oct(vec2 e){ e=e*2.-1.; vec3 v=vec3(e.x,1.-abs(e.x)-abs(e.y),e.y); if(v.y<0.) v.xz=(1.-abs(v.zx))*vec2(v.x>=0.?1.:-1.,v.z>=0.?1.:-1.); return normalize(v); }
void main(){ int k=int(gl_FragCoord.x); vec3 s=vec3(0); float W=0.; for(int y=0;y<16;y++)for(int x=0;x<16;x++){ vec2 u=(vec2(x,y)+.5)/16.; vec3 d=oct(u); vec2 e=abs(u*2.-1.); float a=e.x+e.y; vec3 q=vec3(e.x,1.-a,e.y); float w=pow(dot(q,q),-1.5); float b=k==0?.282095:k==1?.488603*d.y:k==2?.488603*d.z:k==3?.488603*d.x:k==4?1.092548*d.x*d.y:k==5?1.092548*d.y*d.z:k==6?.315392*(3.*d.z*d.z-1.):k==7?1.092548*d.x*d.z:.546274*(d.x*d.x-d.y*d.y); s+=textureLod(tE,u,4.).rgb*b*w; W+=w; } float c=k==0?3.141593:k<4?2.094395:.785398; o=vec4(s*c*12.56637/W,1); }`;

/** Direccion del sol y de la luna para Toluca (19.29 N, 99.66 O, UTC-6). */
export function astros(dia, hora) {
  const dec = .4093 * Math.sin(2 * PI * (284 + dia) / 365), b = 2 * PI * (dia - 81) / 364, et = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
  const ts = hora + (-99.66 + 90) * 4 / 60 + et / 60, H = (ts - 12) * PI / 12, la = 19.29 * PI / 180;
  const f = (h, d) => { const y = Math.sin(la) * Math.sin(d) + Math.cos(la) * Math.cos(d) * Math.cos(h), e = -Math.cos(d) * Math.sin(h), n = Math.sin(d) * Math.cos(la) - Math.cos(d) * Math.sin(la) * Math.cos(h); return [e, y, -n]; };
  return { sol: f(H, dec), luna: f(H + PI * .86, -dec * .7 + .12) };
}

export function crearCielo(cal) {
  const t = {
    tr: tex({ f: 'rgba16f', w: 256, h: 64 }), ms: tex({ f: 'rgba16f', w: 32, h: 32 }), sv: tex({ f: 'rgba16f', w: 192, h: 108 }), ap: tex({ f: 'rgba16f', w: 1024, h: 32 }),
    base: tex({ f: 'r8', w: 96, h: 96, d: 96, vol: true, rep: true }), det: tex({ f: 'r8', w: 32, h: 32, d: 32, vol: true, rep: true }), cli: tex({ f: 'rgba8', w: 512, h: 512, rep: true }),
    env: tex({ f: 'rgba16f', w: 256, h: 256, mip: true }), sh: tex({ f: 'rgba16f', w: 9, h: 1, lin: false }), som: tex({ f: 'r8', w: 256, h: 256 }),
  };
  const N = cal.nubes, D = [0, 1, 2].map(() => tex({ f: 'rgba16f', w: N, h: N })), fD = D.map(x => fbo([x]));
  const f = {}; for (const k of ['tr', 'ms', 'sv', 'ap', 'cli', 'sh', 'som']) f[k] = fbo([t[k]]); f.env = fbo([t.env]);
  const p = { tr: prog('transmitancia', VS_PANT, FS_TR), ms: prog('multiple', VS_PANT, FS_MS), sv: prog('cielo', VS_PANT, FS_SV), ap: prog('aerea', VS_PANT, FS_AP), vol: prog('ruido3d', VS_PANT, FS_VOL), cli: prog('clima', VS_PANT, FS_CLIMA), nub: prog('nubes', VS_PANT, FS_NUB), som: prog('sombra-nubes', VS_PANT, FS_SOMN), env: prog('entorno', VS_PANT, FS_ENV), sh: prog('armonicos', VS_PANT, FS_SH) };
  let mieA = -1, fase = 0, TI = cal.nubesTeselas, arr = 0, arrN = 1, a = 0, b = 1, c = 2, n = 0, mezcla = 1, tv = -99, off = [0, 0], primera = true;
  const E = { t, mie: 2.1, cob: .52, den: 24, viento: [.011, .004], mezcla: 0 };
  const atm = () => ({ tTr: t.tr, tMs: t.ms, tSv: t.sv, tAp: t.ap, uMie: E.mie }), nub = () => ({ tBase: t.base, tDet: t.det, tCli: t.cli, uNub: [E.cob, off[0], off[1], E.den] });
  E.uniformes = () => ({ ...atm(), ...nub(), tNA: D[a], tNB: D[b], uNmix: mezcla, uSolD: E.sol, uLunaD: E.luna, uNoche: E.noche, tEnv: t.env, tSH: t.sh, tSomN: t.som });
  E.iniciar = () => {
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    for (const [q, k, T] of [[t.base, 96, 0], [t.det, 32, 1]]) for (let z = 0; z < k; z++) { const g = fbo([[q, z]]); pantalla(p.vol, { uZ: z, uN: k, uT: T }, g); gl.deleteFramebuffer(g.f); }
    pantalla(p.cli, {}, f.cli);
  };
  const tesela = (dst, i, todo, pv, mz = 1) => { // dibuja una franja del domo
    const h = N / TI; gl.bindFramebuffer(gl.FRAMEBUFFER, fD[dst].f); gl.viewport(0, 0, N, N);
    if (!todo) { gl.enable(gl.SCISSOR_TEST); gl.scissor(0, Math.floor(i * h), N, Math.ceil(h)); }
    pantalla(p.nub, { ...atm(), ...nub(), uLuz: E.luz, uF: (n + (todo ? i * 7 : 0)) % 64, uPasos: cal.nubesPasos, tPrev: D[pv ?? a], uMz: mz }); gl.disable(gl.SCISSOR_TEST);
  };
  const entorno = () => { pantalla(p.env, { ...E.uniformes(), uSuelo: [.16, .15, .13] }, f.env); mips(t.env); pantalla(p.sh, { tE: t.env }, f.sh); };
  /** Llamar cada cuadro: actualiza LUTs, una franja de nubes y el entorno. */
  E.cuadro = (o) => { // {sol,luna,luz,noche,VPi,alt,dt,cam,rapido}
    Object.assign(E, { sol: o.sol, luna: o.luna, luz: o.luz, noche: o.noche }); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); n++;
    if (mieA !== E.mie) { pantalla(p.tr, { uMie: E.mie }, f.tr); pantalla(p.ms, atm(), f.ms); mieA = E.mie; }
    pantalla(p.sv, { ...atm(), uSol: o.sol }, f.sv); pantalla(p.ap, { ...atm(), uSol: o.sol, uVPi: o.VPi, uAlt: o.alt / 1000, uGr: suave(.8, .97, E.cob) }, f.ap);
    off = [off[0] + E.viento[0] * o.dt, off[1] + E.viento[1] * o.dt];
    if (primera || o.rapido || arr) { // domo completo, una pasada por cuadro para no congelar la imagen
      if (o.rapido || primera) { arr = 0; arrN = cal.nubesIni || 6; TI = cal.nubesTeselas; } tesela(a, arr, true, b, 1 / (arr + 1)); [a, b] = [b, a]; arr = arr + 1 < arrN ? arr + 1 : 0; mezcla = 1; fase = 0; primera = false; if (arr > 1) return; pantalla(p.som, { ...atm(), ...nub(), uLuz: o.luz, uC: [o.cam[0] / 1000, o.cam[2] / 1000] }, f.som); E.somC = [o.cam[0], o.cam[2]]; entorno(); return; }
    tesela(c, fase, false, b, .22); fase++; mezcla = Math.min(1, fase / TI);
    if (fase >= TI) { fase = 0; TI = cal.nubesTeselas; [a, b, c] = [b, c, a]; mezcla = 0; pantalla(p.som, { ...atm(), ...nub(), uLuz: o.luz, uC: [o.cam[0] / 1000, o.cam[2] / 1000] }, f.som); E.somC = [o.cam[0], o.cam[2]]; }
    if (fase % 8 === 4) entorno();
  };
  return E;
}
export const diaDelAno = d => Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5);
export const nochePara = (ys) => lim((.02 - ys) / .14);
