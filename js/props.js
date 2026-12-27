// Bauten aus Code: Fachwerk, Boxengebäude, Tribüne mit Sitzen und Zuschauern, Leitplankenpfosten, Reifen, Felsbrocken.
import * as THREE from '../vendor/three.module.js';
import { rng } from './rand.js';
import { LAYER } from './pbr.js';
import { rockModel } from './models.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const CON = LAYER.concrete, MET = LAYER.metal, WOOD = LAYER.wood, PAINT = 20 + MET, PLASTER = 20 + CON, W = 0xffffff;
const NM = new THREE.Matrix3(), COL = new THREE.Color();
// Sammelt viele Körper in einem Netz: Farbe je Ecke, ml nennt die Oberfläche
export class Batch {
  p = []; n = []; c = []; m = [];
  add(g, m, color, ml = PAINT) { g = g.index ? g.toNonIndexed() : g; const e = m.elements, f = NM.getNormalMatrix(m).elements, { r, g: gr, b } = COL.set(color), P = g.attributes.position.array, Q = g.attributes.normal.array, op = this.p, on = this.n, oc = this.c, om = this.m;
    for (let i = 0; i < P.length; i += 3) { let x = P[i], y = P[i + 1], z = P[i + 2]; op.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]); x = Q[i]; y = Q[i + 1]; z = Q[i + 2];
      const X = f[0] * x + f[3] * y + f[6] * z, Y = f[1] * x + f[4] * y + f[7] * z, Z = f[2] * x + f[5] * y + f[8] * z, l = 1 / (Math.sqrt(X * X + Y * Y + Z * Z) || 1); on.push(X * l, Y * l, Z * l); oc.push(r, gr, b); om.push(ml); } }
  geo() { const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', this.p, 3], ['normal', this.n, 3], ['color', this.c, 3], ['ml', this.m, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); return g; }
}
export const at = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z), box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const UP = V(0, 1, 0), pipe = (a, b, r, n = 7) => new THREE.CylinderGeometry(r, r, a.distanceTo(b), n, 1).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
// Profil in der Ebene quer zur Länge, z. B. H-Träger
const extrude = (pts, len) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), { depth: len, bevelEnabled: false }); return g.translate(0, 0, -len / 2); };
const hBeam = (b, h, t, len) => extrude([[-b, -h], [b, -h], [b, -h + t], [t / 2, -h + t], [t / 2, h - t], [b, h - t], [b, h], [-b, h], [-b, h - t], [-t / 2, h - t], [-t / 2, -h + t], [-b, -h + t]], len);
// put(Geometrie, Lage, Farbe, Oberfläche) setzt in ein örtliches System: x quer, y hoch, z entlang der Strecke
export function postKit() { const c = extrude([[-.05, -.035], [.05, -.035], [.05, -.02], [-.035, -.02], [-.035, .02], [.05, .02], [.05, .035], [-.05, .035]], 1.15).rotateX(Math.PI / 2), out = [[c, at(0, 0, 0)], [box(.2, .16, .1), at(-.11, .28, 0)], [box(.2, .16, .1), at(-.11, -.05, 0)]]; for (const y of [.28, -.05]) out.push([new THREE.CylinderGeometry(.016, .016, .03, 6).rotateZ(Math.PI / 2), at(-.22, y, 0)]); return out; }
// Kastenfachwerk von x0 bis x1 mit vier Gurten und Diagonalen
function truss(put, x0, x1, y, w, h, color, step = 1.8, r = .07) {
  const n = Math.max(2, Math.round((x1 - x0) / step)), q = [[y - h / 2, -w / 2], [y - h / 2, w / 2], [y + h / 2, w / 2], [y + h / 2, -w / 2]]; for (const [Y, z] of q) put(box(x1 - x0, r * 2.2, r * 2.2), at((x0 + x1) / 2, Y, z), color);
  for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n; for (let k = 0; k < 4; k++) { const [a, b] = [q[k], q[(k + 1) % 4]]; put(pipe(V(x, ...a), V(x, ...b), r * .6), at(), color); if (i < n) { const X = x + (x1 - x0) / n, f = i % 2; put(pipe(V(f ? X : x, ...a), V(f ? x : X, ...b), r * .55), at(), color); } } for (const [Y, z] of q) put(box(r * 4, r * 3.4, r * 3.4), at(x, Y, z), color); }
}
export function bridge(put, wl, wr, color) {
  const x0 = -wr, x1 = wl, L = x1 - x0, mid = (x0 + x1) / 2; truss(put, x0, x1, 7.1, 2.8, 1.9, color, 2.1, .09); put(box(L + 1.6, .16, 2.5), at(mid, 6.28, 0), W, CON);
  for (const z of [-1.35, 1.35]) { for (let x = x0; x <= x1; x += 1.5) put(pipe(V(x, 8.05, z), V(x, 9.15, z), .025, 6), at(), 0x8d9296); for (const y of [8.6, 9.15]) put(pipe(V(x0, y, z), V(x1, y, z), .03, 6), at(), 0x8d9296); }
  for (const x of [x0, x1]) { for (const z of [-1, 1]) { put(new THREE.CylinderGeometry(.34, .4, 7, 14), at(x, 2.6, z), W, CON); put(new THREE.CylinderGeometry(.55, .55, .3, 14), at(x, 6.05, z), W, CON); } put(box(1.5, 1.2, 3.6), at(x, -.35, 0), W, CON); put(box(.5, .6, 2.2), at(x, 3.2, 0), W, CON); put(box(1.1, .35, 3.2), at(x, 6.2, 0), W, CON); }
}
export function gantry(put, half) { for (const s of [-1, 1]) { const x = s * (half + .4); for (const a of [-.35, .35]) for (const b of [-.35, .35]) put(pipe(V(x + a, 0, b), V(x + a, 6.6, b), .06), at(), 0x2c3036); for (let k = 0; k < 6; k++) for (const [a, b, c, d] of [[-.35, -.35, .35, -.35], [.35, .35, -.35, .35], [-.35, .35, -.35, -.35], [.35, -.35, .35, .35]]) put(pipe(V(x + a, k * 1.1, b), V(x + c, k * 1.1 + 1.1, d), .03, 5), at(), 0x2c3036); put(box(1.5, .5, 1.5), at(x, .1, 0), W, CON); } truss(put, -half - .8, half + .8, 7, .9, 1.4, 0x2c3036, 1.4, .06); put(box(5.6, .95, .34), at(0, 5.8, 0), 0x16181b); for (const x of [-2, 2]) put(box(.08, .5, .08), at(x, 6.4, 0), 0x2c3036); for (let j = -2; j <= 2; j++) put(new THREE.CylinderGeometry(.36, .36, .22, 20, 1, true).rotateX(Math.PI / 2), at(j, 5.8, -.27), 0x16181b); }
// Straßenlaterne: konischer Mast, gebogener Ausleger, flacher Leuchtenkopf. s zeigt zur Strecke
export function lamp(put, s) { put(new THREE.CylinderGeometry(.065, .13, 7.6, 10), at(0, 3.8, 0), W, MET); put(new THREE.CylinderGeometry(.2, .24, .5, 10), at(0, .1, 0), W, CON); put(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V(0, 7.55, 0), V(s * .15, 8.35, 0), V(s * 1.7, 8.4, 0)), 10, .05, 7), at(), W, MET); put(box(.85, .1, .3), at(s * 2, 8.38, 0), 0x3b4046); put(box(.7, .03, .22), at(s * 2, 8.32, 0), 0xe8ecef); put(box(.14, .55, .02), at(0, 1.2, .1), 0x3b4046); }
export function marker(put) { put(extrude([[-.06, -.04], [.02, -.05], [.06, 0], [.02, .05], [-.06, .04]], .95).rotateX(-Math.PI / 2), at(0, .42, 0), 0xf4f4f0, PLASTER); put(box(.135, .17, .115), at(0, .66, 0), 0x17181a, PLASTER); put(box(.14, .1, .05), at(0, .66, 0), 0xc9201a, PLASTER); }
export function board(put) { for (const x of [-.5, .5]) { put(box(.07, 2.3, .07), at(x, .85, .06), W, WOOD); put(pipe(V(x, 1.3, .06), V(x, -.1, .8), .03, 6), at(), W, WOOD); } put(box(1.4, 1.4, .05), at(0, 1.35, .05), W, WOOD); }

// ---------- Boxengebäude, ein Feld von 18 m; x zeigt zur Boxengasse
export function pits(put, glass, g) {
  const L = 18.1, bay = L / 3; put(box(11, .3, L), at(0, -.1, 0), W, CON); put(box(.3, 4.6, L), at(-5.4, 2.1, 0), W, CON); put(box(11.6, .42, L), at(.2, 4.45, 0), W, CON); put(box(13, .3, L), at(.7, 7.95, 0), W, CON); put(box(13.1, .5, .12), at(.7, 8, L / 2 - .06), 0xb8251e); put(box(.12, .6, L), at(7.25, 7.95, 0), 0xb8251e);
  for (let k = 0; k <= 3; k++) { const z = -L / 2 + k * bay; put(box(.55, 4.6, .5), at(5.3, 2.1, z), W, CON); put(box(.3, 3.4, .3), at(5.5, 6.2, z), W, CON); put(box(.24, 3.3, .24), at(-5.4, 6.2, z), W, CON); if (k < 3) { const m = z + bay / 2, open = (g * 3 + k) % 4 === 1, w = bay - .6, col = [0xb8251e, 0x3a3e42, 0xe8e8e4][(g + k + 30) % 3];
      put(box(.25, .55, w), at(5.3, 4, m), 0x2b2f34); const n = open ? 4 : 15; for (let j = 0; j < n; j++) put(box(.07, .2, w), at(5.22 + (j % 2) * .015, 3.62 - j * .236, m), col); // Rolltor aus Lamellen
      if (open) { put(box(.1, 3.4, w), at(-1, 1.6, m), 0x53585e, PLASTER); for (let j = 0; j < 3; j++) { put(box(.7, 1.1, .5), at(-.4, .6, m - 1.6 + j * 1.5), [0xb8251e, 0x2b2f34, 0x1f5fa8][j]); for (let i = 0; i < 4; i++) put(box(.02, .03, .4), at(-.04, .25 + i * .24, m - 1.6 + j * 1.5), W, MET); } }
      for (const d of [-1, 0, 1]) put(box(.1, 3.1, .07), at(5.62, 6.2, m + d * bay / 3.2), 0x23272b); glass(box(.04, 2.9, w + .25), at(5.58, 6.2, m)); put(box(.12, .1, w + .3), at(5.62, 7.6, m), 0x23272b); put(box(.12, .1, w + .3), at(5.62, 5.2, m), 0x23272b); } }
  for (const y of [5.15, 5.7]) put(pipe(V(6.4, y, -L / 2), V(6.4, y, L / 2), .03, 6), at(), W, MET); for (let z = -L / 2; z < L / 2; z += 1.5) put(pipe(V(6.4, 4.6, z), V(6.4, 5.7, z), .025, 6), at(), W, MET); put(box(1.5, .16, L), at(5.9, 4.58, 0), W, CON);
  put(box(1.9, 1, 1.4), at(-2, 8.6, -4 + (g % 3) * 3), W, MET); put(new THREE.CylinderGeometry(.55, .55, .14, 18), at(-2, 9.12, -4 + (g % 3) * 3), 0x2b2f34); if (g % 3 === 0) { put(pipe(V(3, 8, 5), V(3, 12.5, 5), .04), at(), W, MET); for (const y of [10.5, 11.3, 12.1]) put(pipe(V(2.2, y, 5), V(3.8, y, 5), .015, 5), at(), W, MET); }
  put(box(5.4, .12, L), at(8.6, -.1, 0), W, CON); for (let z = -L / 2 + 1; z < L / 2; z += 6) put(box(.3, .9, 2), at(12.6, .35, z), 0xe8e8e4, PLASTER);
}
// ---------- Tribüne, ein Feld von 21,8 m; Zeilen steigen von der Strecke weg an
export const ROWS = 13, row = r => [18.6 + r * .82, 1.55 + r * .62];
export function stand(put) {
  const L = 21.8; for (let r = 0; r < ROWS; r++) { const [x, y] = row(r); put(box(.84, .2, L), at(x + .1, y - .1, 0), W, CON); put(box(.12, .62, L), at(x + .5, y + .2, 0), W, CON); for (const d of [-1, 0]) put(box(.17, .045, L - 1.6), at(x + .05 + d * .19, y + .43, 0), W, WOOD); for (let z = -10; z <= 10; z += 2.5) put(box(.32, .4, .06), at(x - .03, y + .2, z), 0x3a3e42); }
  const [x1, y1] = row(ROWS - 1); for (const z of [-L / 2 + .3, -3.6, 3.6, L / 2 - .3]) { put(hBeam(.16, .2, .035, 14).rotateX(Math.PI / 2), at(x1 + .9, 6, z), 0x3a3e42); const a = V(x1 + .9, 13, z), b = V(17.6, 14.4, z); put(pipe(a, b, .11, 8), at(), 0x3a3e42); put(pipe(V(x1 + .9, 11.2, z), b, .08, 8), at(), 0x3a3e42); for (let k = 1; k < 7; k++) { const p = a.clone().lerp(b, k / 7), q = V(x1 + .9, 11.2, z).lerp(b, k / 7 + (k % 2 ? .07 : -.07)); put(pipe(p, q, .04, 6), at(), 0x3a3e42); } for (let r = 0; r < ROWS; r += 3) { const [x, y] = row(r); put(pipe(V(x, -1, z), V(x, y - .2, z), .1, 8), at(), 0x3a3e42); } put(pipe(V(18.3, .2, z), V(x1 + .8, y1 - .4, z), .09, 8), at(), 0x3a3e42); }
  { const n = 46, w = x1 + 1.8 - 17.2; for (let k = 0; k < n; k++) { const z = -L / 2 + (k + .5) * L / n; put(box(w, .04, L / n * .62), at(17.2 + w / 2, 13.75 + (k % 2) * .06, z, 0, 0, -.115), 0xb8251e); } for (const x of [18, 21, 24, 27, 29.4]) put(box(.1, .16, L), at(x, 14.34 - (x - 17.4) * .116, 0), 0x3a3e42); }
  put(box(.1, 9, L), at(x1 + 1.2, 6.5, 0), 0xc9ccca); for (let z = -L / 2; z < L / 2; z += .9) put(box(.06, 9, .1), at(x1 + 1.28, 6.5, z), 0xaeb2b2); put(box(.16, 1.3, L), at(17.9, .9, 0), 0xe8e8e4, PLASTER); for (const y of [1.9, 2.35]) put(pipe(V(17.9, y, -L / 2), V(17.9, y, L / 2), .025, 6), at(), W, MET); for (let z = -L / 2; z <= L / 2; z += 1.8) put(pipe(V(17.9, 1.5, z), V(17.9, 2.35, z), .025, 6), at(), W, MET);
  for (let r = 0; r < ROWS * 2; r++) for (const z of [-L / 2 + .45]) { const [x, y] = row(r / 2); put(box(.42, .31, .8), at(x, y - .1, z), W, CON); } // Treppe
}
// Sitzender Mensch in zwei Teilen: Kleidung (färbbar) und Haut mit Haaren und Hose
export function person() {
  const cloth = new Batch(), skin = new Batch(), ball = (r, y = 5, x = 6) => new THREE.SphereGeometry(r, x, y), limb = (r, l) => new THREE.CylinderGeometry(r * .8, r, l, 5, 1, true);
  cloth.add(new THREE.LatheGeometry([[.13, 0], [.175, .12], [.19, .4], [.13, .53], [.05, .56]].map(q => new THREE.Vector2(...q)), 8).scale(1.05, 1, .72), at(0, .04, 0), 0xffffff); for (const s of [-1, 1]) cloth.add(limb(.055, .34), at(s * .215, .35, .07, -.6, 0, s * .16), 0xffffff);
  skin.add(ball(.1).scale(.88, 1.15, 1), at(0, .72, .02), 0xffffff); skin.add(ball(.112, 4).scale(.95, .75, 1), at(0, .78, -.015), 0x3a2618); for (const s of [-1, 1]) { skin.add(limb(.042, .26).rotateX(1.3), at(s * .19, .2, .2), 0xffffff); skin.add(limb(.08, .44).rotateX(Math.PI / 2), at(s * .1, .07, .2), 0x2a3140); skin.add(limb(.06, .44), at(s * .1, -.16, .42), 0x2a3140); } return [cloth.geo(), skin.geo()];
}
// Stapel aus vier Reifen mit Flanke und Loch
export function tyres() { const b = new Batch(), p = [[.2, -.1], [.3, -.125], [.335, -.06], [.335, .06], [.3, .125], [.2, .1]].map(q => new THREE.Vector2(...q)), g = new THREE.LatheGeometry(p, 13); for (let k = 0; k < 4; k++) b.add(g, at((k * 7 % 3 - 1) * .018, -.36 + k * .25, (k * 5 % 3 - 1) * .018, 0, k), 0xffffff); return b.geo(); }
// ---------- Felsbrocken: Schnitt vieler Ebenen gibt ebene Bruchflächen mit scharfen Kanten
function hull(r, n, sq) {
  const P = []; for (let i = 0; i < n; i++) { const y = 1 - (i + .5) / n * 2, a = i * 2.39996 + r() * .9, q = Math.sqrt(1 - y * y), v = V(Math.cos(a) * q + (r() - .5) * .5, y + (r() - .5) * .5, Math.sin(a) * q + (r() - .5) * .5).normalize(); P.push([v, .62 + r() * .38]); }
  const pos = [], nor = [], M = new THREE.Matrix3(), x = V(), on = P.map(() => []); for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) { const [a, b, c] = [P[i][0], P[j][0], P[k][0]]; M.set(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z); if (Math.abs(M.determinant()) < 1e-3) continue; x.set(P[i][1], P[j][1], P[k][1]).applyMatrix3(M.invert()); if (P.every(([m, d]) => m.dot(x) <= d + 1e-5)) for (const q of [i, j, k]) on[q].push(x.clone()); }
  on.forEach((l, i) => { if (l.length < 3) return; const m = P[i][0], c = l.reduce((s, v) => s.add(v), V()).divideScalar(l.length), u = l[0].clone().sub(c).normalize(), w = m.clone().cross(u); l.sort((a, b) => Math.atan2(a.clone().sub(c).dot(w), a.clone().sub(c).dot(u)) - Math.atan2(b.clone().sub(c).dot(w), b.clone().sub(c).dot(u))); for (let k = 1; k < l.length - 1; k++) for (const v of [l[0], l[k], l[k + 1]]) { pos.push(v.x * sq[0], v.y * sq[1], v.z * sq[2]); const q = V(m.x / sq[0], m.y / sq[1], m.z / sq[2]).normalize(); nor.push(q.x, q.y, q.z); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g;
}
export function rock(seed) { const scan = rockModel(seed); if (scan) return scan; const r = rng(seed), b = new Batch(); b.add(hull(r, 17, [1, .75, .85]), at(), W, LAYER.rock); for (let k = 0; k < 3; k++) { const a = r() * 6.28, s = .38 + r() * .3; b.add(hull(r, 13, [s, s * .9, s]), at(Math.cos(a) * .7, -.25 + r() * .35, Math.sin(a) * .6, r(), r() * 3, r()), W, LAYER.rock); } return b.geo(); }
