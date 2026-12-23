"""Figur für ?look=neu: anatomischer Körper auf dem vorhandenen Spielskelett.

Körper, Gesichter und Gewichte: MakeHuman-Basisnetz (Assets CC0, https://github.com/makehumancommunity/makehuman).
Kleidung, Haare und Schuhe entstehen hier. Skelett, Clips und Knotennamen kommen unverändert aus player.glb, deshalb
funktionieren Animation, IK und Spiellogik ohne Anpassung. Schreibt player_neu.glb.

blender -b --factory-startup --python-exit-code 1 -P tools/blender_build_neu.py -- ORDNER_MIT_MAKEHUMAN_DATEN
Benötigt dort: base.obj, default.mhskel, default_weights.mhw und die .target-Dateien aus targets/macrodetails (auch *-minweight)
bzw. expression/units/caucasian/mouth-corner-puller.target und eyes/{l,r}-eye-height2-incr.target.
"""
import json, struct, sys
from math import sin, cos, pi, sqrt, atan2, asin
from pathlib import Path
import bpy
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
sys.path.insert(0, str(Path(__file__).resolve().parent))
from blender_retarget import read_glb, rest_frames, ROOT, MODEL_SCALE
import proportions

SRC = Path(sys.argv[sys.argv.index('--') + 1])
TAU = 2 * pi
rng = np.random.default_rng(7)
clamp = lambda x, a=0., b=1.: min(b, max(a, x))
def smooth(a, b, x):
    t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t)

# ---------- Skelett aus player.glb (Meter, ohne MODEL_SCALE) ----------
doc, blob = read_glb((ROOT / 'player.glb').read_bytes())
frames = rest_frames(doc)
node = {n.get('name'): i for i, n in enumerate(doc['nodes'])}
joints = doc['skins'][0]['joints']
jointId = {doc['nodes'][j]['name']: k for k, j in enumerate(joints)}
rest = {n: np.array(frames[node[n]].translation) / MODEL_SCALE for n in jointId}

# ---------- MakeHuman ----------
verts, faces, group = [], {}, ''
for line in open(SRC / 'base.obj'):
    p = line.split()
    if not p: continue
    if p[0] == 'v': verts.append([float(x) for x in p[1:4]])
    elif p[0] == 'g': group = p[1]
    elif p[0] == 'f': faces.setdefault(group, []).append([int(x.split('/')[0]) - 1 for x in p[1:]])
BASE = np.array(verts); N = len(BASE)
def target(name):
    d = np.zeros((N, 3))
    for line in open(SRC / (name + '.target')):
        if line[0] != '#' and line.strip():
            a = line.split(); d[int(a[0])] = [float(x) for x in a[1:4]]
    return d
def person(gender, races, muscle, child=.20, lean=.36):      # lean: Anteil der schlanken Körperform
    v = BASE.copy()
    for age, w in (('child', child), ('young', 1 - child)):
        for race, k in races.items(): v += w * k * target(f'{race}-{gender}-{age}')
        for m, k in (('averagemuscle', 1 - muscle), ('maxmuscle', muscle)):
            for q, l in (('averageweight', 1 - lean), ('minweight', lean)): v += w * k * l * target(f'universal-{gender}-{age}-{m}-{q}')
    for s in 'lr': v += .75 * target(s + '-eye-height2-incr')     # Augen etwas weiter offen
    return v
skel = json.load(open(SRC / 'default.mhskel'))
mhw = json.load(open(SRC / 'default_weights.mhw'))['weights']
def bone(n):
    side = n[-2:] if n[-2:] in ('.L', '.R') else ''; b = n[:-2] if side else n
    if b in ('root', 'pelvis'): return 'DEF-hips'
    if b in ('spine05', 'spine04'): return 'DEF-spine.001'
    if b == 'spine03': return 'DEF-spine.002'
    if b in ('spine02', 'spine01', 'breast'): return 'DEF-spine.003'
    if b in ('clavicle', 'shoulder01'): return 'DEF-shoulder' + side
    for k, t in (('upperarm', 'upper_arm'), ('lowerarm', 'forearm'), ('wrist', 'hand'), ('metacarpal', 'hand'),
                 ('upperleg', 'thigh'), ('lowerleg', 'shin'), ('foot', 'foot'), ('toe', 'toe')):
        if b.startswith(k): return 'DEF-' + t + side
    if b.startswith('finger'):
        return 'DEF-' + {'1': 'thumb', '2': 'f_index', '3': 'f_middle', '4': 'f_ring', '5': 'f_pinky'}[b[6]] + '.0' + b[8] + side
    if b.startswith('neck'): return 'DEF-neck'
    return 'DEF-head'
W = {}
for n, rows in mhw.items():
    t = W.setdefault(bone(n), np.zeros(N))
    for i, w in rows: t[i] += w
LIMB = {}   # Zielknochen → (MakeHuman-Knochen am Anfang, am Ende, Zielgelenk am Ende)
for s in ('.L', '.R'):
    LIMB['DEF-upper_arm' + s] = ('upperarm01' + s, 'lowerarm01' + s, 'DEF-forearm' + s)
    LIMB['DEF-forearm' + s] = ('lowerarm01' + s, 'wrist' + s, 'DEF-hand' + s)
    LIMB['DEF-hand' + s] = ('wrist' + s, 'finger3-1' + s, 'DEF-f_middle.01' + s)
    LIMB['DEF-thigh' + s] = ('upperleg01' + s, 'lowerleg01' + s, 'DEF-shin' + s)
    LIMB['DEF-shin' + s] = ('lowerleg01' + s, 'foot' + s, 'DEF-foot' + s)
    for k, f in (('1', 'thumb'), ('2', 'f_index'), ('3', 'f_middle'), ('4', 'f_ring'), ('5', 'f_pinky')):
        for j in '123':
            LIMB[f'DEF-{f}.0{j}{s}'] = (f'finger{k}-{j}{s}', f'finger{k}-{int(j)+1}{s}' if j < '3' else None, f'DEF-{f}.0{int(j)+1}{s}' if j < '3' else None)
def athletic(P):
    """Muskelformen, die beim Umhängen auf das Spielskelett verloren gehen: Schulterkappe, Trapez, Oberarm, Unterarm, Wade."""
    P = P.copy(); x, y, z = P.T; ax = np.abs(x); sg = np.sign(x); hump = lambda v, m, w: np.exp(-((v - m) / w) ** 2)
    # Arme (Ruhepose waagerecht): radial um die Knochenachse, unten an der Achsel weniger
    dy, dz = y - rest['DEF-upper_arm.L'][1], z - rest['DEF-upper_arm.L'][2]; rad = np.maximum(np.hypot(dy, dz), 1e-4); on = (y > 1.33) & (y < 1.58)
    top = .5 + .5 * dy / rad; side = np.abs(dz) / rad
    grow = .017 * hump(ax, .235, .058) * (.25 + .75 * top) + .007 * hump(ax, .345, .062) * (.45 + .55 * side) + .006 * hump(ax, .535, .06)
    grow = np.where(on & (ax > .13), grow, 0); fade = np.clip((ax - .13) / .06, 0, 1)
    P[:, 1] += dy / rad * grow * fade; P[:, 2] += dz / rad * grow * fade
    # Trapez: weicher Anstieg von der Schulter zum Hals
    P[:, 1] += .016 * hump(ax, .098, .036) * np.clip((y - 1.455) / .03, 0, 1) * np.clip((1.57 - y) / .04, 0, 1) * np.clip((.03 - z) / .05, 0, 1)
    # Rumpf im Profil: Brustkorb vor, Schulterblätter zurück, Lendenwirbel leicht hohl
    core = np.clip((.20 - ax) / .05, 0, 1); front = np.clip((z + .01) / .05, 0, 1); back = np.clip((-.04 - z) / .05, 0, 1)
    P[:, 2] += core * (.012 * hump(y, 1.35, .075) * front - .010 * hump(y, 1.37, .07) * back + .010 * hump(y, 1.10, .07) * back)
    # Wade hinten und außen voller, darüber und darunter unverändert
    leg = ax < .3; c = sg * .089; q = hump(y, .405, .062) * leg * (y > .2) * (y < .6)
    P[:, 2] -= .011 * q * np.clip((-.005 - z) / .03, 0, 1); P[:, 0] += .005 * q * np.sign(x - c) * np.clip(np.abs(x - c) / .02, 0, 1)
    return P
HEADK = 1.07   # Kopf eine Spur größer: jugendlicher und auf dem Handy besser lesbar
def rebind(V):
    J = {k: V[v].mean(0) for k, v in skel['joints'].items()}
    U = .1156; ground = J['foot.L____head'][1] - rest['DEF-foot.L'][1] / U
    def trunk(P):
        y = P[:, 1] - ground
        hip = J['upperleg01.L____head'][1] - ground; sh = J['upperarm01.L____head'][1] - ground; nk = J['neck01____head'][1] - ground
        Y = np.interp(y, [0, hip, sh, nk], [0, .945, 1.447, 1.447 + (nk - sh) * U])
        top = y > nk; Y[top] = 1.447 + (nk - sh) * U + (y[top] - nk) * U
        out = np.stack([P[:, 0] * U, Y, P[:, 2] * U - .032], 1)
        k = 1 + (HEADK - 1) * np.clip((Y - 1.56) / .06, 0, 1)
        c = np.array([0, 1.57, -.005]); return c + (out - c) * k[:, None]
    tr = trunk(V); out = np.zeros((N, 3)); tot = np.zeros(N)
    for b, w in W.items():
        if b in LIMB:
            a0, a1, t1 = LIMB[b]
            o = J[a0 + '____head']; e = J[(a1 + '____head') if a1 else (a0 + '____tail')]
            do = rest[b]; ax = (e - o) / np.linalg.norm(e - o)
            if t1: de = rest[t1]
            else: de = do + (rest[b] - rest[b.replace('.03', '.02')]) * .8
            L = np.linalg.norm(e - o); slope = (de - do) / L
            q = np.array(Vector(ax).rotation_difference(Vector(de - do)).to_matrix())
            if 'hand' in b or 'f_' in b or 'thumb' in b:   # Handfläche nach unten drehen: Knöchelreihe auf die Skelett-Reihe legen
                s = b[-2:]
                row = J['finger2-1' + s + '____head'] - J['finger5-1' + s + '____head']
                want = rest['DEF-f_index.01' + s] - rest['DEF-f_pinky.01' + s]
                n = (de - do) / np.linalg.norm(de - do)
                r = q @ row; r -= n * r.dot(n); wnt = want - n * want.dot(n)
                if 'thumb' not in b:
                    ang = atan2(n.dot(np.cross(r, wnt)), r.dot(wnt))
                    q = np.array(Matrix.Rotation(ang, 3, Vector(n))) @ q
            elif 'arm' in b:  # Elle dreht zur Hälfte mit
                s = b[-2:]
                if 'fore' in b:
                    row = J['finger2-1' + s + '____head'] - J['finger5-1' + s + '____head']
                    want = rest['DEF-f_index.01' + s] - rest['DEF-f_pinky.01' + s]
                    n = (de - do) / np.linalg.norm(de - do); r = q @ row; r -= n * r.dot(n); wnt = want - n * want.dot(n)
                    ang = atan2(n.dot(np.cross(r, wnt)), r.dot(wnt))
                    along = np.clip((V - o) @ ax / L, 0, 1)
                    off = V - o - ((V - o) @ ax)[:, None] * ax; P = off @ q.T * U
                    A = ang * along; c, sn = np.cos(A)[:, None], np.sin(A)[:, None]
                    P = P * c + np.cross(n, P) * sn + n * (P @ n)[:, None] * (1 - c)
                    out += w[:, None] * (do + ((V - o) @ ax)[:, None] * slope + P); tot += w; continue
            l = (V - o) @ ax; off = V - o - l[:, None] * ax
            P = do + l[:, None] * slope + off @ q.T * U
        else: P = tr
        out += w[:, None] * P; tot += w
    rest_ = tot < 1e-6; out[rest_] = tr[rest_]; tot[rest_] = 1; out /= tot[:, None]
    # schlanker, jugendlicher Hals
    y = out[:, 1]; ax = np.interp(y, [1.49, 1.63], [-.035, -.012]); d = np.hypot(out[:, 0], out[:, 2] - ax)
    k = np.clip((y - 1.49) / .045, 0, 1) * np.clip((1.655 - y) / .05, 0, 1) * np.clip((.088 - d) / .02, 0, 1); k = 1 - .03 * k * k * (3 - 2 * k)
    out[:, 0] *= k; out[:, 2] = ax + (out[:, 2] - ax) * k
    return athletic(out), tr
MUSCLE = .86
mix = dict(african=.34, asian=.33, caucasian=.33)
body, trunkBody = rebind(person('male', mix, MUSCLE))
def delta(V): return rebind(V)[0] - body
girl = delta(person('female', mix, .5))
formA = delta(person('male', dict(african=1), MUSCLE)); formB = delta(person('male', dict(asian=1), MUSCLE)); formC = delta(person('male', dict(caucasian=1), MUSCLE))
for d_ in (formA, formB, formC): d_ *= np.clip((body[:, 1] - 1.50) / .07, 0, 1)[:, None]    # Gesichtsformen nur am Kopf, Trikot und Schultern passen immer
smile = target('mouth-corner-puller') * .1156 * HEADK * .8

# ---------- Netz-Helfer ----------
class Mesh:
    """Sammelt Punkte mit allen Attributen; Reihenfolge der Morphs: girl, formA, formB, formC, smile."""
    MORPH = ['girl', 'formA', 'formB', 'formC', 'smile']
    def __init__(s): s.v, s.f, s.w, s.uv, s.c, s.m, s.n = [], [], [], [], [], [], []
    def add(s, p, w, uv=(0, 0), c=(1, 1, 1), m=None):
        s.v.append(np.asarray(p, float)); s.w.append({w: 1.} if isinstance(w, str) else w); s.uv.append(uv); s.c.append(list(c))
        s.m.append(m if m is not None else np.zeros((5, 3))); return len(s.v) - 1
    def tube(s, n, rows, close=True):
        """rows: Funktion je Ring → n Tupel (p,w,uv,c,m)"""
        start = len(s.v)
        for r in rows:
            for q in r: s.add(*q)
        k = len(rows)
        for j in range(k - 1):
            for i in range(n):
                a = start + j * n + i; b = start + j * n + (i + 1) % n
                s.f += [(a, b, b + n), (a, b + n, a + n)]
        if close:
            for j, flip in ((0, True), (k - 1, False)):
                o = start + j * n
                s.f += [((o, o + i + 1, o + i) if flip else (o, o + i, o + i + 1)) for i in range(1, n - 1)]
    def normals(s):
        P = np.array(s.v); F = np.array(s.f)
        fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); n = np.zeros_like(P)
        for k in range(3): np.add.at(n, F[:, k], fn)
        # Nähte: Punkte am selben Ort teilen sich die Normale
        key = {}
        for i, p in enumerate(np.round(P, 5)): key.setdefault(tuple(p), []).append(i)
        for g in key.values():
            if len(g) > 1: n[g] = n[g].sum(0)
        s.n = list(n / np.maximum(np.linalg.norm(n, axis=1), 1e-12)[:, None])
def calm(m, rounds, k=.6, ao=True):
    """Normalen und Verdeckung über die Nachbarn beruhigen: große, klare Schattenformen statt kleiner Zacken."""
    P = np.array(m.v); _, g = np.unique(np.round(P, 5), axis=0, return_inverse=True); g = g.ravel(); n_ = g.max() + 1
    F = g[np.array(m.f)]; E = np.unique(np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1), axis=0); E = E[E[:, 0] != E[:, 1]]
    X = np.zeros((n_, 4)); c = np.zeros(n_); src = np.column_stack([np.array(m.n), [q[1] for q in m.c]]); np.add.at(X, g, src); np.add.at(c, g, 1); X /= c[:, None]
    for _ in range(rounds):
        Y = np.zeros_like(X); c = np.zeros(n_)
        for a, b in ((0, 1), (1, 0)): np.add.at(Y, E[:, a], X[E[:, b]]); np.add.at(c, E[:, a], 1)
        X = X * (1 - k) + k * Y / np.maximum(c, 1)[:, None]
    X[:, :3] /= np.maximum(np.linalg.norm(X[:, :3], axis=1), 1e-9)[:, None]
    m.n = list(X[g, :3])
    if ao:
        for i, q in enumerate(m.c): q[1] = float(X[g[i], 3])
def tree(v, f): return BVHTree.FromPolygons([Vector(p) for p in v], [tuple(map(int, t)) for t in f], all_triangles=False)
def tris(fs): return [t for f in fs for t in ([f] if len(f) == 3 else [(f[0], f[1], f[2]), (f[0], f[2], f[3])])]
def reduce(m, count, keep=None):
    """Vereinfachen; alle Attribute kommen danach vom nächsten Punkt der Vorlage."""
    use = sorted({i for f in m.f for i in f})
    if len(use) < len(m.v):
        q = {i: k for k, i in enumerate(use)}; c = Mesh(); c.hard = m.hard
        for k in ('v', 'w', 'uv', 'c', 'm', 'n'): setattr(c, k, [getattr(m, k)[i] for i in use])
        c.f = [tuple(q[i] for i in f) for f in m.f]; m = c
    if len(m.f) <= count: return m
    me = bpy.data.meshes.new('t'); me.from_pydata([tuple(p) for p in m.v], [], [tuple(map(int, f)) for f in m.f])
    o = bpy.data.objects.new('t', me); bpy.context.collection.objects.link(o)
    d = o.modifiers.new('d', 'DECIMATE'); d.ratio = count / len(m.f); d.use_collapse_triangulate = True
    if keep is not None:
        g = o.vertex_groups.new(name='k')
        for i, k in enumerate(keep): g.add([i], float(k), 'REPLACE')
        d.vertex_group = 'k'; d.vertex_group_factor = 4.; d.invert_vertex_group = True
    ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); em = ev.to_mesh(); em.calc_loop_triangles()
    P = [tuple(v.co) for v in em.vertices]; F = [tuple(t.vertices) for t in em.loop_triangles]; ev.to_mesh_clear(); bpy.data.objects.remove(o)
    bv = tree(m.v, m.f); r = Mesh()
    for p in P:
        loc, _, fi, _ = bv.find_nearest(Vector(p)); t = m.f[fi]; A, B, C = (m.v[i] for i in t); q = np.array(loc)
        v0, v1, v2 = B - A, C - A, q - A; d00, d01, d11, d20, d21 = v0 @ v0, v0 @ v1, v1 @ v1, v2 @ v0, v2 @ v1; de = d00 * d11 - d01 * d01 or 1e-12
        b1 = (d11 * d20 - d01 * d21) / de; b2 = (d00 * d21 - d01 * d20) / de; k = np.clip([1 - b1 - b2, b1, b2], 0, 1); k /= k.sum()
        w = {}
        for x, i in zip(k, t):
            for b, y in m.w[i].items(): w[b] = w.get(b, 0) + x * y
        near = t[int(np.argmax(k))]
        r.add(p, w, m.uv[near] if m.hard else tuple(sum(x * np.array(m.uv[i]) for x, i in zip(k, t))), sum(x * np.array(m.c[i]) for x, i in zip(k, t)), sum(x * m.m[i] for x, i in zip(k, t)))
        r.n.append(sum(x * m.n[i] for x, i in zip(k, t)))
    r.f = F; r.hard = m.hard; return r
Mesh.hard = False

# ---------- Körper ----------
WN = list(W); WM = np.stack([W[b] for b in WN], 1); WM /= np.maximum(WM.sum(1), 1e-9)[:, None]
bodyF = tris(faces['body']); BF = np.array(bodyF)
bodyTree = tree(body, bodyF)
fn = np.cross(body[BF[:, 1]] - body[BF[:, 0]], body[BF[:, 2]] - body[BF[:, 0]]); bodyN = np.zeros((N, 3))
for k in range(3): np.add.at(bodyN, BF[:, k], fn)
bodyN /= np.maximum(np.linalg.norm(bodyN, axis=1), 1e-12)[:, None]
def neckW(y): # weicher Übergang Rumpf → Hals → Kopf nach Höhe
    a = smooth(1.485, 1.535, y); b = smooth(1.56, 1.635, y); w = {'DEF-spine.003': 1 - a, 'DEF-neck': a * (1 - b), 'DEF-head': b}; return {k: v for k, v in w.items() if v > .01}
eyeL, eyeR = (np.array(sorted({i for f in faces[g] for i in f})) for g in ('helper-l-eye', 'helper-r-eye'))
eyeC = {s: body[i].mean(0) for s, i in ((1, eyeL), (-1, eyeR))}
EYE = eyeC[1]; eyeRad = float(np.linalg.norm(body[eyeL] - EYE, axis=1).mean())
top = body[np.unique(BF)][:, 1].max()
print('Auge', EYE.round(3), 'Radius', round(eyeRad, 4), 'Scheitel', round(top, 3))
FACE_X, FACE_Y0, FACE_H = .22, EYE[1] - .125, .25     # Ausschnitt der Gesichtsmalerei (frontal projiziert)
def faceUV(p): return (.5 + p[0] / FACE_X, 1 - (p[1] - FACE_Y0) / FACE_H + max(0, .035 - p[2]) * 9)   # nach hinten stetig aus dem Bild heraus, sonst Risse
# Eine Gewichtstabelle für Haut UND Trikot: Beide bewegen sich dadurch gemeinsam, an Achseln und Hals entsteht keine Lücke.
WS = WM.copy()
for i in range(N):
    y = body[i][1]
    if y < 1.45 or y > 1.75: continue
    arm = sum(WM[i, k] for k, b in enumerate(WN) if any(x in b for x in ('arm', 'hand', 'f_', 'thumb', 'shoulder')))
    t = smooth(1.45, 1.51, y) * (1 - smooth(.04, .45, arm)); nw = neckW(y); WS[i] = WS[i] * (1 - t) + t * np.array([nw.get(b, 0) for b in WN])
def toW(r):
    r = np.maximum(r, 0); o = np.argsort(-r)[:4]; w = {WN[k]: float(r[k]) for k in o if r[k] > .01}; q = sum(w.values()); return {b: v / q for b, v in w.items()} if w else {'DEF-head': 1.}
def part(sel, W_=None, uv=None):
    m = Mesh(); ids = {}
    for f in bodyF:
        if not all(sel[i] for i in f): continue
        t = []
        for i in f:
            if i not in ids:
                p = body[i] - bodyN[i] * inset[i]; w = toW(WS[i])
                ids[i] = m.add(p, w, uv(p, bodyN[i]) if uv else (0, 0), (1, 1, 1), np.stack([girl[i], formA[i], formB[i], formC[i], smile[i]])); m.n.append(bodyN[i])
            t.append(ids[i])
        m.f.append(tuple(t))
    return m
def cutNeck(p):     # über 1,535 m läuft der Ausschnitt senkrecht weiter, sonst zählte der Nacken als Stoff
    b = smooth(-.045, .01, p[2]); h = .050 + .052 * b
    return (sqrt((p[0] / .083) ** 2 + (min(0, p[1] - 1.535) / h) ** 2) - 1) * .083
def cutArm(p): return (.146 + .075 * smooth(1.415, 1.335, p[1])) - abs(p[0])
def cutN(p): return min(cutNeck(p), cutArm(p))
# Mundhöhle und andere von außen unsichtbare Flächen weglassen
dirs = rng.normal(size=(40, 3)); dirs /= np.linalg.norm(dirs, axis=1)[:, None]
used = np.zeros(N, bool); used[np.unique(BF)] = True
visible = np.zeros(N, bool)
for i in np.flatnonzero(used):
    if body[i][1] < 1.5: visible[i] = True; continue
    n = bodyN[i]; o = Vector(body[i] + n * .0012)
    visible[i] = any(d @ n > .15 and bodyTree.ray_cast(o, Vector(d), .3)[0] is None for d in dirs)
for _ in range(1):
    grow = visible.copy()
    for f in bodyF:
        if any(visible[i] for i in f): grow[list(f)] = True
    visible = grow
headSel = used & visible & (body[:, 1] > 1.578)
armW = sum(W[b] for b in W if any(x in b for x in ('arm', 'hand', 'f_', 'thumb')))
skinSel = used & ((armW > .02) | ((body[:, 1] > 1.285) & (body[:, 1] < 1.60)) | ((body[:, 1] > .285) & (body[:, 1] < .62) & (np.abs(body[:, 0]) < .3)))
# Unter dem Trikot bleibt die Haut geschlossen und liegt nur etwas tiefer
under = np.array([cutN(p) if .9 < p[1] < 1.56 else -1. for p in body]); inset = np.array([.010 * smooth(.004, .035, u) + .008 * smooth(.035, .09, u) for u in under]) * (armW < .9)
skin = part(skinSel)
head = part(headSel, uv=lambda p, n: faceUV(p))
eyes = Mesh(); lashes = Mesh()
# Augäpfel (nur vordere Hälfte) und Wimpern; der blaue Farbkanal sagt dem Shader, was es ist (1 Haut, 0 Auge, .5 Wimpern)
for g, ids in (('helper-l-eye', eyeL), ('helper-r-eye', eyeR)):
    c = body[ids].mean(0); m = {}
    for f in tris(faces[g]):
        if np.mean([body[i][2] for i in f]) < c[2] - .1 * eyeRad: continue
        for i in f:
            if i not in m:
                o = (body[i] - c) / eyeRad; m[i] = eyes.add(body[i], 'DEF-head', (.5 + o[0] * .5, .5 - o[1] * .5), (1, 1, 0), np.stack([girl[i], formA[i], formB[i], formC[i], np.zeros(3)])); eyes.n.append(o / np.linalg.norm(o))
        eyes.f.append(tuple(m[i] for i in f))
for g in faces:
    if 'eyelashes' not in g: continue
    m = {}
    for f in tris(faces[g]):
        if body[f[0]][1] < EYE[1] + .001: continue      # nur obere Wimpern
        for i in f:
            if i not in m: m[i] = lashes.add(body[i], 'DEF-head', (0, 0), (1, 1, .5), np.stack([girl[i], formA[i], formB[i], formC[i], np.zeros(3)])); lashes.n.append(np.array([0, .3, .95]))
        lashes.f.append(tuple(m[i] for i in f))
for y_ in (1.40, 1.33, 1.25, 1.15, 1.05, .95):
    q_ = body[(np.abs(body[:, 1] - y_) < .012) & used & (armW < .3)]; print('Rumpf', y_, 'halbe Breite', q_[:, 0].max().round(3), 'Tiefe', q_[:, 2].min().round(3), q_[:, 2].max().round(3))
print('Haut', len(skin.f), 'Kopf', len(head.f))

# ---------- Trikot, Hose, Socken, Schuhe ----------
torsoSel = [f for f in bodyF if all(armW[i] < .35 for i in f)]
torsoTree = tree(body, torsoSel)
def torsoW(y, x):
    lv = [(.96, 'DEF-hips'), (1.075, 'DEF-spine.001'), (1.20, 'DEF-spine.002'), (1.36, 'DEF-spine.003')]
    w = {}
    if y <= lv[0][0]: w = {'DEF-hips': 1.}
    elif y >= lv[-1][0]: w = {'DEF-spine.003': 1.}
    else:
        for (a, l), (b, h) in zip(lv, lv[1:]):
            if y <= b: f = (y - a) / (b - a); w = {l: 1 - f, h: f}; break
    k = .72 * clamp((abs(x) - .067) / .115) * clamp((y - 1.355) / .105); w = {b: v * (1 - k) for b, v in w.items()}
    if k: w['DEF-shoulder' + ('.L' if x > 0 else '.R')] = k
    return w
# Das Trikot ist die Körperoberfläche, an Hals, Armen und Saum sauber abgeschnitten, die unterhalb der Brust als Stoff
# senkrecht von der weitesten Stelle fällt. cut > 0 heißt: hier ist Stoff (Abstand zum Rand in Metern).
HEM = 1.005; AX = -.02
def clip(V, F, fn, K):
    """Dreiecke an fn = 0 abschneiden; K = mitgeführte Werte je Punkt."""
    d = [fn(p) for p in V]; V = list(V); K = list(K); new = {}; out = []
    def mid(i, j):
        k = (min(i, j), max(i, j))
        if k not in new:
            t = d[i] / (d[i] - d[j]); new[k] = len(V); V.append(V[i] + (V[j] - V[i]) * t); K.append(K[i] + (K[j] - K[i]) * t)
        return new[k]
    for f in F:
        poly = []
        for a, b in ((f[0], f[1]), (f[1], f[2]), (f[2], f[0])):
            if d[a] > 0: poly.append(a)
            if (d[a] > 0) != (d[b] > 0): poly.append(mid(a, b))
        out += [(poly[0], poly[i], poly[i + 1]) for i in range(1, len(poly) - 1)]
    return V, out, K
def split(V, F, K):   # einmal feiner teilen, damit Falten Platz haben
    V = list(V); K = list(K); new = {}; out = []
    def mid(i, j):
        k = (min(i, j), max(i, j))
        if k not in new: new[k] = len(V); V.append((V[i] + V[j]) / 2); K.append((K[i] + K[j]) / 2)
        return new[k]
    for a, b, c in F: x, y, z = mid(a, b), mid(b, c), mid(c, a); out += [(a, x, z), (x, b, y), (z, y, c), (x, y, z)]
    return V, out, K
F0 = [f for f in bodyF if all(.80 < body[i][1] < 1.56 and armW[i] < .97 and abs(body[i][0]) < .3 for i in f)]
idx = sorted({i for f in F0 for i in f}); re = {i: k for k, i in enumerate(idx)}
JV, JF, JK = split([body[i] for i in idx], [tuple(re[i] for i in f) for f in F0], [np.concatenate([bodyN[i], girl[i], WS[i]]) for i in idx])
for fn_ in (cutNeck, cutArm, lambda p: p[1] - HEM): JV, JF, JK = clip(JV, JF, fn_, JK)
keep = sorted({i for f in JF for i in f}); re = {i: k for k, i in enumerate(keep)}
JF = [tuple(re[i] for i in f) for f in JF]; JV = np.array([JV[i] for i in keep]); JK = np.array([JK[i] for i in keep])
cn = np.array([cutNeck(p) for p in JV]); ca = np.array([cutArm(p) for p in JV])
JN = JK[:, :3] / np.linalg.norm(JK[:, :3], axis=1)[:, None]
rim0 = np.minimum(np.minimum(cn, ca), JV[:, 1] - HEM); near = np.array([smooth(0, .045, r) for r in rim0])   # am Rand liegt der Stoff an
C = JV + JN * (.0055 + .0075 * near)[:, None]
ang = np.arctan2(C[:, 0], C[:, 2] - AX); rad = np.hypot(C[:, 0], C[:, 2] - AX)
NA, NY = 72, 60; ys = np.linspace(1.31, HEM - .01, NY); env = np.zeros((NY, NA)); run = np.zeros(NA)
for j, y in enumerate(ys):
    m = np.abs(C[:, 1] - y) < .02; r = np.zeros(NA)
    for k in range(NA):
        da = np.abs((ang[m] - (k / NA * TAU - pi) + pi) % TAU - pi); q = rad[m][da < .13]; r[k] = q.max() if len(q) else 0
    r = np.where(r == 0, run, r); run = np.maximum(run * .9985, r); r = run.copy()
    for _ in range(3): r = (np.roll(r, 1) + 2 * r + np.roll(r, -1)) / 4
    env[j] = r
for i, p in enumerate(C):
    k = smooth(1.36, 1.24, p[1])
    if k <= 0: continue
    j = clamp((ys[0] - p[1]) / (ys[0] - ys[-1])) * (NY - 1); x = ((ang[i] + pi) / TAU * NA) % NA; j0, x0 = int(j), int(x); j1 = min(NY - 1, j0 + 1); x1 = (x0 + 1) % NA
    e = (env[j0, x0] * (1 - x + x0) + env[j0, x1] * (x - x0)) * (1 - j + j0) + (env[j1, x0] * (1 - x + x0) + env[j1, x1] * (x - x0)) * (j - j0)
    low = smooth(1.28, HEM, p[1]); a = ang[i]
    e = rad[i] + (e - rad[i]) * (.24 + .10 * low) + .003 + .006 * low + low * (.0065 * cos(5 * a + 4 * p[1]) + .004 * cos(9 * a - 6 * p[1] + 1))      # sportlicher Schnitt: folgt halb der Taille
    r = rad[i] * (1 - k) + max(rad[i], e) * k; p[0] = r * sin(a); p[2] = AX + r * cos(a)
# V-Form: Taille schmaler, Brust eine Spur breiter
wst = np.exp(-((C[:, 1] - 1.085) / .10) ** 2); C[:, 0] *= 1 - .085 * wst + .02 * np.exp(-((C[:, 1] - 1.33) / .05) ** 2) * (ca > .02); C[:, 2] = AX + (C[:, 2] - AX) * (1 - .05 * wst)
C[:, 1] = np.where(C[:, 1] < 1.2, 1.2 - (1.2 - C[:, 1]) * 1.34, C[:, 1])
jersey = Mesh()
for i, p in enumerate(C):
    x, y, z = p; fr = z > AX; sp = clamp(1 - abs(abs(ang[i]) - pi / 2) / .62) * smooth(1.36, 1.30, y) if y > 1.28 else clamp(1 - abs(abs(ang[i]) - pi / 2) / .62)
    g = np.zeros((5, 3)); g[0] = JK[i][3:6] * smooth(1.2, 1.4, y) + [x * -.05 * smooth(1.35, 1.1, y), 0, 0]
    k = smooth(1.17, 1.27, y); tw = torsoW(y, x); jersey.add(p, toW(JK[i][6:] * k + (1 - k) * np.array([tw.get(b, 0) for b in WN])), (.25 + .85 * x if fr else .75 - .85 * x, (y - .965) / .54), (clamp(min(cn[i], ca[i]) / .04), 1, 1 - sp * .85), g)
jersey.f = list(JF); off = len(jersey.v); cnt = len(JF); jersey.normals(); jersey.hard = True
for i in range(off): jersey.add(jersey.v[i] - jersey.n[i] * (.0035 + .0025 * near[i]), jersey.w[i], jersey.uv[i], (jersey.c[i][0], .5, jersey.c[i][2]), jersey.m[i])
edges = set()
rimD = np.minimum(np.minimum(cn, ca), JV[:, 1] - HEM)     # Innenseite nur am Rand, dahinter sieht sie niemand
for a, b, c in JF:
    edges |= {(a, b), (b, c), (c, a)}
    if min(rimD[a], rimD[b], rimD[c]) < .055: jersey.f.append((a + off, c + off, b + off))
for a, b in edges:
    if (b, a) not in edges: jersey.f += [(b, a, a + off), (b, a + off, b + off)]

shorts = Mesh(); shoe = Mesh(); sock = Mesh()
legTree = {s: tree(body, [f for f in bodyF if all(body[i][0] * s > .004 and body[i][1] < .95 for i in f)]) for s in (1, -1)}
legM = {}
def legR(s, y, a, c):
    k = (s, round(y, 3), round(a, 3))
    if k not in legM: legM[k] = legR_(s, y, a, c)
    return min(legM[k], .038 if y < .17 else .046 if y < .2 else .2)
def legR_(s, y, a, c):
    d = Vector((sin(a), 0, cos(a))); h = legTree[s].ray_cast(Vector((c[0], y, c[1])) + d * .3, -d, .4)[0]
    return (Vector((h.x - c[0], 0, h.z - c[1]))).length if h else .04
def legC(s, y):
    P = body[(np.abs(body[:, 1] - y) < .035) & used & (body[:, 0] * s > .01) & (armW < .1)]; return ((P[:, 0].min() + P[:, 0].max()) / 2, (P[:, 2].min() + P[:, 2].max()) / 2)
for s, side in ((1, '.L'), (-1, '.R')):
    th, sh, ft, toe = ('DEF-' + b + side for b in ('thigh', 'shin', 'foot', 'toe'))
    n = 28; rows = []
    spec = [(.535, .098, .112, 0), (.536, .104, .118, 0), (.55, .105, .119, 0), (.555, .104, .118, 0), (.62, .1, .118, 0), (.70, .098, .12, 0), (.78, .098, .124, .06), (.85, .096, .127, .35), (.91, .092, .124, .8), (.96, .09, .118, 1), (.985, .088, .112, 1), (.99, .07, .09, 1), (1.03, 0, 0, 1)]      # letzter Ring = Deckel, damit man zwischen Saum und Bund nicht hineinsieht
    for y, w, d, bl in spec:
        r = []
        for i in range(n):
            a = TAU * i / n; c = cos(a); sn = sin(a)
            fold = 1 + (.045 * cos(4 * a + 7 * y) + .022 * cos(9 * a - 5 * y)) * (1 - bl) * smooth(.5, .6, .62 + .0 * y)
            x = s * (.098 + w * s * sn * fold * (1 if True else 0)) if s > 0 else -.098 + w * sn * fold
            z = d * c * fold - .018 - .014 * max(0, -c) * float(np.exp(-((y - .87) / .07) ** 2))      # Gesäß
            if y < .9:
                bx, bz = legC(s, y); need = legR(s, y, a, (bx, bz)) + .014; ex, ez = bx + need * sn, bz + need * c
                if (ex - s * .098) ** 2 + (ez + .018) ** 2 > (x - s * .098) ** 2 + (z + .018) ** 2: x, z = ex, ez
            hx = s * (.150 * max(0, s * sn) + .004 * max(0, -s * sn)) ; hz = .113 * c * (1 if s * sn > -.2 else 1) - .02
            x = x * (1 - bl) + hx * bl; z = z * (1 - bl) + hz * bl
            if not w: x = s * .07; z = -.02
            if s * x < .003 and y < .8: x = s * .003
            f = clamp((y - .76) / .2); sp = max(0, 1 - abs(((a if s > 0 else TAU - a) - pi / 2)) / (pi / 2))
            g = np.zeros((5, 3)); g[0] = [.05 * x * bl, 0, 0]
            r.append(((x, y, z), {th: 1 - f, 'DEF-hips': f} if 0 < f < 1 else ('DEF-hips' if f >= 1 else th), (0, 0), (clamp((y - .535) / .04), 1, 1 - sp), g))
        rows.append(r)
    shorts.tube(n, rows, close=False)
    # Unterseite: dunkle Innenfläche, damit das Hosenbein hohl wirkt
    o = len(shorts.v); rim = o - n * len(spec)
    for i in range(n): shorts.add(np.array(shorts.v[rim + i]) * [1, 1, 1] + [0, .10, 0], th, (0, 0), (1, .45, 1))
    for i in range(n): shorts.f += tris([(rim + (i + 1) % n, rim + i, o + i, o + (i + 1) % n)])
    n = 18; rows = []
    for y, g_, band in [(.125, .006, 1), (.15, .007, 1), (.18, .007, 1), (.22, .007, 1), (.26, .007, 1), (.30, .0075, 1), (.3165, .009, 1), (.318, .009, .58), (.334, .009, .58), (.3355, .009, 1), (.352, .009, 1), (.354, .001, 1)]:
        c = legC(s, y); f = clamp((y - .13) / .08); k = smooth(.225, .15, y)      # im Schuh schmal und mittig, sonst sticht das Ende heraus
        c = (c[0] * (1 - k) + s * .089 * k, c[1] * (1 - k) - .031 * k)
        rows.append([((c[0] + sin(a) * ((legR(s, y, a, c) + g_) * (1 - k) + .031 * k), y, c[1] + cos(a) * ((legR(s, y, a, c) + g_) * (1 - k) + .031 * k)), {ft: 1 - f, sh: f} if 0 < f < 1 else (sh if f else ft), (1, 0), (band, 1, 1), None) for a in (TAU * i / n for i in range(n))])
    sock.tube(n, rows)
    n = 26; rows = []   # Basketballschuh: dicke Sohle, hoher Schaft, Zehenkappe
    for y, w, f_, b_, mask in [(.0, .046, .172, -.098, .2), (.008, .056, .186, -.112, .2), (.022, .0585, .190, -.116, .2), (.038, .058, .188, -.116, .22), (.041, .0545, .183, -.112, 1), (.058, .055, .180, -.112, 1), (.076, .0535, .166, -.110, 1), (.092, .050, .132, -.106, 1), (.108, .046, .088, -.101, 1), (.128, .0445, .052, -.097, 1), (.150, .045, .034, -.097, 1), (.166, .046, .030, -.1, .35), (.172, .043, .026, -.096, .35), (.16, .036, .018, -.088, 1)]:
        r = []
        for i in range(n):
            a = TAU * i / n; c = cos(a); sn = sin(a)
            z = (f_ + b_) / 2 + (f_ - b_) / 2 * np.sign(c) * abs(c) ** .86
            waist = 1 - .13 * np.exp(-((z - .02) / .045) ** 2) * (y < .1)
            x = s * .089 + w * waist * np.sign(sn) * abs(sn) ** .8 * (1 + .12 * c) + s * .008 * smooth(.05, .18, z) * (-1)
            lift = .012 * smooth(.13, .19, z) * (1 if y < .05 else .4)
            t = smooth(.07, .141, z); up = .55 * smooth(.115, .165, y)      # der Schaft folgt halb dem Schienbein, sonst steht er beim Laufen ab
            r.append(((x, y + lift, z), {ft: 1 - t, toe: t} if 0 < t < 1 else (toe if t else {ft: 1 - up, sh: up} if up else ft), (0, 0), (mask, 1, 1), None))
        rows.append(r)
    shoe.tube(n, rows)
    for j in range(4):      # Schnürung
        r = []; y0, z0 = .092 + .016 * j, .120 - .027 * j
        for k in range(5):
            u = k / 4 * 2 - 1; r.append([((s * .089 + .030 * u, y0 + .0045 * cos(q) + .010 * (1 - u * u), z0 + .005 * sin(q) + .004 * (1 - u * u)), ft, (0, 0), (.3, 1, 1), None) for q in (TAU * i / 5 for i in range(5))])
        shoe.tube(5, r)

# ---------- Haare ----------
C0 = np.array([0, EYE[1] + .035, .005]); headF = [f for f in bodyF if all(body[i][1] > 1.55 for i in f)]; headTree = tree(body, headF)
def skull(d):
    d = Vector(d).normalized(); h, n, *_ = headTree.ray_cast(Vector(C0) + d * .3, -d, .4); return np.array(h) if h else C0 + np.array(d) * .1
def direc(a, e): return np.array([sin(a) * cos(e), sin(e), cos(a) * cos(e)])
def hairline(a):  # Höhe des Haaransatzes je Winkel (0 vorn, pi hinten)
    return EYE[1] + float(np.interp(abs((a + pi) % TAU - pi), [0, .5, .8, 1.05, 1.25, 1.5, 1.72, 1.95, 2.2, 2.6, pi], [.068, .066, .052, .030, -.012, .012, .018, -.050, -.082, -.092, -.092]))
E0 = {}
def lowE(a):
    k = round(a, 3)
    if k not in E0:
        e = -1.1
        while skull(direc(a, e))[1] < hairline(a) and e < 1.4: e += .02
        E0[k] = e
    return E0[k]
def shell(m, th, side, ramp=.10, n=40, rings=13, wave=.0, bone_='DEF-head'):
    rows = []
    for j in range(rings):
        t = (j / (rings - 1)) ** 1.15 * .985; r = []
        for i in range(n):
            a = TAU * i / n; e = lowE(a); e += (pi / 2 - e) * t; d = direc(a, e); p = skull(d)
            k = side + (th - side) * smooth(.22, .62, t); k = .0015 + (k - .0015) * smooth(0, ramp, t) ** .7
            k *= 1 + wave * (sin(7 * a + 9 * t) * .5 + sin(13 * a - 5 * t) * .5); r.append((p + d * k, bone_, (0, 0), (1, 1, 1), None))
        rows.append(r)
    m.tube(n, rows)
def lock(m, p, d0, d1, L, r0, sides=4, segs=3, flat=.6, bone_='DEF-head', uv=(0, 0), blunt=False):
    """Strähne: gebogener, spitz zulaufender Kegel von p, Richtung d0 → d1."""
    d0 = d0 / np.linalg.norm(d0); d1 = d1 / np.linalg.norm(d1); q = np.array(p); rows = []
    for j in range(segs + 1):
        t = j / segs; d = d0 * (1 - t) + d1 * t; d /= np.linalg.norm(d) + 1e-9; o = q - C0; o /= np.linalg.norm(o); u = np.cross(d, o); u /= np.linalg.norm(u) + 1e-9; w = np.cross(u, d)
        r = r0 * float(np.interp(t, [0, .33, .67, 1], [.8, 1, .95, .55] if blunt else [.8, 1, .72, .10]))
        rows.append([(q + u * r * cos(x) + w * r * flat * sin(x), bone_, uv, (1, 1, 1), None) for x in (TAU * i / sides for i in range(sides))]); q = q + d * L / segs
    m.tube(sides, rows)
def scatter(n, tmin):
    for i in range(int(n * 1.6)):
        y = 1 - (i + .5) / (n * 1.6) * 1.6; a = i * 2.399963 % TAU; e = asin(clamp(y, -1, 1)); lo = lowE(round(a, 1))
        t = (e - lo) / (pi / 2 - lo)
        if t > (.03 + (tmin - .03) * smooth(.9, 1.5, abs((a + pi) % TAU - pi))): yield a, e, t
def pony(m, pos, L, r0, bone_):
    n = 12; rows = []; path = []
    for j in range(13):
        t = j / 12; path.append(np.array([0, .030 * sin(min(1, t * 3.2) * pi) - L * max(0, t - .10) ** 1.05, -.062 * smooth(0, .30, t) - .022 * sin(t * pi) + .030 * t]) + pos)
    for j, c in enumerate(path):
        t = j / 12; d = path[min(12, j + 1)] - path[max(0, j - 1)]; d /= np.linalg.norm(d); u = np.array([1., 0, 0]); w = np.cross(d, u)
        r = r0 * float(np.interp(t, [0, .08, .3, .6, .85, 1], [.42, .62, 1, .95, .62, .12])); rows.append([(c + u * r * sin(x) * (1 + .08 * cos(5 * x)) + w * r * .8 * cos(x), bone_, (0, 0), (1, 1, 1), None) for x in (TAU * i / n for i in range(n))])
    m.tube(n, rows)
    for i in range(30):
        x = i * 2.4; j = 2 + i % 8; t = j / 12; c = path[j]; d = path[j + 1] - path[j]; d /= np.linalg.norm(d); o = np.array([sin(x), 0, -abs(cos(x)) * .9]); r = r0 * float(np.interp(t, [0, .3, .6, .85], [.5, .92, .88, .55]))
        lock(m, c + o * r * .85, d + o * .15, d - o * .12, .085, .0125, sides=5, bone_=bone_, flat=.6)
    tie = [[(np.array(pos) + np.array([.020 * sin(x), .020 * cos(x), z]), bone_, (1, 0), (1, 1, 1), None) for x in (TAU * i / 10 for i in range(10))] for z in (.006, -.010)]
    m.tube(10, tie)
def tail(m, pos, L, r0, bone_, flat=.85, braid=False, lean=0., tip=.25):
    n = 14; rows = []
    for j in range(15):
        t = j / 14; r = r0 * (.55 + 1.1 * t if t < .4 else 1.0 * (1 - (t - .4) / .6) ** .7 * (1 - tip) + tip * (1 - t) + .02); r = min(r, r0)
        if braid: r = r0 * (1 - .45 * t) * (1 + .22 * sin(t * 9 * pi))
        z = -.03 * sin(t * pi * .7)
        rows.append([((pos[0] + lean * t + r * sin(x) * (1 + .10 * cos(4 * x)), pos[1] - t * L, pos[2] + z + r * flat * cos(x)), bone_, (0, 0), (1, 1, 1), None) for x in (TAU * i / n for i in range(n))])
    m.tube(n, rows)
    rows = [[((pos[0] + .021 * sin(x) * (r0 / .038), pos[1] + y, pos[2] + .021 * cos(x) * (r0 / .038)), bone_, (1, 0), (1, 1, 1), None) for x in (TAU * i / 10 for i in range(10))] for y in (.008, -.008)]
    m.tube(10, rows)
pivots = {}
hairs = []
UPV = np.array([0, 1., 0])
for style in range(8):
    m = Mesh(); m.hard = True
    if style in (0, 4):     # kurzer, strubbeliger Schnitt, Seiten kürzer
        shell(m, .017 if style == 0 else .022, .006, wave=.12)
        for a, e, t in scatter(105, .28):
            d = direc(a, e); p = skull(d)
            if style == 4 and p[1] < EYE[1] + .052 - .022 * (1 - cos(a)) + .034: continue      # Stirnband frei lassen
            f = np.array([.45 + .25 * sin(a * 2), .0, 1.]); f -= d * f.dot(d); k = smooth(.3, .6, t)
            lock(m, p + d * (.004 + .009 * k), f * .8 + d * .7 + rng.normal(size=3) * .12, f * 1.2 - d * .15 - UPV * .2 + rng.normal(size=3) * .16, .034 + .014 * k, .0135 + .006 * k, sides=5, segs=4)
    if style == 1:          # Locken oben, kurze Seiten
        shell(m, .026, .008, wave=.15)
        for a, e, t in scatter(190, .34):
            d = direc(a, e); p = skull(d); k = smooth(.32, .55, t); r = rng.normal(size=3)
            lock(m, p + d * (.004 + .016 * k), d + r * .25, np.cross(d, r) * .8 + d * .5, .020 + .007 * k, .0145 + .006 * k, sides=6, flat=1., blunt=True)
    if style in (2, 3, 5, 7):   # zurückgebunden
        shell(m, .012, .008, wave=.10)
        goal = {2: [0, skull(direc(pi, .42))[1], -.12], 3: [0, EYE[1] + .13, -.06], 7: [0, EYE[1] - .02, -.12], 5: [.1, EYE[1] - .02, -.07]}[style]
        for a, e, t in scatter(80, .04):
            d = direc(a, e); p = skull(d); g = np.array(goal) * ([1 if d[0] > 0 else -1, 1, 1] if style == 5 else [1, 1, 1]); f = g - p; L = np.linalg.norm(f); f -= d * f.dot(d); f = f / (np.linalg.norm(f) + 1e-6)
            if L > .04: lock(m, p + d * .004, f + d * .16, f - d * .35, .055, .0125, flat=.5)
    if style == 6: shell(m, .016, .013, wave=.10)
    if style == 2: b_ = skull(direc(pi, .42)); pivots['HairPivot2'] = (0, b_[1], b_[2] - .016); pony(m, pivots['HairPivot2'], .25, .036, 'HairPivot2')
    if style == 7: b_ = skull(direc(pi, -.12)); pivots['HairPivot7'] = (0, b_[1], b_[2] - .012); tail(m, pivots['HairPivot7'], .27, .030, 'HairPivot7', braid=True)
    if style == 5:
        for s, n_ in ((1, 'HairPivot5L'), (-1, 'HairPivot5R')): pivots[n_] = (s * .092, EYE[1] - .022, -.055); tail(m, pivots[n_], .19, .024, n_, braid=True, lean=s * .015)
    if style == 3:
        top_ = skull(direc(pi, 1.05)) + np.array([0, .034, -.018])
        for i in range(46):
            y = 1 - (i + .5) / 23; x = i * 2.399963; d = np.array([sin(x) * sqrt(1 - y * y), y, cos(x) * sqrt(1 - y * y)]); q = np.cross(d, UPV) + rng.normal(size=3) * .2; lock(m, top_ + d * .030, q + d * .3, q - d * .8, .040, .012)
        m.tube(12, [[(top_ + np.array([r * sin(x), y, r * cos(x)]), 'DEF-head', (0, 0), (1, 1, 1), None) for x in (TAU * i / 12 for i in range(12))] for y, r in ((-.03, .015), (-.018, .033), (0, .039), (.018, .033), (.032, .012))])
    if style == 6:          # offen bis auf die Schultern
        pivots['HairPivot6'] = (0, EYE[1] - .005, -.06); px = pivots['HairPivot6']; n = 26; rows = []
        for j in range(10):
            t = j / 9; r = []
            for i in range(n):
                x = 1.35 + (TAU - 2.7) * i / (n - 1); R = (.103 - .012 * t) * (1 + .05 * sin(6 * x + 5 * t)); r.append((R * sin(x), px[1] + .02 - .20 * t, .008 + R * 1.12 * cos(x) - .012 * t))
            rows.append(r)
        st = len(m.v)
        for r in rows:
            for q in r: m.add(q, 'HairPivot6')
        for j in range(9):
            for i in range(n - 1): o = st + j * n + i; m.f += tris([(o, o + 1, o + n + 1, o + n)]) + tris([(o + n, o + n + 1, o + 1, o)])
        for i in range(34):
            x = 1.4 + (TAU - 2.8) * i / 33; lock(m, (.104 * sin(x), px[1] - .06 - .05 * (i % 3), .008 + .114 * cos(x)), np.array([sin(x) * .15, -1, cos(x) * .1]), np.array([-.1 * sin(x), -1, 0]), .11, .013, bone_='HairPivot6', flat=.5)
    if style == 4:          # Stirnband
        rows = []
        for y, o in ((-.014, .010), (-.013, .0175), (.013, .0175), (.014, .010)):
            r = []
            for i in range(36):
                a = TAU * i / 36; yy = EYE[1] + .052 - .022 * (1 - cos(a)) + y; e = -.6
                while skull(direc(a, e))[1] < yy and e < 1.4: e += .02
                q = skull(direc(a, e)); h = np.array([sin(a), 0, cos(a)]); r.append((np.array([q[0], yy, q[2]]) + h * o, 'DEF-head', (1, 0), (1, 1, 1), None))
            rows.append(r)
        m.tube(36, rows, close=False)
    # Haare verformen sich mit dem Kopf, sonst stößt bei manchen Gesichtsformen die Stirn durch
    for i, p in enumerate(m.v):
        b = next(iter(m.w[i])); fi = headTree.find_nearest(Vector(p if b == 'DEF-head' else pivots[b]))[2]; t = headF[fi]
        m.m[i] = np.stack([sum(d_[k] for k in t) / len(t) for d_ in (girl, formA, formB, formC)] + [np.zeros(3)])
    hairs.append(m)
print('Haare', [len(h.f) for h in hairs])

# ---------- Umgebungsverdeckung (grüner Farbkanal) ----------
allV, allF = [], []
for m in (skin, head, jersey, shorts, sock, shoe):
    o = len(allV)
    if m is skin: allV += list(body); allF += bodyF; continue    # ganzer Körper, sonst verdunkelt die Überlappung am Hals
    if m is head: continue
    allV += list(m.v); allF += [tuple(i + o for i in f) for f in m.f]
occ = tree(allV, allF); aoDirs = rng.normal(size=(28, 3)); aoDirs /= np.linalg.norm(aoDirs, axis=1)[:, None]
def shade(m, reach=.16):
    for i, p in enumerate(m.v):
        n = m.n[i]
        if not np.isfinite(n).all() or n @ n < .5: n = np.array([0, 0, 1.])
        o = Vector(p + n * .003); d = [x if x @ n > 0 else -x for x in aoDirs]
        hit = sum(x @ n for x in d if occ.ray_cast(o, Vector(x), reach)[0] is not None); m.c[i][1] = float(clamp(m.c[i][1] * (1 - .85 * hit / sum(x @ n for x in d)), .15, 1))
for m in (jersey, shorts, sock, shoe, *hairs): m.normals()
for m in (skin, head, jersey, shorts, sock, shoe): shade(m)
outer = Mesh(); outer.v, outer.n, outer.c, outer.f = jersey.v[:off], jersey.n[:off], jersey.c[:off], jersey.f[:cnt]     # nur die Außenseite beruhigen
calm(outer, 7); jersey.n[:off] = outer.n
calm(skin, 5); calm(head, 4)
for q in head.c: q[1] = 1 - (1 - q[1]) * .82
calm(shorts, 2)
hn = np.array(head.n)      # im Gesicht zusätzlich zur einfachen Kopfform hin: Wangen und Stirn werden ruhige Flächen, Nase und Lippen bleiben
for i, p in enumerate(head.v):
    q = (p - (C0 + [0, -.045, -.01])) / [.082, .125, .105]; q = q / np.linalg.norm(q) / [.082, .125, .105]; q /= np.linalg.norm(q); d = hn[i] * .72 + q * .28; hn[i] = d / np.linalg.norm(d)
head.n = list(hn)
def hairN(h, own):         # Haare: große Lichtform vom Kopf, Strähnen nur als Zeichnung darin (own = Anteil der Strähnen)
    for i, p in enumerate(h.v):
        if next(iter(h.w[i])) != 'DEF-head': continue
        q = p - C0; d = h.n[i] * own + q / np.linalg.norm(q) * (1 - own); h.n[i] = d / (np.linalg.norm(d) or 1)
    return h
for h in hairs: hairN(h, .36)

# ---------- Gesichtsmalerei: 2×2 Felder (links/rechts Variante, oben Jungen, unten Mädchen) ----------
S = 512; Q = np.arange(S) + .5; GX, GY = np.meshgrid(Q / S, Q / S); PX = (GX - .5) * FACE_X; PY = FACE_Y0 + (1 - GY) * FACE_H - EYE[1]
atlas = np.zeros((2 * S, 2 * S, 4))
def edge(d, soft=.0009): return np.clip(.5 - d / soft, 0, 1)
for girlRow in (0, 1):
    for var in (0, 1):
        rgb = np.zeros((S, S, 3)); al = np.zeros((S, S))
        def ink(mask, col, k=1.):
            global rgb, al
            a_ = mask * k; na = a_ + al * (1 - a_); rgb = np.where(na[..., None] > 1e-6, (np.array(col) * a_[..., None] + rgb * (al * (1 - a_))[..., None]) / np.maximum(na, 1e-6)[..., None], rgb); al = na
        X = np.abs(PX) - EYE[0]
        # Brauen: innen kräftig, außen spitz, leicht gebogen
        u = np.clip((X + .022) / .049, 0, 1); mid_ = .0245 + (.0045 + .002 * girlRow) * np.sin(u * 2.5) - .003 * u; th = (.0042 if not girlRow else .0027) * (1 + .15 * var) * (1 - u ** 2.2 * .85)
        hair_ = .5 + .5 * np.sin((X * .8 + (PY - mid_) * 1.5) * 2600)     # Härchen: innen lichter, Kante nicht wie gestanzt
        inner = np.clip((X + .0235) / .009, 0, 1)
        ink(edge(np.maximum(np.abs(PY - mid_ - .0006 * (1 - inner)) - th * np.sqrt(np.clip(inner, .02, 1)), np.maximum(-.0235 - X, X - .027)), .0016) * (.62 + .38 * inner - .22 * hair_ * (1 - inner)), (.10, .065, .045), .90)
        # Oberlid und weicher Schatten in der Augenhöhle
        ink(np.exp(-((X / .017) ** 2 + ((PY - .0105) / .0045) ** 2)), (.30, .15, .11), .34)
        ink(edge(np.abs(PY - .0128 + (X / .02) ** 2 * .0045) - .0005 * np.clip(1 - (X / .019) ** 2, 0, 1), .0010) * (np.abs(X) < .019), (.24, .11, .08), .55)     # Lidfalte
        ink(np.exp(-(((np.abs(PX) - .045) / .015) ** 2 + ((PY + .037) / .011) ** 2)), (.80, .30, .22), .05 + .05 * girlRow)     # etwas Farbe auf den Wangen
        ink(np.exp(-((PX / .013) ** 2 + ((PY + .040) / .008) ** 2)), (.72, .28, .20), .05)
        # Lippen: Oberlippe dunkler, Linie dazwischen
        my = MOUTH = -.0868; ux = np.clip(np.abs(PX) / .0245, 0, 1)
        ink(edge(np.maximum(np.abs(PX) - .0245, np.maximum(my - PY, PY - my - .0085 * (1 - ux ** 2) * (1 - .25 * np.exp(-(PX / .004) ** 2))))), (.45, .20, .17), .40)
        ink(edge(np.maximum(np.abs(PX) - .022, np.maximum(PY - my, my - .0095 * (1 - ux ** 2.4) - PY))), (.62, .30, .26), .32 + .12 * girlRow)
        ink(edge(np.maximum(np.abs(PX) - .0265, np.abs(PY - my) - .0012 * (1 - ux ** 4) - .0002)), (.20, .08, .07), .85)
        atlas[girlRow * S:(girlRow + 1) * S, var * S:(var + 1) * S] = np.dstack([rgb, al])
import zlib
def png(a):
    a = (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8); raw = b''.join(b'\0' + r.tobytes() for r in a)
    ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
    return b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', a.shape[1], a.shape[0], 8, 6, 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw, 9)) + ch(b'IEND', b'')

# ---------- Export: Netze in player.glb austauschen ----------
from blender_retarget import Player
out = Player.__new__(Player); out.doc = doc; out.data = bytearray(blob); out.names = node; out.rig = doc['nodes'][node['Rig']]
out.rig['scale'] = [1, 1, 1]; out.frames = rest_frames(doc); out.joints = joints; out.joint = jointId
def gl(rows): return [tuple(float(x) for x in r) for r in rows]
for n, p in pivots.items():     # Zopf-Gelenke an die neue Kopfform setzen
    i = node[n]; w = Matrix.Translation(Vector(p)); out.frames[i] = w; t, q, _ = (out.frames[node['DEF-head']].inverted() @ w).decompose()
    doc['nodes'][i]['translation'] = list(t); doc['nodes'][i]['rotation'] = [q.x, q.y, q.z, q.w]
oldFrames = proportions.skeleton(out)      # ab hier gelten die neuen Gelenke; die Netze folgen in write()
doc['meshes'] = []; matId = {m['name']: i for i, m in enumerate(doc['materials'])}
total = {'Near': 0, 'Far': 0}
def join(a, *more):
    r = Mesh()
    for m in (a, *more):
        o = len(r.v)
        for k in ('v', 'w', 'uv', 'c', 'm', 'n'): getattr(r, k).extend(getattr(m, k))
        r.f += [tuple(i + o for i in f) for f in m.f]
    return r
def padded(raw, size, n, comp, stride):      # Eintrag mit 4-Byte-Raster (KHR_mesh_quantization)
    v = out.view(raw); doc['bufferViews'][v]['byteStride'] = stride; doc['accessors'].append(dict(bufferView=v, componentType=comp, type='VEC3', count=n, normalized=True)); return len(doc['accessors']) - 1
def short(rows):      # Verformungen sind kleiner als 1 m: 16 Bit reichen (0,03 mm)
    a = np.round(np.clip(np.array(rows), -1, 1) * 32767).astype('<i2'); i = padded(np.pad(a, ((0, 0), (0, 1))).tobytes(), 3, len(a), 5122, 8); f = a / 32767
    doc['accessors'][i].update(min=[float(x) for x in f.min(0)], max=[float(x) for x in f.max(0)]); return i
def byte(rows):
    a = np.round(np.clip(np.array(rows), -1, 1) * 127).astype('i1'); return padded(np.pad(a, ((0, 0), (0, 1))).tobytes(), 3, len(a), 5120, 4)
def write(name, mat, m, morphs=0):
    jn, wt = [], []
    for w in m.w:
        o = sorted(((b, k) for b, k in w.items() if k > .004), key=lambda q: -q[1])[:4]; t = sum(k for _, k in o); ws = [round(255 * k / t) for _, k in o]; ws[0] += 255 - sum(ws)
        jn.append(tuple(([jointId[b] for b, _ in o] + [0] * 4)[:4])); wt.append(tuple((ws + [0] * 4)[:4]))
    V0 = np.array(m.v); V1 = proportions.warp(V0); nn = proportions.warpNormals(V0, [n / (np.linalg.norm(n) or 1) for n in m.n])
    at = dict(POSITION=out.attribute(gl(V1), 'VEC3', bounds=True), NORMAL=out.attribute(gl(nn), 'VEC3') if mat in ('shoe', 'sock') else byte(nn),
              JOINTS_0=out.attribute(jn, 'VEC4', 5121), WEIGHTS_0=out.attribute(wt, 'VEC4', 5121, True), TEXCOORD_0=out.attribute([tuple(round(65535 * clamp(float(x))) for x in u) for u in m.uv], 'VEC2', 5123, True),
              COLOR_0=out.attribute([tuple(round(255 * clamp(float(c))) for c in (*col, 1)) for col in m.c], 'VEC4', 5121, True))
    pr = dict(attributes=at, material=matId[mat], indices=out.attribute([(int(i),) for f in m.f for i in f], 'SCALAR', 5123)); me = dict(name=name, primitives=[pr])
    if morphs:
        pr['targets'] = [dict(POSITION=short(proportions.warp(V0 + np.array([q[k] for q in m.m])) - V1)) for k in range(morphs)]; me.update(weights=[0] * morphs, extras=dict(targetNames=Mesh.MORPH[:morphs]))
    nd = doc['nodes'][node[name]]; nd['mesh'] = len(doc['meshes']); nd['skin'] = 0; doc['meshes'].append(me); total[name.split('_')[0]] += len(m.f) if 'Hair' not in name or name.endswith('Hair1') else 0
def sides(m):     # Dreiecke über der Seitennaht ganz nach vorn oder hinten legen, sonst laufen sie durch das Feld der Nummer
    q = {}
    for k, t in enumerate(m.f):
        b = [m.uv[i][0] > .5 for i in t]
        if all(b) or not any(b): continue
        to = sum(b) > 1; n = []
        for i, h in zip(t, b):
            if h != to:
                if (i, to) not in q:
                    u = 1 - m.uv[i][0]; u = max(u, .502) if to else min(u, .498)
                    q[i, to] = m.add(m.v[i], m.w[i], (u, m.uv[i][1]), m.c[i], m.m[i]); m.n.append(m.n[i])
                i = q[i, to]
            n.append(i)
        m.f[k] = tuple(n)
    return m
def sunk(m):      # Fern-Stufe: Vereinfachte Netze schneiden sich sonst, deshalb liegt die verdeckte Haut dort tiefer
    r = Mesh(); r.hard = m.hard
    for q in ('v', 'w', 'uv', 'c', 'm', 'n', 'f'): setattr(r, q, list(getattr(m, q)))
    for i, p in enumerate(r.v):
        if .9 < p[1] < 1.56 and m.w[i] and not any(('arm' in b or 'hand' in b) and w > .5 for b, w in m.w[i].items()): r.v[i] = p - m.n[i] * .024 * smooth(.012, .05, cutN(p))
    return r
for tag, k in (('Near', 0), ('Far', 1)):
    cnt = lambda a, b: (a, b)[k]
    write(tag + '_skin', 'skin', reduce(sunk(skin) if k else skin, cnt(5600, 1900)), 4)
    hd = reduce(head, cnt(4600, 1300))
    for i, p in enumerate(hd.v): hd.uv[i] = faceUV(p)
    write(tag + '_Head', 'face', join(hd, eyes, lashes) if not k else join(hd, reduce(eyes, 60)), 5)
    write(tag + '_jersey', 'jersey', sides(reduce(jersey, cnt(5200, 2300), ([float(r < .034) for r in rim0], [1 - q for q in near])[k] * 2)), 1); write(tag + '_shorts', 'shorts', reduce(shorts, cnt(1700, 800)), 1)
    write(tag + '_sock', 'sock', sock); write(tag + '_shoe', 'shoe', reduce(shoe, cnt(1700, 800)))
    for i, h in enumerate(hairs): write(f'{tag}_Hair{i}', 'hair', hairN(reduce(h, 1100), .4) if k else reduce(h, 3900), (4, 0)[k])
doc['images'][0]['bufferView'] = out.view(png(atlas))
# Basketball-Clips aus Motion Capture (Ordner cmu/ neben den MakeHuman-Dateien); fehlt er, bleiben die alten Clips
if (SRC / 'cmu').is_dir():
    import mocap_neu
    palm = {}
    for s in ('.L', '.R'):      # Handfläche in Koordinaten des Handknochens
        inv = np.array(out.frames[node['DEF-hand' + s]].to_quaternion().to_matrix()).T; h = rest['DEF-hand' + s]; k = W['DEF-hand' + s] > .6
        pts = body[k & (bodyN[:, 1] < -.6)]; c = pts.mean(0); palm[s] = (inv @ (c - h), inv @ np.array([0, -1., 0]))
    mocap_neu.install(out, SRC / 'cmu', palm)
proportions.clips(out, oldFrames, [q for n, c in mocap_neu.CLIPS.items() for q in (n, c.get('mirror')) if q] if (SRC / 'cmu').is_dir() else [])
doc['extensionsUsed'] = sorted({*doc.get('extensionsUsed', []), 'KHR_mesh_quantization'}); doc['extensionsRequired'] = sorted({*doc.get('extensionsRequired', []), 'KHR_mesh_quantization'})
# Clips: Drehungen in 16 Bit, gleiche Zeitreihen und Spuren nur einmal speichern
seen = {}
def raw(i):
    a = doc['accessors'][i]; v = doc['bufferViews'][a['bufferView']]; k = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[a['type']] * {5126: 4, 5122: 2, 5120: 1}[a['componentType']]
    o = v.get('byteOffset', 0) + a.get('byteOffset', 0); assert v.get('byteStride', k) == k; return bytes(out.data[o:o + k * a['count']])
for an in doc['animations']:
    for s in an['samplers']:
        for q in ('input', 'output'):
            a = doc['accessors'][s[q]]; b = raw(s[q]); key = (a['type'], a['componentType'], b)
            if key not in seen:
                if a['type'] == 'VEC4' and a['componentType'] == 5126: seen[key] = out.attribute([tuple(int(x) for x in r) for r in np.round(np.clip(np.frombuffer(b, '<f4').reshape(-1, 4), -1, 1) * 32767)], 'VEC4', 5122, True)
                else: seen[key] = out.attribute([tuple(r) for r in np.frombuffer(b, {5126: '<f4', 5122: '<i2'}[a['componentType']]).reshape(a['count'], -1).tolist()], a['type'], a['componentType'], a.get('normalized', False), bounds=q == 'input')
            s[q] = seen[key]
out.save(ROOT / 'player_neu.glb'); print('Dreiecke je Figur', total, 'Datei', (ROOT / 'player_neu.glb').stat().st_size)
