// Straßenraum der Großstadt: Fahrbahn mit Quergefälle zur Rinne, Bordsteine, Gehwege, Straßenabläufe und Schachtdeckel.
// Die Stadt ist ein ebenes Raster (CITY). Der Gehweg liegt WALK über der Stadthöhe, die Fahrbahn darunter; daher kommt die Bordsteinkante.
import * as THREE from '../vendor/three.module.js';
import { CITY, SITES } from './map.js';
import { Batch, at, box, MET, CON } from './props.js';
export const WALK = .06, HALF = 7, FLAT = -.06, CROWN = .03, GUTTER = -.1; // Höhen: Gehweg, Kreuzung, Straßenmitte, Rinne
const ss = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); }, { x0, n0, step, nx, ny } = CITY;
// Höhe der Fahrbahn: lat quer zur Mitte, t Meter bis zur nächsten Kreuzungsmitte. Kreuzung und Zebrastreifen sind eben
export const profile = (lat, t) => { const k = ss(13.6, 26, t); return FLAT + (CROWN + (GUTTER - CROWN) * Math.min(1, Math.abs(lat) / HALF) - FLAT) * k; };
// Landstraßen laufen am Stadtrand auf Kreuzungshöhe aus
export const ease = t => FLAT * (1 - ss(13, 32, t));
export const cityNode = id => /^c\d\d$/.test(id);
export function makeStreet(M) {
  // Arme je Kreuzung nach +x, -x, +z, -z: 1 Stadtstraße, 2 andere Straße, 0 keine
  const arms = new Uint8Array(nx * ny * 4), slot = (i, j, dx, dz) => (i * ny + j) * 4 + (dx ? dx > 0 ? 0 : 1 : dz > 0 ? 2 : 3);
  for (const n of Object.values(M.nodes)) if (cityNode(n.id)) for (const [e, d] of n.out) { const i = d > 0 ? 3 : e.n - 4, tx = e.tx[i] * d, tz = e.tz[i] * d, x = Math.abs(tx) > Math.abs(tz); arms[slot(+n.id[1], +n.id[2], x ? Math.sign(tx) : 0, x ? 0 : Math.sign(tz))] = e.kind === 'city' ? 1 : 2; }
  // Höhe über der Stadthöhe an einem Punkt; außerhalb von Straße und Gehweg 0. Die Kante ist für das Auto ein kurzer Anstieg statt einer Stufe
  const over = (d, y) => d > 9 ? 0 : y + (WALK - y) * ss(0, .8, d);
  function deck(x, z) {
    const u = (-x - x0) / step, v = (z - n0) / step, i = Math.round(u), j = Math.round(v); if (i < 0 || j < 0 || i >= nx || j >= ny) return 0;
    const a = x + x0 + i * step, b = z - n0 - j * step, A = Math.abs(a), B = Math.abs(b); if (A > 16 && B > 16) return 0; if (A <= HALF && B <= HALF) return FLAT;
    const X = arms[slot(i, j, Math.sign(a) || 1, 0)], Z = arms[slot(i, j, 0, Math.sign(b) || 1)];
    let h = 0, hit = false; if (Z === 1 && A <= HALF) return profile(a, B); if (X === 1 && B <= HALF) return profile(b, A);
    if (Z === 2 && A < 9) return ease(B); if (X === 2 && B < 9) return ease(A);
    // Gehweg: neben einer Stadtstraße, an einer Ecke oder an der geschlossenen Seite einer Einmündung
    let d = 1e9, y = GUTTER; if (Z === 1) { d = A - HALF; y = profile(HALF, B); } if (X === 1 && B - HALF < d) { d = B - HALF; y = profile(HALF, A); } if (B < 16 && A < 16) d = Math.min(d, Math.max(A - HALF, B - HALF)); return d < 9 ? over(d, y) : 0;
  }
  return { arms, slot, deck };
}
// Steine: Bord aus Granit, Streifen aus Kleinpflaster, Platten im Verband, dazu Fugen, Flecken und Moos. vWk: Abstand von der Kante, Meter entlang
export const PAVING = `vec3 gN=normalize(vWN),gG=vec3(0.),sC;float gD=distance(vWP,cameraPosition),sR,sO;{vec2 p=vWP.xz,dx=dFdx(p),dy=dFdy(p);float px=max(length(dx),length(dy)),near=1.-smoothstep(14.,60.,gD),d=vWk.x,up=step(.5,gN.y);Sf t=two(6.,p,dx,dy,5.,near,4.);vec3 tone;vec2 q,sz;float jw,rnd;
 if(up<.5||d<.17){q=vec2(vWk.y,.5);sz=vec2(1.,1.);tone=vec3(1.12,1.1,1.07);jw=.0035;}
 else if(d<1.2||d>5.&&d<5.9){sz=vec2(.1,.1);q=p/sz;q.x+=.5*mod(floor(q.y),2.)+(hh(vec2(floor(q.y),3.))-.5)*.3;tone=vec3(.6,.6,.62);jw=.011;}
 else if(d<5.){sz=vec2(.6,.4);q=p/sz;q.x+=.5*mod(floor(q.y),2.);tone=vec3(1.02,1.,.95);jw=.006;}
 else{sz=vec2(1.5,1.5);q=p/sz;tone=vec3(.84,.83,.8);jw=.008;}
 vec2 c=floor(q),f=fract(q)-.5,e=(.5-abs(f))*sz;if(up<.5||d<.17)e.y=1.;rnd=hh(c+7.);float m=min(e.x,e.y),soft=max(px*.7,.0025),j=(1.-smoothstep(jw-soft,jw+soft,m))*min(1.,jw*2./max(px,1e-4)),fine=1.-smoothstep(.02,.09,px/sz.y);
 float big=nn(p*.7),mid_=nn(p*3.1+5.);tone*=mix(1.,.8+.4*rnd,mix(.35,1.,fine));sC=t.c*tone*(.8+.36*big);sC*=1.-.22*smoothstep(.55,.85,mid_);
 vec2 g=floor(p*2.6),o=fract(p*2.6)-.5-(vec2(hh(g+2.),hh(g+9.))-.5)*.7;sC*=1.-.42*step(.86,hh(g+31.))*(1.-smoothstep(.045,.06,length(o)))*step(.17,d); // Kaugummi
 vec3 moss=mix(vec3(.035,.033,.028),vec3(.03,.045,.014),smoothstep(.5,.75,nn(p*.45+20.)));sC=mix(sC,moss,j*.62);
 vec2 w=smoothstep(vec2(jw*2.6),vec2(jw),e)*near*fine;gG=vec3(t.g.x,0.,t.g.y)*.6+vec3(sign(f.x)*w.x,0.,sign(f.y)*w.y)*.55*step(.17,d);
 sR=mix(.86,.97,j);sO=t.o*(1.-.45*j)*mix(.72,1.,smoothstep(0.,.05,up<.5?0.:1.));}`;
export function buildStreet(scene, M, mats, parts, fine) {
  const S = M.street, pos = [], wk = [], Y = CITY.y, WIDE = 9, node = (i, j) => [-(x0 + i * step), n0 + j * step], tri = (a, b, c) => { pos.push(...a.p, ...b.p, ...c.p); wk.push(...a.w, ...b.w, ...c.w); };
  // Bordkante aus Stützstellen. Jede: Punkt auf der Kante, Richtung nach innen, eigene Lage für Ring und Ende, Absenkung 0..1 bis auf Höhe low
  const lay = list => {
    const row = o => { const { x, z, nx: a, nz: b, k = 0, low = 0, s } = o, T = WALK + (low - WALK) * k, V = (d, y, X = x + a * d, Z = z + b * d) => ({ p: [X, Y + y, Z], w: [d, s] }); const r = o.ring ?? [x + a * 1.5, z + b * 1.5], e = o.end ?? [x + a * WIDE, z + b * WIDE]; const out = [V(0, -.18), V(0, T - .025), V(.025, T), V(.16, T), V(1.5, WALK, ...r), { p: [e[0], Y + WALK, e[1]], w: [o.end ? 4.9 : WIDE, s] }]; if (!o.end) out.push(V(WIDE + 1.5, -.8)); return out; };
    for (let i = 0; i < list.length - 1; i++) { const a = row(list[i]), b = row(list[i + 1]); for (let r = 0; r < Math.min(a.length, b.length) - 1; r++) { const q = [a[r], a[r + 1], b[r + 1], b[r]], [A, B, C] = q.map(v => v.p), ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vz = C[2] - A[2], vy = C[1] - A[1], ny = uz * vx - ux * vz, flip = Math.abs(ny) > 1e-7 ? ny < 0 : (uy * vz - uz * vy) * list[i].nx + (ux * vy - uy * vx) * list[i].nz > 0; if (flip) { tri(q[0], q[2], q[1]); tri(q[0], q[3], q[2]); } else { tri(q[0], q[1], q[2]); tri(q[0], q[2], q[3]); } } }
  };
  // Gerade Kante von A nach B mit Absenkungen an Einfahrten
  const straight = (x, z, tx, tz, L, a, b) => { const cut = SITES.map(s => { const [fx, fz] = s.f, lx = s.ox - x, lz = s.oz - z; return fx === -a && fz === -b && Math.abs(lx * a + lz * b - 6) < 4 ? [lx * tx + lz * tz, s.w / 2 - 2] : null; }).filter(c => c && c[0] > -c[1] && c[0] < L + c[1]); const l = [0, L]; for (const [m, w] of cut) l.push(m - w, m - w + 1, m + w - 1, m + w); lay(l.filter(s => s >= 0 && s <= L).sort((p, q) => p - q).map(s => ({ x: x + tx * s, z: z + tz * s, nx: a, nz: b, s, low: GUTTER + .03, k: cut.some(([m, w]) => Math.abs(s - m) < w - .5) ? 1 : 0 }))); };
  const R = 1.2, Q = 13, drains = [], lids = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const [X, Z] = node(i, j), arm = (dx, dz) => S.arms[S.slot(i, j, dx, dz)];
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = arm(dx, dz), px = Math.abs(dz), pz = Math.abs(dx); if (!k) { lay([-HALF, HALF].map(s => ({ x: X + dx * HALF + px * s, z: Z + dz * HALF + pz * s, nx: dx, nz: dz, s }))); continue; }
      // Jede Straße einmal, von der Kreuzung mit dem kleineren x oder z aus
      if (k === 1 && dx + dz > 0) { const L = step - 2 * Q; for (const q of [1, -1]) { const x = X + dx * Q + px * q * HALF, z = Z + dz * Q + pz * q * HALF; straight(x, z, dx, dz, L, px * q, pz * q); for (let s = 9 + (q > 0 ? 0 : 12); s < L - 4; s += 24) drains.push([X + dx * (Q + s) + px * q * (HALF - .2), Z + dz * (Q + s) + pz * q * (HALF - .2), dx ? Math.PI / 2 : 0, profile(HALF - .2, Math.min(Q + s, step - Q - s))]); } for (const s of [38, 97, 156]) lids.push([X + dx * s + px * 1.9, Z + dz * s + pz * 1.9, s, profile(1.9, Math.min(s, step - s))]); }
    }
    for (const a of [1, -1]) for (const b of [1, -1]) {
      const ax = arm(a, 0), az = arm(0, b), P = (x, z, nx, nz, ring, s) => { const on = v => v > 8.1 && v < 11.5 ? 1 : 0, k = nx && nz ? 0 : on(nx ? z : x); return { x: X + a * x, z: Z + b * z, nx: a * nx, nz: b * nz, ring: [X + a * ring[0], Z + b * ring[1]], end: [X + a * Q, Z + b * Q], s, k, low: FLAT + .03 }; }, l = [];
      if (az) for (const z of [13, 12.1, 11.4, 8.3]) l.push(P(HALF, z, 1, 0, [8.5, Math.max(z, 8.5)], 13 - z));
      if (ax && az) { for (let t = 0; t <= 8; t++) { const w = t / 8 * Math.PI / 2, c = Math.cos(w), s = Math.sin(w); l.push(P(HALF + R - c * R, HALF + R - s * R, c, s, [8.5, 8.5], 4.8 + w * R)); } } else if (az) l.push(P(HALF, HALF, 1, 0, [8.5, HALF], 6));
      if (ax) { if (!az) l.push(P(HALF, HALF, 0, 1, [HALF, 8.5], 0)); for (const x of [8.3, 11.4, 12.1, 13]) l.push(P(x, HALF, 0, 1, [Math.max(x, 8.5), 8.5], x - 1.5)); }
      if (l.length) { lay(l); const e = l.at(-1), o = l[0], add = (x, z) => ({ p: [X + a * x, Y + WALK, Z + b * z], w: [4.9, 0] }), T = (A, B, C) => a * b > 0 ? tri(A, C, B) : tri(A, B, C); if (!ax) T(add(HALF, HALF), add(Q, HALF), add(Q, Q)); if (!az) T(add(HALF, HALF), add(Q, Q), add(HALF, Q)); }
      else { const v = (x, z) => ({ p: [X + a * x, Y + WALK, Z + b * z], w: [4.9, 0] }), q = [v(HALF, HALF), v(16, HALF), v(16, 16), v(HALF, 16)]; if (a * b > 0) { tri(q[0], q[2], q[1]); tri(q[0], q[3], q[2]); } else { tri(q[0], q[1], q[2]); tri(q[0], q[2], q[3]); } }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('wk', new THREE.Float32BufferAttribute(wk, 2)); g.computeVertexNormals(); const m = new THREE.Mesh(g, mats.walk); m.receiveShadow = true; m.layers.set(1); m.matrixAutoUpdate = false; scene.add(m);

  // Straßenablauf 50 x 30 cm in der Rinne, Schachtdeckel 62 cm mit Riffelung
  const kit = f => { const b = new Batch(); f((geo, mat, c, l) => b.add(geo, mat, c, l)); return b.geo(); }, IRON = 0x55585a, DARK = 0x020202;
  const drain = kit(put => { put(box(.4, .01, .56), at(0, -.002, 0), DARK, 40 + CON); for (const s of [-1, 1]) { put(box(.045, .03, .56), at(s * .178, .003, 0), IRON, MET); put(box(.36, .03, .045), at(0, .003, s * .258), IRON, MET); } for (let k = -3; k <= 3; k++) put(box(.32, .022, .032), at(0, .004, k * .066), IRON, MET); put(box(.03, .02, .48), at(0, .003, 0), IRON, MET); });
  const lid = kit(put => { put(new THREE.CylinderGeometry(.4, .42, .02, 28), at(0, 0, 0), 0x6e6c66, CON); put(new THREE.CylinderGeometry(.33, .33, .024, 28), at(0, .001, 0), DARK, 40 + CON); put(new THREE.CylinderGeometry(.318, .318, .03, 28), at(0, .001, 0), 0x3c3f41, MET); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (Math.hypot(a, b) < 2.6) put(box(.07, .008, .07), at(a * .11, .018, b * .11, 0, (a + b) % 2 ? .785 : 0), IRON, MET); for (const s of [-1, 1]) put(box(.05, .01, .02), at(s * .27, .017, 0), DARK, 40 + CON); });
  const nets = [], m4 = new THREE.Matrix4(), e = new THREE.Euler(), set = (geo, list, tilt) => { for (const l of Object.values(Object.groupBy(list, q => Math.floor(q[0] / 105) + ',' + Math.floor(q[1] / 105)))) { const im = new THREE.InstancedMesh(geo, parts, l.length); l.forEach((q, i) => im.setMatrixAt(i, m4.makeRotationFromEuler(e.set(0, q[2], 0)).setPosition(q[0], Y + q[3] + .008, q[1]))); im.receiveShadow = true; im.computeBoundingSphere(); im.layers.set(1); im.visible = false; scene.add(im); nets.push(im); } }; set(drain, drains); set(lid, lids);
  return { drains, lids, update: (eye, k = 1) => { for (const n of nets) { const s = n.boundingSphere; n.visible = Math.hypot(s.center.x - eye.x, s.center.z - eye.z) < s.radius + 70 * k; } } };
}
