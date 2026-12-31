import bpy,sys,glob,re,json
import numpy as np
src,out=sys.argv[1:3]
f=glob.glob(src+'/**/*.blend',recursive=True)[0]
bpy.ops.wm.open_mainfile(filepath=f,use_scripts=False)
MAP={
'peito_sup':['Clavicular head of pectoralis'],
'peito':['Sternocostal head of pect','(Abdominal part of pect'],
'delt_ant':['Clavicular part of deltoid muscle'],'delt_lat':['Acromial part of deltoid muscle'],'delt_post':['Scapular spinal part of deltoid muscle'],
'manguito':['Infraspinatus muscle','Teres minor muscle','Supraspinatus muscle'],
'dorsal':['Latissimus dorsi muscle','Teres major muscle'],
'costas_media':['Transverse part of trapezius','Ascending part of trapezius','Rhomboid'],
'trapezio_sup':['Descending part of trapezius'],
'lombar':['Iliocostalis lumborum','Longissimus thoracis','Multifidus lumborum','Spinalis thoracis'],
'biceps':['Long head of biceps brachii','Short head of biceps brachii'],
'braquial':['Brachialis muscle','Brachioradialis muscle'],
'triceps':['Lateral head of triceps','Long head of triceps','Medial head of triceps'],
'antebraco':['Extensor carpi','Extensor digitorum.','Extensor digiti minimi','Flexor carpi','Humeral head of','Ulnar head of','Humero-ulnar head','Radial head of','Palmaris longus','Superficial head of pronator','Deep head of pronator','Abductor pollicis longus','Extensor pollicis','Extensor indicis','Anconeus','Flexor digitorum profundus','Flexor pollicis longus','Supinator','Pronator quad'],
'abdomen':['Rectus abdominis muscle'],'obliquos':['External abdominal oblique'],
'gluteo':['Gluteus maximus'],'gluteo_medio':['Gluteus medius','Tensor fasciae latae'],
'quadriceps':['Rectus femoris','Vastus '],
'posterior':['Long head of biceps femoris','Short head of biceps femoris','Semitendinosus','Semimembranosus'],
'adutores':['Adductor longus','Adductor magnus','Adductor brevis','(Adductor min','Gracilis','Pectineus'],
'gastrocnemio':['Lateral head of gastro','Medial head of gastro'],'soleo':['Soleus muscle']}
def group(o):
    cs=[c.name for c in o.users_collection]; n=o.name
    if n[-2:] not in('.l','.r') and '4: Muscular system' in cs: return None
    if '4: Muscular system' in cs:
        for k,v in MAP.items():
            if any(n.startswith(x) for x in v): return k
        low=n.lower()
        if any(x in low for x in('fascia','bursa','sheath','septum','retinac','aponeur','platysma')) and 'tensor' not in low: return None
        if any(c in cs for c in('Bursae','Tendon sheaths')): return None
        return 'n_'+('tendao' if any(x in low for x in('tendon','tract','ligament')) else 'outros')
    if '1: Skeletal system' in cs: return 'osso'
    if '9: Regions of human body' in cs: return 'pele'
    return None
pick={}
for o in bpy.data.objects:
    if o.type!='MESH' or len(o.data.polygons)<8: continue
    g=group(o)
    if g: pick.setdefault(g,[]).append(o)
sc=bpy.data.scenes.new('x')
for os in pick.values():
    for o in os:
        sc.collection.objects.link(o); 
        o.hide_viewport=False
vl=sc.view_layers[0]; bpy.context.window.scene=sc
for os in pick.values():
    for o in os: o.hide_set(False,view_layer=vl)
dg=vl.depsgraph; dg.update()
data={}; names={}
for g,os in pick.items():
    for o in os:
        e=o.evaluated_get(dg); m=e.to_mesh()
        if not m or not len(m.polygons): continue
        v=np.empty(len(m.vertices)*3,'f'); m.vertices.foreach_get('co',v); v=v.reshape(-1,3)
        M=np.array(e.matrix_world); v=v@M[:3,:3].T+M[:3,3]
        m.calc_loop_triangles(); t=np.empty(len(m.loop_triangles)*3,'i'); m.loop_triangles.foreach_get('vertices',t); t=t.reshape(-1,3)
        if np.linalg.det(M[:3,:3])<0: t=t[:,::-1]
        k=f"{g}@{o.name}"; data[k+'@v']=v.astype('f4'); data[k+'@t']=t
        e.to_mesh_clear(); names.setdefault(g,[]).append((o.name,len(v),[round(float(x),2) for x in (*v.min(0),*v.max(0))]))
np.savez(out,**data)
for g,n in names.items(): print(g,len(n), n[:3])
