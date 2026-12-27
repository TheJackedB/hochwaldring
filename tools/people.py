"""Passanten aus MakeHuman-Daten (CC0, npm-Paket ara3d-data) für js/people.js zusammensetzen. Braucht bpy, numpy, scipy, Pillow.

Aufruf: python tools/people.py <Ordner assets> models textures
people.bin: je Figur ein nahes und ein fernes Netz, Aufbau wie in tools/models.py, dazu vier Gelenkgewichte je Punkt.
textures/person0..7.webp: Bildatlas je Figur (Kleidung, Haut, Haar, Schuhe, Augen, Brauen).
"""
import gzip
import json
import os
import struct
import sys
import bpy
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree

FIGURES = [  # Geschlecht, Abstammung, Gewicht, Haut, Kleidung, Haar, Schuhe, Braue
    ('male', 'caucasian', 'average', 'young_caucasian_male', 'male_casualsuit03', 'short02', 'shoes02', 1),
    ('female', 'caucasian', 'average', 'young_caucasian_female', 'female_casualsuit01_racer', 'ponytail01', 'shoes01', 3),
    ('male', 'african', 'average', 'middleage_african_male', 'toigo_male_double-breasted_suit', 'short04', 'shoes03', 1),
    ('female', 'african', 'average', 'young_african_female', 'toigo_halter_dress_midi', 'afro01', 'shoes04', 3),
    ('male', 'asian', 'average', 'young_asian_male', 'male_casualsuit05', 'short01', 'shoes01', 1),
    ('female', 'asian', 'average', 'young_asian_female', 'female_elegantsuit01', 'bob01', 'shoes04', 3),
    ('male', 'caucasian', 'max', 'middleage_caucasian_male', 'male_elegantsuit01', 'short02', 'shoes03', 1),
    ('female', 'caucasian', 'average', 'middleage_caucasian_female', 'toigo_dress_with_tiered_skirt', 'long01', 'shoes04', 3),
]
ATLAS = 1024
BOX = {'outfit': (0, 0, 512), 'skin': (512, 0, 512), 'hair': (0, 512, 512), 'shoes': (512, 512, 256), 'eyes': (768, 512, 128), 'brow': (512, 768, 256)}
TYPES = {'Uint32Array': '<u4', 'Uint8Array': 'u1', 'Float32Array': '<f4', 'Uint16Array': '<u2', 'Int16Array': '<i2'}


def pack(path):
    b = gzip.decompress(open(path, 'rb').read())
    n = struct.unpack('<I', b[4:8])[0]
    d = json.loads(b[8:8 + n])
    return d['meta'], {a['name']: np.frombuffer(b, TYPES[a['type']], a['length'], 8 + n + a['offset']) for a in d['arrays']}


class Base:
    def __init__(self, src):
        self.src = src
        self.meta, self.a = pack(f'{src}/base.pack')
        self.tm, self.t = pack(f'{src}/targets.pack')
        self.cat = json.load(open(f'{src}/catalog.json'))
        n = self.meta['vertexCount']
        names = [b['name'] for b in self.meta['bones']]
        parent = {b['name']: b['parent'] for b in self.meta['bones']}
        full = np.zeros((n, len(names)), np.float32)
        rows = np.repeat(np.arange(n), np.diff(self.a['wOff'].astype(np.int64)))
        full[rows, self.a['wBone']] = self.a['wVal']

        def sub(root):
            def under(b):
                while b:
                    if b == root:
                        return True
                    b = parent.get(b)
                return False
            return full[:, [i for i, b in enumerate(names) if under(b)]].sum(1).clip(0, 1)
        # Gewichte: Hüfte, Knie, Schulter, Ellbogen, je links und rechts
        self.w = np.stack([sub(f'{b}.{s}') for b in ('upperleg01', 'lowerleg01', 'upperarm01', 'lowerarm01') for s in 'LR'], -1)
        self.skin = np.unique(self.a['faceVerts'])  # nur echte Haut, ohne Hilfspunkte für Kleidung

    def shape(self, weights):
        v = self.a['positions'].reshape(-1, 3).astype(np.float64).copy()
        for name, k in weights.items():
            o, n, s = self.tm['targets'][name]
            idx = np.cumsum(self.t['idx'][o:o + n].astype(np.int64))
            for c, ax in enumerate('xyz'):
                d = (self.t[ax + 'lo'][o:o + n].astype(np.uint16) | self.t[ax + 'hi'][o:o + n].astype(np.uint16) << 8).view('<i2')
                v[idx, c] += np.cumsum(d, dtype=np.int64) * s * k  # fortlaufende Unterschiede
        return v

    def joint(self, v, name):
        return v[self.meta['joints'][name]].mean(0)


def turn(v, w, pivot, ang):
    """Um die z-Achse durch pivot drehen, Winkel mit dem Gewicht skaliert: weicher Übergang am Gelenk."""
    a = w * ang
    x, y = v[:, 0] - pivot[0], v[:, 1] - pivot[1]
    out = v.copy()
    out[:, 0] = x * np.cos(a) - y * np.sin(a) + pivot[0]
    out[:, 1] = x * np.sin(a) + y * np.cos(a) + pivot[1]
    return out


def proxy(base, v, path, hide=(), skirt=False):
    m, a = pack(path)
    r, w = a['refs'].reshape(-1, 3), a['weights'].reshape(-1, 3)
    s = np.array([abs(v[p, c] - v[q, c]) / d for c, (p, q, d) in enumerate(m['scale'])])
    p = (v[r] * w[..., None]).sum(1) + a['offsets'].reshape(-1, 3) * s
    # Gelenkgewichte von der nächsten Haut; Röcke hängen in der Mitte an beiden Beinen
    dist, near = cKDTree(v[base.skin]).query(p, k=6)
    k = 1 / (dist + .02) ** 2
    j = (base.w[base.skin][near] * (k / k.sum(1, keepdims=True))[..., None]).sum(1)
    if skirt:
        mid, low = np.clip(.5 + p[:, 0] / 2.4, 0, 1), base.joint(v, 'upperleg01.L____head')[1]
        on = p[:, 1] < low + .6
        leg = (j[:, 0] + j[:, 1])[on] * .8
        j[on, 0], j[on, 1] = leg * mid[on], leg * (1 - mid[on])
    f, t, o = [], [], 0
    gone = np.isin(r, list(hide)).mean(1)  # von Kleidung verdeckt
    uv = a['uvs'].reshape(-1, 2)
    for n in map(int, a['faceSizes']):
        fv, ft = a['faceVerts'][o:o + n], a['faceUVs'][o:o + n]
        for k in range(1, n - 1):
            if n == 4 and fv[3] == fv[0] and k == 2 or gone[fv].mean() > .6:
                continue
            f.append([fv[0], fv[k], fv[k + 1]])
            t.append([ft[0], ft[k], ft[k + 1]])
        o += n
    return p, j, np.array(f), uv[np.array(t)], set(a['deleteVerts'].tolist())


def entry(base, kind, name):
    e = next(e for e in base.cat[kind] if e['id'] == name.removesuffix('_racer'))
    return e if e['id'] == name else {**e, 'material': {**e['material'], 'diffuse': f'outfit_{name}.jpg'}}  # dunkle Fassung


def place(uv, box):
    x, y, s = BOX[box]
    u = np.where((uv < 0) | (uv > 1), uv % 1, uv).clip(.004, .996)
    return np.stack([(x + u[..., 0] * s) / ATLAS, 1 - (y + (1 - u[..., 1]) * s) / ATLAS], -1)


def figure(base, spec):
    sex, folk, weight, skin, outfit, hair, shoes, brow = spec
    buff = .45 if sex == 'male' else 0
    v = base.shape({f'macrodetails/{folk}-{sex}-young': 1, f'macrodetails/universal-{sex}-young-averagemuscle-{weight}weight': 1 - buff, f'macrodetails/universal-{sex}-young-maxmuscle-{weight}weight': buff})
    # Kleidung in der Grundhaltung anpassen, danach alles gemeinsam in eine ruhige Haltung drehen: Arme an den Körper, Beine zusammen
    turns = []
    for k, d in enumerate('LR'):
        for joint, tail, first, goal in (('upperarm01', 'lowerarm02', 4, (.17, -1)), ('upperleg01', 'lowerleg02', 0, (.045, -1))):
            a, b = base.joint(v, f'{joint}.{d}____head'), base.joint(v, f'{tail}.{d}____tail')
            ang = np.arctan2(goal[1], np.sign(b[0]) * goal[0]) - np.arctan2(b[1] - a[1], b[0] - a[0])
            turns.append((first + k, a, (ang + np.pi) % (2 * np.pi) - np.pi))

    def pose(p, w):
        for k, a, ang in turns:
            p = turn(p, w[:, k], a, ang)
        return p
    parts, hide = [], set()
    for kind, name in (('outfits', outfit), ('shoes', shoes), ('hair', hair), ('eyebrows', f'eyebrow{brow:03d}')):
        e = entry(base, kind, name)
        p, j, f, t, d = proxy(base, v, f"{base.src}/{e['file']}", skirt='dress' in name or name == 'female_elegantsuit01')
        box = {'outfits': 'outfit', 'eyebrows': 'brow'}.get(kind, kind)
        parts.append((pose(p, j), j, f, place(t, box)))
        hide |= d
    p, j, f, t, _ = proxy(base, v, f"{base.src}/proxies/eyes_low-poly.pack")
    parts.append((p, j, f, place(t, 'eyes')))
    # Körper aus einem fertigen Netz mit wenigen Dreiecken, unter der Kleidung weggelassen
    for low in ('body_male1591' if sex == 'male' else 'body_female1605', 'body_proxy741'):
        p, j, f, t, _ = proxy(base, v, f'{base.src}/proxies/{low}.pack', hide)
        parts.append((pose(p, j), j, f, place(t, 'skin')))
    foot = min(p[f].reshape(-1, 3)[:, 1].min() for p, _, f, _ in parts)
    J = {n: base.joint(v, f'{b}.L____head') for n, b in (('hip', 'upperleg01'), ('knee', 'lowerleg01'), ('shoulder', 'upperarm01'), ('elbow', 'lowerarm01'))}
    fix = lambda p: (p - np.array([0, foot, 0])) * .1
    pivots = [round(float(c), 4) for n in ('hip', 'knee', 'shoulder', 'elbow') for c in fix(J[n])[1:]]
    return [(fix(p), j, f, t) for p, j, f, t in parts], pivots


def atlas(base, spec, path):
    _, _, _, skin, outfit, hair, shoes, brow = spec
    A = Image.new('RGBA', (ATLAS, ATLAS), (90, 80, 70, 255))
    tex = {'outfit': entry(base, 'outfits', outfit)['material']['diffuse'], 'skin': f'skin_{skin}.jpg', 'hair': entry(base, 'hair', hair)['material']['diffuse'],
           'shoes': entry(base, 'shoes', shoes)['material']['diffuse'], 'eyes': 'eyes_brown.png', 'brow': entry(base, 'eyebrows', f'eyebrow{brow:03d}')['material']['diffuse']}
    for box, f in tex.items():
        x, y, s = BOX[box]
        im = Image.open(f'{base.src}/textures/{f}').convert('RGBA').resize((s, s), Image.LANCZOS)
        if box not in ('hair', 'brow'):
            im.putalpha(255)
        A.paste(im, (x, y))
    A.save(path, quality=78, method=6, exact=True, alpha_quality=60)


def reduce(parts, far):
    """Zusammenlegen, ausdünnen, Normalen und Gelenkgewichte vom Original übernehmen."""
    P = np.concatenate([p[f].reshape(-1, 3) for p, _, f, _ in parts])
    W = np.concatenate([j[f].reshape(-1, 8) for _, j, f, _ in parts])
    out = []
    for i, (p, j, f, t) in enumerate(parts):
        if i in ((3, 4, 5) if far else (6,)):  # Brauen und Augen sieht man aus der Ferne nicht
            continue
        me = bpy.data.meshes.new('m')
        me.from_pydata(p.tolist(), [], f.tolist())
        me.uv_layers.new(name='u').data.foreach_set('uv', t.reshape(-1).astype(np.float32))
        me.validate()
        ob = bpy.data.objects.new('m', me)
        bpy.context.collection.objects.link(ob)
        share = (900, 60, 260)[i] if far and i < 3 else (3600, 700)[i] if i < 2 else len(f)  # Dreiecke; Haar nah und Körper bleiben ganz
        if share < len(f):
            m = ob.modifiers.new('d', 'DECIMATE')
            m.ratio = share / len(f)
        ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
        ev.calc_loop_triangles()
        co = np.array([q.co for q in ev.vertices])
        no = np.array([q.normal for q in ev.vertices])
        uv = np.array([q.uv for q in ev.uv_layers[0].data])
        vi = np.array([q.vertices for q in ev.loop_triangles]).reshape(-1)
        li = np.array([q.loops for q in ev.loop_triangles]).reshape(-1)
        out.append((co[vi], no[vi], uv[li]))
        bpy.data.objects.remove(ob)
    p, n, t = (np.concatenate(c) for c in zip(*out))
    _, near = cKDTree(P).query(p)
    w = W[near]
    # Je Punkt nur ein Glied: Art und Seite, Unterschied links/rechts, zweites Gelenk, Summe (Röcke hängen an beiden Beinen)
    leg, arm = w[:, 0] + w[:, 1], w[:, 4] + w[:, 5]
    isarm = arm > leg
    o = np.where(isarm, 4, 0)
    r = np.arange(len(w))
    left, right = w[r, o], w[r, o + 1]
    knee = np.where(isarm, np.maximum(w[:, 6], w[:, 7]), np.maximum(w[:, 2], w[:, 3]))
    code = np.where(isarm, 2, 1) * np.where(left >= right, 1, -1)
    g = np.stack([code / 2, np.abs(left - right), knee, np.maximum(leg, 0) * ~isarm + arm * isarm], -1).clip(-1, 1)
    key = np.round(np.hstack([p * 1e4, n * 30, t * 2048])).astype(np.int64)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    return p[first], n[first], t[first], g[first], inv.ravel()


def main(src, dst, tex):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    base = Base(src)
    head, body = [], b''
    for k, spec in enumerate(FIGURES):
        parts, pivots = figure(base, spec)
        atlas(base, spec, f'{tex}/person{k}.webp')
        for name in ('near', 'far'):
            p, n, t, g, ix = reduce(parts, name == 'far')
            lo, s, u0, us = p.min(0), np.ptp(p, axis=0), t.min(0), np.ptp(t, axis=0)
            head.append([f'{name}{k}', len(p), len(ix), *([round(float(c), 5) for c in q] for q in (lo, s, u0, us)), pivots])
            body += np.round((p - lo) / s * 65535).astype('<u2').tobytes() + np.round((t - u0) / us * 65535).astype('<u2').tobytes()
            body += ix.astype('<u2').tobytes() + np.round(n * 127).astype('i1').tobytes() + np.round(g * 127).astype('i1').tobytes()
            body += b'\0' * (-len(body) & 3)
            print(name, k, spec[4], len(p), len(ix) // 3, s.round(2), pivots if name == 'near' else '')
    j = json.dumps(head, separators=(',', ':')).encode()
    j += b' ' * (-len(j) & 3)
    open(f'{dst}/people.bin', 'wb').write(struct.pack('<I', len(j)) + j + body)


if __name__ == '__main__':
    main(*sys.argv[-3:])
