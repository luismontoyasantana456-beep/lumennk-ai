# Utilidades comunes: proyeccion local, limites y carga de capas de Overture en metros
import pyarrow.parquet as pq, pyarrow.compute as pc, shapely, numpy as np, math
from shapely import affinity
LAT0,LON0=19.2926,-99.6568; KX=111320*math.cos(math.radians(LAT0))*1.0003; KY=110650.
X0,X1,Y0,Y1=-6144,9216,-5632,4096; CH=256; NX,NY=(X1-X0)//CH,(Y1-Y0)//CH
def met(g): return shapely.transform(g,lambda a:np.column_stack([(a[:,0]-LON0)*KX,(a[:,1]-LAT0)*KY]))
def capa(n,cols=None,m=80):
    t=pq.read_table(f'raw/{n}.pq',columns=(cols+['geometry','bbox']) if cols else None); b=t['bbox'].combine_chunks()
    k=(b.field('xmin').to_numpy()<LON0+(X1+m)/KX)&(b.field('xmax').to_numpy()>LON0+(X0-m)/KX)&(b.field('ymin').to_numpy()<LAT0+(Y1+m)/KY)&(b.field('ymax').to_numpy()>LAT0+(Y0-m)/KY)
    t=t.take(np.nonzero(k)[0]); g=met(shapely.from_wkb(t['geometry'].to_numpy(zero_copy_only=False))); return t,g
class Raster:
    def __init__(s):
        from pyproj import Transformer
        d=np.load('raw/alturas.npz'); s.h=d['h']; s.p=d['p']; s.x0=int(d['X0']); s.y1=int(d['Y1']); s.r=int(d['RES']); s.T=Transformer.from_crs(4326,32614,always_xy=True)
        # ajuste afin local->UTM (error < 2 cm en la zona)
        P=np.array([[x,y] for x in np.linspace(X0,X1,9) for y in np.linspace(Y0,Y1,9)]); e,n=s.T.transform(LON0+P[:,0]/KX,LAT0+P[:,1]/KY); A=np.column_stack([P,P[:,0]*P[:,1],P[:,0]**2,P[:,1]**2,np.ones(len(P))]); s.ce=np.linalg.lstsq(A,e,rcond=None)[0]; s.cn=np.linalg.lstsq(A,n,rcond=None)[0]; s.err=abs(A@s.ce-e).max(),abs(A@s.cn-n).max()
    def idx(s,x,y):
        A=np.stack([x,y,x*y,x*x,y*y,np.ones_like(x)],-1); return ((s.y1-A@s.cn)/s.r).astype(int).clip(0,s.h.shape[0]-1),((A@s.ce-s.x0)/s.r).astype(int).clip(0,s.h.shape[1]-1)
    def at(s,x,y): i,j=s.idx(np.asarray(x,float),np.asarray(y,float)); return s.h[i,j]/10.,s.p[i,j]/255.
