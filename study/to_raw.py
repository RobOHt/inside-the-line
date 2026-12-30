"""DICOM slices of the sample -> little endian int16 HU files plus sample_meta.json. usage: to_raw.py sample.json dcmdir outdir"""
import json,sys,pathlib,numpy as np,pydicom,concurrent.futures as cf
S=json.load(open(sys.argv[1])); D=pathlib.Path(sys.argv[2]); O=pathlib.Path(sys.argv[3]); O.mkdir(parents=True,exist_ok=True)
def one(t):
    i,c=t; f=D/(c['sop']+'.dcm')
    if not f.exists(): return None
    d=pydicom.dcmread(f); a=d.pixel_array.astype(np.int32)*float(d.RescaleSlope)+float(d.RescaleIntercept)
    np.clip(np.round(a),-32768,32767).astype('<i2').tofile(O/f'{i}.i16')
    return dict(i=i,pid=c['pid'],series=c['series'],sop=c['sop'],reader=c['reader'],rows=int(d.Rows),cols=int(d.Columns),
      spacing=[float(x) for x in d.PixelSpacing],iop=[round(float(x)) for x in d.ImageOrientationPatient],pts=c['pts'])
with cf.ThreadPoolExecutor(8) as ex: m=[x for x in ex.map(one,enumerate(S)) if x]
json.dump(m,open(O/'meta.json','w')); print(len(m),{tuple(x['iop']) for x in m},{(x['rows'],x['cols']) for x in m})
