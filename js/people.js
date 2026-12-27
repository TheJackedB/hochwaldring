// Menschen in der Großstadt: gehen auf den Gehwegen, warten an Ampeln, bleiben an Schaufenstern stehen und springen vor Autos zur Seite.
// Gang, Sitzen und Winken rechnet der Vertexshader; ein Netz je Figurentyp. Fehlen die fertigen Figuren aus js/models.js, gehen die gebauten.
import * as THREE from '../vendor/three.module.js';
import { at } from './props.js';
import { patch } from './gfx.js';
import { CITY } from './map.js';
import { rng } from './rand.js';
import { FIGURES } from './models.js';
const COUNT = 120, SIT = 30, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
// ---------- Figuren. Teil: 0 Haut, 1 Oberteil, 2 Hose, 3 Haar, 4 Schuhe, 5 Tasche. Glied: 0 Rumpf, 1/2 Oberschenkel, 3/4 Unterschenkel, 5/6 Oberarm, 7/8 Unterarm (links, rechts)
function figure(kind, lo) {
  const p = [], n = [], a = [], add = (g, m, part, limb = 0) => { g = g.index ? g.toNonIndexed() : g; g.applyMatrix4(m); p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) a.push(part, limb); }, V2 = l => l.map(q => new THREE.Vector2(...q)), SEG = lo ? 6 : 12, tube = (r0, r1, l) => new THREE.CylinderGeometry(r0, r1, l, lo ? 4 : 8, 1, !!lo), ball = (r, w = 9, h = 7) => lo && r < .05 ? new THREE.TetrahedronGeometry(r) : new THREE.SphereGeometry(r, lo ? 5 : w, lo ? 4 : h);
  const f = kind === 1, wide = f ? .92 : 1; add(new THREE.LatheGeometry(V2([[.001, .86], [.15, .87], [f ? .175 : .165, .98], [f ? .135 : .16, 1.14], [f ? .175 : .195, 1.33], [.17, 1.43], [.07, 1.49], [.055, 1.5]]), SEG), at().scale(new THREE.Vector3(wide * 1.1, 1, .66)), 1); add(new THREE.LatheGeometry(V2([[.001, .84], [.158, .85], [f ? .18 : .17, .96], [.155, 1.02]]), SEG), at().scale(new THREE.Vector3(wide * 1.1, 1, .7)), 2);
  if (f) add(new THREE.LatheGeometry(V2([[.235, .56], [.2, .8], [.165, 1.04]]), SEG), at().scale(new THREE.Vector3(1, 1, .78)), 1);
  add(tube(.05, .058, .12), at(0, 1.52, 0), 0); add(ball(.105, 12, 10), at(0, 1.665, .012).scale(new THREE.Vector3(.86, 1.16, .98)), 0); add(ball(.022, 6, 5), at(0, 1.655, .118), 0); for (const s of [-1, 1]) add(ball(.022, 5, 4), at(s * .092, 1.66, 0), 0);
  if (!lo) for (const s of [-1, 1]) { add(ball(.0165, 6, 5), at(s * .036, 1.685, .098), 4); add(new THREE.BoxGeometry(.036, .008, .012), at(s * .037, 1.712, .103), 3); } if (!lo) add(new THREE.BoxGeometry(.045, .009, .01), at(0, 1.61, .1), 5);
  add(ball(.114, 12, 8), at(0, 1.705, -.012).scale(new THREE.Vector3(.9, .98, 1)), 3); if (f) { add(ball(.1, 9, 8), at(0, 1.58, -.06).scale(new THREE.Vector3(1, 1.5, .55)), 3); } if (kind === 2) { add(tube(.1, .108, .09), at(0, 1.775, 0), 5); add(new THREE.CylinderGeometry(.09, .09, .015, 10), at(0, 1.74, .1), 5); add(new THREE.BoxGeometry(.3, .4, .15), at(0, 1.24, -.21), 5); }
  for (const s of [-1, 1]) { const L = s < 0 ? 1 : 2, x = s * .088; add(tube(.082, .06, .44), at(x, .7, 0), 2, L); add(ball(.061, 7, 5), at(x, .49, 0), 2, L); add(tube(.06, .042, .42), at(x, .28, 0), f ? 0 : 2, L + 2); add(new THREE.BoxGeometry(.085, .075, .25), at(x, .04, .05), 4, L + 2); add(ball(.043, 6, 5), at(x, .055, .17).scale(new THREE.Vector3(1, .85, 1.1)), 4, L + 2);
    const X = s * (f ? .2 : .228); add(ball(.054, 7, 6), at(X * .96, 1.4, 0), 1, L + 4); add(tube(.052, .043, .28), at(X, 1.27, 0), 1, L + 4); add(tube(.043, .032, .25), at(X, 1.01, 0), 1, L + 6); add(ball(.038, 6, 5), at(X, .86, .01).scale(new THREE.Vector3(.7, 1.25, 1)), 0, L + 6); if (f && s > 0) { add(new THREE.BoxGeometry(.1, .2, .26), at(X + .05, .68, 0), 5, L + 6); add(new THREE.BoxGeometry(.015, .14, .15), at(X + .05, .83, 0), 5, L + 6); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('pt', new THREE.Float32BufferAttribute(a, 2)); return g;
}
// pa: Schrittphase, Ausschlag, Haltung (0 geht, 1 sitzt, 2 redet), Schreck
const HEAD = 'attribute vec2 pt;attribute vec4 pa;attribute vec3 c1,c2,c3;', MOVE = `float L=pt.y,li=mod(L,2.),ph=pa.x+(li>.5?0.:3.14159),am=pa.y,sit=step(.5,pa.z)*step(pa.z,1.5),talk=step(1.5,pa.z);
#define TURN(Y,A) {float ca=cos(A),sa=sin(A);P.yz=vec2((P.y-(Y))*ca-P.z*sa+(Y),(P.y-(Y))*sa+P.z*ca);N.yz=vec2(N.y*ca-N.z*sa,N.y*sa+N.z*ca);}
if(L>.5&&L<4.5){if(L>2.5)TURN(.49,(.12+.95*max(0.,cos(ph)))*am+sit*1.5)TURN(.9,-sin(ph)*.52*am-sit*1.5)}
else if(L>4.5){float w=talk*(li>.5?.5+.35*sin(pa.x*1.7):.15);if(L>6.5)TURN(1.14,-(.25+.55*am+w*1.9+sit*.7+pa.w*1.2))TURN(1.4,sin(ph)*.42*am-w*.5-sit*.55-pa.w*1.4)}
P.y+=abs(cos(pa.x))*.035*am-sit*.43;`;
function bodies(geo, n) {
  const own = { pa: 4, c1: 3, c2: 3, c3: 3 }, g = geo; for (const k in own) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(n * own[k]), own[k])); const mat = patch(new THREE.MeshStandardMaterial({ roughness: .8 })), base = mat.onBeforeCompile; mat.customProgramCacheKey = () => 'people';
  mat.onBeforeCompile = s => { base(s); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${HEAD}varying vec3 vPc;`).replace('#include <beginnormal_vertex>', `vec3 P=position,N=normal;${MOVE}vec3 objectNormal=N;float pk=pt.x;vPc=pk<.5?c3:pk<1.5?c1:pk<2.5?c2:pk<3.5?mix(vec3(.022,.014,.008),vec3(.3,.17,.06),fract(c1.x*37.)*fract(c1.x*37.)):pk<4.5?vec3(.025):c2.bgr*.6+.02;`).replace('#include <begin_vertex>', 'vec3 transformed=P;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPc;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=vPc;'); };
  const im = new THREE.InstancedMesh(g, mat, n), dm = new THREE.MeshDepthMaterial(); dm.customProgramCacheKey = () => 'people-depth'; dm.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${HEAD}`).replace('#include <begin_vertex>', `vec3 P=position,N=vec3(0.,1.,0.);${MOVE}vec3 transformed=P;`); }; im.customDepthMaterial = dm; im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.count = 0; return im;
}
// Fertige Figuren. jw: Glied und Seite (Bein ±.5, Arm ±1, + ist links), Unterschied links/rechts, Knie oder Ellbogen, Summe
const JOINT = `attribute vec4 jw;attribute vec4 pa;uniform vec4 uLeg,uArm;
void walk(inout vec3 P,inout vec3 N){float arm=step(.75,abs(jw.x)),am=pa.y,sit=step(.5,pa.z)*step(pa.z,1.5),talk=step(1.5,pa.z);
#define TURN(Y,Z,A) {float an=A,ca=cos(an),sa=sin(an),y=P.y-(Y),z=P.z-(Z);P.yz=vec2(y*ca-z*sa+(Y),y*sa+z*ca+(Z));N.yz=vec2(N.y*ca-N.z*sa,N.y*sa+N.z*ca);}
vec2 ph=pa.x+vec2(0.,3.14159),w=.5*vec2(jw.w+jw.y,jw.w-jw.y);if(jw.x<0.)w=w.yx;float one=jw.x>0.?ph.x:ph.y;
if(arm<.5){TURN(uLeg.z,uLeg.w,jw.z*((.12+.95*max(0.,cos(one)))*am+sit*1.5))TURN(uLeg.x,uLeg.y,dot(w,-sin(ph)*.43*am-sit*1.5))}
else{float up=talk*(jw.x>0.?.5+.35*sin(pa.x*1.7):.15);TURN(uArm.z,uArm.w,-jw.z*(.14+.2*am+up*1.9+sit*.55+pa.w*1.2))TURN(uArm.x,uArm.y,dot(w,sin(ph)*.36*am-up*.5-sit*.3-pa.w*1.4))}
P.y+=abs(cos(pa.x))*.03*am-sit*(uLeg.x-.54);}`;
function crowd({ near, far, map }, n) {
  const [a, b, c, d, e, f, g, h] = near.userData.joints, U = { uLeg: { value: new THREE.Vector4(a, b, c, d) }, uArm: { value: new THREE.Vector4(e, f, g, h) } };
  const mat = patch(new THREE.MeshStandardMaterial({ map, roughness: .78, alphaTest: .45, side: THREE.DoubleSide })), base = mat.onBeforeCompile; mat.customProgramCacheKey = () => 'crowd';
  mat.onBeforeCompile = s => { base(s); Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${JOINT}attribute vec3 c1;varying vec3 vPc;`).replace('#include <beginnormal_vertex>', 'vec3 P=position,N=normal;walk(P,N);vec3 objectNormal=N;vPc=c1;').replace('#include <begin_vertex>', 'vec3 transformed=P;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPc;').replace('#include <map_fragment>', `#include <map_fragment>\nif(vMapUv.x<CLOTH.x&&vMapUv.y>CLOTH.y)diffuseColor.rgb*=vPc;`.replaceAll('CLOTH', 'vec2(.5,.5)')); };
  const dm = new THREE.MeshDepthMaterial({ map, alphaTest: .45, side: THREE.DoubleSide }); dm.customProgramCacheKey = () => 'crowd-depth'; dm.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${JOINT}`).replace('#include <begin_vertex>', 'vec3 P=position,N=vec3(0.,1.,0.);walk(P,N);vec3 transformed=P;'); };
  return [near, far].map(geo => { const q = geo.clone(); for (const [k, l] of [['pa', 4], ['c1', 3]]) q.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(n * l), l)); const im = new THREE.InstancedMesh(q, mat, n); im.customDepthMaterial = dm; im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.count = 0; return im; });
}
const TOPS = [0x7a1f24, 0x23364f, 0x3d4a3a, 0x8c8a84, 0x1d1f22, 0xb08a3c, 0x5a3a52, 0xc9c4b8, 0x2f5d62, 0xa84a2a, 0x44506a, 0xd8d4cc], LEGS = [0x1c2436, 0x20222a, 0x5a4a38, 0x6a6a68, 0x2f3b52, 0x14161a], SKIN = [0xd9a880, 0xc08a62, 0x8a5a3a, 0x5a3824, 0xe6bc98];
const G = 9.5; // Abstand der Gehwegecke von der Kreuzungsmitte
export class People {
  constructor(scene, M, signals, tables) {
    // Cafétische sind fest, damit niemand durch sitzende Gäste fährt
    for (const t of tables) M.block({ x: t.seats.reduce((q, s) => q + s.x, 0) / t.seats.length, z: t.seats.reduce((q, s) => q + s.z, 0) / t.seats.length, r: 1 }, 5);
    this.M = M; this.signals = signals; const r = this.r = rng(Date.now() & 65535), col = a => new THREE.Color(a[r() * a.length | 0]).multiplyScalar(.75 + r() * .45); this.seats = tables.flatMap(t => t.seats.map(s => ({ ...s, y: t.y }))); 
    // nets: erst alle feinen, dann alle einfachen Figuren für die Ferne
    if (FIGURES) { const l = FIGURES.map(f => crowd(f, COUNT + SIT)); this.nets = [...l.map(m => m[0]), ...l.map(m => m[1])]; this.far = 18; } else { this.nets = [0, 1, 2, 3, 4, 5].map(k => { const m = bodies(figure(k % 3, k > 2), COUNT + SIT); m.castShadow = k < 3; return m; }); this.far = 45; } scene.add(...this.nets); const K = this.kinds = this.nets.length / 2, tint = () => new THREE.Color().setHSL(r(), .22, .5).multiplyScalar(1.1 + r() * .9);
    this.items = Array.from({ length: COUNT + SIT }, (_, i) => ({ k: FIGURES ? i * 3 % K : i % 5 < 2 ? 0 : i % 5 < 4 ? 1 : 2, c1: FIGURES ? tint() : col(TOPS), c2: col(LEGS), c3: col(SKIN), h: FIGURES ? .96 + r() * .08 : .93 + r() * .14, v: 1.15 + r() * .55, x: 0, z: 0, y: 0, vx: 0, vz: 0, yaw: 0, ph: r() * 6, am: 0, on: false, pose: 0, scare: 0, chair: i >= COUNT })); for (const o of this.items) if (!FIGURES && o.k === 1) o.h *= .95;
    this.m4 = new THREE.Matrix4(); this.p = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.s = new THREE.Vector3(); this.up = new THREE.Vector3(0, 1, 0); this.tick = 0; this.edges = new Set(M.edges.filter(e => e.kind === 'city').flatMap(e => [e.a.id + e.b.id, e.b.id + e.a.id]));
  }
  corner(i, j, a, b) { return [-(CITY.x0 + i * CITY.step) + a * G, CITY.n0 + j * CITY.step + b * G]; } // a, b: Seite in x und z
  has(i, j, di, dj) { return this.edges.has(`c${i}${j}c${i + di}${j + dj}`); }
  // Auf einen zufälligen Gehweg in der Nähe setzen
  spawn(o, me, first) {
    const r = this.r, R = first ? 12 + r() * 125 : 95 + r() * 45, w = r() * 6.283, x = me.x + Math.sin(w) * R, z = me.z + Math.cos(w) * R, S = CITY.step, u = (-x - CITY.x0) / S, v = (z - CITY.n0) / S, along = r() > .5, i = along ? Math.floor(u) : Math.round(u), j = along ? Math.round(v) : Math.floor(v); if (i < 0 || j < 0 || i >= CITY.nx || j >= CITY.ny || !this.has(i, j, along ? 1 : 0, along ? 0 : 1)) return;
    // along: Gehweg entlang x (Plan: Ost); zwischen den Ecken der Kreuzungen (i, j) und der nächsten
    const side = r() > .5 ? 1 : -1, back = r() > .5; o.i = i; o.j = j; if (along) { o.b = side; o.a = back ? -1 : 1; if (!back) o.i = i + 1; } else { o.a = side; o.b = back ? 1 : -1; if (!back) o.j = j + 1; }
    const c = this.corner(o.i, o.j, o.a, o.b); o.jx = (r() - .5) * 2.3; o.jz = (r() - .5) * 2.3; o.ax = along; Object.assign(o, { on: true, tx: c[0], tz: c[1], x: along ? x : c[0] + o.jx, z: along ? c[1] + o.jz : z, road: false, wait: 0, look: 0, pose: 0, scare: 0, flee: 0, am: 0, mate: null }); o.yaw = Math.atan2(o.tx - o.x, o.tz - o.z); o.y = this.M.deck(o.x, o.z);
  }
  // An einer Ecke: über die Straße, sobald Grün ist, um die Ecke oder geradeaus weiter
  next(o, race) {
    const { i, j, a, b } = o, opt = []; // a > 0 liegt bei größerem x, also bei kleinerem Ost-Index
    const di = a > 0 ? -1 : 1, dj = b > 0 ? 1 : -1; if (this.has(i, j, di, 0)) opt.push(['go', i + di, j, -a, b, true]); if (this.has(i, j, 0, dj)) opt.push(['go', i, j + dj, a, -b, false]);
    // Entlang x die Straße queren, die auf dieser Seite nach z abgeht, und umgekehrt
    if (!race) { opt.push(['x', i, j, -a, b, true, this.has(i, j, 0, dj)], ['x', i, j, a, -b, false, this.has(i, j, di, 0)]); } const q = opt.filter(c => !(o.last === 'x' && c[0] === 'x' && this.r() < .5) && !(c[0] === 'go' && c[1] === o.pi && c[2] === o.pj && opt.length > 1)); const c = (q.length ? q : opt)[this.r() * (q.length || opt.length) | 0]; if (!c) { o.on = false; return; }
    o.next = c; o.wait = 0;
  }
  start(o) { const [k, i, j, a, b, ax, road] = o.next, g = this.corner(i, j, a, b); o.pi = o.i; o.pj = o.j; Object.assign(o, { i, j, a, b, ax, tx: g[0], tz: g[1], last: k, road: k === 'x' && road, next: null }); if (k === 'go' && this.r() < .3) o.look = 12 + this.r() * 150; }
  // cars: Autos, vor denen man ausweicht. race: niemand betritt die Fahrbahn
  update(dt, me, cars, race) {
    const near = this.near = this.M.town(me.x, me.z) > .02 || Math.abs(-me.x - 1200) < 1100 && Math.abs(me.z + 2700) < 1100; this.tick++; if (!near) { if (this.any) for (const o of this.items) o.on = false; this.any = false; return; } this.any = true;
    if (this.tick % 15 === 1) this.seat(me); const first = this.first; if (this.tick % 45 === 0) this.first = false;
    for (let n = 0; n < COUNT; n++) {
      const o = this.items[n]; if (!o.on) { if (first || (this.tick + n) % 20 === 0) this.spawn(o, me, first); continue; } if ((this.tick + n) % 30 === 0 && (Math.hypot(o.x - me.x, o.z - me.z) > 165 || this.wall(o.x, o.z))) { // zu weit weg oder in eine Hauswand geraten
        o.on = false; continue; }
      let gx = o.tx + o.jx - o.x, gz = o.tz + o.jz - o.z, vx = 0, vz = 0; const left = o.ax ? Math.abs(gx) : Math.abs(gz), run = o.road ? 1.25 : 1; o.pose = 0;
      if (o.look > 0 && o.last === 'go') { o.look -= o.v * dt; if (o.look <= 0) { o.wait = 5 + this.r() * 14; o.stop = true; o.turn = this.r(); } }
      if (o.stop) { o.wait -= dt; if (o.wait <= 0) o.stop = false; else { const out = o.turn < .7 ? 1 : -1, f = o.ax ? [0, o.b * out] : [o.a * out, 0]; o.face = Math.atan2(f[0], f[1]); if (o.turn > .45 && o.turn < .7) o.pose = 2; } }
      else if (o.next) { const [k, , , , , ax, road] = o.next; if (k === 'go' || !road || !race && this.signals.walk(`c${o.i}${o.j}`, ax)) this.start(o); else { o.wait += dt; o.face = Math.atan2(ax ? -o.a : 0, ax ? 0 : -o.b); if (race || o.wait > 45) this.next(o, race); } }
      else if (left < .5) { o.road = false; this.next(o, race); }
      else { const d = Math.sign(o.ax ? gx : gz) * o.v * run, side = clamp(o.ax ? gz : gx, -1, 1) * .9; if (o.ax) { vx = d; vz = side; } else { vz = d; vx = side; } }
      // Ausweichen: Kommt ein Auto innerhalb einer Sekunde näher als gut zwei Meter, quer zur Fahrtrichtung weg
      let hop = false; for (const c of cars) { const dx = o.x - c.x, dz = o.z - c.z; if (Math.abs(dx) > 70 || Math.abs(dz) > 70 || c.air) continue; const v = Math.hypot(c.vx, c.vz); if (v < 1.2) continue; const ex = c.vx / v, ez = c.vz / v, a = dx * ex + dz * ez, l = dx * ez - dz * ex; if (a < -2.6 || a > 4 + v * 1.1 || Math.abs(l) > 2.6) { if (o.scare < .2 && v > 9 && a > -3 && a < 14 && Math.abs(l) < 5) o.scare = .35; continue; } const s = l === 0 ? 1 : Math.sign(l), need = 2.9 - Math.abs(l), time = Math.max(.12, (a - 2.4) / v), w = clamp(need / time, 3.2, 9); vx = ez * s * w; vz = -ex * s * w; o.scare = 1; o.flee = .5; hop = true; }
      if (!hop && o.flee > 0) { o.flee -= dt; vx = o.vx * .9; vz = o.vz * .9; } o.scare = Math.max(0, o.scare - dt * 1.1);
      // Hauswand: nicht hineinlaufen
      if ((o.flee > 0 || hop) && this.wall(o.x + vx * dt * 3, o.z + vz * dt * 3)) { if (!this.wall(o.x + vx * dt * 3, o.z)) vz = 0; else if (!this.wall(o.x, o.z + vz * dt * 3)) vx = 0; else vx = vz = 0; }
      const q = Math.min(1, dt * (hop ? 30 : 7)); o.vx += (vx - o.vx) * q; o.vz += (vz - o.vz) * q; o.x += o.vx * dt; o.z += o.vz * dt; o.y += (CITY.y + this.M.street.deck(o.x, o.z) - o.y) * Math.min(1, dt * 14); for (const c of cars) if (!c.air && Math.abs(o.x - c.x) < 6 && Math.abs(o.z - c.z) < 6) this.push(o, c, o.x - c.x, o.z - c.z, dt); const sp = Math.hypot(o.vx, o.vz), yaw = sp > .3 ? Math.atan2(o.vx, o.vz) : o.face ?? o.yaw; o.yaw += clamp(wrap(yaw - o.yaw), -dt * 7, dt * 7); o.ph += dt * (sp > .1 ? 2 + sp * 3.1 : 1.6); o.am += (Math.min(1.5, sp / 1.35) - o.am) * Math.min(1, dt * 8);
    }
  }
  // Letzte Sicherung: Der Umriss des Autos schiebt jeden zur Seite, niemand wird überfahren
  push(o, c, dx, dz, dt) { const s = Math.sin(c.yaw), k = Math.cos(c.yaw), a = dx * s + dz * k, l = dx * k - dz * s; const go = (c.vx * s + c.vz * k) * dt * 1.5; if (a > 2.5 + Math.max(0, go) || a < -2.5 + Math.min(0, go) || Math.abs(l) > 1.4) return; /* go: Weg des Autos bis zum nächsten Schritt */ const t = l < 0 ? -1.42 : 1.42; let x = c.x + s * a + k * t, z = c.z + k * a - s * t; if (this.wall(x, z)) { x = c.x + s * a - k * t; z = c.z + k * a + s * t; } o.x = x; o.z = z; o.scare = 1; }
  wall(x, z) { for (const w of this.M.solids(x, z)) if (w.w > 4 && Math.abs((x - w.x) * w.c - (z - w.z) * w.s) < w.w + .25 && Math.abs((x - w.x) * w.s + (z - w.z) * w.c) < w.l + .25) return true; return false; }
  // Gäste sitzen an den nächsten Cafétischen
  seat(me) { const l = this.seats.filter(s => Math.abs(s.x - me.x) + Math.abs(s.z - me.z) < 170); for (let i = 0; i < SIT; i++) { const o = this.items[COUNT + i], s = l[i]; o.on = !!s && (s.x * 7.3 % 1 + 1) % 1 > .25; if (s) Object.assign(o, { x: s.x, z: s.z, y: s.y, yaw: s.yaw, pose: 1, vx: 0, vz: 0, am: 0, ph: this.tick * .02 + i, scare: 0 }); } }
  reset() { for (const o of this.items) o.on = false; this.first = true; this.tick = 0; }
  // lag: Sekunden seit dem letzten Rechenschritt
  draw(lag, eye) {
    const n = this.nets.map(() => 0); if (this.near) for (const o of this.items) { if (!o.on) continue; const K = o.k + (Math.abs(o.x - eye.x) + Math.abs(o.z - eye.z) > this.far ? this.kinds : 0), m = this.nets[K], i = n[K]++, g = m.geometry.attributes; this.m4.compose(this.p.set(o.x + o.vx * lag, o.y + (o.scare > .6 ? .12 : 0), o.z + o.vz * lag), this.q.setFromAxisAngle(this.up, o.yaw), this.s.set(o.h, o.h, o.h)); m.setMatrixAt(i, this.m4); g.pa.setXYZW(i, o.ph, o.am, o.pose, Math.min(1, o.scare)); if (m.who?.[i] !== o) { (m.who ??= [])[i] = o; g.c1.setXYZ(i, o.c1.r, o.c1.g, o.c1.b); g.c1.needsUpdate = true; if (g.c2) { g.c2.setXYZ(i, o.c2.r, o.c2.g, o.c2.b); g.c3.setXYZ(i, o.c3.r, o.c3.g, o.c3.b); g.c2.needsUpdate = g.c3.needsUpdate = true; } } }
    this.nets.forEach((m, k) => { m.count = n[k]; m.visible = n[k] > 0; m.instanceMatrix.needsUpdate = m.geometry.attributes.pa.needsUpdate = true; });
  }
}
