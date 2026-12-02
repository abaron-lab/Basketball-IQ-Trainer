"""Render CC0 candidates from Quaternius Universal Base Characters, Standard, August 2025.
https://quaternius.com/packs/universalbasecharacters.html
blender -b -Y -P tools/blender_candidates.py -- '/path/to/Base Characters/Godot - UE'
"""
from pathlib import Path
import bpy
import sys
from mathutils import Vector

src=Path(sys.argv[-1])
dest=Path(__file__).resolve().parents[1]/'shots/blender/kandidaten'
dest.mkdir(exist_ok=True,parents=True)
for path in sorted(src.glob('*FullBody.gltf')):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(path))
    for o in bpy.context.scene.objects:
        if o.name=='Icosphere':o.hide_render=True
    sc=bpy.context.scene
    sc.world=bpy.data.worlds.new('Studio');sc.world.color=(.5,.5,.5)
    sc.render.engine='CYCLES';sc.cycles.samples=10;sc.cycles.use_denoising=True
    sc.render.resolution_x=560;sc.render.resolution_y=480;sc.render.resolution_percentage=100
    def aim(o,p):
        o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
    bpy.ops.object.camera_add(location=(.65,-4,1.35))
    cam=bpy.context.object;sc.camera=cam;cam.data.type='ORTHO';cam.data.ortho_scale=2.28;aim(cam,(0,0,.94))
    bpy.ops.object.light_add(type='AREA',location=(-2,-3,4))
    light=bpy.context.object;light.data.energy=330;light.data.size=3;aim(light,(0,0,1))
    sc.render.filepath=str(dest/(path.stem+'.png'));bpy.ops.render.render(write_still=True)
