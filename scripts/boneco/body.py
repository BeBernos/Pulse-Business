import sys,os; sys.path.insert(0,os.path.dirname(__file__)); from common import *
from scipy.spatial import cKDTree
from scipy.ndimage import binary_closing,binary_fill_holes
# ponto de inserção dos músculos em leque (as fibras convergem para ele)
FAN={'peito_sup':(.20,.0,1.30),'peito':(.20,.0,1.29),'dorsal':(.175,.03,1.36),'costas_media':(.17,.06,1.40),'trapezio_sup':(.17,.04,1.40),
'delt_ant':(.225,.03,1.24),'delt_lat':(.235,.03,1.23),'delt_post':(.225,.04,1.23),'gluteo':(.16,.03,.74),'gluteo_medio':(.15,.03,.82),'manguito':(.2,.03,1.36)}
INF={'peito':.007,'peito_sup':.007,'delt_ant':.006,'delt_lat':.008,'delt_post':.006,'biceps':.006,'triceps':.007,'braquial':.004,'antebraco':.0025,'quadriceps':.007,'posterior':.005,'gastrocnemio':.005,'gluteo':.006,'dorsal':.005,'trapezio_sup':.004,'costas_media':.003,'adutores':.003,'abdomen':.004,'gluteo_medio':.003,'obliquos':.002,'lombar':.006,'soleo':.002}
NEVER=('sphincter','pubo','coccyg','levator ani')
SKIP_OUT=('digiti','hallucis','digitorum brev','interossei','lumbrical','pollicis','opponens')
def normals(v,t):
    n=np.zeros_like(v); f=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]])
    for i in range(3): np.add.at(n,t[:,i],f)
    # média nos vértices coincidentes
    k=np.round(v,5); _,inv=np.unique(k,axis=0,return_inverse=True); inv=inv.ravel(); s=np.zeros((inv.max()+1,3)); np.add.at(s,inv,n); n=s[inv]
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9)
def grid(v,t,h=.002,cl=6):
    r=np.random.default_rng(0); a=[v[t].mean(1)]+[v[t]@w for w in [] ]
    P=np.concatenate([v[:,[0,2]],v[t].mean(1)[:,[0,2]]]); lo=P.min(0)-.03; g=np.zeros(np.ceil((P.max(0)+.03-lo)/h).astype(int),bool); g[tuple(((P-lo)/h).astype(int).T)]=1
    g=binary_fill_holes(binary_closing(g,iterations=cl)); return lambda p:(lambda q:np.where(((q>=0)&(q<np.array(g.shape))).all(1),g[tuple(np.clip(q,0,np.array(g.shape)-1).T)],False))(((p[:,[0,2]]-lo)/h).astype(int))
def parts(npz='parts.npz'):
    G=load(npz); P={}
    rect=np.concatenate([v for n,v,t in G['abdomen']]); off=0;ts=[]
    for n,v,t in G['abdomen']: ts.append(t+off); off+=len(v)
    inrect=grid(rect,np.concatenate(ts))
    for g,L in G.items():
        if g=='pele': continue
        for n,v,t in L:
            v=v.astype('f8'); low=n.lower(); sx=1 if v[:,0].mean()>=0 else -1
            if g=='osso' and (v[:,2].max()>1.47 or v[:,2].max()<.12 or (abs(v[:,0]).min()>.2 and v[:,2].max()<.9)): continue
            if g=='n_outros' and any(k in low for k in SKIP_OUT) and v[:,2].max()<.9 and (v[:,2].max()<.12 or abs(v[:,0]).min()>.2): continue
            if g=='n_outros' and v[:,2].min()>1.49: continue
            if any(k in low for k in NEVER): continue
            nr=normals(v,t)
            if g in INF: v=v+nr*INF[g]
            c=v[t].mean(1)
            def put(gg,tt):
                if len(tt): P.setdefault(gg,[]).append((n,v,tt,sx))
            vv=v
            if g=='obliquos':
                m=inrect(c)|((abs(c[:,0])<.02))
                put(g,t[~m]); v2=v.copy(); v2[:,1]+=.012; 
                P.setdefault('n_tendao',[]).append((n,v2,t[m&(c[:,1]<-.02)],sx)); continue
            if g=='dorsal' and n.startswith('Lat'):
                for s_ in (sx,):
                    v,t=cut(v,t,Vector((s_*.13,0,.082)).normalized(),(0,0,1.175)); v,t=cut(v,t,Vector((1,0,0)),(s_*.082,0,1))
                c=v[t].mean(1); lim=.082*np.clip((1.175-c[:,2])/.13,0,1); m=(abs(c[:,0])<lim)&(c[:,1]>0)
                put(g,t[~m]); continue
            put(g,t)
    # linha alba: fita entre os dois retos
    q=np.concatenate([v for n,v,t in G['abdomen']]); q=q[(abs(q[:,0])<.022)]; zs=np.linspace(.875,1.235,60); ys=[]
    for z in zs:
        k=q[abs(q[:,2]-z)<.012]; ys.append(np.percentile(k[:,1],25) if len(k) else np.nan)
    ys=np.array(ys); ok=~np.isnan(ys); ys=np.interp(zs,zs[ok],ys[ok]); ys=np.convolve(np.pad(ys,3,'edge'),np.ones(7)/7,'valid')
    v=np.array([[x,y+.002,z] for z,y in zip(zs,ys) for x in(-.017,.017)]); t=np.array([f for i in range(59) for f in((2*i,2*i+1,2*i+2),(2*i+1,2*i+3,2*i+2))])
    P.setdefault('n_tendao',[]).append(('alba',v,t,1))
    for L in P.values():
        for i,(n,v,t,sx) in enumerate(L): L[i]=(n,warp(v),t,sx)
    return P
def warp(v):
    v=v.copy(); z=v[:,2]; v[:,0]*=1+.085*np.exp(-((z-1.33)/.12)**2)-.03*np.exp(-((z-1.02)/.07)**2)*(abs(v[:,0])<.19); return v
def cut(v,t,no,co):
    import bmesh
    bm=bmesh.new(); vs=[bm.verts.new(x) for x in v]
    for f in t:
        try: bm.faces.new([vs[i] for i in f])
        except ValueError: pass
    bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=co,plane_no=no); bmesh.ops.triangulate(bm,faces=bm.faces[:]); bm.verts.index_update()
    V=np.array([x.co[:] for x in bm.verts]); T=np.array([[x.index for x in f.verts] for f in bm.faces]); bm.free(); return V,T
def fiber(g,v,sx,n):
    m=v*np.array([sx,1,1])
    if g in FAN:
        d=m-np.array(FAN[g]); r=np.linalg.norm(d,axis=1,keepdims=True)+1e-6
        return np.concatenate([d/r*13],1)+np.array([r[:,0]*2,r[:,0]*0,r[:,0]*0]).T
    if g=='obliquos': ax=np.array([-.55,0,-.83])
    else:
        c=m-m.mean(0); ax=np.linalg.svd(c[::max(1,len(c)//800)],full_matrices=False)[2][0]
    ax=ax/np.linalg.norm(ax); al=m@ax; per=m-np.outer(al,ax); return per*150+np.outer(al,ax)*7
def build(P,matf):
    obs={}
    for g,L in P.items():
        vs=[];ts=[];fs=[];o=0
        for n,v,t,sx in L: vs.append(v);ts.append(t+o);fs.append(fiber(g,v,sx,n));o+=len(v)
        ob=mesh(g,[(0,np.concatenate(vs),np.concatenate(ts))],matf(g)); m=ob.data
        a=m.attributes.new('fib','FLOAT_VECTOR','POINT'); a.data.foreach_set('vector',np.concatenate(fs).astype('f4').ravel())
        w=ob.modifiers.new('w','WELD'); w.merge_threshold=.0003
        obs[g]=ob
    return obs
def skin(mat,inset=True):
    d=np.load('skin.npz'); v=d['v'].astype('f8'); t=d['t']
    if inset:
        z=v[:,2]; ss=lambda x,a,b:(lambda q:q*q*(3-2*q))(np.clip((x-a)/(b-a),0,1)); hd=(abs(v[:,0])>.2)&(z<.95)
        k=np.where(z>1.4,.016*ss(z,1.57,1.49),np.where(hd,.005*ss(z,.82,.88),np.where(z<.3,.011*ss(z,.06,.12),0))); v=v-normals(v,t)*k[:,None]
    return mesh('skin',[(0,warp(v),t)],mat)
def core(mat):
    d=np.load('skin.npz'); v=d['v'].astype('f8'); t=d['t']; z=v[:,2]; k=np.where((z<.2)|(z>1.45)|((abs(v[:,0])>.19)&(z<.95)),.03,.024)
    m=(z[t]>.80).all(1)&(z[t]<.93).all(1)&(abs(v[t][:,:,0])<.11).all(1); k=np.full(len(v),.036); return mesh('core',[(0,warp(v-normals(v,t)*k[:,None]),t[m])],mat)
def N(m): m.use_nodes=True; return m.node_tree.nodes,m.node_tree.links
def ramp(n,l,src,pts):
    r=n.new('ShaderNodeValToRGB'); e=r.color_ramp.elements
    while len(e)<len(pts): e.new(.5)
    for x,(p,c) in zip(e,pts): x.position=p; x.color=(*c,1) if len(c)==3 else c
    l.new(src,r.inputs[0]); return r.outputs[0]
def muscle(name,col,rough=.5,bump=.35,var=.5,spec=.5,coat=0):
    m=bpy.data.materials.new(name); n,l=N(m); p=n['Principled BSDF']; p.inputs['Roughness'].default_value=rough; p.inputs['Specular IOR Level'].default_value=spec; p.inputs['Coat Weight'].default_value=coat
    a=n.new('ShaderNodeAttribute'); a.attribute_name='fib'; no=n.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=1.1; no.inputs['Detail'].default_value=3; l.new(a.outputs['Vector'],no.inputs['Vector'])
    c=ramp(n,l,no.outputs[0],[(.32,tuple(x*(1-var) for x in col)),(.62,col)]); l.new(c,p.inputs['Base Color'])
    b=n.new('ShaderNodeBump'); b.inputs['Strength'].default_value=bump; b.inputs['Distance'].default_value=.004; l.new(no.outputs[0],b.inputs['Height']); l.new(b.outputs[0],p.inputs['Normal']); return m
def endmask(n,l):
    # 1 na cabeça, mãos e pés; 0 no corpo, com transição suave
    g=n.new('ShaderNodeNewGeometry'); s=n.new('ShaderNodeSeparateXYZ'); l.new(g.outputs['Position'],s.inputs[0])
    def mr(sock,a,b):
        q=n.new('ShaderNodeMapRange'); q.interpolation_type='SMOOTHSTEP'; q.inputs[1].default_value=a;q.inputs[2].default_value=b; l.new(sock,q.inputs[0]); return q.outputs[0]
    def op(o,a,b):
        q=n.new('ShaderNodeMath'); q.operation=o
        for i,x in enumerate((a,b)):
            if x is None: continue
            if isinstance(x,(int,float)): q.inputs[i].default_value=x
            else: l.new(x,q.inputs[i])
        return q.outputs[0]
    ab=op('ABSOLUTE',s.outputs[0],None)
    head=mr(s.outputs[2],1.475,1.515); foot=mr(s.outputs[2],.125,.085); hand=op('MULTIPLY',mr(s.outputs[2],.885,.845),mr(ab,.2,.21))
    return op('MAXIMUM',op('MAXIMUM',head,foot),hand)
def light(name,loc,tgt,size,e,col=(1,1,1)):
    l=bpy.data.lights.new(name,'AREA'); l.size=size; l.energy=e; l.color=col; o=bpy.data.objects.new(name,l); o.location=loc; o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); bpy.context.scene.collection.objects.link(o)
def world(c,s):
    w=bpy.data.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True; b=w.node_tree.nodes['Background']; b.inputs[0].default_value=(*c,1); b.inputs[1].default_value=s
