# base.bin: relieve, red vial con alturas y semaforos, tren, rutas de camion, paradas
from base import *; import pickle,zlib,json,struct,heapq,collections,time; from empaca import W; from PIL import Image
T0=time.time(); D=pickle.load(open('calles.pkl','rb')); O=pickle.load(open('objetos.pkl','rb')); E=D['E']; S={}
# nodos y aristas
idn={}; nod=[]
def nid(k):
    if k not in idn: idn[k]=len(nod); nod.append(D['pos'][k])
    return idn[k]
keep=[i for i,e in enumerate(E) if not e['tu'] or e['c']<=6 and e['g'].length>1]; nuevo={i:j for j,i in enumerate(keep)}; w=W(); w.u(len(keep)); a=b=0
for i in keep:
    e=E[i]; na,nb=nid(e['a']),nid(e['b'])
    w.z(na-a); w.z(nb-na); a=na; w.u(e['c']); w.u(e['ow']|e['br']<<1|e['link']<<2|e['tu']<<3|e['sup']<<4|((i,0) in O['SIG'])<<6|((i,1) in O['SIG'])<<7); w.u(round(e['hw']*16)); w.u(round(e['sw']*16)); w.u(e['n']); w.u(round(e['oa']*16)); w.u(round(e['ob']*16))
    for f in(0,1):
        if (i,f) in O['SIG']: w.u(O['SIG'][(i,f)][0]*2+O['SIG'][(i,f)][1])
    c=np.round(np.array(shapely.simplify(e['g'],.08).coords)[:,:2]*[16,-16]).astype(int); w.u(len(c)); x=y=0
    for X,Z in c.tolist(): w.z(X-x); w.z(Z-y); x,y=X,Z
S['cal']=bytes(w.b); w=W(); w.u(len(nod)); x=y=0
for p in nod: X,Z=round(p[0]*16),round(-p[1]*16); w.z(X-x); w.z(Z-y); x,y=X,Z
S['nod']=bytes(w.b); nombres=['']+[k for k,v in sorted(D['nom'].items(),key=lambda t:t[1])]
# relieve: filas de norte a sur
r=np.load('raw/relieve.npz'); from scipy.ndimage import gaussian_filter
c=gaussian_filter(r['ciudad'],.8)[::-1]; h=np.round((c-2500)*64).astype(np.int32); print('relieve',h.min(),h.max(),c.shape)
dl=lambda h:np.diff(np.concatenate([np.zeros((h.shape[0],1),int),h],1),axis=1).astype(np.int16)
def part(h): v=dl(h).view(np.uint8).reshape(h.shape[0],-1,2); return v[:,:,0].tobytes()+v[:,:,1].tobytes()
S['alt']=part(h); L=r['lejos'][::-1]; h=np.round(L/2).astype(np.int32); S['lej']=part(h)
# tren
s,G=capa('segment',['subtype','names']); via=[]; Z=shapely.box(X0-1500,Y0,X1+2400,Y1+700)
for i,t in enumerate(s['subtype'].to_pylist()):
    if t!='rail': continue
    n=(s['names'][i].as_py() or {}).get('primary') or ''; g=shapely.intersection(G[i],Z)
    for p in shapely.get_parts(g):
        if p.geom_type!='LineString' or p.length<60: continue
        L=p.length; ti=2 if n=='El Insurgente' and L>9000 else 1 if n=='El Insurgente' else 0; via.append((ti,np.array(shapely.simplify(p,.1).coords)[:,:2]))
w=W(); w.u(len(via))
for ti,c in via:
    c=np.round(c*[16,-16]).astype(int); w.u(ti); w.u(len(c)); x=y=0
    for X,Z_ in c.tolist(): w.z(X-x); w.z(Z_-y); x,y=X,Z_
S['rie']=bytes(w.b); print('vias',len(via))
# rutas de camion por calles reales
ady=collections.defaultdict(list); f={0:.75,1:.72,2:.8,3:.95,4:1.7,5:4,6:6}
for i in keep:
    e=E[i]
    if e['c']>6 : continue
    l=e['g'].length*f[e['c']]+4; ady[e['a']].append((e['b'],l,i,0))
    if not e['ow']: ady[e['b']].append((e['a'],l*1.02,i,1))
from scipy.spatial import cKDTree
nn=[k for k in ady if any(E[i]['c']<=3 for _,_,i,_ in ady[k])]; kd=cKDTree([D['pos'][k] for k in nn])
def camino(a,b):
    d={a:0}; pr={}; q=[(0,0,a)]; n=0
    while q:
        x,_,u=heapq.heappop(q)
        if u==b: break
        if x>d[u]: continue
        for v,l,i,s in ady[u]:
            if u in pr and pr[u][1]==i: l+=400
            y=x+l
            if y<d.get(v,1e18): d[v]=y; pr[v]=(u,i,s); n+=1; heapq.heappush(q,(y,n,v))
    if b not in pr: return None
    r=[]
    while b!=a: u,i,s=pr[b]; r.append((i,s)); b=u
    return r[::-1]
LUG=dict(centro=(150,-265),merced=(-115,-265),alameda=(-560,-290),terminal=(1330,-1640),cu=(-2050,-1130),capul=(80,-4980),sbuena=(-3100,-3150),otzac=(5900,3850),zina=(-5950,-900),atenco=(9050,-1900),metepec=(5400,-4470),pila=(1500,-2700),pilares=(3900,-3100),galmet=(3900,-4100),town=(5350,-2900),morelos=(-2700,1350),coporo=(-1180,1250),teresona=(-440,1040),zind=(7900,900),export=(8800,2900),huichi=(600,3580),tepalt=(3130,2370),tlapal=(3450,-700),seminario=(-960,-2280),toto=(7750,930),galtol=(3600,-450),prepa2=(2600,-1260),prepa1=(-60,-1560),prepa3=(1150,1300),prepa5=(1250,-3450),rect=(330,-850),torres=(-800,-3600),estadio=(-1000,-760),lerma=(9100,-700),mercado=(480,360),juarez=(1100,-1300),hipico=(4500,-5200))
RUT=[('xinan','Capultitlán - Centro - C.U.','capul prepa5 terminal centro alameda cu'),('xinan','San Buenaventura - Centro - Terminal','sbuena seminario estadio centro terminal'),('xinan','Zinacantepec - Centro - Terminal','zina cu alameda centro terminal'),('xinan','Puente Pilares - Centro - Seminario','pilares prepa2 centro seminario'),('colon','San Mateo Otzacatipan - Zona Industrial - Centro','otzac tepalt tlapal galtol centro'),('colon','Exportec - Zona Industrial - Terminal','export toto zind galtol terminal'),('teo','San Mateo Atenco - Tollocan - Centro','atenco tlapal galtol prepa2 centro'),('teo','Metepec - Las Torres - Centro','metepec galmet pilares terminal centro'),('stut','La Pila - Toluca Centro','pila terminal centro mercado'),('stut','Huichochitlán - Mercado - Centro','huichi prepa3 mercado centro'),('flecha','Las Torres - Centro - C.U.','torres prepa1 rect centro cu'),('inter','Zinacantepec - Tollocan - Lerma','zina cu prepa1 terminal galtol lerma'),('aut','C.U. - Centro - Zona Industrial','cu alameda centro tlapal toto zind'),('atr','Toluca - Metepec','centro terminal prepa2 galmet town metepec'),('tollocan','Tollocan - Hípico - Metepec','cu prepa1 terminal prepa2 town hipico metepec'),('estrella','Tepaltitlán - Centro - Terminal','tepalt mercado centro terminal'),('movimex','Circuito Tollocan Norte','cu morelos coporo teresona prepa3 tepalt toto galtol prepa2 terminal prepa1'),('potro','Potrobús Ruta Oro','cu estadio rect prepa1 seminario prepa2')]
rut=[]
for li,no,ws in RUT:
    k=[nn[kd.query(LUG[x])[1]] for x in ws.split()]; k=k+k[-2::-1] if li!='movimex' else k+[k[0]]; r=[]
    for a_,b_ in zip(k[:-1],k[1:]):
        if a_==b_: continue
        c=camino(a_,b_)
        if c is None: print('sin camino',no); continue
        r+=c
    rut.append((li,no,r)); print(f'{no}: {sum(E[i]["g"].length for i,_ in r)/1000:.1f} km',end=' | ')
w=W(); w.u(len(rut))
for li,no,r in rut:
    w.t(li); w.t(no); w.u(len(r)); a=0
    for i,s in r: j=nuevo[i]; w.z(j-a); w.u(s); a=j
S['rut']=bytes(w.b); w=W(); w.u(len(O['par']))
for x,y in O['par']: w.z(round(x*4)); w.z(round(-y*4))
S['par']=bytes(w.b); w=W(); w.u(len(O['cruces'])); [(w.z(round(p[0]*4)),w.z(round(-p[1]*4))) for p in O['cruces']]; S['cru']=bytes(w.b)
S['nom']=json.dumps(nombres,ensure_ascii=False).encode()
H=dict(alt=[485,309,-6208,-4160,32,2500,64],lej=[1025,1025,-49152,-49152,96,0,.5],s={}) ; H['alt'][0]=485; d=b''
for k,v in S.items(): z=zlib.compress(v,9); H['s'][k]=[len(d),len(z)]; d+=z; print(k,len(z)//1024,'KB',end='; ')
h=json.dumps(H).encode(); open('datos/base.bin','wb').write(b'TOL1'+struct.pack('<I',len(h))+h+d)
im=Image.open('raw/sat_ciudad.png'); im.save('datos/ciudad.jpg',quality=88); im=Image.open('raw/sat_lejos.png'); im.save('datos/lejos.jpg',quality=86)
import os; print(); print({f:os.path.getsize('datos/'+f)//1024 for f in('base.bin','ciudad.jpg','lejos.jpg')},len(keep),'aristas',len(nod),'nodos',round(time.time()-T0,1),'s')
