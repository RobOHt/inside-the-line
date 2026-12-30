"""Download the slices of the sample from TCIA (public, CC BY 3.0). usage: fetch.py sample.json dir"""
import json, sys, pathlib, urllib.request, concurrent.futures as cf, time
B='https://services.cancerimagingarchive.net/nbia-api/services/v1/getSingleImage?SeriesInstanceUID=%s&SOPInstanceUID=%s'
d=pathlib.Path(sys.argv[2]); d.mkdir(parents=True,exist_ok=True)
def get(c):
    f=d/(c['sop']+'.dcm')
    if f.exists(): return 0
    for k in range(4):
        try:
            b=urllib.request.urlopen(B%(c['series'],c['sop']),timeout=60).read()
            if b[128:132]!=b'DICM': raise ValueError('not DICOM')
            f.write_bytes(b); return len(b)
        except Exception as e: err=e; time.sleep(2*(k+1))
    print('FAILED',c['pid'],err); return 0
with cf.ThreadPoolExecutor(4) as ex: print(sum(ex.map(get,json.load(open(sys.argv[1]))))/1e6,'MB')
