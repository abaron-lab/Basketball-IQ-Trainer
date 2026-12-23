"""Baut publikum.glb: sechs einfache Zuschauer für die Halle, abgeleitet aus der Fernstufe von player_neu.glb.

Aufruf vom Repository-Root:
    blender -b --factory-startup --python-exit-code 1 -P tools/blender_fans.py

Jede Figur ist ein einziges Netz mit rund 2.000 Dreiecken. Der rote Farbkanal nennt den Teil (PARTS), das Spiel färbt
ihn je Zuschauer ein. Die Haltungen (POSES) stehen als fertige Knochenmatrizen in den Extras der Szene, js/fans.js
rechnet sie beim Laden einmal aus. Es gibt also keine Animation und kein Skelett zur Laufzeit.
Maße in Metern, x = links der Figur, y = oben, z = vorn.
"""
import json
import math
import struct

import bmesh
import bpy
import numpy as np

SRC, OUT = 'player_neu.glb', 'publikum.glb'
PARTS = ['skin', 'shirt', 'sleeve', 'pants', 'shin', 'shoe', 'hair', 'eye']
# Frisur, Mädchenform, Gesichtsform
FANS = [(0, 0, 'formA'), (1, 0, 'formB'), (4, 0, 'formC'), (2, 1, 'formB'), (7, 1, 'formA'), (3, 1, 'formC')]
SEAT = .33  # Sitzhöhe über dem Boden vor der Bank
SLEEVE = .345  # Ärmelsaum (Abstand von der Körpermitte in der T-Haltung)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
RIG = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
K = RIG.scale.x
flip = lambda v: np.array([v[0], v[2], -v[1]])
HEAD = {b.name.replace('DEF-', ''): flip(b.head_local) * K for b in RIG.data.bones}
PARENT = {b.name.replace('DEF-', ''): b.parent and b.parent.name.replace('DEF-', '') for b in RIG.data.bones}
BONES = ['hips', 'spine.001', 'spine.002', 'spine.003', 'neck', 'head'] + [
    f'{b}.{s}' for s in 'LR' for b in ('shoulder', 'upper_arm', 'forearm', 'hand', 'thigh', 'shin', 'foot')]


def home(name):
    """Finger, Zehen und Haarknochen gehen in den nächsten erhaltenen Knochen auf."""
    name = name.replace('DEF-', '')
    while name not in BONES:
        name = PARENT.get(name) or 'hips'
    return BONES.index(name)


# ---------- Netze ----------
def part_object(source, key, keep, girl=0, form=None, ratio=1., puff=0., cuts=()):
    """Kopie eines Teils: Formen anwenden, an Ebenen sauber trennen, Flächen nach keep(Mitte, Farbe) wählen, vereinfachen."""
    o = bpy.data.objects[source].copy()
    o.data = o.data.copy()
    bpy.context.scene.collection.objects.link(o)
    me = o.data
    if me.shape_keys:
        kb = me.shape_keys.key_blocks
        base = np.array([v.co for v in kb[0].data])
        co = base.copy()
        for name, w in (('girl', girl), (form, .5)):
            if name and w and name in kb:
                co += w * (np.array([v.co for v in kb[name].data]) - base)
        o.shape_key_clear()
        me.vertices.foreach_set('co', co.ravel())
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0004)
    for co, no in cuts:
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no)
    layer = bm.loops.layers.color.active or bm.loops.layers.float_color.active
    drop = []
    for f in bm.faces:
        c = f.calc_center_median() * K
        colour = np.mean([l[layer][:3] for l in f.loops], axis=0) if layer else (1, 1, 1)
        if not keep(c.x, c.z, -c.y, colour):
            drop.append(f)
    bmesh.ops.delete(bm, geom=drop, context='FACES')
    bm.normal_update()
    if puff:
        for v in bm.verts:
            # Der Ärmel liegt an der Schulter an und steht erst am Oberarm ab
            k = min(1, max(0, (abs(v.co.x) * K - .15) / .05)) if key == 'sleeve' else 1
            v.co += v.normal * puff * k / K
    bm.to_mesh(me)
    bm.free()
    if ratio < 1:
        bpy.context.view_layer.objects.active = o
        for m in list(o.modifiers):
            o.modifiers.remove(m)
        m = o.modifiers.new('weniger', 'DECIMATE')
        m.ratio = ratio
        bpy.ops.object.modifier_apply(modifier=m.name)
    names = [home(g.name) for g in o.vertex_groups]
    P, J, W, F = [], [], [], []
    for v in o.data.vertices:
        w = {}
        for g in v.groups:
            w[names[g.group]] = w.get(names[g.group], 0) + g.weight
        top = sorted(w.items(), key=lambda q: -q[1])[:4] or [(BONES.index('head'), 1)]
        top += [(0, 0)] * (4 - len(top))
        s = sum(q[1] for q in top) or 1
        P.append(flip(v.co) * K)
        J.append([q[0] for q in top])
        W.append([q[1] / s for q in top])
    o.data.calc_loop_triangles()
    F = [list(t.vertices) for t in o.data.loop_triangles]
    bpy.data.objects.remove(o)
    return np.array(P), J, W, F, PARTS.index(key)


def fan(hair, girl, form):
    o = dict(girl=girl, form=form)
    arm = [((s * SLEEVE / K, 0, 0), (1, 0, 0)) for s in (-1, 1)]
    leg = [((0, 0, .62 / K), (0, 0, 1))]
    return [
        part_object('Far_jersey', 'shirt', lambda x, y, z, c: True, ratio=.24, girl=girl),
        part_object('Far_skin', 'sleeve', lambda x, y, z, c: .09 < abs(x) < SLEEVE and y > 1.1, ratio=.55, puff=.016, cuts=arm, **o),
        part_object('Far_skin', 'skin', lambda x, y, z, c: abs(x) > SLEEVE - .03 and y > 1.1, ratio=.42, cuts=arm, **o),
        part_object('Far_skin', 'skin', lambda x, y, z, c: abs(x) < .15 and y > 1.27, ratio=.6, **o),
        part_object('Far_shorts', 'pants', lambda x, y, z, c: True, ratio=.36, girl=girl),
        part_object('Far_skin', 'shin', lambda x, y, z, c: abs(x) < .3 and y < .62, ratio=.5, cuts=leg, **o),
        part_object('Far_sock', 'shin', lambda x, y, z, c: y > .13, ratio=.16),
        part_object('Far_shoe', 'shoe', lambda x, y, z, c: True, ratio=.25),
        part_object('Far_Head', 'skin', lambda x, y, z, c: c[2] >= .5, ratio=.30, **o),
        part_object('Far_Head', 'eye', lambda x, y, z, c: c[2] < .5, ratio=.5, puff=.0015, **o),
        part_object(f'Far_Hair{hair}', 'hair', lambda x, y, z, c: True, ratio=.42, puff=.007),
    ]


# ---------- Haltungen ----------
def turn(axis, a):
    x, y, z = axis
    c, s, t = math.cos(a), math.sin(a), 1 - math.cos(a)
    return np.array([[t*x*x+c, t*x*y-s*z, t*x*z+s*y], [t*x*y+s*z, t*y*y+c, t*y*z-s*x], [t*x*z-s*y, t*y*z+s*x, t*z*z+c]])


unit = lambda v: np.asarray(v, float) / (np.linalg.norm(v) or 1)
pitch = lambda a: turn((1, 0, 0), a)


def between(a, b):
    a, b = unit(a), unit(b)
    n = np.cross(a, b)
    s = np.linalg.norm(n)
    return turn(n / s, math.atan2(s, a @ b)) if s > 1e-6 else np.eye(3)


def knee(root, target, la, lb, pole):
    d = np.asarray(target, float) - root
    L = min(np.linalg.norm(d), (la + lb) * .999)
    d = unit(d)
    p = unit(pole - d * (np.asarray(pole) @ d))
    a = (la * la - lb * lb + L * L) / (2 * L)
    return root + d * a + p * math.sqrt(max(0, la * la - a * a)), root + d * L


def pose(hip, lean, hands, elbows=(1, -.4, -.5), bend=0., head=0., feet=.33, wide=.13, clav=0., tilt=0., palm=None):
    """hip: Höhe und Tiefe des Beckens. hands: Handgelenk links und rechts (x nach außen, y, z), gemessen vom Boden."""
    R, T = {}, {}

    def put(b, rot, at=None):
        a = PARENT[b]
        T[b] = np.asarray(at) if at is not None else T[a] + R[a] @ (HEAD[b] - HEAD[a])
        R[b] = rot
    put('hips', pitch(tilt), (0, hip[0], hip[1]))
    for i, b in enumerate(('spine.001', 'spine.002', 'spine.003')):
        put(b, pitch(tilt + (lean - tilt) * (i + 1) / 3 + bend * (i + 1) / 3))
    top = lean + bend
    put('neck', pitch(top * .6 + head * .5))
    put('head', pitch(top * .25 + head))
    for i, s in enumerate('LR'):
        q = 1 - 2 * i
        put(f'shoulder.{s}', turn((0, 0, 1), q * clav) @ R['spine.003'])
        hand = np.array(hands[i % len(hands)], float) * (q, 1, 1)
        up, lo, ha = (f'{b}.{s}' for b in ('upper_arm', 'forearm', 'hand'))
        la, lb = np.linalg.norm(HEAD[lo] - HEAD[up]), np.linalg.norm(HEAD[ha] - HEAD[lo])
        start = T[f'shoulder.{s}'] + R[f'shoulder.{s}'] @ (HEAD[up] - HEAD[f'shoulder.{s}'])
        el, wr = knee(start, hand, la, lb, np.array(elbows, float) * (q, 1, 1))
        put(up, between(HEAD[lo] - HEAD[up], el - start))
        fore = between(HEAD[ha] - HEAD[lo], wr - el)
        put(lo, fore)
        put(ha, fore if palm is None else between((q, 0, 0), np.array(palm, float) * (q, 1, 1)))
        th, sh, fo = (f'{b}.{s}' for b in ('thigh', 'shin', 'foot'))
        la, lb = np.linalg.norm(HEAD[sh] - HEAD[th]), np.linalg.norm(HEAD[fo] - HEAD[sh])
        start = T['hips'] + R['hips'] @ (HEAD[th] - HEAD['hips'])
        kn, an = knee(start, (q * wide, HEAD[fo][1], feet), la, lb, np.array((q * .12, .35, 1.)))
        put(th, between(HEAD[sh] - HEAD[th], kn - start))
        put(sh, between(HEAD[fo] - HEAD[sh], an - kn))
        put(fo, turn((0, 1, 0), q * .16))
    out = []
    for b in BONES:
        t = T[b] - R[b] @ HEAD[b]
        out += [round(float(v), 4) for r in range(3) for v in (*R[b][r], t[r])]
    return out


H0 = HEAD['hips'][1]
SIT = (SEAT + .085, 0)
POSES = {
    # sitzen: Hände auf den Oberschenkeln, nach vorn gestützt
    'sit': pose(SIT, .10, [(.15, .60, .27)], tilt=-.12),
    'sit2': pose(SIT, .34, [(.13, .61, .34), (.09, .62, .36)], head=-.12, tilt=.02, bend=.08),
    # klatschen im Sitzen
    'clapA': pose(SIT, .10, [(.135, .86, .33)], tilt=-.1, palm=(-.25, .75, .6)),
    'clapB': pose(SIT, .13, [(.040, .88, .35)], tilt=-.1, palm=(-.08, .8, .55)),
    # aufspringen und jubeln
    'rise': pose((.60, .16), .52, [(.24, .80, .50)], tilt=.35, head=-.25),
    'up': pose((H0 - .015, .30), -.02, [(.30, 1.76, .36)], elbows=(1, 0, -.3), clav=.38, head=-.10),
    'up2': pose((H0 - .05, .30), .06, [(.34, 1.58, .46)], elbows=(1, -.3, 0), clav=.25, head=-.06),
    # Kopf senken (nur die gegnerische Bank)
    'slump': pose(SIT, .50, [(.07, .52, .38)], tilt=.1, bend=.12, head=.32),
    # Trainer an der Bank
    'stand': pose((H0 - .01, 0), .03, [(.17, .98, .10), (.17, .98, .10)], elbows=(1, -.1, -.6), feet=0, wide=.12, palm=(-.8, -.3, .5)),
    'coachA': pose((H0 - .02, 0), .08, [(.135, 1.20, .33)], feet=0, wide=.12, palm=(-.25, .75, .6)),
    'coachB': pose((H0 - .02, 0), .08, [(.040, 1.22, .35)], feet=0, wide=.12, palm=(-.08, .8, .55)),
    'fist': pose((H0 - .05, 0), .05, [(.20, 1.56, .22), (.24, .98, .22)], elbows=(1, -.4, .3), feet=0, wide=.15),
}

# ---------- GLB schreiben ----------
blob, views, access, meshes = bytearray(), [], [], []


def add(a, kind, comp, norm=False, target=34962):
    while len(blob) % 4:
        blob.append(0)
    views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': a.nbytes, 'target': target})
    blob.extend(a.tobytes())
    e = {'bufferView': len(views) - 1, 'componentType': comp, 'count': len(a), 'type': kind}
    if norm:
        e['normalized'] = True
    if kind == 'VEC3':
        e |= {'min': a.min(0).tolist(), 'max': a.max(0).tolist()}
    access.append(e)
    return len(access) - 1


for n, spec in enumerate(FANS):
    P, J, W, C, F, off = [], [], [], [], [], 0
    for p, j, w, f, part in fan(*spec):
        P += list(p); J += j; W += w
        C += [[part, 0, 0, 255]] * len(p)
        F += [[i + off for i in t] for t in f]
        off += len(p)
    w8 = np.round(np.array(W) * 255).astype(int)
    w8[:, 0] += 255 - w8.sum(1)
    at = {'POSITION': add(np.array(P, 'f4'), 'VEC3', 5126), 'JOINTS_0': add(np.array(J, 'u1'), 'VEC4', 5121),
          'WEIGHTS_0': add(w8.astype('u1'), 'VEC4', 5121, True), 'COLOR_0': add(np.array(C, 'u1'), 'VEC4', 5121, True)}
    idx = np.array(F, 'u2').ravel()
    meshes.append({'name': f'Fan{n}', 'primitives': [{'attributes': at, 'indices': add(idx, 'SCALAR', 5123, target=34963)}]})
    print(f'Fan{n}: {len(F)} Dreiecke, {off} Punkte')
while len(blob) % 4:
    blob.append(0)
doc = {'asset': {'version': '2.0', 'generator': 'tools/blender_fans.py'}, 'scene': 0,
       'scenes': [{'nodes': list(range(len(FANS))), 'extras': {'poses': POSES, 'seat': SEAT}}],
       'nodes': [{'mesh': i, 'name': f'Fan{i}'} for i in range(len(FANS))], 'meshes': meshes,
       'accessors': access, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}]}
js = json.dumps(doc, separators=(',', ':')).encode()
js += b' ' * (-len(js) % 4)
with open(OUT, 'wb') as f:
    f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(blob)))
    f.write(struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(blob), b'BIN\0') + blob)
print(OUT, 28 + len(js) + len(blob), 'Bytes')
