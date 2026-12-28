# Automodelle aus Sketchfab-GLB (CC BY 4.0) in das eigene Format bringen (wie models/aventador.bin).
# python cars.py <id> <datei.glb> <models/id.bin>     (braucht das Paket bpy; Quellen: textures/README.md)
import bpy, bmesh, sys, json, struct, re, numpy as np
R = .335
# a: Vorderachse in Metern (wie js/cars.js), wb: Radstand. tyre: Reifenmaterial. slots: Materialname -> Material im Spiel, erster Treffer gilt
CARS = {
  'gt3': dict(a=1.42, wb=2.46, tyre=r'Scene_-_Root|tyre|tire', budget=38000, slots=[
    (r'carPaint', 'paint'), (r'glass', 'glass'), (r'brakelight|led_lights', 'tail'), (r'headlight.*_1$', 'lamp'), (r'headlight', 'lens2'), (r'caliper', 'cal'),
    (r'carbon', 'carbon'), (r'radiator|engine', 'mesh'), (r'chrome|exhaust', 'trim'), (r'symbols', 'badge'), (r'.', 'plastic')]),
  'supra': dict(a=1.30, wb=2.55, tyre=r'tire-rubber', budget=38000, slots=[
    (r'Orange_peel|Paint_Metallic_Black', 'paint'), (r'Glass_Basic|Glass_Solid_White|window', 'glass'), (r'Red_2|Emissive_Warm|A0810', 'tail'), (r'Emissive_White|f_light', 'lamp'),
    (r'Carbon', 'carbon'), (r'Silver|Steel|mirror|D03', 'steel'), (r'A071|CARMINE', 'cal'), (r'.', 'plastic')]),
  'gtr': dict(a=1.40, wb=2.78, tyre=r'^tyre', budget=40000, slots=[
    (r'^02_-_Default|^Merged|SKIN', 'paint'), (r'Red_Glass', 'tail'), (r'glass|Glass', 'glass'), (r'Brake_Caliper', 'cal'), (r'Disc', 'discA'),
    (r'^EXT_RIM', 'rimA'), (r'carbon|Carbon', 'carbon'), (r'Chrom|chrome|Metal|exhaust', 'trim'), (r'tspec_flat_color_env', 'lens2'), (r'.', 'plastic')]),
  'm4': dict(a=1.44, wb=2.84, tyre=r'^Material\.024$', budget=30000, slots=[
    (r'^Material\.001$', 'paint'), (r'^Material$', 'glass'), (r'^Material\.(016|015)$', 'lamp'), (r'^Material\.(018|020|022|023)$', 'tail'),
    (r'^Material\.(002|004|017)$', 'carbon'), (r'^Material\.011$', 'steel'), (r'^Material\.(003|009)$', 'trim'), (r'.', 'plastic')]),
  'c63': dict(a=1.38, wb=2.80, tyre=r'^tire', budget=30000, slots=[
    (r'^body$', 'paint'), (r'^d_glass$', 'glass'), (r'^(blue_glass|lights)$', 'lamp'), (r'^glass$', 'lens2'), (r'^(r_glass|r_lights|d_red)$', 'tail'),
    (r'^carbon$', 'carbon'), (r'^silver', 'steel'), (r'^chrome$', 'trim'), (r'^logo$', 'badge'), (r'^brakes_amg$', 'cal'), (r'^brakes3$', 'discA'), (r'.', 'plastic')]),
  # M2: nur ein Material je Baugruppe, die Teile trennt die Farbe der Textur (split)
  'm2': dict(a=1.40, wb=2.70, tyre=r'^MAT_RIM1:dark$', budget=36000, split=True, wheel=r'^MAT_RIM1', drop=r'^Piano', slots=[
    (r'^MAT_LIVERY', 'paint'), (r'^MAT_GLASS', 'glass'), (r'^MAT_FRONTLIGHT:white', 'lamp'), (r'^MAT_FRONTLIGHT:light', 'lens2'), (r'^MAT_BACKLIGHT:red', 'tail'),
    (r'^MAT_BACKLIGHT:(white|light)', 'lens2'), (r'^MAT_MECHS:white', 'steel'), (r'.', 'plastic')]),
}
def tone(m, mats):
    # Farbklasse je Dreieck aus der Grundfarben-Textur, abgelesen in der Dreiecksmitte
    uv = np.empty(len(m.uv_layers.active.data) * 2); m.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    out = np.full(len(m.loop_triangles), 'dark', object)
    tl = np.array([t.loops for t in m.loop_triangles]); mi = np.array([t.material_index for t in m.loop_triangles])
    for k, mat in enumerate(mats):
        q = mi == k
        if not q.any(): continue
        bsdf = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); node = bsdf.inputs['Base Color'].links[0].from_node
        while node.type != 'TEX_IMAGE': node = next(i for i in node.inputs if i.links).links[0].from_node
        if mat.name not in PIX:
            w, h = node.image.size; a = np.empty(w * h * 4, np.float32); node.image.pixels.foreach_get(a); PIX[mat.name] = a.reshape(h, w, 4)[..., :3].copy()
        im = PIX[mat.name]; h, w = im.shape[:2]; c = uv[tl[q]].mean(1) % 1; rgb = im[(c[:, 1] * (h - 1)).astype(int), (c[:, 0] * (w - 1)).astype(int)]
        v = rgb.max(1); red = (rgb[:, 0] > .3) & (rgb[:, 0] > 2 * np.maximum(rgb[:, 1], rgb[:, 2]))
        out[q] = np.where(red, 'red', np.where(v > .72, 'white', np.where(v > .3, 'light', 'dark')))
    return out
PIX = {}
cid, src, dst = sys.argv[-3:]; C = CARS[cid]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
P, N, M = [], [], []
for o in bpy.context.scene.objects:
    if o.type != 'MESH': continue
    m = o.data; m.calc_loop_triangles(); W = np.array(o.matrix_world)
    if not m.loop_triangles or (C.get('drop') and m.materials and re.search(C['drop'], m.materials[0].name)): continue
    co = np.empty(len(m.vertices) * 3); m.vertices.foreach_get('co', co); co = co.reshape(-1, 3) @ W[:3, :3].T + W[:3, 3]
    cn = np.array([c.vector for c in m.corner_normals]) @ np.linalg.inv(W[:3, :3]); cn /= np.maximum(np.linalg.norm(cn, axis=1)[:, None], 1e-9)
    n = len(m.loop_triangles); tv = np.empty(n * 3, int); tl = np.empty(n * 3, int); m.loop_triangles.foreach_get('vertices', tv); m.loop_triangles.foreach_get('loops', tl)
    P.append(co[tv].reshape(-1, 3, 3)); N.append(cn[tl].reshape(-1, 3, 3))
    names = [(m.materials[t.material_index].name if m.materials else '') for t in m.loop_triangles]
    M += [f'{a}:{b}' for a, b in zip(names, tone(m, m.materials))] if C.get('split') else names
P, N, M = np.concatenate(P), np.concatenate(N), np.array(M)
def game(p): return np.stack([p[..., 0], p[..., 2], -p[..., 1]], -1)     # Blender: vorn ist -y
P, N = game(P), game(N)
# Eingeschlagene Räder im Original gerade stellen (GT-R: vorn 30 Grad)
T = np.array([bool(re.search(C['tyre'], m)) for m in M]); tc = P[T].mean(1); tm = (P[T].reshape(-1, 3).min(0) + P[T].reshape(-1, 3).max(0)) / 2
if C.get('wheel'): T = np.array([bool(re.search(C['wheel'], m)) for m in M]); tc = P[T].mean(1); tm = (P[T].reshape(-1, 3).min(0) + P[T].reshape(-1, 3).max(0)) / 2     # ganzes Rad: symmetrisch, die Achse stimmt genauer
for sx in (1, -1):
    for sz in (1, -1):
        q = P[T][((tc[:, 0] - tm[0]) * sx > 0) & ((tc[:, 2] - tm[2]) * sz > 0)].reshape(-1, 3)
        c = q.mean(0); ax = np.linalg.eigh(np.cov((q - c).T))[1][:, 0]; ax *= np.sign(ax[0]); yaw = np.arctan2(ax[2], ax[0])
        if C.get('wheel'):      # schmalste Drehung des ganzen Rads: dann liegt die Achse quer zum Auto
            a = np.radians(np.arange(-35, 35.1, .25)); v = q[::7] - c; yaw = a[np.argmin(np.ptp(np.outer(np.cos(a), v[:, 0]) + np.outer(np.sin(a), v[:, 2]), axis=1))]; ax = np.array([np.cos(yaw), 0, np.sin(yaw)])
        if abs(yaw) < .05: continue
        co, si = np.cos(yaw), np.sin(yaw); Ry = np.array([[co, 0, si], [0, 1, 0], [-si, 0, co]]); r = np.ptp(q[:, 1]) / 2; half = np.abs((q - c) @ ax).max()
        Q = (P - c) @ Ry.T; w = (np.hypot(Q[..., 1], Q[..., 2]) < r * 1.015).all(1) & (np.abs(Q[..., 0]) < half * 1.1).all(1)
        if C.get('wheel'): w = T & ((P.mean(1)[:, 0] - tm[0]) * sx > 0) & ((P.mean(1)[:, 2] - tm[2]) * sz > 0)
        P[w] = Q[w] + c; N[w] = N[w] @ Ry.T; print('gerade', sx, sz, round(float(np.degrees(yaw)), 1), int(w.sum()))
tyre = P[np.array([bool(re.search(C['tyre'], m)) for m in M])].reshape(-1, 3)
mid = (tyre.min(0) + tyre.max(0)) / 2
F, Rr = tyre[(tyre[:, 0] > mid[0]) & (tyre[:, 2] > mid[2])], tyre[(tyre[:, 0] > mid[0]) & (tyre[:, 2] < mid[2])]
ctr = lambda q: (q.min(0) + q.max(0)) / 2
fc, rc = ctr(F), ctr(Rr); S = C['wb'] / (fc[2] - rc[2]); ground = tyre[:, 1].min()
wheels = [(fc, np.ptp(F[:, 1]) / 2, F[:, 0].min() - mid[0]), (rc, np.ptp(Rr[:, 1]) / 2, Rr[:, 0].min() - mid[0])]
isw = [(np.hypot(P[..., 1] - c[1], P[..., 2] - c[2]) < r * 1.015).all(1) & (np.abs(P[..., 0] - mid[0]) > xin * .94).all(1) for c, r, xin in wheels]
if C.get('wheel'): isw = [T & (np.abs(P[..., 2].mean(1) - c[2]) < r * 1.2) for c, r, xin in wheels]      # alles mit Radmaterial gehört zum Rad
slot = np.array([next(s for rx, s in C['slots'] if re.search(rx, m)) for m in M])
slot[(slot == 'tail') & (P[..., 2].mean(1) > 0)] = 'lamp'      # rote Leuchten vorn sind Scheinwerfer
if cid == 'c63': slot[(slot == 'lens2') & (np.abs(P[..., 0].mean(1)) < .25)] = 'plastic'     # Radarkappe im Grill, sonst weißer Fleck
isty = np.array([bool(re.search(C['tyre'], m)) for m in M]); slot[isty] = 'rubber'
def decimate(p, n, target):
    bm = bmesh.new(); V = p.reshape(-1, 3); u, ix = np.unique(np.round(V, 4), axis=0, return_inverse=True); ix = ix.reshape(-1, 3)
    vs = [bm.verts.new(v) for v in u]
    for t in ix:
        if len(set(t)) == 3:
            try: bm.faces.new([vs[i] for i in t])
            except ValueError: pass
    me = bpy.data.meshes.new('d'); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('d', me); bpy.context.collection.objects.link(o)
    if len(me.polygons) > target:
        md = o.modifiers.new('d', 'DECIMATE'); md.ratio = target / len(me.polygons)
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); m = e.to_mesh(); m.calc_loop_triangles()
    m.set_sharp_from_angle(angle=.7) if hasattr(m, 'set_sharp_from_angle') else None
    for f in m.polygons: f.use_smooth = True
    cn = np.array([c.vector for c in m.corner_normals]); co = np.array([v.co for v in m.vertices])
    out = co[[v for t in m.loop_triangles for v in t.vertices]], cn[[l for t in m.loop_triangles for l in t.loops]]
    e.to_mesh_clear(); bpy.data.objects.remove(o); return out
parts = {}
def add(name, p, n, share):
    if len(p): parts[name] = decimate(p, n, max(60, int(share)))
body = ~(isw[0] | isw[1]) & (slot != 'rubber') & (~T if C.get('wheel') else True)
# Lack und Glas prägen die Form, sie bekommen mehr Dreiecke als Innenraum und Kleinteile
wgt = {'paint': 3.0, 'glass': 1.5, 'lamp': 1.2, 'tail': 1.2}
tot = sum((body & (slot == s)).sum() * wgt.get(s, 1) for s in set(slot))
for s in sorted(set(slot[body])):
    q = body & (slot == s); add('body/' + ('plastic' if s in ('rimA', 'discA', 'cal', 'rubber') else s), P[q] , N[q], C['budget'] * q.sum() * wgt.get(s, 1) / tot) if s not in ('rimA', 'discA', 'cal') else None
for s in ('rimA', 'discA', 'cal'):                      # solche Reste außerhalb der Räder
    q = body & (slot == s)
    if q.any(): add('body/plastic2', P[q], N[q], 1500)
for k, ((c, r, xin), w, ax) in enumerate(zip(wheels, isw, ('front', 'rear'))):
    left = w & (P[..., 0].mean(1) > mid[0]); ws = slot.copy()
    ws[w & ~np.isin(ws, ['rubber', 'cal', 'discA'])] = 'rimA'
    n_all = left.sum()
    for s in sorted(set(ws[left])):
        q = left & (ws == s); p = P[q].copy(); p[..., 0] = (p[..., 0] - mid[0]) * S - .82; p[..., 1] = (p[..., 1] - c[1]) * R / r; p[..., 2] = (p[..., 2] - c[2]) * R / r
        add(f'{ax}/{s}', p, N[q], {'rubber': 1600, 'rimA': 3600, 'discA': 500, 'cal': 400}[s])
oz = C['a'] - fc[2] * S
for k, (p, n) in parts.items():
    if k.startswith('body/'): parts[k] = ((p - [mid[0], ground, 0]) * S + [0, 0, oz], n)
# Maße für js: Länge, Lampen, Rücklichter, Auspuff
B = np.concatenate([p for k, (p, n) in parts.items() if k.startswith('body/')])
def spot(k, front):
    p = parts.get('body/' + k, (np.zeros((0, 3)),))[0]; p = p[(p[:, 0] > .25) & ((p[:, 2] > 1) if front else (p[:, 2] < -1))]
    return [round(float(v), 2) for v in ((p[:, 0].mean(), p[:, 1].mean(), p[:, 2].max() if front else p[:, 2].min()) if len(p) else (0, 0, 0))]
print('META', cid, json.dumps(dict(min=B.min(0).round(2).tolist(), max=B.max(0).round(2).tolist(), head=spot('lamp', 1), tail=spot('tail', 0), b=round(float(-(rc[2] * S + oz)), 3))))
head, blob = [], b''
for k, (p, n) in parts.items():
    if not len(p): continue
    lo, hi = p.min(0), p.max(0); s = np.maximum(hi - lo, 1e-6); q = (np.round((p - lo) / s * 4095) * 16).astype('<u2'); nn = (np.round(np.clip(n, -1, 1) * 31) * 4).astype('i1')     # gröber = packt besser, Fehler unter 1,5 mm
    rec = np.concatenate([q.view('u1').reshape(-1, 6), nn.view('u1')], 1); un, ix = np.unique(rec, axis=0, return_inverse=True); ix = ix.reshape(-1)
    assert len(un) < 65536, k
    head.append([k, len(un), len(ix), [round(float(v), 5) for v in lo], [round(float(v), 5) for v in s], [0, 0], [1, 1]])
    d = un[:, :6].tobytes() + bytes(len(un) * 4) + ix.astype('<u2').tobytes() + un[:, 6:9].tobytes(); d += b'\0' * (-len(d) % 4); blob += d
    print(k, len(un), len(ix) // 3)
j = json.dumps(head, separators=(',', ':')).encode(); j += b' ' * (-(len(j) + 4) % 4); open(dst, 'wb').write(struct.pack('<I', len(j)) + j + blob)
