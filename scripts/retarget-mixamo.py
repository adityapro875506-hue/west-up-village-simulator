"""Retargets Mixamo FBX animations onto a Mixamo-rigged GLB and writes compact JSON clips.
Usage: python3 retarget-mixamo.py model.glb out.json idle=Idle.fbx walk=Walking.fbx run=Running.fbx
Root motion (horizontal hip travel) is removed; the physics controller moves the player."""
import json, re, struct, sys, zlib
import numpy as np

TICKS = 46186158000.0

def qmul(a, b):
    ax, ay, az, aw = a; bx, by, bz, bw = b
    return np.array([aw*bx+ax*bw+ay*bz-az*by, aw*by-ax*bz+ay*bw+az*bx,
                     aw*bz+ax*by-ay*bx+az*bw, aw*bw-ax*bx-ay*by-az*bz])
def qinv(q): return q * np.array([-1, -1, -1, 1])
def qrot(q, v): return qmul(qmul(q, np.append(v, 0)), qinv(q))[:3]
def qaxis(axis, deg):
    h = np.radians(deg) / 2
    q = np.zeros(4); q[axis] = np.sin(h); q[3] = np.cos(h); return q
def euler(d): return qmul(qaxis(2, d[2]), qmul(qaxis(1, d[1]), qaxis(0, d[0])))  # FBX XYZ order
def qfrom(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b)
    q = np.append(np.cross(a, b), 1 + a @ b); return q / np.linalg.norm(q)

# ---------- FBX ----------
def read_fbx(path):
    data = open(path, 'rb').read()
    version = struct.unpack_from('<I', data, 23)[0]
    head, size = ('<QQQ', 24) if version >= 7500 else ('<III', 12)
    def node(o):
        end, count, _ = struct.unpack_from(head, data, o); o += size
        n = data[o]; name = data[o+1:o+1+n].decode(); o += 1 + n
        if end == 0: return None, o
        props = []
        for _ in range(count):
            t = chr(data[o]); o += 1
            if t in 'YCIFDL':
                f = {'Y': 'h', 'C': '?', 'I': 'i', 'F': 'f', 'D': 'd', 'L': 'q'}[t]
                props.append(struct.unpack_from('<' + f, data, o)[0]); o += struct.calcsize(f)
            elif t in 'SR':
                n = struct.unpack_from('<I', data, o)[0]; props.append(data[o+4:o+4+n]); o += 4 + n
            else:
                length, encoding, n = struct.unpack_from('<III', data, o); o += 12
                raw = data[o:o+n]; o += n
                if encoding: raw = zlib.decompress(raw)
                props.append(np.frombuffer(raw, {'f': '<f4', 'd': '<f8', 'l': '<i8', 'i': '<i4', 'b': '?'}[t], length))
        children = []
        while o < end:
            child, o = node(o)
            if child is None: break
            children.append(child)
        return (name, props, children), end
    roots, o = [], 27
    while True:
        r, o = node(o)
        if r is None: return roots
        roots.append(r)

def clean(name): return re.sub(r'^mixamorig\d*:?', '', name)

def load_anim(path):
    top = {n[0]: n for n in read_fbx(path)}
    models, curve_nodes, curves = {}, {}, {}
    for name, props, children in top['Objects'][2]:
        ident = props[0]
        if name == 'Model':
            p70 = {c[1][0].decode(): c[1][4:] for k in children if k[0] == 'Properties70' for c in k[2]}
            models[ident] = {'name': clean(props[1].split(b'\0')[0].decode()), 'parent': None,
                             't': np.array(p70.get('Lcl Translation', [0, 0, 0]), float),
                             'r': np.array(p70.get('Lcl Rotation', [0, 0, 0]), float),
                             'pre': np.array(p70.get('PreRotation', [0, 0, 0]), float), 'anim': {}}
        elif name == 'AnimationCurveNode': curve_nodes[ident] = {}
        elif name == 'AnimationCurve':
            d = {c[0]: c[1][0] for c in children if c[1]}
            curves[ident] = (d['KeyTime'] / TICKS, d['KeyValueFloat'].astype(float))
    links = [c[1] for c in top['Connections'][2]]
    for l in links:
        kind, child, parent = l[0], l[1], l[2]
        if kind == b'OO' and child in models and parent in models: models[child]['parent'] = parent
        if kind == b'OP' and child in curves and parent in curve_nodes:
            curve_nodes[parent]['XYZ'.index(l[3].decode()[-1])] = curves[child]
    for l in links:
        if l[0] == b'OP' and l[1] in curve_nodes and l[2] in models:
            key = {b'Lcl Translation': 't', b'Lcl Rotation': 'r'}.get(l[3])
            if key: models[l[2]]['anim'][key] = curve_nodes[l[1]]
    return models

def world(models, time):
    """World rotation and position of every bone by name; time=None gives the rest pose."""
    done = {}
    def solve(i):
        if i in done: return done[i]
        m = models[i]; value = {}
        for key in ('t', 'r'):
            v = m[key].copy()
            if time is not None:
                for axis, (times, values) in m['anim'].get(key, {}).items():
                    v[axis] = np.interp(time, times, values)
            value[key] = v
        q = qmul(euler(m['pre']), euler(value['r'])); p = value['t']
        if m['parent'] is not None:
            pq, pp = solve(m['parent']); p = pp + qrot(pq, p); q = qmul(pq, q)
        done[i] = (q, p); return done[i]
    return {m['name']: solve(i) for i, m in models.items()}

# ---------- GLB ----------
def matrix_q(m):
    r = m[:3, :3] / np.linalg.norm(m[:3, :3], axis=0)
    w = np.sqrt(max(0, 1 + np.trace(r))) / 2
    x = np.copysign(np.sqrt(max(0, 1 + r[0,0] - r[1,1] - r[2,2])) / 2, r[2,1] - r[1,2])
    y = np.copysign(np.sqrt(max(0, 1 - r[0,0] + r[1,1] - r[2,2])) / 2, r[0,2] - r[2,0])
    z = np.copysign(np.sqrt(max(0, 1 - r[0,0] - r[1,1] + r[2,2])) / 2, r[1,0] - r[0,1])
    return np.array([x, y, z, w])

def local_matrix(n):
    if 'matrix' in n: return np.array(n['matrix']).reshape(4, 4).T
    x, y, z, w = n.get('rotation', [0, 0, 0, 1])
    m = np.eye(4)
    m[:3, :3] = [[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)],
                 [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)],
                 [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]]
    m[:3, :3] *= n.get('scale', [1, 1, 1])
    m[:3, 3] = n.get('translation', [0, 0, 0])
    return m

def load_glb(path):
    data = open(path, 'rb').read()
    n = struct.unpack_from('<I', data, 12)[0]
    gltf = json.loads(data[20:20+n])
    parent = {c: i for i, node in enumerate(gltf['nodes']) for c in node.get('children', [])}
    mats = {}
    def mat(i):
        if i not in mats:
            m = local_matrix(gltf['nodes'][i])
            mats[i] = mat(parent[i]) @ m if i in parent else m
        return mats[i]
    bones = {}
    for i in gltf['skins'][0]['joints']:
        name = gltf['nodes'][i]['name']
        if name != '_rootJoint': bones[re.sub(r'_\d+$', '', name)] = i
    return gltf, data[28+n:], parent, mat, bones

def retarget(glb, models):
    gltf, _, parent, mat, bones = glb
    rest = world(models, None)
    # Turn the animation to face the same way as the model (hip line: left minus right).
    side = mat(bones['LeftUpLeg'])[:3, 3] - mat(bones['RightUpLeg'])[:3, 3]
    turn = qfrom(np.array([1.0, 0, 0]), np.array([side[0], 0, side[2]]))
    def turned(pose): return {n: (qmul(qmul(turn, q), qinv(turn)), qrot(turn, p)) for n, (q, p) in pose.items()}
    rest = turned(rest)
    missing = sorted(set(bones) - set(rest))
    # Eyes have no animation and simply ride on the head; anything else is a mismatch.
    if set(missing) - {'LeftEye', 'RightEye'}: sys.exit(f'bones missing from animation: {missing}')
    bones = {b: i for b, i in bones.items() if b in rest}
    tq = {b: matrix_q(mat(i)) for b, i in bones.items()}
    tp = {b: mat(i)[:3, 3] for b, i in bones.items()}
    by_node = {i: b for b, i in bones.items()}
    order = sorted(bones, key=lambda b: (lambda f: f(f, bones[b]))(lambda f, i: 1 + f(f, parent[i]) if i in parent else 0))
    # Align each limb's rest direction, so T-pose/A-pose differences do not carry over.
    chain = {'Arm': 'ForeArm', 'ForeArm': 'Hand', 'UpLeg': 'Leg', 'Leg': 'Foot'}
    align = {}
    for side in ('Left', 'Right'):
        for a, b in chain.items():
            a, b = side + a, side + b
            align[a] = qfrom(tp[b] - tp[a], rest[b][1] - rest[a][1])
        align[side + 'Hand'] = align[side + 'ForeArm']
    fixed = {b: qmul(align.get(b, np.array([0, 0, 0, 1.0])), tq[b]) for b in bones}
    for b in order:  # fingers follow their hand's correction
        m = re.match(r'(Left|Right)Hand(Thumb|Index|Middle|Ring|Pinky)', b)
        if m: fixed[b] = qmul(align[m[1] + 'Hand'], tq[b])
    times = max((t for m in models.values() for c in m['anim'].values() for t, _ in c.values()), key=len)
    duration = times[-1] - times[0]
    stamps = np.linspace(times[0], times[-1], int(round(duration * 30)) + 1)
    hip_scale = tp['Hips'][1] / rest['Hips'][1][1]
    frames = [turned(world(models, t)) for t in stamps]
    mean_y = np.mean([f['Hips'][1][1] for f in frames])
    rotations = {b: [] for b in order}; hips = []
    hip_parent = np.linalg.inv(mat(parent[bones['Hips']]))
    for frame in frames:
        wq = {}
        for b in order:
            wq[b] = qmul(qmul(frame[b][0], qinv(rest[b][0])), fixed[b])
            p = parent[bones[b]]
            pq = wq[by_node[p]] if p in by_node else matrix_q(mat(p))
            local = qmul(qinv(pq), wq[b]); local /= np.linalg.norm(local)
            if rotations[b] and rotations[b][-1] @ local < 0: local = -local
            rotations[b].append(local)
        # Vertical bob only; X and Z stay at rest so the clip never moves the player.
        lift = (frame['Hips'][1][1] - mean_y) * hip_scale + (mean_y - rest['Hips'][1][1]) * hip_scale
        pos = tp['Hips'] + np.array([0, lift, 0])
        hips.append((hip_parent @ np.append(pos, 1))[:3])
    names = {b: gltf['nodes'][bones[b]]['name'] for b in order}
    return {'duration': round(float(duration), 4), 'times': [round(float(t - stamps[0]), 4) for t in stamps],
            # Fingers keep the model's own relaxed shape; Mixamo's curl badly on these hands.
            'rotations': {names[b]: [round(float(v), 4) for q in rotations[b] for v in q]
                          for b in order if not re.match(r'(Left|Right)Hand(Thumb|Index|Middle|Ring|Pinky)', b)},
            'position': {names['Hips']: [round(float(v), 5) for p in hips for v in p]}}

if __name__ == '__main__':
    glb = load_glb(sys.argv[1])
    clips = {}
    for arg in sys.argv[3:]:
        name, path = arg.split('=', 1)
        clips[name] = retarget(glb, load_anim(path))
        print(name, clips[name]['duration'], 's', len(clips[name]['times']), 'frames')
    side = glb[3](glb[4]['LeftUpLeg'])[:3, 3] - glb[3](glb[4]['RightUpLeg'])[:3, 3]
    # Rotation that makes the model face +Z, the game's forward.
    yaw = round(float(np.arctan2(side[2], side[0])), 4)
    json.dump({'yaw': yaw, 'clips': clips}, open(sys.argv[2], 'w'), separators=(',', ':'))
