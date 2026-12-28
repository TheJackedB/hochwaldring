// Autos für die Ferne: Karosserie als Loft, Details als aufgelegte Texturen. Aus der Nähe übernehmen detail.js und burger.js.
import * as THREE from '../vendor/three.module.js';
import { SPEC } from './physics.js';
import { reflective } from './gfx.js';
import { shape, tab, surf, paper, poly, emblem, joinGeo } from './carshape.js';
import { BODIES } from './bodies.js';
import { carById } from './cars.js';
import { makeHi } from './detail.js';
import { skin } from './parts.js';
import { MODELS, modelReady, loadModel, farModel, hiModel } from './aventador.js';
import { farBurger, hiBurger, burgerPts, BURGER_PLATE } from './burger.js';
const FX = .9, both = (g, f) => { for (const m of [1, -1]) { g.save(); g.translate(FX, 0); g.scale(m, 1); f(m); g.restore(); } };
const box = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
const M = (color, rough, metal, extra) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
const dark = M(0x101113, .6, .2), glassM = reflective(M(0x07090b, .08, .2), '.09', '1.'), tyreM = M(0x161617, .92, 0), discM = M(0x1b1c1f, .5, .6), chrome = M(0xc9ccd0, .18, 1), decal = { side: THREE.DoubleSide, alphaTest: .5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 };
const tyreG = new THREE.CylinderGeometry(SPEC.R, SPEC.R, .29, 32, 1).rotateZ(Math.PI / 2), rimG = new THREE.CylinderGeometry(.25, .25, .295, 28).rotateZ(Math.PI / 2);
// Felge in der Ferne: Nabe, zwei Ringe, gerade Speichen
const rimFar = r => { const p = [new THREE.CylinderGeometry(.05, .05, .33, 12).rotateZ(Math.PI / 2)]; for (const x of [-.148, .148]) p.push(new THREE.TorusGeometry(.245, .011, 6, 32).rotateY(Math.PI / 2).translate(x, 0, 0)); for (let k = 0; k < r.n; k++) for (const s of [1, -1]) p.push(box(.31, .225, r.w[0] * 2, 0, .13, 0).rotateX(k / r.n * 2 * Math.PI + s * (r.s0 + r.s1) / 2)); return joinGeo(p); };
const plateTex = (tag, n) => paper(.52, 0, .11, 700, g => { g.fillStyle = '#f6f6f2'; g.fillRect(0, 0, .52, .11); g.fillStyle = '#17408f'; g.fillRect(0, 0, .045, .11); g.fillStyle = '#111'; g.font = '800 .085px Saira, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(`HW ${tag} ${n}`, .285, .06, .43); });
// Front, Heck und Seiten aus denselben Umrissen wie das Nahmodell gezeichnet
function textures(d) {
  const at = Y => o => o.map(([x, y]) => [x, Y(y)]), fill = (g, p, c) => { g.fillStyle = c; poly(g, p); g.fill(); }, inside = (g, p, f) => { g.save(); poly(g, p); g.clip(); f(); g.restore(); }, h = d.head, t = d.tail;
  const drl = (g, Y, c) => { g.fillStyle = g.strokeStyle = c; g.lineWidth = .013; if (h.kind === 'round') for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { g.beginPath(); g.arc(h.c[0] + i * .055, Y(h.c[1] + j * .05), .022, 0, 7); g.fill(); } else if (h.kind === 'brow') { g.beginPath(); g.moveTo(.5, Y(.71)); g.lineTo(.62, Y(.76)); g.lineTo(.84, Y(.785)); g.stroke(); } else for (const x of h.x) { g.fillRect(x, Y(h.y[0]), .013, h.y[0] - h.y[1]); g.fillRect(x, Y(h.y[1] + .013), h.w, .013); } };
  const lamps = (g, Y) => { for (const [x, y] of h.kind === 'round' ? [h.c] : h.kind === 'brow' ? [[.595, .69], [.725, .712]] : h.x.map(x => [x + h.w * .52, (h.y[0] + h.y[1]) / 2 + .008])) { g.beginPath(); g.arc(x, Y(y), .03, 0, 7); g.fill(); } };
  const front = paper(1.8, .17, .85, 520, (g, Y) => both(g, () => { const P = at(Y);
    for (const e of [...(d.grille ? [d.grille] : []), ...d.air]) { const o = P(e.p.o), k = e === d.grille && e.kind; fill(g, o, '#08090a'); inside(g, o, () => { g.fillStyle = k === 'bars' ? '#a9adb2' : '#2c2f33'; if (k === 'bars') for (let i = 0; i < 9; i++) g.fillRect(i * .05 - .007, 0, .014, 1); else for (let y = 0; y < 1; y += .034) g.fillRect(-1, y, 2, .008); }); }
    fill(g, P(h.p.o), '#15181c'); g.fillStyle = '#aab4bf'; lamps(g, Y); drl(g, Y, '#eef3f8'); g.fillStyle = '#0a0b0c'; g.fillRect(0, Y(.2), .9, .03); if (d.badge === 'star') emblem(g, 'star', 0, Y(.605), .095); }));
  const frontE = paper(1.8, .17, .85, 520, (g, Y) => both(g, () => { g.fillStyle = '#999'; lamps(g, Y); drl(g, Y, '#fff'); }), '#000');
  const ys = t.p.o.map(p => p[1]), xs = t.p.o.map(p => p[0]), y0 = Math.min(...ys), y1 = Math.max(...ys), x1 = Math.max(...xs), x0 = t.one ? 0 : Math.min(...xs);
  const rear = paper(1.8, .17, 1, 520, (g, Y) => { const P = at(Y);
    both(g, () => { fill(g, P(d.diff.o), '#0d0e10'); g.strokeStyle = '#2b2e32'; g.lineWidth = .012; for (const x of d.fins) { g.beginPath(); g.moveTo(x, Y(.36)); g.lineTo(x, Y(.17)); g.stroke(); } g.fillStyle = '#101113'; g.fillRect(.76, Y(.6), .035, .17); fill(g, P(t.p.o), '#4a0709'); if (d.boot) { g.strokeStyle = '#0c0d0f'; g.lineWidth = .009; poly(g, P(d.boot)); g.stroke(); } });
    if (!d.wing) emblem(g, d.badge, FX, Y(d.TOP[0][1] - .045), .042); g.font = '800 .08px Saira, Arial'; g.textAlign = 'center'; g.fillStyle = '#e4e7ea'; g.fillText(d.tag, d.wing ? FX : FX + .55, Y(d.wing ? .64 : y0 - .06), .4); });
  const rearE = paper(1.8, .17, 1, 520, (g, Y) => both(g, () => { g.strokeStyle = '#fff'; g.lineWidth = .02; g.beginPath(); if (t.one) { g.moveTo(0, Y(.787)); g.lineTo(.86, Y(.787)); } else { g.moveTo(x0 + .03, Y(y1 - .05)); g.lineTo(x1 - .03, Y(y1 - .04)); g.lineTo(x1 - .03, Y(y0 + .03)); } g.stroke(); }), '#000');
  const side = paper(4, .17, .93, 360, (g, Y) => { const P = o => o.map(([z, y]) => [z + 2, Y(y)]), dr = d.door[6][0]; g.strokeStyle = '#000000b0'; g.lineWidth = .009; poly(g, P(d.door)); g.stroke(); fill(g, P([[d.a - .42, .27], [-d.b + .44, .29], [-d.b + .44, .17], [d.a - .42, .17]]), '#0c0d0f'); g.fillStyle = '#00000066'; g.beginPath(); g.roundRect(dr + 2.08, Y(.85), .23, .035, .017); g.fill(); const f = d.door[2][0] + .075; if (d.gill) fill(g, P([[f, .74], [f + .1, .76], [f + .06, .62], [f, .6]]), '#0c0d0f'); if (d.vents) fill(g, P([[-d.b + .5, .5], [-d.b + .56, .5], [-d.b + .59, .72], [-d.b + .53, .72]]), '#0c0d0f'); });
  return { front, frontE, rear, rearE, side };
}
// Alle Teile je Material zu einem Netz zusammengefasst, Geometrie teilen sich alle Autos einer Bauart
function farCar(d) {
  const S = shape(d), { C, Z1, CS, cabP, faceZ, halfW, skinP } = S, parts = {}, one = new THREE.Matrix4(), add = (k, g, m = one) => { g = g.index ? g.toNonIndexed() : g.clone(); g.applyMatrix4(m); (parts[k] ??= []).push(g); }, at = (x, y, z, r = 0) => new THREE.Matrix4().makeRotationX(r).setPosition(x, y, z);
  const face = (dir, y0, y1) => surf(120, 22, (u, v) => { const x = (u * 2 - 1) * FX * dir, y = y0 + (y1 - y0) * v; return [x, y, faceZ(x, y, dir)]; }), zp = C.pillar ?? C.roof[0], [r0, r1] = C.roof;
  add('paint', surf(150, 40, (u, t) => skinP(u * 2 - 1, t, .2, true))); for (const e of [-1, 1]) add('paint', surf(40, 4, (t, v) => { const p = skinP(e, t, .2, true), cy = (.15 + tab(d.TOP, e * Z1)) / 2; return [p[0] * (1 - v), cy + (p[1] - cy) * (1 - v), p[2]]; }));
  add('glass', surf(48, 40, (u, t) => cabP(C.r + (C.f - C.r) * u, t))); add('paint', surf(24, 20, (u, v) => cabP(r0 + (r1 - r0) * u, CS + .01 + (1 - 2 * CS - .02) * v, .008)));
  for (const k of [0, 1]) { const T = k ? t => 1 - t : t => t; add('paint', surf(40, 5, (u, v) => cabP(C.r + .01 + (C.f - C.r - .04) * u, T(CS - .035 + .075 * v), .01))); add('paint', surf(14, 10, (u, v) => { const e = v < .25 ? zp - .02 - .4 * v : zp - .12 + (v - .25) * .16; return cabP(C.r + .01 + (e - C.r - .01) * u, T(CS * v), .009); })); }
  if (C.fast) add('paint', surf(12, 16, (u, v) => cabP(C.r + (zp - .42 - C.r) * u, CS + .01 + (1 - 2 * CS - .02) * v, .009)));
  add('lamp', face(1, .17, .85)); add('tail', face(-1, .17, 1)); for (const m of [1, -1]) { add('side', surf(80, 12, (u, v) => { const z = -2 + 4 * u, y = .17 + .76 * v; return [m * (halfW(z, y) + .004), y, z]; })); add('acc', surf(30, 1, (u, v) => { const z = -d.b + .46 + (d.a + d.b - .92) * u, y = .305 + .03 * v; return [m * (halfW(z, y) + .006), y, z]; })); }
  add('dark', box(1.3, .42, 2 * Z1 - .7, 0, .38, 0)); add('dark', box(1.36, .03, .3, 0, .155, Z1 - .17)); const lip = d.TOP[1]; if (d.lip) add('dark', box(1.24, .02, .1, 0, lip[1] + .01, lip[0] + .01));
  if (d.wing) { add('dark', box(1.72, .03, .32, 0, 1.28, -2.12)); for (const s of [-1, 1]) { add('dark', box(.015, .24, .46, s * .865, 1.26, -2.17)); add('dark', box(.02, .4, .1, s * .42, 1.15, -1.9)); } }
  const cap = new THREE.SphereGeometry(1, 20, 12, 0, Math.PI).scale(.105, .07, .11); for (const s of [-1, 1]) { const y = C.belt + .122, z = C.f - .4; add('dark', box(.16, .03, .06, s * .85, y - .055, z)); add('paint', cap, at(s * .97, y, z)); add('chrome', box(.165, .09, .01, s * .97, y, z - .042)); for (const [x, h] of d.exhaust) { add('chrome', new THREE.CylinderGeometry(.052, .052, .12, 20).rotateX(Math.PI / 2), at(s * x, h, -Z1 + .02)); add('dark', new THREE.CylinderGeometry(.042, .042, .124, 16).rotateX(Math.PI / 2), at(s * x, h, -Z1 + .02)); } }
  const T = textures(d), geo = Object.fromEntries(Object.entries(parts).map(([k, l]) => [k, joinGeo(l)])), h = d.head, hx = h.c ? h.c[0] : h.x[1], hy = h.c ? h.c[1] : (h.y[0] + h.y[1]) / 2;
  const pts = { head: [hx, hy, faceZ(hx, hy, 1) + .04], tail: [.7, d.tail.p.v[0][1] - .03, faceZ(.7, d.tail.p.v[0][1] - .03, -1) - .04], ex: d.exhaust.flatMap(([x, y]) => [[x, y, -Z1 - .05], [-x, y, -Z1 - .05]]) };
  return { geo, rim: rimFar(d.rim), rimM: M(d.rimCol, .22, .95), pts, plate: [d.plateY, -Z1 - .012], mats: { dark, chrome, glass: glassM, lamp: M(0xffffff, .22, .1, { ...decal, map: T.front, emissiveMap: T.frontE, emissive: 0xfff3d8, emissiveIntensity: 1.6 }), side: M(0xffffff, .5, .1, { map: T.side, side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }) }, tail: () => M(0xffffff, .3, 0, { ...decal, map: T.rear, emissiveMap: T.rearE, emissive: 0xff1a10, emissiveIntensity: .5 }) };
}
// Solange ein Modell noch lädt, steht der gerechnete M2 da (BODIES.m2). built: das fertige Modell oder null
const built = id => MODELS[id] && modelReady(id) ? MODELS[id] : null;
const kinds = {}, kind = id => { if (MODELS[id] && !modelReady(id)) id = 'm2'; return kinds[built(id) ? id : id + '~'] ??= built(id) ? farModel(id) : BODIES[id] ? farCar(BODIES[id]) : { ...farBurger(), pts: burgerPts, plate: BURGER_PLATE }; };
// Blinker: Leuchten vorn, hinten und an den Spiegeln, je Seite ein Netz
const amberM = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, .62, .005) }), amberG = {};
const amber = (id, pts) => amberG[built(id) ? id : id + '~'] ??= [1, -1].map(s => { const b = built(id) ? null : BODIES[id], [hx, hy, hz] = pts.head, [tx, ty, tz] = pts.tail, C = b && shape(b).C, l = [box(.2, .035, .05, s * hx, hy - .1, hz - .03), box(.2, .05, .05, s * tx, ty - .02, tz + .03)]; if (C) l.push(box(.12, .022, .02, s * 1.02, C.belt + .1, C.f - .335)); else l.push(box(.04, .06, .2, s * .98, hy, 0)); return joinGeo(l.map(g => g.toNonIndexed())); });
// Oberflächen aus der Lackierwerkstatt: Glanz, Metallic, Matt, Chrom. [Rauheit, Metall, Klarlack]; FLAKE: Stärke der Metallic-Flakes dazu
export const FINISH = [['Glanz', null], ['Metallic', [.3, .78, 1]], ['Matt', [.72, .25, .02]], ['Chrom', [.07, 1, 1]]], FLAKE = [.35, 1, 0, 0], WHITE = new THREE.Color(1, 1, 1);
// Tieferlegung in Metern je Auto: nur die Karosserie sinkt, die Räder bleiben auf der Straße
export const DROP = { m2: .045, m4: .06, c63: .06, supra: .025, gtr: .055, gt3: .1, burger: .035, lambo: .065 };
const shadowM = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide });
export function makeCar(color, accent, num, id = 'm2') {
  const root = new THREE.Group(), shell = new THREE.Group(); root.add(shell);
  const nt = document.createElement('canvas'); nt.width = 512; nt.height = 256; { const g = nt.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#fff'; g.font = 'italic 900 236px Saira, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(num, 246, 136, 470); }
  const nTex = new THREE.CanvasTexture(nt); nTex.anisotropy = 8; const wear = { uNum: { value: nTex }, uDim: { value: new THREE.Vector4() }, uEx: { value: new THREE.Vector4() }, uFlk: { value: new THREE.Vector4() }, uNew: { value: 0 }, uMatt: { value: 0 } };
  const paint = skin(new THREE.MeshPhysicalMaterial({ color, roughness: .36, metalness: .35, clearcoat: 1, clearcoatRoughness: .05, side: THREE.DoubleSide }), 'farpaint', { base: '.06', strength: '.9', wear }), acc = M(accent, .4, .1, { side: THREE.DoubleSide });
  const plate = M(0xffffff, .5, 0), wheels = [0, 1, 2, 3].map(i => { const st = new THREE.Group(), sp = new THREE.Group(); st.position.set(i % 2 ? -.82 : .82, SPEC.R, 1); st.add(sp); root.add(st); return { st, sp }; });
  const ind = [0, 1].map(() => { const m = new THREE.Mesh(amberG.x, amberM); m.visible = false; return m; }); let hi = null, near = false, far = [], casts = [], id0 = null;
  const show = () => { for (const o of far) o.visible = !near; for (const o of hi ?? []) o.visible = near; };
  const view = { wear, root, shell, wheels, paint, acc, tailM: [], lampM: [], pts: null,
    // Lack: Farbe, Zweitfarbe, Oberfläche. Gilt auch für das Nahmodell, sobald es entsteht
    lack(c, a, f = 0) { paint.color.set(c); acc.color.set(a); view.fin = f; view.coat(); },
    coat() { wear.uMatt.value = view.fin === 2 ? 1 : 0; const k = paint.color.clone().lerp(WHITE, .45); wear.uFlk.value.set(k.r, k.g, k.b, FLAKE[view.fin ?? 0] ?? 0); const F = FINISH[view.fin ?? 0]?.[1], l = new Set([paint]); for (const o of hi ?? []) o.traverse(m => m.material?.color === paint.color && l.add(m.material)); for (const m of l) { const d = m.userData.coat ??= [m.roughness, m.metalness, m.clearcoat]; [m.roughness, m.metalness, m.clearcoat] = F ?? d; } },
    // s: 0 aus, 1 links, -1 rechts, 2 Warnblinker; on: gerade hell
    blink(s, on) { ind.forEach((m, i) => m.visible = on && (s === 2 || s === (i ? -1 : 1))); },
    // Bauart wechseln: Hülle und Räder neu bestücken, Gruppen und Lack bleiben
    model(id) {
      // Fertige Modelle laden nach; bis dahin bleibt das bisherige Auto stehen
      view.want = id; if (MODELS[id] && !modelReady(id)) { view.ready = loadModel(id).then(() => { if (view.want === id) view.model(id); }).catch(e => console.warn('Modell nicht geladen', id, e)); if (id0) return; id = 'm2'; }
      const key = built(id) ? id : id + '~'; if (key === id0) return; id0 = key; view.id = id; shell.position.y = -(view.drop = DROP[id] ?? 0); for (const o of [...far, ...casts, ...(hi ?? [])]) o.removeFromParent(); shell.clear(); far = []; casts = []; hi = null; near = false;
      const K = kind(id), sp = carById(id).spec, tail = K.tail(), mats = { ...K.mats, paint, acc, tail }, group = new THREE.Group(); view.pts = K.pts; { const b = built(id) ?? BODIES[id], e = b?.exhaust ?? [[9, 0]], [p, q] = [e[0], e[1] ?? e[0]]; wear.uDim.value.set(sp.a, sp.b, b?.Z1 ?? 2.4, b ? 1 : 0); wear.uNew.value = built(id) ? 1 : 0; wear.uEx.value.set(p[0], p[1], q[0], q[1]); } shell.add(group); far.push(group); amber(id, K.pts).forEach((g, i) => { ind[i].geometry = g; shell.add(ind[i]); });
      for (const k in K.geo) { const o = new THREE.Mesh(K.geo[k], mats[k]); o.receiveShadow = true; group.add(o); const s = new THREE.Mesh(K.geo[k], shadowM); if (['paint', 'glass', 'bun', 'patty'].includes(k)) { s.castShadow = true; shell.add(s); } } // Schatten kommt immer vom einfachen Modell
      plate.map?.dispose(); plate.map = plateTex((built(id) ?? BODIES[id])?.tag.split(' ')[0] ?? 'BUN', num); plate.needsUpdate = true; const pl = new THREE.Mesh(new THREE.PlaneGeometry(.52, .11), plate); pl.position.set(0, ...K.plate); pl.rotation.y = Math.PI; group.add(pl);
      wheels.forEach((w, i) => { w.st.position.z = i < 2 ? sp.a : -sp.b; const lo = new THREE.Group(), t = new THREE.Mesh(tyreG, tyreM); lo.add(t, new THREE.Mesh(rimG, K.discM ?? discM), new THREE.Mesh(K.rim, K.rimM)); w.sp.add(lo); const s = new THREE.Mesh(tyreG, shadowM); s.castShadow = true; w.sp.add(s); far.push(lo); casts.push(s); });
      view.tailM.length = view.lampM.length = 0; view.tailM.push(tail); if (K.mats.lamp) view.lampM.push(K.mats.lamp);
    },
    // Detailstufe: wird vor jedem Durchgang (Hauptbild, Spiegel, Würfelkarte) gesetzt
    setNear(on) { if (on === near) return; near = on; if (on && !hi) { const id = view.id, h = id0 === id && MODELS[id] ? hiModel(id, view, plate) : BODIES[id] ? makeHi(view, BODIES[id], plate) : hiBurger(view, plate); hi = h.list; view.tailM.push(h.tailE); view.coat(); } show(); },
    get near() { return near; } };
  view.model(id); view.coat(); view.ready ??= null; return view;
}
export function ghostCar() {
  const m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .28, depthWrite: false }), g = new THREE.Group();
  g.model = id => { g.clear(); const K = kind(id).geo; for (const k of ['paint', 'glass', 'bun', 'patty']) if (K[k]) g.add(new THREE.Mesh(K[k], m)); }; g.model('m2'); return g;
}
