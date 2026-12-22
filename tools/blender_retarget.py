"""Lossless identity retarget. Mesh coordinates are Blender rest-world metres."""
import json
import bisect
import math
import struct
import subprocess
from pathlib import Path
from mathutils.geometry import closest_point_on_tri
from mathutils import Matrix, Vector, Quaternion

ROOT = Path(__file__).resolve().parents[1]
# Immutable, distributed animation source. Rebuilding never reads yesterday's output.
MODEL_SCALE = .91
SOURCE = 'c1f45da16d83dfb1f949407dc416ef654e58362e'


def read_glb(data):
    n = struct.unpack_from('<I', data, 12)[0]
    return json.loads(data[20:20+n]), data[28+n:]


def historic_glb():
    """Altes player.glb mit den fertigen Clips aus der Git-Historie (braucht einen vollständigen Checkout)."""
    try:
        return subprocess.check_output(['git', 'cat-file', 'blob', SOURCE], cwd=ROOT, stderr=subprocess.PIPE)
    except subprocess.CalledProcessError:
        raise SystemExit(f'Historisches player.glb ({SOURCE[:10]}) fehlt in der Git-Historie. '
                         'Flacher Checkout? Erst "git fetch --unshallow" ausführen, dann neu starten.')


def reference():
    return read_glb(historic_glb())


def rest_frames(doc):
    nodes = doc['nodes']
    result = {}
    def visit(i, parent):
        node = nodes[i]
        x, y, z, w = node.get('rotation', [0, 0, 0, 1])
        local = Matrix.LocRotScale(Vector(node.get('translation', (0, 0, 0))),
                                   Quaternion((w, x, y, z)), Vector(node.get('scale', (1, 1, 1))))
        result[i] = parent @ local
        for child in node.get('children', []):
            visit(child, result[i])
    for i in doc['scenes'][0]['nodes']:
        visit(i, Matrix.Identity(4))
    return result


class Player:
    def __init__(self):
        self.doc, data = reference()
        self.data = bytearray(data)
        g = self.doc
        self.frames = rest_frames(g)
        self.names = {n['name']: i for i, n in enumerate(g['nodes'])}
        self.rig = g['nodes'][self.names['Rig']]
        self.rig['children'].remove(self.names['Mannequin'])
        g['meshes'] = []
        self.free = self.names.pop('Mannequin')
        self.materials = {}
        g['materials'] = []
        self.joints = g['skins'][0]['joints']
        self.joint = {g['nodes'][j]['name']: i for i, j in enumerate(self.joints)}

    def view(self, data):
        self.data.extend(bytes(-len(self.data) % 4))
        v = dict(buffer=0, byteOffset=len(self.data), byteLength=len(data))
        self.doc['bufferViews'].append(v)
        self.data.extend(data)
        return len(self.doc['bufferViews']) - 1

    def attribute(self, rows, kind, component=5126, normalized=False, bounds=False):
        fmt = {5126:'f', 5123:'H', 5122:'h', 5121:'B', 5120:'b'}[component]
        pack = struct.Struct('<' + str(len(rows[0])) + fmt).pack
        a = dict(bufferView=self.view(b''.join(pack(*r) for r in rows)),
                 componentType=component, type=kind, count=len(rows))
        if normalized:
            a['normalized'] = True
        if bounds:
            a.update(min=list(map(min, zip(*rows))), max=list(map(max, zip(*rows))))
        self.doc['accessors'].append(a)
        return len(self.doc['accessors'])-1

    def add_hinge(self, name, xyz):
        if name in self.joint:
            return
        head = self.names['DEF-head']
        world = Matrix.Translation(Vector(xyz))
        local = self.frames[head].inverted() @ world
        t, q, _ = local.decompose()
        nodes = self.doc['nodes']
        i = len(nodes)
        nodes.append(dict(name=name, translation=list(t), rotation=[q.x,q.y,q.z,q.w]))
        nodes[head].setdefault('children', []).append(i)
        self.frames[i] = world
        self.joint[name] = len(self.joints)
        self.joints.append(i)

    def mesh(self, name, material, attrs, indices, morph=None):
        g = self.doc
        if material not in self.materials:
            self.materials[material] = len(g['materials'])
            g['materials'].append(dict(name=material,pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=.8)))
        p = dict(attributes=attrs, material=self.materials[material], indices=self.attribute([(i,) for i in indices], 'SCALAR',5123))
        mesh = dict(name=name, primitives=[p])
        if morph is not None:
            p['targets'] = [dict(POSITION=self.attribute(morph,'VEC3',bounds=True))]
            mesh.update(weights=[0],extras=dict(targetNames=['girl']))
        node = dict(name=name, mesh=len(g['meshes']), skin=0)
        g['meshes'].append(mesh)
        if self.free is None:
            i = len(g['nodes'])
            g['nodes'].append(node)
        else:
            i = self.free
            g['nodes'][i] = node
            self.free = None
        self.rig['children'].append(i)

    def fit_grips(self, surface, mesh):
        """Keep the original BALL and feet. Solve wrist clearance against the new palm."""
        g=self.doc
        # The source contains normalized signed-short quaternion tracks as well as float tracks.
        def samples(index):
            a=g['accessors'][index];v=g['bufferViews'][a['bufferView']]
            size={'VEC4':4,'VEC3':3,'SCALAR':1}[a['type']]
            fmt=struct.Struct('<'+str(size)+{5126:'f',5122:'h',5123:'H',5120:'b',5121:'B'}[a['componentType']])
            off=v.get('byteOffset',0)+a.get('byteOffset',0)
            rows=[fmt.unpack_from(self.data,off+i*v.get('byteStride',fmt.size)) for i in range(a['count'])]
            if a.get('normalized'):
                div={5122:32767,5123:65535,5120:127,5121:255}[a['componentType']]
                rows=[[max(-1,x/div) for x in row] for row in rows]
            return rows

        arms={}
        for side in ('L','R'):
            ids=[self.names['DEF-'+bone+'.'+side] for bone in ('upper_arm','forearm','hand')]
            hand='DEF-hand.'+side
            inv=self.frames[ids[2]].inverted()
            sites=[inv@Vector((v[0],v[2],-v[1])) for v in surface.v]
            palm=[tuple(sites[i] for i in t.vertices) for t in mesh.loop_triangles
                  if all(surface.w[i].get(hand,0)>.49 for i in t.vertices)]
            arms[side]=(ids,palm)
        nodes=g['nodes']
        parents={c:i for i,n in enumerate(nodes) for c in n.get('children',[])}
        quat=lambda q:Quaternion((q[3],*q[:3])).normalized()
        for clip in g['animations']:
            if clip['name'] not in ('shot','layup','layupM','pass','passO','catch'):
                continue
            tracks={}; samplers={}
            for c in clip['channels']:
                i=c['target']['node'];kind=c['target']['path'];s=clip['samplers'][c['sampler']]
                times=[r[0] for r in samples(s['input'])]
                rows=samples(s['output'])
                tracks[i,kind]=(times,[quat(r) if kind=='rotation' else Vector(r) for r in rows])
                samplers[i,kind]=s
            end=max(t[-1] for t,v in tracks.values())
            count=math.ceil(end*60)
            times=[min(j/60,end) for j in range(count+1)]
            def at(i,kind,t):
                if (i,kind) not in tracks:
                    return quat(nodes[i].get('rotation',(0,0,0,1))) if kind=='rotation' else Vector(nodes[i].get('translation',(0,0,0)))
                ts,vs=tracks[i,kind];k=bisect.bisect_right(ts,t)
                if k==0 or k==len(ts):
                    return vs[max(0,k-1)]
                f=(t-ts[k-1])/(ts[k]-ts[k-1])
                return vs[k-1].slerp(vs[k],f) if kind=='rotation' else vs[k-1].lerp(vs[k],f)
            result={i:[] for ids,_ in arms.values() for i in ids}
            for t in times:
                cache={}
                def world(i):
                    if i not in cache:
                        local=Matrix.LocRotScale(at(i,'translation',t),at(i,'rotation',t),None)
                        cache[i]=world(parents[i])@local if i in parents else local
                    return cache[i]
                center=world(self.names['BALL']).translation
                for ids,palm in arms.values():
                    up,lo,hand=ids
                    U,E,H=[world(i).translation for i in ids]
                    qu,qe,qh=[world(i).to_quaternion() for i in ids]
                    if (center-H).length<.36:
                        ball=world(hand).inverted()@center
                        near=min((closest_point_on_tri(ball,*tri) for tri in palm),key=lambda p:(p-ball).length_squared)
                        gap=(near-ball).length
                        push=max(0,.122/MODEL_SCALE+.001-gap)
                        if push>0:
                            target=H+qh@((near-ball).normalized()*push)
                            axis=(target-U).normalized()
                            l1=(E-U).length;l2=(H-E).length
                            reach=min((target-U).length,l1+l2-.00001)
                            along=(l1*l1-l2*l2+reach*reach)/(2*reach)
                            bend=E-U-axis*(E-U).dot(axis)
                            elbow=U+axis*along+bend.normalized()*math.sqrt(max(0,l1*l1-along*along))
                            qu=(E-U).rotation_difference(elbow-U)@qu
                            qe=(H-E).rotation_difference((U+axis*reach)-elbow)@qe
                    rotations=[world(parents[up]).to_quaternion().inverted()@qu,qu.inverted()@qe,qe.inverted()@qh]
                    for i,q in zip(ids,rotations):
                        q.normalize()
                        if result[i]:q.make_compatible(result[i][-1])
                        result[i].append(q)
            for i,rs in result.items():
                # Drop redundant interior keys (including constant passages).
                keep=[0]
                for k in range(1,len(rs)-1):
                    a=keep[-1];b=k+1
                    mid=rs[a].slerp(rs[b],(times[k]-times[a])/(times[b]-times[a]))
                    if abs(mid.dot(rs[k]))<.99999997:
                        keep.append(k)
                keep.append(len(rs)-1)
                s=samplers[i,'rotation']
                s['input']=self.attribute([(times[k],) for k in keep],'SCALAR',bounds=True)
                s['output']=self.attribute([(rs[k].x,rs[k].y,rs[k].z,rs[k].w) for k in keep],'VEC4')
    def save(self, path):
        g = self.doc
        matrices = [self.frames[i].inverted().transposed() for i in self.joints]
        g['skins'][0]['inverseBindMatrices'] = self.attribute([tuple(v for row in m for v in row) for m in matrices], 'MAT4')
        self.rig['scale'] = [MODEL_SCALE]*3
        # The source mesh is gone. Compact old accessors/views while keeping clip bytes intact.
        refs = [(s,k) for a in g['animations'] for s in a['samplers'] for k in ('input','output')]
        refs.append((g['skins'][0],'inverseBindMatrices'))
        for m in g['meshes']:
            for p in m['primitives']:
                refs.append((p,'indices'))
                for d in [p['attributes'], *p.get('targets',[])]:
                    refs.extend((d,k) for k in d)
        def compact(key, refs):
            ids = sorted({d[k] for d,k in refs})
            table = {old:new for new,old in enumerate(ids)}
            g[key] = [g[key][i] for i in ids]
            for d,k in refs:
                d[k] = table[d[k]]
        compact('accessors',refs)
        compact('bufferViews',[(a,'bufferView') for a in g['accessors']]+[(i,'bufferView') for i in g.get('images',[])])
        old = self.data
        self.data = bytearray()
        for v in g['bufferViews']:
            self.data.extend(bytes(-len(self.data)%4))
            off = v.get('byteOffset',0)
            v['byteOffset'] = len(self.data)
            self.data.extend(old[off:off+v['byteLength']])
        self.data.extend(bytes(-len(self.data)%4))
        g['buffers'] = [dict(byteLength=len(self.data))]
        j = json.dumps(g,separators=(',',':'),ensure_ascii=False).encode()
        j += b' '*(-len(j)%4)
        blob = struct.pack('<4sIIII',b'glTF',2,28+len(j)+len(self.data),len(j),0x4e4f534a)+j
        path.write_bytes(blob+struct.pack('<II',len(self.data),0x004e4942)+self.data)
