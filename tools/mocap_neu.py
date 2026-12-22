"""Echte Basketball-Bewegungen für player_neu.glb.

Vorlage: CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu, frei verwendbar, aber kein Weiterverkauf der Daten), BVH-Fassung von B. Hahne
(cgspeed), z. B. aus https://github.com/una-dinosauria/cmu-mocap. Wird von blender_build_neu.py aufgerufen und ersetzt
in den Clips gleichen Namens die Spuren von Körper, Armen und Beinen. Finger bleiben aus dem alten Clip.

Die Sprunghöhe steckt nicht in den Clips (actJY in js/rig.js). Zeitpunkte von Absprung, Ballabgabe und Landung sind
deshalb über WARP auf die Zeiten im Spiel gelegt.
"""
import numpy as np, struct
from mathutils import Matrix, Quaternion, Vector
from blender_retarget import MODEL_SCALE

UNIT = .0564      # BVH-Einheit in Metern
BONES = {'DEF-hips': 'Hips', 'DEF-spine.001': 'LowerBack', 'DEF-spine.002': 'Spine', 'DEF-spine.003': 'Spine1', 'DEF-neck': 'Neck', 'DEF-head': 'Head'}
for s, n in (('.L', 'Left'), ('.R', 'Right')):
    BONES.update({'DEF-shoulder' + s: n + 'Shoulder', 'DEF-upper_arm' + s: n + 'Arm', 'DEF-forearm' + s: n + 'ForeArm', 'DEF-hand' + s: n + 'Hand',
                  'DEF-thigh' + s: n + 'UpLeg', 'DEF-shin' + s: n + 'Leg', 'DEF-foot' + s: n + 'Foot', 'DEF-toe' + s: n + 'ToeBase'})
NEXT = {'DEF-upper_arm': ('DEF-forearm', 'ForeArm'), 'DEF-forearm': ('DEF-hand', 'Hand'), 'DEF-thigh': ('DEF-shin', 'Leg'), 'DEF-shin': ('DEF-foot', 'Foot')}
# name: Datei, Stützstellen (Zeit im Clip → Bild der Aufnahme), stehendes Bild zum Eichen, Art
CLIPS = {
    'shot':   dict(f='124_05', warp=[(0, 352), (.14, 384), (.24, 402), (.62, 446), (1., 492)], still=('124_05', 20), auf=.55, kopf=.6, jump=True, face=400),
    'layup':  dict(f='124_06', warp=[(0, 366), (.28, 409), (.62, 452), (.85, 478)], still=('124_06', 20), auf=.35, kopf=.5, jump=True, face=400, mirror='layupM'),
    'crouch': dict(f='102_24', warp=[(0, 226), (1.25, 300)], still=('102_24', 1), kopf=.75, pingpong=True, face=260),
    'sprint': dict(f='102_10', warp=[(0, 2), (.625, 77)], still=('102_24', 1), kopf=.4, takt=.168, loop=True, move=True),
    'slideM': dict(f='102_26', warp=[(0, 233), (.375, 278)], still=('102_24', 1), loop=True, face='mean', kopf=.75, mirror='slide'),
}
def read(fn):
    L = open(fn).read().split('\n'); J, st, i, ch = [], [], 0, 0
    while True:
        p = L[i].split(); i += 1
        if not p: continue
        if p[0] in ('ROOT', 'JOINT'): J.append(dict(n=p[1], p=st[-1] if st else -1, o=None, c=[])); st.append(len(J) - 1)
        elif p[0] == 'End': st.append(-2)
        elif p[0] == 'OFFSET' and st[-1] != -2: J[st[-1]]['o'] = np.array([float(x) for x in p[1:]])
        elif p[0] == 'CHANNELS': J[st[-1]]['c'] = [(ch + k, x) for k, x in enumerate(p[2:])]; ch += int(p[1])
        elif p[0] == '}': st.pop()
        elif p[0] == 'MOTION': break
    n = int(L[i].split()[1]); D = np.array([[float(x) for x in l.split()] for l in L[i + 2:i + 2 + n]])
    def rot(ax, a):
        c, s = np.cos(a), np.sin(a); z = np.zeros_like(c); o = np.ones_like(c)
        return np.moveaxis(np.array({'X': [[o, z, z], [z, c, -s], [z, s, c]], 'Y': [[c, z, s], [z, o, z], [-s, z, c]], 'Z': [[c, -s, z], [s, c, z], [z, z, o]]}[ax]), 2, 0)
    R, P = [], []
    for j in J:
        r = np.broadcast_to(np.eye(3), (n, 3, 3)); t = np.broadcast_to(j['o'], (n, 3)).copy()
        for k, c in j['c']:
            if 'pos' in c: t[:, 'XYZ'.index(c[0])] = D[:, k]
            else: r = r @ rot(c[0], np.radians(D[:, k]))
        if j['p'] >= 0: P.append(P[j['p']] + np.einsum('nij,nj->ni', R[j['p']], t)); R.append(R[j['p']] @ r)
        else: P.append(t); R.append(r)
    rest = []
    for j in J: rest.append(j['o'] * 0 if j['p'] < 0 else rest[j['p']] + j['o'])
    return {j['n']: i for i, j in enumerate(J)}, np.array(R), np.array(P) * UNIT, np.array(rest) * UNIT
def between(a, b): return np.array(Vector(a).rotation_difference(Vector(b)).to_matrix())
def yaw(v): a = np.arctan2(v[0], v[2]); c, s = np.cos(a), np.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def qmat(m): return Matrix(m.tolist()).to_quaternion()

def install(out, folder, palm, log=print):
    """palm: je Seite (Mitte der Handfläche, Normale) in Koordinaten des Handknochens (Meter, unskaliert)."""
    g = out.doc; nodes = g['nodes']; names = out.names; frames = out.frames
    parent = {c: i for i, n in enumerate(nodes) for c in n.get('children', [])}
    restR = {n: np.array(frames[names[n]].to_quaternion().to_matrix()) for n in BONES}; restP = {n: np.array(frames[names[n]].translation) for n in BONES}
    cache = {}; info = {}
    def load(f):
        if f not in cache: cache[f] = read(folder / (f + '.bvh'))
        return cache[f]
    def make(name, c):
        ix, R, P, rest = load(c['f']); ix0, R0, P0, _ = load(c['still'][0]); f0 = c['still'][1]
        scale = (restP['DEF-thigh.L'][1] - restP['DEF-foot.L'][1]) / (np.linalg.norm(rest[ix['LeftLeg']] - rest[ix['LeftUpLeg']]) + np.linalg.norm(rest[ix['LeftFoot']] - rest[ix['LeftLeg']]))
        A = {}
        for b, s in BONES.items():
            side = b[-2:] if b[-2:] in ('.L', '.R') else ''; k = b[:-2] if side else b
            if k in NEXT:
                t, u = NEXT[k]; A[b] = between(restP[t + side] - restP[b], rest[ix[('Left' if side == '.L' else 'Right') + u]] - rest[ix[s]])
            elif k in ('DEF-foot', 'DEF-toe', 'DEF-head', 'DEF-neck'):     # im Stand eichen: Sohle flach, Blick geradeaus
                r = R0[ix0[s], f0]; A[b] = r.T @ yaw((R0[ix0['Hips'], f0] if k in ('DEF-head', 'DEF-neck') else r) @ np.array([0, 0, 1.]))
            elif k == 'DEF-hand': A[b] = A['DEF-forearm' + side]
            else: A[b] = np.eye(3)
        ts = [x[0] for x in c['warp']]; fs = [x[1] for x in c['warp']]; T = ts[-1]; n = int(round(T * 48)); times = np.linspace(0, T, n + 1)
        if c.get('jump'):      # weicher Zeitverlauf durch die Stützstellen
            import math; d = np.gradient(fs, ts); at = []
            for t in times:
                k = min(len(ts) - 2, max(0, np.searchsorted(ts, t, 'right') - 1)); h = ts[k + 1] - ts[k]; u = (t - ts[k]) / h; at.append((2*u**3-3*u**2+1)*fs[k]+(u**3-2*u**2+u)*h*d[k]+(-2*u**3+3*u**2)*fs[k+1]+(u**3-u**2)*h*d[k+1])
            at = np.array(at)
        else: at = np.interp(times, ts, fs)
        F = np.clip(np.round(at).astype(int), 1, R.shape[1] - 1)
        hz = R[ix['Hips'], :, :, 2]
        if c.get('move'): d = P[0, F[-1]] - P[0, F[0]]
        elif c.get('face') == 'mean': d = hz[F].mean(0)
        else: d = (hz[c['face']] + R[ix['Spine1'], c['face'], :, 2]) / 2
        Y = yaw(d).T
        rot = {b: np.array([Y @ R[ix[s], k] @ A[b] @ restR[b] for k in F]) for b, s in BONES.items()}
        # Rücken etwas aufrechter, Kopf ruhiger: Den Blick zum Ball dreht das Spiel selbst
        for i in range(len(F)):
            u = rot['DEF-spine.003'][i] @ restR['DEF-spine.003'].T @ np.array([0, 1., 0]); q = np.array(Quaternion().slerp(qmat(between(u, np.array([0, 1., 0]))), c.get('auf', 0)).to_matrix())
            for b in rot:
                if not any(x in b for x in ('thigh', 'shin', 'foot', 'toe')): rot[b][i] = q @ rot[b][i]
            for b, w in (('DEF-neck', c.get('kopf', 0) * .5), ('DEF-head', c.get('kopf', 0))): rot[b][i] = np.array(qmat(rot[b][i]).slerp(qmat(restR[b]), w).to_matrix())
        hip = np.array([Y @ P[0, k] for k in F]) * scale
        hip[:, [0, 2]] -= hip[0, [0, 2]] + np.linspace(0, 1, n + 1)[:, None] * (hip[-1] - hip[0])[[0, 2]]
        if not c.get('jump'): hip[:, [0, 2]] -= hip[:, [0, 2]].mean(0)
        hip[:, 2] += restP['DEF-hips'][2]
        toe = np.minimum(P[ix['LeftToeBase'], :, 1], P[ix['RightToeBase'], :, 1]); floor = np.percentile(toe, 3); lift = np.maximum(0, toe[F] - floor - .012) * scale * (0 if c.get('jump') else 1)
        dist = np.linalg.norm((P[0, F[-1]] - P[0, F[0]])[[0, 2]]) * scale
        return finish(name, c, times, rot, hip, lift, dist)
    def finish(name, c, times, rot, hip, lift, dist):
        n = len(times)
        if c.get('loop'):      # Anfang und Ende schließen
            for b, r in rot.items():
                fix = qmat(r[-1] ).inverted() @ qmat(r[0])
                for i in range(n):
                    rot[b][i] = np.array((qmat(r[i]) @ Quaternion().slerp(fix, i / (n - 1))).to_matrix())
            hip += np.linspace(0, 1, n)[:, None] * (hip[0] - hip[-1]); lift = lift + np.linspace(0, 1, n) * (lift[0] - lift[-1])
            if c.get('takt'):      # Schrittphase wie bei den übrigen Laufclips, sonst mischen sich gegenläufige Beine
                i = (np.arange(n) + int(round(c['takt'] * (n - 1)))) % (n - 1); rot = {b: r[i] for b, r in rot.items()}; hip = hip[i]; lift = lift[i]
        if c.get('pingpong'):
            i = list(range(n)) + list(range(n - 2, -1, -1)); u = np.array(i) / (n - 1); u = (1 - np.cos(np.pi * u)) / 2 * (n - 1); i = np.round(u).astype(int)
            rot = {b: r[i] for b, r in rot.items()}; hip = hip[i]; lift = lift[i]; times = np.linspace(0, times[-1] * 2.4, len(i)); n = len(i)
        pos = fk(rot, hip)
        low = np.min([[(pos['DEF-foot' + s][i] + rot['DEF-foot' + s][i] @ restR['DEF-foot' + s].T @ q)[1] for s in ('.L', '.R') for q in SOLE[s]] for i in range(n)], axis=1)
        hip[:, 1] += lift - low; k = np.array([.25, .5, .25])
        for _ in range(2): hip[1:-1, 1] = np.convolve(hip[:, 1], k, 'valid')
        ball = grip(name, times, rot, hip) if c.get('jump') else None
        put(name, times, rot, hip, ball); info[name] = dict(dauer=round(float(times[-1]), 3), weg=round(float(dist), 3), hüfte=(round(float(hip[:, 1].min()), 2), round(float(hip[:, 1].max()), 2)))
        if c.get('mirror'):
            M = np.diag([-1., 1, 1]); sw = lambda b: b[:-1] + {'L': 'R', 'R': 'L'}[b[-1]] if b[-2:] in ('.L', '.R') else b
            r2 = {b: np.array([M @ x @ restR[sw(b)].T @ M @ restR[b] for x in rot[sw(b)]]) for b in rot}
            put(c['mirror'], times, r2, hip * [-1, 1, 1], None if ball is None else ball * [-1, 1, 1]); info[c['mirror']] = info[name]
    SOLE = {s: [np.array([0, -restP['DEF-foot' + s][1], z]) for z in (-.09, .07)] for s in ('.L', '.R')}
    SOLE = {s: v + [restP['DEF-toe' + s] - restP['DEF-foot' + s] + np.array([0, -restP['DEF-toe' + s][1], .03])] for s, v in SOLE.items()}
    order = ['DEF-hips', 'DEF-spine.001', 'DEF-spine.002', 'DEF-spine.003', 'DEF-neck', 'DEF-head'] + ['DEF-' + b + s for s in ('.L', '.R') for b in ('shoulder', 'upper_arm', 'forearm', 'hand', 'thigh', 'shin', 'foot', 'toe')]
    def up(b):
        i = parent[names[b]]
        while nodes[i]['name'] not in BONES and i in parent: i = parent[i]
        return nodes[i]['name'] if nodes[i]['name'] in BONES else None
    def fk(rot, hip):
        pos = {}
        for b in order:
            p = up(b)
            pos[b] = hip if p is None else pos[p] + np.array([r @ (restR[p].T @ (restP[b] - restP[p])) for r in rot[p]])
        return pos
    RB = .122 / MODEL_SCALE
    def grip(name, times, rot, hip):
        """Ball zwischen die Hände legen und beide Handflächen an die Kugel bringen, bis der Ball weg ist."""
        n = len(times); pos = fk(rot, hip); rel = .24 if name == 'shot' else .28; ball = np.zeros((n, 3)); s_ = {}
        for s in ('.R', '.L'):
            c, nn = palm[s]; s_[s] = (np.array([pos['DEF-hand' + s][i] + rot['DEF-hand' + s][i] @ c for i in range(n)]), np.array([rot['DEF-hand' + s][i] @ nn for i in range(n)]))
        chest = pos['DEF-spine.003']
        for i in range(n):
            mid = (s_['.R'][0][i] + s_['.L'][0][i]) / 2; own = s_['.R'][0][i] + s_['.R'][1][i] * RB; w = np.clip((times[i] - rel * .45) / (rel * .55), 0, 1); w = w * w * (3 - 2 * w); ball[i] = mid * (1 - w) + own * w
            ball[i][2] = max(ball[i][2], chest[i][2] + .26)
        for _ in range(3): ball[1:-1] = (ball[:-2] + 2 * ball[1:-1] + ball[2:]) / 4
        for s in ('.R', '.L'):
            c, nn = palm[s]; U, E, H = ('DEF-' + b + s for b in ('upper_arm', 'forearm', 'hand'))
            for i in range(n):
                t = times[i]; end = rel + (.02 if s == '.R' else -.05); w = 1 - np.clip((t - end) / .09, 0, 1); w = w * w * (3 - 2 * w)
                if w <= 0: continue
                h = rot[H][i]; cen = pos[H][i] + h @ c
                side = np.array([-1., 0, 0]) if s == '.R' else np.array([1., 0, 0])
                u = min(1, t / rel); want = side * (1 - .75 * u * (s == '.R')) + np.array([0, -.35 - .5 * u * (s == '.R'), -.30 - .55 * u * (s == '.R')]); want /= np.linalg.norm(want)      # wo die Hand am Ball liegt: seitlich, die Wurfhand wandert dahinter
                q = between(h @ nn, -want); q = np.array(Quaternion().slerp(qmat(q), w).to_matrix()); h2 = q @ h
                tgt = (ball[i] + want * RB) - h2 @ c; tgt = pos[H][i] * (1 - w) + tgt * w
                a, e, o = pos[U][i], pos[E][i], pos[H][i]; l1, l2 = np.linalg.norm(e - a), np.linalg.norm(o - e); d = tgt - a; L = min(np.linalg.norm(d), (l1 + l2) * .995); d /= np.linalg.norm(d)
                x = (l1 * l1 - l2 * l2 + L * L) / (2 * L); b = (e - a) - d * (e - a).dot(d); b /= np.linalg.norm(b); el = a + d * x + b * np.sqrt(max(0, l1 * l1 - x * x)); hn = a + d * L
                r1 = between(e - a, el - a); rot[U][i] = r1 @ rot[U][i]; fo = r1 @ rot[E][i]; r2 = between(r1 @ (o - e), hn - el); rot[E][i] = r2 @ fo; rot[H][i] = h2
        return ball
    def put(name, times, rot, hip, ball):
        clip = next(a for a in g['animations'] if a['name'] == name); old = max(g['accessors'][s['input']]['max'][0] for s in clip['samplers'])
        inp = out.attribute([(float(t),) for t in times], 'SCALAR', bounds=True); k = times[-1] / old
        scaled = {}
        for ch in clip['channels']:
            i = ch['target']['node']; b = nodes[i]['name']; path = ch['target']['path']; s = dict(clip['samplers'][ch['sampler']]); clip['samplers'].append(s); ch['sampler'] = len(clip['samplers']) - 1
            if b in rot and path == 'rotation':
                p = up(b); par = frames[parent[names[b]]].to_quaternion()
                if p: # Zwischenknoten ohne eigene Spur drehen starr mit
                    rel = frames[names[p]].to_quaternion().inverted() @ par
                rows = []
                for j in range(len(times)):
                    P_ = qmat(rot[p][j]) @ rel if p else par
                    q = P_.inverted() @ qmat(rot[b][j]); q.normalize()
                    if rows and q.dot(rows[-1]) < 0: q.negate()
                    rows.append(q)
                s.update(input=inp, output=out.attribute([(q.x, q.y, q.z, q.w) for q in rows], 'VEC4'), interpolation='LINEAR')
            elif path == 'translation' and (b == 'DEF-hips' or b == 'BALL' and ball is not None):
                inv = frames[parent[i]].inverted(); s.update(input=inp, output=out.attribute([tuple(inv @ Vector(v)) for v in (hip if b == 'DEF-hips' else ball)], 'VEC3'), interpolation='LINEAR')
            elif abs(k - 1) > .001:    # Finger: alte Spur auf die neue Länge strecken
                a = s['input']
                if a not in scaled:
                    v = g['bufferViews'][g['accessors'][a]['bufferView']]; o = v.get('byteOffset', 0) + g['accessors'][a].get('byteOffset', 0); m = g['accessors'][a]['count']
                    scaled[a] = out.attribute([(x * k,) for x in struct.unpack_from(f'<{m}f', out.data, o)], 'SCALAR', bounds=True)
                s['input'] = scaled[a]
        used = sorted({ch['sampler'] for ch in clip['channels']}); re = {o: i for i, o in enumerate(used)}; clip['samplers'] = [clip['samplers'][o] for o in used]
        for ch in clip['channels']: ch['sampler'] = re[ch['sampler']]
    for name, c in CLIPS.items(): make(name, c)
    for n, v in info.items(): log('Clip', n, v)
    return info
