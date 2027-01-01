# Junta todo en datos/c_X_Z.bin (8x8 bloques de 256 m) con enteros varint + deflate
import sys; from suelo import *; import zlib,struct,json,os,math
Q=32; Z0=-Y1; OUT=sys.argv[1] if len(sys.argv)>1 else 'datos'
class W:
    def __init__(s): s.b=bytearray()
    def u(s,v):
        v=int(v); b=s.b
        while v>127: b.append(v&127|128); v>>=7
        b.append(v)
    def z(s,v): v=int(v); s.u(v*2 if v>=0 else -v*2-1)
    def t(s,x): x=x.encode(); s.u(len(x)); s.b+=x
K=pickle.load(open('caras.pkl','rb')); AS=pickle.load(open('asfalto.pkl','rb')); O=pickle.load(open('objetos.pkl','rb')); fs=np.array(K['fs'],object); tfc=STRtree(fs); veg=K['veg']; Tc=[str(t) for t in K['T']]
ED=O['ED']; BP=np.array([e[1] for e in ED],object); bc=shapely.centroid(BP); BX=shapely.get_x(bc);BY=shapely.get_y(bc); tbig=STRtree(BP[shapely.area(BP)>260]); big=BP[shapely.area(BP)>260]
def celda(x,y): return np.floor((np.asarray(x)-X0)/CH).astype(int)+NX*np.floor((-np.asarray(y)-Z0)/CH).astype(int)
def grupos(c): 
    o=np.argsort(c,kind='stable'); s=c[o]; u,i=np.unique(s,return_index=True); return {int(a):o[b:e] for a,b,e in zip(u,i,list(i[1:])+[len(o)])}
gB=grupos(celda(BX,BY)); BR=O['BR']; brm=np.array([(b[1]+b[2])/2 for b in BR]); gW=grupos(celda(brm[:,0],brm[:,1])); AB=O['AB']; gT=grupos(celda(AB[:,0],AB[:,1])); PO=O['PO']; POx=np.array([p[:2] for p in PO]); cp=celda(POx[:,0],POx[:,1]); gP=grupos(cp); CBc=np.array(O['CB']); gC=grupos(cp[CBc[:,0]])
i_,IG=capa('infra',['class']); IC={'bench':3,'bollard':4,'fountain':5,'waste_basket':6,'artwork':7,'bus_stop':8,'power_tower':9,'communication_tower':10,'water_tower':11,'street_lamp':12}
IN=[(IC[k],g.x,g.y) for k,g in zip(i_['class'].to_pylist(),shapely.centroid(IG)) if k in IC]; gI=grupos(celda([i[1] for i in IN],[i[2] for i in IN]))
def bloque(ci):
    cx,cz=ci%NX,ci//NX; x0=X0+cx*CH; z0=Z0+cz*CH; yb=-z0; bx=shapely.box(x0,yb-CH,x0+CH,yb); w=W(); px=lambda x:int(round((x-x0)*Q)); pz=lambda y:int(round((-y-z0)*Q))
    k=((x0-X0)//512)+30*((yb-CH-Y0)//512); A,C=AS.get(k,([None]*3,None)); cl=lambda g:None if g is None or g.is_empty else shapely.intersection(g,bx); A=[cl(a) for a in A]; C=cl(C); sale=[]
    AA=U([a for a in A if a is not None]); [sale.append((m,p)) for m,a in enumerate(A) if a is not None for p in polis(a)]
    q=tp.query(bx); PL=cl(dif(U(Bp[q].tolist()),AA)) if len(q) else None
    if PL is not None: sale+=[(6,p) for p in polis(PL)]
    cf=tfc.query(bx); cf=[f for f in cf if fs[f].intersects(bx)]; otros=U([fs[f] for f in cf if Tc[f]!='camellon'])
    R_=dif(C,AA) if C is not None else None
    if R_ is not None and PL is not None: R_=dif(R_,PL)
    for p in polis(R_,.15) if R_ is not None else []:
        sale.append((3 if p.distance(otros)<.08 else 4 if 2*p.area/p.length>1.9 else 5,p))
    qf=tf.query(bx); FP=U(Bf[qf].tolist()) if len(qf) else None; ql=[l for l in tl.query(bx) if Lg[l].intersects(bx)]
    for f in cf:
        g=cl(fs[f]); t=Tc[f]
        if g is None or g.is_empty: continue
        if AA is not None: g=dif(g,AA)
        if PL is not None: g=dif(g,PL)
        if FP is not None and t not in('estac',):
            h=shapely.intersection(g,FP); sale+=[(7,p) for p in polis(h,.5)]; g=dif(g,FP)
        for l in sorted(ql,key=lambda l:(ORD.index(Lt[l]),La[l])):
            if g.is_empty: break
            if not Lg[l].intersects(g): continue
            h=shapely.intersection(g,Lg[l]); m=MAT[Lt[l]]; tg=Ltags[l]
            if Lt[l]=='cancha':
                s=str(tg.get('sport','')); m=13 if any(x in s for x in('basket','tennis','volley','multi','skate','padel')) or La[l]<900 or Ls[l] in('concrete','asphalt','paved') else 12
            if m==10 and veg[f]>.3: m=8
            ps=polis(h,1.); 
            if ps: sale+=[(m,p) for p in ps]; g=dif(g,Lg[l])
        m={'camellon':4 if K['esp'][f]>1.3 else 5,'urbano':10 if veg[f]<.3 else 9 if veg[f]<.36 else 8,'pasto':8,'baldio':9,'rural':9 if veg[f]<.3 else 8}.get(t,MAT.get(t,10))
        if m==10 and veg[f]>.3 and t in('escuela','hospital','comercial','iglesia'): m=8
        sale+=[(m,p) for p in polis(g,.8)]
    bajo=U([p for m,p in sale if m in(0,1,2,11,15)]); w.u(len(sale)); nv=0
    for m,p in sale:
        p=shapely.simplify(p,.05); rs=[p.exterior]+list(p.interiors); w.u(m); w.u(len(rs)); alto=m not in(0,1,2,11,15)
        for r in rs:
            c=np.array(r.coords); iq=np.column_stack([np.round((c[:,0]-x0)*Q),np.round((-c[:,1]-z0)*Q)]).astype(int); u_=np.ones(len(iq),bool); u_[1:]=(iq[1:]!=iq[:-1]).any(1); c=c[u_]; iq=iq[u_]
            if len(iq)<4: w.u(0); continue
            w.u(len(iq)-1); a=b=0
            for X,Z in iq[:-1].tolist(): w.z(X-a); w.z(Z-b); a,b=X,Z
            if alto:
                md=(c[1:]+c[:-1])/2; d=shapely.distance(shapely.points(md),bajo) if not bajo.is_empty else np.full(len(md),9); bor=(abs(md[:,0]-x0)<.02)|(abs(md[:,0]-x0-CH)<.02)|(abs(md[:,1]-yb)<.02)|(abs(md[:,1]-yb+CH)<.02); w.b+=bytes(((d<.06)&~bor).astype(np.uint8).tolist())
            nv+=len(iq)
    bl=gB.get(ci,[]); w.u(len(bl))
    for i in bl:
        e=ED[i]; c=np.array(e[1].exterior.coords)[:-1]; fl=e[5]; s=int(O['sty'][i]); w.u(s); w.u(int(O['pis'][i])); w.u(min(int(round(e[4]*10)),900)); w.u(min(int(O['cls'][i]),9)); w.u(len(c)); a=b=0
        for x,y in c: X,Z=px(x),pz(y); w.z(X-a); w.z(Z-b); a,b=X,Z
        v=0; 
        for j in range(0,len(c),3): w.u(sum(fl[j+q]<<(2*q) for q in range(3) if j+q<len(c)))
        L=O['LET'].get(int(i),[]); w.u(len(L)*2+(int(i) in O['nomb']))
        for ed,t,n,cc in L: w.u(ed); w.u(int(t*63)); w.u(cc); w.t(n)
        if int(i) in O['nomb']: w.t(O['nomb'][int(i)])
    wl=gW.get(ci,[]); w.u(len(wl)); a=b=0
    for i in wl: _,p,q,t,h=BR[i]; X,Z=px(p[0]),pz(p[1]); w.z(X-a); w.z(Z-b); a,b=X,Z; X,Z=px(q[0]),pz(q[1]); w.z(X-a); w.z(Z-b); a,b=X,Z; w.u(t); w.u(h)
    tr=gT.get(ci,[]); w.u(len(tr)); a=b=0; tr=sorted(tr,key=lambda i:(int((AB[i,1]-yb)//16),AB[i,0]))
    for i in tr: X,Z=int((AB[i,0]-x0)*4),int((-AB[i,1]-z0)*4); w.z(X-a); w.z(Z-b); a,b=X,Z; w.u(int(AB[i,2]*2)); w.u(int(AB[i,3]))
    ps=[i for i in gP.get(ci,[]) if not O['mal'][i]]; ins=gI.get(ci,[]); w.u(len(ps)+len(ins)); a=b=0; idx={}
    for n,i in enumerate(ps): p=PO[i]; idx[i]=n; X,Z=px(p[0]),pz(p[1]); w.z(X-a); w.z(Z-b); a,b=X,Z; w.u(p[2]); w.u(int((-p[3]%(2*math.pi))/(2*math.pi)*64)%64)
    for i in ins: t,x,y=IN[i]; X,Z=px(x),pz(y); w.z(X-a); w.z(Z-b); a,b=X,Z; w.u(t); w.u(0)
    cs=gC.get(ci,[]); w.u(len(cs))
    for i in cs: p,q=CBc[i]; w.u(idx[p]); w.z(px(POx[q][0])-px(POx[p][0])); w.z(pz(POx[q][1])-pz(POx[p][1]))
    return ci,zlib.compress(bytes(w.b),9),len(w.b),nv
if __name__=='__main__':
    os.makedirs(OUT,exist_ok=True); sel=range(NX*NY) if len(sys.argv)<3 else [int(a) for a in sys.argv[2].split(',')]; log=lambda *a:print(*a,round(time.time()-T0,1),'s',flush=True); log('carga')
    with Pool(4) as po: R2={c:(z,n,nv) for c,z,n,nv in po.imap_unordered(bloque,sel,chunksize=8)}
    log('bloques',len(R2),'KB',sum(len(v[0]) for v in R2.values())//1024,'vertices suelo',sum(v[2] for v in R2.values()))
    for mz in range((NY+7)//8):
        for mx in range((NX+7)//8):
            l=[(i,mx*8+i%8+NX*(mz*8+i//8)) for i in range(64) if mx*8+i%8<NX and mz*8+i//8<NY]; h=bytearray(struct.pack('<64I',*[0]*64)); d=b''
            for i,c in l: 
                if c in R2: struct.pack_into('<I',h,i*4,len(R2[c][0])); d+=R2[c][0]
            open(f'{OUT}/c_{mx}_{mz}.bin','wb').write(bytes(h)+d)
    print('archivos',len(os.listdir(OUT)),'max KB',max(os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT))//1024)
