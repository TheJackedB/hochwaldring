// Racing-Center, Tuner und Lackierwerkstatt der Großstadt: Gebäude, Höfe und Schilder. Lage kommt aus SITES in js/map.js, die Bedienung liegt in js/main.js.
// Lokale Achsen: z zeigt zur Straße, z = 0 ist die Baulinie, x läuft an der Straße entlang.
import { MODELS, modelReady } from './aventador.js';
import * as THREE from '../vendor/three.module.js';
import { patch } from './gfx.js';
import { Batch, at, box, tyres, CON, MET, WOOD, W } from './props.js';
import { SITES } from './map.js';
import { CARS } from './cars.js';
import { makeCar } from './carmodel.js';
const PAINT = 40 + MET, PLASTER = 40 + CON, V = (x, y, z) => new THREE.Vector3(x, y, z);
// Leuchtschild
function sign(w, h, draw) { const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w); const g = c.getContext('2d'); draw(g, c.width, c.height); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.Mesh(new THREE.PlaneGeometry(w, h), patch(new THREE.MeshStandardMaterial({ map: t, roughness: .5, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .35 }))); }
const write = (text, bg, fg, font = '800') => (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${font} ${h * .74}px Saira, Arial`; g.fillText(text, w / 2, h * .54, w * .94); };
// Halle aus Rückwand, Seiten, Dach und Boden, vorn offen. x0..x1 breit, von z0 (vorn) bis z1 (hinten)
function hall(p, x0, x1, z0, z1, h, out, inn, floor) {
  const w = x1 - x0, cx = (x0 + x1) / 2, l = z0 - z1, cz = (z0 + z1) / 2, t = .35;
  p(box(w, h, t), at(cx, h / 2, z1 + t / 2), out, PLASTER); for (const s of [x0 + t / 2, x1 - t / 2]) p(box(t, h, l), at(s, h / 2, cz), out, PLASTER); p(box(w + .5, .5, l + .5), at(cx, h + .25, cz), 0x3a3e42, PLASTER); p(box(w - t * 2, .12, l - t), at(cx, .1, cz), floor, PLASTER);
  p(box(w - t * 2, h - .1, .05), at(cx, h / 2, z1 + t + .03), inn, PLASTER); for (const [s, q] of [[x0, 1], [x1, -1]]) p(box(.05, h - .1, l - .1), at(s + q * (t + .03), h / 2, cz), inn, PLASTER); p(box(w - t * 2, .05, l - .1), at(cx, h - .04, cz), 0xdcdedc, PLASTER);
}
const lampM = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.15, 2) });
export function buildShops(scene, M, parts) {
  const views = []; for (const s of SITES) {
    const root = new THREE.Group(), b = new Batch(), lamps = [], p = (g, m, c, l) => b.add(g, m, c, l), put = (m, x, y, z, r = 0) => { m.position.set(x, y, z); m.rotation.y = r; m.receiveShadow = true; root.add(m); return m; }, solid = (x, z, w, l) => { const c = Math.cos(s.yaw), q = Math.sin(s.yaw); M.block({ x: s.ox + x * c + z * q, z: s.oz - x * q + z * c, w, l, c, s: q }, Math.max(w, l) + 6); };
    const glow = (w, l, x, y, z) => lamps.push(new THREE.BoxGeometry(w, .06, l).translate(x, y, z)), H = s.w / 2, col = new THREE.Color(s.col).getHex();
    root.position.set(s.ox, s.y, s.oz); root.rotation.y = s.yaw;
    // Hof mit Einfahrten und Pollern
    p(box(s.w - 1, .1, 24), at(0, .05, -11), 0x44474a, PLASTER); for (const x of s.id === 'race' ? [-30, 0, 30] : [0]) { p(box(9, .03, 7.4), at(x, .075, 4.3), 0x4c5053, PLASTER); for (const q of [-4.6, 4.6]) p(box(.22, .035, 7.4), at(x + q, .078, 4.3), col, PAINT); }
    if (s.id === 'race') {
      // Halle mit Schauraum: Glasfront, Vordach, Schachbrettband, dahinter die fünf Autos
      const h = 8; hall(p, -40, 40, -22, -44, h, 0x2a2e33, 0x8a9094, 0x7c8184); p(box(84, 2.6, 5), at(0, h + 1.3, -20.8), 0xb81d18, PAINT); p(box(84.2, .3, 5.2), at(0, h - .1, -20.8), 0xf2f2ee, PAINT);
      for (let i = 0; i < 84; i++) for (const r of [0, 1]) if ((i + r) % 2) p(box(1, .5, .06), at(-41.5 + i, h + 2.95 + r * .5, -18.32), 0x101214, PAINT); p(box(84, 1.1, .1), at(0, h + 3.2, -18.4), 0xf4f4f0, PAINT);
      for (let x = -40; x <= 40; x += 8) { p(box(.3, h, .3), at(x, h / 2, -21.9), 0x1a1d20, PAINT); if (x < 40) p(box(7.8, .12, .16), at(x + 4, 3.2, -21.9), 0x1a1d20, PAINT); } for (const x of [-41, -14, 14, 41]) p(box(.5, h, .5), at(x, h / 2, -18.8), 0xf2f2ee, PAINT);
      for (let x = -36; x < 40; x += 8) for (const z of [-27, -36]) glow(4.5, .35, x, h - .12, z); const glass = new THREE.Mesh(new THREE.PlaneGeometry(80, h), new THREE.MeshStandardMaterial({ color: 0x9fb4be, roughness: .04, metalness: .2, transparent: true, opacity: .16, depthWrite: false })); glass.layers.set(1); put(glass, 0, h / 2, -21.8);
      put(sign(19, 2.3, write('RACING-CENTER', '#b81d18', '#ffffff', '800')), 0, h + 1.35, -18.27); put(sign(6, 1.5, write('START', '#14181c', '#ffd23a')), -30, h + 1.35, -18.27); put(sign(8, 1.5, write('HOCHLAND', '#14181c', '#ffd23a')), 30, h + 1.35, -18.27);
      CARS.filter(c => !c.secret && (!MODELS[c.id] || modelReady(c.id)) /* Modelle nur zeigen, wenn sie schon geladen sind */).forEach((c, i) => { const v = makeCar(['#17508f', '#f3c417', '#2a2d31', '#1f7a4d', '#c9201a'][i], '#f2f2ee', String(i + 1), c.id), x = -30 + i * 15; v.root.position.set(x, .32, -30); v.root.rotation.y = .5; root.add(v.root); views.push(v); p(new THREE.CylinderGeometry(3.4, 3.5, .24, 40), at(x, .2, -30), 0x24282c, PAINT); p(new THREE.CylinderGeometry(3.52, 3.52, .08, 40), at(x, .2, -30), col, PAINT); });
      // Startplätze im Hof, Fahnen, Reifenstapel
      for (let i = 0; i < 6; i++) { const x = -20 + i * 8; p(box(2.6, .02, .16), at(x, .115, -9.4), W, PAINT); for (const q of [-1.3, 1.3]) p(box(.16, .02, 1.6), at(x + q, .115, -10.2), W, PAINT); }
      for (let i = 0; i < 8; i++) { const x = -42 + i * 12; p(new THREE.CylinderGeometry(.05, .08, 9, 8), at(x, 4.5, -1), 0xd8dadb, MET); p(box(.05, 3.6, 1.1), at(x, 7, -.4, 0, .5), [0xb81d18, 0xf4f4f0, 0x17508f, 0xf3c417][i % 4], PAINT); }
      const ty = tyres().geo?.() ?? tyres(); for (const x of [-38, -36.6, 36.6, 38]) p(ty, at(x, .1, -15.5), W, PAINT);
      solid(0, -33, 40, 11.2); for (const x of [-41, -14, 14, 41]) solid(x, -18.8, .3, .3);
    } else {
      const T = s.id === 'tuner', h = 6, wall = T ? 0x26292d : 0xf1f0ea, z0 = -17, z1 = -34, B = T ? [[-20, -7], [-6.5, 6.5], [7, 20]] : [[-20, -2], [-1, 12]];
      hall(p, -20.4, 20.4, z0, z1, h, wall, T ? 0x9a978e : 0xb9bec0, T ? 0x6f7476 : 0xc9cdcd); p(box(41, 2.2, .5), at(0, h + .4, z0 + .1), T ? 0x17191c : 0xffffff, PLASTER); for (const [x0, x1] of B) for (const x of [x0, x1]) p(box(.5, h, .6), at(x, h / 2, z0), T ? 0xe07a1a : 0xd9dbd8, PAINT);
      for (const [x0, x1] of B) { const w = x1 - x0, x = (x0 + x1) / 2; for (let k = 0; k < 4; k++) p(box(w - .5, .24, .08), at(x, h - .9 + k * .26, z0 + .02), T ? 0x8f9498 : 0xb9c0c4, PAINT); for (const z of [-21, -27]) glow(w * .5, .3, x, h - .14, z); p(box(w - 1, .02, .2), at(x, .13, z0 + .5), 0xf3c417, PAINT); }
      const o = makeCar(T ? '#e8641b' : '#c3c8cc', '#14181c', T ? '22' : '08', T ? 'c63' : 'gt3'); root.add(o.root); views.push(o);
      if (T) {
        put(sign(15, 1.9, write('TUNER WERK 071', '#17191c', '#ff8a1e')), 0, h + .45, z0 + .38);
        // Hebebühne mit Auto, Werkzeugwagen, Reifenregal, Motor am Kran
        for (const x of [-1.75, 1.75]) { p(box(.35, 3.6, .5), at(x, 1.8, -25), 0xc9201a, PAINT); p(box(.9, .12, .16), at(x * .72, 1.72, -24), 0x2a2d31, MET); p(box(.9, .12, .16), at(x * .72, 1.72, -26), 0x2a2d31, MET); } p(box(3.8, .2, .4), at(0, 3.6, -25), 0xc9201a, PAINT); o.root.position.set(0, 1.62, -25);
        for (const [x, c] of [[-18.6, 0xc9201a], [-16.6, 0x17508f], [16.8, 0xc9201a]]) { p(box(1.5, 1.1, .7), at(x, .7, -33), c, PAINT); for (let k = 0; k < 4; k++) p(box(1.36, .03, .04), at(x, .45 + k * .22, -32.63), 0xd8dadb, MET); p(box(1.6, .06, .8), at(x, 1.28, -33), 0x1c1e20, PAINT); }
        const ty = tyres().geo?.() ?? tyres(); for (const y of [1.4, 3]) { p(box(9, .08, .8), at(-12, y, -33.1), 0x8a9094, MET); for (let i = 0; i < 9; i++) p(new THREE.TorusGeometry(.27, .11, 8, 18).rotateY(Math.PI / 2), at(-15.8 + i * .95, y + .42, -33.1), 0x17181a, PAINT); } for (const x of [11, 12.4, 13.8]) p(ty, at(x, .15, -31.8), W, PAINT); for (const x of [-18.5, 18.5]) p(ty, at(x, .1, -14.8), W, PAINT);
        p(box(1.1, .7, .8), at(13.5, 1.5, -24), 0x5b6166, MET); p(box(.9, .3, .9), at(13.5, 1.95, -24), 0xb81d18, PAINT); p(box(.12, 3, .12), at(15.2, 1.6, -24), 0xf3c417, PAINT); p(box(2.4, .14, .14), at(14.3, 3.1, -24), 0xf3c417, PAINT); p(box(.05, .9, .05), at(13.5, 2.6, -24), 0x1c1e20, MET); p(box(2.6, .1, .12), at(14.4, .22, -24.6), 0xf3c417, PAINT); p(box(2.6, .1, .12), at(14.4, .22, -23.4), 0xf3c417, PAINT);
        p(box(7, 3, .08), at(6, 3.2, -33.55), 0x3a4a56, PAINT); for (let i = 0; i < 16; i++) p(box(.1, .7 + i % 3 * .25, .04), at(3 + i * .4, 3.5, -33.48), 0xc9ccd0, MET);
      } else {
        put(sign(18, 2, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = `800 ${h * .8}px Saira, Arial`; const t = 'LACKIERWERKSTATT', full = g.measureText(t).width, k = Math.min(1, w * .94 / full); g.save(); g.translate((w - full * k) / 2, h * .54); g.scale(k, 1); let x = 0; [...t].forEach((c, i) => { g.fillStyle = `hsl(${i / t.length * 330},85%,42%)`; g.fillText(c, x, 0); x += g.measureText(c).width; }); g.restore(); }), 0, h + .45, z0 + .38);
        // Farbstreifen über die Fassade, Kabine mit Lichtbändern, Eimer und Farbtafeln
        const hue = i => new THREE.Color().setHSL(i / 12 * .92, .8, .42).getHex(); for (let i = 0; i < 12; i++) p(box(.62, h - .3, .1), at(12.6 + i * .64, h / 2, z0 + .3), hue(i), PAINT); p(box(8.2, h, .3), at(16.2, h / 2, z0), wall, PLASTER);
        o.root.position.set(-11, .16, -25); o.root.rotation.y = .25; for (const x of [-18.5, -3.4]) for (const y of [1, 2.2, 3.4]) lamps.push(new THREE.BoxGeometry(.06, .16, 9).translate(x, y, -25)); for (let i = 0; i < 9; i++) p(box(1.2, 3.4, .06), at(-16.5 + i * 1.35, 2.3, -33.5), 0xb8c2c8, PAINT);
        for (let i = 0; i < 12; i++) { const y = .35 + (i % 3) * .62, x = 1.4 + (i / 3 | 0) * .8; p(new THREE.CylinderGeometry(.27, .27, .52, 16), at(x, y, -32.6), 0xd4d7d8, MET); p(new THREE.CylinderGeometry(.275, .275, .2, 16), at(x, y, -32.6), hue(i), PAINT); } for (let i = 0; i < 24; i++) p(box(.62, .62, .05), at(5.6 + (i % 8) * .74, 2 + (i / 8 | 0) * .78, -33.5), hue(i % 12), PAINT);
        for (let i = 0; i < 6; i++) { const x = 13.4 + i * 1.15; p(new THREE.CylinderGeometry(.42, .42, .95, 20), at(x, .57, -14.8), 0xe8eaea, PAINT); p(new THREE.CylinderGeometry(.43, .43, .4, 20), at(x, .6, -14.8), hue(i * 2), PAINT); p(new THREE.CylinderGeometry(.36, .36, .04, 20), at(x, 1.05, -14.8), hue(i * 2), PAINT); }
      }
      solid(0, (z0 + z1) / 2, 20.4, (z0 - z1) / 2 + .3);
      for (const x of [-19.5, 19.5]) { p(new THREE.CylinderGeometry(.07, .09, 7, 8), at(x, 3.5, -1), 0x3b4046, MET); } p(box(.3, 5.6, .3), at(-16, 2.8, -1.4), 0x2a2d31, PAINT); const pl = sign(2.6, 2.6, write(s.t, s.id === 'tuner' ? '#17191c' : '#ffffff', s.id === 'tuner' ? '#ff8a1e' : '#c2267f')); put(pl, -16, 5.6, -1.2); const bk = pl.clone(); put(bk, -16, 5.6, -1.6, Math.PI); p(box(2.8, 2.8, .34), at(-16, 5.6, -1.4), 0x2a2d31, PAINT); solid(-16, -1.4, .15, .15);
    }
    const m = new THREE.Mesh(b.geo(), parts); m.castShadow = m.receiveShadow = true; root.add(m); { const l = new Batch(); for (const g of lamps) l.add(g, at(), W, 0); root.add(new THREE.Mesh(l.geo(), lampM)); } scene.add(root); root.updateMatrixWorld(true); s.root = root;
  }
  return views;
}
