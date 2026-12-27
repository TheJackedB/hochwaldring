// Bäume und Gras. Nah: echte Äste und Blätter; fern: aus demselben Baum gerenderte Bilder auf gekreuzten Flächen.
import * as THREE from '../vendor/three.module.js';
import { U, THEME, patch, sprays, foliage, bark, blades, frond, cactusSkin } from './gfx.js';
import { TRACK } from './tracks.js';
import { joinGeo } from './carshape.js';
import { rng } from './rand.js';
const mod = (a, n) => ((a % n) + n) % n, V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
// Karte aus Streifen: o Ursprung, d Richtung mal Länge, s halbe Breite, droop Durchhang; Normalen zeigen vom Baum weg
function cards() { const pos = [], nor = [], uv = [], col = [], c = new THREE.Color(); return {
  card(o, d, side, droop, n, [u0, v0, u1, v1], nf, color, shade) { const P = (t, q) => V(o.x + d.x * t + side.x * q, o.y + d.y * t + side.y * q - droop * t * t, o.z + d.z * t + side.z * q); for (let i = 0; i < n; i++) for (const [t, q] of [[i, -1], [i + 1, -1], [i, 1], [i, 1], [i + 1, -1], [i + 1, 1]]) { const T = t / n, p = P(T, q), m = nf(p), s = shade(p, T); pos.push(p.x, p.y, p.z); nor.push(m.x, m.y, m.z); uv.push(u0 + (u1 - u0) * T, v0 + (v1 - v0) * (q * .5 + .5)); c.set(color); col.push(c.r * s, c.g * s, c.b * s); } },
  geo() { const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); return g; } }; }
const limb = (a, b, r0, r1, seg = 6) => { const g = new THREE.CylinderGeometry(r1, r0, a.distanceTo(b), seg, 1, true), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * Math.max(1, Math.round(r0 * 9)), u.getY(i) * a.distanceTo(b) * .6); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize())); return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); };
function spruce(seed, H, wide) {
  const r = rng(seed), c = cards(), nf = p => V(p.x, Math.hypot(p.x, p.z) * .55 + .35, p.z).normalize(), n = 340;
  // Äste ohne Etagen: jeder mit eigener Länge, unten hängend, oben steigend, um die eigene Achse gekippt
  for (let k = 0; k < n; k++) { const t = ((k + r()) / n) ** 1.12, a = k * 2.39996 + r() * .7, l = (wide * (1 - t) ** .86 * Math.min(1, .78 + t * 3) + .32) * (.68 + r() * .5), w = l * (.3 + r() * .12) + .12, tilt = -.22 + .75 * t + (r() - .5) * .3, roll = (r() - .5) * 1.3, cr = Math.cos(roll) * w, d = V(Math.cos(a) * l, tilt * l, Math.sin(a) * l), side = V(-Math.sin(a) * cr, Math.sin(roll) * w, Math.cos(a) * cr), v = r() > .5 ? .5 : 0;
    c.card(V(0, H * (.09 + .87 * t), 0), d, side, l * (.26 - t * .2), 3, [0, v, 1, v + .5], nf, 0xffffff, (p, T) => (.34 + .82 * T) * (.82 + .3 * t) * (.86 + .28 * (k * .618 % 1))); }
  for (const a of [0, 1.05, 2.1]) c.card(V(0, H * .9, 0), V(0, H * .13, 0), V(Math.cos(a) * .22, 0, Math.sin(a) * .22), 0, 1, [.55, 0, 1, .5], nf, 0xffffff, () => 1);
  return { leaf: c.geo(), wood: limb(V(0, -.4, 0), V(0, H * .97, 0), H * .024, .02, 9), H: H * 1.04, W: wide * 1.25 };
}
function broad(seed, H, crown, n, lean = 1) {
  const r = rng(seed), c = cards(), wood = [], tips = [], top = V((r() - .5) * .5, H * .5, (r() - .5) * .5), C = V(0, H * .62, 0); wood.push(limb(V(0, -.4, 0), V(top.x * .4, H * .28, top.z * .4), H * .032, H * .023, 10), limb(V(top.x * .4, H * .28, top.z * .4), top, H * .023, H * .014, 8));
  for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283 * 1.62, e = .25 + r() * .95, s = V(top.x * .5, H * (.27 + .23 * i / 11), top.z * .5), m = V(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)).multiplyScalar(crown * .55).add(s); wood.push(limb(s, m, H * .012, H * .007, 5)); for (let k = 0; k < 2; k++) { const q = m.clone().sub(s).normalize().add(V(r() - .5, r() * .5, r() - .5)).normalize().multiplyScalar(crown * .5).add(m); wood.push(limb(m, q, H * .007, .012, 4)); tips.push(q); } }
  const nf = p => p.clone().sub(C).normalize().multiplyScalar(.85).add(V(0, .3, 0)).normalize(), E = V(crown, H * .4, crown);
  // Kleine Kronenballen geben Tiefe zwischen hellen und dunklen Stellen
  const lumps = Array.from({ length: 15 }, (_, i) => { const y = 1 - (i + .5) / 15 * 1.7, a = i * 2.4 + r(), q = Math.sqrt(1 - Math.min(1, y * y)); return V(Math.cos(a) * q, y, Math.sin(a) * q).multiplyScalar(.62 + r() * .12).multiply(E).add(C); }); lumps.push(C.clone());
  for (let i = 0; i < n; i++) { const L = lumps[i % lumps.length], y = r() * 2 - 1, a = r() * 6.283, q = Math.sqrt(1 - y * y), R = crown * .42 * Math.cbrt(.25 + .75 * r()), o = V(Math.cos(a) * q, y * .85, Math.sin(a) * q), p = L.clone().addScaledVector(o, R), s = crown * (.3 + r() * .14), d = V(r() - .5, r() - .5, r() - .5).normalize(), side = d.clone().cross(o.lengthSq() > .1 ? o.clone().add(V(.01, .2, .03)) : UP).normalize(), depth = R / (crown * .42), out = p.clone().sub(C).divide(E).length(), sh = (.42 + .58 * depth ** 2) * (.5 + .5 * Math.min(1, out)) * (.8 + .25 * (y * .5 + .5)); c.card(p.clone().addScaledVector(d, -s), d.multiplyScalar(2 * s), side.multiplyScalar(s * lean), 0, 1, [0, 0, 1, 1], z => nf(z).multiplyScalar(.6).addScaledVector(o, .5).normalize(), 0xffffff, () => sh); }
  return { leaf: c.geo(), wood: joinGeo(wood.map(g => g.toNonIndexed())), H: H * 1.08, W: crown * 1.35 };
}
// Palme: gebogener Stamm, Wedel mit Durchhang
function palm(seed, H) {
  const r = rng(seed), c = cards(), wood = [], P = t => V(Math.sin(t * 1.3) * H * .12, H * t, Math.sin(t * 2) * H * .03), top = P(1), nf = p => V(p.x - top.x, .9, p.z - top.z).normalize(); for (let i = 0; i < 9; i++) wood.push(limb(P(i / 9 - (i ? .005 : .05)), P((i + 1) / 9), H * (.026 - .0012 * i) * (i ? 1 : 1.25), H * (.0225 - .0012 * i), 8));
  for (let i = 0; i < 24; i++) { const a = i * 2.4 + r() * .4, up = .75 - i / 24 * 1.25, l = H * (.3 + r() * .07), d = V(Math.cos(a) * l * Math.cos(up * .8), Math.sin(up) * l, Math.sin(a) * l * Math.cos(up * .8)), side = V(-Math.sin(a) * l * .2, (r() - .5) * .3, Math.cos(a) * l * .2); c.card(top.clone(), d, side, l * (.42 + r() * .2), 6, [0, 0, 1, 1], nf, i > 20 ? 0xb89a62 : 0xffffff, (p, T) => .55 + .55 * T); }
  return { leaf: c.geo(), wood: joinGeo(wood), H: H * 1.25, W: H * .42 };
}
// Säulenkaktus mit Rippen und Armen
function cactus(seed, H, arms) {
  const r = rng(seed), out = [], tube = (pts, R) => { const cv = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(cv, 14, R, 20), p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const row = Math.floor(i / 21), col = i % 21, t = row / 14, cap = Math.sqrt(Math.max(.02, 1 - Math.max(0, (t - .86) / .14) ** 2)), k = (col % 2 ? .84 : 1) * cap, q = cv.getPointAt(t); p.setXYZ(i, q.x + n.getX(i) * R * k, q.y + n.getY(i) * R * k, q.z + n.getZ(i) * R * k); } out.push(g); };
  tube([V(0, -.3, 0), V(0, H * .5, 0), V(.05, H, 0)], H * .055); for (let i = 0; i < arms; i++) { const a = r() * 6.28, y = H * (.3 + r() * .25), l = H * (.13 + r() * .05), h = H * (.2 + r() * .22), x = Math.cos(a), z = Math.sin(a); tube([V(0, y, 0), V(x * l * .8, y + .02 * H, z * l * .8), V(x * l * 1.15, y + h * .35, z * l * 1.15), V(x * l * 1.15, y + h, z * l * 1.15)], H * .038); }
  const g = joinGeo(out), n = g.attributes.position.count, col = new Float32Array(n * 3).fill(1); for (let i = 0; i < n; i++) col.fill(.62 + .4 * Math.min(1, g.attributes.position.getY(i) / H), i * 3, i * 3 + 3); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return { leaf: g, wood: limb(V(0, -.4, 0), V(0, .1, 0), H * .03, H * .03, 6), H: H * 1.06, W: H * .3 };
}
// Vier Arten je Landschaft: 0 und 2 rundlich, 1 und 3 hoch. bg: Saumfarbe des Fernbilds
const SPECIES = {
  wald: (L, W, b, bi) => { const sp = L(sprays()); return [{ ...broad(31, 9, 3.3, 190), lm: L(foliage(5, [104, 140, 54], 21, 2100, 'beech')), wm: b }, { ...spruce(32, 12, 2.9), lm: sp, wm: b, bg: 0x2a4c24 }, { ...broad(33, 10.5, 2.5, 150, .9), lm: L(foliage(8, [138, 158, 66], 14, 2300, 'birch')), wm: bi }, { ...spruce(34, 14, 2.1), lm: sp, wm: b, bg: 0x2a4c24 }]; },
  wueste: (L, W, b) => { const k = L(cactusSkin()); return [{ ...broad(41, 2.1, 1.3, 90), lm: L(foliage(5, [150, 140, 84], 9, 2600)), wm: b, bg: 0x6a6238 }, { ...cactus(42, 5.2, 2), lm: k, wm: b, bg: 0x4c6034 }, { ...broad(43, 1.3, 1.1, 70), lm: L(foliage(8, [178, 158, 98], 8, 2400)), wm: b, bg: 0x7a6a40 }, { ...cactus(44, 6.8, 4), lm: k, wm: b, bg: 0x4c6034 }]; },
  kueste: (L, W, b) => { const f = L(frond()); return [{ ...broad(51, 6, 2.7, 170), lm: L(foliage(5, [122, 138, 92], 11, 2500)), wm: b, bg: 0x565f3e }, { ...palm(52, 9.5), lm: f, wm: b, bg: 0x47692c }, { ...broad(53, 8.5, 3.6, 170, .8), lm: L(foliage(8, [74, 112, 50], 12, 2700, 'beech')), wm: b, bg: 0x33501f }, { ...palm(54, 12), lm: f, wm: b, bg: 0x47692c }]; },
  stadt: (L, W, b, bi) => SPECIES.wald(L, W, b, bi), welt: (L, W, b, bi) => SPECIES.wald(L, W, b, bi),
};
// Arten: Buche, Fichte, Birke, schlanke Fichte
export const KINDS = 4;
export class Trees {
  constructor(renderer, scene, list) {
    const S = ({ roughnessMap, ...o }, k) => patch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, ...o }), k), leafM = map => S({ map, vertexColors: true, alphaTest: .4 }, 'leaf'), W = bark();
    this.k = SPECIES[TRACK.theme](leafM, W, S({ side: THREE.FrontSide }, 'trunk'), S({ ...W, side: THREE.FrontSide }, 'leafwood'));
    this.list = list; this.grid = new Map(); this.at = null; this.cap = 260; const most = 900; this.capOf = k => Math.min(most, Math.round(260 * Math.max(1, k * k))); const o = new THREE.Object3D(), tiles = {};
    for (const t of list) { const q = Math.floor(t.x / 60) + ',' + Math.floor(t.z / 60); if (!this.grid.has(q)) this.grid.set(q, []); this.grid.get(q).push(t); (tiles[Math.floor(t.x / 420) + ',' + Math.floor(t.z / 420) + ',' + t.k] ??= []).push(t); o.position.set(t.x, t.y, t.z); o.rotation.y = t.r; o.scale.set(t.s, t.s * t.h, t.s); o.updateMatrix(); t.m = o.matrix.clone(); }
    for (const k of this.k) { k.far = S({ map: this.bake(renderer, k), color: 0xffffff, alphaTest: .3 }, 'leaffar'); k.farG = this.cross(k); k.near = [new THREE.InstancedMesh(k.leaf, k.lm, most), new THREE.InstancedMesh(k.wood, k.wm, most)]; for (const m of k.near) { m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.layers.set(3); m.setColorAt(0, new THREE.Color()); scene.add(m); } }
    for (const key in tiles) { const l = tiles[key], k = this.k[+key.at(-1)], im = new THREE.InstancedMesh(k.farG, k.far, l.length); l.forEach((t, i) => { im.setMatrixAt(i, t.m); im.setColorAt(i, t.c); }); im.castShadow = true; /* eigene Kreuzflächen würden harte Schattenkanten werfen */ im.computeBoundingSphere(); scene.add(im); }
  }
  // Baum von der Seite in eine Textur rendern (nur Farbe und Verschattung, Licht kommt später)
  bake(renderer, k) {
    const rt = new THREE.WebGLRenderTarget(512, 1024, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4 }), sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-k.W, k.W, k.H, -.4, -50, 50), M = (m, v) => new THREE.MeshBasicMaterial({ map: m.map, color: m.map ? 0xffffff : 0x5a4a3c, vertexColors: v, side: THREE.DoubleSide, alphaTest: v ? .4 : 0 });
    sc.add(new THREE.Mesh(k.leaf, M(k.lm, true)), new THREE.Mesh(k.wood, M(k.wm, false))); const old = new THREE.Color(), a = renderer.getClearAlpha(), tm = renderer.toneMapping; renderer.getClearColor(old); renderer.toneMapping = THREE.NoToneMapping;
    renderer.setClearColor(new THREE.Color(k.bg ?? 0x4c6428), 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(sc, cam); renderer.setRenderTarget(null); renderer.setClearColor(old, a); renderer.toneMapping = tm; return rt.texture;
  }
  cross(k) { const c = cards(), up = V(0, 1, 0); for (const a of [0, 1.047, 2.094]) { const s = V(Math.cos(a) * k.W, 0, Math.sin(a) * k.W); c.card(V(0, -.4, 0), V(0, k.H + .4, 0), s, 0, 3, [0, 0, 0, 1], p => V(p.x / k.W, .25 + .35 * p.y / k.H, p.z / k.W).add(V(-Math.sin(a) * .25, 0, Math.cos(a) * .25)).normalize(), 0xffffff, () => 1); } const g = c.geo(), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, u.getY(i), (p.getY(i) + .4) / (k.H + .4)); g.deleteAttribute('color'); return g; }
  at_(i, j) { return this.grid.get(i + ',' + j) ?? []; }
  // Bäume im Umkreis R als Detailmodell; der Fern-Shader blendet genau diese aus
  update(eye, R) {
    if (this.at && this.R === R && this.at.distanceToSquared(eye) < 36) return; (this.at ??= V()).copy(eye); this.R = R; const n = new Array(KINDS).fill(0), near = [], K = this.cell ?? 60, c = Math.ceil(R / K), gx = Math.floor(eye.x / K), gz = Math.floor(eye.z / K);
    if (R) for (let i = -c; i <= c; i++) for (let j = -c; j <= c; j++) for (const t of this.at_(gx + i, gz + j)) { const d = Math.hypot(t.x - eye.x, t.z - eye.z); if (d < R) near.push([d, t]); }
    near.sort((a, b) => a[0] - b[0]); let lim = R; for (const [d, t] of near) { if (n[t.k] >= this.cap) { lim = d; break; } const i = n[t.k]++; for (const m of this.k[t.k].near) { m.setMatrixAt(i, t.m); m.setColorAt(i, m.material === this.k[t.k].lm ? t.c : WHITE); } }
    this.k.forEach((k, i) => { for (const m of k.near) { m.count = n[i]; m.visible = n[i] > 0; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; } }); U.uEye.value.copy(eye); U.uNear.value = this.lim = lim;
  }
}
export const WHITE = new THREE.Color(1, 1, 1);

// Gras in Abschnitten von rund 24 m; ein kleiner Vorrat an Abschnitten wandert mit dem Auto mit
const STEP = 12, FULL = 5200, PART = 1000;
// Büschel und Material der Halme, auch für die offene Welt
export function tuft() {
    const c = cards(); for (const a of [.2, 1.25, 2.3]) c.card(V(0, -.03, 0), V(Math.sin(a) * .06, .46, Math.cos(a) * .06), V(Math.cos(a) * .4, 0, Math.sin(a) * .4), 0, 2, [0, 0, 0, 1], () => UP, 0xffffff, (p, t) => .5 + .5 * Math.min(1, t * 1.6));
    const g = c.geo(), u = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, .02 + .96 * u.getY(i), Math.max(0, (p.getY(i) + .03) / .46));
    const m = patch(new THREE.MeshLambertMaterial({ map: blades(), vertexColors: true, side: THREE.DoubleSide, alphaTest: .38 }), 'grass'); return [g, m];
}
export class Grass {
  constructor(scene, T) {
    this.T = T; const [g, m] = tuft(); this.n = Math.floor(T.N / STEP); this.slots = [];
    for (let i = 0; i < 13; i++) { const im = new THREE.InstancedMesh(g, m, FULL); im.setColorAt(0, WHITE); im.receiveShadow = true; im.layers.set(4); im.chunk = -1; im.boundingSphere = new THREE.Sphere(); im.visible = false; scene.add(im); this.slots.push(im); }
  }
  // Ein Abschnitt entsteht in Häppchen (from bis to), sonst stockt das Bild beim Fahren
  fill(im, chunk, from = 0, to = FULL) {
    const { T } = this, r = im.rnd = from ? im.rnd : rng(chunk * 7 + 3), M = im.instanceMatrix.array, C = im.instanceColor.array, h = T.half;
    for (let k = from; k < to; k++) { const p = (chunk * STEP + r() * STEP) % T.N, i = Math.floor(p), j = (i + 1) % T.N, f = p - i, s = r() > .5 ? 1 : -1, w = (s > 0 ? T.wallL : T.wallR)[i], a = h + 1.16, q = r(), lat = s * (a + (w + 5 - a) * q), x = T.x[i] + (T.x[j] - T.x[i]) * f + T.tz[i] * lat, z = T.z[i] + (T.z[j] - T.z[i]) * f - T.tx[i] * lat, y = T.y[i] + (T.y[j] - T.y[i]) * f + (T.rise?.(i, lat) ?? 0);
      const al = Math.abs(lat), wall = al > w - .9, edge = Math.min(1, (al - a) / 2.2), patchy = .5 + .5 * Math.sin(x * .31 + Math.sin(z * .23) * 2) * Math.sin(z * .27), S = .75 + r() * .6, H = (wall ? 1.25 + r() * .7 : (.3 + .28 * edge + .5 * patchy * edge) * (.75 + r() * .5)), b = r() * 6.283, cb = Math.cos(b) * S, sb = Math.sin(b) * S, o = k * 16;
      M[o] = cb; M[o + 1] = 0; M[o + 2] = -sb; M[o + 4] = 0; M[o + 5] = H; M[o + 6] = 0; M[o + 8] = sb; M[o + 9] = 0; M[o + 10] = cb; M[o + 12] = x; M[o + 13] = al > w + .55 ? y - .95 * Math.min(1, (al - w - .5)) : y - .02; M[o + 14] = z; M[o + 15] = 1; M[o + 3] = M[o + 7] = M[o + 11] = 0;
      const v = .72 + r() * .4 + patchy * .12, dry = r() * .12 + (1 - patchy) * .1; const [r_, g_, b_] = THEME.lawn[1]; C[k * 3] = v * (.92 + dry) * r_; C[k * 3 + 1] = v * g_; C[k * 3 + 2] = v * (.86 - dry) * b_; }
    im.instanceMatrix.addUpdateRange(from * 16, (to - from) * 16); im.instanceColor.addUpdateRange(from * 3, (to - from) * 3); im.instanceMatrix.needsUpdate = im.instanceColor.needsUpdate = true; im.done = to; const c = T.at((chunk + .5) * STEP * T.ds); im.boundingSphere.center.set(c.x, c.y, c.z); im.boundingSphere.radius = 30; im.chunk = chunk;
  }
  // s: Streckenposition; dens 0..1 je Grafikstufe. Höchstens zwei neue Abschnitte je Bild
  update(eye, s, dens, snow, all) {
    dens *= THEME.lawn[0];
    const own = Math.floor(s / this.T.ds / STEP), want = []; if (dens) for (let k = 0; k <= 8; k++) { want.push(mod(own + k, this.n)); if (k && k < 5) want.push(mod(own - k, this.n)); }
    const free = this.slots.filter(m => !want.includes(m.chunk)); const open = this.slots.find(m => m.done < FULL && want.includes(m.chunk)); if (open && !all) this.fill(open, open.chunk, open.done, Math.min(FULL, open.done + PART));
    else for (const c of want) if (!this.slots.some(m => m.chunk === c && m.done) && free.length) { this.fill(free.pop(), c, 0, all ? FULL : PART); if (!all) break; }
    for (const m of this.slots) { const d = Math.max(0, m.boundingSphere.center.distanceTo(eye) - 14), on = want.includes(m.chunk) && d < 112; m.visible = on; if (on) m.count = Math.min(m.done, Math.round(FULL * dens * (snow ? .4 : 1) * Math.max(.12, 1 - d / 68) ** 1.25)); }
  }
}
