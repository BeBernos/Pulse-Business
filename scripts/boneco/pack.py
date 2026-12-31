import numpy as np,json,io,base64
from PIL import Image
from scipy import ndimage as nd
from skimage.measure import find_contours,approximate_polygon
K=json.load(open('r/keys.json')); out={}
def webp(a,q=82,**k):
    b=io.BytesIO(); Image.fromarray(a).save(b,'WEBP',quality=q,alpha_quality=80,method=6,**k); return 'data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode()
imgs={s:{w:np.array(Image.open(f'r/{w}-{s}.png').convert('RGBA')) for w in('body','lit','shell','id')} for s in('front','back')}
H,W=imgs['front']['body'].shape[:2]
al=np.maximum(imgs['front']['shell'][...,3],imgs['back']['shell'][...,3])>8; ys,xs=np.where(al); m=14
hw=max(W/2-xs.min(),xs.max()-W/2); x0,x1=int(W/2-hw-m),int(W/2+hw+m); y0,y1=ys.min()-m,ys.max()+m
print('box',x0,y0,x1-x0,y1-y0)
def path(cov,scale,minA,tol,sig):
    p=[]; c=np.pad(nd.gaussian_filter(cov.astype(float),sig),2)
    for q in find_contours(c,.5):
        q=q-2; a=abs(np.sum(q[:-1,0]*q[1:,1]-q[1:,0]*q[:-1,1]))/2
        if a<minA: continue
        q=approximate_polygon(q,tol)[:-1]
        if len(q)<4: continue
        q=q[:,::-1]*scale; mid=(q+np.roll(q,-1,0))/2
        f=lambda v:f'{v[0]:.1f} {v[1]:.1f}'
        p.append('M'+f(mid[-1])+''.join('Q'+f(q[i])+' '+f(mid[i]) for i in range(len(q)))+'Z')
    return ''.join(p)
for s,I in imgs.items():
    c=lambda a:a[y0:y1,x0:x1]
    r=np.round(I['id'][...,0]/8).astype(int)*(I['id'][...,3]>0); y4,x4=I['id'].shape[0]//H,None
    def cover(idx):
        a=(r==idx).astype('f4'); a=a[:H*4,:]; w4=a.shape[1]; pad=np.zeros((H*4,W*4),'f4'); pad[:,:min(w4,W*4)]=a[:,:W*4]; return pad.reshape(H,4,W,4).mean((1,3))
    o={'body':webp(c(I['body'])),'shell':webp(c(np.dstack([I['shell'][...,:3]*0+255,(I['shell'][...,0].astype(int)*I['shell'][...,3]//255).astype('u1')])),75),'m':{},'v':{}}
    lit=I['lit'][...,:3].astype('f4').mean(2)
    n=0
    for i,k in enumerate(K):
        if k in('osso','n_outros','n_tendao'): continue
        cv=cover(i+1); C=c(cv)
        lab,nn=nd.label(C>.4)
        if (C>.5).sum()<140: continue
        # tira farelos
        sz=np.bincount(lab.ravel()); keep=sz>=220; keep[0]=False; km=nd.binary_dilation(keep[lab],iterations=1); C=C*km
        yy,xx=np.where(C>.02); a,b,d,e=yy.min(),yy.max()+1,xx.min(),xx.max()+1
        g=c(lit)[a:b,d:e]; al_=(C[a:b,d:e]*255).astype('u1'); g=np.clip(g,0,255).astype('u1')
        u=webp(np.dstack([g,g,g,al_]),78); n+=len(u); o['m'][k]=[int(d),int(a),int(e-d),int(b-a),u]
        o['v'][k]=path(C,1,200,.9,2.2)
    neu=[cover(K.index(k)+1) for k in('n_outros','n_tendao','osso')]
    o['sil']=path((c(I['body'])[...,3]>100),1,300,.8,1.6)
    o['neu']=path(c(neu[0]),1,220,1,2.2)
    print(s,sorted(o['m']),len(o['body']),len(o['shell']),n,sum(map(len,o['v'].values()))+len(o['sil'])+len(o['neu'])); out[s]=o
out['w'],out['h']=int(x1-x0),int(y1-y0)
json.dump(out,open('assets.json','w'),separators=(',',':'))
