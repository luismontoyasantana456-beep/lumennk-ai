# Relieve (AWS Terrain Tiles): malla de la ciudad y malla lejana con el Nevado de Toluca
import numpy as np,requests,io,math,concurrent.futures as cf,time
from PIL import Image
from scipy.ndimage import map_coordinates,gaussian_filter
LAT0,LON0=19.2926,-99.6568; KX=111320*math.cos(math.radians(LAT0))*1.0003; KY=110650.
S=requests.Session(); S.mount('https://',requests.adapters.HTTPAdapter(pool_maxsize=16,max_retries=3))
def tx(lon,z): return (lon+180)/360*2**z
def ty(lat,z): s=np.sin(np.radians(lat)); return (0.5-np.log((1+s)/(1-s))/(4*math.pi))*2**z
def mosaico(z,lo0,lo1,la0,la1):
    x0,x1=int(tx(lo0,z)),int(tx(lo1,z)); y0,y1=int(ty(la1,z)),int(ty(la0,z))
    M=np.zeros(((y1-y0+1)*256,(x1-x0+1)*256),np.float32)
    def g(a):
        x,y=a; r=S.get(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',timeout=60); r.raise_for_status()
        p=np.asarray(Image.open(io.BytesIO(r.content)).convert('RGB')).astype(np.float32); return x,y,p[...,0]*256+p[...,1]+p[...,2]/256-32768
    with cf.ThreadPoolExecutor(12) as ex:
        for x,y,h in ex.map(g,[(x,y) for x in range(x0,x1+1) for y in range(y0,y1+1)]): M[(y-y0)*256:(y-y0+1)*256,(x-x0)*256:(x-x0+1)*256]=h
    return M,x0,y0,z
def muestrea(mos,X,Y):
    M,x0,y0,z=mos; lon=LON0+X/KX; lat=LAT0+Y/KY
    return map_coordinates(M,[(ty(lat,z)-y0)*256-.5,(tx(lon,z)-x0)*256-.5],order=1,mode='nearest')
t=time.time()
# ciudad: malla de 32 m (suavizada para quitar el ruido de techos)
x=np.arange(-6144-64,9216+64+1,32.); y=np.arange(-5632-64,4096+64+1,32.)
m=mosaico(13,-99.76,-99.53,19.20,19.37); X,Y=np.meshgrid(np.arange(x[0]-320,x[-1]+321,16.),np.arange(y[0]-320,y[-1]+321,16.))
H=muestrea(m,X,Y); 
# el suelo real es el minimo local suavizado: los edificios y arboles solo suman altura
from scipy.ndimage import percentile_filter
L=percentile_filter(H,30,size=7); Hs=gaussian_filter(L,4.5)
i0=int(320/16); C=Hs[i0::2,i0::2][:len(y),:len(x)]
print('ciudad',C.shape,C.min(),C.max(),'pendiente max %.3f'%max(np.abs(np.diff(C,axis=0)).max()/32,np.abs(np.diff(C,axis=1)).max()/32))
# lejos: 96 km alrededor a 96 m
a=np.arange(-49152,49152+1,96.); ml=mosaico(11,-100.25,-99.0,18.78,19.82); X,Y=np.meshgrid(a,a); F=gaussian_filter(muestrea(ml,X,Y),.6)
iy,ix=np.unravel_index(F.argmax(),F.shape); print('lejos',F.shape,F.min(),F.max(),'punto mas alto en x,y',a[ix],a[iy],round(time.time()-t,1),'s')
np.savez_compressed('raw/relieve.npz',ciudad=C.astype(np.float32),x0=x[0],y0=y[0],lejos=F.astype(np.float32),a0=a[0],da=96.)
