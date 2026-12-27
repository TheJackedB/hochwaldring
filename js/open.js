// Offene Welt, Darstellung: Gelände in Stufen, Straßen, Bäume und Gras entstehen stückweise rund ums Auto.
// Stadt und Dörfer sind wenige große Netze und stehen von Anfang an. Karte und Höhen kommen aus js/map.js.
import * as THREE from '../vendor/three.module.js';
import { U, TER, THEME, patch } from './gfx.js';
import { makeSurfaces } from './pbr.js';
import { Light } from './light.js';
import { Trees, tuft, WHITE } from './plants.js';
import { Batch, at, box, CON, MET, PLASTER, W, lamp, marker, postKit } from './props.js';
import { Town, cottage } from './city.js';
import { lake } from './world.js';
import { puddleMap } from './weather.js';
import { SIZE, CITY, VILLAGES } from './map.js';
import { rng } from './rand.js';
const ss = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); }, attr = (a, n) => new THREE.BufferAttribute(a, n);

// ---------- Gelände als Vierfachbaum: Kacheln von 4096 m bis 128 m, jede mit 32 x 32 Feldern. Nah am Auto also alle 4 m ein Punkt
const Q = 32, RING = Q + 3, LEAF = 128, INDEX = (() => { const a = []; for (let j = 0; j < RING - 1; j++) for (let i = 0; i < RING - 1; i++) { const o = j * RING + i, u = o + RING; a.push(o, u, o + 1, u, u + 1, o + 1); } return new THREE.BufferAttribute(new Uint16Array(a), 1); })();
class Ground {
  constructor(scene, M, mat) { this.scene = scene; this.M = M; this.mat = mat; this.all = new Map(); this.want = []; this.pool = []; this.eye = null; this.reach = 1.35; this.h = new Float32Array((RING + 2) ** 2); }
  key(s, i, j) { return s + ',' + i + ',' + j; }
  // Eine Kachel berechnen; der äußerste Ring hängt nach unten und schließt Ritzen zu gröberen Nachbarn
  build(s, i, j) {
    const { M, h } = this, st = s / Q, X = i * s, Z = j * s, w = RING + 2, sink = st < 5 ? .6 : st < 9 ? 1.3 : st < 17 ? 3 : st < 33 ? 6 : 9; let lo = 1e9, hi = -1e9;
    for (let b = 0; b < w; b++) for (let a = 0; a < w; a++) { const x = X + (a - 2) * st, z = Z + (b - 2) * st, y = M.land(x, z), d = M.out.d; h[b * w + a] = d < 6 + st * .7 ? y - sink * (1 - ss(2, 6 + st * .7, d)) : y; if (y < lo) lo = y; if (y > hi) hi = y; }
    let g = this.pool.pop(); if (!g) { g = new THREE.BufferGeometry(); g.setAttribute('position', attr(new Float32Array(RING * RING * 3), 3)); g.setAttribute('normal', attr(new Float32Array(RING * RING * 3), 3)); g.setIndex(INDEX); } const p = g.attributes.position.array, n = g.attributes.normal.array;
    for (let b = 0, o = 0; b < RING; b++) for (let a = 0; a < RING; a++, o += 3) { const u = Math.min(Q + 1, Math.max(1, a)), v = Math.min(Q + 1, Math.max(1, b)), k = (v + 1) * w + u + 1, nx = h[k - 1] - h[k + 1], nz = h[k - w] - h[k + w], l = 1 / Math.hypot(nx, 2 * st, nz); p[o] = X + (u - 1) * st; p[o + 1] = h[k] - (u !== a || v !== b ? st * 1.6 + 1 : 0); p[o + 2] = Z + (v - 1) * st; n[o] = nx * l; n[o + 1] = 2 * st * l; n[o + 2] = nz * l; }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; g.boundingSphere ??= new THREE.Sphere(); g.boundingSphere.center.set(X + s / 2, (lo + hi) / 2, Z + s / 2); g.boundingSphere.radius = Math.hypot(s * .7072, (hi - lo) / 2 + st * 2);
    const m = new THREE.Mesh(g, this.mat); m.receiveShadow = true; m.layers.set(1); m.visible = false; m.matrixAutoUpdate = false; this.scene.add(m); this.all.set(this.key(s, i, j), m);
  }
  update(eye) {
    if (this.eye && Math.hypot(this.eye.x - eye.x, this.eye.z - eye.z) < 12 && !this.want.length) return; (this.eye ??= new THREE.Vector3()).copy(eye); this.want.length = 0; const seen = new Set(), on = new Set();
    const visit = (s, i, j) => { const k = this.key(s, i, j); seen.add(k); const dx = Math.max(i * s - eye.x, eye.x - (i + 1) * s, 0), dz = Math.max(j * s - eye.z, eye.z - (j + 1) * s, 0), d = Math.hypot(dx, dz), c = s / 2;
      if (s > LEAF && d < s * this.reach) { const kids = [[i * 2, j * 2], [i * 2 + 1, j * 2], [i * 2, j * 2 + 1], [i * 2 + 1, j * 2 + 1]]; let ok = true; for (const [a, b] of kids) { const q = this.key(c, a, b); seen.add(q); if (!this.all.has(q)) { ok = false; this.want.push([d - s, c, a, b]); } } if (ok) { for (const [a, b] of kids) visit(c, a, b); return; } } on.add(k); };
    for (let i = -2; i < 2; i++) for (let j = -2; j < 2; j++) { if (!this.all.has(this.key(4096, i, j))) this.build(4096, i, j); visit(4096, i, j); }
    for (const [k, m] of this.all) { m.visible = on.has(k); if (!seen.has(k)) { this.scene.remove(m); this.pool.push(m.geometry); this.all.delete(k); } } this.want.sort((a, b) => b[0] - a[0]);
  }
  step() { const w = this.want.pop(); if (!w) return false; this.build(w[1], w[2], w[3]); if (!this.want.length) { this.want.length = 0; this.dirty = true; } return true; }
}

// ---------- Straßen: Stücke von rund 190 m mit Fahrbahn, Bankett, Leitplanken und Pfosten
const PIECE = 48, TYPE = { land: 1, pass: 1, fast: 2, air: 3, city: 4 };
class Roads {
  constructor(scene, M, mats) { this.scene = scene; this.M = M; this.mats = mats; this.list = []; this.want = []; this.live = new Set(); this.at = null; const mk = new Batch(), pk = new Batch(); marker((g, m, c, l) => mk.add(g, m, c, l)); for (const [g, m] of postKit()) pk.add(g, m, W, MET); this.mark = mk.geo(); this.post = pk.geo();
    for (const e of M.edges) { const c = Math.max(1, Math.round((e.n - 1) / PIECE)); for (let k = 0; k < c; k++) { const a = Math.round(k * (e.n - 1) / c), b = Math.round((k + 1) * (e.n - 1) / c), m = (a + b) >> 1; this.list.push({ e, a, b, x: e.x[m], z: e.z[m] }); } } }
  build(p) {
    const { e, a, b } = p, { M } = this, n = b - a + 1, h = e.half, city = e.kind === 'city', out = [], P = (i, lat, y) => [e.x[i] + e.tz[i] * lat, y, e.z[i] - e.tx[i] * lat];
    const strip = (cols, f, mat, extra) => { const w = cols.length, pos = new Float32Array(n * w * 3), idx = []; for (let k = 0; k < n; k++) for (let c = 0; c < w; c++) pos.set(f(a + k, cols[c], c), (k * w + c) * 3); for (let k = 0; k < n - 1; k++) for (let c = 0; c < w - 1; c++) { const u = k * w + c, v = u + w; idx.push(u, v, u + 1, v, v + 1, u + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', attr(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); extra?.(g, w); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.layers.set(1); m.matrixAutoUpdate = false; out.push(m); return m; };
    const lanes = [-1, -.5, 0, .5, 1]; strip(lanes, (i, l) => P(i, l * h, e.y[i]), this.mats.road, (g, w) => { const tk = new Float32Array(n * w * 4), c = new Float32Array(n * w * 3); for (let k = 0; k < n; k++) for (let q = 0; q < w; q++) { const i = a + k, s = i * e.ds, end = Math.min(s, e.L - s), on = ss(e.half + 7, e.half + 15, end), v = .97 + (M.noise(i * .31, q + e.id * 7) - .5) * .13; tk.set([lanes[q] * .5 + .5, s, h, TYPE[e.kind] + on * .5], (k * w + q) * 4); c.fill(v, (k * w + q) * 3, (k * w + q) * 3 + 3); } g.setAttribute('tk', attr(tk, 4)); g.setAttribute('color', attr(c, 3)); });
    // Bankett: in der Stadt Gehweg, sonst Gras bis unter das Gelände
    const cols = city ? [[0, .05], [.25, .06], [5, .06], [8.5, -.8]] : [[-.02, -.03], [1.3, -.06], [4.5, 0], [8.5, -.9]], cut = i => { const s = i * e.ds; return city && (s < 12.5 || e.L - s < 12.5); };
    for (const q of [1, -1]) { const i0 = [...Array(n).keys()].filter(k => !cut(a + k)); if (i0.length < 2) continue; strip(q > 0 ? cols.map((c, j) => j) : cols.map((c, j) => j).reverse(), (i, j) => { let s = i; if (city) s = Math.min(Math.max(i, Math.ceil(12.5 / e.ds)), e.n - 1 - Math.ceil(12.5 / e.ds)); const lat = q * (h + cols[j][0]), p = P(s, lat, 0); p[1] = j < 2 || city ? e.y[s] + cols[j][1] : M.land(p[0], p[2]) + cols[j][1] - .06; return p; }, this.mats.verge, (g, w) => g.setAttribute('color', attr(new Float32Array(n * w * 3).fill(1), 3))); }
    const inst = (g, l, mat) => { if (!l.length) return; const m = new THREE.InstancedMesh(g, mat, l.length); l.forEach((q, i) => m.setMatrixAt(i, q)); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); m.userData.shared = true; out.push(m); }, F = (i, lat, dy = 0, turn = 0) => new THREE.Matrix4().makeRotationY(Math.atan2(e.tx[i], e.tz[i]) + turn).setPosition(...P(i, lat, e.y[i] + dy));
    // Leitplanke mit gewelltem Profil
    const prof = [[0, .28], [.07, .36], [.07, .5], [.01, .61], [.07, .72], [.07, .86], [0, .94], [-.08, .94]]; for (const [q, wall] of [[1, e.wl], [-1, e.wr]]) { let run = []; const flush = () => { if (run.length > 1) { const w = prof.length, pos = [], idx = []; for (const i of run) for (const [o, y] of prof) pos.push(...P(i, q * (wall[i] + .1 - o), e.y[i] + y)); for (let k = 0; k < run.length - 1; k++) for (let c = 0; c < w - 1; c++) { const u = k * w + c, v = u + w; q > 0 ? idx.push(u, u + 1, v, v, u + 1, v + 1) : idx.push(u, v, u + 1, v, v + 1, u + 1); } const g = new THREE.BufferGeometry(), c = pos.length / 3; g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); g.setAttribute('color', attr(new Float32Array(c * 3).fill(1), 3)); g.setAttribute('ml', attr(new Float32Array(c).fill(MET), 1)); const m = new THREE.Mesh(g, this.mats.rail); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; out.push(m); inst(this.post, run.map(i => F(i, q * (wall[i] + .3), .45, q > 0 ? 0 : Math.PI)), this.mats.parts); } run = []; }; for (let i = a; i <= b; i++) if (wall[i] < 99) run.push(i); else flush(); flush(); }
    if (e.kind === 'land' || e.kind === 'pass') { const l = []; for (let i = Math.ceil(a / 9) * 9; i <= b; i += 9) { const s = i * e.ds; if (s < 26 || e.L - s < 26) continue; for (const q of [1, -1]) if ((q > 0 ? e.wl : e.wr)[i] > 99) l.push(F(i, q * (h + .9))); } inst(this.mark, l, this.mats.parts); }
    p.m = out; for (const m of out) this.scene.add(m); this.live.add(p);
  }
  update(eye) {
    if (this.at && Math.hypot(this.at.x - eye.x, this.at.z - eye.z) < 40) return; (this.at ??= new THREE.Vector3()).copy(eye); const R = this.R; this.want.length = 0;
    for (const p of this.list) { const d = Math.hypot(p.x - eye.x, p.z - eye.z); if (p.m) { if (d > R + 300) { for (const m of p.m) { this.scene.remove(m); m.userData.shared ? m.dispose() : m.geometry.dispose(); } p.m = null; this.live.delete(p); } } else if (d < R) this.want.push([d, p]); } this.want.sort((a, b) => b[0] - a[0]);
  }
  step() { const w = this.want.pop(); if (!w) return false; if (!w[1].m) this.build(w[1]); return true; }
}

// ---------- Bäume: Fernbilder je Kachel von 320 m, nah die Detailmodelle aus js/plants.js
const TILE = 5;
class Forest extends Trees {
  constructor(renderer, scene, M) { super(renderer, scene, []); this.cell = 64; this.scene = scene; this.M = M; this.tiles = new Map(); this.want = []; this.c = new THREE.Color(); this.o = new THREE.Object3D(); }
  at_(i, j) { const l = this.M.treesIn(i, j); for (const t of l) if (!t.m) { const o = this.o; o.position.set(t.x, t.y, t.z); o.rotation.y = t.r; o.scale.set(t.s, t.s * t.h, t.s); o.updateMatrix(); t.m = o.matrix.clone(); const a = t.r * 9.7 % 1, b = t.r * 5.3 % 1; t.c = new THREE.Color().setHSL(.16 + a * .12, .2, .7 + b * .2); } return l; }
  stream(eye) {
    if (this.on && Math.hypot(this.on.x - eye.x, this.on.z - eye.z) < 50) return; (this.on ??= new THREE.Vector3()).copy(eye); const s = TILE * 64, R = this.R0, n = Math.ceil(R / s), I = Math.floor(eye.x / s), J = Math.floor(eye.z / s); this.want.length = 0; const D = (i, j) => Math.hypot((i + .5) * s - eye.x, (j + .5) * s - eye.z);
    for (let i = I - n; i <= I + n; i++) for (let j = J - n; j <= J + n; j++) { const d = D(i, j); if (d < R && !this.tiles.has(i + ',' + j)) this.want.push([d, i, j]); } this.want.sort((a, b) => b[0] - a[0]);
    for (const [k, t] of this.tiles) { const [i, j] = k.split(',').map(Number); if (D(i, j) > R + 260) { for (const m of t) { this.scene.remove(m); m.dispose(); } this.tiles.delete(k); } }
  }
  step() {
    const w = this.job ?? (this.want.length ? { w: this.want.pop(), n: 0, by: [[], [], [], []] } : null); if (!w) return false; const [, i, j] = w.w;
    if (w.n < TILE * TILE) { for (let c = 0; c < TILE; c++, w.n++) for (const t of this.at_(i * TILE + w.n % TILE, j * TILE + (w.n / TILE | 0))) w.by[t.k].push(t); this.job = w; return true; }
    const out = []; w.by.forEach((l, k) => { if (!l.length) return; const m = new THREE.InstancedMesh(this.k[k].farG, this.k[k].far, l.length); l.forEach((t, n) => { m.setMatrixAt(n, t.m); m.setColorAt(n, t.c); }); m.castShadow = true; m.computeBoundingSphere(); this.scene.add(m); out.push(m); }); this.tiles.set(i + ',' + j, out); this.job = null; return true;
  }
}

// ---------- Gras: Felder von 20 m rund ums Auto, jedes in Häppchen gesetzt
const PATCH = 20, FULL = 3000, PART = 500;
class Lawn {
  constructor(scene, M) { this.M = M; const [g, m] = tuft(); this.slots = []; this.mk = () => { const im = new THREE.InstancedMesh(g, m, FULL); im.setColorAt(0, WHITE); im.receiveShadow = true; im.layers.set(4); im.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 17); im.visible = false; im.k = null; im.done = 0; im.n = 0; scene.add(im); return im; }; this.dens = 0; this.k = 1; this.slots.push(this.mk()); }
  fill(im, all) {
    const { M } = this, r = im.done ? im.rnd : im.rnd = rng((im.i * 92821 ^ im.j * 68917) >>> 0), A = im.instanceMatrix.array, C = im.instanceColor.array, to = all ? FULL : Math.min(FULL, im.done + PART), from = im.n; let y = 0;
    for (let k = im.done; k < to; k++) { const x = (im.i + r()) * PATCH, z = (im.j + r()) * PATCH, a = r(), b = r() * 6.283, S = .75 + r() * .6, v = r(); y = M.land(x, z); const d = M.out.d; if (d < .02 || M.town(x, z) > .5 || y < 26 || y > 480) continue; const edge = Math.min(1, d / 5), pt = .5 + .5 * Math.sin(x * .31 + Math.sin(z * .23) * 2) * Math.sin(z * .27), H = (.3 + .3 * edge + .55 * pt * edge) * (.75 + a * .5), c = Math.cos(b) * S, s = Math.sin(b) * S, o = im.n * 16; A[o] = c; A[o + 2] = -s; A[o + 5] = H; A[o + 8] = s; A[o + 10] = c; A[o + 12] = x; A[o + 13] = y - .08; A[o + 14] = z; A[o + 15] = 1; const q = .72 + v * .4 + pt * .12, dry = a * .12 + (1 - pt) * .1; C[im.n * 3] = q * (.92 + dry); C[im.n * 3 + 1] = q; C[im.n * 3 + 2] = q * (.86 - dry); im.n++; }
    im.done = to; im.boundingSphere.center.set((im.i + .5) * PATCH, y, (im.j + .5) * PATCH); if (im.n > from) { im.instanceMatrix.addUpdateRange(from * 16, (im.n - from) * 16); im.instanceColor.addUpdateRange(from * 3, (im.n - from) * 3); im.instanceMatrix.needsUpdate = im.instanceColor.needsUpdate = true; }
  }
  update(eye, dens, snow) {
    this.dens = dens; const K = Math.min(2, Math.max(.6, this.k)), n = Math.ceil(3 * K), I = Math.floor(eye.x / PATCH), J = Math.floor(eye.z / PATCH), want = []; if (dens) for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const d = Math.hypot((I + i + .5) * PATCH - eye.x, (J + j + .5) * PATCH - eye.z); if (d < 68 * K) want.push([d, I + i, J + j]); } want.sort((a, b) => a[0] - b[0]);
    while (this.slots.length < want.length) this.slots.push(this.mk()); const keep = new Set(want.map(w => w[1] + ',' + w[2])), free = this.slots.filter(m => !keep.has(m.k)); for (const [, i, j] of want) { const k = i + ',' + j; if (this.slots.some(m => m.k === k) || !free.length) continue; const m = free.pop(); Object.assign(m, { k, i, j, done: 0, n: 0 }); }
    for (const m of this.slots) { const d = Math.max(0, Math.hypot((m.i + .5) * PATCH - eye.x, (m.j + .5) * PATCH - eye.z) - 12), on = keep.has(m.k) && m.n > 0; m.visible = on; m.d = keep.has(m.k) ? d : 1e9; if (on) m.count = Math.min(m.n, Math.round(FULL * dens * (snow ? .4 : 1) * Math.max(.1, 1 - d / (58 * K)))); }
  }
  step(all) { let b = null; for (const m of this.slots) if (m.k && m.d < 1e9 && m.done < FULL && (!b || m.d < b.d)) b = m; if (!b) return false; this.fill(b, all); return true; }
}

export function buildOpen(scene, renderer, M, fine = true) {
  const surfaces = makeSurfaces(renderer, fine ? 1024 : 512); U.uA.value = surfaces.A; U.uB.value = surfaces.B; // noch leer, main.js ruft surfaces.draw()
  const S = o => new THREE.MeshStandardMaterial({ roughness: .95, metalness: 0, ...o }), parts = patch(S({ vertexColors: true }), 'parts');
  const mats = { road: patch(S({ vertexColors: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 }), 'road'), verge: patch(S({ vertexColors: true, side: THREE.DoubleSide }), 'ground'), rail: patch(S({ vertexColors: true, side: THREE.DoubleSide }), 'parts'), parts, ground: patch(S({}), 'ground') };
  // Pfützen: eine Karte von 2048 m, die sich entlang jeder Straße wiederholt
  const P = { L: 2048, N: 512, half: 1, y: new Float64Array(512) }; puddleMap(P); { const pd = P.puddles, h = new Uint16Array(pd.data.length); for (let i = 0; i < h.length; i++) h[i] = THREE.DataUtils.toHalfFloat(pd.data[i]); const t = new THREE.DataTexture(h, pd.W, pd.H, THREE.RedFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; U.uPud.value = t; }
  // Übersichtskarte für Bergschatten, Wald (Stadt negativ) und Wolken
  const n = TER.n, height = { n, size: TER.size, h: new Float32Array(n * n) }, d = U.uTer.value.image.data, f = THREE.DataUtils.toHalfFloat; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = j * n + i, x = ((i + .5) / n - .5) * SIZE, z = ((j + .5) / n - .5) * SIZE, h = M.base(x, z), u = i / n * 256, v = j / n * 256; height.h[o] = h; d[o * 4 + 1] = f(M.woods(x, z, h) - M.town(x, z)); d[o * 4 + 2] = f(h); d[o * 4 + 3] = f(M.noise(u / 32, v / 32) * .5 + M.noise(u / 16, v / 16) * .27 + M.noise(u / 8, v / 8) * .15 + M.noise(u / 4, v / 4) * .08); }
  const light = new Light(scene, renderer, height); scene.add(lake());
  const ground = new Ground(scene, M, mats.ground), roads = new Roads(scene, M, mats), trees = new Forest(renderer, scene, M), lawn = new Lawn(scene, M);
  // Stadt: Hochhäuser, Gehwegecken, Laternen
  const town = new Town(scene, M, parts); const inst = (g, l, mat = parts, colors) => { const m = new THREE.InstancedMesh(g, mat, l.length); l.forEach((q, i) => m.setMatrixAt(i, q)); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m); return m; }, F = o => new THREE.Matrix4().makeRotationY(o.yaw).setPosition(o.x, o.y, o.z);
  { const pos = []; for (let i = 0; i < CITY.nx; i++) for (let j = 0; j < CITY.ny; j++) { const x = -(CITY.x0 + i * CITY.step), z = CITY.n0 + j * CITY.step, y = CITY.y + .06; for (const a of [-1, 1]) for (const b of [-1, 1]) { const x0 = x + Math.min(a * 7, a * 13), x1 = x + Math.max(a * 7, a * 13), z0 = z + Math.min(b * 7, b * 13), z1 = z + Math.max(b * 7, b * 13); pos.push(x0, y, z0, x0, y, z1, x1, y, z0, x1, y, z0, x0, y, z1, x1, y, z1); } } const g = new THREE.BufferGeometry(), c = pos.length; g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); g.setAttribute('color', attr(new Float32Array(c).fill(1), 3)); const m = new THREE.Mesh(g, mats.verge); m.receiveShadow = true; m.layers.set(1); scene.add(m); }
  { const b = new Batch(); lamp((g, m, c, l) => b.add(g, m, c, l), -1); const g = b.geo(), by = Object.groupBy(M.lamps, q => Math.floor(q.x / 450) + ',' + Math.floor(q.z / 450)); for (const l of Object.values(by)) inst(g, l.map(F)); }
  // Dörfer: vier Haustypen, je Dorf ein Netz; Kirche mit Turm, Ortstafeln
  const kinds = [0, 1, 2, 3].map(k => { const b = new Batch(); cottage((g, m, c, l) => b.add(g, m, c, l), k); return b.geo(); }); for (const id in VILLAGES) kinds.forEach((g, k) => { const l = M.houses.filter(h => h.id === id && h.k === k); if (l.length) inst(g, l.map(F)); });
  { const b = new Batch(), put = (g, m, c, l) => b.add(g, m, c, l), roof = (w, h, l, y, z, c) => put(new THREE.CylinderGeometry(.05, Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4), at(0, y + h / 2, z).scale(new THREE.Vector3(w, h, l)), c, PLASTER), wall = 0xf0ebe0; put(box(9, 11, 18), at(0, 3.5, 3), wall, PLASTER); { const g = new THREE.CylinderGeometry(5.6, 5.6, 18.6, 3, 1).rotateX(Math.PI / 2).rotateZ(Math.PI); g.scale(1, .8, 1); put(g, at(0, 10.6, 3), 0x6a3a28, PLASTER); } put(box(5.4, 24, 5.4), at(0, 9, -8), wall, PLASTER); roof(6, 13, 6, 21, -8, 0x3f5a52); for (const s of [-1, 1]) { put(box(.12, 2.6, 1.5), at(s * 2.72, 17, -8), 0x22262a); put(box(1.5, 2.6, .12), at(0, 17, -8 + s * 2.72), 0x22262a); for (let z = -3; z < 11; z += 3.4) put(box(.12, 4, 1.2), at(s * 4.5, 4.6, z), 0x26323c); } put(new THREE.CylinderGeometry(.9, .9, .1, 24).rotateX(Math.PI / 2), at(0, 13.4, -10.72), W, PLASTER); inst(b.geo(), M.churches.map(F)); }
  const poles = []; for (const id in VILLAGES) { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#f3c417'; g.fillRect(0, 0, 512, 256); g.strokeStyle = g.fillStyle = '#14181c'; g.lineWidth = 10; g.strokeRect(12, 12, 488, 232); g.textAlign = 'center'; g.font = '700 82px Saira, Arial'; g.fillText(VILLAGES[id], 256, 128, 460); g.font = '500 40px Saira, Arial'; g.fillText('Hochland', 256, 200); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = S({ map: t, roughness: .5 });
    for (const [e, dir] of M.nodes[id].out) { const i = Math.round((dir > 0 ? Math.min(350, e.L * .45) : e.L - Math.min(350, e.L * .45)) / e.ds), lat = dir * (e.half + 2.4), x = e.x[i] + e.tz[i] * lat, z = e.z[i] - e.tx[i] * lat, q = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.1), m); q.position.set(x, e.y[i] + 2.1, z); q.rotation.y = Math.atan2(e.tx[i], e.tz[i]) + (dir > 0 ? 0 : Math.PI); q.castShadow = true; scene.add(q); for (const s of [-.8, .8]) poles.push(at(x + e.tz[i] * s - e.tx[i] * dir * .06, e.y[i] + 1.2, z - e.tx[i] * s - e.tz[i] * dir * .06)); } }
  { const b = new Batch(); b.add(box(.08, 2.9, .08), at(), W, MET); inst(b.geo(), poles); }

  scene.traverse(m => m.isMesh && m.material.isMeshStandardMaterial && patch(m.material));
  let tierQ = 2, view = 1; const R = [900, 1300, 1700, 2000], RT = [650, 950, 1200, 1500];
  // Je Bild höchstens ms Millisekunden Nachschub; all = alles sofort (Start, Schnellreise)
  // Reichweiten von Straßen, Bäumen, Häuserdetails, Gelände und Gras. k: Sichtweite aus den Optionen
  const reach = k => { roads.R = R[tierQ] * k; trees.R0 = RT[tierQ] * k; town.R = [110, 180, 240, 320][tierQ] * k; ground.reach = [1, 1.2, 1.35, 1.6][tierQ] * Math.max(.7, k); lawn.k = k; }, again = () => { roads.at = trees.on = ground.eye = town.pos = null; };
  function stream(eye, ms, all) {
    ground.update(eye); roads.update(eye); trees.stream(eye); town.update(eye); const end = performance.now() + (all ? 1e9 : ms); let g = true;
    do { if (ground.step()) { if (ground.dirty) { ground.dirty = false; ground.eye = null; ground.update(eye); } } else if (!roads.step() && !town.step() && !trees.step() && !lawn.step(all)) g = false; } while (g && performance.now() < end); if (!g && ground.dirty !== undefined) ground.update(eye);
  }
  const far = [0, 1, 2, 3, 4].map(() => ({ material: { color: { set() { } } } }));
  // Sofort entsteht höchstens die normale Sichtweite, der Rest folgt während der Fahrt. So bleibt die Ladezeit gleich
  const plants = (eye, s, q, all) => { if (all) { reach(Math.min(1, view)); again(); } lawn.update(eye, [0, .4, .8, 1][q], U.uSnow.value > 0); stream(eye, 2.5, all); if (all) lawn.update(eye, [0, .4, .8, 1][q], U.uSnow.value > 0); trees.update(eye, [0, 55, 80, 95][q] * view); if (all && view > 1) { reach(view); again(); } };
  return { surfaces, sky: light.sky, light, lights: far, plants, land: (x, z) => [M.land(x, z), M.out.d], puddle: P.puddleAt, parts, mats, ground, roads, trees, lawn, town, stream, setWeather: t => light.setWeather(t), tier: q => { light.tier(q); U.uFine.value = q > 2 ? 1 : 0; tierQ = q; reach(view); again(); }, view: k => { view = k; trees.cap = trees.capOf(k); reach(k); again(); }, nearTrees: on => { U.uNear.value = on ? trees.lim : 0; }, get todo() { return ground.want.length + roads.want.length + trees.want.length + town.want.length; } };
}
