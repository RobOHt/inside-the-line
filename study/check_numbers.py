"""Recount the four runs without the other scripts and compare with study.json, the README and the page."""
import json,re,statistics
def run(f): a=json.load(open(f'study/data/{f}.json')); return len(a),[r for r in a if 'error' not in r['A']]
off=lambda r,x='A',y='B':abs(r[x]['mean']-r[y]['mean'])
over=lambda R,h:sum(off(r)>h for r in R)
drawn,R=run('results'); _,R1=run('results-seed1'); _,L=run('results-low'); _,T=run('results-2x'); n=len(R)
mid=lambda r,k:statistics.fmean(p[k] for p in r['A']['points']); med=lambda v:round(sorted(v)[len(v)//2])
below,above=med([off(r) for r in R if mid(r,0)<mid(r,1)]),med([off(r) for r in R if mid(r,0)>=mid(r,1)])
lost=sum(r['U']['count']<.5*r['B']['count'] for r in T); after=sum(off(r,'B','C')>50 for r in R)
S=json.load(open('docs/study.json')); bad=[]
for k,v in dict(n=n,off20=over(R,20),off50=over(R,50),off100=over(R,100),below=below,above=above,afterFix50=after).items():
    if S[k]!=v: bad.append((k,v,S[k]))
md=re.sub(r'\s+',' ',open('README.md').read()); page=re.sub(r'\s+',' ',re.sub(r'<[^>]+>','',open('docs/index.html').read()))
def has(text,name,*ts):
    for t in ts:
        if t not in text: bad.append(f'{name} lacks: {t}')
z=lambda Q:f"{min(r['scale'] for r in Q):.1f}x to {max(r['scale'] for r in Q):.1f}x".replace('4.0x','4x')
both=[f"{over(L,50)} of {len(L)}",f"{over(R1,50)} of {len(R1)}",f"{lost} of {len(T)} lost more than half",z(R),z(L)]
has(page,'page',*both,f"On {n} radiologist",f"{drawn} outlines did not close")
has(md,'README',*both,*[f"{h} | {over(R,h)} of {n}" for h in (20,50,100)],f"below the diagonal | {below} HU",f"above it | {above} HU",f"{after} of {n}")
print(bad or 'every number agrees'); raise SystemExit(bool(bad))
