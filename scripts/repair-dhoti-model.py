"""One-off repair of the Sketchfab export "Indian Man In Dhoti": every part except the dhoti
was stored at the wrong scale relative to the shared skeleton. Rewrites vertex positions and
normals only; skeleton, skin weights and textures are untouched.
Usage: python3 repair-dhoti-model.py original.glb repaired.glb"""
import importlib, json, struct, sys, os
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
R = importlib.import_module('retarget-mixamo')

SCALE, SHIFT = 0.628, np.array([0.021, 0.0, 0.0])  # fitted on the eye bones and the floor
AS_EXPORTED = {'Material.001', 'Material.002'}      # the dhoti already fits

data = bytearray(open(sys.argv[1], 'rb').read())
gltf, _, _, mat, _ = R.load_glb(sys.argv[1])
start = 28 + struct.unpack_from('<I', data, 12)[0]
skin = gltf['skins'][0]
def view(index):
    a = gltf['accessors'][index]; v = gltf['bufferViews'][a['bufferView']]
    return a, start + v.get('byteOffset', 0) + a.get('byteOffset', 0), v.get('byteStride', 0)
_, offset, _ = view(skin['inverseBindMatrices'])
ibm = np.frombuffer(bytes(data[offset+64:offset+128]), '<f4').reshape(4, 4).T
skinning = (mat(skin['joints'][1]) @ ibm)[:3, :3]   # identical for every body joint (0 is the root)
upright = np.round(skinning / np.linalg.norm(skinning, axis=0))

done = set()
for mesh in gltf['meshes']:
    for prim in mesh['primitives']:
        if gltf['materials'][prim['material']]['name'] in AS_EXPORTED: continue
        for key in ('POSITION', 'NORMAL'):
            index = prim['attributes'][key]
            if index in done: continue
            done.add(index)
            accessor, offset, stride = view(index)
            step = stride or 12
            values = np.array([struct.unpack_from('<3f', data, offset + i * step) for i in range(accessor['count'])])
            if key == 'POSITION':
                out = (SCALE * values @ upright.T + SHIFT) @ np.linalg.inv(skinning).T
                accessor['min'] = out.min(0).tolist(); accessor['max'] = out.max(0).tolist()
            else:
                out = values @ upright.T @ skinning
                out /= np.linalg.norm(out, axis=1, keepdims=True) + 1e-12
            for i, value in enumerate(out):
                struct.pack_into('<3f', data, offset + i * step, *value)

text = json.dumps(gltf, separators=(',', ':')).encode()
text += b' ' * (-len(text) % 4)
rest = bytes(data[start-8:])
with open(sys.argv[2], 'wb') as f:
    f.write(struct.pack('<4sII', b'glTF', 2, 20 + len(text) + len(rest)))
    f.write(struct.pack('<I4s', len(text), b'JSON') + text + rest)
