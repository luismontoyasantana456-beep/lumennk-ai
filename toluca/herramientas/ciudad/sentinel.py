import requests,re,concurrent.futures as cf,sys
B='https://sentinel-cogs.s3.us-west-2.amazonaws.com/'; S=requests.Session(); S.mount('https://',requests.adapters.HTTPAdapter(pool_maxsize=16,max_retries=3))
def ls(p): return re.findall(r'<Prefix>([^<]+)</Prefix>',S.get(B+f'?list-type=2&prefix={p}&delimiter=/',timeout=40).text)[1:]
def esc(p):
    n=p.rstrip('/').split('/')[-1]; r=S.get(B+p+n+'.json',timeout=40)
    if not r.ok: return None
    d=r.json()['properties']; return (round(d.get('eo:cloud_cover',99),1),n,p,round(d.get('s2:nodata_pixel_percentage',0),1))
P=[]
for y,ms in ((2024,(10,11,12)),(2025,(1,2,10,11,12)),(2026,(1,2,10,11,12))):
    for m in ms: P.append(f'sentinel-s2-l2a-cogs/14/Q/MG/{y}/{m}/')
with cf.ThreadPoolExecutor(13) as ex: E=[e for l in ex.map(ls,P) for e in l]
with cf.ThreadPoolExecutor(16) as ex: R=sorted([r for r in ex.map(esc,E) if r])
print(len(R)); [print(r) for r in R[:14]]
