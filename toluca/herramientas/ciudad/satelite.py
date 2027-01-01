# Color real del terreno (Sentinel-2 L2A, 10 m) reproyectado al sistema local del juego
import rasterio,numpy as np,os,math,requests,re,time,concurrent.futures as cf
from rasterio.windows import Window
from rasterio.enums import Resampling
from pyproj import Transformer
from scipy.ndimage import map_coordinates
from PIL import Image
os.environ['GDAL_DISABLE_READDIR_ON_OPEN']='EMPTY_DIR'
LAT0,LON0=19.2926,-99.6568; KX=111320*math.cos(math.radians(LAT0))*1.0003; KY=110650.
B='https://sentinel-cogs.s3.us-west-2.amazonaws.com/'; T=Transformer.from_crs(4326,32614,always_xy=True)
A='sentinel-s2-l2a-cogs/14/Q/MG/2025/11/S2B_14QMG_20251116_0_L2A/'
def lee(p,n,dec,bandas):
    with rasterio.open('/vsicurl/'+B+p+n) as d:
        sh=(len(bandas),d.height//dec,d.width//dec); return d.read(bandas,out_shape=sh,resampling=Resampling.average),d.transform*rasterio.Affine.scale(dec)
def local(arr,tr,X,Y,order=1):
    lon=LON0+X/KX; lat=LAT0+Y/KY; e,n=T.transform(lon,lat); c=(e-tr.c)/tr.a-.5; r=(n-tr.f)/tr.e-.5
    return np.stack([map_coordinates(b.astype(np.float32),[r,c],order=order,cval=-1) for b in arr],-1)
t=time.time()
# --- ciudad a 8 m (TCI) + NDVI
def ventana(n,b):
    with rasterio.open('/vsicurl/'+B+A+n) as d:
        xs,ys=T.transform([LON0-6600/KX,LON0+9700/KX],[LAT0-6100/KY,LAT0+4600/KY]); c0,r0=~d.transform*(min(xs)-600,max(ys)+600); c1,r1=~d.transform*(max(xs)+600,min(ys)-600)
        w=Window(int(c0),int(r0),int(c1-c0),int(r1-r0)); return d.read(b,window=w),d.window_transform(w)
with cf.ThreadPoolExecutor(3) as ex:
    fa=ex.submit(ventana,'TCI.tif',[1,2,3]); fb=ex.submit(ventana,'B04.tif',[1]); fc=ex.submit(ventana,'B08.tif',[1]); (rgb,tr),(b4,t4),(b8,t8)=fa.result(),fb.result(),fc.result()
xs=np.arange(-6144+4,9216,8.); ys=np.arange(4096-4,-5632,-8.); X,Y=np.meshgrid(xs,ys)
C=local(rgb,tr,X,Y,3).clip(0,255); R=local(b4,t4,X,Y)[...,0]; N=local(b8,t8,X,Y)[...,0]; nd=((N-R)/(N+R-2000+1e-3)).clip(-.2,1)
print('ciudad',C.shape,'NDVI',np.percentile(nd,[5,25,50,75,95]).round(2),round(time.time()-t,1))
Image.fromarray(C.astype(np.uint8)).save('raw/sat_ciudad.png'); np.save('raw/ndvi.npy',(nd*200+50).clip(0,255).astype(np.uint8))
# --- lejos: 98 km a 48 m, mosaico con la hoja vecina del oeste
far,tf=lee(A,'TCI.tif',4,[1,2,3])
a=np.arange(-49152+24,49152,48.); X,Y=np.meshgrid(a,a[::-1]); L=local(far,tf,X,Y)
S=requests.Session(); ps=re.findall(r'<Prefix>([^<]+)</Prefix>',S.get(B+'?list-type=2&prefix=sentinel-s2-l2a-cogs/14/Q/LG/2025/11/&delimiter=/').text)[1:]
best=None
for p in ps:
    n=p.rstrip('/').split('/')[-1]; d=S.get(B+p+n+'.json').json()['properties']; k=(d.get('eo:cloud_cover',99)+d.get('s2:nodata_pixel_percentage',0)*.5,p)
    if best is None or k<best: best=k
print('vecina',best); v,tv=lee(best[1],'TCI.tif',4,[1,2,3]); V=local(v,tv,X,Y)
m=(L.min(-1)<=0)&(V.min(-1)>0); 
ov=(L.min(-1)>0)&(V.min(-1)>0); g=(L[ov].mean(0)/V[ov].mean(0)) if ov.any() else 1; L[m]=V[m]*g
bad=L.min(-1)<=0; print('sin datos',bad.mean().round(3)); L[bad]=np.array([70,80,55]); Image.fromarray(L.clip(0,255).astype(np.uint8)).save('raw/sat_lejos.png'); print(round(time.time()-t,1),'s')
