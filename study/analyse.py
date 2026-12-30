"""Summarise results.json: what their build reads, what the backported fix reads, and pixel centres. usage: analyse.py results.json raw_dir"""
import json,sys,statistics as st,numpy as np
R=[r for r in json.load(open(sys.argv[1])) if 'error' not in r['A']]; raw=sys.argv[2]
def inside(P,X,Y):              # plain even-odd rule, written separately from both builds
    c=np.zeros(X.shape,bool); j=len(P)-1
    for i in range(len(P)):
        (xi,yi),(xj,yj)=P[i],P[j]
        if yi!=yj: c^=((yi>Y)!=(yj>Y))&(X<(xj-xi)*(Y-yi)/(yj-yi)+xi)
        j=i
    return c
def shipped(P,X,Y,fixed):      # pointInFreehand as in their master, or with upstream's fix
    # Each count is checked against what the real build reported in the browser.
    c=np.zeros(X.shape,bool); j=len(P)-1
    for i in range(len(P)):
        a,b=P[i],P[j]; j=i
        en=((a[1]<Y)&(Y<b[1]))|((b[1]<Y)&(Y<a[1]))
        l,r=(a,b) if a[0]<=b[0] else (b,a)
        if a[0]==b[0]: right=X<a[0]
        else:
            g=(r[1]-l[1])/(r[0]-l[0]); right=((l[0]>X)&(r[0]>X))|(np.sign(g)*Y>(np.sign(g)*(l[1]+g*(X-l[0])) if fixed else l[0]+g*(X-l[0])))
        c^=en&right
    return c
out=[]
for r in R:
    P=[tuple(p) for p in r['A']['points']]; xs=[p[0] for p in P]; ys=[p[1] for p in P]
    hu=np.fromfile(f"{raw}/{r['i']}.i16",'<i2').reshape(512,512)
    X,Y=np.meshgrid(np.arange(min(xs),max(xs)),np.arange(min(ys),max(ys)))
    good,bad,plain=shipped(P,X,Y,True),shipped(P,X,Y,False),inside(P,X,Y)
    assert bad.sum()==r['A']['count'],(r['i'],bad.sum(),r['A']['count'])
    assert good.sum()==r['B']['count'],(r['i'],good.sum(),r['B']['count'])
    D=good^plain; fixdiff=int(D.sum()); vy={p[1] for p in P}
    fixother=sum(1 for y in np.unique(Y[D]) if y not in vy)
    x0,x1,y0,y1=int(np.floor(min(xs))),int(np.ceil(max(xs))),int(np.floor(min(ys))),int(np.ceil(max(ys)))
    CX,CY=np.meshgrid(np.arange(x0,x1)+.5,np.arange(y0,y1)+.5); m=inside(P,CX,CY); v=hu[y0:y1,x0:x1][m]
    out.append(dict(i=r['i'],pid=r['pid'],cx=sum(xs)/len(xs),cy=sum(ys)/len(ys),flipped=r['flipped'],n=int(good.sum()),wrong=int((good^bad).sum()),missed=int((good&~bad).sum()),extra=int((bad&~good).sum()),fixdiff=fixdiff,fixother=fixother,
      A=r['A']['mean'],B=r['B']['mean'],C=r['C']['mean'],ref=float(v.mean()) if m.any() else None,refn=int(m.sum()),Cn=r['C']['count'],
      minA=r['A']['min'],minB=r['B']['min'],maxA=r['A']['max'],maxB=r['B']['max'],sdA=r['A']['sd'],sdB=r['B']['sd'],areapx=r['A']['area']/(r['spacing'][0]*r['spacing'][1])))
def q(v,p): v=sorted(v); return v[min(len(v)-1,int(p*len(v)))]
def line(name,S):
    d=[abs(o['A']-o['B']) for o in S]; w=[o['wrong']/max(1,o['n']) for o in S]
    print(f"{name:26} n={len(S):4} mean HU off: median {st.median(d):5.1f}  p75 {q(d,.75):5.1f} p90 {q(d,.9):5.1f} max {max(d):6.0f} | >20HU {sum(x>20 for x in d):3} >50HU {sum(x>50 for x in d):3} >100HU {sum(x>100 for x in d):3} | pixels wrong: median {st.median(w)*100:4.0f}%  | min differs {sum(o['minA']!=o['minB'] for o in S):3} max differs {sum(o['maxA']!=o['maxB'] for o in S):3}")
print(len(out),'outlines; dropped',sum('error' in r['A'] for r in json.load(open(sys.argv[1]))))
line('all',out); line('image left half',[o for o in out if o['cx']<256]); line('image right half',[o for o in out if o['cx']>=256])
line('x<y',[o for o in out if o['cx']<o['cy']]); line('x>=y',[o for o in out if o['cx']>=o['cy']])
line('area<100px',[o for o in out if o['areapx']<100]); line('area>=100px',[o for o in out if o['areapx']>=100])
print('pixels where fix and plain even-odd differ:',sum(o['fixdiff'] for o in out),'of',sum(o['n'] for o in out),'; rows that do not pass exactly through a vertex:',sum(o['fixother'] for o in out))
print('no pixel changed:',sum(o['wrong']==0 for o in out),' fix disagrees with plain even-odd in',sum(o['fixdiff']!=0 for o in out),'cases')
print('signed A-B median',st.median(o['A']-o['B'] for o in out))
for k in 'ABC':
    e=[abs(o[k]-o['ref']) for o in out if o['ref'] is not None]; print(k,'vs pixel centre reference: median',round(st.median(e),1),'p90',round(q(e,.9),1),'>20HU',sum(x>20 for x in e),'>50HU',sum(x>50 for x in e))
e=[abs(o['Cn']-o['refn']) for o in out]; print('C count differs from reference in',sum(x>0 for x in e))
if len(sys.argv)>3: json.dump(out,open(sys.argv[3],'w'))
