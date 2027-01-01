# Descarga de Overture Maps solo los bloques (row groups) que tocan la zona de Toluca
import sys, io, re, json, time, urllib.request, concurrent.futures as cf
import requests, pyarrow as pa, pyarrow.parquet as pq, pyarrow.compute as pc
REL='release/2026-12-16.0/'
B='https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/'
S=requests.Session()
ad=requests.adapters.HTTPAdapter(pool_connections=32,pool_maxsize=32,max_retries=3); S.mount('https://',ad)
def ls(prefix):
    out=[];tok=None
    while True:
        u=B+'?list-type=2&prefix='+prefix+('&continuation-token='+requests.utils.quote(tok,safe='') if tok else '')
        t=S.get(u,timeout=60).text
        out+= [(k,int(s)) for k,s in re.findall(r'<Key>([^<]+)</Key>.*?<Size>(\d+)</Size>',t)]
        m=re.search(r'<NextContinuationToken>([^<]+)</NextContinuationToken>',t)
        if not m: return out
        tok=m.group(1)
class H(io.RawIOBase):
    def __init__(s,key,size): s.k=key;s.n=size;s.p=0
    def seekable(s): return True
    def readable(s): return True
    def seek(s,o,w=0):
        s.p = o if w==0 else s.p+o if w==1 else s.n+o; return s.p
    def tell(s): return s.p
    def read(s,n=-1):
        if n<0: n=s.n-s.p
        if n==0: return b''
        r=S.get(B+s.k,headers={'Range':f'bytes={s.p}-{s.p+n-1}'},timeout=120); r.raise_for_status()
        s.p+=len(r.content); return r.content
    def readall(s): return s.read(-1)
    def readinto(s,b):
        d=s.read(min(len(b),s.n-s.p)); b[:len(d)]=d; return len(d)
def stats(md,rg):
    g=md.row_group(rg);d={}
    for c in range(g.num_columns):
        col=g.column(c)
        if col.path_in_schema.startswith('bbox.'):
            st=col.statistics
            if st is None: return None
            d[col.path_in_schema[5:]]=(st.min,st.max)
    return d
def find(item,bb):
    k,n=item
    f=pq.ParquetFile(pa.PythonFile(H(k,n)),pre_buffer=False)
    md=f.metadata;hit=[]
    for i in range(md.num_row_groups):
        d=stats(md,i)
        if d is None: hit.append(i);continue
        if d['xmin'][0]<=bb[2] and d['xmax'][1]>=bb[0] and d['ymin'][0]<=bb[3] and d['ymax'][1]>=bb[1]: hit.append(i)
    return (k,n,hit,md.num_row_groups)
def get(theme,typ,bb,out,cols=None):
    t0=time.time()
    fs=[x for x in ls(f'{REL}theme={theme}/type={typ}/') if x[0].endswith('.parquet')]
    with cf.ThreadPoolExecutor(24) as ex: hits=[h for h in ex.map(lambda x:find(x,bb),fs) if h[2]]
    print(theme,typ,len(fs),'archivos;',[(h[0].split('/')[-1][:12],len(h[2]),h[3]) for h in hits],round(time.time()-t0,1),'s',flush=True)
    def rd(a):
        k,n,i=a
        f=pq.ParquetFile(io.BufferedReader(H(k,n),buffer_size=8<<20),pre_buffer=True)
        t=f.read_row_group(i,columns=cols)
        b=t['bbox'].combine_chunks()
        m=pc.and_(pc.and_(pc.less_equal(b.field('xmin'),bb[2]),pc.greater_equal(b.field('xmax'),bb[0])),pc.and_(pc.less_equal(b.field('ymin'),bb[3]),pc.greater_equal(b.field('ymax'),bb[1])))
        return t.filter(m)
    jobs=[(h[0],h[1],i) for h in hits for i in h[2]]
    with cf.ThreadPoolExecutor(8) as ex: ts=list(ex.map(rd,jobs))
    t=pa.concat_tables(ts) if ts else None
    if t is not None: pq.write_table(t,out); print('  ->',out,t.num_rows,'filas',round(time.time()-t0,1),'s',flush=True)
if __name__=='__main__':
    theme,typ,out=sys.argv[1:4]; bb=tuple(map(float,sys.argv[4:8]))
    get(theme,typ,bb,out)
