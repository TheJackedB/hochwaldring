// Ampeln der Großstadt: ein gemeinsamer Takt für Verkehr, Fußgänger und Anzeige. Die Leuchten rechnet der Shader aus derselben Uhr.
import * as THREE from '../vendor/three.module.js';
import { Batch, at, box, MET, CON, W } from './props.js';
import { patch } from './gfx.js';
import { CITY } from './map.js';
import { FLAT } from './street.js';
// Umlauf in Sekunden: Grün, Gelb, alles Rot; danach dasselbe für die Querrichtung
export const GREEN = 13, AMBER = 2, HALF = 17, CYCLE = HALF * 2, STOP = 15.8;
export const phase = t => { t = ((t % CYCLE) + CYCLE) % CYCLE; return t < GREEN ? 'g' : t < GREEN + AMBER ? 'y' : t > CYCLE - 1.2 ? 'a' : 'r'; }; // a = Rot-Gelb
export class Signals {
  constructor(scene, M, parts) {
    this.t = 0; this.time = { value: 0 }; this.at = new Map(); const arms = [];
    for (const n of Object.values(M.nodes)) { if (!/^c\d\d$/.test(n.id) || n.out.length < 3) continue; const o = (+n.id[1] * 5 + +n.id[2] * 7) % CYCLE; this.at.set(n.id, o); for (const [e, d] of n.out) { const i = d > 0 ? 3 : e.n - 4, tx = e.tx[i] * d, tz = e.tz[i] * d; arms.push({ n, o, x: Math.abs(tx) > Math.abs(tz), dx: Math.abs(tx) > Math.abs(tz) ? Math.sign(tx) : 0, dz: Math.abs(tx) > Math.abs(tz) ? 0 : Math.sign(tz) }); } }
    this.arms = arms;
    // Mast rechts vor der Kreuzung mit Ausleger über der Fahrbahn; +z zeigt zu den wartenden Autos, die Fahrbahn liegt bei +x
    const b = new Batch(), put = (g, m, c, l) => b.add(g, m, c, l), G = 0x2b3136; put(new THREE.CylinderGeometry(.075, .11, 6.2, 10), at(0, 3.1, 0), 0x5a6268, MET); put(new THREE.CylinderGeometry(.18, .22, .3, 10), at(0, .1, 0), W, CON); put(new THREE.CylinderGeometry(.05, .06, 4.8, 8).rotateZ(Math.PI / 2), at(2.35, 6, 0), 0x5a6268, MET); const heads = [[0, 2.95, .2], [4.5, 5.85, .16]];
    for (const [x, y, z] of heads) { put(box(.34, 1.02, .22), at(x, y, z), G, 40 + MET); if (y > 5) put(box(.62, 1.3, .03), at(x, y, z - .13), 0x101418, 40 + MET); for (const k of [-1, 0, 1]) put(new THREE.CylinderGeometry(.135, .135, .2, 12, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), at(x, y + k * .31, z + .19), 0x14181b, 40 + MET); }
    put(box(.26, .56, .2), at(-.02, 2.3, -.2), G, 40 + MET); put(box(.2, .56, .26), at(.2, 2.3, -.02), G, 40 + MET); put(box(.12, .2, .1), at(0, 1.05, .12), 0xe0b01a, 40 + MET);
    const F = a => new THREE.Matrix4().makeRotationY(Math.atan2(a.dx, a.dz)).setPosition(a.n.x + a.dx * 13.1 + a.dz * 7.9, a.n.y + .02, a.n.z + a.dz * 13.1 - a.dx * 7.9), geo = b.geo(), groups = Object.values(Object.groupBy(arms, a => Math.floor(a.n.x / 450) + ',' + Math.floor(a.n.z / 450)));
    // Leuchten: Art 0 rot, 1 gelb, 2 grün, 3 Fußgänger rot, 4 Fußgänger grün
    const disc = new THREE.CircleGeometry(1, 14), lit = [], add = (x, y, z, r, k, turn) => lit.push([at(x, y, z, 0, turn).scale(new THREE.Vector3(r, r, r)), k]); for (const [x, y, z] of heads) for (let k = 0; k < 3; k++) add(-x, y + .31 * (1 - k), z + .115, .115, k, 0); add(.02, 2.43, -.31, .1, 3, Math.PI); add(.02, 2.17, -.31, .1, 4, Math.PI); add(-.31, 2.43, -.02, .1, 13, -Math.PI / 2); add(-.31, 2.17, -.02, .1, 14, -Math.PI / 2);
    const lm = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), clock = this.time; lm.customProgramCacheKey = () => 'signal'; lm.onBeforeCompile = s => { s.uniforms.uSig = clock; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 sg;flat varying vec2 vSg;varying vec2 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSg=sg;vQ=position.xy;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSig;flat varying vec2 vSg;varying vec2 vQ;').replace('#include <color_fragment>', `float cross_=step(9.5,vSg.x),k=vSg.x-cross_*10.,t=mod(uSig+vSg.y+cross_*${HALF.toFixed(1)},${CYCLE.toFixed(1)}),g=step(t,${GREEN.toFixed(1)}),ye=step(${GREEN.toFixed(1)},t)*step(t,${(GREEN + AMBER).toFixed(1)}),ra=step(${(CYCLE - 1.2).toFixed(1)},t),wk=step(t,4.5);
        float on=k<.5?1.-g-ye:k<1.5?max(ye,ra):k<2.5?g:k<3.5?1.-wk:wk;vec3 c=k<.5||k>2.5&&k<3.5?vec3(1.,.05,.03):k<1.5?vec3(1.,.5,.02):vec3(.05,1.,.42);if(k>2.5){vec2 q=vQ*1.1;float m=step(length(q-vec2(0.,.62)),.2);m=max(m,step(abs(q.x),.17)*step(abs(q.y-.08),.34));m=max(m,step(abs(abs(q.x)-(k>3.5?.12-.28*(q.y+.25):.09)),.08)*step(-.85,q.y)*step(q.y,-.2));on*=m;}diffuseColor.rgb=c*(on*3.2*(1.-.35*dot(vQ,vQ))+.035);`); };
    this.meshes = []; const m4 = new THREE.Matrix4(); { const g = geo, p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { p.setX(i, -p.getX(i)); n.setX(i, -n.getX(i)); } for (const k of ['position', 'normal', 'color', 'ml']) { const a = g.attributes[k], s = a.itemSize, A = a.array; for (let i = 0; i < p.count; i += 3) for (let c = 0; c < s; c++) { const o = A[(i + 1) * s + c]; A[(i + 1) * s + c] = A[(i + 2) * s + c]; A[(i + 2) * s + c] = o; } } }
    for (const l of groups) { const m = new THREE.InstancedMesh(geo, parts, l.length); l.forEach((a, i) => m.setMatrixAt(i, F(a))); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m); const g = disc.clone(), n = l.length * lit.length, sg = new Float32Array(n * 2), q = new THREE.InstancedMesh(g, lm, n); let i = 0; for (const a of l) for (const [M4, k] of lit) { q.setMatrixAt(i, m4.multiplyMatrices(F(a), M4)); const own = k < 3 ? a.x : k < 10 ? a.x : !a.x; sg.set([k > 9 ? k - 10 : k, a.o + (own ? 0 : HALF)], i++ * 2); } g.setAttribute('sg', new THREE.InstancedBufferAttribute(sg, 2)); q.computeBoundingSphere(); scene.add(q); this.meshes.push(m, q); }
    for (const a of arms) M.block({ x: a.n.x + a.dx * 13.1 + a.dz * 7.9, z: a.n.z + a.dz * 13.1 - a.dx * 7.9, r: .12 }, 4);
    // Zebrastreifen und Haltelinien
    const pos = [], quad = (a, l0, l1, w0, w1) => { const P = (l, w) => [a.n.x + a.dx * l + a.dz * w, a.n.y + FLAT + .022, a.n.z + a.dz * l - a.dx * w], q = [P(l0, w0), P(l0, w1), P(l1, w1), P(l1, w0)]; for (const i of [0, 2, 1, 0, 3, 2]) pos.push(...q[i]); }; for (const a of arms) { for (let w = -6.4; w < 6.3; w += 1.1) quad(a, 8, 11.4, w, w + .55); quad(a, 12.9, 13.35, .15, 6.6); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); const z = new THREE.Mesh(g, patch(new THREE.MeshStandardMaterial({ color: 0xc4c4bd, roughness: .8, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -10 }))); z.receiveShadow = true; z.layers.set(1); scene.add(z);
  }
  has(id) { return this.at.has(id); }
  // Farbe an Kreuzung id; alongX: Fahrt entlang der x-Achse
  color(id, alongX) { return phase(this.t + this.at.get(id) + (alongX ? 0 : HALF)); }
  // Fußgänger gehen nur in den ersten Sekunden von Grün los, damit sie drüben sind, bevor es umschaltet
  walk(id, alongX) { const o = this.at.get(id); if (o == null) return true; const t = (this.t + o + (alongX ? 0 : HALF)) % CYCLE; return t > .6 && t < 4.5; }
}
