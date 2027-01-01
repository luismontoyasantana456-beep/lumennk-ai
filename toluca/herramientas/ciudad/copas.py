# Altura de copas de arboles a ~1.2 m (Meta/WRI) recortada a la zona
import rasterio,numpy as np,os,time,concurrent.futures as cf
from rasterio.windows import Window
from pyproj import Transformer
os.environ['GDAL_DISABLE_READDIR_ON_OPEN']='EMPTY_DIR'; os.environ['CPL_VSIL_CURL_CHUNK_SIZE']='4194304'; os.environ['VSI_CACHE']='TRUE'
T=Transformer.from_crs(4326,3857,always_xy=True)
x0,y0=T.transform(-99.74,19.215); x1,y1=T.transform(-99.545,19.345)
BASE='/vsicurl/https://dataforgood-fb-data.s3.amazonaws.com/forests/v1/alsgedi_global_v6_float/chm/'
RES=1.1943285669558747; parts=[]; t0=time.time()
def job(a):
    q,c0,w,r0,h=a
    with rasterio.open(BASE+q+'.tif') as d: return d.read(1,window=Window(c0,r0,w,h)),a
todo=[];meta={}
for q in('023310032','023310210'):
    with rasterio.open(BASE+q+'.tif') as d:
        b=d.bounds; top=min(y1,b.top);bot=max(y0,b.bottom)
        if top<=bot: continue
        c0=int((x0-b.left)/RES); w=int((x1-x0)/RES); r0=int((b.top-top)/RES); r1=int((b.top-bot)/RES)
        meta[q]=(c0,w,r0,r1,b.top,d.block_shapes[0]); print(q,meta[q])
        n=(r1-r0)//10+1
        for r in range(r0,r1,n): todo.append((q,c0,w,r,min(n,r1-r)))
with cf.ThreadPoolExecutor(10) as ex: res=list(ex.map(job,todo))
qs=[q for q in meta]; qs.sort(key=lambda q:-meta[q][4])
out=np.vstack([r[0] for q in qs for r in sorted([z for z in res if z[1][0]==q],key=lambda z:z[1][3])])
top=min(y1,meta[qs[0]][4]); left=meta[qs[0]]
with rasterio.open(BASE+qs[0]+'.tif') as d: L=d.bounds.left+left[0]*RES; TT=d.bounds.top-left[2]*RES
print(out.shape,'max',out.max(),'frac>=3m',(out>=3).mean(),round(time.time()-t0,1),'s')
np.savez_compressed('raw/copas.npz',c=out,left=L,top=TT,res=RES)
