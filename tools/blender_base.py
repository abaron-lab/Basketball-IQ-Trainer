"""Rebind Quaternius Universal Base Characters Standard (Aug 2025, CC0 1.0).
https://quaternius.com/packs/universalbasecharacters.html
Only the distributed glTF character and its buffer enter Blender's importer.
"""
import json
import re
import tempfile
import zipfile
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector

def load_source(path):
    if path.suffix=='.zip':
        with zipfile.ZipFile(path) as archive,tempfile.TemporaryDirectory() as tmp:
            suffix='/Base Characters/Godot - UE/Superhero_Female_FullBody.gltf'
            name=next(n for n in archive.namelist() if n.endswith(suffix))
            # The new kit has its own materials. Import only the source geometry and rig.
            doc=json.loads(archive.read(name))
            for key in ('textures','samplers','images'):
                doc.pop(key,None)
            doc['materials']=[{'name':m.get('name','Basis')} for m in doc['materials']]
            (Path(tmp)/Path(name).name).write_text(json.dumps(doc))
            buffer=name[:-4]+'bin'
            (Path(tmp)/Path(buffer).name).write_bytes(archive.read(buffer))
            return load_source(Path(tmp)/Path(name).name)
    bpy.ops.import_scene.gltf(filepath=str(path),import_pack_images=False)
    objects=list(bpy.context.selected_objects)
    rig=next(o for o in objects if o.type=='ARMATURE')
    body=max((o for o in objects if o.type=='MESH'),key=lambda o:len(o.data.vertices))
    return rig,body


def name_map(name):
    trunk={'pelvis':'hips','spine_01':'spine.001','spine_02':'spine.002','spine_03':'spine.003','neck_01':'neck','Head':'head'}
    if name in trunk:
        return 'DEF-'+trunk[name]
    if not name.endswith(('_l','_r')):return None
    bone,side=name[:-2],'.'+name[-1].upper()
    limb={'clavicle':'shoulder','upperarm':'upper_arm','lowerarm':'forearm','hand':'hand',
          'thigh':'thigh','calf':'shin','foot':'foot','ball':'toe'}
    if bone in limb:return 'DEF-'+limb[bone]+side
    finger=re.fullmatch(r'(thumb|index|middle|ring|pinky)_0([123])',bone)
    if finger:
        return 'DEF-'+('' if finger[1]=='thumb' else 'f_')+finger[1]+'.0'+finger[2]+side


def rebind(skin,lod,asset,rig,original):
    source=original.copy();source.data=original.data.copy()
    bpy.context.collection.objects.link(source)
    source.modifiers.clear()
    bm=bmesh.new();bm.from_mesh(source.data)
    # Discard covered hips, feet and the source head before simplification.
    # Boundaries sit inside jersey, shorts and socks.
    inside=lambda v: (.243<v.co.z<.64 or 1.275<v.co.z<1.547)
    bmesh.ops.delete(bm,geom=[v for v in bm.verts if not inside(v)],context='VERTS')
    bmesh.ops.remove_doubles(bm,verts=bm.verts[:],dist=.00005)
    bm.to_mesh(source.data);bm.free()
    src=rig.data.bones
    mapping={b.name:name_map(b.name) for b in src}
    dest={n:asset.frames[i].translation for n,i in asset.names.items()}
    def blender(p):return Vector((p.x,-p.z,p.y))
    segments={}
    for b in src:
        mapped=mapping[b.name]
        if not mapped:continue
        child=next((c for c in b.children if mapping[c.name]),None)
        if b.name.startswith('hand_'):
            child=src['middle_01_'+b.name[-1]]
        origin=rig.matrix_world@b.head_local
        tip=rig.matrix_world@(child.head_local if child else b.tail_local)
        target=blender(dest[mapped])
        target_tip=blender(dest[mapping[child.name]]) if child else target+(tip-origin)
        axis=(tip-origin).normalized()
        target_axis=target_tip-target
        rotation=axis.rotation_difference(target_axis.normalized())
        width=.93 if b.name.startswith(('upperarm','lowerarm')) else .95
        segments[b.name]=(mapped,origin,axis,target,target_axis/(tip-origin).length,rotation,width)
    # Fingertips of the CC0 mesh are weighted to terminal leaf joints.
    # Our last phalanx carries the tip, using the same rest transform as its shaft.
    for b in src:
        if '_leaf_' in b.name and b.parent and b.parent.name in segments:
            segments[b.name]=segments[b.parent.name]
            mapping[b.name]=mapping[b.parent.name]
    for v in source.data.vertices:
        p=v.co.copy();total=0;point=Vector((0,0,0))
        for influence in v.groups:
            entry=segments.get(source.vertex_groups[influence.group].name)
            if not entry:continue
            _,origin,axis,target,slope,q,width=entry
            offset=p-origin;length=offset.dot(axis)
            point+=influence.weight*(target+slope*length+q@((offset-axis*length)*width))
            total+=influence.weight
        if total:v.co=point/total
        # Keep collar/chest skin inside the jersey, with a round upper shoulder.
        if abs(v.co.x)<.167 and 1.27<v.co.z<1.50:
            depth=.108 if v.co.z<1.425 else .108-(v.co.z-1.425)*.47
            limit=depth*max(.14,1-(v.co.x/.189)**2)**.5
            v.co.y=.021+max(-limit,min(limit,v.co.y-.021))
    # Collapse after rebind; Blender interpolates the original anatomical weights.
    dec=source.modifiers.new('Spielkamera','DECIMATE')
    source.data.calc_loop_triangles()
    dec.ratio=min(1,(970 if lod else 2740)/len(source.data.loop_triangles))
    dec.use_collapse_triangulate=True
    evaluated=source.evaluated_get(bpy.context.evaluated_depsgraph_get())
    mesh=evaluated.to_mesh(preserve_all_data_layers=True,depsgraph=bpy.context.evaluated_depsgraph_get())
    start=len(skin.v)
    for v in mesh.vertices:
        p=v.co
        w={}
        for influence in v.groups:
            mapped=mapping.get(source.vertex_groups[influence.group].name)
            if mapped and influence.weight>0:w[mapped]=w.get(mapped,0)+influence.weight
        if not w: raise ValueError((tuple(p),[(source.vertex_groups[i.group].name,i.weight) for i in v.groups]))
        top=sorted(w,key=w.get,reverse=True)[:4]
        total=sum(w[k] for k in top)
        skin.w.append({k:w[k]/total for k in top})
        skin.v.append(tuple(p));skin.uv.append((0,0));skin.color.append((1,1,1))
        x,y,z=p
        shoulder=max(0,1-abs(abs(x)-.19)/.17) if z>1.3 else 0
        arm=(w.get('DEF-upper_arm.L',0)+w.get('DEF-upper_arm.R',0)+w.get('DEF-forearm.L',0)+w.get('DEF-forearm.R',0))
        skin.delta.append((-.009*shoulder*(1 if x>0 else -1),-.075*(z-1.441)*arm,.075*(y-.065)*arm))
    mesh.calc_loop_triangles();skin.faces.extend(tuple(start+i for i in t.vertices) for t in mesh.loop_triangles)
    evaluated.to_mesh_clear()
    bpy.data.objects.remove(source,do_unlink=True)
