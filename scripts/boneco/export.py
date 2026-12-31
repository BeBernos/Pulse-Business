# assets.json (pack.py) → arquivos do app: corpo, pele e um atlas com os músculos acesos por lado
import json,io,base64,sys
from PIL import Image
import numpy as np
A=json.load(open('assets.json')); D=sys.argv[1]; man={'w':A['w'],'h':A['h']}; paths={'w':A['w'],'h':A['h']}
im=lambda u:Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).convert('RGBA')
for s in('front','back'):
    o=A[s]; im(o['body']).save(f'{D}/{s}.webp',quality=80,alpha_quality=80,method=6); sk=im(o['shell']); sk.save(f'{D}/{s}-skin.webp',quality=60,alpha_quality=70,method=6)
    a=np.array(sk)[...,3]
    if s=='front':
        for n,z in dict(neck=1.465,shoulder=1.37,chest=1.29,arm=1.2,waist=1.07,fore=1.0,abd=1.0,hip=.86,thigh=.68,calf=.33).items():
            r=round((1.79-z)/1.86*1000-28); x=np.where(a[r]>25)[0]; sp=np.split(x,np.where(np.diff(x)>6)[0]+1); print(n,r,[(int(q[0]),int(q[-1])) for q in sp if len(q)>4])
    it=sorted(o['m'].items(),key=lambda k:-k[1][3]); W=A['w']; x=y=h=0; pos={}
    for k,(dx,dy,w,hh,u) in it:
        if x+w>W: x=0;y+=h+2;h=0
        pos[k]=[x,y,w,hh,dx,dy]; x+=w+2; h=max(h,hh)
    at=Image.new('RGBA',(W,y+h),(0,0,0,0))
    for k,(dx,dy,w,hh,u) in it: at.paste(im(u),pos[k][:2])
    at.save(f'{D}/{s}-muscles.webp',quality=78,alpha_quality=80,method=6); man[s]=pos; paths[s]={'body':o['sil'],'m':o['v']}; print(s,at.size)
json.dump(man,open(D+'/atlas.json','w'),separators=(',',':')); json.dump(paths,open(D+'/lines.json','w'),separators=(',',':'))
