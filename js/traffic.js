// Verkehr der offenen Welt: Autos fahren rechts auf dem Straßennetz, halten Abstand und biegen ab. Nach einem Unfall rutschen sie frei weiter.
import * as THREE from '../vendor/three.module.js';
import { Car, SPEC, collide } from './physics.js';
import { Batch, at, box } from './props.js';
import { patch } from './gfx.js';
import { rng } from './rand.js';
import { STOP } from './signals.js';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// ---------- Drei Bauformen: Kompaktwagen, Limousine, Lieferwagen. Lack weiß, die Farbe kommt je Auto
function body({ L, H, w, side, glass, r }) {
  const b = new Batch(), l = new Batch(), ex = (p, wd, bev) => new THREE.ExtrudeGeometry(new THREE.Shape(p.map(q => new THREE.Vector2(...q))), { depth: wd - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 3 }).translate(0, 0, -wd / 2 + bev).rotateY(-Math.PI / 2), put = (g, m, c) => b.add(g, m, c, 0);
  put(ex(side, w, .09), at(), 0xffffff); put(ex(glass, w - .22, .1), at(), 0x0a0d10); const top = glass.filter(p => p[1] > H - .3), a = Math.min(...top.map(p => p[0])), z = Math.max(...top.map(p => p[0])); put(box(w - .3, .05, z - a + .1), at(0, H + .09, (a + z) / 2), 0xffffff); for (const s of [-1, 1]) for (const [p, q] of [[glass[0], glass[1]], [glass.at(-1), glass.at(-2)]]) put(box(.07, Math.hypot(p[0] - q[0], p[1] - q[1]) + .1, .08), at(s * (w / 2 - .11), (p[1] + q[1]) / 2, (p[0] + q[0]) / 2, Math.atan2(q[0] - p[0], q[1] - p[1])), 0xffffff);
  for (const x of [-1, 1]) for (const q of [r[0], r[1]]) { put(new THREE.CylinderGeometry(.33, .33, .22, 18).rotateZ(Math.PI / 2), at(x * (w / 2 - .08), .33, q), 0x0c0c0d); put(new THREE.CylinderGeometry(.21, .21, .03, 10).rotateZ(Math.PI / 2), at(x * (w / 2 + .035), .33, q), 0x9aa0a6); put(new THREE.CylinderGeometry(.4, .4, .05, 18).rotateZ(Math.PI / 2), at(x * (w / 2 + .005), .36, q), 0x08090a); }
  const f = L / 2, hl = side.find(p => p[0] > f - .4 && p[1] > .5)?.[1] ?? .7; put(box(w - .3, .14, .06), at(0, .42, f + .08), 0x101214); put(box(w - .5, .12, .06), at(0, .4, -f - .08), 0x101214); put(box(.5, .11, .02), at(0, .52, f + .11), 0xe8e8e4); put(box(.5, .11, .02), at(0, .66, -f - .11), 0xe8e8e4); for (const s of [-1, 1]) { put(box(.16, .12, .2), at(s * (w / 2 + .1), glass[0][1] + .06, glass.at(-1)[0] - .25), 0xffffff); l.add(box(.36, .13, .1), at(s * (w / 2 - .3), hl - .06, f + .05), 0xfff2d8, 0); l.add(box(.3, .15, .1), at(s * (w / 2 - .26), hl, -f - .05), 0xc01008, 0); }
  return [b.geo(), l.geo()];
}
const FORMS = [
  { L: 4, H: 1.42, w: 1.75, r: [1.22, -1.22], side: [[-1.95, .3], [1.95, .3], [1.98, .62], [1.8, .74], [1.1, .86], [-1.85, .92], [-1.98, .7]], glass: [[-1.75, .86], [-1.35, 1.4], [.1, 1.42], [1, .86]] },
  { L: 4.6, H: 1.4, w: 1.8, r: [1.38, -1.35], side: [[-2.25, .3], [2.25, .3], [2.28, .6], [2.1, .72], [1.1, .85], [-1.5, .9], [-2.2, .88], [-2.28, .66]], glass: [[-1.75, .85], [-1, 1.38], [.15, 1.4], [1.05, .82]] },
  { L: 5.2, H: 2.1, w: 1.95, r: [1.75, -1.55], side: [[-2.55, .32], [2.5, .32], [2.55, .8], [2.1, 1.08], [1.5, 1.98], [1.2, 2.1], [-2.5, 2.1], [-2.58, 1.9]], glass: [[.85, 1.15], [.9, 1.85], [1.38, 1.85], [1.86, 1.15]] },
];
const PAINT = [0xc8ccd0, 0x23272c, 0x8a9096, 0xe9e7e0, 0x274b7a, 0x7d1a18, 0x4a5a48, 0x1a1c20, 0x9c8a6a, 0x2f6d7a], MASS = [1150, 1500, 2100];
export class Traffic {
  constructor(scene, M, count = 34) {
    this.M = M; this.r = rng(Date.now() & 65535); this.items = []; this.on = true; const mat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .32, metalness: .25 })), lm = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1.6, 1.6, 1.6) }); this.nets = FORMS.map(f => { const [g, l] = body(f); return [new THREE.InstancedMesh(g, mat, count), new THREE.InstancedMesh(l, lm, count)]; });
    for (const p of this.nets) for (const m of p) { m.count = 0; m.frustumCulled = false; m.castShadow = m === p[0]; m.receiveShadow = true; m.setColorAt(0, new THREE.Color(1, 1, 1)); scene.add(m); }
    for (let i = 0; i < count; i++) { const k = [0, 1, 0, 1, 2][i % 5], car = new Car({ spec: { ...SPEC, m: MASS[k] } }); this.items.push({ k, car, col: new THREE.Color(PAINT[i % PAINT.length]), mode: 'off', v: 0, s: 0, prev: null, y: 0, t: 0 }); } this.m4 = new THREE.Matrix4(); this.eu = new THREE.Euler(0, 0, 0, 'YXZ'); this.q = new THREE.Quaternion(); this.p = new THREE.Vector3(); this.one = new THREE.Vector3(1, 1, 1); this.tick = 0; this.others = []; this.amb = new THREE.InstancedMesh(new THREE.BoxGeometry(.16, .1, .08), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 1.15, .02) }), count * 2); this.amb.count = 0; this.amb.frustumCulled = false; scene.add(this.amb); this.off4 = new THREE.Matrix4(); this.signals = null; this.people = []; this.park(scene, M);
  }
  // Am Straßenrand geparkt: je Häuserblock ein Netz, sichtbar nur in der Nähe
  park(scene, M) {
    const mat = this.nets[0][0].material, by = Object.groupBy(M.parked, o => o.k + ',' + Math.floor(o.x / 210) + ',' + Math.floor(o.z / 210)), c = new THREE.Color(); this.lots = Object.values(by).map(a => { const im = new THREE.InstancedMesh(this.nets[a[0].k][0].geometry, mat, a.length), lights = new THREE.InstancedMesh(this.nets[a[0].k][1].geometry, this.dim ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .2, color: 0x999999 }), a.length); a.forEach((o, i) => { this.m4.makeRotationY(o.yaw).setPosition(o.x, o.y + .02, o.z); im.setMatrixAt(i, this.m4); lights.setMatrixAt(i, this.m4); im.setColorAt(i, c.set(PAINT[o.v * PAINT.length | 0])); }); im.castShadow = im.receiveShadow = true; for (const m of [im, lights]) { m.computeBoundingSphere(); m.visible = false; scene.add(m); } const s = im.boundingSphere.center; return { m: [im, lights], x: s.x, z: s.z }; });
  }
  show(eye) { for (const l of this.lots) { const d = Math.abs(l.x - eye.x) + Math.abs(l.z - eye.z); l.m[0].visible = d < 420; l.m[1].visible = d < 300; l.m[0].castShadow = d < 190; } }
  // Rechte Fahrspur: auf der Schnellstraße zwei je Richtung
  lat(o) { return -o.dir * (o.e.kind === 'fast' ? (o.fast ? 2.4 : 6.6) : o.e.half * .48); }
  pose(e, s, dir, lat) { const f = clamp(s / e.ds, 0, e.n - 1.001), i = Math.floor(f), u = f - i, m = a => a[i] + (a[i + 1] - a[i]) * u, tx = m(e.tx), tz = m(e.tz); return { x: m(e.x) + tz * lat, z: m(e.z) - tx * lat, y: m(e.y), yaw: Math.atan2(tx * dir, tz * dir), tx: tx * dir, tz: tz * dir }; }
  spawn(o, me, first) {
    const pieces = this.near(me, first ? 60 : 280, 650); if (!pieces.length) return; const p = pieces[this.r() * pieces.length | 0], e = p.e; if (!e.v) return; const s = (p.a + (p.b - p.a) * this.r()) * e.ds; if (s < 25 || s > e.L - 25) return; const dir = this.r() > .5 ? 1 : -1; Object.assign(o, { e, dir, s, fast: this.r() > .6, mode: 'road', v: e.v * .8, k0: .85 + this.r() * .3, prev: null, lim: e.v, hit: false, miss: 0, next: null, sig: 0 });
    const q = this.pose(e, s, dir, this.lat(o)); if (Math.hypot(q.x - me.x, q.z - me.z) < (first ? 60 : 250) || this.items.some(b => b !== o && b.mode !== 'off' && Math.hypot(b.car.x - q.x, b.car.z - q.z) < 22)) { o.mode = 'off'; return; } o.car.place(q.x, q.z, q.yaw, o.v); o.y = q.y + this.M.street.deck(q.x, q.z);
  }
  near(me, a, b) { return this.pieces.filter(p => { const d = Math.hypot(p.x - me.x, p.z - me.z); return d > a && d < b; }); }
  // Am Straßenende: zufällige Weiterfahrt, geradeaus bevorzugt; Bogen durch die Kreuzung
  pick(o) {
    const n = o.dir > 0 ? o.e.b : o.e.a, A = o.car, out = n.out.filter(([e]) => e !== o.e && e.v), w = out.map(([e, d]) => { const i = d > 0 ? 3 : e.n - 4; return .15 + Math.max(0, Math.cos(wrap(Math.atan2(e.tx[i] * d, e.tz[i] * d) - A.yaw))) ** 2 * (e.kind === o.e.kind ? 3 : 1); }); let r = this.r() * w.reduce((a, b) => a + b, 0), k = 0; while (k < out.length - 1 && (r -= w[k]) > 0) k++; o.next = out[k] ?? null; o.sig = 0; if (!o.next) return; { const [e, d] = o.next, i = d > 0 ? 3 : e.n - 4, a = wrap(Math.atan2(e.tx[i] * d, e.tz[i] * d) - A.yaw); o.sig = Math.abs(a) > .5 ? Math.sign(a) : 0; }
  }
  turn(o) {
    if (!o.next) this.pick(o); if (!o.next) { o.mode = 'off'; return; } const n = o.dir > 0 ? o.e.b : o.e.a, [e, dir] = o.next; o.next = null; const s = dir > 0 ? this.gap(e, n) : e.L - this.gap(e, n), p = this.pose(o.e, o.s, o.dir, this.lat(o)); Object.assign(o, { e, dir, s }); const q = this.pose(e, s, dir, this.lat(o)), l = Math.hypot(q.x - p.x, q.z - p.z), c = l * .42; o.bez = [[p.x, p.z], [p.x + p.tx * c, p.z + p.tz * c], [q.x - q.tx * c, q.z - q.tz * c], [q.x, q.z]]; o.bl = l * (1 + .12 * Math.abs(wrap(q.yaw - p.yaw))); o.bs = 0; o.mode = 'turn'; o.y0 = p.y; o.y1 = q.y; o.lim = Math.abs(wrap(q.yaw - p.yaw)) > .5 ? 7.5 : e.v * .8;
  }
  gap(e, n) { return Math.max(...n.out.map(([q]) => q.half)) + 5; }
  update(dt, me) {
    if (!this.on) return; this.tick++; const slow = this.tick % 8 === 0, items = this.items;
    if (this.tick % 30 === 0) for (const [i, o] of items.entries()) { if (o.mode === 'off') { if (i < (this.M.town(me.x, me.z) > .5 ? 34 : 18)) this.spawn(o, me, this.first); continue; } const d = Math.hypot(o.car.x - me.x, o.car.z - me.z); if (d > 760 || (o.mode === 'free' && o.t > 6 && d > 140)) o.mode = 'off'; } if (this.tick % 240 === 0) this.first = false;
    for (const o of items) {
      if (o.mode === 'off') continue; const c = o.car; o.prev = [c.x, c.z, c.yaw, o.y];
      if (o.mode === 'free') { o.t += dt; const v = Math.hypot(c.vx, c.vz), f = Math.max(0, 1 - 6.5 * dt / Math.max(v, .1)); c.vx *= f; c.vz *= f; c.r *= 1 - 1.6 * dt; c.x += c.vx * dt; c.z += c.vz * dt; c.yaw += c.r * dt; o.y += (this.M.deck(c.x, c.z) - o.y) * Math.min(1, dt * 12); }
      else {
        if (slow) { const i = clamp(Math.round(o.s / o.e.ds) + o.dir * Math.ceil(o.v * .9 / o.e.ds), 0, o.e.n - 1); o.want = o.mode === 'turn' ? o.lim : Math.min(o.e.v * o.k0, Math.sqrt(3 / Math.max(1e-4, Math.abs(o.e.k[i])))); if (o.mode === 'road') { const rest = (o.dir > 0 ? o.e.L - o.s : o.s), n = o.dir > 0 ? o.e.b : o.e.a; if (rest < 60 && !o.next && n.out.length > 2) this.pick(o); if (n.out.length > 2) o.want = Math.min(o.want, Math.sqrt(81 + 2 * 2.6 * Math.max(0, rest - 14)));
            // Ampel: vor der Haltelinie stehen, bei Gelb nur weiter, wenn Bremsen nicht mehr reicht
            if (this.signals?.has(n.id) && rest > STOP - 1.2 && rest < 90) { const j = o.dir > 0 ? o.e.n - 4 : 3, c = this.signals.color(n.id, Math.abs(o.e.tx[j]) > .7); if (c === 'r' || c === 'a' || c === 'y' && rest - STOP > o.v * o.v / 9) o.want = Math.min(o.want, Math.sqrt(2 * 2.8 * Math.max(0, rest - STOP))); } }
          const sy = Math.sin(c.yaw), cy = Math.cos(c.yaw), see = (x, z, vx, vz, w = 0) => { const dx = x - c.x, dz = z - c.z, a = dx * sy + dz * cy; if (a < 2 || a > 9 + o.v * 1.6 || Math.abs(dx * cy - dz * sy) > 1.9 + w) return; o.want = Math.min(o.want, Math.max(0, vx * sy + vz * cy) + Math.max(0, a - 8) * .4); }; see(me.x, me.z, me.vx, me.vz); for (const b of this.others) see(b.x, b.z, b.vx, b.vz); o.jam = o.mode === 'turn' && o.v < .4 ? (o.jam ?? 0) + 8 * dt : 0; if (o.jam < 7) for (const b of items) if (b !== o && b.mode !== 'off') see(b.car.x, b.car.z, b.car.vx, b.car.vz); for (const b of this.people) if (b.road && Math.abs(b.x - c.x) < 30 && Math.abs(b.z - c.z) < 30) see(b.x + b.vx * .6, b.z + b.vz * .6, 0, 0, 1.4); }
        const w = o.want ?? o.v; o.v += clamp(w - o.v, -6.5 * dt, 2.2 * dt); let p;
        if (o.mode === 'turn') { o.bs += o.v * dt; const t = Math.min(1, o.bs / o.bl), u = 1 - t, B = o.bez, g = j => u * u * u * B[0][j] + 3 * u * u * t * B[1][j] + 3 * u * t * t * B[2][j] + t * t * t * B[3][j], h = j => 3 * u * u * (B[1][j] - B[0][j]) + 6 * u * t * (B[2][j] - B[1][j]) + 3 * t * t * (B[3][j] - B[2][j]); p = { x: g(0), z: g(1), y: o.y0 + (o.y1 - o.y0) * t, yaw: Math.atan2(h(0), h(1)) }; if (t >= 1) { o.mode = 'road'; o.sig = 0; } }
        else { o.s += o.dir * o.v * dt; const n = o.dir > 0 ? o.e.b : o.e.a; p = this.pose(o.e, o.s, o.dir, this.lat(o)); if ((o.dir > 0 ? o.e.L - o.s : o.s) < this.gap(o.e, n)) this.turn(o); }
        c.x = p.x; c.z = p.z; c.yaw = p.yaw; o.y = p.y + this.M.street.deck(p.x, p.z); c.vx = Math.sin(p.yaw) * o.v; c.vz = Math.cos(p.yaw) * o.v; c.r = 0; c.u = o.v; c.rpm = 1500 + o.v * 60; c.thr = .3;
      }
      if (Math.abs(c.x - me.x) + Math.abs(c.z - me.z) < 9 && !me.air) { const h = collide(me, c); if (h > .6) { this.crash = h; if (o.mode !== 'free') { o.mode = 'free'; o.t = 0; } } }
    }
  }
  // Knapp vorbei mit hohem Tempounterschied; je Auto einmal
  misses(me) { let n = 0; if (me.speed > 16) for (const o of this.items) { if (o.mode === 'off' || o.mode === 'free') continue; const d = Math.hypot(o.car.x - me.x, o.car.z - me.z); if (d < 3.6 && !o.miss && Math.hypot(o.car.vx - me.vx, o.car.vz - me.vz) > 9) { o.miss = 1; n++; } else if (d > 40) o.miss = 0; } return n; }
  draw(f) {
    const n = [0, 0, 0], lit = performance.now() % 700 < 380; let na = 0; if (this.on) for (const o of this.items) { if (o.mode === 'off') continue; const c = o.car, p = o.prev ?? [c.x, c.z, c.yaw, o.y], yaw = p[2] + wrap(c.yaw - p[2]) * f, x = p[0] + (c.x - p[0]) * f, z = p[1] + (c.z - p[1]) * f, y = p[3] + (o.y - p[3]) * f; if (!o.g || this.tick % 6 === 0) { const s = 1.6; o.g = Math.atan2(this.M.deck(x - Math.sin(yaw) * s, z - Math.cos(yaw) * s) - this.M.deck(x + Math.sin(yaw) * s, z + Math.cos(yaw) * s), 2 * s); }
      o.tilt = (o.tilt ?? 0) + (o.g - (o.tilt ?? 0)) * .2; this.m4.compose(this.p.set(x, y, z), this.q.setFromEuler(this.eu.set(o.tilt, yaw, 0)), this.one); const k = this.nets[o.k], i = n[o.k]++; k[0].setMatrixAt(i, this.m4); k[1].setMatrixAt(i, this.m4); k[0].setColorAt(i, o.col); if (o.sig && lit && o.mode !== 'free') { const F = FORMS[o.k]; for (const q of [1, -1]) this.amb.setMatrixAt(na++, this.off4.makeTranslation(o.sig * (F.w / 2 - .12), .56, q * (F.L / 2 + .06)).premultiply(this.m4)); } }
    this.amb.count = na; this.amb.visible = na > 0; this.amb.instanceMatrix.needsUpdate = true;
    this.nets.forEach((p, k) => { for (const m of p) { m.count = n[k]; m.visible = n[k] > 0; m.instanceMatrix.needsUpdate = true; if (m === p[0]) m.instanceColor.needsUpdate = true; } });
  }
  reset() { for (const o of this.items) o.mode = 'off'; this.first = true; this.tick = 29; }
}
