// Straßenautos aus der Nähe: ausgeschnittene Öffnungen mit echter Tiefe, Scheinwerfer, Grill, Innenraum, Räder mit Bremsen.
// Maße kommen aus bodies.js. Ausschnitte und Fugen rechnet der Lack-Shader aus Abstandsfunktionen, deshalb bleiben sie in jeder Entfernung scharf.
import * as THREE from '../vendor/three.module.js';
import { shape, tab, sm, surf, paper, poly, emblem } from './carshape.js';
import { skin, bag, rbox, mat, rb, tube, lathe, dense, interior, wheelParts, caliper, shared } from './parts.js';

// ---------- Abstandsfunktionen der Umrisse
const fl = v => v.toFixed(4), glPoly = (n, { v: p, r = 0 }) => `float ${n}(vec2 p){const vec2 v[${p.length}]=vec2[${p.length}](${p.map(q => `vec2(${fl(q[0])},${fl(q[1])})`).join(',')});float d=dot(p-v[0],p-v[0]),s=1.;for(int i=0,j=${p.length - 1};i<${p.length};j=i,i++){vec2 e=v[j]-v[i],w=p-v[i],b=w-e*clamp(dot(w,e)/dot(e,e),0.,1.);d=min(d,dot(b,b));bvec3 c=bvec3(p.y>=v[i].y,p.y<v[j].y,e.x*w.y>e.y*w.x);if(all(c)||all(not(c)))s=-s;}return s*sqrt(d)-${fl(r)};}`;
// Ausschnitte (cut) und Fugen (gap) eines Autos als Shadertext
function cuts(d) {
  const C = d.cab, F = [], add = (n, p) => (F.push(glPoly(n, p)), n), one = e => e.one ? 'vec2(o.x,o.y)' : 'vec2(ax,o.y)';
  const front = [...(d.grille ? [d.grille] : []), ...d.air, d.head].map((e, i) => `${add('sF' + i, e.p)}(${one(e)})<0.`), head = 'sF' + (front.length - 1);
  add('sTail', d.tail.p); add('sDiff', d.diff); add('sDoor', { v: d.door }); add('sHood', { v: d.hood }); if (d.boot) add('sBoot', { v: d.boot });
  const zc = (C.r + C.f) / 2, hz = (C.f - C.r) / 2 - .15;
  const cut = `if(o.z>1.4&&(${front.join('||')}))discard;
if(o.z<-1.5&&(sTail(${one(d.tail)})<0.||sDiff(vec2(o.x,o.y))<0.||rb(vec2(o.x,o.y-${fl(d.plateY)}),vec2(.285,.073),.02)<0.))discard;
if(o.y>.8&&vON.y>.5&&rb(vec2(o.x,o.z-(${fl(zc)})),vec2(${fl(C.w * .93)},${fl(hz)}),.12)<0.)discard;
if(ax>.5&&o.y<.8&&(length(vec2(o.z-${fl(d.a)},o.y-.34))<.398||length(vec2(o.z+${fl(d.b)},o.y-.34))<.398))discard;`;
  const gap = `{float side=step(.45,abs(vON.x)),up=step(.45,vON.y);
gp=max(gp,side*ln(sDoor(vec2(o.z,o.y)),.0018));gp=max(gp,up*step(.85,o.z)*ln(sHood(vec2(ax,o.z)),.002));
${d.boot ? `gp=max(gp,step(o.z,-1.95)*ln(sBoot(vec2(ax,o.y)),.0018)*step(${fl(d.boot[0][1] - .02)},o.y));gp=max(gp,up*step(o.z,-1.75)*ln(ax-.6,.0018));` : ''}
gp=max(gp,side*step(o.y,.6)*ln(o.z-${fl(d.a + .52)},.0015));gp=max(gp,side*step(o.y,.7)*ln(o.z+${fl(d.b + .5)},.0015));
gp=max(gp,step(o.x,-.5)*side*ln(rb(vec2(o.z+${fl(d.b + .14)},o.y-.88),vec2(.075,.055),.03),.0015));
gp=max(gp,step(1.4,o.z)*ln(${head}(vec2(ax,o.y)),.0025));gp=max(gp,step(o.z,-1.5)*ln(sTail(${one(d.tail)}),.002));}`;
  return { cut, gap, sdf: F.join(''), head: `if(${head}(vec2(ax,o.y))>0.)discard;`, tail: `if(sTail(${one(d.tail)})>0.)discard;` };
}

// Wand vom Rand einer Öffnung nach innen, dahinter eine Rückwand
function pocket(put, faceZ, key, back, outline, dir, depth, mirror = true, shrink = .96) {
  const p = dense(outline, 3), cx = p.reduce((s, q) => s + q[0], 0) / p.length, cy = p.reduce((s, q) => s + q[1], 0) / p.length, n = p.length;
  for (const m of mirror ? [1, -1] : [1]) {
    const at = (i, v) => { const q = p[i % n], z = faceZ(q[0], q[1], dir, .001), k = 1 + (shrink - 1) * v; return [m * (cx + (q[0] - cx) * k), cy + (q[1] - cy) * k, z - dir * depth * v]; };
    put(key, surf(n, 2, (u, v) => at(Math.round(u * n), v)));
    if (back) { const idx = THREE.ShapeUtils.triangulateShape(p.map(q => new THREE.Vector2(...q)), []), pos = []; for (const t of idx) for (const i of t) pos.push(...at(i, .98)); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(pos.flatMap((_, i) => i % 3 ? [] : [pos[i] * 12, pos[i + 1] * 12]), 2)); g.computeVertexNormals(); put(back, g); }
  }
}
// Aufgelegte Fläche über einer Öffnung (Gläser); der Shader schneidet sie zu
const cover = (faceZ, o, dir, off, mirror = true) => { const x0 = Math.min(...o.map(q => q[0])) - .01, x1 = Math.max(...o.map(q => q[0])) + .01, y0 = Math.min(...o.map(q => q[1])) - .01, y1 = Math.max(...o.map(q => q[1])) + .01; return (mirror ? [1, -1] : [1]).map(m => surf(40, 12, (u, v) => { const x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * v; return [m * x, y, faceZ(x, y, dir, off)]; })); };


// ---------- Karosserie und Anbauteile eines Autos
function build(d) {
  const S = shape(d), { C, Z1, TOP, a, b, halfW, bz, topY, skinP, CS, cabP, faceZ } = S, put = bag(), F = (x, y, o = 0) => faceZ(x, y, 1, 0) - o, B = (x, y, o = 0) => faceZ(x, y, -1, 0) + o, sides = [1, -1];
  { const nz = 240, na = 96, w = na + 1, pos = [], idx = [];
    for (let i = 0; i <= nz; i++) for (let j = 0; j <= na; j++) pos.push(...skinP(i / nz * 2 - 1, j / na, .3)); for (let i = 0; i < nz; i++) for (let j = 0; j < na; j++) { const a = i * w + j, b = a + w; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    for (const e of [0, nz]) { const cy = (.15 + tab(TOP, e ? Z1 : -Z1)) / 2; let prev = e * w; for (const r of [.985, .95, .8, .4, 0]) { const base = pos.length / 3; for (let j = 0; j <= na; j++) { const k = (e * w + j) * 3; pos.push(pos[k] * r, cy + (pos[k + 1] - cy) * r, pos[k + 2]); } for (let j = 0; j <= na; j++) { const a = prev + j, b = base + j, c = prev + (j + 1) % w, d = base + (j + 1) % w; e ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c); } prev = base; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); put('paint', g); }
  // Radhäuser: umgelegte Kante und Innenschale
  for (const c of [a, -b]) for (const m of sides) {
    const arc = u => { const a = -.5 + (Math.PI + 1) * u; return [c + Math.cos(a) * .398, .34 + Math.sin(a) * .398]; };
    put('gloss', surf(48, 2, (u, v) => { const [z, y] = arc(u), Y = Math.max(.15, y); return [m * (halfW(z, Y) + .003 - .05 * v), Y, z]; })); put('dark', surf(30, 1, (u, v) => { const [z, y] = arc(u); return [m * (halfW(z, Math.max(.15, y)) - .045 - .36 * v), Math.max(.15, y), z]; }));
    put('dark', new THREE.CircleGeometry(.4, 30), mat(m * .5, .34, c, 0, m * Math.PI / 2));
  }
  front(d, S, put, F, sides); rear(d, S, put, B, sides);
  // ---------- Seiten
  const dr = d.door[6][0], df = d.door[2][0];
  for (const m of sides) {
    put('gloss', surf(44, 8, (u, v) => { const z = -b + .44 + (a + b - .88) * u, q = v * Math.PI; return [m * (halfW(z, .2) - .03 + .06 * Math.sin(q) ** .6), .165 + .035 * Math.cos(q), z]; })); // Schweller mit Winglet
    put('carbon', surf(6, 1, (u, v) => { const z = -b + .47 + .16 * u; return [m * (halfW(z, .2) + .015), .19 + (.1 - .07 * u) * v, z]; }, (u, v) => [u * 5, v * 3]));
    put('acc', surf(40, 1, (u, v) => { const z = -b + .48 + (a + b - .98) * u, y = .228 + .012 * v; return [m * (halfW(z, y) + .004), y, z]; }));
    put('dark', surf(14, 6, (u, v) => { const z = dr + .09 + .2 * u, y = .815 + .034 * v; return [m * (halfW(z, y) + .0025), y, z]; })); // Griffmulde
    put('paint2', surf(18, 8, (u, v) => { const z = dr + .08 + .23 * u, q = v * Math.PI, y = .838; return [m * (halfW(z, y) + .004 + .02 * Math.sin(q) * Math.sin(u * Math.PI) ** .35), y + .012 * Math.cos(q), z]; }));
    if (d.gill) { put('gloss', surf(10, 6, (u, v) => { const y = .57 + .17 * v, z = df + .075 + .02 * (1 - v) + (.03 + .055 * v) * u; return [m * (halfW(z, y) + .004 + .009 * Math.sin(u * Math.PI)), y, z]; })); put('chrome', surf(10, 1, (u, v) => { const y = .655 + .008 * v, z = df + .085 + .075 * u; return [m * (halfW(z, y) + .015), y, z]; })); } // Kieme
    if (d.vents) { // Lamellen auf dem Kotflügel, Lufteinlass vor dem Hinterrad
      for (let k = 0; k < 6; k++) put('gloss', surf(1, 10, (u, v) => { const x = .62 + .2 * v, z = a + .17 - k * .062 - u * .05; return [m * x, topY(x, z) + .004 + .016 * u, z]; }));
      put('dark', surf(1, 12, (u, v) => { const y = .5 + .22 * v, z = -b + .5 + .045 * u + .03 * v; return [m * (halfW(z, y) + .004), y, z]; })); put('paint2', surf(8, 12, (u, v) => { const y = .49 + .24 * v, z = -b + .39 + .115 * u + .03 * v; return [m * (halfW(z, y) + .004 + .03 * u * u * Math.sin(v * Math.PI) ** .5), y, z]; })); }
    // Außenspiegel: Doppelsteg, Gehäuse mit Glas, Blinker
    const my = C.belt + .122, mz = C.f - .42; put('paint2', rb(.2, .12, .15, .05, 5), mat(m * .985, my, mz, 0, m * .12)); put('gloss', rb(.19, .035, .13, .016, 4), mat(m * .985, my - .055, mz, 0, m * .12)); put('mirr', rb(.165, .088, .01, .004), mat(m * .983, my, mz - .073, 0, m * .12)); for (const k of [0, 1]) put('gloss', rb(.14, .012, .05, .005), mat(m * (.84 + .01 * k), my - .045 - .024 * k, mz + .02 + .01 * k, 0, 0, m * (.15 + .15 * k))); put('lampE2', rb(.09, .006, .012, .002), mat(m * 1.0, my - .005, mz + .076, 0, m * .12));
    // Fensterrahmen, B-Säule, Gummilippe
    const T = m > 0 ? t => t : t => 1 - t, zr = C.pillar ?? C.roof[0], L = C.f - .17 - (zr - .15); put('gloss', tube(Array.from({ length: 24 }, (_, i) => cabP(zr - .15 + L * i / 23, T(.02), .006)), .008, 60, 6)); put('gloss', surf(2, 14, (u, v) => cabP(dr - .0 + .075 * u - .06 * v, T(CS * v), .004))); put('gloss', tube(Array.from({ length: 24 }, (_, i) => cabP(zr - .1 + (L - .1) * i / 23, T(CS - .038), .01)), .006, 60, 6));
  }
  // ---------- Dach und Scheiben
  const [r0, r1] = [C.roof[0], C.roof[1]], zp = C.pillar ?? r0;
  put('carbon', surf(44, 34, (u, v) => { const t = CS + .035 + (1 - 2 * CS - .07) * v, p = cabP(r0 + (r1 - r0) * u, t, .009); p[1] -= .014 * Math.exp(-(((v - .5) / .13) ** 2)) * sm(u * 6) * sm((1 - u) * 6); return p; }, (u, v) => [v * 26, u * 26])); // Doppelwölbung
  for (const k of [0, 1]) { const T = k ? t => 1 - t : t => t; put('paint2', surf(64, 8, (u, v) => cabP(C.r + .01 + (C.f - C.r - .04) * u, T(CS - .035 + .075 * v), .012))); put('paint2', surf(24, 16, (u, v) => { const e = v < .25 ? zp - .02 - .4 * v : zp - .12 + (v - .25) * .16; return cabP(C.r + .01 + (e - C.r - .01) * u, T(CS * v), .011); })); }
  for (const [z, w] of [[r1 - .03, .07], [r0 - .07, .08]]) put('paint2', surf(8, 24, (u, v) => cabP(z + w * u, CS + .02 + (1 - 2 * CS - .04) * v, .008)));
  put('gloss', surf(6, 24, (u, v) => cabP(r1 + .04 + .11 * u, CS + .03 + (1 - 2 * CS - .06) * v, .003))); // Blendstreifen
  for (const v of [-1, 1]) put('gloss', tube(Array.from({ length: 20 }, (_, i) => cabP(v < 0 ? C.f - .012 : zp - .3, CS + .02 + (1 - 2 * CS - .04) * i / 19, .004)), .006, 40, 6));
  put('glass', surf(80, 64, (u, t) => cabP(C.r + (C.f - C.r) * u, t)));
  if (!C.fast) put('gloss', surf(10, 8, (u, v) => { const w = 1 - v; return [(.03 - .06 * u) * w, tab(C.TOP, r0 + .14 - .16 * v) + .06 * Math.sin(Math.min(1, v * 1.4) * Math.PI) * (1 - u * u * .1), r0 + .2 - .2 * v]; })); // Antenne
  else { // Motorhaube im Heck: lackierter Deckel mit Lamellen
    put('paint2', surf(24, 30, (u, v) => cabP(C.r + (zp - .42 - C.r) * u, CS + .01 + (1 - 2 * CS - .02) * v, .01))); for (let k = 0; k < 7; k++) put('gloss', surf(1, 12, (u, v) => { const p = cabP(-1.93 + k * .038 + .03 * u, .36 + .28 * v, .012 + .012 * u); return p; }));
    for (const m of sides) put('gloss', surf(1, 10, (u, v) => { const x = .2 + .22 * v; return [m * x, tab(C.TOP, r1 - .1 - .05 * u) - .03 * x + .005 + .03 * u, r1 - .1 - .05 * u]; })); }
  for (const [x, l] of [[.42, .62], [-.16, .52]]) { const y = C.belt + .1; put('dark', rb(l, .012, .018, .004), mat(x - l * .35, y, C.f - .095, -.5, 0, .02)); put('dark', rb(l * .95, .018, .006, .002), mat(x - l * .35, y - .008, C.f - .09, -.5, 0, .02)); put('gloss', new THREE.CylinderGeometry(.014, .016, .03, 12), mat(x, y - .012, C.f - .075)); }
  put('dark', surf(30, 3, (u, v) => { const x = (u * 2 - 1) * .7, z = C.f - .09 + .14 * v - x * x * .09; return [x, topY(x, z) + .006, z]; }));
  // Haubenauslässe, Schnellverschlüsse
  if (!d.vents) for (const m of sides) { put('dark', surf(10, 1, (u, v) => { const x = .3 + .16 * u, z = 1.32 + .035 * u + .06 * v; return [m * x, topY(x, z) + .003, z]; })); for (let k = 0; k < 3; k++) put('gloss', surf(10, 1, (u, v) => { const x = .3 + .16 * u, z = 1.325 + .02 * k + .035 * u + .013 * v; return [m * x, topY(x, z) + .004 + .008 * (1 - v), z]; })); }
  for (const m of sides) { const z = d.hood[2][1] + .25, x = .5; put('chrome', new THREE.CylinderGeometry(.013, .013, .006, 16), mat(m * x, topY(x, z) + .004, z, .1)); put('dark', new THREE.CylinderGeometry(.005, .005, .008, 8), mat(m * x, topY(x, z) + .005, z, .1)); }
  interior(put, { dy: Math.max(...C.TOP.map(e => e[1])) - 1.402, dz: C.fast ? .06 : 0 });
  put('dark', rb(1.3, .22, 2 * Z1 - .8, .03), mat(0, .27, 0));
  if (d.wing) wing(d, S, put, sides);
  // Plaketten
  if (d.badge !== 'star') { const z = Z1 - (d.badge === 'crest' ? .16 : .09); put('badge', new THREE.CircleGeometry(.044, 32), mat(0, topY(0, z) + .007, z, -Math.PI / 2 + Math.atan2(topY(0, z - .03) - topY(0, z + .03), .06))); }
  if (!d.wing) { const y = TOP[0][1] - .045; put('badge', new THREE.CircleGeometry(.043, 28), mat(0, y, faceZ(0, y, -1, .006), 0, Math.PI)); }
  { const y = d.wing ? .665 : (d.tail.p.v[0][1] + d.tail.p.v[3][1]) / 2 - .11, x = d.wing ? 0 : -.55; put('text', new THREE.PlaneGeometry(d.wing ? .42 : .21, .07), mat(x, y, faceZ(x, y, -1, .008), 0, Math.PI)); }
  return { geo: put.done(), S };
}
function front(d, S, put, F, sides) {
  const { faceZ, Z1 } = S, g = d.grille;
  if (g) pocket(put, faceZ, 'gloss', 'mesh', g.p.o, 1, .08, !g.one); for (const e of d.air) pocket(put, faceZ, 'gloss', 'mesh', e.p.o, 1, e.d, !e.one); pocket(put, faceZ, 'dark', 'dark', d.head.p.o, 1, .11, true, .93);
  // Rahmen um eine Öffnung und waagrechte Lamellen darin
  const frame = (o, r, k = 'gloss', m = 1) => put(k, tube([...o, o[0]].map(([x, y]) => [m * x, y, faceZ(x, y, 1, .002)]), r, o.length * 3, 6)), span = (o, y) => { const c = []; o.forEach(([x, h], i) => { const [X, H] = o[(i + 1) % o.length]; if ((h > y) !== (H > y)) c.push(x + (X - x) * (y - h) / (H - h)); }); return c.length > 1 ? [Math.min(...c), Math.max(...c)] : null; };
  const slats = (o, n, m, depth = .035) => { const ys = o.map(p => p[1]), lo = Math.min(...ys), hi = Math.max(...ys); for (let k = 1; k <= n; k++) { const y = lo + (hi - lo) * k / (n + 1), s = span(o, y); if (s) put('gloss', surf(14, 4, (u, v) => { const x = s[0] + .004 + (s[1] - s[0] - .008) * u, q = v * 2 * Math.PI; return [m * x, y + .0065 * Math.cos(q), F(x, y, .012) - depth * .5 + depth * .5 * Math.sin(q)]; })); } };
  if (g?.kind === 'kidney') for (const m of sides) { frame(g.p.o, .0075, 'gloss', m); slats(g.p.o, d.id === 'm4' ? 9 : 7, m); }
  if (g?.kind === 'bars') { const o = g.p.o, ys = x => { const c = []; o.forEach(([a, h], i) => { const [A, H] = o[(i + 1) % o.length]; if ((a > x) !== (A > x)) c.push(h + (H - h) * (x - a) / (A - a)); }); return [Math.min(...c), Math.max(...c)]; };
    frame(o, .009, 'chrome'); for (let k = -7; k <= 7; k++) { const x = k * .05, [y0, y1] = ys(x + 1e-4); put('chrome', surf(14, 8, (u, v) => { const y = y0 + (y1 - y0) * u, q = v * 2 * Math.PI; return [x + .0085 * Math.cos(q), y, F(x, y, .012) + .012 * Math.sin(q)]; })); }
    const cy = .605, z = F(0, cy) + .012; put('gloss', new THREE.CylinderGeometry(.1, .1, .02, 48).rotateX(Math.PI / 2), mat(0, cy, z - .008)); put('badge', new THREE.CircleGeometry(.096, 48), mat(0, cy, z + .004)); put('chrome', new THREE.TorusGeometry(.098, .005, 8, 48), mat(0, cy, z)); }
  for (const e of d.air) for (const m of e.one ? [1] : sides) { slats(e.p.o, e.one ? 3 : 2, m, .05); frame(e.p.o, .004, 'gloss', m); }
  put('gloss', rb(.13, .06, .03, .01), mat(0, .3, F(0, .3, .03))); // Radarsensor
  put('refl', new THREE.TorusGeometry(.022, .006, 8, 24), mat(-.32, .27, F(.32, .27, -.02), 0, .5)); // Abschleppöse
  // Frontsplitter auf Stützen, Flügelchen an den Ecken
  put('carbon', surf(70, 8, (u, v) => { const x = (u * 2 - 1) * .86, z = F(Math.abs(x), .2), q = v * Math.PI; return [x * (1 + .012 * Math.sin(q)), .148 + .014 * Math.cos(q), z - .08 + (d.wing ? .14 : .115) * Math.sin(q) ** .5]; }, (u, v) => [u * 30, v * 4]));
  for (const m of sides) { put('chrome', tube([[m * .34, .16, F(.34, .2, -.02)], [m * .34, .27, F(.34, .27, .01)]], .005, 4, 6)); for (const y of [.33, .43]) put('carbon', surf(10, 2, (u, v) => { const z = Z1 - .34 - .2 * u, x = S.halfW(z, y); return [m * (x - .004 + .06 * v * (1 - .5 * u)), y + .05 * u - .012 * v, z]; }, (u, v) => [u * 6, v * 2])); }
  // ---------- Scheinwerfer
  const h = d.head, lamp = (m, x, y, r, back = .05) => { // Projektor: Ring, Reflektor, gewölbte Linse
    const z = F(x, y, back), M = mat(m * x, y, z, 0, m * .22); put('chrome', lathe([[r * .62, -.05], [r * .95, -.01], [r * 1.02, .012], [r * 1.12, .014], [r * 1.16, .002], [r * 1.16, -.05]], 36).rotateX(Math.PI / 2), M); put('lens2', new THREE.SphereGeometry(r * .93, 24, 12, 0, 2 * Math.PI, 0, 1.15).rotateX(Math.PI / 2).scale(1, 1, .55), M); put('lampE', new THREE.CircleGeometry(r * .55, 20), M.clone().multiply(mat(0, 0, -.012))); for (let k = 0; k < 18; k++) { const q = k / 18 * 6.2832; put('gloss', rb(.003, .012, .03, .001, 1), M.clone().multiply(mat(Math.sin(q) * r * 1.18, Math.cos(q) * r * 1.18, -.02, 0, 0, -q))); } };
  for (const m of sides) {
    if (h.kind === 'bmw' || h.kind === 'slim') for (const x of h.x) { const [y1, y0] = h.y, w = h.w, Y = (y0 + y1) / 2, k = h.kind === 'slim' ? .07 : .02, up = (x - h.x[0]) * k * 4;
      put('lampE', tube([[m * x, y1 + up, F(x, y1 + up, .028)], [m * x, y0 + .012 + up, F(x, y0 + up, .028)], [m * (x + .014), y0 + up, F(x, y0 + up, .028)], [m * (x + w), y0 + up + w * k, F(x + w, y0 + up, .028)]], .0055, 30, 6)); lamp(m, x + w * .52, Y + .008 + up, (y1 - y0) * (h.kind === 'slim' ? .36 : .33)); put('gloss', rb(w * .9, .004, .05, .001), mat(m * (x + w * .55), y1 + up + .004, F(x + w / 2, Y, .055), 0, m * .22)); }
    if (h.kind === 'brow') { const o = h.p.o, y = x => { let t = 0; o.forEach(([a, p], i) => { const [A, q] = o[(i + 1) % o.length]; if ((a > x) !== (A > x)) t = Math.max(t, p + (q - p) * (x - a) / (A - a)); }); return t; }; put('lampE', tube(Array.from({ length: 12 }, (_, i) => { const x = .5 + .355 * i / 11, Y = y(x) - .016; return [m * x, Y, F(x, Y, .02)]; }), .006, 50, 6)); lamp(m, .595, .69, .036); lamp(m, .725, .712, .04); for (let k = 0; k < 5; k++) put('lampE2', rb(.03, .004, .006, .001), mat(m * (.55 + k * .05), .645 + k * .006, F(.55 + k * .05, .65, .03), 0, m * .3)); }
    if (h.kind === 'round') { const [x, y] = h.c; lamp(m, x, y, .034, .05); for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const X = x + i * .062, Y = y + j * .052, z = F(X, Y, .035); put('lampE', new THREE.CircleGeometry(.017, 20), mat(m * X, Y, z, 0, m * .35)); put('chrome', new THREE.TorusGeometry(.021, .004, 8, 24), mat(m * X, Y, z, 0, m * .35)); } put('chrome', tube([...h.p.o, h.p.o[0]].map(([X, Y]) => [m * X, Y, F(X, Y, .004)]), .004, 80, 6));
      put('lampE', tube([[m * .52, .415, F(.52, .415, -.004)], [m * .8, .45, F(.8, .45, -.004)]], .006, 20, 6)); } // Tagfahrlicht über dem Einlass
  }
  if (d.vents) for (const m of sides) { // große Auslässe in der Fronthaube
    put('dark', surf(12, 8, (u, v) => { const x = .07 + .33 * u, z = 1.42 + .22 * v - .1 * u; return [m * x, S.topY(x, z) + .003, z]; })); put('carbon', surf(12, 5, (u, v) => { const x = .06 + .35 * u, z = 1.62 + .06 * v - .1 * u; return [m * x, S.topY(x, z) + .004 + .03 * (1 - v) ** 2, z]; }, (u, v) => [u * 10, v * 2])); for (let k = 1; k < 4; k++) put('gloss', surf(1, 6, (u, v) => { const x = .07 + .33 * k / 4, z = 1.44 + .19 * v - .1 * k / 4; return [m * x, S.topY(x, z) + .003 + .022 * u * v, z]; })); }
}
function rear(d, S, put, B, sides) {
  const { faceZ, Z1, TOP } = S, t = d.tail, zB = -Z1;
  pocket(put, faceZ, 'dark', 'tailBack', t.p.o, -1, .06, !t.one, .97); pocket(put, faceZ, 'dark', 'dark', d.diff.o, -1, .13, false, .97); pocket(put, faceZ, 'gloss', 'gloss', rbox(0, d.plateY, .285, .073, .02), -1, .018, false, .98);
  const line = (p, r = .0065) => { for (const m of sides) put('tailE', tube(p.map(([x, y]) => [m * x, y, B(x, y, .02)]), r, 40, 6)); }, xs = t.p.o.map(p => p[0]), ys = t.p.o.map(p => p[1]), y0 = Math.min(...ys), y1 = Math.max(...ys), x1 = Math.max(...xs), x0 = t.one ? 0 : Math.min(...xs);
  if (t.kind === 'L') { for (const o of [0, .013, .028]) line([[x0 + .03, y1 - .05 - o], [.7, y1 - .042 - o], [x1 - .045 - o, y1 - .036 - o], [x1 - .025 - o, y1 - .062], [x1 - .027 - o, y0 + .02 + o * .3]], .0045); for (let k = 0; k < 6; k++) for (const m of sides) put('refl', rb(.018, .012, .012, .003), mat(m * (.74 + k * .02), y0 + .035, B(.74 + k * .02, y0 + .035, .03))); }
  if (t.kind === 'bar') { line([[.45, .87], [.8, .885], [.862, .86], [.862, .8]], .006); line([[.47, .82], [.77, .815]], .005); for (let k = 0; k < 9; k++) for (const m of sides) put('tailE', rb(.022, .02, .008, .003), mat(m * (.48 + k * .036), .846, B(.48 + k * .036, .846, .028))); }
  if (t.kind === 'strip') { put('tailE', tube(Array.from({ length: 40 }, (_, i) => { const x = -.86 + 1.72 * i / 39; return [x, .787, B(Math.abs(x), .787, .012)]; }), .0065, 120, 6)); for (const m of sides) for (let k = 0; k < 4; k++) put('tailE', rb(.045, .009, .01, .003), mat(m * (.66 + k * .055), .77, B(.66 + k * .055, .77, .02), 0, -m * .3)); }
  // Auspuff: runde Rohre, beim C63 flache Doppelrohre
  for (const m of sides) for (const [x, y] of d.exhaust) { const z = B(Math.min(x, .5), .45) - .035, M = mat(m * x, y, z, Math.PI / 2), q = d.tip === 'quad' ? M.multiply(new THREE.Matrix4().makeScale(1.05, 1, .8)) : M; put('chrome', lathe([[.044, -.0], [.049, -.003], [.053, .002], [.054, .008], [.054, .16], [.0445, .16], [.044, 0]], 36), q); put('steel', lathe([[.043, .01], [.043, .09]], 28), q); put('dark', new THREE.CircleGeometry(.043, 24).rotateX(Math.PI / 2), q.clone().multiply(mat(0, .085, 0))); }
  for (const x of d.fins) for (const m of sides) put('carbon', rb(.01, .15, .26, .003), mat(m * x, .215, zB + .05)); put('carbon', rb(1.15, .012, .2, .005), mat(0, .16, zB + .06));
  for (const m of sides) { put('dark', surf(1, 12, (u, v) => { const y = .36 + .26 * v, z = zB + .3 + .035 * u - .05 * v; return [m * (S.halfW(z, y) + .004), y, z]; })); put('gloss', surf(8, 12, (u, v) => { const y = .35 + .28 * v, z = zB + .335 + .03 * u - .05 * v; return [m * (S.halfW(z, y) + .003 + .014 * Math.sin(u * Math.PI)), y, z]; })); } // Entlüftung hinter dem Rad
  for (const m of sides) put('refl', rb(.035, .15, .02, .006), mat(m * .79, .5, B(.79, .5, -.004), 0, -m * .7));
  put('tailE', rb(.02, .05, .012, .004), mat(0, .25, zB - .0)); put('refl', new THREE.TorusGeometry(.022, .006, 8, 24), mat(.5, d.plateY - .16, B(.5, d.plateY - .16, -.02), 0, .3)); // Regenlicht, Öse
  for (const m of sides) for (const x of [.14, .3]) put('lampE2', rb(.03, .008, .008, .002), mat(m * x, d.plateY + .068, B(x, d.plateY, .004))); for (const x of [.3, .62]) for (const m of sides) put('dark', new THREE.CylinderGeometry(.011, .011, .006, 16).rotateX(Math.PI / 2), mat(m * x, .46, B(x, .46, 0), 0, -m * .25)); // Kennzeichenlicht, Sensoren
  if (d.lip) put(d.id === 'm4' ? 'carbon' : 'gloss', surf(60, 8, (u, v) => { const x = (u * 2 - 1) * .7, k = 1 - (u * 2 - 1) ** 6; return [x, S.topY(x, zB + .12) - .008 + d.lip * k * v ** 2, zB + .23 - .16 * v + .05 * x * x]; }, (u, v) => [u * 24, v * 4])); // Abrisskante
}
// Heckflügel mit Schwanenhals-Stützen und verstellbarem Oberteil
function wing(d, S, put, sides) {
  const foil = (y, z, c, th, tilt, w) => surf(50, 20, (u, v) => { const q = v * 2 * Math.PI, s = (1 - Math.cos(q)) / 2, t = Math.sin(q) * th * (1 - s) ** .5 * 1.4 - .1 * c * Math.sin(s * Math.PI), X = z + c / 2 - c * s; return [(u * 2 - 1) * w, y + t + (s - .5) * c * tilt, X]; }, (u, v) => [u * 40, v * 8]);
  put('carbon', foil(1.27, -2.1, .3, .017, .16, .86)); put('carbon', foil(1.335, -2.31, .13, .009, .42, .86));
  for (const m of sides) { put('carbon', rb(.012, .24, .46, .005), mat(m * .865, 1.26, -2.17)); put('acc', rb(.014, .02, .44, .004), mat(m * .866, 1.37, -2.17));
    const p = [[.99, -1.93], [1.14, -1.86], [1.3, -1.9], [1.355, -2.0], [1.31, -2.08]]; for (const o of [-.007, .007]) put('gloss', surf(30, 1, (u, v) => { const c = new THREE.SplineCurve(p.map(q => new THREE.Vector2(q[1], q[0]))), t = c.getPoint(u), n = c.getTangent(u); const w = (v * 2 - 1) * (.055 - .03 * u); return [m * .42 + o, t.y - n.x * w, t.x + n.y * w]; })); put('gloss', tube(p.map(([y, z]) => [m * .42, y, z]), .012, 30, 8)); }
}

// ---------- Zeichen und Schriftzüge
const badgeTex = d => paper(.1, 0, .1, 1280, g => emblem(g, d.badge, .05, .05, .049));
const tagTex = d => paper(d.wing ? .42 : .21, 0, .07, 1800, g => { g.font = `${d.badge === 'bmw' ? 'italic ' : ''}800 .062px Saira, Arial`; g.textBaseline = 'middle'; g.fillStyle = '#e9ecef'; const w = d.wing ? .42 : .21; if (d.badge === 'bmw') { ['#4aa3df', '#1d3f8f', '#d3202a'].forEach((c, i) => { g.fillStyle = c; poly(g, [[.018 + i * .018, .06], [.033 + i * .018, .06], [.05 + i * .018, .012], [.035 + i * .018, .012]]); g.fill(); }); g.fillStyle = '#e9ecef'; g.fillText(d.tag, .095, .038, .11); } else { g.textAlign = 'center'; g.fillText(d.tag, w / 2, .038, w - .01); } });
const kits = {};
// Gemeinsame Geometrie und Materialien einer Bauart, beim ersten Bedarf gebaut
function kit(d) {
  if (kits[d.id]) return kits[d.id]; const { geo, S } = build(d), c = cuts(d), M = (color, rough, metal, o) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, side: THREE.DoubleSide, ...o });
  geo.lens = join(cover(S.faceZ, d.head.p.o, 1, .002)); geo.tailLens = join(cover(S.faceZ, d.tail.p.o, -1, .002, !d.tail.one));
  const badge = M(0xffffff, .25, .1, { map: badgeTex(d), alphaTest: .4 }), glassy = (color, op, base, key, cut) => skin(M(color, .04, 0, { transparent: true, opacity: op, depthWrite: false }), key + d.id, { base, strength: '1.', cut, sdf: c.sdf, glass: true });
  return kits[d.id] = { geo, c, wheel: wheelParts(d.rim), cal: caliper(), mats: { ...shared(), badge, text: M(0xffffff, .25, .3, { map: tagTex(d), transparent: true, polygonOffset: true, polygonOffsetFactor: -1 }), rim: skin(M(d.rimCol, .24, .95), 'rim', { base: '.25', strength: '.6' }), lens: glassy(0xcfdbe6, .1, '.05', 'lens', c.head), tailLens: glassy(0x5c0508, .5, '.05', 'tlens', c.tail) } };
}
const join = l => { const p = bag(); for (const g of l) p('x', g); return p.done().x; };
export const glossy = color => { const m = new THREE.MeshPhysicalMaterial({ roughness: .34, metalness: .42, clearcoat: 1, clearcoatRoughness: .03, side: THREE.DoubleSide }); m.color = color; return m; };
// Farbige Materialien hängen an den Farben des Fernmodells, damit Umlackieren beide trifft
export function livery(view) {
  const tailE = new THREE.MeshStandardMaterial({ color: 0x3a0406, emissive: 0xff1408, emissiveIntensity: 1, roughness: .4 }), helmet = skin(new THREE.MeshPhysicalMaterial({ roughness: .3, clearcoat: 1 }), 'helmet', { base: '.05', strength: '.6' }); helmet.color = view.acc.color;
  return { paint2: skin(glossy(view.paint.color), 'paint2', { base: '.05', strength: '.9' }), acc: view.acc, cal: view.acc, tailE, helmet };
}
// Netze ans Auto hängen: Karosserie an die Hülle, Räder an die Drehachsen
export function mount(view, geo, wheel, cal, M, back = null) {
  const list = [], glassy = { glass: 3, lens: 2, tailLens: 2, lens2: 2 }, mesh = (g, m, k) => { const o = new THREE.Mesh(g, m); o.receiveShadow = true; if (glassy[k]) o.renderOrder = glassy[k]; return o; };
  for (const k in geo) { const o = mesh(geo[k], M[k], k); view.shell.add(o); list.push(o); }
  view.wheels.forEach((w, i) => { const m = i % 2 ? -1 : 1, g = new THREE.Group(), c = new THREE.Group(); g.scale.x = c.scale.x = m; const W = i > 1 && back ? back.wheel : wheel, C = i > 1 && back ? back.cal : cal; for (const k in W) g.add(mesh(W[k], M[k])); for (const k in C) c.add(mesh(C[k], M[k])); if (i < 2 && !back) c.rotation.x = Math.PI; w.sp.add(g); w.st.add(c); list.push(g, c); });
  return list;
}
// Detailmodell für ein Auto aufbauen
export function makeHi(view, d, plateM) {
  const K = kit(d), L = livery(view), M = { ...K.mats, ...L, paint: skin(glossy(view.paint.color), 'paint' + d.id, { base: '.05', strength: '.9', cut: K.c.cut, gap: K.c.gap, sdf: K.c.sdf, wear: view.wear }) }, list = mount(view, K.geo, K.wheel, K.cal, M);
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(.52, .11), plateM); pl.position.set(0, d.plateY, -d.Z1 + .008); pl.rotation.y = Math.PI; view.shell.add(pl); list.push(pl);
  return { list, tailE: L.tailE };
}
