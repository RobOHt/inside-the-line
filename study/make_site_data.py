"""Cases and results for the page. Seven cases at fixed places in the list ordered by error, so none is hand picked."""
import json,gzip,sys
raw,docs=sys.argv[1:3]
O=json.load(open('study/data/summary.json')); M={m['i']:m for m in json.load(open(raw+'/meta.json'))}
R={r['i']:r for r in json.load(open('study/data/results.json'))}
big=sorted([o for o in O if o['areapx']>=150],key=lambda o:abs(o['A']-o['B']))
cases=[]
for q in (.95,.80,.65,.50,.35,.20,.05):
    o=big[int(q*len(big))]; m=M[o['i']]; r=R[o['i']]
    b=open(f"{raw}/{o['i']}.i16",'rb').read(); f=f"{o['i']}.i16.gz"; open(f'{docs}/cases/{f}','wb').write(gzip.compress(b,9,mtime=0))
    cases.append(dict(file=f,pid=o['pid'],off=round(abs(o['A']-o['B'])),spacing=m['spacing'],points=[[round(x,3),round(y,3)] for x,y in r['A']['points']]))
json.dump(cases,open(docs+'/cases/cases.json','w'))
d=[abs(o['A']-o['B']) for o in O]
med=lambda v:sorted(v)[len(v)//2]
s=dict(n=len(O),off20=sum(x>20 for x in d),off50=sum(x>50 for x in d),off100=sum(x>100 for x in d),median=round(med(d)),
 below=round(med([abs(o['A']-o['B']) for o in O if o['cx']<o['cy']])),above=round(med([abs(o['A']-o['B']) for o in O if o['cx']>=o['cy']])),
 share=round(100*med([o['wrong']/(o['n']+o['extra']) for o in O])),
 afterFix50=sum(abs(o['B']-o['ref'])>50 for o in O),
 dots=[[o['pid'],round(o['cx']),round(o['cy']),round(o['A']),round(o['B']),o['n'],o['missed'],o['extra']] for o in O])
json.dump(s,open(docs+'/study.json','w'),separators=(',',':')); print({k:v for k,v in s.items() if k!='dots'}); print([(c['pid'],c['file'],len(c['points'])) for c in cases])
