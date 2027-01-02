exec(open('satelite.py').read().split("t=time.time()")[0]); t=time.time()
S=requests.Session(); S.mount('https://',requests.adapters.HTTPAdapter(pool_maxsize=16,max_retries=3))
def ls(m): return re.findall(r'<Prefix>([^<]+)</Prefix>',S.get(B+f'?list-type=2&prefix=sentinel-s2-l2a-cogs/14/Q/LG/{m}/&delimiter=/').text)[1:]
def info(p):
    n=p.rstrip('/').split('/')[-1]; r=S.get(B+p+n+'.json')
    if not r.ok: return None
    d=r.json()['properties']; return d.get('s2:nodata_pixel_percentage',99)*.3+d.get('eo:cloud_cover',99),d.get('s2:nodata_pixel_percentage'),p
with cf.ThreadPoolExecutor(12) as ex:
    P=[p for l in ex.map(ls,['2024/11','2024/12','2025/10','2025/11','2025/12','2026/10','2026/11','2026/12']) for p in l]; R=sorted(r for r in ex.map(info,P) if r)
print(R[:3])
a=np.arange(-49152+24,49152,48.); X,Y=np.meshgrid(a,a[::-1])
L=np.full(X.shape+(3,),-1,np.float32)
def carga(p): 
    z,tz=lee(p,'TCI.tif',4,[1,2,3]); return local(z,tz,X,Y)
with cf.ThreadPoolExecutor(4) as ex: V=list(ex.map(carga,[A]+[r[2] for r in R[:3]]))
L=V[0]
for v in V[1:]:
    ov=(L.min(-1)>4)&(v.min(-1)>4); g=np.median(L[ov],0)/np.median(v[ov],0) if ov.sum()>500 else 1; m=(L.min(-1)<=2)&(v.min(-1)>2); L[m]=(v*g)[m]
bad=L.min(-1)<=2
# lo que falta al sur: color segun altitud aprendido del resto
rel=np.load('raw/relieve.npz'); H=rel['lejos']; from scipy.ndimage import zoom,gaussian_filter
Hz=np.stack([map_coordinates(H,[(Y+49152)/96,(X+49152)/96],order=1,mode='nearest')])[0]
bins=np.digitize(Hz,np.arange(1000,4700,150)); col=np.zeros_like(L)
for k in range(bins.min(),bins.max()+1):
    q=(bins==k)&~bad; src=L[q] if q.sum()>50 else L[~bad&(abs(bins-k)<4)]
    col[bins==k]=np.median(src,0) if len(src) else [60,70,45]
rng=np.random.default_rng(1); nz=sum(zoom(rng.normal(size=(2048//s+1,2048//s+1)),s,order=1)[:2048,:2048]*w for s,w in((64,.5),(16,.3),(4,.2))); col*=(1+.16*nz)[...,None]
w=gaussian_filter(bad.astype(np.float32),10).clip(0,1); w=np.where(bad,1,w*0)[...,None]; L=L*(1-w)+col*w
Image.fromarray(L.clip(0,255).astype(np.uint8)).save('raw/sat_lejos.png'); print('faltante',bad.mean().round(3),round(time.time()-t,1),'s'); Image.fromarray(L.clip(0,255).astype(np.uint8)).resize((512,512)).save('lejos.jpg')
