# Manzanas -> lotes -> edificios con frente, pisos y estilo; bardas y zaguanes
from base import *; import pickle,time,collections,re; from multiprocessing import Pool; from shapely.strtree import STRtree; from shapely.geometry.polygon import orient
T0=time.time(); R=Raster(); K=pickle.load(open('caras.pkl','rb')); fs=K['fs'];T=[str(t) for t in K['T']]
b,BG=capa('building'); BA=shapely.area(BG); cols=b.column_names
src=np.array([(s or [{}])[0].get('dataset','') for s in b['sources'].to_pylist()]); OSM=src=='OpenStreetMap'
nm=[(n or {}).get('primary') or '' for n in b['names'].to_pylist()]; cl=[c or '' for c in b['class'].to_pylist()]; st=[c or '' for c in b['subtype'].to_pylist()]; nf=b['num_floors'].to_pylist(); hh=b['height'].to_pylist()
# ---- lugares emblematicos: punto -> estilo propio (se construyen a mano en el juego)
ESP=[(-49,-119,20),(32,-189,21),(326,109,22),(-41,101,23),(81,-4,24),(-124,-16,25),(0,30,26),(55,192,27),(-252,-53,28),(-1050,-588,29),(334,-755,30),(32,-132,31),(73,-80,32)]
tb=STRtree(BG); esp={}
for x,y,s in ESP:
    i=tb.query_nearest(shapely.Point(x,y),max_distance=25); 
    if len(i): i=i[np.argmax(BA[i])]; esp[int(i)]=s
if __name__=='__main__': print('especiales',{s:(round(BA[i]),nm[i],round(BG[i].centroid.x),round(BG[i].centroid.y)) for i,s in esp.items()})
ft=STRtree(np.array(fs,object)); _q,_f=ft.query(shapely.centroid(BG),predicate='within'); porcara=collections.defaultdict(list)
for q,f in zip(_q,_f):
    if BA[q]<=900: porcara[f].append(int(q))
_g=np.where(BA>900)[0]; _q,_f=ft.query(shapely.make_valid(BG[_g]),predicate='intersects'); _a=shapely.area(shapely.intersection(shapely.make_valid(BG[_g[_q]]),np.array(fs,object)[_f])); _o=np.argsort(_a); _m={int(_q[i]):int(_f[i]) for i in _o}
for q,f in _m.items(): porcara[f].append(int(_g[q]))
def pol(g):
    g=[p for p in shapely.get_parts(g) if p.geom_type=='Polygon'] if g.geom_type!='Polygon' else [g]
    return max(g,key=lambda p:p.area) if g else shapely.Polygon()
def limpia(p,t=.3):
    p=pol(shapely.simplify(p,t)); return orient(shapely.Polygon(p.exterior)) if not p.is_empty else p
def altura(p,q=82):
    x0,y0,x1,y1=p.bounds; s=max(1.5,min(4,((x1-x0)*(y1-y0))**.5/8)); X,Y=np.meshgrid(np.arange(x0+s/2,x1,s),np.arange(y0+s/2,y1,s)); m=shapely.contains_xy(p,X.ravel(),Y.ravel())
    if not m.any(): return 3.2,0.
    h,pr=R.at(X.ravel()[m],Y.ravel()[m]); k=pr>.4
    return (float(np.percentile(h[k],q)) if k.sum()>1 else 3.2),float(k.mean())
def marca(p,F,dtol=.9):
    # por lado: 1 frente a calle, 0 colindancia o patio
    c=np.array(p.exterior.coords); m=(c[1:]+c[:-1])/2; d=shapely.distance(shapely.points(m),F.boundary); L=np.hypot(*(c[1:]-c[:-1]).T); return [1 if a<dtol and l>1.2 else 0 for a,l in zip(d,L)]
def cara(i):
    F=orient(fs[i]); t=T[i]; rg=np.random.default_rng(i*7+5); B=porcara[i]; out=[];bar=[]; x0,y0,x1,y1=F.bounds; cx,cy=F.centroid.x,F.centroid.y; dc=np.hypot(cx+20,cy+100)
    if t in('camellon','agua','plaza') : B=[k for k in B if OSM[k]]
    lot=t=='urbano' and F.area<180000 and K['pres'][i]>.22; fij=[]
    for k in B:
        g=BG[k]
        if k in esp: fij.append(k); out.append((limpia(g,.1),esp[k],0,altura(g,95)[0],[1]*(len(limpia(g,.1).exterior.coords)-1),k,0.)); continue
        if (OSM[k] and BA[k]>35) or BA[k]>(520 if lot else 14):
            gs=[z for z in shapely.get_parts(shapely.make_valid(g)) if z.geom_type=='Polygon' and z.area>300] if BA[k]>900 else [shapely.intersection(shapely.make_valid(g),F)]
            for z in gs:
                q=limpia(z,.25)
                if q.is_empty or q.area<14: continue
                h,pr=altura(q); fij.append(k); h=hh[k] or h
                out.append((q,None,nf[k] or 0,h,marca(q,F,1.6),k,0.))
    if not lot:
        if t in('escuela','industria','hospital','panteon'):
            tipo={'escuela':2,'industria':3,'hospital':2,'panteon':3}[t]
            for r in [F.exterior]:
                c=np.array(shapely.simplify(r,.4).coords)
                for a,bb in zip(c[:-1],c[1:]):
                    L=np.hypot(*(bb-a))
                    if L>2: bar.append((a,bb,tipo,24 if tipo==3 else 22))
        return i,out,bar
    U=shapely.union_all([BG[k] for k in fij]).buffer(.35,join_style='mitre') if fij else None
    centro=dc<800; verde=K['veg'][i]; wd=10.5 if centro else 9. if verde>.27 else 7.9; dm=21 if centro else 18
    rings=[F.exterior]+list(F.interiors); ed=[]
    for r in rings:
        c=np.array(shapely.simplify(r,.4).coords)
        for a,bb in zip(c[:-1],c[1:]):
            L=np.hypot(*(bb-a)); 
            if L>=4.6: ed.append((L,a,(bb-a)/L))
    if not ed: return i,out,bar
    ed.sort(key=lambda e:-e[0]); bd=F.boundary; cand=[]
    for L,a,u in ed:
        n=np.array([-u[1],u[0]]); D=[]
        for f in(.25,.5,.75):
            p=a+u*L*f+n*.3; s=shapely.intersection(shapely.LineString([p,p+n*60]),bd); D.append(60. if s.is_empty else shapely.distance(shapely.Point(p),s))
        D=sorted(D)[1]; d=dm if D>2*dm else D/2 if D>11 else D
        if d<4: continue
        k=max(1,int(round(L/(wd*(1+.25*(rg.random()-.5)))))); w=rg.uniform(.78,1.22,k); w=np.concatenate([[0],np.cumsum(w)/w.sum()])*L
        for j in range(k): cand.append((a,u,n,w[j],w[j+1],d))
    if not cand: return i,out,bar
    # muestreo del terreno construido en cada lote
    A=np.array([c[0] for c in cand]);Uu=np.array([c[1] for c in cand]);N=np.array([c[2] for c in cand]); s0=np.array([c[3] for c in cand]);s1=np.array([c[4] for c in cand]);dd=np.array([c[5] for c in cand])
    nu,nv=3,10; fu=(np.arange(nu)+.5)/nu; fv=(np.arange(nv)+.5)/nv
    S=(s0[:,None]+(s1-s0)[:,None]*fu)[:,None,:]; Vv=(dd[:,None]*fv)[:,:,None]; PX=A[:,0,None,None]+Uu[:,0,None,None]*S+N[:,0,None,None]*Vv; PY=A[:,1,None,None]+Uu[:,1,None,None]*S+N[:,1,None,None]*Vv
    H,P=R.at(PX.ravel(),PY.ravel()); H=H.reshape(PX.shape);P=P.reshape(PX.shape); C=(P>.42).mean(2)
    puestos=[]; tr=[]
    for j,(a,u,n,q0,q1,d) in enumerate(cand):
        Q=shapely.Polygon([a+u*q0,a+u*q1,a+u*q1+n*d,a+u*q0+n*d]); ar=Q.area; Q=shapely.intersection(Q,F)
        near=[z for z in puestos if z[1]<Q.bounds[2] and z[3]>Q.bounds[0] and z[2]<Q.bounds[3] and z[4]>Q.bounds[1]] if not Q.is_empty else []
        for z in near: Q=shapely.difference(Q,z[0])
        if U is not None and not Q.is_empty:
            Q2=shapely.difference(Q,U)
            if Q2.area<Q.area*.5: continue
            Q=Q2
        if Q.is_empty: continue
        Q=pol(Q)
        if Q.area<max(16,ar*.3): continue
        fr=shapely.LineString([a+u*q0+n*.02,a+u*q1+n*.02]).intersection(Q.buffer(.05)).length
        if fr<2.6: continue
        bx=Q.bounds; puestos.append((Q.buffer(.004,join_style='mitre'),bx[0],bx[1],bx[2],bx[3])); c=C[j]; tot=c.mean(); on=c>.34; rr=rg.random()
        if tot<.13 or not on.any():
            if rr<.72: bar.append((a+u*q0,a+u*q1,0,20+int(rg.integers(0,8)))); 
            continue
        i0=int(np.argmax(on)); st0=d*i0/nv; i1=i0
        while i1<nv and(on[i1] or (i1+1<nv and on[i1+1])): i1+=1
        v0=0. if st0<(3.2 if not centro else 5) else min(st0,7.); v1=d*i1/nv
        if v1-v0<5: v1=min(d,v0+6.5)
        if d-v1<2.2: v1=d
        Z=Q if v0==0 and v1>=d else pol(shapely.intersection(Q,shapely.Polygon([a+u*(q0-9)+n*v0,a+u*(q1+9)+n*v0,a+u*(q1+9)+n*v1,a+u*(q0-9)+n*v1])))
        if Z.is_empty or Z.area<14: continue
        m=P[j][i0:i1]>.42; h=float(np.percentile(H[j][i0:i1][m],78)) if m.sum()>1 else 3.4; Z=limpia(Z,.06); z=np.array(Z.exterior.coords); mid=(z[1:]+z[:-1])/2; L=np.hypot(*(z[1:]-z[:-1]).T)
        fl=marca(Z,F,.5)
        if v0>0:
            dv=(mid-a)@n; dr=np.abs(((z[1:]-z[:-1])@u))/np.maximum(L,1e-6); fl=[1 if abs(x-v0)<.3 and y>.9 else f for x,y,f in zip(dv,dr,fl)]; bar.append((a+u*q0,a+u*q1,1,20+int(rg.integers(0,7))))
        dv=(mid-a)@n; dr=np.abs(((z[1:]-z[:-1])@u))/np.maximum(L,1e-6); fl=[2 if f==0 and x>v1-.3 and y>.9 and d-v1>1.5 else f for x,y,f in zip(dv,dr,fl)]
        out.append((Z,None,0,h,fl,-1,v0))
    # construcciones del corazon de manzana
    if puestos and F.area>2500:
        res=shapely.difference(F,shapely.union_all([p[0] for p in puestos]).buffer(.3))
        if res.area>60:
            res_=res; shapely.prepare(res_)
            for k in B:
                if k in fij: continue
                q=shapely.intersection(shapely.make_valid(BG[k]),res_)
                if q.area>20 and q.area>.4*BA[k]: q=limpia(q,.3); out.append((q,None,0,altura(q)[0],[2]*(len(q.exterior.coords)-1),k,0.))
    return i,out,bar
if __name__=='__main__':
    print('carga',round(time.time()-T0,1),flush=True); ord_=sorted(range(len(fs)),key=lambda i:-len(porcara[i])-fs[i].length/8)
    with Pool(4) as po: res=po.map(cara,ord_,chunksize=12)
    ED=[];BR=[]
    for i,o,ba in res: ED+=[(i,)+e for e in o]; BR+=[(i,)+e for e in ba]
    print(len(ED),'edificios',len(BR),'bardas',round(time.time()-T0,1),'s'); pickle.dump((ED,BR),open('lotes.pkl','wb'))
    h=np.array([e[4] for e in ED]); print('alturas',np.percentile(h,[5,25,50,75,95,99.9]).round(1)); print('lados',np.mean([len(e[5]) for e in ED]).round(2),'sin frente',np.mean([not any(f==1 for f in e[5]) for e in ED]).round(3))
