import glob,json,collections,xml.etree.ElementTree as ET
series={s['SeriesInstanceUID']:s for s in json.load(open('lidc.json'))}
ns='{http://www.nih.gov}'
out=[];seen=set()
for f in glob.glob('lidcxml/**/*.xml',recursive=True):
    r=ET.parse(f).getroot()
    if r.tag!=ns+'LidcReadMessage': continue
    su=r.find(f'{ns}ResponseHeader/{ns}SeriesInstanceUid').text.strip()
    if su not in series or su in seen: continue
    seen.add(su)
    for ri,rs in enumerate(r.findall(ns+'readingSession')):
        for n in rs.findall(ns+'unblindedReadNodule'):
            for roi in n.findall(ns+'roi'):
                if roi.find(ns+'inclusion').text.strip()!='TRUE': continue
                p=[(int(e.find(ns+'xCoord').text),int(e.find(ns+'yCoord').text)) for e in roi.findall(ns+'edgeMap')]
                if len(p)<4: continue
                out.append(dict(pid=series[su]['PatientID'],series=su,sop=roi.find(ns+'imageSOP_UID').text.strip(),reader=ri,nodule=n.find(ns+'noduleID').text.strip(),pts=p))
print(len(seen),'series',len(out),'contours',len({(o['series'],o['reader'],o['nodule']) for o in out}),'marks',len({o['sop'] for o in out}),'slices')
L=[len(o['pts']) for o in out]; L.sort(); print('median verts',L[len(L)//2])
closed=sum(o['pts'][0]==o['pts'][-1] for o in out); print('closed',closed)
json.dump(out,open('contours.json','w'))
