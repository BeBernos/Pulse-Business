import sys,os; sys.path.insert(0,os.path.dirname(__file__)); from body import *
side,what,res=sys.argv[1],sys.argv[2],int(sys.argv[3]); smp=int(sys.argv[4]) if len(sys.argv)>4 else 32
P=parts(); s=cam(side,res); sc=bpy.context.scene; sc.cycles.samples=smp
f=s  # -1 frente
def studio(key,rim,fill,rc=(1,1,1)):
    light('key',(-.9*-f*-1,f*2.2,2.6),(0,0,1.1),1.2,key); light('rl',(-1.5,-f*1.0,1.6),(0,0,1.0),.9,rim,rc); light('rr',(1.5,-f*1.0,1.6),(0,0,1.0),.9,rim,rc); light('top',(0,-f*.3,3.2),(0,0,1.2),.8,rim*.5,rc); world((.6,.65,.8),fill)
def skinmat(col,rough,shell):
    m=bpy.data.materials.new('sk'); n,l=N(m); p=n['Principled BSDF']; p.inputs['Base Color'].default_value=(*col,1); p.inputs['Roughness'].default_value=rough
    t=n.new('ShaderNodeBsdfTransparent'); mx=n.new('ShaderNodeMixShader'); l.new(endmask(n,l),mx.inputs[0]); l.new(t.outputs[0],mx.inputs[1]); l.new(p.outputs[0],mx.inputs[2]); l.new(mx.outputs[0],n['Material Output'].inputs[0]); return m
if what=='id':
    keys=sorted(k for k in P); 
    if side=='front': core(emit('core',(1,0,0)))
    build(P,lambda g:emit(g,((keys.index(g)+1)*8/255,0,0)))
    skin(None).data.materials.append(m:=bpy.data.materials.new('i')); n,l=N(m); e=n.new('ShaderNodeEmission'); e.inputs[0].default_value=(1,0,0,1); t=n.new('ShaderNodeBsdfTransparent'); mx=n.new('ShaderNodeMixShader'); q=n.new('ShaderNodeMath'); q.operation='GREATER_THAN'; q.inputs[1].default_value=.5; l.new(endmask(n,l),q.inputs[0]); l.new(q.outputs[0],mx.inputs[0]); l.new(t.outputs[0],mx.inputs[1]); l.new(e.outputs[0],mx.inputs[2]); l.new(mx.outputs[0],n['Material Output'].inputs[0])
    sc.cycles.samples=1; sc.cycles.use_denoising=False; sc.cycles.pixel_filter_type='BOX'; sc.cycles.filter_width=.01; sc.view_settings.view_transform='Raw'; sc.render.image_settings.color_mode='RGBA'
    import json; json.dump(keys,open('r/keys.json','w'))
elif what=='shell':
    m=bpy.data.materials.new('sh'); n,l=N(m); lw=n.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value=.5; e=n.new('ShaderNodeEmission'); pw=n.new('ShaderNodeMath'); pw.operation='POWER'; pw.inputs[1].default_value=2.2; l.new(lw.outputs['Facing'],pw.inputs[0]); l.new(pw.outputs[0],e.inputs['Strength']); l.new(e.outputs[0],n['Material Output'].inputs[0]); skin(m,False); sc.cycles.samples=8
elif what=='body':   # escuro: base dos modelos
    dark=(.17,.17,.2); mats={}
    def mf(g):
        if g=='osso': return muscle('osso',(.34,.33,.33),.55,0,.1)
        if g=='n_tendao': return muscle('t',(.3,.29,.3),.45,.1,.25)
        return muscle(g,dark,.42,.16,.4,.5)
    if side=='front': core(muscle('core',(.1,.1,.12),.6,0,0))
    build(P,mf); skin(skinmat((.11,.11,.135),.62,0)); studio(40,72,.13,(.86,.9,1))
elif what=='lit':    # claro: vira a cor acesa
    def mf(g): return muscle(g,(.8,.8,.8),.42,.22,.42,.4) if g!='osso' else muscle(g,(.3,.3,.3))
    if side=='front': core(muscle('core',(.1,.1,.12),.6,0,0))
    build(P,mf); skin(skinmat((.1,.1,.1),.5,0)); studio(46,60,.35)
shoot(os.path.abspath(f'r/{what}-{side}.png'))
