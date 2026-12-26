// BMW M2 aus der Nähe: ausgeschnittene Öffnungen mit echter Tiefe, Scheinwerfer, Niere, Innenraum mit Fahrer, Räder mit Bremsen.
// Ausschnitte und Fugen rechnet der Lack-Shader aus Abstandsfunktionen, deshalb bleiben sie in jeder Entfernung scharf.
import * as THREE from '../vendor/three.module.js';
import { SPEC } from './physics.js';
import { U, BEADS } from './gfx.js';
import { tab, Z1, TOP, WID, CTOP, pw, cl, sm, lowW, shoulder, halfW, bz, surf, CS, sideX, cabP, faceZ, paper, roundel, joinGeo } from './carshape.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- Umrisse der Öffnungen, gespiegelt über |x|: Front (x, y), Heck (x, y)
const rbox = (x, y, w, h, r) => { const p = []; for (const [cx, cy, a] of [[x + w - r, y + h - r, 0], [x - w + r, y + h - r, 1], [x - w + r, y - h + r, 2], [x + w - r, y - h + r, 3]]) for (let i = 0; i <= 4; i++) { const b = (a + i / 4) * Math.PI / 2; p.push([cx + Math.cos(b) * r, cy + Math.sin(b) * r]); } return p; };
const KID = [[.022, .7], [.045, .722], [.33, .722], [.362, .69], [.362, .52], [.33, .487], [.06, .487], [.022, .515]];
const MID = [[-.4, .425], [.4, .425], [.425, .4], [.445, .235], [.42, .215], [-.42, .215], [-.445, .235], [-.425, .4]];
const AIR = [[.525, .455], [.545, .475], [.8, .5], [.825, .48], [.84, .275], [.815, .25], [.575, .225], [.55, .245]];
const HEAD = [[.435, .7], [.46, .717], [.84, .742], [.875, .725], [.885, .63], [.8, .592], [.46, .6], [.437, .618]];
const TAIL = [[.4, .905], [.86, .925], [.89, .905], [.89, .78], [.72, .772], [.68, .812], [.42, .826], [.4, .84]];
const DIFF = [[-.6, .395], [.6, .395], [.69, .33], [.8, .32], [.8, .1], [-.8, .1], [-.8, .32], [-.69, .33]];
const fl = v => { const s = v.toFixed(4); return s; }, glPoly = (n, p) => `float ${n}(vec2 p){const vec2 v[${p.length}]=vec2[${p.length}](${p.map(q => `vec2(${fl(q[0])},${fl(q[1])})`).join(',')});float d=dot(p-v[0],p-v[0]),s=1.;for(int i=0,j=${p.length - 1};i<${p.length};j=i,i++){vec2 e=v[j]-v[i],w=p-v[i],b=w-e*clamp(dot(w,e)/dot(e,e),0.,1.);d=min(d,dot(b,b));bvec3 c=bvec3(p.y>=v[i].y,p.y<v[j].y,e.x*w.y>e.y*w.x);if(all(c)||all(not(c)))s=-s;}return s*sqrt(d);}`;
const DOOR = [[.66, 1.3], [.745, .72], [.725, .36], [.7, .325], [-.4, .325], [-.44, .36], [-.55, .62], [-.585, 1.3]], HOOD = [[-.3, .9], [.755, .9], [.745, 1.6], [.65, 2.0], [.44, 2.13], [-.3, 2.165]], BOOT = [[-.3, .63], [.5, .63], [.6, .72], [.6, 1.4], [-.3, 1.4]];
const SDF = glPoly('sKid', KID) + glPoly('sMid', MID) + glPoly('sAir', AIR) + glPoly('sHead', HEAD) + glPoly('sTail', TAIL) + glPoly('sDiff', DIFF) + glPoly('sDoor', DOOR) + glPoly('sHood', HOOD) + glPoly('sBoot', BOOT) + 'float rb(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}float ln(float d,float w){d=abs(d);return 1.-smoothstep(w,w+fwidth(d)*1.3+.0004,d);}';
// Umgebung im Lack wie in gfx.reflective, dazu Ausschnitte (cut) und Fugen (gap)
function skin(m, key, { base, strength, cut = '', gap = '', glass = false }) {
  m.customProgramCacheKey = () => 'm2-' + key;
  m.onBeforeCompile = s => { s.uniforms.uCube = U.uCube; s.uniforms.uCubeOn = U.uCubeOn; s.uniforms.uWet = U.uWet; s.uniforms.uFine = U.uFine;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP,vWN,vO,vON;').replace('#include <project_vertex>', '#include <project_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;vWN=mat3(modelMatrix)*objectNormal;vO=transformed;vON=objectNormal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP,vWN,vO,vON;uniform samplerCube uCube;uniform float uCubeOn,uWet,uFine;${BEADS}${cut || gap ? SDF : ''}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\nvec3 o=vO;float ax=abs(o.x),gp=0.;${cut}`)
      // „Ultra“: nur die scharfe Spiegelung zählt, die unscharfe Umgebung würde den Lack ausbleichen
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n{float pk=1.-.6*uFine*step(.5,uCubeOn);reflectedLight.indirectSpecular*=pk;\n#ifdef USE_CLEARCOAT\nclearcoatSpecularIndirect*=pk;\n#endif\n}')
      .replace('#include <opaque_fragment>', `${gap}{vec3 V=normalize(vWP-cameraPosition),n=normalize(vWN);if(dot(V,n)>0.)n=-n;n=beads(n,vO,uWet*uFine*(1.-smoothstep(5.,14.,distance(vWP,cameraPosition))));float F=${base}+(1.-${base})*pow(1.-max(dot(-V,n),0.),5.)+uFine*(.09+.07*uWet);vec3 R=reflect(V,n);if(uCubeOn>0.)outgoingLight=mix(outgoingLight,min(textureCube(uCube,R).rgb,vec3(6.)),clamp(F*${strength},0.,1.)*uCubeOn);${glass ? 'diffuseColor.a=clamp(diffuseColor.a+F*.9,0.,1.);' : ''}}\noutgoingLight*=1.-.9*gp;\n#include <opaque_fragment>`); };
  return m;
}
const CUT = `if(o.z>1.55){vec2 f=vec2(ax,o.y);if(sKid(f)<0.||sMid(vec2(o.x,o.y))<0.||sAir(f)<0.||sHead(f)<0.)discard;}
if(o.z<-1.75){vec2 f=vec2(ax,o.y);if(sTail(f)<0.||sDiff(vec2(o.x,o.y))<0.||rb(vec2(o.x,o.y-.76),vec2(.285,.073),.02)<0.)discard;}
if(o.y>.9&&vON.y>.5&&rb(vec2(o.x,o.z+.42),vec2(.735,1.2),.12)<0.)discard;
if(ax>.5&&o.y<.8&&(length(vec2(o.z-${fl(SPEC.a)},o.y-.34))<.398||length(vec2(o.z+${fl(SPEC.b)},o.y-.34))<.398))discard;`;
const GAP = `{float side=step(.45,abs(vON.x)),up=step(.45,vON.y);
gp=max(gp,side*ln(sDoor(vec2(o.z,o.y)),.0022));gp=max(gp,up*step(.85,o.z)*ln(sHood(vec2(ax,o.z)),.0024));
gp=max(gp,step(o.z,-1.95)*ln(sBoot(vec2(ax,o.y)),.0022)*step(.61,o.y));gp=max(gp,up*step(o.z,-1.75)*ln(ax-.6,.0022));
gp=max(gp,side*step(o.y,.6)*ln(o.z-1.9,.0018));gp=max(gp,side*step(o.y,.76)*ln(o.z+1.86,.0018));
gp=max(gp,step(o.x,-.5)*side*ln(rb(vec2(o.z+1.5,o.y-.9),vec2(.075,.055),.03),.0018));
gp=max(gp,step(1.55,o.z)*ln(sHead(vec2(ax,o.y)),.003));}`;

// ---------- Bausteine
const parts = {}, put = (k, g, m) => { g = g.index ? g.toNonIndexed() : g.clone(); if (m) g.applyMatrix4(m); (parts[k] ??= []).push(g); };
const mat = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z);
// Abgerundeter Quader
function rb(w, h, d, r = .01, n = 3) { const g = new THREE.BoxGeometry(w, h, d, n * 2, n * 2, n * 2), p = g.attributes.position, q = g.attributes.normal, b = [w / 2 - r, h / 2 - r, d / 2 - r], S = [w, h, d], v = V(), c = V(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); ['x', 'y', 'z'].forEach((k, j) => { const t = v[k] / (S[j] / 2), a = Math.abs(t); v[k] = Math.sign(t) * (a > .99 ? S[j] / 2 : a > .6 ? b[j] + r * .45 : a > .3 ? b[j] : b[j] * a); c[k] = Math.max(-b[j], Math.min(b[j], v[k])); }); v.sub(c); if (v.lengthSq() < 1e-12) v.fromBufferAttribute(q, i); v.normalize(); q.setXYZ(i, v.x, v.y, v.z); p.setXYZ(i, c.x + v.x * r, c.y + v.y * r, c.z + v.z * r); } return g; }
const tube = (p, r, n = 24, k = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(q => V(...q)), false, 'catmullrom', .1), n, r, k);
const lathe = (p, n = 40) => new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), n);
const dense = (p, n = 7) => p.flatMap((a, i) => { const b = p[(i + 1) % p.length]; return Array.from({ length: n }, (_, k) => [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); });
// Wand vom Rand einer Öffnung nach innen, dahinter eine Rückwand
function pocket(key, back, outline, dir, depth, mirror = true, shrink = .96) {
  const p = dense(outline), cx = p.reduce((s, q) => s + q[0], 0) / p.length, cy = p.reduce((s, q) => s + q[1], 0) / p.length, n = p.length;
  for (const m of mirror ? [1, -1] : [1]) {
    const at = (i, v) => { const q = p[i % n], z = faceZ(q[0], q[1], dir, .001), k = 1 + (shrink - 1) * v; return [m * (cx + (q[0] - cx) * k), cy + (q[1] - cy) * k, z - dir * depth * v]; };
    put(key, surf(n, 2, (u, v) => at(Math.round(u * n), v)));
    if (back) { const idx = THREE.ShapeUtils.triangulateShape(p.map(q => new THREE.Vector2(...q)), []), pos = []; for (const t of idx) for (const i of t) pos.push(...at(i, .98)); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(pos.flatMap((_, i) => i % 3 ? [] : [pos[i] * 12, pos[i + 1] * 12]), 2)); g.computeVertexNormals(); put(back, g); }
  }
}
// Aufgelegte Fläche über einer Öffnung (Gläser); der Shader schneidet sie zu
const cover = (o, dir, off) => { const x0 = Math.min(...o.map(q => q[0])) - .01, x1 = Math.max(...o.map(q => q[0])) + .01, y0 = Math.min(...o.map(q => q[1])) - .01, y1 = Math.max(...o.map(q => q[1])) + .01; return [1, -1].map(m => surf(40, 12, (u, v) => { const x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * v; return [m * x, y, faceZ(x, y, dir, off)]; })); };

function build() {
  // Karosserie, fein aufgelöst, Bug und Heck mit gerundetem Übergang
  { const nz = 220, na = 84, w = na + 1, pos = [], idx = [], s = .27;
    const P = (u, t) => { const z = bz(u), top = tab(TOP, z), wd = tab(WID, z), ym = shoulder(z), q = t < s ? t / s : t > 1 - s ? (1 - t) / s : -1; let x, y; if (q >= 0) { y = .15 + (ym - .15) * q; x = lowW(z, y) * (t < .5 ? 1 : -1); } else { const a = (t - s) / (1 - 2 * s) * Math.PI; x = wd * pw(Math.cos(a), .42); y = ym + (top - ym) * Math.abs(Math.sin(a)) ** .42; if (z > .9) y += .02 * sm((z - .9) * 3) * sm((2.2 - z) * 3) * Math.exp(-(((Math.abs(x) - .36) / .09) ** 2)); } return [x, y, z]; };
    for (let i = 0; i <= nz; i++) for (let j = 0; j <= na; j++) pos.push(...P(i / nz * 2 - 1, j / na)); for (let i = 0; i < nz; i++) for (let j = 0; j < na; j++) { const a = i * w + j, b = a + w; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    for (const e of [0, nz]) { const cy = e ? .47 : .6; let prev = e * w; for (const r of [.985, .95, .8, .4, 0]) { const base = pos.length / 3; for (let j = 0; j <= na; j++) { const k = (e * w + j) * 3; pos.push(pos[k] * r, cy + (pos[k + 1] - cy) * r, pos[k + 2]); } for (let j = 0; j <= na; j++) { const a = prev + j, b = base + j, c = prev + (j + 1) % w, d = base + (j + 1) % w; e ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c); } prev = base; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); put('paint', g); }
  // Radhäuser: umgelegte Kante und Innenschale
  for (const c of [SPEC.a, -SPEC.b]) for (const m of [1, -1]) {
    const arc = u => { const a = -.5 + (Math.PI + 1) * u; return [c + Math.cos(a) * .398, .34 + Math.sin(a) * .398]; };
    put('gloss', surf(48, 2, (u, v) => { const [z, y] = arc(u), Y = Math.max(.15, y); return [m * (halfW(z, Y) + .003 - .05 * v), Y, z]; })); put('dark', surf(30, 1, (u, v) => { const [z, y] = arc(u); return [m * (halfW(z, Math.max(.15, y)) - .045 - .36 * v), Math.max(.15, y), z]; }));
    put('dark', new THREE.CircleGeometry(.4, 30), mat(m * .5, .34, c, 0, m * Math.PI / 2));
  }
  // ---------- Front
  pocket('gloss', 'mesh', KID, 1, .07); pocket('gloss', 'mesh', MID, 1, .09, false); pocket('gloss', 'mesh', AIR, 1, .1); pocket('dark', 'dark', HEAD, 1, .1, true, .93);
  for (const m of [1, -1]) {
    put('gloss', tube([...KID, KID[0]].map(([x, y]) => [m * x, y, faceZ(x, y, 1, .003)]), .0065, 80, 6)); // Nierenrahmen
    for (let k = 0; k < 7; k++) { const y = .69 - k * .029; put('gloss', surf(10, 3, (u, v) => { const x = .024 + .336 * u; return [m * x, y - .006 + .016 * v * (1 - v) * 2 + .006 * v, faceZ(x, y, 1, 0) + .001 - .04 * Math.abs(v - .5) * 2]; })); }
    // Scheinwerfer: je zwei LED-Module mit L-förmigem Tagfahrlicht
    for (const [x, w] of [[.47, .13], [.65, .14]]) { const Z = (a, b, o) => faceZ(a, b, 1, 0) - o; put('lampE', tube([[m * x, .695, Z(x, .695, .03)], [m * x, .625, Z(x, .62, .03)], [m * (x + .015), .614, Z(x, .614, .03)], [m * (x + w), .618 + (x > .6 ? .008 : 0), Z(x + w, .618, .03)]], .0065, 26, 6));
      const cx = x + .075, z = Z(cx, .66, .075); put('chrome', rb(.095, .058, .05, .012), mat(m * cx, .664, z, 0, m * .25)); put('lampE', rb(.07, .026, .012, .005), mat(m * cx, .67, z + .027, 0, m * .25)); put('gloss', rb(.074, .01, .02, .004), mat(m * cx, .645, z + .024, 0, m * .25)); }
    // Seitliche Luftführung und Kante der Schürze
    put('gloss', surf(1, 8, (u, v) => { const y = .24 + .23 * v, x = .6 + .012 * v; return [m * x, y, faceZ(x, y, 1, 0) - .01 - .07 * u]; })); for (const y of [.32, .4]) put('gloss', surf(12, 1, (u, v) => { const x = .55 + .27 * u; return [m * x, y + .008 * u + .012 * v, faceZ(x, y, 1, 0) - .03]; }));
  }
  for (const y of [.275, .33, .385]) put('gloss', surf(24, 2, (u, v) => { const x = -.42 + .84 * u; return [x, y - .006 + .012 * v, faceZ(x, y, 1, 0) - .02 - .02 * Math.abs(v - .5)]; })); put('gloss', rb(.13, .085, .03, .01), mat(0, .32, Z1 - .025)); // Radarsensor
  put('gloss', surf(60, 5, (u, v) => { const x = (u * 2 - 1) * .86, z = faceZ(x, .2, 1, 0), a = v * Math.PI; return [x * (1 + .01 * Math.sin(a)), .15 + .022 * Math.cos(a), z - .06 + .085 * Math.sin(a) ** .5]; })); // Frontsplitter
  // ---------- Heck
  pocket('dark', 'tailBack', TAIL, -1, .06, true, .97); pocket('dark', 'dark', DIFF, -1, .13, false, .97); pocket('gloss', 'gloss', rbox(0, .76, .285, .073, .02), -1, .018, false, .98);
  for (const m of [1, -1]) {
    for (const o of [0, .026]) put('tailE', tube([[.43, .878 - o], [.7, .888 - o], [.85 - o, .895 - o], [.868 - o, .87], [.868 - o, .795 + o * .3]].map(([x, y]) => [m * x, y, faceZ(x, y, -1, 0) + .022]), .0075, 40, 6));
    for (const x of [.4, .53]) { put('chrome', lathe([[.046, 0], [.052, 0], [.054, .004], [.054, .14], [.046, .14], [.046, 0]], 28), mat(m * x, .285, -2.33, Math.PI / 2)); put('dark', new THREE.CircleGeometry(.047, 24), mat(m * x, .285, -2.26, 0, Math.PI)); }
    for (const x of [.07, .2]) put('gloss', rb(.012, .15, .2, .004), mat(m * x, .235, -2.24)); put('refl', rb(.035, .15, .02, .006), mat(m * .79, .53, faceZ(.79, .53, -1, 0) + .004, 0, -m * .7));
  }
  put('dark', rb(1.1, .012, .16, .005), mat(0, .17, -2.24)); put('gloss', surf(50, 5, (u, v) => { const x = (u * 2 - 1) * .7, k = 1 - (u * 2 - 1) ** 6; return [x, tab(TOP, -2.17) - .012 - Math.abs(x) ** 4 * .16 + .034 * k * v ** 2, -2.06 - .16 * v + .05 * x * x]; })); // Diffusor, Abrisskante
  // ---------- Seiten
  for (const m of [1, -1]) {
    put('gloss', surf(40, 6, (u, v) => { const z = -.88 + 1.84 * u, a = v * Math.PI; return [m * (halfW(z, .2) - .03 + .055 * Math.sin(a) ** .6), .165 + .035 * Math.cos(a), z]; })); // Schweller
    put('acc', surf(40, 1, (u, v) => { const z = -.82 + 1.7 * u, y = .228 + .014 * v; return [m * (halfW(z, y) + .004), y, z]; }));
    put('paint2', surf(16, 6, (u, v) => { const z = -.47 + .23 * u, a = v * Math.PI, y = .835; return [m * (halfW(z, y) + .002 + .016 * Math.sin(a) * Math.sin(u * Math.PI) ** .35), y + .014 * Math.cos(a), z]; })); // Türgriff
    put('gloss', surf(8, 6, (u, v) => { const y = .58 + .16 * v, z = .8 + .02 * (1 - v) + (.03 + .055 * v) * u; return [m * (halfW(z, y) + .004 + .008 * Math.sin(u * Math.PI)), y, z]; })); // Kiemen
    // Außenspiegel: Doppelsteg und Gehäuse
    put('paint2', rb(.2, .125, .14, .05, 4), mat(m * .985, 1.045, .5, 0, m * .12)); put('mirr', rb(.165, .092, .01, .004), mat(m * .983, 1.045, .432, 0, m * .12)); put('gloss', rb(.13, .014, .05, .006), mat(m * .84, 1.0, .52, 0, 0, m * .15)); put('gloss', rb(.13, .014, .05, .006), mat(m * .85, .975, .53, 0, 0, m * .3)); put('lampE2', rb(.09, .006, .012, .002), mat(m * 1.0, 1.04, .572, 0, m * .12));
    // Fensterrahmen und B-Säule
    const T = m > 0 ? t => t : t => 1 - t; put('gloss', tube(Array.from({ length: 24 }, (_, i) => cabP(-1.15 + 1.9 * i / 23, T(.02), .006)), .008, 60, 6)); put('gloss', surf(2, 12, (u, v) => cabP(-.55 + .07 * u - .06 * v, T(CS * v), .004))); put('gloss', tube(Array.from({ length: 24 }, (_, i) => cabP(-1.1 + 1.75 * i / 23, T(CS - .038), .01)), .006, 60, 6));
  }
  // ---------- Dach und Scheiben
  put('carbon', surf(40, 30, (u, v) => cabP(-1.0 + 1.13 * u, CS + .035 + (1 - 2 * CS - .07) * v, .009), (u, v) => [v * 26, u * 26]));
  for (const k of [0, 1]) { const T = k ? t => 1 - t : t => t; put('paint2', surf(60, 8, (u, v) => cabP(-1.77 + 2.66 * u, T(CS - .035 + .075 * v), .012))); put('paint2', surf(20, 14, (u, v) => { const e = v < .25 ? -1.02 - .4 * v : -1.12 + (v - .25) * .16; return cabP(-1.77 + (e + 1.77) * u, T(CS * v), .011); })); }
  put('paint2', surf(8, 24, (u, v) => cabP(.1 + .07 * u, CS + .02 + (1 - 2 * CS - .04) * v, .008))); put('paint2', surf(8, 24, (u, v) => cabP(-1.07 + .08 * u, CS + .02 + (1 - 2 * CS - .04) * v, .008)));
  put('glass', surf(70, 60, (u, t) => cabP(-1.78 + 2.7 * u, t)));
  put('gloss', surf(10, 8, (u, v) => { const w = 1 - v; return [(.03 - .06 * u) * w, tab(CTOP, -.86 - .16 * v) + .06 * Math.sin(Math.min(1, v * 1.4) * Math.PI) * (1 - u * u * .1), -.8 - .2 * v]; })); // Antenne
  for (const [x, l] of [[.42, .62], [-.16, .52]]) put('dark', rb(l, .012, .018, .004), mat(x - l * .35, 1.0 + .015, .845, -.5, 0, .02)); put('dark', surf(30, 2, (u, v) => { const x = (u * 2 - 1) * .7; return [x, .982 + .006 * v, .82 + .1 * v - x * x * .09]; }));
  // ---------- Innenraum
  put('cloth', rb(1.5, .06, 2.4, .02), mat(0, .42, -.4)); for (const m of [1, -1]) put('cloth', rb(.05, .5, 2.3, .02), mat(m * .76, .7, -.4)); put('cloth', rb(1.45, .5, .05, .02), mat(0, .68, -1.6));
  put('cloth', rb(1.44, .2, .5, .07, 4), mat(0, .88, .68, .08)); put('cloth', rb(.2, .28, .95, .05), mat(0, .62, .05)); put('screen', new THREE.PlaneGeometry(.78, .15), mat(.17, 1.035, .47, -.2, Math.PI)); put('gloss', rb(.8, .165, .014, .005), mat(.17, 1.035, .482, .2));
  for (const m of [1, -1]) { put('seat', rb(.5, .14, .52, .06, 4), mat(m * .37, .55, -.12, -.12)); put('seat', rb(.46, .66, .13, .06, 4), mat(m * .37, .87, -.44, -.2)); put('seat', rb(.27, .2, .1, .045, 4), mat(m * .37, 1.2, -.53, -.12)); for (const k of [1, -1]) put('cloth', rb(.09, .5, .17, .04), mat(m * .37 + k * .22, .82, -.37, -.2)); put('acc', rb(.05, .5, .01, .004), mat(m * .37, .92, -.385, -.2)); }
  put('seat', rb(1.2, .45, .14, .06, 4), mat(0, .8, -1.12, -.3));
  { const W = mat(.37, .93, .3, -.42); put('cloth', new THREE.TorusGeometry(.175, .017, 10, 40), W); for (const a of [0, Math.PI, -Math.PI / 2]) put('cloth', rb(.16, .03, .016, .006), W.clone().multiply(mat(Math.cos(a) * .09, Math.sin(a) * .09, 0, 0, 0, a))); put('cloth', rb(.1, .08, .03, .014), W); }
  // Fahrer
  put('suit', rb(.4, .5, .24, .1, 4), mat(.37, .84, -.27, -.15)); put('helmet', new THREE.SphereGeometry(.135, 28, 20).scale(.94, 1.02, 1.1), mat(.37, 1.185, -.2)); put('visor', new THREE.SphereGeometry(.137, 28, 10, Math.PI * .12, Math.PI * .76, 1.25, .48).scale(.95, 1.02, 1.11), mat(.37, 1.185, -.2)); for (const m of [1, -1]) { put('suit', tube([[.37 + m * .2, 1.0, -.28], [.37 + m * .27, .84, -.02], [.37 + m * .16, .95, .27]], .048, 14, 8)); put('cloth', new THREE.SphereGeometry(.045, 12, 10), mat(.37 + m * .165, .965, .29)); }
  put('dark', rb(1.3, .25, 3.7, .03), mat(0, .28, 0));
  // Plaketten
  put('badge', new THREE.CircleGeometry(.044, 32), mat(0, tab(TOP, 2.2) + .008, 2.2, -.95)); put('badge', new THREE.CircleGeometry(.043, 28), mat(0, .93, faceZ(0, .93, -1, .006), 0, Math.PI)); put('text', new THREE.PlaneGeometry(.21, .07), mat(-.5, .74, faceZ(.5, .74, -1, .006), 0, Math.PI));
  const out = {}; for (const k in parts) out[k] = joinGeo(parts[k]); return out;
}

// ---------- Rad: Reifen mit Profil, fünf Doppelspeichen, Bremsscheibe
function wheelParts() {
  const l = {}, add = (k, g, m) => { g = g.index ? g.toNonIndexed() : g.clone(); if (m) g.applyMatrix4(m); (l[k] ??= []).push(g); }, X = new THREE.Matrix4().makeRotationZ(-Math.PI / 2), R = SPEC.R, w = .145;
  add('tyre', lathe([[.252, -w + .02], [.262, -w + .004], [.285, -w - .003], [.305, -w + .004], [R - .012, -w + .012], [R - .003, -w + .026], [R, -w + .05], [R, 0], [R, w - .05], [R - .003, w - .026], [R - .012, w - .012], [.305, w - .004], [.285, w + .003], [.262, w - .004], [.252, w - .02]], 72), X);
  add('rim', lathe([[.2, -w + .02], [.236, -w + .03], [.255, -w + .012], [.258, -w + .02]], 60), X); add('rim', lathe([[.236, -.1], [.236, w - .035], [.246, w - .012], [.254, w - .008], [.26, w - .014]], 72), X); add('rim', lathe([[0, .092], [.04, .096], [.06, .088], [.068, .06], [.068, .02]], 40), X);
  // Speiche: Querschnitt entlang einer nach außen gewölbten Bahn
  const bar = (a0, a1, w0, w1) => surf(10, 8, (u, v) => { const r = .045 + .197 * u, a = a0 + (a1 - a0) * u ** .8, x = .082 + .045 * u ** 2.2, h = w0 + (w1 - w0) * u, c = v * 2 * Math.PI - Math.PI / 8 * 0, cx = Math.cos(c), cy = Math.sin(c), s = Math.sign(cx) * Math.abs(cx) ** .6 * h, t = Math.sign(cy) * Math.abs(cy) ** .6; return [x + (t > 0 ? t * .008 : t * .03), Math.cos(a) * r - Math.sin(a) * s, Math.sin(a) * r + Math.cos(a) * s]; });
  for (let k = 0; k < 5; k++) { const b = k / 5 * 2 * Math.PI; for (const s of [1, -1]) add('rim', bar(b + s * .16, b + s * .2, .011, .0095)); const q = b + Math.PI / 5; add('disc', new THREE.CylinderGeometry(.008, .008, .02, 6).rotateZ(Math.PI / 2), new THREE.Matrix4().makeTranslation(.095, Math.cos(q) * .034, Math.sin(q) * .034)); }
  add('badge', new THREE.CircleGeometry(.03, 24), new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(.0975, 0, 0));
  add('disc', lathe([[.07, .02], [.195, .02], [.195, -.012], [.07, -.012]], 60), X); add('dark', new THREE.CircleGeometry(.235, 40), new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(-.03, 0, 0)); add('disc', lathe([[0, .05], [.075, .05], [.08, .02]], 30), X);
  const o = {}; for (const k in l) o[k] = joinGeo(l[k]); return o;
}
const caliper = () => { const g = surf(16, 8, (u, v) => { const a = -.62 + 1.24 * u, c = v * 2 * Math.PI, e = Math.sin(u * Math.PI) ** .2; return [.012 + Math.sign(Math.cos(c)) * Math.abs(Math.cos(c)) ** .5 * .042 * e, Math.sin(a) * (.172 + Math.sin(c) * .04 * e), Math.cos(a) * (.172 + Math.sin(c) * .04 * e)]; }); return g; };

// ---------- Texturen
const tex = (w, h, draw, rep) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const lin = t => { t.colorSpace = THREE.NoColorSpace; return t; };
let G = null, S = null; // gemeinsame Geometrie und Materialien, erst beim ersten Bedarf gebaut
function shared() {
  const M = (color, rough, metal, o) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, side: THREE.DoubleSide, ...o });
  const honey = tex(128, 128, (g, w) => { g.fillStyle = '#020203'; g.fillRect(0, 0, w, w); g.strokeStyle = '#3a3d42'; g.lineWidth = 5; for (let y = -1; y < 5; y++) for (let x = -1; x < 5; x++) { const cx = x * 42.67 + (y % 2 ? 21.3 : 0), cy = y * 32; g.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + Math.PI / 6; g.lineTo(cx + Math.cos(a) * 21, cy + Math.sin(a) * 19); } g.closePath(); g.stroke(); } }, true);
  const weave = tex(64, 64, g => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const o = ((x + y) >> 1) % 2, q = g.createLinearGradient(x * 8, y * 8, x * 8 + (o ? 8 : 0), y * 8 + (o ? 0 : 8)); q.addColorStop(0, '#1b1d20'); q.addColorStop(.5, o ? '#3b3f45' : '#2a2d32'); q.addColorStop(1, '#15171a'); g.fillStyle = q; g.fillRect(x * 8, y * 8, 8, 8); } }, true);
  // Reifen: u um den Umfang, v quer (Flanke, Lauffläche, Flanke)
  const tread = (hgt) => (g, w, h) => { g.fillStyle = hgt ? '#999' : '#1b1b1c'; g.fillRect(0, 0, w, h); const a = h * .33, b = h * .67; g.fillStyle = hgt ? '#111' : '#0b0b0c'; for (const v of [.42, .5, .58]) g.fillRect(0, h * v - 5, w, 10); g.strokeStyle = g.fillStyle; g.lineWidth = 5; for (let i = 0; i < 64; i++) { const x = i / 64 * w; g.beginPath(); g.moveTo(x, a); g.lineTo(x + 18, h * .42); g.moveTo(x + 18, b); g.lineTo(x, h * .58); g.moveTo(x + 9, h * .42); g.lineTo(x + 20, h * .47); g.moveTo(x + 9, h * .58); g.lineTo(x + 20, h * .53); g.stroke(); }
    g.font = '800 ' + h * .06 + 'px Saira, Arial'; g.textAlign = 'center'; g.fillStyle = hgt ? '#fff' : '#c8c8c4'; for (const v of [.24, .79]) for (let k = 0; k < 4; k++) g.fillText(k % 2 ? '275/35 ZR19' : 'NORDLICHT  SPORT', (k + .5) / 4 * w, h * v); };
  const map = tex(2048, 512, tread(false), true), bump = lin(tex(2048, 512, tread(true), true));
  const disc = tex(256, 256, (g, w) => { g.fillStyle = '#8f9296'; g.fillRect(0, 0, w, w); for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${i % 2 ? 255 : 0},${i % 2 ? 255 : 0},${i % 2 ? 255 : 0},.05)`; g.fillRect(0, Math.random() * w, w, 1.5); } });
  const screen = tex(512, 100, (g, w, h) => { g.fillStyle = '#05070a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#3fa2ff'; g.lineWidth = 3; for (const x of [60, 190]) { g.beginPath(); g.arc(x, 52, 34, 2.4, 7); g.stroke(); } g.fillStyle = '#e8eef5'; g.font = '700 26px Saira, Arial'; g.fillText('M2', 108, 60); g.fillStyle = '#d3202a'; g.fillRect(86, 76, 78, 5); g.fillStyle = '#1b3b63'; g.fillRect(270, 10, 230, 80); g.strokeStyle = '#7fd08f'; g.beginPath(); g.moveTo(280, 80); g.bezierCurveTo(330, 10, 380, 90, 490, 20); g.stroke(); });
  const badge = paper(.1, 0, .1, 1280, g => roundel(g, .05, .05, .049)), text = tex(384, 128, (g, w, h) => { g.font = 'italic 800 118px Saira, Arial'; g.textBaseline = 'middle'; g.fillStyle = '#e9ecef'; g.fillText('M2', 172, 70); ['#4aa3df', '#1d3f8f', '#d3202a'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.moveTo(40 + i * 38, 112); g.lineTo(72 + i * 38, 112); g.lineTo(108 + i * 38, 20); g.lineTo(76 + i * 38, 20); g.fill(); }); });
  const gloss = skin(M(0x0a0b0d, .16, .3), 'gloss', { base: '.05', strength: '.9' });
  return { gloss, dark: M(0x0b0c0e, .8, .1), chrome: skin(M(0xd4d7db, .14, 1), 'chrome', { base: '.5', strength: '.7' }), mirr: skin(M(0x9aa4ad, .03, 1), 'mirr', { base: '.85', strength: '1.' }), mesh: M(0xffffff, .5, .4, { map: honey }), carbon: skin(new THREE.MeshPhysicalMaterial({ map: weave, roughness: .4, metalness: .3, clearcoat: 1, clearcoatRoughness: .04, side: THREE.DoubleSide }), 'carbon', { base: '.05', strength: '.9' }),
    lens: skin(M(0xcfdbe6, .03, 0, { transparent: true, opacity: .1, depthWrite: false }), 'lens', { base: '.05', strength: '1.', cut: 'if(sHead(vec2(ax,o.y))>0.)discard;', glass: true }), tailLens: skin(M(0x5c0508, .04, 0, { transparent: true, opacity: .5, depthWrite: false }), 'tlens', { base: '.05', strength: '.9', cut: 'if(sTail(vec2(ax,o.y))>0.)discard;', glass: true }), tailBack: M(0x2c0406, .35, .3), refl: M(0x7a0a0c, .2, .1),
    glass: skin(M(0x0a0f12, .04, .1, { transparent: true, opacity: .4, depthWrite: false }), 'glass', { base: '.06', strength: '1.', glass: true }), cloth: M(0x17181b, .85, 0), seat: M(0x2a2c30, .7, 0), suit: M(0xd9dbdd, .8, 0), visor: skin(M(0x0a0c12, .05, .6), 'visor', { base: '.15', strength: '.9' }), screen: M(0x000000, .2, 0, { emissive: 0xffffff, emissiveMap: screen, emissiveIntensity: .9 }),
    lampE: M(0xffffff, .3, 0, { emissive: 0xeef4ff, emissiveIntensity: 3 }), lampE2: M(0xffb060, .3, 0), badge: M(0xffffff, .25, .1, { map: badge, alphaTest: .4 }), text: M(0xffffff, .25, .3, { map: text, transparent: true, polygonOffset: true, polygonOffsetFactor: -1 }), tyre: M(0xffffff, .88, 0, { map, bumpMap: bump, bumpScale: 2.2 }), rim: skin(M(0x767a80, .24, .95), 'rim', { base: '.25', strength: '.6' }), disc: M(0xffffff, .3, .85, { map: disc }) };
}
// Detailmodell für ein Auto aufbauen; Lack und Akzent hängen an den Farben des Fernmodells
export function makeHi(view, plateM) {
  if (!G) { G = build(); G.lens = joinGeo(cover(HEAD, 1, .002).map(g => g.toNonIndexed())); G.tailLens = joinGeo(cover(TAIL, -1, .002).map(g => g.toNonIndexed())); G.wheel = wheelParts(); G.caliper = caliper(); S = shared(); }
  const list = [], P = () => { const m = new THREE.MeshPhysicalMaterial({ roughness: .34, metalness: .42, clearcoat: 1, clearcoatRoughness: .03, side: THREE.DoubleSide }); m.color = view.paint.color; return m; };
  const tailE = new THREE.MeshStandardMaterial({ color: 0x3a0406, emissive: 0xff1408, emissiveIntensity: 1, roughness: .4 }), helmet = skin(new THREE.MeshPhysicalMaterial({ roughness: .3, clearcoat: 1 }), 'helmet', { base: '.05', strength: '.6' }); helmet.color = view.acc.color;
  const M = { ...S, paint: skin(P(), 'paint', { base: '.05', strength: '.9', cut: CUT, gap: GAP }), paint2: skin(P(), 'paint2', { base: '.05', strength: '.9' }), acc: view.acc, tailE, helmet };
  const glassy = { glass: 3, lens: 2, tailLens: 2 };
  for (const k in G) if (M[k]) { const o = new THREE.Mesh(G[k], M[k]); o.receiveShadow = true; if (glassy[k]) o.renderOrder = glassy[k]; view.shell.add(o); list.push(o); }
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(.52, .11), plateM); pl.position.set(0, .76, -Z1 + .008); pl.rotation.y = Math.PI; view.shell.add(pl); list.push(pl);
  view.wheels.forEach((w, i) => { const m = i % 2 ? -1 : 1, g = new THREE.Group(); g.scale.x = m; for (const k in G.wheel) { const o = new THREE.Mesh(G.wheel[k], M[k]); o.receiveShadow = true; g.add(o); } w.sp.add(g); const c = new THREE.Mesh(G.caliper, view.acc); c.scale.x = m; if (i < 2) c.rotation.x = Math.PI; w.st.add(c); list.push(g, c); });
  view.tailM.push(tailE); return list;
}
