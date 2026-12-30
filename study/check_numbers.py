"""Recount results.json without the other scripts and compare with study.json, the README and the page."""
import json,re,statistics
R=[r for r in json.load(open('study/data/results.json')) if 'error' not in r['A']]
S=json.load(open('docs/study.json')); d=[abs(r['A']['mean']-r['B']['mean']) for r in R]
cx=[statistics.fmean(p[0] for p in r['A']['points']) for r in R]
med=lambda left:round(sorted(x for x,c in zip(d,cx) if (c<256)==left)[sum((c<256)==left for c in cx)//2])
second=[r for r in json.load(open('study/data/results-seed1.json')) if 'error' not in r['A']]
want=dict(n=len(R),off20=sum(x>20 for x in d),off50=sum(x>50 for x in d),off100=sum(x>100 for x in d),minDiffers=sum(r['A']['min']!=r['B']['min'] for r in R),
  # build C reads exactly the pixels whose centre is inside, which analyse.py checks against its own count
  afterFix50=sum(abs(r['B']['mean']-r['C']['mean'])>50 for r in R))
bad=[(k,v,S[k]) for k,v in want.items() if S[k]!=v]
if (S['left']['median'],S['right']['median'])!=(med(True),med(False)): bad.append('medians')
md=open('README.md').read(); page=re.sub(r'<[^>]+>','',open('docs/index.html').read())
n=want['n']; o2=sum(abs(r['A']['mean']-r['B']['mean'])>50 for r in second)
for t in [f"20 | {want['off20']} of {n}",f"50 | {want['off50']} of {n}",f"100 | {want['off100']} of {n}",f"{med(True)} HU",f"{med(False)} HU",f"{want['minDiffers']} of {n}",f"{want['afterFix50']} of {n}",f"{o2} of {len(second)} over 50 HU"]:
    if t not in md: bad.append('README lacks: '+t)
for t in [f"On {n} radiologist",f"{o2} of {len(second)} over 50 HU",f"{len(json.load(open('study/data/results.json')))} outlines did not close"]:
    if t not in page.replace('\n',' '): bad.append('page lacks: '+t)
print(bad or 'every number agrees',want,med(True),med(False)); raise SystemExit(bool(bad))
