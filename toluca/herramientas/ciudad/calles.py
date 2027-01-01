# Calles reales -> asfalto, corredor (asfalto+banqueta), red vial con puentes y anchos ajustados a las fachadas
from base import *; import pickle,time,collections,heapq; from multiprocessing import Pool; from shapely.strtree import STRtree; from shapely.ops import unary_union
T0=time.time()
COD={'motorway':0,'trunk':0,'primary':1,'secondary':2,'tertiary':3,'residential':4,'unclassified':4,'unknown':6,'living_street':5,'service':6,'pedestrian':7,'footway':8,'path':9,'track':9,'cycleway':9,'bridleway':9,'steps':10}
#      un sentido, doble, banqueta
ANC={0:(5.6,7.6,1.6),1:(5.2,7.1,2.3),2:(4.5,5.8,2.1),3:(3.9,4.9,1.8),4:(3.4,3.7,1.45),5:(2.6,2.8,1.0),6:(2.5,2.7,0.),7:(3.4,3.4,0.),8:(1.1,1.1,0.),9:(.9,.9,0.),10:(1.4,1.4,0.)}
def corta(g,a,b): return shapely.ops.substring(g,a,b,normalized=True)
if __name__=='__main__':
    s,G=capa('segment'); S=s.to_pylist(); b,BG=capa('building',['sources']); arb=STRtree(BG)
    nom={};E=[];riel=[]; pos={}
    def nid(n): 
        if not n: return 0
        return nom.setdefault(n.strip()[:46],len(nom)+1)
    for r,g in zip(S,G):
        if r['subtype']=='rail':
            riel.append((g,(r['names'] or {}).get('primary'),[ (f['values'],f['between']) for f in r['rail_flags'] or []])); continue
        c=COD.get(r['class'],6); cs=sorted((k['at'],k['connector_id']) for k in r['connectors'])
        ow=0
        for a in r['access_restrictions'] or []:
            w=a['when'] or {}
            if a['access_type']=='denied' and not w.get('mode') and not w.get('using'):
                if w.get('heading')=='backward': ow=1
                elif w.get('heading')=='forward': ow=-1
        fl=[(v,f['between'] or [0,1]) for f in r['road_flags'] or [] for v in f['values'] or []]
        lv=[(l['value'],l['between'] or [0,1]) for l in r['level_rules'] or []]
        link=any(v=='is_link' for v,_ in fl); rs=[x['value'] for x in r['road_surface'] or []]; sup=1 if 'paving_stones' in rs else 2 if ('unpaved' in rs or 'dirt' in rs or 'gravel' in rs) else 0; n=nid((r['names'] or {}).get('primary'))
        cu=sorted(set([0.,1.]+[a for a,_ in cs]+[x for v,bt in fl if v in('is_bridge','is_tunnel') for x in bt]+[x for v,bt in lv if v for x in bt])); cu=[x for i,x in enumerate(cu) if i==0 or x-cu[i-1]>1e-6]
        idd={round(a,7):k for a,k in cs}
        for a,bb in zip(cu[:-1],cu[1:]):
            q=corta(g,a,bb)
            if q.geom_type!='LineString' or q.length<.3: continue
            m=(a+bb)/2; br=any(v=='is_bridge' and bt[0]<=m<=bt[1] for v,bt in fl); tu=any(v=='is_tunnel' and bt[0]<=m<=bt[1] for v,bt in fl); l=max([v for v,bt in lv if bt[0]<=m<=bt[1]] or [0],key=abs)
            p0,p1=q.coords[0][:2],q.coords[-1][:2]; ka=idd.get(round(a,7),('c',round(p0[0],1),round(p0[1],1))); kb=idd.get(round(bb,7),('c',round(p1[0],1),round(p1[1],1))); pos[ka]=p0; pos[kb]=p1
            if ow==-1: q=shapely.reverse(q); ka,kb=kb,ka
            E.append(dict(a=ka,b=kb,g=q,c=c,ow=abs(ow),n=n,br=br,tu=tu,lv=l,link=link,sup=sup))
    print(len(E),'aristas',len(pos),'nodos',len(nom),'nombres',round(time.time()-T0,1),'s')
    big=BG[shapely.area(BG)>900]; tb=STRtree(big); ix=[i for i,e in enumerate(E) if e['c'] in(6,8,9,10) and not e['br']]; gg=np.array([E[i]['g'] for i in ix],object); q,bb=tb.query(gg,predicate='intersects'); it=shapely.length(shapely.intersection(gg[q],big[bb])); ins=np.bincount(q,weights=it,minlength=len(ix))/shapely.length(gg)
    for i,f in zip(ix,ins):
        if f>.45: E[i]['tu']=True
    print('tramos dentro de edificios',int((ins>.45).sum()))
    # --- desniveles: puentes vehiculares elevados y rampas
    ady=collections.defaultdict(list)
    for i,e in enumerate(E): ady[e['a']].append(i); ady[e['b']].append(i)
    off=collections.defaultdict(float); visto=set(); puentes=0
    for i,e in enumerate(E):
        if e['br'] and e['c']<=6 and i not in visto:
            pila=[i];comp=[]
            while pila:
                j=pila.pop()
                if j in visto: continue
                visto.add(j); comp.append(j)
                for k in (E[j]['a'],E[j]['b']): pila+=[x for x in ady[k] if x not in visto and E[x]['br'] and E[x]['c']<=6]
            L=sum(E[j]['g'].length for j in comp); mx=max(E[j]['lv'] for j in comp)
            if L<26 or mx<1:
                for j in comp: E[j]['br']=False
                continue
            puentes+=1; H=5.9+5.6*(max(mx,1)-1)
            for j in comp:
                for k in(E[j]['a'],E[j]['b']): off[k]=max(off[k],H)
    hp=[(-v,str(k),k) for k,v in off.items()]; heapq.heapify(hp)
    while hp:
        v,_,k=heapq.heappop(hp); v=-v
        if v<off[k]-1e-6: continue
        for i in ady[k]:
            e=E[i]
            if e['c']>6: continue
            o=e['b'] if e['a']==k else e['a']; w=v-e['g'].length*(.066 if e['c']<=2 else .09)
            if w>off[o]+.02 and w>.05: off[o]=w; heapq.heappush(hp,(-w,str(o),o))
    for e in E: e['oa']=off.get(e['a'],0.); e['ob']=off.get(e['b'],0.)
    print('puentes',puentes,'aristas elevadas',sum(1 for e in E if max(e['oa'],e['ob'])>.05 and e['c']<=6))
    # --- ancho util segun distancia a fachadas y a calzadas paralelas
    L=[i for i,e in enumerate(E) if e['c']<=7]; gl=np.array([E[i]['g'] for i in L]); ln=shapely.length(gl); P=[];O=[]; D=[]
    for k,(g,l) in enumerate(zip(gl,ln)):
        n=max(1,int(l//9)); d=(np.arange(n)+.5)*l/n; P.append(shapely.line_interpolate_point(g,d)); O.append(np.full(n,k)); q0=shapely.line_interpolate_point(g,np.maximum(d-.5,0)); q1=shapely.line_interpolate_point(g,np.minimum(d+.5,l)); D.append(np.column_stack([shapely.get_x(q1)-shapely.get_x(q0),shapely.get_y(q1)-shapely.get_y(q0)]))
    P=np.concatenate(P);O=np.concatenate(O);D=np.concatenate(D); D/=np.linalg.norm(D,axis=1)[:,None]+1e-9
    (qi,_),dist=arb.query_nearest(P,max_distance=25,return_distance=True,all_matches=False); dm=np.full(len(P),25.); dm[qi]=dist
    d15=np.full(len(L),25.); ordn=np.lexsort((dm,O)); ini=np.searchsorted(O[ordn],np.arange(len(L))); fin=np.searchsorted(O[ordn],np.arange(len(L)),side='right')
    for k in range(len(L)): d15[k]=dm[ordn][ini[k]+int((fin[k]-ini[k])*.18)] if fin[k]>ini[k] else 25
    tr=STRtree(gl); a,bq=tr.query(P,predicate='dwithin',distance=16.); par=np.full(len(P),99.); k=(O[a]!=bq); a,bq=a[k],bq[k]
    pr=shapely.line_locate_point(gl[bq],P[a]); q0=shapely.line_interpolate_point(gl[bq],np.maximum(pr-.5,0)); q1=shapely.line_interpolate_point(gl[bq],np.minimum(pr+.5,ln[bq])); d2=np.column_stack([shapely.get_x(q1)-shapely.get_x(q0),shapely.get_y(q1)-shapely.get_y(q0)]); d2/=np.linalg.norm(d2,axis=1)[:,None]+1e-9
    ds=shapely.distance(P[a],gl[bq]); para=(abs((D[a]*d2).sum(1))>.96)&(ds>4.5); np.minimum.at(par,a[para],ds[para]); pm=np.full(len(L),99.)
    for k in range(len(L)): v=np.sort(par[O==k]) if False else None
    s0=np.lexsort((par,O)); 
    for k in range(len(L)):
        if fin[k]>ini[k]: pm[k]=par[s0][ini[k]+int((fin[k]-ini[k])*.25)]
    for k,i in enumerate(L):
        e=E[i]; w1,w2,sw=ANC[e['c']]; h0=w1 if e['ow'] else w2
        if e['link']: h0=min(h0,3.5)
        av=d15[k]-.35; h=h0
        if e['c']<=5: h=min(max(av-sw,h0*.7),h0*(1.18 if e['c']>=3 else 1.05))
        if pm[k]<30: h=min(h,max(pm[k]/2-.45,2.7))
        if e['c'] in(6,): h=min(h,max(av,2.))
        if e['c']==7: h=min(max(av,2.2),6.)
        e['hw']=float(h); e['sw']=float(min(max(av-h,.9),3.4)) if sw>0 else 0.
    for e in E: e.setdefault('hw',ANC[e['c']][0]); e.setdefault('sw',0.)
    print('ancho medio residencial',np.mean([e['hw'] for e in E if e['c']==4]).round(2),'banqueta',np.mean([e['sw'] for e in E if e['c']==4]).round(2),round(time.time()-T0,1),'s')
    # unir el ancho por calle para que no salte entre tramos
    gr=collections.defaultdict(list)
    for e in E:
        if e['c']<=5: gr[(e['n'] or e['a'],e['c'],e['ow'],e['link'])].append(e)
    for v in gr.values():
        if len(v)>1 and v[0]['n']:
            w=np.array([x['g'].length for x in v]); 
            for x in v:
                cx,cy=x['g'].centroid.coords[0]; near=[y for y in v if abs(y['g'].centroid.x-cx)+abs(y['g'].centroid.y-cy)<260]; W=sum(y['g'].length for y in near); x['h2']=sum(y['hw']*y['g'].length for y in near)/W; x['s2']=sum(y['sw']*y['g'].length for y in near)/W
            for x in v: x['hw']=.25*x['hw']+.75*x.pop('h2'); x['sw']=.25*x['sw']+.75*x.pop('s2')
    pickle.dump(dict(E=E,pos=pos,nom=nom,riel=riel),open('calles.pkl','wb')); print('listo',round(time.time()-T0,1),'s')
