"""Modelle von Poly Haven (CC0) für js/models.js umrechnen. Braucht Blender als Python-Modul (bpy) und Pillow.

Aufruf: python tools/models.py <Ordner mit <name>/<name>.gltf> models textures
rocks.bin: Felsen, nur Form. street.bin: Stadtmöbel mit gemeinsamem Bildatlas textures/street_c|m.webp (4 x 2 Kacheln).
Aufbau der Dateien wie models/aventador.bin: Länge, JSON-Verzeichnis, je Teil Orte (uint16), UV (uint16), Dreiecke (uint16), Normalen (int8).
"""
import json
import os
import re
import struct
import sys
import bpy
import numpy as np
from PIL import Image

ROCKS = ['boulder_01', 'namaqualand_boulder_02', 'namaqualand_boulder_05', 'rock_face_02', 'rock_07']
# Name im Spiel: Modell, Auswahl der Teile, Dreiecke, Kachel, Drehung um die Hochachse in Grad
STREET = {
    'hydrant': ('fire_hydrant', r'^fire_hydrant(?!.*(aged|chain))', 1500, 0, 0),
    'bin': ('metal_trash_can', r'^metal_trash_can(?!.*(rust|lid))', 1100, 1, 0),
    'box': ('utility_box_02', r'.', 900, 2, 0),
    'bench': ('painted_wooden_bench', r'.', 1300, 3, 0),
    'bag': ('trashbag', r'.', 500, 4, 0),
    'chair': ('outdoor_table_chair_set_01', r'_chair_01$', 1100, 5, 0),
    'table': ('outdoor_table_chair_set_01', r'_table$', 900, 6, 0),
}
TILE = 512


def load(src, name, keep, tris, smooth):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=f'{src}/{name}/{name}.gltf')
    obs = [o for o in bpy.data.objects if o.type == 'MESH' and re.search(keep, o.name)]
    assert obs, name
    total = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in obs)
    P, N, T = [], [], []
    for o in obs:
        if total > tris:
            w = o.modifiers.new('w', 'WELD')  # glTF trennt Punkte an UV-Nähten, das Ausdünnen braucht sie verbunden
            w.merge_threshold = 1e-5
            m = o.modifiers.new('d', 'DECIMATE')
            m.ratio = tris / total
        me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
        me.calc_loop_triangles()
        w = o.matrix_world
        nm = w.to_3x3().inverted().transposed()
        uv = me.uv_layers.active.data
        cn = me.corner_normals
        for t in me.loop_triangles:
            for v, l in zip(t.vertices, t.loops):
                p = w @ me.vertices[v].co
                n = (nm @ (me.vertices[v].normal if smooth else cn[l].vector)).normalized()
                P.append((p.x, p.z, -p.y))
                N.append((n.x, n.z, -n.y))
                T.append(tuple(uv[l].uv))
    return np.array(P), np.array(N), np.array(T)


def weld(p, n, t):
    key = np.round(np.hstack([p * 2e4, n * 40, t * 4096])).astype(np.int64)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    return p[first], n[first], t[first], inv.ravel()


def write(path, parts):
    head, body = [], b''
    for name, p, n, t, ix in parts:
        lo, s = p.min(0), np.maximum(np.ptp(p, axis=0), 1e-6)
        u0, us = t.min(0), np.maximum(np.ptp(t, axis=0), 1e-6)
        assert len(p) < 65536
        head.append([name, len(p), len(ix), *([round(float(v), 5) for v in a] for a in (lo, s, u0, us))])
        body += np.round((p - lo) / s * 65535).astype('<u2').tobytes() + np.round((t - u0) / us * 65535).astype('<u2').tobytes()
        body += ix.astype('<u2').tobytes() + np.round(n * 127).astype('i1').tobytes()
        body += b'\0' * (-len(body) & 3)
        print(name, len(p), 'Punkte', len(ix) // 3, 'Dreiecke', np.ptp(p, axis=0).round(2))
    j = json.dumps(head, separators=(',', ':')).encode()
    j += b' ' * (-len(j) & 3)
    open(path, 'wb').write(struct.pack('<I', len(j)) + j + body)


def main(src, dst, tex):
    rocks = []
    for k, name in enumerate(ROCKS):
        p, n, t = load(src, name, '.', 1500, True)
        p -= (p.min(0) + p.max(0)) / 2
        p /= np.abs(p[:, [0, 2]]).max() / 1.15
        rocks.append((f'r{k}', *weld(p, n, t * 0)))
    write(f'{dst}/rocks.bin', rocks)
    street = []
    C, M = Image.new('RGB', (TILE * 4, TILE * 2)), Image.new('RGB', (TILE * 4, TILE * 2))
    for part, (name, keep, tris, k, turn) in STREET.items():
        p, n, t = load(src, name, keep, tris, False)
        p[:, [0, 2]] -= (p[:, [0, 2]].min(0) + p[:, [0, 2]].max(0)) / 2
        p[:, 1] -= p[:, 1].min()
        x, y = k % 4, k // 4
        t = np.clip(t, .002, .998)
        t = np.stack([(t[:, 0] + x) / 4, (t[:, 1] + 1 - y) / 2], -1)
        street.append((part, *weld(p, n, t)))
        d = f'{src}/{name}/textures'
        f = [q for q in sorted(os.listdir(d)) if q.endswith('.jpg') and not re.search('rust|aged', q)]
        own = [q for q in f if f'_{part}_' in q.replace(name, '')] or f
        pic = lambda s: Image.open(f'{d}/' + next(q for q in own if s in q)).convert('RGB').resize((TILE, TILE), Image.LANCZOS)
        C.paste(pic('_diff'), (x * TILE, y * TILE))
        M.paste(pic('_arm'), (x * TILE, y * TILE))
    write(f'{dst}/street.bin', street)
    C.save(f'{tex}/street_c.webp', quality=80, method=6)
    M.save(f'{tex}/street_m.webp', quality=72, method=6)


if __name__ == '__main__':
    main(*sys.argv[-3:])
