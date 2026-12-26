// Prozeduraler BMW M2 (G87): Karosserie als Loft aus Querschnitten, Details als aufgelegte Texturen.
import * as THREE from '../vendor/three.module.js';
import { SPEC } from './physics.js';
import { reflective } from './gfx.js';
const tab = (t, z) => { for (let i = 1; i < t.length; i++) if (z <= t[i][0]) { const [a, p] = t[i - 1], [b, q] = t[i]; let f = Math.max(0, (z - a) / (b - a)); f = f * f * (3 - 2 * f) * .5 + f * .5; return p + (q - p) * f; } return t.at(-1)[1]; };
// BMW M2 (G87): 4,58 m lang, 1,40 m hoch; Höhen und halbe Breiten über der Längsachse
const Z1 = 2.29;
const TOP = [[-Z1, .98], [-2.2, 1.07], [-1.95, 1.045], [-1.4, 1.03], [-.4, .97], [.8, .985], [1.5, .93], [2.0, .85], [2.18, .79], [Z1, .72]];
const WID = [[-Z1, .77], [-2.2, .87], [-1.95, .925], [-1.3, .935], [-.4, .905], [.6, .905], [1.4, .925], [1.95, .9], [2.18, .82], [Z1, .7]];
const CTOP = [[-1.78, 1.02], [-1.0, 1.33], [-.3, 1.402], [.1, 1.36], [.92, .96]], CWID = [[-1.78, .84], [-1.2, .97], [.3, 1], [.92, .94]];
const pw = (v, e) => Math.sign(v) * Math.abs(v) ** e;
function loft(z0, z1, nz, na, f, caps) {
  const pos = [], idx = [];
  for (let i = 0; i <= nz; i++) for (let j = 0; j <= na; j++) { const z = z0 + (z1 - z0) * i / nz; pos.push(...f(z, j / na), z); }
  const w = na + 1;
  for (let i = 0; i < nz; i++) for (let j = 0; j < na; j++) { const a = i * w + j, b = a + w; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  if (caps) for (const i of [0, nz]) { const base = pos.length / 3; for (let j = 0; j <= na; j++) pos.push(...pos.slice((i * w + j) * 3, (i * w + j) * 3 + 3)); for (let j = 1; j < na; j++) i ? idx.push(base, base + j, base + j + 1) : idx.push(base, base + j + 1, base + j); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const arch = z => { let y = .15; for (const c of [SPEC.a, -SPEC.b]) { const d = .4 ** 2 - (z - c) ** 2; if (d > 0) y = Math.max(y, .34 + Math.sqrt(d)); } return y; };
const cl = v => Math.max(0, Math.min(1, v)), sm = v => { v = cl(v); return v * v * (3 - 2 * v); };
// Ausgestellte Radhäuser unterhalb der Schulter
const flare = (z, y) => .042 * Math.max(sm((.62 - Math.abs(z - SPEC.a)) / .2), sm((.66 - Math.abs(z + SPEC.b)) / .2)) * sm((.84 - y) / .1);
const lowW = (z, y) => tab(WID, z) * (.95 + .05 * Math.min(1, (y - .15) / .35)) + flare(z, y);
const shoulder = z => tab(TOP, z) - .22;
// Halbe Karosseriebreite an der Stelle z in Höhe y
const halfW = (z, y) => { const ym = shoulder(z), top = tab(TOP, z); if (y <= ym) return lowW(z, y); const q = (y - ym) / (top - ym); return q >= 1 ? 0 : tab(WID, z) * Math.sqrt(1 - q ** (2 / .42)) ** .42; };
const bz = u => Z1 * (.5 * u + .5 * Math.sin(u * Math.PI / 2)); // zu Bug und Heck hin feiner
const body = loft(-1, 1, 150, 40, (u, t) => {
  const z = bz(u), top = tab(TOP, z), w = tab(WID, z), yb = arch(z), ym = Math.max(shoulder(z), yb), s = .2; let x, y;
  if (t < s || t > 1 - s) { const q = (t < s ? t : 1 - t) / s; y = yb + (ym - yb) * q; x = lowW(z, y) * (t < s ? 1 : -1); }
  else { const a = (t - s) / (1 - 2 * s) * Math.PI; x = w * pw(Math.cos(a), .42); y = Math.max(yb, ym + (top - ym) * Math.abs(Math.sin(a)) ** .42); if (z > .9) y += .02 * sm((z - .9) * 3) * sm((2.2 - z) * 3) * Math.exp(-(((Math.abs(x) - .36) / .09) ** 2)); }
  return [x, y];
}, true);
{ const p = body.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, bz(p.getZ(i))); body.computeVertexNormals(); }
const surf = (nu, nv, f, uvf = (u, v) => [u, v]) => { const pos = [], uv = [], idx = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { pos.push(...f(i / nu, j / nv)); uv.push(...uvf(i / nu, j / nv)); } const w = nv + 1; for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * w + j, b = a + w; idx.push(a, a + 1, b, b, a + 1, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; };
// Dachaufbau: schräge Seitenscheiben bis CS, darüber das gerundete Dach
const CS = .2, sideX = (z, y) => tab(CWID, z) * (.79 - .21 * cl((y - .92) / .48));
const cabP = (z, t, o = 0) => { const h = tab(CTOP, z), ys = Math.max(.92, h - .075), m = t > .5 ? -1 : 1, q = t > .5 ? 1 - t : t; if (q < CS) { const y = .88 + (ys - .88) * q / CS; return [m * (sideX(z, y) + o), y, z]; } const a = (q - CS) / (1 - 2 * CS) * Math.PI; return [m * (sideX(z, ys) + o) * Math.max(0, Math.cos(a)) ** .5, ys + (h - ys) * Math.sin(a) ** .5 + o, z]; };
const glass = surf(48, 40, (u, t) => cabP(-1.78 + 2.7 * u, t)), roof = surf(24, 20, (u, v) => cabP(-1.0 + 1.13 * u, CS + .01 + (1 - 2 * CS - .02) * v, .008));
const rails = [0, 1].map(k => surf(40, 5, (u, v) => { const t = CS - .035 + .075 * v; return cabP(-1.77 + 2.66 * u, k ? 1 - t : t, .01); }));
const cPillar = [0, 1].map(k => surf(14, 10, (u, v) => { const e = v < .25 ? -1.02 - .4 * v : -1.12 + (v - .25) * .16, t = CS * v; return cabP(-1.77 + (e + 1.77) * u, k ? 1 - t : t, .009); }));
// Aufkleber für Front, Heck und Seiten folgen der Karosserie
const faceZ = (x, y, d) => { x = Math.abs(x); let a = Z1, b = 1.5; if (halfW(d * a, y) >= x) return d * (a + .008); for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (halfW(d * m, y) >= x) b = m; else a = m; } return d * (b + .012); };
const FX = .9, face = (d, y0, y1) => surf(120, 22, (u, v) => { const x = (u * 2 - 1) * FX * d, y = y0 + (y1 - y0) * v; return [x, y, faceZ(x, y, d)]; });
const frontG = face(1, .17, .8), rearG = face(-1, .17, 1.0), sideG = [1, -1].map(m => surf(80, 12, (u, v) => { const z = -2 + 4 * u, y = .17 + .76 * v; return [m * (halfW(z, y) + .004), y, z]; }));
// Zeichenfläche in Metern: draw(g, X, Y, px) erhält Umrechnungen und Pixel je Meter
function paper(w, y0, y1, res, draw, bg) { const c = document.createElement('canvas'); c.width = w * res; c.height = (y1 - y0) * res; const g = c.getContext('2d'); if (bg) { g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); } g.scale(res, res); g.lineJoin = 'round'; draw(g, y => y1 - y); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
const poly = (g, p) => { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); };
const both = (g, f) => { for (const m of [1, -1]) { g.save(); g.translate(FX, 0); g.scale(m, 1); f(m); g.restore(); } };
function roundel(g, x, y, r) { const c = (R, f) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); }; c(r, '#c9ccd0'); c(r * .94, '#0c0d0f'); c(r * .62, '#f4f4f4'); g.fillStyle = '#1c69b5'; for (const a of [Math.PI, 0]) { g.beginPath(); g.moveTo(x, y); g.arc(x, y, r * .58, a, a + Math.PI / 2); g.fill(); } }
const HEAD = Y => [[.44, Y(.705)], [.86, Y(.735)], [.9, Y(.7)], [.9, Y(.62)], [.8, Y(.585)], [.46, Y(.6)]];
const frontT = paper(1.8, .17, .8, 570, (g, Y) => both(g, () => {
  g.fillStyle = '#08090a'; g.beginPath(); g.roundRect(.025, Y(.705), .345, .225, .035); g.fill(); // Niere
  g.fillStyle = '#34373b'; for (let k = 0; k < 6; k++) g.fillRect(.045, Y(.683 - k * .034), .305, .009);
  g.fillStyle = '#0a0b0c'; poly(g, [[0, Y(.42)], [.4, Y(.42)], [.44, Y(.22)], [0, Y(.22)]]); g.fill(); poly(g, [[.5, Y(.47)], [.84, Y(.5)], [.86, Y(.25)], [.53, Y(.22)]]); g.fill(); g.fillRect(0, Y(.2), .9, .03);
  g.strokeStyle = '#25282b'; g.lineWidth = .006; for (let k = 0; k < 5; k++) { g.beginPath(); g.moveTo(0, Y(.39 - k * .035)); g.lineTo(.41, Y(.39 - k * .035)); g.stroke(); }
  g.fillStyle = '#15181c'; poly(g, HEAD(Y)); g.fill(); g.fillStyle = '#aab4bf'; for (const x of [.55, .72]) { g.beginPath(); g.roundRect(x, Y(.685), .1, .06, .012); g.fill(); }
  g.fillStyle = '#eef3f8'; for (const x of [.52, .69]) { g.fillRect(x, Y(.7), .014, .085); g.fillRect(x, Y(.627), .12, .013); }
}));
const frontE = paper(1.8, .17, .8, 570, (g, Y) => both(g, () => { g.fillStyle = '#fff'; for (const x of [.52, .69]) { g.fillRect(x, Y(.7), .014, .085); g.fillRect(x, Y(.627), .12, .013); g.fillRect(x + .04, Y(.68), .075, .045); } }), '#000');
const TAIL = Y => [[.42, Y(.9)], [.9, Y(.92)], [.9, Y(.77)], [.72, Y(.77)], [.68, Y(.82)], [.42, Y(.83)]];
const rearT = paper(1.8, .17, 1, 570, (g, Y) => {
  both(g, () => { g.fillStyle = '#0d0e10'; poly(g, [[0, Y(.4)], [.62, Y(.4)], [.7, Y(.33)], [.9, Y(.33)], [.9, Y(.17)], [0, Y(.17)]]); g.fill(); g.strokeStyle = '#2b2e32'; g.lineWidth = .012; for (const x of [.08, .2]) { g.beginPath(); g.moveTo(x, Y(.38)); g.lineTo(x, Y(.17)); g.stroke(); }
    g.fillStyle = '#101113'; g.fillRect(.76, Y(.6), .035, .17); g.fillStyle = '#4a0709'; poly(g, TAIL(Y)); g.fill(); g.strokeStyle = '#0c0d0f'; g.lineWidth = .009; g.beginPath(); g.moveTo(.6, Y(.98)); g.lineTo(.6, Y(.68)); g.lineTo(0, Y(.66)); g.stroke(); });
  roundel(g, FX, Y(.93), .042); g.font = 'italic 800 .085px Saira, Arial'; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillStyle = '#e4e7ea'; g.fillText('2', FX + .575, Y(.74)); g.fillText('M', FX + .52, Y(.74)); ['#4aa3df', '#1d3f8f', '#d3202a'].forEach((c, i) => { g.fillStyle = c; poly(g, [[FX + .375 + i * .018, Y(.715)], [FX + .39 + i * .018, Y(.715)], [FX + .405 + i * .018, Y(.77)], [FX + .39 + i * .018, Y(.77)]]); g.fill(); });
});
const rearE = paper(1.8, .17, 1, 570, (g, Y) => both(g, () => { g.fillStyle = '#fff'; poly(g, [[.45, Y(.885)], [.88, Y(.9)], [.88, Y(.79)], [.85, Y(.79)], [.85, Y(.872)], [.45, Y(.86)]]); g.fill(); g.fillStyle = '#777'; g.fillRect(.7, Y(.845), .12, .05); }), '#000');
const sideT = paper(4, .17, .93, 400, (g, Y) => { const X = z => z + 2, line = p => { g.beginPath(); p.forEach(([z, y], i) => i ? g.lineTo(X(z), Y(y)) : g.moveTo(X(z), Y(y))); g.stroke(); };
  g.strokeStyle = '#000000b0'; g.lineWidth = .009; line([[.66, .93], [.74, .7], [.72, .32], [-.4, .32], [-.52, .6], [-.55, .93]]); g.fillStyle = '#0c0d0f'; g.beginPath(); g.moveTo(X(.96), Y(.27)); g.lineTo(X(-.86), Y(.29)); g.lineTo(X(-.86), Y(.17)); g.lineTo(X(.96), Y(.17)); g.fill();
  g.fillStyle = '#00000066'; g.beginPath(); g.roundRect(X(-.46), Y(.825), .23, .035, .017); g.fill(); g.fillStyle = '#0c0d0f'; poly(g, [[X(.8), Y(.74)], [X(.9), Y(.76)], [X(.86), Y(.62)], [X(.8), Y(.6)]]); g.fill(); });
const badgeT = paper(.1, 0, .1, 1280, g => roundel(g, .05, .05, .049));
const box = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
const M = (color, rough, metal, extra) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
const dark = M(0x101113, .6, .2), glassM = reflective(M(0x07090b, .08, .2), '.09', '1.'), tyreM = M(0x161617, .92, 0), rimM = M(0xb4b7bd, .22, .95), discM = M(0x1b1c1f, .5, .6), chrome = M(0xc9ccd0, .18, 1), decal = { side: THREE.DoubleSide, alphaTest: .5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }, lampM = M(0xffffff, .22, .1, { ...decal, map: frontT, emissiveMap: frontE, emissive: 0xfff3d8, emissiveIntensity: 1.6 }), sideM = M(0xffffff, .5, .1, { map: sideT, side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), badgeM = M(0xffffff, .3, .1, { map: badgeT, alphaTest: .5 });
const capG = new THREE.SphereGeometry(1, 20, 12, 0, Math.PI).scale(.105, .07, .11), stripeG = [1, -1].map(m => surf(30, 1, (u, v) => { const z = -.84 + 1.78 * u, y = .305 + .03 * v; return [m * (halfW(z, y) + .006), y, z]; }));
const tipG = new THREE.CylinderGeometry(.048, .048, .12, 20).rotateX(Math.PI / 2), tipIn = new THREE.CylinderGeometry(.038, .038, .124, 16).rotateX(Math.PI / 2);
const tyreG = new THREE.CylinderGeometry(SPEC.R, SPEC.R, .29, 32, 1).rotateZ(Math.PI / 2), rimG = new THREE.CylinderGeometry(.25, .25, .295, 28).rotateZ(Math.PI / 2), hubG = new THREE.CylinderGeometry(.05, .05, .33, 12).rotateZ(Math.PI / 2), spokeG = box(.31, .225, .024, 0, .13, 0), lipG = new THREE.TorusGeometry(.245, .011, 6, 32).rotateY(Math.PI / 2);
const wheelG = (() => { const p = [], n = [], v = new THREE.Vector3(), m = new THREE.Matrix4(); const add = g => { g = g.toNonIndexed(); for (let i = 0; i < g.attributes.position.count; i++) { p.push(...v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(m)); n.push(...v.fromBufferAttribute(g.attributes.normal, i).transformDirection(m)); } }; add(hubG); for (const x of [-.148, .148]) { m.makeTranslation(x, 0, 0); add(lipG); } for (let k = 0; k < 10; k++) { m.makeRotationX(((k >> 1) + (k % 2 ? .13 : -.13)) / 5 * Math.PI * 2); add(spokeG); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); return g; })();
const plateTex = n => paper(.52, 0, .11, 700, g => { g.fillStyle = '#f6f6f2'; g.fillRect(0, 0, .52, .11); g.fillStyle = '#17408f'; g.fillRect(0, 0, .045, .11); g.fillStyle = '#111'; g.font = '800 .085px Saira, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('HW M2 ' + n, .285, .06, .43); });
export function makeCar(color, accent, num) {
  const root = new THREE.Group(), shell = new THREE.Group(); root.add(shell);
  const paint = reflective(new THREE.MeshPhysicalMaterial({ color, roughness: .36, metalness: .35, clearcoat: 1, clearcoatRoughness: .05, side: THREE.DoubleSide }), '.06', '.9'), acc = M(accent, .4, .1, { side: THREE.DoubleSide });
  const tail = M(0xffffff, .3, 0, { ...decal, map: rearT, emissiveMap: rearE, emissive: 0xff1a10, emissiveIntensity: .5 });
  const add = (g, m, sh = true) => { const o = new THREE.Mesh(g, m); o.castShadow = sh; o.receiveShadow = true; shell.add(o); return o; };
  add(body, paint); add(glass, glassM); add(roof, paint); for (const g of [...rails, ...cPillar]) add(g, paint);
  add(frontG, lampM, false); add(rearG, tail, false); for (const g of sideG) add(g, sideM, false);
  add(box(1.3, .42, 3.9, 0, .38, 0), dark); // Unterboden
  add(box(1.36, .03, .3, 0, .155, 2.12), dark); add(box(1.24, .02, .1, 0, 1.08, -2.19), dark); // Frontlippe, Heckspoiler
  const bd = add(new THREE.CircleGeometry(.045, 28), badgeM, false); bd.position.set(0, tab(TOP, 2.2) + .008, 2.2); bd.rotation.x = -.95;
  const pl = add(new THREE.PlaneGeometry(.52, .11), M(0xffffff, .5, 0, { map: plateTex(num) }), false); pl.position.set(0, .76, -Z1 - .012); pl.rotation.y = Math.PI;
  for (const s of [-1, 1]) {
    add(box(.16, .03, .06, s * .85, .99, .52), dark); add(capG, paint).position.set(s * .97, 1.045, .52); add(box(.165, .09, .01, s * .97, 1.045, .478), chrome); add(stripeG[s > 0 ? 0 : 1], acc, false);
    for (const x of [.4, .53]) { add(tipG, chrome).position.set(s * x, .285, -2.27); add(tipIn, dark, false).position.set(s * x, .285, -2.27); }
  }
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
