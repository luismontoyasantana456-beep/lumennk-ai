# Alturas de edificios (Google Open Buildings 2.5D Temporal, 2023) remuestreadas a 2 m en UTM 14N
import json,rasterio,numpy as np,os,concurrent.futures as cf,time
from rasterio.windows import from_bounds,Window
from rasterio.enums import Resampling
from pyproj import Transformer
os.environ['GDAL_DISABLE_READDIR_ON_OPEN']='EMPTY_DIR'; os.environ['GDAL_HTTP_MAX_RETRY']='4'
T=Transformer.from_crs(4326,32614,always_xy=True)
xs,ys=zip(*[T.transform(a,b) for a in(-99.74,-99.545) for b in(19.215,19.345)])
X0,X1,Y0,Y1=[int(v) for v in(min(xs)//100*100,max(xs)//100*100+100,min(ys)//100*100,max(ys)//100*100+100)]
print('utm',X0,X1,Y0,Y1)
need=[]
d=json.load(open('raw/85_EPSG_32614_2023_06_30.json'))
print(json.dumps(d['bands'])[:400])
for ts in d['tilesets']:
    for s in ts['sources']:
        a=s['affineTransform'];w=s['dimensions'];x0=a['translateX'];y1=a['translateY'];x1=x0+w['width']*a['scaleX'];y0=y1+w['height']*a['scaleY']
        if x0<X1 and x1>X0 and y0<Y1 and y1>Y0: need.append((s['uris'][0],x0,y0,x1,y1))
print(len(need),need)
RES=2; W=(X1-X0)//RES; H=(Y1-Y0)//RES
out=np.zeros((2,H,W),np.float32); t0=time.time()
def rd(job):
    u,x0,y0,x1,y1,rx0,ry0,rx1,ry1,pref=job
    with rasterio.open('/vsicurl/https://storage.googleapis.com/open-buildings-temporal-data/v1/geotiffs/'+pref+u) as r:
        win=from_bounds(rx0,ry0,rx1,ry1,r.transform)
        sh=(2,int((ry1-ry0)/RES),int((rx1-rx0)/RES))
        return r.read([1,2] if False else BANDS,window=win,out_shape=sh,resampling=Resampling.average,boundless=False),rx0,ry1
pref=d['uriPrefix'].split('/geotiffs/')[1]
with rasterio.open('/vsicurl/https://storage.googleapis.com/open-buildings-temporal-data/v1/geotiffs/'+pref+need[0][0]) as r: print(r.profile,r.descriptions,r.overviews(1))
desc=r.descriptions; 
BANDS=[desc.index('building_height')+1,desc.index('building_presence')+1] if 'building_height' in (desc or ()) else [2,3]
jobs=[]
for u,x0,y0,x1,y1 in need:
    a0,a1,b0,b1=max(x0,X0),min(x1,X1),max(y0,Y0),min(y1,Y1)
    yy=b0
    while yy<b1:
        y2=min(yy+1000,b1); jobs.append((u,x0,y0,x1,y1,a0,yy,a1,y2,pref)); yy=y2
with cf.ThreadPoolExecutor(12) as ex:
    for arr,rx0,ry1 in ex.map(rd,jobs):
        i=int((Y1-ry1)/RES);j=int((rx0-X0)/RES); out[:,i:i+arr.shape[1],j:j+arr.shape[2]]=arr
print('leido',round(time.time()-t0,1),'s', 'bandas',BANDS,[ (float(out[k].min()),float(out[k].max()),float(out[k].mean())) for k in (0,1)])
np.savez_compressed('raw/alturas.npz',h=(out[0]*10).clip(0,65535).astype(np.uint16),p=(out[1]*255).clip(0,255).astype(np.uint8),X0=X0,Y1=Y1,RES=RES)
