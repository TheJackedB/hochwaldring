// Burgermobil: eigenes Spaßauto. Brötchenwanne mit Patty, Käse und Salat, Glaskanzel, Brötchendeckel als Dach, Soßenflaschen als Auspuff.
import * as THREE from '../vendor/three.module.js';
import { reflective } from './gfx.js';
import { cl, sm, pw, surf, paper, emblem, joinGeo } from './carshape.js';
import { rng } from './rand.js';
import { carById } from './cars.js';
import { skin, bag, mat, rb, tube, lathe, interior, wheelParts, caliper, shared } from './parts.js';
import { livery, mount } from './detail.js';
const { a: A, b: B } = carById('burger').spec, TAU = 2 * Math.PI, EX = [.34, .5], ZR = -1.96;
export const burgerPts = { head: [.52, .5, 1.98], tail: [.55, .5, -1.97], ex: EX.flatMap(x => [[x, .3, -2.42], [-x, .3, -2.42]]) }, BURGER_PLATE = [.52, -2.0];
// Grundriss: abgerundetes Rechteck, r = 1 ist der Rand. w halbe Breite, l halbe Länge
const plan = (q, w, l, e = .62) => [pw(Math.cos(q), e) * w, pw(Math.sin(q), e) * l];
// Scheibe mit gewölbtem Rand zwischen y0 und y1, oben und unten geschlossen
const slab = (w, l, y0, y1, { nu = 120, nv = 14, e, bump = () => 0, dz = 0, round = .06 } = {}) => surf(nu, nv + 8, (u, v) => { const q = u * TAU, k = v * (nv + 8), side = k < 4 ? k / 4 : k > nv + 4 ? (nv + 8 - k) / 4 : 1, t = cl((k - 4) / nv), a = (t - .5) * Math.PI, r = side < 1 ? side : 1, [x, z] = plan(q, w - round + round * Math.cos(a) * (side < 1 ? 0 : 1), l - round + round * Math.cos(a) * (side < 1 ? 0 : 1), e), b = bump(q, t) * (side < 1 ? 0 : 1); return [x * (r + b), y0 + (y1 - y0) * (.5 + .5 * Math.sin(a)) , z * (r + b) + dz]; }, (u, v) => [u * 5, v]);
const wob = (q, s = 0) => Math.sin(q * 5 + s) * .5 + Math.sin(q * 11 + s * 2.3) * .3 + Math.sin(q * 23 + s) * .2;
const lettuce = (n, s, w, l, y) => surf(n, 6, (u, v) => { const q = u * TAU, [x, z] = plan(q, w, l), f = Math.sin(q * 34 + s) * .6 + Math.sin(q * 57 + s * 3) * .4, k = .9 + v * .13 + f * .012 * v; return [x * k, y + f * .035 * v * v - .05 * v * v + .012 * wob(q, s) * v, z * k]; }, (u, v) => [u * 20, v]);
const cheese = n => surf(n, 10, (u, v) => { const q = u * TAU, s = Math.max(Math.abs(Math.cos(q)), Math.abs(Math.sin(q))), k = v < .7 ? v / .7 : 1, c = Math.abs(Math.sin(q * 2)) ** 3, drip = (.03 + .1 * c + .05 * Math.max(0, wob(q, 2))) * Math.max(0, (v - .7) / .3), [x, z] = plan(q, .925, 1.93, .5); return [x * k * (1 + .004 * s) + 0, .915 - drip + .004, z * k + .0]; });
const DZ = -.2, DW = .8, DL = 1.12, dome = (nu, nv) => surf(nu, nv, (u, v) => { const q = u * TAU, h = Math.cos(v * Math.PI / 2), r = Math.sin(v * Math.PI / 2), [x, z] = plan(q, DW, DL, .78); return [x * r ** .7, 1.27 + .33 * h ** .8 + .006 * wob(q * 2, v * 9) * r, z * r ** .7 + DZ]; }, (u, v) => [u * 4, v]);
const seed = (q, v) => { const h = Math.cos(v * Math.PI / 2), r = Math.sin(v * Math.PI / 2) ** .7, [x, z] = plan(q, DW, DL, .78); return new THREE.Vector3(x * r, 1.272 + .33 * h ** .8, z * r + DZ); };
function layers(hi) {
  const put = bag(), n = hi ? 260 : 90, k = hi ? 24 : 8;
  put('bun', slab(.95, 1.98, .17, .72, { nu: n, nv: k, round: .2, bump: q => hi ? .003 * wob(q * 3, 1) : 0 })); put('bunCut', slab(.9, 1.93, .715, .73, { nu: n, nv: 4, round: .02 }));
  put('green', lettuce(hi ? 600 : 150, 0, .93, 1.96, .765)); if (hi) put('green', lettuce(600, 1.7, .9, 1.92, .785));
  put('patty', slab(.91, 1.92, .77, .905, { nu: n * (hi ? 2 : 1), nv: k, round: .06, bump: (q, t) => .008 * wob(q * 6, t * 9) + (hi ? .006 * Math.sin(q * 97 + t * 40) * Math.sin(q * 41 - t * 60) : 0) })); put('cheese', cheese(hi ? 280 : 80));
  put('bun', dome(hi ? 120 : 48, hi ? 40 : 14)); put('bunCut', surf(hi ? 120 : 48, 3, (u, v) => { const [x, z] = plan(u * TAU, DW * (1 - v), DL * (1 - v), .78); return [x, 1.268, z + DZ]; })); put('green', surf(hi ? 420 : 100, 4, (u, v) => { const q = u * TAU, [x, z] = plan(q, DW * (.94 + .1 * v), DL * (.94 + .08 * v), .78), f = Math.sin(q * 31) * .6 + Math.sin(q * 53) * .4; return [x, 1.262 + f * .018 * v - .02 * v, z + DZ]; }, (u, v) => [u * 16, v]));
  // Glaskanzel unter dem Deckel
  put('glass', surf(hi ? 100 : 40, 8, (u, v) => { const [x, z] = plan(u * TAU, .8 - .07 * v, 1.2 - .16 * v, .7); return [x, .9 + .37 * v, z + DZ + .08 * (1 - v)]; }));
  const R = rng(5), seeds = []; for (let i = 0; i < (hi ? 170 : 70); i++) { const q = R() * TAU, v = Math.sqrt(R()) * .86, p = seed(q, v), e = seed(q + .02, v).sub(p), f = seed(q, v + .02).sub(p), N = f.cross(e).normalize(); if (N.y < 0) N.negate(); const M = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), N)).multiply(new THREE.Matrix4().makeRotationY(R() * TAU)).setPosition(p.addScaledVector(N, .004)); seeds.push([M]); }
  const sg = new THREE.SphereGeometry(.021, hi ? 10 : 5, hi ? 8 : 4).scale(.62, .36, 1); for (const [M] of seeds) put('seed', sg, M);
  // Pommestüte als Heckspoiler
  put('acc', surf(24, 3, (u, v) => { const q = u * TAU, x = pw(Math.cos(q), .3) * (.34 + .06 * v), z = pw(Math.sin(q), .3) * (.1 + .03 * v); return [x, .9 + .3 * v - (Math.sin(q) < 0 ? 0 : .05 * v * (1 - (x / .4) ** 2)), z - 1.62]; }));
  for (let i = 0; i < (hi ? 34 : 14); i++) { const x = -.32 + .64 * R(), z = -1.62 + (R() - .5) * .16, h = .26 + R() * .16; put('fries', rb(.036, h, .036, .006, hi ? 2 : 1), mat(x, 1.12 + h * .35, z, (R() - .5) * .35, R(), -x * .5 + (R() - .5) * .3)); }
  // Schweller und Stoßstangen in Wagenfarbe
  for (const e of [1, -1]) put('paint', surf(40, 10, (u, v) => { const q = (e > 0 ? 0 : Math.PI) + .75 + (Math.PI - 1.5) * u, [x, z] = plan(q, .97, 2.03), c = v * TAU; return [x * (1 + .03 * Math.cos(c)), .27 + .07 * Math.sin(c), z * (1 + .02 * Math.cos(c))]; }));
  for (const m of [1, -1]) { put('paint', surf(30, 10, (u, v) => { const z = -B + .46 + (A + B - .92) * u, c = v * TAU; return [m * (.93 + .045 * Math.cos(c)), .22 + .05 * Math.sin(c), z]; })); for (const c of [A, -B]) put('paint', surf(30, 8, (u, v) => { const q = -.05 + (Math.PI + .1) * u, r = .4 + .035 * Math.cos(v * TAU); return [m * (.9 + .085 * Math.sin(v * TAU)), .34 + Math.sin(q) * r, c + Math.cos(q) * r]; }));
    // Soßenflaschen als Auspuff: innen Ketchup, außen Senf
    for (const x of EX) put(x < .4 ? 'ketchup' : 'mustard', lathe([[0, 0], [.055, .005], [.066, .03], [.066, .3], [.06, .33], [.03, .36], [.024, .42], [.017, .47], [.013, .47], [.013, .4]], hi ? 28 : 10), mat(m * x, .3, -1.94, -Math.PI / 2)); }
  put('dark', rb(1.3, .2, 3.3, .03), mat(0, .3, 0)); return put;
}
const disc = (r, x, y, z, ry = 0) => [new THREE.CircleGeometry(r, 36), mat(x, y, z, 0, ry)];
function build() {
  const put = layers(true);
  for (const c of [A, -B]) for (const m of [1, -1]) { put('dark', surf(30, 1, (u, v) => { const q = -.5 + (Math.PI + 1) * u; return [m * (.93 - .4 * v), Math.max(.15, .34 + Math.sin(q) * .4), c + Math.cos(q) * .4]; })); put('dark', new THREE.CircleGeometry(.4, 30), mat(m * .52, .34, c, 0, m * Math.PI / 2)); }
  for (const m of [1, -1]) {
    // Zwiebelring-Scheinwerfer mit Projektor
    put('onion', new THREE.TorusGeometry(.105, .026, 16, 48), mat(m * .52, .5, 1.93, 0, m * .22)); put('chrome', lathe([[.05, -.06], [.095, 0], [.1, .012]], 36).rotateX(Math.PI / 2), mat(m * .52, .5, 1.92, 0, m * .22)); put('lampE', ...disc(.05, m * .52, .5, 1.88, m * .22)); put('lens2', new THREE.SphereGeometry(.09, 28, 14, 0, TAU, 0, 1.2).rotateX(Math.PI / 2).scale(1, 1, .5), mat(m * .52, .5, 1.92, 0, m * .22)); put('lampE', new THREE.TorusGeometry(.085, .004, 6, 40), mat(m * .52, .5, 1.945, 0, m * .22));
    // Rückleuchten: Tomatenscheiben
    put('tomato', ...disc(.1, m * .55, .5, -1.955, Math.PI + m * .25)); put('tailE', new THREE.TorusGeometry(.1, .011, 8, 40), mat(m * .55, .5, -1.955, 0, m * .25)); put('tailE', ...disc(.028, m * .55, .5, -1.965, Math.PI + m * .25));
    // Gurkenscheiben als Spiegelgehäuse
    put('pickle', new THREE.CylinderGeometry(.1, .1, .05, 32).rotateX(Math.PI / 2), mat(m * .99, 1.06, .72, 0, m * .15)); put('mirr', ...disc(.082, m * .986, 1.06, .69, Math.PI + m * .15)); put('chrome', tube([[m * .78, .93, .74], [m * .88, .98, .74], [m * .95, 1.03, .73]], .01, 12, 8));
    for (const z of [.72, -1.12]) put('chrome', tube([[m * .7, .9, z], [m * .66, 1.27, z - .06 * Math.sign(z)]], .014, 8, 8)); put('refl', rb(.02, .05, .12, .006), mat(m * .952, .5, -.1));
  }
  // Grillrost als Kühlergrill, darin das Zeichen
  for (let k = -4; k <= 4; k++) put('chrome', tube([[k * .07, .38, 1.985], [k * .07, .5, 1.985], [k * .07, .62, 1.985]], .009, 10, 8)); for (const y of [.375, .625]) put('chrome', tube([[-.33, y, 1.955], [0, y, 1.985], [.33, y, 1.955]], .013, 20, 8)); put('dark', rb(.62, .24, .02, .008), mat(0, .5, 1.965)); put('badge', ...disc(.075, 0, .5, 2.017)); put('chrome', new THREE.TorusGeometry(.077, .006, 8, 40), mat(0, .5, 2.014));
  put('carbon', surf(50, 6, (u, v) => { const x = (u * 2 - 1) * .84, c = v * Math.PI; return [x, .15 + .013 * Math.cos(c), 1.9 - x * x * .22 + .2 * Math.sin(c)]; }, (u, v) => [u * 26, v * 4]));
  // Fahnenspieß mit Olive
  put('wood', new THREE.CylinderGeometry(.008, .008, .42, 10), mat(0, 1.78, DZ)); put('pickle', new THREE.SphereGeometry(.045, 20, 14).scale(1, 1.2, 1), mat(0, 1.66, DZ)); put('ketchup', new THREE.SphereGeometry(.016, 12, 8), mat(0, 1.713, DZ)); put('acc', surf(16, 6, (u, v) => [.018 * Math.sin(u * 7) * u, 1.86 + .11 * v * (1 - .25 * u), DZ - .02 - .24 * u]));
  interior(put, { dy: -.14, cage: false, floor: 1.9, zc: -.25 }); return put.done();
}
const S = o => ({ side: THREE.DoubleSide, ...o }), tex = (w, h, f, rep) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
let food = null;
function foods() {
  if (food) return food; const r = rng(9), dots = (g, w, h, n, c, a, b) => { for (let i = 0; i < n; i++) { g.fillStyle = c[r() * c.length | 0]; g.beginPath(); g.ellipse(r() * w, r() * h, a + r() * b, a + r() * b, 0, 0, 7); g.fill(); } }, M = (color, rough, o) => new THREE.MeshPhysicalMaterial(S({ color, roughness: rough, metalness: 0, ...o }));
  const crust = tex(512, 256, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#a85a1c'); q.addColorStop(.5, '#c27a2e'); q.addColorStop(1, '#dca458'); g.fillStyle = q; g.fillRect(0, 0, w, h); dots(g, w, h, 900, ['#8f4a1412', '#e0a04a14', '#7a3c1010'], 4, 16); dots(g, w, h, 1600, ['#5e2c0a22', '#f0c07822'], .6, 1.6); }, true);
  const meat = tex(512, 128, (g, w, h) => { g.fillStyle = '#4a2413'; g.fillRect(0, 0, w, h); dots(g, w, h, 2600, ['#2a120a70', '#6e3a2060', '#8a4c2a50', '#1a0a0670'], 1.5, 6); }, true), leaf = tex(256, 64, (g, w, h) => { const q = g.createLinearGradient(0, h, 0, 0); q.addColorStop(0, '#d9e6a0'); q.addColorStop(.4, '#86b83c'); q.addColorStop(1, '#3f8a1e'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.strokeStyle = '#e6f0b450'; g.lineWidth = 2; for (let i = 0; i < 16; i++) { g.beginPath(); g.moveTo(i * 16, h); g.lineTo(i * 16 + 8, 0); g.stroke(); } }, true);
  // Radausschnitte im Brötchen wie bei den anderen Autos
  const holes = `if(ax>.5&&o.y<.8&&(length(vec2(o.z-${A.toFixed(3)},o.y-.34))<.4||length(vec2(o.z+${B.toFixed(3)},o.y-.34))<.4))discard;`;
  return food = { bun: skin(M(0xffffff, .42, { map: crust, bumpMap: crust, bumpScale: .6, clearcoat: .5, clearcoatRoughness: .3 }), 'bun', { base: '.03', strength: '.35', cut: holes }), bunCut: M(0xf0d9a8, .9), green: M(0xffffff, .5, { map: leaf, clearcoat: .4, clearcoatRoughness: .3 }), patty: M(0xffffff, .55, { map: meat, bumpMap: meat, bumpScale: 3, clearcoat: .35, clearcoatRoughness: .35 }), cheese: M(0xffa81e, .32, { clearcoat: .6, clearcoatRoughness: .25 }), seed: M(0xf6e6bd, .5), fries: M(0xf2b83a, .6), ketchup: M(0xb3160f, .25, { clearcoat: 1 }), mustard: M(0xe8ad12, .25, { clearcoat: 1 }), onion: M(0xefe3ef, .25, { clearcoat: 1 }), pickle: M(0x5f8a26, .35, { clearcoat: .8 }), wood: M(0xc89a5a, .8) };
}
let H = null;
export function hiBurger(view, plateM) {
  H ??= { geo: build(), wheel: wheelParts({ food: true }), cal: caliper(), badge: new THREE.MeshStandardMaterial({ map: paper(.1, 0, .1, 1280, g => emblem(g, 'bun', .05, .05, .049)), alphaTest: .4, roughness: .3 }), rim: skin(new THREE.MeshStandardMaterial({ color: 0xc9ccd0, roughness: .2, metalness: .95, side: THREE.DoubleSide }), 'rim', { base: '.25', strength: '.6' }) };
  const L = livery(view), M = { ...shared(), ...foods(), badge: H.badge, rim: H.rim, ...L, paint: L.paint2 }, list = mount(view, H.geo, H.wheel, H.cal, M), pl = new THREE.Mesh(new THREE.PlaneGeometry(.52, .11), plateM); pl.position.set(0, ...BURGER_PLATE); pl.rotation.y = Math.PI; view.shell.add(pl); list.push(pl); return { list, tailE: L.tailE };
}
// Fernmodell: gleiche Schichten, gröber aufgelöst
export function farBurger() {
  const put = layers(false), M = (color, o) => new THREE.MeshStandardMaterial(S({ color, roughness: .4, ...o })), rim = joinGeo([new THREE.CylinderGeometry(.05, .05, .32, 12).rotateZ(Math.PI / 2), ...[-.15, .15].map(x => new THREE.CylinderGeometry(.235, .235, .01, 28).rotateZ(Math.PI / 2).translate(x, 0, 0))]);
  for (const m of [1, -1]) { put('lamp', ...disc(.1, m * .52, .5, 1.96, m * .22)); put('tail', ...disc(.1, m * .55, .5, -1.97, Math.PI + m * .25)); }
  return { geo: put.done(), rim, rimM: M(0xc3371f), discM: M(0xc9ccd0, { metalness: .9 }), tail: () => M(0x5a0a08, { emissive: 0xff1a10, emissiveIntensity: .5 }), mats: { ...foods(), dark: shared().dark, glass: reflective(M(0x07090b, { roughness: .08, transparent: true, opacity: .75 }), '.09', '1.'), lamp: M(0xffffff, { emissive: 0xfff3d8, emissiveIntensity: 1.6 }) } };
}
