# Asfalto, banquetas, camellones, manzanas y tipo de suelo por bloque de 256 m
from base import *; import pickle,time,collections; from multiprocessing import Pool; from shapely.strtree import STRtree
T0=time.time(); ZONA=shapely.box(X0,Y0,X1,Y1); GR=1/64
def polis(g,amin=.3):
    if g is None or g.is_empty: return []
    return [p for p in shapely.get_parts(shapely.get_parts(g) if g.geom_type=='GeometryCollection' else g) if p.geom_type=='Polygon' and p.area>amin] if g.geom_type!='Polygon' else ([g] if g.area>amin else [])
def multi(l): return shapely.multipolygons(l) if len(l) else shapely.from_wkt('MULTIPOLYGON EMPTY')
def dif(a,b):
    try: return shapely.difference(a,b)
    except Exception: return shapely.difference(shapely.make_valid(a),shapely.make_valid(b).buffer(0))
def U(x): return shapely.union_all(x) if len(x) else shapely.from_wkt('POLYGON EMPTY')
d=pickle.load(open('calles.pkl','rb')); E=d['E']
piso=[e for e in E if not e['tu'] and max(e['oa'],e['ob'])<=.7 and not(e['c']<=6 and e['br'] and e['oa']>.1)]
V=[e for e in piso if e['c']<=6]; P=[e for e in piso if e['c']==7]; F=[e for e in piso if e['c']>=8]
def buf(l,k): return shapely.buffer(np.array([e['g'] for e in l],object),np.array([e['hw']+(e['sw'] if k else 0) for e in l]),quad_segs=4)
Bv=buf(V,0);Bc=buf(V,1);Bp=buf(P,0);Bf=buf(F,0); tv=STRtree(Bv);tp=STRtree(Bp);tf=STRtree(Bf);tc=STRtree(Bc); supV=np.array([e['sup'] for e in V]); cV=np.array([e['c'] for e in V])
R=Raster(); nd=np.load('raw/ndvi.npy')
def ndvi(x,y):
    i=np.clip(((Y1-y)/8).astype(int),0,nd.shape[0]-1); j=np.clip(((x-X0)/8).astype(int),0,nd.shape[1]-1); return (nd[i,j].astype(float)-50)/200
CL={'park':'parque','pitch':'cancha','garden':'jardin','school':'escuela','greenfield':'baldio','grass':'jardin','farmland':'cultivo','university':'escuela','works':'industria','playground':'parque','commercial':'comercial','industrial':'industria','pedestrian':'plaza','cemetery':'panteon','track':'pista','hospital':'hospital','college':'escuela','kindergarten':'escuela','meadow':'pasto','retail':'comercial','recreation_ground':'parque','allotments':'cultivo','plaza':'plaza','plant_nursery':'cultivo','religious':'iglesia','nature_reserve':'monte','stadium':'escuela','golf_course':'parque','brownfield':'baldio','quarry':'baldio','dog_park':'parque','clinic':'hospital','construction':'baldio','species_management_area':'monte','landfill':'baldio','orchard':'cultivo','grave_yard':'panteon','greenhouse_horticulture':'cultivo','military':'escuela','railway':'industria'}
lu,LG=capa('landuse'); inf,IG=capa('infra',['subtype','class']); wa,WG=capa('water')
ok=[i for i,c in enumerate(lu['class'].to_pylist()) if c in CL and LG[i].geom_type in('Polygon','MultiPolygon')]
Lt=np.array([CL[lu['class'][i].as_py()] for i in ok]); Ls=[(lu['surface'][i].as_py() or '') for i in ok]; Lg=shapely.make_valid(LG[ok]); Ltags=[dict(lu['source_tags'][i].as_py() or []) for i in ok]
Ig=[g for g,c in zip(IG,inf['class'].to_pylist()) if c=='parking' and g.geom_type in('Polygon','MultiPolygon')]; Wg=[g if g.geom_type in('Polygon','MultiPolygon') else g.buffer(1.6) for g in WG if g.geom_type not in('Point','MultiPoint')]
Lt=np.concatenate([Lt,['estac']*len(Ig),['agua']*len(Wg)]); Ls+=['']*(len(Ig)+len(Wg)); Ltags+=[{}]*(len(Ig)+len(Wg)); Lg=np.concatenate([Lg,shapely.make_valid(np.array(Ig+Wg,object))]); tl=STRtree(Lg); La=shapely.area(Lg)
ORD=['agua','cancha','pista','estac','plaza','jardin','parque','pasto','panteon','escuela','hospital','comercial','iglesia','industria','baldio','cultivo','monte']
MAT=dict(agua=15,cancha=12,pista=18,estac=11,plaza=6,jardin=8,parque=8,pasto=8,panteon=19,escuela=10,hospital=10,comercial=10,iglesia=10,industria=16,baldio=9,cultivo=14,monte=8)
def caras():
    cor=shapely.union_all(np.concatenate([Bc,Bp])); print('corredor',round(time.time()-T0,1),flush=True)
    fs=polis(dif(ZONA,cor),6.); fs=[shapely.Polygon(f.exterior,[h for h in f.interiors if shapely.Polygon(h).area>20]) for f in fs]; print(len(fs),'manzanas',round(time.time()-T0,1),flush=True)
    return fs
def tesela(k):
    # asfalto con esquinas redondeadas; devuelve piezas recortadas a la tesela de 512 m
    x,y=X0+(k%30)*512,Y0+(k//30)*512; b=shapely.box(x,y,x+512,y+512); bm=b.buffer(30,cap_style='square'); q=tv.query(bm)
    if len(q)==0: return k,[None]*3,None
    A=U(Bv[q].tolist()).buffer(3.,quad_segs=4).buffer(-3.,quad_segs=4); A=multi([shapely.Polygon(p.exterior,[h for h in p.interiors if shapely.Polygon(h).area>9]) for p in polis(A,2)])
    C=U([A]+Bc[q].tolist()); C=multi([shapely.Polygon(p.exterior,[h for h in p.interiors if shapely.Polygon(h).area>6]) for p in polis(C,2)])
    o=[]; resto=A
    for m in (2,1):
        qq=q[supV[q]==m]; 
        if len(qq): 
            otros=q[(supV[q]!=m)]; z=shapely.intersection(dif(U(Bv[qq].tolist()).buffer(.4),U(Bv[otros].tolist()).buffer(2.5)),A); z=multi(polis(z,4)); resto=dif(resto,z); o.append(z)
        else: o.append(None)
    f=lambda g:None if g is None or g.is_empty else shapely.intersection(shapely.simplify(g,.06),b)
    A2=[f(resto),f(o[1]),f(o[0])]; u=U([z for z in A2 if z is not None])
    return k,A2,f(C)
if __name__=='__main__':
    fs=caras(); a=np.array(fs,object); ar=shapely.area(a); pe=shapely.length(a)
    b,BG=capa('building',['sources']); ba=shapely.area(BG); bc=shapely.centroid(BG); tb=STRtree(a); qi,fi=tb.query(bc,predicate='within'); cob=np.bincount(fi,weights=ba[qi],minlength=len(a))/ar; nb=np.bincount(fi,minlength=len(a))
    # muestras dentro de cada manzana: presencia construida y vegetacion
    gx=np.arange(X0+4,X1,8.);gy=np.arange(Y0+4,Y1,8.); X,Y=np.meshgrid(gx,gy); pt=shapely.points(X.ravel(),Y.ravel()); pi,fi2=tb.query(pt,predicate='within'); h,p=R.at(X.ravel()[pi],Y.ravel()[pi]); n=np.maximum(np.bincount(fi2,minlength=len(a)),1); pres=np.bincount(fi2,weights=p>.5,minlength=len(a))/n; veg=np.bincount(fi2,weights=ndvi(X.ravel()[pi],Y.ravel()[pi]),minlength=len(a))/n
    fi3,li=tl.query(a,predicate='intersects'); it=shapely.area(shapely.intersection(a[fi3],Lg[li])); uso=collections.defaultdict(lambda:collections.defaultdict(float))
    for f,l,x in zip(fi3,li,it): uso[f][Lt[l]]+=x
    cB=np.full(len(a),9); fi4,vi=tc.query(a,predicate='dwithin',distance=.6) if False else STRtree(a).query(Bc,predicate='dwithin',distance=.3)[::-1]
    np.minimum.at(cB,fi4,cV[vi]); esp=2*ar/pe
    T=[]
    for i in range(len(a)):
        u=uso[i]; k=max(u,key=u.get) if u else None; fr=u[k]/ar[i] if u else 0
        if fr>.45: t=k
        elif esp[i]<14 and nb[i]==0 and cob[i]<.05 and ar[i]<60000: t='camellon' if cB[i]<=3 or ar[i]<1500 else 'baldio'
        elif cob[i]>.13 or pres[i]>.3: t='urbano'
        elif veg[i]>.42: t='pasto'
        else: t='rural' if nb[i] else 'baldio'
        T.append(t)
    print(collections.Counter(T),round(time.time()-T0,1),flush=True)
    with Pool(4) as po: R_=dict((k,(A,C)) for k,A,C in po.imap_unordered(tesela,range(30*19),chunksize=4))
    print('asfalto',round(time.time()-T0,1))
    pickle.dump(dict(fs=fs,T=T,cob=cob,pres=pres,veg=veg,cB=cB,esp=esp,nb=nb),open('caras.pkl','wb')); pickle.dump(R_,open('asfalto.pkl','wb'))
