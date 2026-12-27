// Fertige 3D-Modelle: Dateien aus tools/models.py lesen. Quellen und Lizenzen: textures/README.md
import * as THREE from '../vendor/three.module.js';
import { OPEN } from './tracks.js';
import { LAYER } from './pbr.js';
// Aufbau: Länge und JSON-Verzeichnis, dann je Teil Orte (uint16), UV (uint16), Dreiecke (uint16), Normalen (int8), bei Menschen dazu Gelenkgewichte (4 × int8)
export function read(b) {
  const n = new DataView(b).getUint32(0, true), dir = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), out = {}; let o = 4 + n;
  for (const [name, nv, ni, lo, s, u0, us, joints] of dir) {
    const p = new Uint16Array(b, o, nv * 3), t = new Uint16Array(b, o + nv * 6, nv * 2), ix = new Uint16Array(b, o + nv * 10, ni), m = new Int8Array(b, o + nv * 10 + ni * 2, nv * 3), g = new THREE.BufferGeometry(); o += nv * 13 + ni * 2;
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(p, (v, i) => lo[i % 3] + v / 65535 * s[i % 3]), 3)); g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(t, (v, i) => u0[i % 2] + v / 65535 * us[i % 2]), 2)); g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(m, v => v / 127), 3)); g.setIndex(new THREE.BufferAttribute(ix, 1));
    if (joints) { const w = new Int8Array(b, o, nv * 4); g.setAttribute('jw', new THREE.BufferAttribute(new Int8Array(w), 4, true)); g.userData.joints = joints; o += nv * 4; } o += -(o - 4 - n) & 3;
    out[name] = g;
  }
  return out;
}
const FOLK = 8;
const late = (p, ms = 6000) => Promise.race([p, new Promise(ok => setTimeout(ok, ms))]).catch(() => null); // fehlt eine Datei, bleiben die gebauten Formen
const load = f => late(fetch(`./models/${f}.bin?v=2`).then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); }).then(read));
const pic = (f, srgb) => late(new THREE.TextureLoader().loadAsync(`./textures/${f}.webp?v=1`).then(t => { if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }));
const [rocks, street, sc, sm, folk, ...skins] = await Promise.all([load('rocks'), ...(OPEN ? [load('street'), pic('street_c', true), pic('street_m'), load('people'), ...Array.from({ length: FOLK }, (_, i) => pic('person' + i, true))] : [])]);
// Felsen: Form vom Scan, Oberfläche aus js/pbr.js
if (rocks) for (const g of Object.values(rocks)) { const n = g.attributes.position.count; g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); g.setAttribute('ml', new THREE.BufferAttribute(new Float32Array(n).fill(LAYER.rock), 1)); }
export const rockModel = k => rocks?.['r' + k % 5] ?? null;
export const STREET = street && sc && sm ? { parts: street, map: sc, arm: sm } : null;
// Menschen: je Figur ein feines und ein einfaches Netz, Bild und Gelenkpunkte
export const FIGURES = folk && skins.every(Boolean) ? skins.map((map, i) => ({ near: folk['near' + i], far: folk['far' + i], map })) : null;
// Viele Möbel in einem Netz sammeln: Name, Ort, Drehung um die Hochachse, Größe
export class Pile {
  l = []; n = 0; f = 0;
  add(name, x, y, z, yaw = 0, k = 1) { const g = STREET.parts[name]; this.l.push([g, x, y, z, Math.sin(yaw) * k, Math.cos(yaw) * k, k]); this.n += g.attributes.position.count; this.f += g.index.count; }
  geo() {
    const p = new Float32Array(this.n * 3), q = new Float32Array(this.n * 3), t = new Float32Array(this.n * 2), ix = new Uint32Array(this.f); let o = 0, i = 0;
    for (const [g, x, y, z, s, c, k] of this.l) { const P = g.attributes.position.array, N = g.attributes.normal.array, n = P.length / 3; t.set(g.attributes.uv.array, o * 2); for (const v of g.index.array) ix[i++] = v + o;
      for (let e = 0; e < n; e++) { const a = e * 3, b = (o + e) * 3; p[b] = P[a] * c + P[a + 2] * s + x; p[b + 1] = P[a + 1] * k + y; p[b + 2] = P[a + 2] * c - P[a] * s + z; q[b] = (N[a] * c + N[a + 2] * s) / k; q[b + 1] = N[a + 1]; q[b + 2] = (N[a + 2] * c - N[a] * s) / k; } o += n; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q, 3)); g.setAttribute('uv', new THREE.BufferAttribute(t, 2)); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.computeBoundingSphere(); return g;
  }
}
