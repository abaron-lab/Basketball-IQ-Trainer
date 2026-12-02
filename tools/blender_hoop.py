"""Blender --background --python tools/blender_hoop.py -- ausgabe [vorschau]"""
import json
import math
import sys
import tempfile
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

args = sys.argv[sys.argv.index("--") + 1:]
out = Path(args[0]).resolve()
out.mkdir(parents=True, exist_ok=True)
shots = Path(args[1]).resolve() if len(args) > 1 else None
if shots:
    shots.mkdir(parents=True, exist_ok=True)


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name, color, rough=.7, alpha=1):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value = (*color, 1)
    p.inputs["Roughness"].default_value = rough
    p.inputs["Alpha"].default_value = alpha
    return m


def export(name):
    bpy.ops.export_scene.gltf(filepath=str(out / (name + ".glb")), export_yup=True,
                              export_attributes=True, export_animations=False)


def portrait(name, target, eye, width):
    if not shots:
        return
    scene = bpy.context.scene
    if '--cycles-preview' in args:
        scene.render.engine = 'CYCLES'
    else:
        scene.render.engine = 'BLENDER_EEVEE' if bpy.app.version >= (5, 0, 0) else 'BLENDER_EEVEE_NEXT'
    scene.cycles.samples = 8
    scene.world = bpy.data.worlds.new("Studio")
    scene.world.color = (.18, .19, .22)
    bpy.ops.object.camera_add(location=eye)
    cam = bpy.context.object
    cam.rotation_euler = (Vector(target)-cam.location).to_track_quat('-Z', 'Y').to_euler()
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = width
    scene.camera = cam
    for location, power, size in [((-3,-4,6),750,4), ((3,-1,4),420,3)]:
        bpy.ops.object.light_add(type='AREA', location=location)
        light = bpy.context.object
        light.rotation_euler = (Vector(target)-light.location).to_track_quat('-Z','Y').to_euler()
        light.data.energy, light.data.shape, light.data.size = power, 'DISK', size
    scene.render.resolution_x, scene.render.resolution_y = 600, 500
    scene.render.resolution_percentage = 100
    scene.render.filepath = str(shots / (name + '.png'))
    bpy.ops.render.render(write_still=True)
    for obj in list(scene.objects):
        if obj.type in ('LIGHT', 'CAMERA'):
            bpy.data.objects.remove(obj, do_unlink=True)


def bake_map(mat, name, rgb, normal=False):
    """Rasterize the procedural field directly into a packed Blender image."""
    h, w, _ = rgb.shape
    image = bpy.data.images.new(name, w, h, alpha=False)
    image.colorspace_settings.name = 'Non-Color' if normal else 'sRGB'
    rgba = np.ones((h, w, 4), dtype=np.float32)
    rgba[:,:,:3] = rgb
    image.pixels.foreach_set(rgba.ravel())
    with tempfile.TemporaryDirectory() as tmp:
        image.file_format = 'PNG' if normal else 'JPEG'
        image.filepath_raw = str(Path(tmp) / ('normal.png' if normal else 'leder.jpg'))
        image.save()
        image.pack()
    tree = mat.node_tree
    tex = tree.nodes.new('ShaderNodeTexImage')
    tex.image = image
    source = tex.outputs['Color']
    if normal:
        n = tree.nodes.new('ShaderNodeNormalMap')
        tree.links.new(source, n.inputs['Color'])
        source = n.outputs['Normal']
    tree.links.new(source, tree.nodes['Principled BSDF'].inputs['Normal' if normal else 'Base Color'])


def ball():
    clear()
    bpy.ops.mesh.primitive_uv_sphere_add(segments=36, ring_count=20)
    obj = bpy.context.object
    obj.name = 'Basketball'
    for face in obj.data.polygons:
        face.use_smooth = True
    mat = material('ball', (.55,.14,.025))
    obj.data.materials.append(mat)
    # Two great circles and two bowed side seams divide the surface into eight panels.
    v,u = (np.indices((512,512))+.5)/512
    phi, lat = 2*np.pi*u, np.pi*(v-.5)
    c = np.cos(lat)
    x,y,z = c*np.cos(phi),c*np.sin(phi),np.sin(lat)
    # Equator z=0 and the orthogonal great circle y=0. Each side seam
    # loops around one end of the y-axis, crossing the equator twice.
    # The standard side view is along x (horizontal coordinate y).
    width = .30 + .55*z*z
    side = abs(y) - width
    gradient = np.sqrt(np.maximum(.04,1+(1.10*z)**2-(abs(y)-1.10*z*z)**2))
    distance = np.minimum.reduce([abs(y),abs(z),abs(side)/gradient])
    ink = np.clip((distance-.017)/.010,0,1)
    # Periodic jittered leather pebbles, staggered across adjacent rows.
    rng = np.random.default_rng(42)
    rows, cols = 52, 104
    jitter = rng.uniform(-.12,.12,(rows,cols,2))
    row = (v*rows).astype(int)
    cell = u*cols+.5*(row%2)
    shift = jitter[row,cell.astype(int)%cols]
    dist2 = ((cell%1-.5-shift[:,:,0])**2 + ((v*rows)%1-.5-shift[:,:,1])**2)
    grain = np.maximum(0,1-dist2/.16)**2
    color = np.array([.145,.080,.045]) + ink[:,:,None]*np.array([.65,.32,.073])
    bake_map(mat,'Acht Lederfelder',color)
    height = .011*ink + .0022*ink*grain
    dx = (np.roll(height,-1,1)-np.roll(height,1,1))*512/(4*np.pi*np.maximum(c,.075))
    dy = np.gradient(height,axis=0)*512/np.pi
    n = np.stack((-dx,-dy,np.ones_like(dx)),axis=-1)
    n /= np.linalg.norm(n,axis=-1,keepdims=True)
    n = n.reshape(256,2,256,2,3).mean(axis=(1,3))
    normal = .5+.5*n/np.linalg.norm(n,axis=-1,keepdims=True)
    bake_map(mat,'Rillen und Lederkorn',np.round(normal*63)/63,True)
    export('ball')
    portrait('ball', (0,0,0), (1.7,-4,1.3), 2.55)


def group(name, location=(0,0,0)):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.location = location
    return obj


def box(parent, name, center, size, mat):
    bpy.ops.mesh.primitive_cube_add(size=1)
    obj = bpy.context.object
    obj.name, obj.parent, obj.location, obj.dimensions = name,parent,center,size
    obj.data.materials.append(mat)


def torus(parent, name, center, radius, wire, mat, segments, sides, angle=0):
    bpy.ops.mesh.primitive_torus_add(major_segments=segments,minor_segments=sides,
                                     major_radius=radius,minor_radius=wire)
    obj = bpy.context.object
    obj.name, obj.parent, obj.location = name,parent,center
    if angle:
        obj.rotation_euler = (math.pi/2,0,angle)
    obj.data.materials.append(mat)
    for face in obj.data.polygons:
        face.use_smooth = True


def hoop():
    clear()
    orange = material('rim',(.93,.122,.016),.4)
    white = material('frame',(.9,.91,.9))
    pad = material('pad',(.095,.145,.16))
    metal = material('metal',(.09,.11,.14),.44)
    glass = material('glass',(.74,.87,.94),.12,.24)
    rim = group('rim',(0,0,3.05))
    board, arm = group('board'), group('arm')
    torus(rim,'Ring',(0,0,0),.234,.009,orange,64,8)
    for i in range(12):
        a = i*math.tau/12
        torus(rim,'Öse',(.234*math.cos(a),.234*math.sin(a),-.010),.008,.0022,orange,10,5,a+math.pi/2)
    box(rim,'Flansch',(0,.30,-.003),(.14,.14,.036),orange)
    box(rim,'Platte',(0,.351,.012),(.16,.018,.105),orange)
    box(arm,'Ausleger',(0,1.95,3.55),(.2,3.1,.20),metal)
    box(board,'Scheibe',(0,.375,3.425),(1.8,.03,1.05),glass)
    for w,h,z,y,mat in [(1.8,1.05,3.425,.352,white),(.59,.43,3.285,.346,orange)]:
        t=.035
        for sign in (-1,1):
            box(board,'Querleiste',(0,y,z+sign*h/2),(w+t,.012,t),mat)
            box(board,'Längsleiste',(sign*w/2,y,z),(t,.012,h-t),mat)
    box(board,'Unterkantenschutz',(0,.375,2.86),(1.84,.086,.10),pad)
    # Batch static pieces of the same material under each movable root.
    for root in (board,rim):
        for mat in {part.data.materials[0] for part in root.children}:
            parts = [part for part in root.children if part.data.materials[0] == mat]
            if len(parts) > 1:
                bpy.ops.object.select_all(action='DESELECT')
                for part in parts:
                    part.select_set(True)
                bpy.context.view_layer.objects.active = parts[0]
                bpy.ops.object.join()
    export('hoop')


def net():
    clear()
    nodes, edges, verts, faces, bindings = [],[],[],[],[]
    for row in range(6):
        for i in range(12):
            a = (i + .5*(row%2))*math.tau/12
            radius = .234 - .103*math.sin(row/5*math.pi/2)
            # Die vorletzte Knotenreihe gibt beim Swish nach. Die offenen
            # Schnurenden darunter spreizen sich wieder auf 13,1 cm Radius.
            if row == 4:
                radius -= .018
            nodes.append(Vector((radius*math.cos(a),radius*math.sin(a),-.018-.42*row/5)))
    def ring(a,b,t,offsets):
        start = len(verts)
        for offset in offsets:
            verts.append(nodes[a].lerp(nodes[b],t)+offset)
            bindings.append((a,b,t))
        return start
    def connect(start,end,n):
        for j in range(n):
            k=(j+1)%n
            faces.append((start+j,start+k,end+k,end+j))
    for row in range(5):
        for i in range(12):
            a = row*12+i
            for j in (i,i+(-1 if row%2==0 else 1)):
                b = (row+1)*12+j%12
                direction = nodes[b]-nodes[a]
                edges.append((a,b,direction.length))
                axis = direction.normalized()
                x = axis.cross(Vector((0,0,1))).normalized()
                y = axis.cross(x)
                offsets = [.0025*(math.cos(k*math.tau/5)*x+math.sin(k*math.tau/5)*y) for k in range(5)]
                connect(ring(a,b,0,offsets),ring(a,b,1,offsets),5)
    for a in range(12,len(nodes)):
        belt = [Vector((.004*math.cos(i*math.tau/5),.004*math.sin(i*math.tau/5),0)) for i in range(5)]
        mid = ring(a,a,0,belt)
        bot = ring(a,a,0,[Vector((0,0,-.005))])
        top = ring(a,a,0,[Vector((0,0,.005))])
        for i in range(5):
            j = (i+1)%5
            faces.extend([(mid+i,mid+j,top),(mid+j,mid+i,bot)])
    mesh = bpy.data.meshes.new('Rautengeflecht')
    mesh.from_pydata(verts,[],faces)
    obj = bpy.data.objects.new('Netz',mesh)
    bpy.context.collection.objects.link(obj)
    mesh.materials.append(material('net',(.95,.94,.89),.96))
    for face in mesh.polygons:
        face.use_smooth = True
    for col,name in enumerate(('_NODEA','_NODEB','_T')):
        attr = mesh.attributes.new(name,'FLOAT','POINT')
        attr.data.foreach_set('value',[v[col] for v in bindings])
    # Offsets are implicit in POSITION minus the interpolated rest node.
    data = dict(nodes=[[v.x,v.z,-v.y] for v in nodes],fixed=list(range(12)),edges=edges)
    (out/'net_nodes.json').write_text(json.dumps(data,separators=(',',':'))+'\n')
    export('net')
    portrait('netz-ruhe',(0,0,-.21),(.8,-1.7,-.02),.67)


if __name__ == '__main__':
    ball()
    hoop()
    net()
    if shots:
        bpy.context.scene.objects['Netz'].location.z = 3.05
        bpy.ops.import_scene.gltf(filepath=str(out/'hoop.glb'))
        portrait('korb-vorn',(0,.2,3.28),(0,-5,3.48),2.35)
        portrait('korb-unten',(0,.2,3.19),(2,-3,1.85),2.5)
