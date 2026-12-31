import bpy,math,sys
import numpy as np
from mathutils import Vector
def load(npz,skin_drop=()):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    d=np.load(npz); G={}
    for k in d.files:
        if not k.endswith('@v'): continue
        g,n=k[:-2].split('@',1)
        if n.startswith('Ascending part of trap'): g='trapezio_sup'
        elif n.startswith('Descending part of trap'): g='costas_media'
        elif n.startswith(('Serratus posterior inferior','Iliocostalis thoracis','Semispinalis thoracis','Multifidus thoracis')): g='lombar'
        G.setdefault(g,[]).append((n,d[k],d[k[:-2]+'@t']))
    return G
def mesh(name,parts,mat=None,smooth=True,sub=0):
    vs=[];ts=[];o=0
    for _,v,t in parts: vs.append(v);ts.append(t+o);o+=len(v)
    v=np.concatenate(vs);t=np.concatenate(ts)
    m=bpy.data.meshes.new(name); m.from_pydata(v.tolist(),[],t.tolist()); m.validate()
    if smooth: m.polygons.foreach_set('use_smooth',[True]*len(m.polygons))
    ob=bpy.data.objects.new(name,m); bpy.context.scene.collection.objects.link(ob)
    if mat: m.materials.append(mat)
    if sub:
        w=ob.modifiers.new('w','WELD'); w.merge_threshold=.0002
        s=ob.modifiers.new('s','SUBSURF'); s.levels=s.render_levels=sub
    return ob
def emit(name,rgb):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; n.clear()
    e=n.new('ShaderNodeEmission'); e.inputs[0].default_value=(*rgb,1); o=n.new('ShaderNodeOutputMaterial'); m.node_tree.links.new(e.outputs[0],o.inputs[0]); return m
def cam(side,res,H=1.86,W=.92,zc=.86):
    sc=bpy.context.scene; c=bpy.data.cameras.new('c'); c.type='ORTHO'; c.ortho_scale=H; ob=bpy.data.objects.new('c',c); sc.collection.objects.link(ob)
    s=-1 if side=='front' else 1
    ob.location=(0,s*4,zc); ob.rotation_euler=(math.pi/2,0,0 if side=='front' else math.pi)
    sc.camera=ob; r=sc.render; r.resolution_y=res; r.resolution_x=round(res*W/H); r.film_transparent=True
    r.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=32; sc.cycles.use_denoising=True
    r.image_settings.file_format='PNG'; r.image_settings.color_mode='RGBA'; sc.view_settings.view_transform='Standard'
    return s
def shoot(p): bpy.context.scene.render.filepath=p; bpy.ops.render.render(write_still=True)
