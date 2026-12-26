// Fototexturen (CC0, siehe textures/LICENSE.md) nachladen. Bis sie da sind, oder falls sie fehlen, gelten die gemalten Texturen.
import * as THREE from '../vendor/three.module.js';
import { U } from './gfx.js';
const v = new URL(import.meta.url).search, loader = new THREE.TextureLoader(), get = async (name, color) => { const t = await loader.loadAsync(new URL(`../textures/${name}.webp${v}`, import.meta.url).href); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; if (color) t.colorSpace = THREE.SRGBColorSpace; return t; };
export async function loadPhotos(renderer, { road, ground, trunk }) {
  const [a, an, w, wn, f, r, rn, sn] = await Promise.all([get('asphalt', 1), get('asphalt-n'), get('wiese', 1), get('wiese-n'), get('waldboden', 1), get('rinde', 1), get('rinde-n'), get('schnee-n')]);
  for (const t of [a, an, w, wn, f, r, rn, sn]) renderer.initTexture(t);
  const use = (m, map, normalMap, rough, scale) => { for (const k of ['map', 'normalMap', 'roughnessMap']) m[k]?.dispose(); m.map = map; m.normalMap = normalMap; m.roughnessMap = null; m.roughness = rough; m.normalScale.setScalar(scale); m.needsUpdate = true; };
  use(road, a, an, .86, 1); road.color.setScalar(1.45); for (const m of ground) use(m, w, wn, .95, 1.1); use(trunk, r, rn, .92, 1.2); U.uTexB.value = f; U.uSnowN.value = sn; U.uPhoto.value = 1;
}
