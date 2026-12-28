// Lamborghini Aventador: „Lamborghini Aventador (For games)“ von shadewar (blendswap.com/blend/16710), CC-BY 4.0,
// umgewandelt, vermessen und mit eigenen Oberflächen versehen. Die Datei lädt erst, wenn jemand das Auto fährt.
import * as THREE from '../vendor/three.module.js';
import { reflective } from './gfx.js';
import { joinGeo } from './carshape.js';
import { skin, shared } from './parts.js';
import { livery, mount, glossy } from './detail.js';
import { read } from './models.js';
// Autos mit fertigem Modell. Lamborghini: siehe oben. M2, M4, C63, GT3 RS, Supra, GT-R: Sketchfab, CC BY 4.0, umgewandelt mit tools/cars.py (Quellen: textures/README.md)
const CC = (name, url, by) => `3D-Modell: „<a href="${url}" target="_blank" rel="noopener">${name}</a>“ von ${by}, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC-BY 4.0</a>, bearbeitet.`;
const def = (file, tag, Z1, head, tail, ex, plate, credit) => ({ file, tag, Z1, exhaust: [[ex[0], ex[1]]], plate, credit, pts: { head, tail, ex: [[ex[0], ex[1], ex[2]], [-ex[0], ex[1], ex[2]]] } });
export const MODELS = {
  m2: def('m2', 'M2', 2.25, [.62, .66, 2.15], [.62, .82, -2.2], [.45, .3, -2.25], [.7, -2.25], CC('BMW M2', 'https://sketchfab.com/3d-models/bmw-m2-394feedd0a0742c595917c7b0f6edcad', 'Manuel Contento')),
  lambo: def('aventador', 'LP', 2.14, [.62, .56, 2.3], [.62, .76, -2.02], [.11, .25, -2.12], [.625, -2.1], CC('Lamborghini Aventador (For games)', 'https://blendswap.com/blend/16710', 'shadewar')),
  m4: def('m4', 'M4', 2.3, [.67, .67, 2.19], [.7, .85, -2.36], [.36, .32, -2.42], [.8, -2.4], CC('BMW M4 G82 Coupe', 'https://sketchfab.com/3d-models/bmw-m4-g82-coupe-free-high-detail-8704e302e4214c849bc607edb294be8a', 'Sloftm_Carz')),
  c63: def('c63', 'C63', 2.2, [.63, .63, 1.99], [.6, .8, -2.34], [.62, .33, -2.38], [.55, -2.4], CC('Mercedes C63 S AMG Coupe 2019', 'https://sketchfab.com/3d-models/mercedes-c63-s-amg-coupe-2019-524d8a551bcd4352b390fd287d861b8b', 'Nieve5677')),
  gt3: def('gt3', 'GT3 RS', 2.11, [.43, .77, 2.33], [.65, .81, -2], [.07, .36, -2.1], [.55, -2.13], CC('Porsche 911 Gt3 Rs', 'https://sketchfab.com/3d-models/porsche-911-gt3-rs-73a595bff7d5498fa1891c4a78787d26', 'musiss')),
  supra: def('supra', 'SUPRA', 2.27, [.58, .55, 2.25], [.49, .76, -2.2], [.5, .2, -2.24], [.55, -2.28], CC('Toyota Supra', 'https://sketchfab.com/3d-models/toyota-supra-061b36cc2d8c42d6b8e55c2b4ebf1978', 'Ai 3D Designs')),
  gtr: def('gtr', 'GT-R', 2.43, [.62, .68, 2.3], [.59, .8, -2.27], [.6, .3, -2.4], [.56, -2.46], CC('nissan_gt-r35_rocket_bunny', 'https://sketchfab.com/3d-models/nissan-gt-r35-rocket-bunny-3e27164c455646ec8c2ed8039963661c', 'Harlan9962')),
};
const G = {}, going = {};
export const modelReady = id => !!G[id];
export const loadModel = id => going[id] ??= fetch(`./models/${MODELS[id].file}.bin?v=3`).then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); }).then(b => { const g = read(b), out = {}; for (const k in g) { const [part, mat] = k.split('/'); (out[part] ??= {})[mat] = g[k]; } return G[id] = out; }).catch(e => { delete going[id]; throw e; });
const PARTS = { MattePaint: 'paint', 'Car Paint': 'paint', MattePlastic: 'plastic', Glass: 'glass', Grill: 'mesh', CarbonFibre: 'carbon', Chrome_Glossy: 'trim', BrushedMetal: 'steel', Trans: 'lens2', Light: 'lamp', 'Neon Light': 'tail', Logo: 'badge', Plate: 'plastic' };
const group = (id, part, map) => { const l = {}; for (const k in G[id][part]) (l[map[k] ?? k.replace(/\d$/, '')] ??= []).push(G[id][part][k]); return Object.fromEntries(Object.entries(l).map(([k, a]) => [k, joinGeo(a)])); };
const M = (color, rough, metal, o) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, side: THREE.DoubleSide, ...o });
let mats = null; const B = {}, body = id => B[id] ??= group(id, 'body', id === 'lambo' ? PARTS : {}), own = () => mats ??= { plastic: M(0x0b0b0c, .62, .1), trim: skin(M(0x1a1b1d, .22, .8), 'trim', { base: '.12', strength: '.7' }), badge: M(0xc79a35, .3, .9), lamp: M(0xffffff, .3, 0, { emissive: 0xeef4ff, emissiveIntensity: 1.6 }) };
// Fernmodell: gleiche Karosserie, einfache Räder
export function farModel(id) {
  const S = shared(), rim = joinGeo([new THREE.CylinderGeometry(.05, .05, .3, 12).rotateZ(Math.PI / 2), ...Array.from({ length: 5 }, (_, k) => new THREE.BoxGeometry(.3, .24, .05).translate(0, .13, 0).rotateX(k * 1.2566))]);
  return { geo: body(id), rim, rimM: M(0x17181a, .3, .9), pts: MODELS[id].pts, plate: MODELS[id].plate, tail: () => M(0x5a0a08, .3, 0, { emissive: 0xff1a10, emissiveIntensity: .5 }), mats: { ...own(), mesh: S.mesh, carbon: S.carbon, steel: S.steel, lens2: S.lens2, glass: reflective(M(0x07090b, .08, .2, { transparent: true, opacity: .8 }), '.09', '1.') } };
}
const W = {};
let WM = null;
export function hiModel(id, view, plateM) {
  const pick = ax => { const { cal, ...wheel } = group(id, ax, { BrushedMetal: 'rimA', Rubber: 'rubber', Red_Paint: 'cal', DiskBrakeTexture: 'discA' }); return { wheel, cal: cal ? { cal } : {} }; };
  const w = W[id] ??= { front: pick('front'), rear: pick('rear') };
  WM ??= { rimA: skin(M(0x1c1d20, .3, .9), 'rim', { base: '.2', strength: '.6' }), rubber: M(0x141415, .9, 0), discA: M(0x7d8085, .32, .85) };
  const L = livery(view), all = { ...shared(), ...own(), ...WM, ...L, tail: L.tailE, paint: skin(glossy(view.paint.color), 'paintlambo', { base: '.05', strength: '.9', wear: view.wear }) };
  const list = mount(view, body(id), w.front.wheel, w.front.cal, all, w.rear), m = MODELS[id], pl = new THREE.Mesh(new THREE.PlaneGeometry(.52, .11), plateM); pl.position.set(0, ...m.plate); pl.rotation.y = Math.PI; view.shell.add(pl); list.push(pl);
  return { list, tailE: L.tailE };
}
