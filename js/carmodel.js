// BMW M2 für die Ferne: Karosserie als Loft, Details als aufgelegte Texturen. Aus der Nähe übernimmt das Detailmodell aus m2.js.
import * as THREE from '../vendor/three.module.js';
import { SPEC } from './physics.js';
import { reflective } from './gfx.js';
import { tab, Z1, TOP, WID, pw, arch, sm, lowW, shoulder, halfW, bz, surf, CS, cabP, faceZ, paper, poly, roundel, joinGeo } from './carshape.js';
import { makeHi } from './m2.js';
function loft(z0, z1, nz, na, f, caps) {
  const pos = [], idx = [];
  for (let i = 0; i <= nz; i++) for (let j = 0; j <= na; j++) { const z = z0 + (z1 - z0) * i / nz; pos.push(...f(z, j / na), z); }
  const w = na + 1;
  for (let i = 0; i < nz; i++) for (let j = 0; j < na; j++) { const a = i * w + j, b = a + w; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  if (caps) for (const i of [0, nz]) { const base = pos.length / 3; for (let j = 0; j <= na; j++) pos.push(...pos.slice((i * w + j) * 3, (i * w + j) * 3 + 3)); for (let j = 1; j < na; j++) i ? idx.push(base, base + j, base + j + 1) : idx.push(base, base + j + 1, base + j); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const body = loft(-1, 1, 150, 40, (u, t) => {
  const z = bz(u), top = tab(TOP, z), w = tab(WID, z), yb = arch(z), ym = Math.max(shoulder(z), yb), s = .2; let x, y;
  if (t < s || t > 1 - s) { const q = (t < s ? t : 1 - t) / s; y = yb + (ym - yb) * q; x = lowW(z, y) * (t < s ? 1 : -1); }
  else { const a = (t - s) / (1 - 2 * s) * Math.PI; x = w * pw(Math.cos(a), .42); y = Math.max(yb, ym + (top - ym) * Math.abs(Math.sin(a)) ** .42); if (z > .9) y += .02 * sm((z - .9) * 3) * sm((2.2 - z) * 3) * Math.exp(-(((Math.abs(x) - .36) / .09) ** 2)); }
  return [x, y];
}, true);
{ const p = body.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, bz(p.getZ(i))); body.computeVertexNormals(); }
const glass = surf(48, 40, (u, t) => cabP(-1.78 + 2.7 * u, t)), roof = surf(24, 20, (u, v) => cabP(-1.0 + 1.13 * u, CS + .01 + (1 - 2 * CS - .02) * v, .008));
const rails = [0, 1].map(k => surf(40, 5, (u, v) => { const t = CS - .035 + .075 * v; return cabP(-1.77 + 2.66 * u, k ? 1 - t : t, .01); }));
const cPillar = [0, 1].map(k => surf(14, 10, (u, v) => { const e = v < .25 ? -1.02 - .4 * v : -1.12 + (v - .25) * .16, t = CS * v; return cabP(-1.77 + (e + 1.77) * u, k ? 1 - t : t, .009); }));
const FX = .9, face = (d, y0, y1) => surf(120, 22, (u, v) => { const x = (u * 2 - 1) * FX * d, y = y0 + (y1 - y0) * v; return [x, y, faceZ(x, y, d)]; });
const frontG = face(1, .17, .8), rearG = face(-1, .17, 1.0), sideG = [1, -1].map(m => surf(80, 12, (u, v) => { const z = -2 + 4 * u, y = .17 + .76 * v; return [m * (halfW(z, y) + .004), y, z]; }));
const both = (g, f) => { for (const m of [1, -1]) { g.save(); g.translate(FX, 0); g.scale(m, 1); f(m); g.restore(); } };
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
// Fernmodell: alle Teile je Material zu einem Netz zusammengefasst, Geometrie teilen sich alle Autos
const FAR = (() => {
  const parts = {}, one = new THREE.Matrix4(), add = (k, g, m = one) => { g = g.index ? g.toNonIndexed() : g.clone(); g.applyMatrix4(m); (parts[k] ??= []).push(g); }, at = (x, y, z, r = 0) => new THREE.Matrix4().makeRotationX(r).setPosition(x, y, z);
  for (const g of [body, roof, ...rails, ...cPillar]) add('paint', g); add('glass', glass); add('lamp', frontG); add('tail', rearG); for (const g of sideG) add('side', g);
  add('dark', box(1.3, .42, 3.9, 0, .38, 0)); add('dark', box(1.36, .03, .3, 0, .155, 2.12)); add('dark', box(1.24, .02, .1, 0, 1.08, -2.19)); // Unterboden, Frontlippe, Heckspoiler
  add('badge', new THREE.CircleGeometry(.045, 28), at(0, tab(TOP, 2.2) + .008, 2.2, -.95));
  for (const s of [-1, 1]) { add('dark', box(.16, .03, .06, s * .85, .99, .52)); add('paint', capG, at(s * .97, 1.045, .52)); add('chrome', box(.165, .09, .01, s * .97, 1.045, .478)); add('acc', stripeG[s > 0 ? 0 : 1]); for (const x of [.4, .53]) { add('chrome', tipG, at(s * x, .285, -2.27)); add('dark', tipIn, at(s * x, .285, -2.27)); } }
  return Object.fromEntries(Object.entries(parts).map(([k, l]) => [k, joinGeo(l)]));
})();
const shadowM = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
export function makeCar(color, accent, num) {
  const root = new THREE.Group(), shell = new THREE.Group(), far = new THREE.Group(); root.add(shell); shell.add(far);
  const paint = reflective(new THREE.MeshPhysicalMaterial({ color, roughness: .36, metalness: .35, clearcoat: 1, clearcoatRoughness: .05, side: THREE.DoubleSide }), '.06', '.9'), acc = M(accent, .4, .1, { side: THREE.DoubleSide });
  const tail = M(0xffffff, .3, 0, { ...decal, map: rearT, emissiveMap: rearE, emissive: 0xff1a10, emissiveIntensity: .5 }), mats = { paint, acc, tail, glass: glassM, dark, chrome, lamp: lampM, side: sideM, badge: badgeM };
  for (const k in FAR) { const o = new THREE.Mesh(FAR[k], mats[k]); o.receiveShadow = true; far.add(o); }
  for (const k of ['paint', 'glass']) { const o = new THREE.Mesh(FAR[k], shadowM); o.castShadow = true; shell.add(o); } // Schatten kommt immer vom einfachen Modell
  const plate = M(0xffffff, .5, 0, { map: plateTex(num) }), pl = new THREE.Mesh(new THREE.PlaneGeometry(.52, .11), plate); pl.position.set(0, .76, -Z1 - .012); pl.rotation.y = Math.PI; far.add(pl);
  const wheels = [0, 1, 2, 3].map(i => {
    const st = new THREE.Group(), sp = new THREE.Group(), lo = new THREE.Group(); st.position.set(i % 2 ? -.82 : .82, SPEC.R, i < 2 ? SPEC.a : -SPEC.b); st.add(sp); sp.add(lo); root.add(st);
    const t = new THREE.Mesh(tyreG, tyreM); t.castShadow = true; lo.add(t, new THREE.Mesh(rimG, discM), new THREE.Mesh(wheelG, rimM)); return { st, sp, lo };
  });
  let hi = null, near = false; const view = { root, shell, wheels, paint, acc,
    // Detailstufe: wird vor jedem Durchgang (Hauptbild, Spiegel, Würfelkarte) gesetzt
    setNear(on) { if (on === near) return; near = on; if (on && !hi) hi = makeHi(view, plate); far.visible = !on; for (const w of wheels) w.lo.visible = !on; for (const o of hi) o.visible = on; },
    get near() { return near; }, tailM: [tail], lampM: [lampM] };
  return view;
}
export function ghostCar() {
  const m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .28, depthWrite: false }), g = new THREE.Group();
  g.add(new THREE.Mesh(body, m), new THREE.Mesh(glass, m)); return g;
}
