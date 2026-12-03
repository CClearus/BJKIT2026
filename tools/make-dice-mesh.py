# The user's die (Game/BJKIT/Assets/Board/Ohter's/Cube.fbx) -> public/dice-mesh.json for the web roll animation
# (public/js/dice.js). Run again after changing the model: python tools/make-dice-mesh.py
import json, struct, zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
d = (ROOT / "Game/BJKIT/Assets/Board/Ohter's/Cube.fbx").read_bytes()
RED_FROM_U = 0.59   # the texture is white left of this, red right of it
assert struct.unpack_from('<I', d, 23)[0] < 7500, 'newer FBX header: update this reader'

def prop(o):
    t = chr(d[o]); o += 1
    if t in 'YCIFDL':
        f = {'Y': '<h', 'C': '<B', 'I': '<i', 'F': '<f', 'D': '<d', 'L': '<q'}[t]
        return struct.unpack_from(f, d, o)[0], o + struct.calcsize(f)
    if t in 'SR':
        n = struct.unpack_from('<I', d, o)[0]
        return d[o + 4:o + 4 + n], o + 4 + n
    n, packed, size = struct.unpack_from('<III', d, o)
    raw = d[o + 12:o + 12 + size]
    if packed: raw = zlib.decompress(raw)
    return list(struct.unpack('<%d%s' % (n, {'f': 'f', 'd': 'd', 'l': 'q', 'i': 'i', 'b': 'B'}[t]), raw)), o + 12 + size

def nodes(o, end):
    while o < end:
        stop, count, _, length = struct.unpack_from('<IIIB', d, o)
        if stop == 0: return
        name = d[o + 13:o + 13 + length].decode(); p = o + 13 + length; props = []
        for _ in range(count):
            v, p = prop(p); props.append(v)
        yield name, props, list(nodes(p, stop))
        o = stop

def find(items, name):
    for n in items:
        if n[0] == name: return n
        hit = find(n[2], name)
        if hit: return hit

geo = find(list(nodes(27, len(d))), 'Geometry')
get = lambda *path: find(geo[2], path[0]) if len(path) == 1 else find(find(geo[2], path[0])[2], path[1])
V = get('Vertices')[1][0]
index = get('PolygonVertexIndex')[1][0]
N = get('LayerElementNormal', 'Normals')[1][0]
ni = get('LayerElementNormal', 'NormalsIndex')
ni = ni and ni[1][0]   # normals may be shared through an index
UV = get('LayerElementUV', 'UV')[1][0]
uvi = get('LayerElementUV', 'UVIndex')[1][0]
assert get('LayerElementNormal', 'MappingInformationType')[1][0] == b'ByPolygonVertex'
assert get('LayerElementUV', 'MappingInformationType')[1][0] == b'ByPolygonVertex'

out, poly, red_tris = [], [], []
for corner, i in enumerate(index):
    v = i if i >= 0 else ~i
    poly.append((v, corner))
    if i < 0:
        for k in range(1, len(poly) - 1):
            tri = [poly[0], poly[k], poly[k + 1]]
            red = sum(UV[uvi[c] * 2] for _, c in tri) / 3 > RED_FROM_U
            for v, c in tri:
                n = ni[c] if ni else c
                assert (n + 1) * 3 <= len(N)
                out += [*V[v * 3:v * 3 + 3], *N[n * 3:n * 3 + 3], 1 if red else 0]
            if red: red_tris.append([v for v, _ in tri])
        poly = []

# which number is on which side: every pip is one connected patch of red triangles
parent = {}
def root(v):
    while parent.setdefault(v, v) != v:
        parent[v] = parent[parent[v]]; v = parent[v]
    return v
for a, b, c in red_tris:
    parent[root(b)] = root(a); parent[root(c)] = root(a)
patches = {}
for tri in red_tris:
    patches.setdefault(root(tri[0]), set()).update(tri)
faces = {}
for verts in patches.values():
    centre = [sum(V[v * 3 + a] for v in verts) / len(verts) for a in range(3)]
    axis = max(range(3), key=lambda a: abs(centre[a]))
    side = ('+' if centre[axis] > 0 else '-') + 'xyz'[axis]
    faces[side] = faces.get(side, 0) + 1
print('pips per side', faces)
assert sorted(faces.values()) == [1, 2, 3, 4, 5, 6], 'could not read the six numbers from the model'

(ROOT / 'public/dice-mesh.json').write_text(json.dumps({'faces': {str(n): s for s, n in faces.items()}, 'data': [round(x, 3) for x in out]}, separators=(',', ':')))
assert len(out) == 21 * sum(i < 0 for i in index), 'faces are no longer all triangles'
print('triangles', len(out) // 21)
