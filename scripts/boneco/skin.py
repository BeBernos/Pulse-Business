# pele lisa (manequim) a partir das regiões do corpo: sem cabelo, pelos nem genitais
import numpy as np,sys
from scipy import ndimage as nd
from skimage.measure import marching_cubes
d=np.load('parts.npz'); rng=np.random.default_rng(0); P=[]
bad=('Hairs','Eyelashes','Pubic','Urogenital','Regions of human','Nail','Perionyx','Anal')
for k in d.files:
    if not k.startswith('pele@') or not k.endswith('@v'): continue
    n=k[5:-2]
    if any(b in n for b in bad): continue
    v=d[k];t=d[k[:-2]+'@t']; a,b,c=v[t[:,0]],v[t[:,1]],v[t[:,2]]
    A=np.linalg.norm(np.cross(b-a,c-a),axis=1)/2; m=max(50,int(A.sum()*1.2e6))
    i=rng.choice(len(t),m,p=A/A.sum()); r=rng.random((m,2)); f=r.sum(1)>1; r[f]=1-r[f]
    P.append(a[i]+(b-a)[i]*r[:,:1]+(c-a)[i]*r[:,1:])
# músculos dentro também contam (fecham buracos)
for k in d.files:
    if k.endswith('@v') and not k.startswith('pele@') and not k.startswith('osso@'): P.append(d[k])
P=np.concatenate(P); h=.0022; lo=P.min(0)-.03; sh=np.ceil((P.max(0)+.03-lo)/h).astype(int); V=np.zeros(sh,bool); q=((P-lo)/h).astype(int); V[tuple(q.T)]=1
# virilha: tampa simples
Z=lo[2]+h*np.arange(sh[2]); X=lo[0]+h*np.arange(sh[0])
C1=nd.binary_closing(V,iterations=2); C=nd.binary_closing(V,iterations=7); C2=nd.binary_closing(V,iterations=22)
hand=(Z[None,None,:]<.85)&(Z[None,None,:]>.6)&(abs(X)[:,None,None]>.19); C=np.where(hand,C1,C)
gro=(Z[None,None,:]<.92)&(Z[None,None,:]>.74)&(abs(X)[:,None,None]<.05)&((lo[1]+h*np.arange(sh[1]))[None,:,None]<.0); C=np.where(gro,C2,C); del C1,C2
pad=C
for ax in (2,1,0):  # preenche fatia a fatia
    M=np.moveaxis(pad,ax,0).copy()
    for i in range(M.shape[0]): M[i]=nd.binary_fill_holes(M[i])
    pad=np.moveaxis(M,0,ax)
pad=nd.binary_opening(pad,iterations=1)
l,n=nd.label(pad); s=np.bincount(l.ravel()); s[0]=0; pad=l==s.argmax()
f=nd.gaussian_filter(pad.astype('f4'),1.9)
v,t,_,_=marching_cubes(f,.45); v=v*h+lo+h/2
print(sh,len(v)); np.savez('skin.npz',v=v.astype('f4'),t=t[:,::-1].astype('i4'))
