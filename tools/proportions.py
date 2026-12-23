"""Körperproportionen für player_neu.glb.

Das Skelett aus player.glb hat zu kurze Beine und Oberarme, schmale Hüften und einen langen Hals. blender_build_neu.py baut
Körper und Kleidung weiter auf diesem Skelett; beim Export verschiebt warp() Netze und Gelenke gemeinsam auf Maße eines
sportlichen Jugendlichen. Die Größe bleibt 1,86 m (vor MODEL_SCALE), Knotennamen und Drehungen bleiben gleich.
clips() passt danach die Clips an: Fußhöhe und Hüfte an die Beine, Hände am Ball und beim Klatschen an die Arme.
"""
import struct
import numpy as np
from mathutils import Matrix, Quaternion, Vector

# Höhe im alten Skelett → neu: Sohle, Knöchel, Knie, Hüfte, Schulter, Kinn, Scheitel
Y0 = [-1, 0, .104, .532, .932, 1.441, 1.585, 1.862, 2.862]
Y1 = [-1, 0, .104, .544, .987, 1.485, 1.600, 1.863, 2.812]
# Abstand zur Mitte in Schulterhöhe: Hals, Schulter, Ellbogen, Handgelenk (Hand nur verschoben)
X0 = [0, .100, .192, .466, .739, 1.739]
X1 = [0, .100, .203, .512, .784, 1.784]
HEAD = .95      # Kopf wieder in natürlicher Größe
HIPS = .012     # Hüftgelenke weiter auseinander, läuft bis zum Fuß aus
def ramp(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
_y = np.linspace(-.2, 2.2, 2401); _k = np.hanning(43); _k /= _k.sum()
_t = np.interp(_y, Y0, Y1); _t[21:-21] = np.convolve(_t, _k, 'valid')      # Übergänge weich, sonst knickt das Licht
def warp(P):
    P = np.atleast_2d(np.asarray(P, float)); x, y, z = P.T; ax = np.abs(x); q = P.copy()
    trunk = np.interp(y, _y, _t); arm = ramp(.11, .19, ax) * ramp(1.30, 1.40, y)
    q[:, 1] = trunk * (1 - arm) + (y + Y1[5] - Y0[5]) * arm      # Arme nicht stauchen
    up = ramp(1.24, 1.38, y) * (1 - ramp(1.57, 1.60, y) * (ax < .3)); wide = ax * (1 - up) + np.interp(ax, X0, X1) * up
    wide = wide + HIPS * ramp(.0, .06, ax) * ramp(.12, .85, y) * (1 - ramp(.98, 1.12, y)) * (ax < .5)
    h = 1 + (HEAD - 1) * ramp(1.52, 1.61, y) * (ax < .3)
    q[:, 0] = np.sign(x) * wide * h; q[:, 2] = z * h
    return q
def warpNormals(P, N):
    P = np.asarray(P, float); N = np.asarray(N, float); e = 1e-4
    J = np.stack([(warp(P + d) - warp(P - d)) / (2 * e) for d in np.eye(3) * e], 2)      # J[:, i, j] = dq_i / dp_j
    n = np.linalg.solve(np.transpose(J, (0, 2, 1)), N[:, :, None])[:, :, 0]; return n / np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]

def skeleton(out):
    """Gelenke versetzen. Gibt die alten Knotenrahmen für clips() zurück."""
    nodes = out.doc['nodes']; old = {i: m.copy() for i, m in out.frames.items()} if isinstance(out.frames, dict) else [m.copy() for m in out.frames]
    parent = {c: i for i, n in enumerate(nodes) for c in n.get('children', [])}
    for i in out.joints + [out.names['BALL']]:
        m = out.frames[i].copy(); m.translation = Vector(warp(np.array(m.translation))[0]); out.frames[i] = m
    for i in out.joints + [out.names['BALL']]:
        if i in parent: nodes[i]['translation'] = list((out.frames[parent[i]].inverted() @ out.frames[i]).translation)
    return old

GRIP = ('catch', 'pass', 'passO', 'clap')      # hier berühren sich Hände und Ball bzw. die Hände
def clips(out, old, skip, log=print):
    g = out.doc; nodes = g['nodes']; names = out.names; new = out.frames
    parent = {c: i for i, n in enumerate(nodes) for c in n.get('children', [])}
    body = [i for i in range(len(nodes)) if nodes[i].get('name', '').startswith('DEF-') and not any(q in nodes[i]['name'] for q in ('f_', 'thumb'))]
    depth = lambda i: 0 if i not in parent else 1 + depth(parent[i])
    body.sort(key=depth); hips = names['DEF-hips']; ballI = names['BALL']
    def local(fr, i): return fr[parent[i]].inverted() @ fr[i]
    L0 = {i: local(old, i) for i in body}; L1 = {i: local(new, i) for i in body}
    def data(a):
        a = g['accessors'][a]; v = g['bufferViews'][a['bufferView']]; k = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        t, s = {5126: ('<f4', 1), 5122: ('<i2', 32767)}[a['componentType']]
        return np.frombuffer(bytes(out.data[o:o + a['count'] * k * np.dtype(t).itemsize]), t).reshape(-1, k).astype(float) / s
    legs = (new[names['DEF-thigh.L']].translation.y - new[names['DEF-foot.L']].translation.y) / (old[names['DEF-thigh.L']].translation.y - old[names['DEF-foot.L']].translation.y)
    for an in g['animations']:
        if an['name'] in skip: continue
        tr = {}
        for c in an['channels']: s = an['samplers'][c['sampler']]; tr[c['target']['node'], c['target']['path']] = (data(s['input'])[:, 0], data(s['output']), c)
        T = max(t[-1] for t, _, _ in tr.values()); times = np.linspace(0, T, max(2, int(round(T * 48)) + 1))
        def at(i, path, t):
            ts, v, _ = tr[i, path]; k = int(np.clip(np.searchsorted(ts, t, 'right') - 1, 0, max(0, len(ts) - 2))); k1 = min(k + 1, len(ts) - 1); u = 0 if k1 == k else float(np.clip((t - ts[k]) / (ts[k1] - ts[k]), 0, 1))
            if path == 'translation': return Vector(v[k] * (1 - u) + v[k1] * u)
            q = lambda r: Quaternion((r[3], r[0], r[1], r[2])).normalized()
            return q(v[k]).slerp(q(v[k1]), u)
        def pose(L, fr, t, hip=None):
            w = {}
            for i in body:
                m = L[i]; tl = (hip if hip is not None else at(i, 'translation', t)) if i == hips and (i, 'translation') in tr else m.to_translation()
                r = at(i, 'rotation', t) if (i, 'rotation') in tr else m.to_quaternion()
                p = parent[i]; w[i] = (w[p] if p in w else fr[p]) @ Matrix.LocRotScale(tl, r, None)
            return w
        def low(w, fr):      # tiefster Punkt der Sohle
            y = []
            for s in ('.L', '.R'):
                f, o = names['DEF-foot' + s], names['DEF-toe' + s]
                for i, z in ((f, -.10), (f, .06), (o, .04)):
                    q = fr[i].translation; p = Vector((q.x, 0, (fr[f].translation.z if i == f else q.z) + z)); y.append((w[i] @ (fr[i].inverted() @ p)).y)
            return min(y)
        root = new[parent[hips]]; Hn, Bn, arms = [], [], {}
        for t in times:
            a = pose(L0, old, t); h = a[hips].translation.copy(); r0 = old[hips].translation
            h = Vector((h.x * legs, new[hips].translation.y + (h.y - r0.y) * legs, new[hips].translation.z + (h.z - r0.z) * legs)); b = pose(L1, new, t, root.inverted() @ h)
            h.y += low(a, old) - low(b, new); hip = root.inverted() @ h; b = pose(L1, new, t, hip); Hn.append(tuple(hip))
            mid = lambda w: (w[names['DEF-upper_arm.L']].translation + w[names['DEF-upper_arm.R']].translation) / 2
            hand = lambda w: (w[names['DEF-hand.L']].translation + w[names['DEF-hand.R']].translation) / 2
            grip = an['name'] in GRIP; move = (mid(b) - mid(a)) if grip else hand(b) - hand(a)
            if (ballI, 'translation') in tr: Bn.append(tuple(new[parent[ballI]].inverted() @ (old[parent[ballI]] @ at(ballI, 'translation', t) + move)) if ballI in parent else tuple(at(ballI, 'translation', t) + move))
            if not grip: continue
            for s in ('.L', '.R'):      # Hände wieder genau an ihren Platz, Ellbogen in derselben Ebene
                U, E, H = (names['DEF-' + q + s] for q in ('upper_arm', 'forearm', 'hand')); A, B, C = (b[i].translation.copy() for i in (U, E, H))
                tgt = a[H].translation + move; l1, l2 = (B - A).length, (C - B).length; d = tgt - A; n = min(d.length, (l1 + l2) * .995); d.normalize()
                x = (l1 * l1 - l2 * l2 + n * n) / (2 * n); e = a[E].translation - a[U].translation; e -= d * e.dot(d); e.normalize(); el = A + d * x + e * max(0, l1 * l1 - x * x) ** .5
                qu = (B - A).rotation_difference(el - A) @ b[U].to_quaternion(); fo = (B - A).rotation_difference(el - A) @ b[E].to_quaternion()
                qe = ((B - A).rotation_difference(el - A) @ (C - B)).rotation_difference(A + d * n - el) @ fo; qh = a[H].to_quaternion()
                for i, q in ((U, b[parent[U]].to_quaternion().inverted() @ qu), (E, qu.inverted() @ qe), (H, qe.inverted() @ qh)):
                    q.normalize(); r = arms.setdefault(i, [])
                    if r and q.dot(r[-1]) < 0: q.negate()
                    r.append(q)
        inp = out.attribute([(float(t),) for t in times], 'SCALAR', bounds=True)
        def put(i, path, rows, kind):
            c = tr[i, path][2]; an['samplers'].append(dict(input=inp, output=out.attribute(rows, kind), interpolation='LINEAR')); c['sampler'] = len(an['samplers']) - 1
        put(hips, 'translation', Hn, 'VEC3')
        if Bn: put(ballI, 'translation', Bn, 'VEC3')
        for i, r in arms.items():
            if (i, 'rotation') in tr: put(i, 'rotation', [(q.x, q.y, q.z, q.w) for q in r], 'VEC4')
        used = sorted({c['sampler'] for c in an['channels']}); re = {o: k for k, o in enumerate(used)}; an['samplers'] = [an['samplers'][o] for o in used]
        for c in an['channels']: c['sampler'] = re[c['sampler']]
    log('Beine', round(legs, 3), 'Clips angepasst', len(g['animations']) - len(skip))
