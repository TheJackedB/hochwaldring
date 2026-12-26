// Prozedurales GT-Auto: Karosserie als Loft aus Querschnitten mit Radausschnitten.
import * as THREE from '../vendor/three.module.js';
import { SPEC } from './physics.js';
import { reflective } from './gfx.js';
const tab = (t, z) => { for (let i = 1; i < t.length; i++) if (z <= t[i][0]) { const [a, p] = t[i - 1], [b, q] = t[i]; let f = Math.max(0, (z - a) / (b - a)); f = f * f * (3 - 2 * f) * .5 + f * .5; return p + (q - p) * f; } return t.at(-1)[1]; };
const TOP = [[-2.3, .7], [-2.12, .85], [-1.4, .9], [-.6, .85], [.5, .82], [1.3, .81], [1.9, .67], [2.2, .53], [2.3, .42]];
const WID = [[-2.3, .84], [-2, .95], [-1.3, .985], [-.5, .9], [.4, .9], [1.4, .975], [1.9, .92], [2.18, .76], [2.3, .6]];
const CTOP = [[-1.65, .84], [-.7, 1.17], [-.15, 1.21], [.25, 1.15], [1.02, .78]], CWID = [[-1.65, .5], [-.6, .7], [.2, .74], [1.02, .66]];
const pw = (v, e) => Math.sign(v) * Math.abs(v) ** e;
function loft(z0, z1, nz, na, f, caps) {
  const pos = [], idx = [];
  for (let i = 0; i <= nz; i++) for (let j = 0; j <= na; j++) { const z = z0 + (z1 - z0) * i / nz; pos.push(...f(z, j / na), z); }
  const w = na + 1;
  for (let i = 0; i < nz; i++) for (let j = 0; j < na; j++) { const a = i * w + j, b = a + w; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  if (caps) for (const i of [0, nz]) { const base = pos.length / 3; for (let j = 0; j <= na; j++) pos.push(...pos.slice((i * w + j) * 3, (i * w + j) * 3 + 3)); for (let j = 1; j < na; j++) i ? idx.push(base, base + j, base + j + 1) : idx.push(base, base + j + 1, base + j); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const arch = z => { let y = .15; for (const c of [SPEC.a, -SPEC.b]) { const d = .41 ** 2 - (z - c) ** 2; if (d > 0) y = Math.max(y, .34 + Math.sqrt(d)); } return y; };
const body = loft(-2.3, 2.3, 110, 34, (z, t) => {
  const top = tab(TOP, z), w = tab(WID, z), yb = arch(z), ym = Math.min(.52, top - .12); let x, y;
  const s = .16;
  if (t < s || t > 1 - s) { const q = (t < s ? t : 1 - t) / s; y = yb + (Math.max(ym, yb) - yb) * q; x = w * (.95 + .05 * Math.min(1, (y - .15) / .35)) * (t < s ? 1 : -1); }
  else { const a = (t - s) / (1 - 2 * s) * Math.PI; x = w * pw(Math.cos(a), .42); y = ym + (top - ym) * Math.abs(Math.sin(a)) ** .42; if (z > .5) y -= .07 * Math.min(1, (z - .5) * 2) * Math.max(0, 1 - (x / w / .62) ** 2) * Math.min(1, (2.3 - z) * 2); y = Math.max(y, yb); }
  return [x, y];
}, true);
const cab = (o, a0, a1) => (z, t) => { const a = (a0 + (a1 - a0) * t) * Math.PI, w = tab(CWID, z) + o, h = tab(CTOP, z) + o; return [w * pw(Math.cos(a), .72), .72 + (h - .72) * Math.abs(Math.sin(a)) ** .72]; };
const glass = loft(-1.65, 1.02, 40, 26, cab(0, 0, 1)), roof = loft(-1.5, .2, 26, 14, cab(.008, .23, .77)), stripe = loft(-1.5, .2, 26, 4, cab(.014, .45, .55));
const hoodY = z => { const top = tab(TOP, z); return top - (z > .5 ? .07 * Math.min(1, (z - .5) * 2) * Math.min(1, (2.3 - z) * 2) : 0) + .016; };
const strip2 = loft(.98, 2.27, 20, 2, (z, t) => [.17 - .34 * t, hoodY(z)]);
const box = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
const M = (color, rough, metal, extra) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
const dark = M(0x101113, .6, .2), glassM = reflective(M(0x07090b, .08, .2), '.09', '1.'), tyreM = M(0x161617, .92, 0), rimM = M(0xb4b7bd, .22, .95), discM = M(0x55565a, .4, .8), lampM = M(0xffffff, .2, 0, { emissive: 0xfff3d8, emissiveIntensity: 1.6 });
const tyreG = new THREE.CylinderGeometry(SPEC.R, SPEC.R, .29, 32, 1).rotateZ(Math.PI / 2), rimG = new THREE.CylinderGeometry(.235, .235, .295, 24).rotateZ(Math.PI / 2), hubG = new THREE.CylinderGeometry(.05, .05, .33, 12).rotateZ(Math.PI / 2), spokeG = box(.31, .22, .032, 0, .12, 0);
const wheelG = (() => { const p = [], n = [], v = new THREE.Vector3(), m = new THREE.Matrix4(); const add = g => { g = g.toNonIndexed(); for (let i = 0; i < g.attributes.position.count; i++) { p.push(...v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(m)); n.push(...v.fromBufferAttribute(g.attributes.normal, i).transformDirection(m)); } }; add(hubG); for (let k = 0; k < 7; k++) { m.makeRotationX(k / 7 * Math.PI * 2); add(spokeG); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); return g; })();
function numberTex(n, color) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill(); g.fillStyle = '#111'; g.font = '800 78px Saira, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 64, 69);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export function makeCar(color, accent, num) {
  const root = new THREE.Group(), shell = new THREE.Group(); root.add(shell);
  const paint = reflective(new THREE.MeshPhysicalMaterial({ color, roughness: .36, metalness: .35, clearcoat: 1, clearcoatRoughness: .05, side: THREE.DoubleSide }), '.06', '.9'), acc = M(accent, .4, .1, { side: THREE.DoubleSide });
  const tail = M(0x5a0508, .3, 0, { emissive: 0xff1a10, emissiveIntensity: .5 });
  const add = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = true; o.receiveShadow = true; shell.add(o); return o; };
  add(body, paint); add(glass, glassM); add(roof, paint); add(stripe, acc); add(strip2, acc);
  add(box(1.3, .42, 4.1, 0, .36, 0), dark); // Unterboden
  add(box(1.5, .03, .5, 0, .11, 2.1), dark); add(box(1.0, .13, .06, 0, .27, 2.285), dark);
  for (const s of [-1, 1]) {
    add(box(.05, .06, 1.9, s * .95, .14, .05), dark);
    add(box(.03, .34, .05, s * .42, 1.0, -2.0), dark); add(box(.02, .24, .42, s * .9, 1.2, -2.14), acc);
    const l = add(box(.3, .07, .16, 0, 0, 0), lampM); l.position.set(s * .6, .56, 2.08); l.rotation.set(.45, s * .4, 0);
    add(box(.42, .06, .05, s * .55, .62, -2.31), tail);
    add(box(.2, .11, .09, s * .88, .96, .5), paint); add(box(.3, .03, .05, s * .74, .91, .5), dark);
    for (let i = 0; i < 3; i++) add(box(.02, .14, .4, s * (.2 + i * .22), .2, -2.18), dark);
    const d = new THREE.Mesh(new THREE.CircleGeometry(.23, 24), new THREE.MeshStandardMaterial({ map: numberTex(num), transparent: true, roughness: .5 })); d.position.set(s * .915, .52, -.22); d.rotation.y = s * Math.PI / 2; shell.add(d);
  }
  add(box(1.8, .03, .36, 0, 1.18, -2.14), dark).rotation.x = 0; add(box(1.45, .2, .06, 0, .28, -2.3), dark); add(box(1.5, .13, .04, 0, .62, -2.295), dark);
  const wheels = [0, 1, 2, 3].map(i => {
    const st = new THREE.Group(), sp = new THREE.Group(); st.position.set(i % 2 ? -.82 : .82, SPEC.R, i < 2 ? SPEC.a : -SPEC.b); st.add(sp); root.add(st);
    const t = new THREE.Mesh(tyreG, tyreM); t.castShadow = true; sp.add(t, new THREE.Mesh(rimG, discM), new THREE.Mesh(wheelG, rimM));
    return { st, sp };
  });
  return { root, shell, wheels, tail, paint, acc, lampM };
}
export function ghostCar() {
  const m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .28, depthWrite: false }), g = new THREE.Group();
  g.add(new THREE.Mesh(body, m), new THREE.Mesh(glass, m)); return g;
}
