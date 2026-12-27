// Lamborghini Aventador: „Lamborghini Aventador (For games)“ von shadewar (blendswap.com/blend/16710), CC-BY 4.0,
// umgewandelt, vermessen und mit eigenen Oberflächen versehen. Die Datei lädt erst, wenn jemand das Auto fährt.
import * as THREE from '../vendor/three.module.js';
import { reflective } from './gfx.js';
import { joinGeo } from './carshape.js';
import { skin, shared } from './parts.js';
import { livery, mount, glossy } from './detail.js';
let G = null, going = null;
export const aventadorReady = () => !!G;
export const loadAventador = () => going ??= fetch('./models/aventador.bin?v=1').then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); }).then(b => G = read(b)).catch(e => { going = null; throw e; });
// Aufbau: Länge und JSON-Verzeichnis, dann je Teil Orte (uint16), UV (uint16), Dreiecke (uint16), Normalen (int8)
function read(b) {
  const n = new DataView(b).getUint32(0, true), dir = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), out = {}; let o = 4 + n;
  for (const [name, nv, ni, lo, s, u0, us] of dir) {
    const p = new Uint16Array(b, o, nv * 3), t = new Uint16Array(b, o + nv * 6, nv * 2), ix = new Uint16Array(b, o + nv * 10, ni), m = new Int8Array(b, o + nv * 10 + ni * 2, nv * 3), g = new THREE.BufferGeometry(); o += nv * 13 + ni * 2; o += -(o - 4 - n) & 3;
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(p, (v, i) => lo[i % 3] + v / 65535 * s[i % 3]), 3)); g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(t, (v, i) => u0[i % 2] + v / 65535 * us[i % 2]), 2)); g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(m, v => v / 127), 3)); g.setIndex(new THREE.BufferAttribute(ix, 1));
    const [part, mat] = name.split('/'); (out[part] ??= {})[mat] = g;
  }
  return out;
}
const PARTS = { MattePaint: 'paint', 'Car Paint': 'paint', MattePlastic: 'plastic', Glass: 'glass', Grill: 'mesh', CarbonFibre: 'carbon', Chrome_Glossy: 'trim', BrushedMetal: 'steel', Trans: 'lens2', Light: 'lamp', 'Neon Light': 'tail', Logo: 'badge', Plate: 'plastic' };
const group = (part, map) => { const l = {}; for (const k in G[part]) (l[map[k]] ??= []).push(G[part][k]); return Object.fromEntries(Object.entries(l).map(([k, a]) => [k, joinGeo(a)])); };
const M = (color, rough, metal, o) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, side: THREE.DoubleSide, ...o });
let B = null, mats = null; const body = () => B ??= group('body', PARTS), own = () => mats ??= { plastic: M(0x0b0b0c, .62, .1), trim: skin(M(0x1a1b1d, .22, .8), 'trim', { base: '.12', strength: '.7' }), badge: M(0xc79a35, .3, .9), lamp: M(0xffffff, .3, 0, { emissive: 0xeef4ff, emissiveIntensity: 1.6 }) };
const PTS = { head: [.62, .56, 2.3], tail: [.62, .76, -2.02], ex: [[.11, .25, -2.12], [-.11, .25, -2.12]] };
export const AVENTADOR = { tag: 'LP', Z1: 2.14, exhaust: [[.1, .25]] };
// Fernmodell: gleiche Karosserie, einfache Räder
export function farAventador() {
  const S = shared(), rim = joinGeo([new THREE.CylinderGeometry(.05, .05, .3, 12).rotateZ(Math.PI / 2), ...Array.from({ length: 5 }, (_, k) => new THREE.BoxGeometry(.3, .24, .05).translate(0, .13, 0).rotateX(k * 1.2566))]);
  return { geo: body(), rim, rimM: M(0x17181a, .3, .9), pts: PTS, plate: [.625, -2.1], tail: () => M(0x5a0a08, .3, 0, { emissive: 0xff1a10, emissiveIntensity: .5 }), mats: { ...own(), mesh: S.mesh, carbon: S.carbon, steel: S.steel, lens2: S.lens2, glass: reflective(M(0x07090b, .08, .2, { transparent: true, opacity: .8 }), '.09', '1.') } };
}
let W = null;
export function hiAventador(view, plateM) {
  if (!W) { const pick = ax => { const g = group(ax, { BrushedMetal: 'rimA', Rubber: 'rubber', Red_Paint: 'cal', DiskBrakeTexture: 'discA' }), { cal, ...wheel } = g; return { wheel, cal: { cal } }; }; W = { front: pick('front'), rear: pick('rear'), M: { rimA: skin(M(0x1c1d20, .3, .9), 'rim', { base: '.2', strength: '.6' }), rubber: M(0x141415, .9, 0), discA: M(0x7d8085, .32, .85) } }; }
  const L = livery(view), all = { ...shared(), ...own(), ...W.M, ...L, tail: L.tailE, paint: skin(glossy(view.paint.color), 'paintlambo', { base: '.05', strength: '.9', wear: view.wear }) };
  const list = mount(view, body(), W.front.wheel, W.front.cal, all, W.rear), pl = new THREE.Mesh(new THREE.PlaneGeometry(.52, .11), plateM); pl.position.set(0, .625, -2.1); pl.rotation.y = Math.PI; view.shell.add(pl); list.push(pl);
  return { list, tailE: L.tailE };
}
