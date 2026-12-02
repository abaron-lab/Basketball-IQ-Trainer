"""blender -b -P tools/blender_preview.py -- [--reference] [--render] [--cpu]"""
import argparse
import math
import sys
import struct
import tempfile
import json
from pathlib import Path
import bpy
from mathutils import Vector
sys.path.insert(0,str(Path(__file__).resolve().parent))
from blender_retarget import ROOT, SOURCE, read_glb, reference
import subprocess

parser=argparse.ArgumentParser()
for flag in ('reference','render','cpu','quick'):
    parser.add_argument('--'+flag,action='store_true')
args=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
dest=ROOT/'shots/blender'
dest.mkdir(exist_ok=True,parents=True)
old=args.reference
data=subprocess.check_output(['git','cat-file','blob',SOURCE],cwd=ROOT) if old else (ROOT/'player.glb').read_bytes()
g,buf=read_glb(data)
def values(i):
    a=g['accessors'][i];v=g['bufferViews'][a['bufferView']]
    n={'SCALAR':1,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
    unpack=struct.Struct('<'+str(n)+{5126:'f',5123:'H',5121:'B',5122:'h',5120:'b'}[a['componentType']])
    off=v.get('byteOffset',0)+a.get('byteOffset',0)
    return [unpack.unpack_from(buf,off+j*v.get('byteStride',unpack.size)) for j in range(a['count'])]
def motion(g):
    return {a['name']:{(g['nodes'][c['target']['node']]['name'],c['target']['path']):(a['samplers'][c['sampler']]) for c in a['channels']} for a in g['animations']}
read_doc=g,buf
tracks=motion(g)
stats=dict(bytes=len(data),bones=[g['nodes'][i]['name'] for i in g['skins'][0]['joints']],clips={},triangles={})
for a,ch in tracks.items():
    duration=max(values(s['input'])[-1][0] for s in ch.values())
    ball=ch.get(('BALL','translation'))
    stats['clips'][a]=dict(seconds=duration,ball=list(zip(values(ball['input']),values(ball['output']))) if ball else [])
for m in g['meshes']:
    stats['triangles'][m['name']]=sum(g['accessors'][p['indices']]['count']//3 for p in m['primitives'])
if not old:
    # Compare every original sample after accessor remapping, including finger rotation and BALL.
    orig,ob=reference()
    others=motion(orig)
    assert tracks.keys()==others.keys()
    for name in tracks:
        g,buf=orig,ob
        expected_duration=max(values(s['input'])[-1][0] for s in others[name].values())
        g,buf=read_doc
        assert stats['clips'][name]['seconds']==expected_duration,name
        assert tracks[name].keys()==others[name].keys()
        for target,s in tracks[name].items():
            if name in ('shot','layup','layupM','pass','passO','catch') and target[1]=='rotation' and target[0].split('.')[0] in ('DEF-upper_arm','DEF-forearm','DEF-hand'):
                continue
            for field in ('input','output'):
                sample=values(s[field])
                g,buf=orig,ob
                assert sample==values(others[name][target][field]),(name,target)
                g,buf=read_doc
    parents=lambda d:{d['nodes'][c]['name']:n['name'] for n in d['nodes'] for c in n.get('children',[])}
    parent=parents(g);base=parents(orig)
    for i in orig['skins'][0]['joints']:
        n=orig['nodes'][i];new=g['nodes'][i]
        assert all(n.get(k)==new.get(k) for k in ('name','rotation','translation','scale'))
        assert parent[n['name']]==base[n['name']]
label='vorher' if old else 'nachher'
(dest/(label+'.json')).write_text(json.dumps(stats,indent=2))
print(label,len(data),stats['triangles'])
if args.render:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    with tempfile.TemporaryDirectory() as d:
        path=Path(d)/'character.glb';path.write_bytes(data)
        bpy.ops.import_scene.gltf(filepath=str(path))
    scene=bpy.context.scene
    scene.render.engine='CYCLES' if args.cpu else 'BLENDER_EEVEE'
    scene.cycles.samples=6
    scene.cycles.use_denoising=True
    scene.render.resolution_x=320;scene.render.resolution_y=368
    scene.render.resolution_percentage=100
    scene.world=bpy.data.worlds.new('Studio');scene.world.color=(.42,.45,.5)
    def aim(obj,where):
        obj.rotation_euler=(Vector(where)-obj.location).to_track_quat('-Z','Y').to_euler()
    for pos,power,size in [((-3,-4,5),380,4),((3,-1,3),170,3),((1,3,4),410,2)]:
        bpy.ops.object.light_add(type='AREA',location=pos)
        l=bpy.context.object;l.data.energy=power;l.data.shape='DISK';l.data.size=size;aim(l,(0,0,.8))
    bpy.ops.object.camera_add()
    cam=bpy.context.object;scene.camera=cam;cam.data.type='ORTHO';cam.data.ortho_scale=2.38
    bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.013))
    floor=bpy.data.materials.new('Studio floor');floor.diffuse_color=(.19,.25,.31,1);floor.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=floor.diffuse_color;bpy.context.object.data.materials.append(floor)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.122,segments=32,ring_count=16)
    prop=bpy.context.object;prop.name='Vorschau-Ball'
    leather=bpy.data.materials.new('Ballleder');leather.diffuse_color=(.78,.175,.038,1);leather.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=leather.diffuse_color;prop.data.materials.append(leather)
    rgba=lambda rgb:(*rgb,1)
    complexions=[(.75,.42,.26),(.43,.198,.107),(.235,.093,.052)]
    haircolors=[(.047,.023,.014),(.14,.059,.022),(.32,.171,.063)]
    mats=bpy.data.materials
    def surface(mat,color):
        bs=mat.node_tree.nodes.get('Principled BSDF');input=bs.inputs['Base Color']
        for l in list(input.links):mat.node_tree.links.remove(l)
        input.default_value=rgba(color);return bs
    if not old:
        # Use the same embedded face atlas, variant selection and trim mask as the game.
        m=mats['face'];nt=m.node_tree;image=next(n for n in nt.nodes if n.type=='TEX_IMAGE')
        bs=surface(m,complexions[0]);uv=nt.nodes.new('ShaderNodeTexCoord')
        mapping=nt.nodes.new('ShaderNodeVectorMath');mapping.operation='MULTIPLY_ADD'
        mapping.inputs[1].default_value=(.5,.5,1)
        nt.links.new(uv.outputs['UV'],mapping.inputs[0]);nt.links.new(mapping.outputs[0],image.inputs['Vector'])
        mix=nt.nodes.new('ShaderNodeMixRGB')
        nt.links.new(image.outputs['Alpha'],mix.inputs[0]);nt.links.new(image.outputs['Color'],mix.inputs[2])
        nt.links.new(mix.outputs[0],bs.inputs['Base Color'])
        for part,base,trim in [('jersey',(.92,.92,.89),(.032,.065,.13)),('shorts',(.029,.053,.105),(.95,.27,.055)),('shoe',(.75,.78,.8),(.061,.088,.12)),('sock',(.96,.93,.87),(.19,.27,.40)),('hair',haircolors[0],(.87,.26,.13))]:
            m=mats[part];bs=surface(m,base);nt=m.node_tree
            at=nt.nodes.new('ShaderNodeAttribute');at.attribute_name='Color'
            separate=nt.nodes.new('ShaderNodeSeparateXYZ')
            nt.links.new(nt.nodes.new('ShaderNodeTexCoord').outputs['UV'] if part=='hair' else at.outputs['Color'],separate.inputs[0])
            ramp=nt.nodes.new('ShaderNodeValToRGB');ramp.color_ramp.interpolation='EASE'
            ramp.color_ramp.elements[0].position=.35;ramp.color_ramp.elements[1].position=.92
            ramp.color_ramp.elements[0].color=rgba(base if part=='hair' else trim)
            ramp.color_ramp.elements[1].color=rgba(trim if part=='hair' else base)
            nt.links.new(separate.outputs[0],ramp.inputs[0]);nt.links.new(ramp.outputs[0],bs.inputs['Base Color'])
        # Place jersey number 12 on both panels, through the same rest UVs as jerseyNum.
        import numpy as np
        ink=bpy.data.images.new('Vorschaunummer',width=256,height=256,alpha=True)
        py,px=np.mgrid[:256,:256];u=(px+.5)/256;v=(py+.5)/256
        digit=(u-np.where(u>.5,.75,.25))/.17+.5;up=(v-.66)/.37+.5
        mask=np.zeros(digit.shape,dtype=bool)
        for x0,y0,x1,y1 in [(0.23,.22,.33,.79),(.47,.69,.76,.79),(.68,.47,.77,.78),
                              (.47,.46,.74,.54),(.45,.24,.53,.53),(.47,.22,.77,.30)]:
            mask|=(digit>x0)&(digit<x1)&(up>y0)&(up<y1)
        pix=np.zeros((256,256,4),dtype=np.float32);pix[mask]=(.67,.14,.026,1)
        ink.pixels.foreach_set(pix.ravel())
        m=mats['jersey'];nt=m.node_tree;bs=nt.nodes.get('Principled BSDF')
        old_color=bs.inputs['Base Color'].links[0].from_socket
        tex=nt.nodes.new('ShaderNodeTexImage');tex.image=ink
        paint=nt.nodes.new('ShaderNodeMixRGB')
        nt.links.new(old_color,paint.inputs[1]);nt.links.new(tex.outputs['Color'],paint.inputs[2])
        nt.links.new(tex.outputs['Alpha'],paint.inputs[0]);nt.links.new(paint.outputs[0],bs.inputs['Base Color'])
    def set_pose(name,phase):
        ac=bpy.data.actions[name]
        for o in (bpy.data.objects['Rig'],bpy.data.objects['BALL']):
            ad=o.animation_data
            if not ad:continue
            for tr in ad.nla_tracks:tr.mute=True
            ad.action=None
            slot=next((slot for slot in ac.slots if slot.identifier=='OB'+o.name),None)
            if slot:
                ad.action=ac;ad.action_slot=slot
        frame=phase*stats['clips'][name]['seconds']*scene.render.fps
        scene.frame_set(int(frame),subframe=frame-int(frame))
        bpy.context.view_layer.update()
        prop.hide_render=name not in ('layup','shot','dribble')
        prop.location=bpy.data.objects['BALL'].matrix_world.translation
        if name=='dribble':
            r=bpy.data.objects['Rig'];hand=r.pose.bones['DEF-f_middle.01.R']
            prop.location=r.matrix_world@hand.head+Vector((0,-.025,-.127))
    poses=[('idle',.3),('shot',.19),('layup',.27),('dribble',.32),('slide',.36),('sprint',.22)]
    for girl in range(1 if old or args.quick else 2):
        for style in range(1 if old or args.quick else 8):
            skin=(style+girl)%3
            if not old:
                surface(mats['skin'],complexions[skin])
                mix.inputs[1].default_value=rgba(complexions[skin]);mapping.inputs[2].default_value=(.5*(style%2),0 if girl else .5,0)
                for o in scene.objects:
                    if o.name.startswith(('Near_','Far_')):
                        o.hide_render=o.name.startswith('Far_') or ('Hair' in o.name and o.name!='Near_Hair'+str(style))
                        if o.data.shape_keys:o.data.shape_keys.key_blocks['girl'].value=girl
            for i,(name,phase) in enumerate(poses):
                set_pose(name,phase)
                for view in (range(3) if name=='idle' and not args.quick else [0]):
                    ang=[.24,2.1,3.55][view] if name=='idle' else [-.4,-.68,-.58,-.32,.52,-.72][i]
                    cam.location=(3*math.sin(ang),-3*math.cos(ang),1.25)
                    aim(cam,(0,0,.99))
                    scene.render.filepath=str(dest/f'{label}-{girl}-{style}-{name}-{view}.png')
                    bpy.ops.render.render(write_still=True)
