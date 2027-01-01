# Estilos, letreros, arboles, postes con cable, semaforos, paradas y rutas de camion
from base import *; import pickle,time,collections,re,heapq,unicodedata; from shapely.strtree import STRtree; from scipy import ndimage
T0=time.time(); log=lambda *a:print(*a,round(time.time()-T0,1),'s',flush=True)
ED,BR=pickle.load(open('lotes.pkl','rb')); K=pickle.load(open('caras.pkl','rb')); D=pickle.load(open('calles.pkl','rb')); E=D['E']; rg=np.random.default_rng(3)
b,BG=capa('building',['class','names','subtype']); bcl=[c or '' for c in b['class'].to_pylist()]; bnm=[(n or {}).get('primary') or '' for n in b['names'].to_pylist()]
ED=[e for e in ED if not e[1].is_empty and len(e[1].exterior.coords)>3]; PG_=np.array([e[1] for e in ED],object); C=shapely.centroid(PG_); cx=shapely.get_x(C);cy=shapely.get_y(C); AR=shapely.area(PG_)
# --- calle del frente principal
mid=[];own=[];pos=[];lar=[]
for i,e in enumerate(ED):
    q=np.array(e[1].exterior.coords); m=(q[1:]+q[:-1])/2; L=np.hypot(*(q[1:]-q[:-1]).T)
    for j,f in enumerate(e[5]):
        if f==1: mid.append(m[j]);own.append(i);pos.append(j);lar.append(L[j])
mid=np.array(mid);own=np.array(own);pos=np.array(pos);lar=np.array(lar)
V=[i for i,e in enumerate(E) if e['c']<=7 and not e['tu'] and max(e['oa'],e['ob'])<1]; tv=STRtree(np.array([E[i]['g'] for i in V],object)); cV=np.array([E[i]['c'] for i in V])
qi,vi=tv.query_nearest(shapely.points(mid),max_distance=40,all_matches=False); cf=np.full(len(mid),9); cf[qi]=cV[vi]
cls=np.full(len(ED),9); np.minimum.at(cls,own,cf); nfr=np.bincount(own,minlength=len(ED)); log('frentes',len(mid))
# --- letreros
p,PP=capa('places',['names','confidence','basic_category']); cat=p['basic_category'].to_pylist(); conf=np.array(p['confidence'].to_pylist(),float); nom=[(n or {}).get('primary') or '' for n in p['names'].to_pylist()]
CAT={1:'restaurant casual_eatery fast_food_restaurant food_truck_stand food_service food_and_drink food_and_beverage_store coffee_shop cafe',2:'personal_or_beauty_service personal_care_and_beauty_store wellness_service',3:'fashion_and_apparel_store sporting_goods_store flowers_and_gifts_store toys_and_games_store second_hand_store department_store specialty_store',4:'automotive_service vehicle_parts_store auto_dealer vehicle_dealer vehicle_service',5:'dental_clinic health_care diagnostics_imaging_or_lab_service hospital vision_or_eye_care_clinic outpatient_care_facility medical_service physical_medicine_and_rehabilitation specialized_health_care pediatric_clinic complementary_and_alternative_medicine',6:'pharmacy_and_drug_store',7:'bank_or_credit_union financial_service',8:'convenience_store discount_store warehouse_club_store',9:'place_of_learning specialty_school preschool education elementary_school college_university high_school middle_school educational_service',10:'bar dance_club lounge alcoholic_beverage_venue brewery music_venue',11:'hotel lodging',12:'gas_station',13:'electronics_store technical_service telecommunications_service office_supply_store printing_service books_music_and_video_store musical_instrument_and_pro_audio_store',14:'hardware_home_and_garden_store building_or_construction_service home_service laundry_service animal_or_pet_service animal_and_pet_store arts_crafts_and_hobby_store shipping_or_delivery_service',15:'government_office library museum cultural_center movie_theater gym fitness_studio sport_or_fitness_facility shopping travel_service real_estate_service courthouse art_gallery'}
CC={w:k for k,v in CAT.items() for w in v.split()}; PER=re.compile(r'(?i)(\b(dr|dra|lic|ing|arq|psic|psic[oó]log[oa]|mtr[oa]|c\.?p|l\.?n|abogad[oa]|notari[oa]|nutri[oó]log[oa]|tanat|terapeut)\b\.?|@|http|facebook|www\.)'); GEN=re.compile(r'(?i)(cl[ií]nica|dental|consultorio|centro|laboratorio|hospital|farmacia|[oó]ptica|escuela|colegio|instituto|taller|refacc|despacho)')
def lim(s):
    s=unicodedata.normalize('NFC',s); s=re.split(r'\s[-–|/(,]\s?|\s\(|, ',s)[0]; s=''.join(c for c in s if c.isprintable() and ord(c)<0x250 or c in '’“”').strip(' .-_,'); return s if 2<len(s)<=30 else ''
TAB=np.zeros(len(ED),int); ex=STRtree(shapely.linestrings(np.stack([mid-.01,mid+.01],1))); o=np.argsort(-conf); cand=collections.defaultdict(list); vistos={}
ok=[i for i in o if conf[i]>.38 and cat[i] in CC and not(PER.search(nom[i]) and not GEN.search(nom[i])) and lim(nom[i])]
SEG=[]; 
for k in range(len(mid)):
    q=np.array(ED[own[k]][1].exterior.coords); SEG.append((q[pos[k]],q[pos[k]+1]))
segs=shapely.linestrings(np.array(SEG)); ts=STRtree(segs); a,s_=ts.query_nearest(PP[ok],max_distance=30,all_matches=False); LET=collections.defaultdict(list); usado=collections.defaultdict(list); ns=0
for k,f in zip(a,s_):
    i=ok[k]; n=lim(nom[i]); w=own[f]; L=lar[f]
    if L<3 or len(usado[f])>=max(1,int(L/4.2)) or any(u[1]==n for u in usado[f]): continue
    t=float(shapely.line_locate_point(segs[f],PP[i],normalized=True)); g=3.8/max(L,3.8); t=min(max(t,g/2),1-g/2)
    if any(abs(u[0]-t)<g for u in usado[f]):
        lib=[x for x in np.arange(g/2,1-g/2+.001,g) if all(abs(u[0]-x)>=g*.98 for u in usado[f])]
        if not lib: continue
        t=min(lib,key=lambda x:abs(x-t))
    usado[f].append((t,n)); LET[int(w)].append((int(pos[f]),t,n,CC[cat[i]])); ns+=1
log('letreros',ns,'edificios con letrero',len(LET))
# --- estilos
def dentro(x0,y0,x1,y1,am=0): return np.where((cx>x0)&(cx<x1)&(cy>y0)&(cy<y1)&(AR>am))[0]
lu,LG=capa('landuse',['names','class']); ln=[(n or {}).get('primary') or '' for n in lu['names'].to_pylist()]
_v=np.sort(K['veg'][[i for i,t in enumerate(K['T']) if str(t)=='urbano']]); V7,V5=_v[int(len(_v)*.74)],_v[int(len(_v)*.5)]; print('veg',V5,V7); sty=np.zeros(len(ED),int); pis=np.zeros(len(ED),int); nomb={}; Tc=[str(t) for t in K['T']]; dc=np.hypot(cx+20,cy+100); dm=np.hypot(cx-5400,cy+4560); gas=PP[[i for i,c in enumerate(cat) if c=='gas_station']]; tg=STRtree(gas); r=rg.random((len(ED),3))
for i,e in enumerate(ED):
    f,_,s,n,h,fl,k,v0=e; t=Tc[f]; a=AR[i]; c=cls[i]; u=r[i]; letr=i in LET; kl=bcl[k] if k>=0 else ''
    if k>=0 and bnm[k] and a>250: nomb[i]=bnm[k][:34]
    if s is None:
        if k>=0 and kl in('roof','carport','canopy'): s=14 if len(tg.query(C[i].buffer(45))) else 13
        elif kl in('church','chapel','cathedral','religious','temple'): s=10
        elif k>=0 and a>500 or t not in('urbano','rural','baldio'):
            s=7 if t=='industria' else 8 if t=='escuela' and a>60 else 11 if t=='hospital' and a>150 else 12 if (t in('comercial','estac') and a>1400) else 5 if h>15.5 and a>250 else (12 if c<=3 and a>2200 else 7 if a>1500 else 4 if h>7 else 2) if a>500 else (0 if a<400 else 2)
        elif dc[i]<800 and K['pres'][f]>.45: s=3 if u[0]<.42 and h<8.5 else 4 if h>6.6 else 2 if u[0]<.75 else 3
        elif dm[i]<520: s=3 if u[0]<.5 else 1 if letr or u[1]<.3 else 0
        elif h>16: s=5 if c<=3 or u[0]<.4 else 6
        elif c<=3: s=1 if u[0]<.48 else 2 if u[0]<.8 or letr else 0
        elif letr: s=1 if u[0]<.75 else 2
        elif K['veg'][f]>V7 or (K['veg'][f]>V5 and v0>0): s=9 if u[0]<.8 else 0
        else: s=1 if u[0]<(.3 if nfr[i]>1 else .07) else 0
    sty[i]=s; fh=3.9 if s in(4,5,11) else 4.2 if s==3 else 3.0; pis[i]=n if n else max(1,int(round((h+.7)/fh)))
    if s in(0,1,9): pis[i]=min(pis[i],4)
def pon(x,y,rad,s,hh=None,todos=False,am=150):
    q=np.where((np.hypot(cx-x,cy-y)<rad)&(AR>am))[0]
    if len(q)==0: print('!! falta',s,x,y); return
    for j in (q if todos else [q[np.argmax(AR[q])]]): sty[j]=s; 
    if hh: 
        for j in (q if todos else [q[np.argmax(AR[q])]]): ED[j]=ED[j][:4]+(hh,)+ED[j][5:]
for x,y,rad,s,hh in [(-49,-119,15,20,17),(33,-189,15,21,10),(327,109,20,22,11),(-41,101,25,23,12),(81,-4,20,24,12),(-129,100,30,4,12),(-120,-15,30,25,12),(55,192,20,27,11),(-252,-54,20,28,13),(-1039,-608,40,29,19),(335,-755,25,30,11),(97,-81,20,32,11),(3615,-313,40,16,13),(3809,-3729,40,16,16),(1398,-1636,40,34,8),(1484,-1552,40,34,8),(2902,-550,60,38,40),(2528,-653,90,16,11),(341,-594,60,16,10),(473,303,70,33,9),(5417,-4696,20,36,9)]: pon(x,y,rad,s,hh)
pon(32,-132,12,31,11,am=40)
j=dentro(3700,-4060,4200,-3700,15000); sty[j]=16; print('galmet',[(round(cx[q]),round(cy[q]),round(AR[q])) for q in j])
for q in j: ED[q]=ED[q][:4]+(16.,)+ED[q][5:]
j=dentro(5225,-2892,5505,-2680,500); sty[j]=17
for q in j: ED[q]=ED[q][:4]+(9.5+3.5*(AR[q]>4000),)+ED[q][5:]
print('town',len(j))
for n,q in (('Escuela Preparatoria No. 2',180),('Escuela Preparatoria No. 1',181),('Escuela Preparatoria No. 3',183),('Escuela Preparatoria No. 4',184),('Escuela Preparatoria No. 5',185)):
    g=shapely.union_all([LG[i] for i in range(len(ln)) if ln[i].startswith(n)]).buffer(4); j=np.where(shapely.contains(g,C)&(AR>110))[0]; sty[j]=18; print(n,len(j),g.centroid.x.__round__(),g.centroid.y.__round__())
cu=shapely.union_all([LG[i] for i,c in enumerate(lu['class'].to_pylist()) if c in('university','college') and LG[i].distance(shapely.Point(-2300,-1000))<420]); j=np.where(shapely.contains(cu.buffer(5),C)&(AR>200)&(sty<12))[0]; sty[j]=19; log('CU',len(j)); print('estilos',sorted(collections.Counter(sty.tolist()).items()))
# --- arboles: maximos locales de la altura de copas
z=np.load('raw/copas.npz'); c=z['c']; res=float(z['res']); R_=6378137.
mx=ndimage.maximum_filter(c,size=5); ii,jj=np.where((c==mx)&(c>=3)); lab=np.unique(np.stack([ii//4,jj//4],1),axis=0,return_index=True)[1]; ii,jj=ii[lab],jj[lab]
lon=np.degrees((float(z['left'])+(jj+.5)*res)/R_); lat=np.degrees(2*np.arctan(np.exp((float(z['top'])-(ii+.5)*res)/R_))-np.pi/2); tx=(lon-LON0)*KX;ty=(lat-LAT0)*KY; th=c[ii,jj].astype(float); m=(tx>X0)&(tx<X1)&(ty>Y0)&(ty<Y1); tx,ty,th=tx[m],ty[m],th[m]; log('copas',len(tx))
tx+=rg.uniform(-.5,.5,len(tx)); ty+=rg.uniform(-.5,.5,len(tx)); pt=shapely.points(tx,ty); tb=STRtree(PG_); mal=np.zeros(len(tx),bool); q,_=tb.query(pt,predicate='dwithin',distance=.9); mal[q]=1
VB=[shapely.buffer(E[i]['g'],E[i]['hw']+.7,quad_segs=3) for i in V if E[i]['c']<=6]; tvb=STRtree(VB); q,_=tvb.query(pt,predicate='within'); mal[q]=1; tx,ty,th=tx[~mal],ty[~mal],th[~mal]; log('arboles',len(tx))
q=rg.random(len(tx)); tt=np.where(th>13,np.where(q<.55,0,1),np.where(th>6.5,np.where(q<.42,2,np.where(q<.68,3,np.where(q<.86,1,0))),np.where(q<.5,2,np.where(q<.72,4,np.where(q<.9,3,5))))) # 0 eucalipto 1 pino 2 fresno/trueno 3 cedro 4 cipres 5 palma
AB=np.column_stack([tx,ty,th,tt])
# --- semaforos: agrupar cruces y fases
i_,IG=capa('infra',['class','names']); ic=i_['class'].to_pylist(); sem=np.array([[g.x,g.y] for g,k in zip(IG,ic) if k=='traffic_signals' and g.geom_type=='Point']); par=[[g.x,g.y] for g,k in zip(IG,ic) if k=='bus_stop' and g.geom_type=='Point']
ady=collections.defaultdict(list)
for i,e in enumerate(E):
    if e['c']<=6: ady[e['a']].append((i,0)); ady[e['b']].append((i,1))
NO=[k for k in ady if len(ady[k])>=3]; NP=np.array([D['pos'][k] for k in NO]); from scipy.spatial import cKDTree; tn=cKDTree(NP); gru=list(range(len(sem))); ts=cKDTree(sem)
def raiz(i):
    while gru[i]!=i: gru[i]=gru[gru[i]]; i=gru[i]
    return i
for a_,b_ in ts.query_pairs(42): gru[raiz(a_)]=raiz(b_)
cru=collections.defaultdict(list); [cru[raiz(i)].append(i) for i in range(len(sem))]; SIG={}; cruces=[]
for g in cru.values():
    nod=set(); [nod.update(tn.query_ball_point(sem[i],24)) for i in g]
    if not nod: continue
    cid=len(cruces); cen=NP[list(nod)].mean(0); cruces.append(cen); ap=[]
    for n in nod:
        for i,fin in ady[NO[n]]:
            e=E[i]; 
            if e['c']>4 or (e['ow'] and fin==0) or e['g'].length<14: continue
            otro=e['a'] if fin else e['b']
            if any(NO[m]==otro for m in nod) : continue
            q=np.array(e['g'].coords)[:,:2]; q=q if fin else q[::-1]; d_=q[-1]-q[max(0,len(q)-2)]; d_/=np.hypot(*d_)+1e-9; ap.append((i,fin,np.arctan2(d_[1],d_[0]),e['c']))
    if not ap: continue
    ref=min(ap,key=lambda a:a[3])[2]
    for i,fin,an,_ in ap: SIG[(i,fin)]=(cid,0 if abs(np.sin(an-ref))<.707 else 1)
log('cruces con semaforo',len(cruces),'accesos',len(SIG))
# --- postes de concreto con cables y luminarias
PO=[];CB=[];ext={}
for i in V:
    e=E[i]; L=e['g'].length
    if e['c'] not in(2,3,4,5) or L<16: continue
    av=e['c']<=2; sp=34. if av else 36.; n=max(1,int(round((L-6)/sp))); ds=np.linspace(5.5,L-5.5,n+1) if L>24 else np.array([L/2]); off=e['hw']+.45; lado=1 if (e['n'] or i)%2 else -1; ult=None
    for d_ in ds:
        p0=e['g'].interpolate(d_);p1=e['g'].interpolate(min(d_+.6,L));p2=e['g'].interpolate(max(d_-.6,0)); t=np.array([p1.x-p2.x,p1.y-p2.y]); t/=np.hypot(*t)+1e-9; nn=np.array([t[1],-t[0]])*lado; q=np.array([p0.x,p0.y])+nn*off; PO.append((q[0],q[1],1 if av else 0,np.arctan2(-nn[1],-nn[0]),e['c'])); j=len(PO)-1
        if ult is not None and not av: CB.append((ult,j))
        if ult is None: ini=j
        ult=j
    if not av:
        for nodo,j in((e['a'],ini),(e['b'],ult)):
            k=(nodo,e['n'] or -1,lado)
            if k in ext and np.hypot(PO[ext[k]][0]-PO[j][0],PO[ext[k]][1]-PO[j][1])<48: CB.append((ext[k],j))
            ext[k]=j
PXY=np.array([q[:2] for q in PO]); mal=np.zeros(len(PO),bool); q,_=tb.query(shapely.points(PXY),predicate='within'); mal[q]=1; VI=STRtree([shapely.buffer(E[i]['g'],E[i]['hw']-.1,quad_segs=3) for i in V if E[i]['c']<=6]); q,_=VI.query(shapely.points(PXY),predicate='within'); mal[q]=1
CB=[(a_,b_) for a_,b_ in CB if not mal[a_] and not mal[b_]]; log('postes',(~mal).sum(),'cables',len(CB))
pickle.dump(dict(ED=ED,sty=sty,pis=pis,LET=dict(LET),nomb=nomb,AB=AB,PO=PO,mal=mal,CB=CB,SIG=SIG,cruces=cruces,par=par,cls=cls,BR=BR),open('objetos.pkl','wb')); log('ok')
