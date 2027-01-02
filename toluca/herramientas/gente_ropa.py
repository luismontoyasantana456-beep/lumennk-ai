# Junta las texturas de cada persona en una hoja de 2048x1024: cuerpo | cabeza + cabello. El canal alfa marca que es piel (~.35) y que es ropa (1); en la franja del cabello es recorte.
# python3 -I gente_ropa.py <carpeta Rocketbox> <gente.bin> <salida> [calidad]
import sys,os,json,struct
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
SRC,BIN,OUT=sys.argv[1:4]; CAL=int(sys.argv[4]) if len(sys.argv)>4 else 80; b=open(BIN,'rb').read(); n=struct.unpack('<I',b[:4])[0]; J=json.loads(b[4:4+n]); base=4+n
def abre(av,que):
    f=[x for x in os.listdir(f'{SRC}/{av}') if que in x]; return Image.open(f'{SRC}/{av}/{f[0]}') if f else None
def ycc(a): return np.asarray(Image.fromarray(a).convert('YCbCr')).astype(np.float32)
def piel(a,ref,sy=60,sc=13): # parecido de color con la piel de referencia
    y=ycc(a); d=((y[...,1]-ref[1])/sc)**2+((y[...,2]-ref[2])/sc)**2+((y[...,0]-ref[0])/sy)**2*.6; return np.exp(-d*.5)
def caja(x,k): # promedio en una ventana de 2k+1
    for e in (0,1):
        q=np.cumsum(np.pad(x,[(k+1,k) if i==e else (0,0) for i in range(2)],mode='edge').astype(np.float64),axis=e); m=x.shape[e]; x=(np.take(q,range(2*k+1,2*k+1+m),e)-np.take(q,range(0,m),e))/(2*k+1)
    return x.astype(np.float32)
def hoja(g):
    L=g['L'][0]; v=np.frombuffer(b,np.uint8,L['nv']*24,base+L['v']).reshape(-1,24); ix=np.frombuffer(b,np.uint16,L['ni'],base+L['i']).reshape(-1,3); zo=v[:,6:8].copy().view(np.int16)[:,0]; uv=v[:,12:16].copy().view(np.uint16)/65535.
    def zona(zs,w,h):
        m=Image.new('L',(w,h),0); d=ImageDraw.Draw(m)
        for t in ix:
            if all(zo[k] in zs for k in t): d.polygon([(uv[k,0]*w,uv[k,1]*h) for k in t],fill=255,outline=255)
        return np.asarray(m).astype(np.float32)/255
    hu=v[:,16]; ma_v=((hu==9)|(hu==13))&(zo<4)
    def mano(w): # triangulos pegados a las manos
        m=Image.new('L',(w,w),0); d=ImageDraw.Draw(m)
        for t in ix:
            if ma_v[t].all(): d.polygon([(uv[k,0]*w,uv[k,1]*w) for k in t],fill=255,outline=255)
        return np.asarray(m).astype(np.float32)/255
    S=1024; c=abre(g['n'],'body_color').convert('RGB').resize((S,S),Image.LANCZOS); a=np.asarray(c).copy(); ma=mano(S); Y=ycc(a); q=ma>.5; cz=ycc(np.asarray(abre(g['n'],'head_color').convert('RGB').resize((S,640),Image.LANCZOS)))[172:230,430:481].reshape(-1,3); ref=[np.median(Y[...,k][q]) if q.sum()>200 else np.median(cz[:,k]) for k in range(3)]; gu=abs(ref[1]-np.median(cz[:,1]))+abs(ref[2]-np.median(cz[:,2]))>26 or ref[0]<np.median(cz[:,0])*.45
    if gu: ref=[float(np.median(cz[:,k])) for k in range(3)]; ma=ma*0 # trae guantes
    p=np.maximum(piel(a,ref)*(piel(a,ref)>.25),ma); p=np.asarray(Image.fromarray((p*255).astype(np.uint8)).filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32)/255
    # fuera de las islas: se extiende el color para que los mipmaps no traigan negro
    def rellena(rgb,ok,r=(2,5,11,25,60)):
        o=rgb.astype(np.float32); w=ok.astype(np.float32); res=o*w[...,None]; cub=w.copy()
        for k in r:
            bl=np.stack([caja(o[...,i]*w,k) for i in range(3)],-1); bw=caja(w,k); f=(cub<.5)&(bw>.004); res[f]=(bl[f]/bw[f][:,None]); cub[f]=1
        return np.clip(res,0,255).astype(np.uint8)
    a=rellena(a,zona([0,1,2,3],S,S)>.5); A=np.dstack([a,np.clip((1-p*.65)*255,0,255).astype(np.uint8)])
    HC=640; c=abre(g['n'],'head_color').convert('RGB').resize((S,HC),Image.LANCZOS); a=np.asarray(c).copy(); Y=ycc(a); z=[slice(int(HC*.27),int(HC*.36)),slice(int(S*.42),int(S*.47))]; ref=[np.median(Y[z[0],z[1],k]) for k in range(3)]; p=piel(a,ref,55,15); p=np.asarray(Image.fromarray((p*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.5))).astype(np.float32)/255
    # cabello castano claro -> oscuro
    lu=ycc(a)[...,0]; hz=np.clip((1-p*1.5),0,1)*(np.arange(HC)[:,None]<HC*.62); a=np.clip(a*(1-hz[...,None]*np.clip((lu[...,None]-28)/90,0,.55)),0,255).astype(np.uint8); ok=zona([4],S,HC)>.5; a=rellena(a,ok); B=np.zeros((S,S,4),np.uint8); B[:HC]=np.dstack([a,np.clip((1-p*.65)*255,0,255).astype(np.uint8)])
    o=abre(g['n'],'opacity_color'); oh=S-HC
    if o is not None and (zo==5).any():
        o=np.asarray(o.convert('RGBA').resize((S,oh-12),Image.LANCZOS)).copy(); al=o[...,3]; r=rellena(o[...,:3],al>90,(1,3,7,15,40)); l2=ycc(r)[...,0][...,None]; r=np.clip(r*(1-np.clip((l2-28)/90,0,.55)),0,255).astype(np.uint8); B[HC+6:S-6]=np.dstack([r,al])
    li=lambda x:np.where(x/255.<=.04045,x/255./12.92,((x/255.+.055)/1.055)**2.4); lum=lambda x:li(x)@np.array([.2126,.7152,.0722]); med={'pm':[],'rm':[]}; qa=A[...,3]/255.
    for im,ma2 in ((A,mano(S)>.5),(B[:HC],(np.abs(np.arange(S)[None,:]-S*.5)<S*.1)&(np.abs(np.arange(HC)[:,None]-HC*.33)<HC*.1))):
        m=ma2&(im[...,3]<130); m=m if m.sum()>200 else ma2; med['pm'].append([round(float(np.median(li(im[...,k][m].astype(float)))),4) for k in range(3)] if m.sum()>200 else None)
    if gu or med['pm'][0] is None: med['pm'][0]=med['pm'][1]
    for zz in (1,2):
        m=(zona([zz],S,S)>.5)&(qa>.8); med['rm'].append(round(float(np.median(lum(A[...,:3][m].astype(float)))),4) if m.sum()>200 else .2)
    Im=Image.fromarray(np.hstack([A,B]),'RGBA'); i=[q['n'] for q in J['gente']].index(g['n']); f=f'{OUT}/g_{i}.webp'; Im.save(f,quality=CAL,alpha_quality=60,method=6,exact=True); t=os.path.getsize(f); print(g['n'],'piel',[round(float(x)) for x in ref],t//1000,'KB',med,flush=True); return t,med
if __name__=='__main__':
    from multiprocessing import get_context
    with get_context('fork').Pool(4) as p: R=p.map(hoja,J['gente'],chunksize=1)
    print('total',round(sum(r[0] for r in R)/1e6,2),'MB')
    for g,r in zip(J['gente'],R): g.update(r[1])
    cab=json.dumps(J,separators=(',',':')).encode(); cab+=b' '*((4-(len(cab)+4)%4)%4); open(BIN,'wb').write(struct.pack('<I',len(cab))+cab+b[base:])
