// Bauten und Gelände der Landschaftstypen: Tafelberge und Felsbögen (Wüste), Häuser am Meer (Küste), Hochhäuser und Lichter (Stadt).
import * as THREE from '../vendor/three.module.js';
import { rng } from './rand.js';
import { U, GLOW, TER } from './gfx.js';
import { box, at, CON, PLASTER, WOOD, MET, W, rock } from './props.js';
const ss = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); }, mod = (a, n) => ((a % n) + n) % n;

// ---------- Geländehöhe: base = Höhe der Strecke in der Nähe, d = Abstand zur Strecke
export function terrain(theme, T, fbm, ridge) {
  if (theme === 'wueste') return (x, z, base, d) => {
    const v = fbm(x * .0027 + 11, z * .0027 + 4) + (fbm(x * .021, z * .021) - .46) * .07 + .1 * ss(500, 1500, d) - .02, m = ss(58, 120, d); // Stufen = harte Gesteinsbänke
    return base + (fbm(x * .004 + 9, z * .004) - .46) * 34 * ss(60, 500, d) + (fbm(x * .03, z * .03) - .46) * 5 + m * (42 * ss(.5, .512, v) + 10 * ss(.512, .56, v) + 55 * ss(.56, .572, v) + 12 * ss(.572, .62, v) + 70 * ss(.62, .633, v) + 90 * ss(.7, .712, v));
  };
  if (theme === 'kueste') {
    const n = 64, x0 = Math.min(...T.x), x1 = Math.max(...T.x), low = Array.from({ length: n + 1 }, (_, i) => { const X = x0 + (x1 - x0) * i / n; let m = 1e9; for (let k = 0; k < T.N; k += 3) if (Math.abs(T.x[k] - X) < 130) m = Math.min(m, T.z[k]); return m; }), shore = x => { const u = Math.min(n - .001, Math.max(0, (x - x0) / (x1 - x0) * n)), i = Math.floor(u), f = u - i; return low[i] * (1 - f) + low[i + 1] * f; };
    // Abstand ins Meer hinein, negativ an Land
    const sea = (x, z) => shore(x) - 44 - fbm(x * .006 + 3, 7) * 44 - z;
    const f = (x, z, base, d) => { const s = sea(x, z), o = ss(500, 2000, d) * ss(60, 1100, -s), r = ridge(x * .0011 + 3, z * .0011 + 7), land = Math.max(2.5, base + (fbm(x * .0034 + 2, z * .0034) - .42) * 120 * ss(70, 700, d) + (fbm(x * .02, z * .02) - .46) * 7 + o * (60 + 520 * (r * .7 + ridge(x * .004, z * .004) * .3 * r) ** 2)), t = ss(-46, 6, s); return land * (1 - t) + (1.2 - Math.min(16, Math.max(0, s + 20) * .07)) * t; };
    f.sea = sea; return f;
  }
  return (x, z, base, d) => base + (fbm(x * .005, z * .005) - .46) * 6 * ss(60, 400, d) + ss(1100, 2600, d) * 150 * ridge(x * .0012, z * .0012) ** 2;
}

// ---------- Küste: weiße Häuser mit Ziegeldach, Fensterläden und Terrasse
export function house(put, r) {
  const w = 7 + r() * 5, l = 8 + r() * 6, h = r() > .5 ? 6.2 : 3.3, wall = [0xf3efe6, 0xf0e2cb, 0xe9d3b4, 0xf5f2ec][r() * 4 | 0], sh = [0x2f6f8f, 0x3f7a5a, 0x8f4a34][r() * 3 | 0];
  put(box(w, h + 3, l), at(0, h / 2 - 1.5, 0), wall, PLASTER); put(box(w + 4.4, 3, 6), at(1.8, -1.5, 0), 0xb8a48c, CON);
  const g = new THREE.CylinderGeometry(.05, Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4); put(g, at(0, h + 1, 0).scale(new THREE.Vector3(w + 1.1, 2, l + 1.1)), 0xb0532f, PLASTER); for (let k = 0; k < 5; k++) put(box((w + 1.2) * (1 - k * .19), .1, (l + 1.2) * (1 - k * .19)), at(0, h + .08 + k * .38, 0), 0x9c4526, PLASTER);
  for (let y = 1.6; y < h; y += 2.9) for (const s of [-1, 1]) { for (let z = -l / 2 + 1.6; z < l / 2 - 1; z += 2.6) { put(box(.1, 1.4, .95), at(s * w / 2, y, z), 0x1b2b36); for (const e of [-1, 1]) put(box(.08, 1.45, .45), at(s * (w / 2 + .05), y, z + e * .74), sh); put(box(.3, .1, 1.2), at(s * (w / 2 + .1), y - .78, z), W, CON); } for (let x = -w / 2 + 1.6; x < w / 2 - 1; x += 2.6) put(box(.95, 1.4, .1), at(x, y, s * l / 2), 0x1b2b36); }
  put(box(.8, 1.5, .8), at(w * .25, h + 1.8, l * .15), wall, PLASTER); for (const z of [-1.6, 1.6]) put(box(.16, 2.5, .16), at(w / 2 + 2.8, 1.2, z), W, WOOD); for (let k = 0; k < 7; k++) put(box(3.3, .09, .1), at(w / 2 + 1.4, 2.5, -1.8 + k * .6), W, WOOD);
}
// ---------- Wüste: Felsbogen über die Strecke, Holzturm mit Wassertank
export function arch(add, r, span) { const n = 17; for (let k = 0; k <= n; k++) { const a = Math.PI * k / n, s = 4.6 + 3.2 * Math.abs(Math.cos(a)) + r() * 1.2; add(rock(200 + k), at(Math.cos(a) * span, Math.sin(a) * 15.5 - 1 + (Math.sin(a) > .5 ? 2.2 : 0), (r() - .5) * 2, r() * 3, r() * 6, r() * 3).scale(new THREE.Vector3(s, s * .9, s * 1.15))); } }
export function tank(put) { for (const x of [-1.6, 1.6]) for (const z of [-1.6, 1.6]) put(box(.28, 9, .28), at(x, 4, z), W, WOOD); for (const y of [2.5, 5.5]) for (const s of [-1.6, 1.6]) { put(box(3.4, .16, .12), at(0, y, s), W, WOOD); put(box(.12, .16, 3.4), at(s, y, 0), W, WOOD); } put(box(4.6, .2, 4.6), at(0, 8.5, 0), W, WOOD); put(new THREE.CylinderGeometry(2, 2.1, 3.6, 18), at(0, 10.4, 0), W, WOOD); for (const y of [9.2, 10.4, 11.6]) put(new THREE.CylinderGeometry(2.12, 2.12, .12, 18), at(0, y, 0), W, MET); put(new THREE.ConeGeometry(2.5, 1.3, 18), at(0, 12.8, 0), 0x7a4a30); }

// ---------- Stadt
const TOWER = `vec3 fN=normalize(cross(dFdx(vWP),dFdy(vWP)));float side=1.-step(.6,abs(fN.y));float hU=abs(fN.x)>abs(fN.z)?vWP.z:vWP.x;vec2 wC=vec2(hU/2.3,(vWP.y-vTb.x)/3.5),wI=floor(wC),wF=fract(wC);float sd=vTb.y*91.+(abs(fN.x)>abs(fN.z)?3.:7.);
float fw=max(fwidth(wC.x),fwidth(wC.y)),win=side*smoothstep(.09-fw,.11+fw,wF.x)*smoothstep(.09-fw,.11+fw,1.-wF.x)*smoothstep(.2-fw,.22+fw,wF.y)*smoothstep(.09-fw,.11+fw,1.-wF.y);float strip=step(.62,vTb.y);win=mix(win,side*smoothstep(.3,.33,wF.y),strip);
float w1=tH(wI+sd),w2=tH(wI.yx+sd*1.7),flo=tH(vec2(wI.y,sd));float on=step(mix(.66,.42,flo),w1)*step(.8,wC.y);vec3 wCol=mix(vec3(1.,.72,.38),vec3(.72,.86,1.),step(.66,w2))*(.25+.9*w2*w2);float blind=mix(1.,.35,step(wF.y,.35+.6*tH(wI+sd+9.))*step(.5,w2));
diffuseColor.rgb=mix(diffuseColor.rgb*(.82+.3*tH(vec2(floor(vWP.y/3.5),sd))),vec3(.015,.02,.03),win);`;
// Alle Hochhäuser als ein Netz. list: { x, y, z, w, l, h, s: Zufall 0..1, c: Farbe }
export function towers(list) {
  // Sockel, Turm, Rücksprung und Technik auf dem Dach
  const parts = []; for (const b of list) { const pod = 4.5 + b.s * 4; parts.push([b, b.w, b.l, pod, 0], [b, b.w * .84, b.l * .84, b.h, 0]); if (b.h > 55) parts.push([b, b.w * .6, b.l * .6, b.h * .2, b.h]); parts.push([b, b.w * .3, b.l * .25, 3.5, b.h > 55 ? b.h * 1.2 : b.h]); }
  const geo = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), mat = new THREE.MeshStandardMaterial({ roughness: .85 }), im = new THREE.InstancedMesh(geo, mat, parts.length), tb = new Float32Array(parts.length * 2), m4 = new THREE.Matrix4(), col = new THREE.Color();
  parts.forEach(([b, w, l, h, y], i) => { im.setMatrixAt(i, m4.makeScale(w, h + (y ? 0 : 4), l).setPosition(b.x, b.y + y - (y ? 0 : 4), b.z)); im.setColorAt(i, col.set(b.c)); tb.set([b.y, b.s], i * 2); }); geo.setAttribute('tb', new THREE.InstancedBufferAttribute(tb, 2)); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); mat.userData.patched = true;
  mat.customProgramCacheKey = () => 'tower'; mat.onBeforeCompile = s => { s.uniforms.uSnow = U.uSnow; s.uniforms.uWet = U.uWet; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 tb;flat varying vec2 vTb;varying vec3 vWP;').replace('#include <project_vertex>', '#include <project_vertex>\nvTb=tb;vWP=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nflat varying vec2 vTb;varying vec3 vWP;uniform float uSnow,uWet;float tH(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}').replace('#include <color_fragment>', '#include <color_fragment>\n' + TOWER + 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.7),uSnow*(1.-side));').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.08,win);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=wCol*blind*on*win*.3*(.7+.5*wF.y);totalEmissiveRadiance+=side*step(wC.y,.8)*step(.12,wC.y)*mix(vec3(1.,.55,.25),vec3(.3,.75,1.),step(.5,fract(vTb.y*7.)))*.3*step(.35,fract(vTb.y*13.))*step(.06,fract(hU/6.2))*(.4+.6*tH(vec2(floor(hU/6.2),sd)));'); };
  return im;
}
export function city(scene, T, land, add, seed = 5) {
  const r = rng(seed), C = document.createElement('canvas'); C.width = C.height = GLOW.n; const g = C.getContext('2d'), k = GLOW.n / GLOW.size, X = x => (x - TER.cx) * k + GLOW.n / 2, Z = z => (z - TER.cz) * k + GLOW.n / 2; g.fillStyle = '#000'; g.fillRect(0, 0, GLOW.n, GLOW.n); g.globalCompositeOperation = 'lighter';
  const pool = (x, z, R, c, a) => { const q = g.createRadialGradient(X(x), Z(z), 0, X(x), Z(z), R * k); for (let i = 0; i <= 6; i++) q.addColorStop(i / 6, `rgba(${c.join(',')},${a * (1 - i / 6) ** 1.35})`); g.fillStyle = q; g.fillRect(X(x) - R * k, Z(z) - R * k, 2 * R * k, 2 * R * k); }, heads = [];
  const list = [], coarse = []; for (let i = 0; i < T.N; i += 3) coarse.push(i); const dist = (x, z) => { let m = 1e9; for (const i of coarse) m = Math.min(m, (T.x[i] - x) ** 2 + (T.z[i] - z) ** 2); return Math.sqrt(m); };
  const cell = 46; for (let i = -34; i <= 34; i++) for (let j = -34; j <= 34; j++) {
    const x = TER.cx + i * cell + (r() - .5) * 5, z = TER.cz + j * cell + (r() - .5) * 5, w = 22 + r() * 13, l = 22 + r() * 13, d = dist(x, z), need = 23 + Math.hypot(w, l) / 2; if (d < need || r() < .07 || (d > 700 && r() < .45)) continue; if (z > -78 && z < 62 && x > -190 && x < 200) continue; // Platz für Tribüne und Boxen
    const core = Math.exp(-((x - TER.cx) ** 2 + (z - TER.cz) ** 2) / 5e5), h = 14 + r() ** 2.2 * 120 * (.35 + core) + 26 * core + (r() > .93 ? 60 : 0), y = land(x, z)[0]; list.push({ x, y, z, w, l, h, d, s: r(), c: [0x8a8d92, 0x6f6a66, 0xa39a8c, 0x5a626c, 0x7d5f52][r() * 5 | 0] }); }
  scene.add(towers(list));
  // Leuchtreklame (erfundene Marken) an Häusern nahe der Strecke
  const signs = [['KOLBENWERK', '#ff3a2e'], ['NACHTSCHICHT', '#36e0ff'], ['VIERTAKT', '#ffcf3a'], ['HOTEL ORION', '#ff4fd0'], ['RAMEN', '#ff7a2a'], ['APEX', '#5dff9a'], ['KINO', '#b07bff'], ['BAR 071', '#36e0ff']].map(([t, c]) => { const v = document.createElement('canvas'), n = t.length; v.width = 96; v.height = 64 * n + 40; const q = v.getContext('2d'); q.strokeStyle = c; q.lineWidth = 5; q.strokeRect(6, 6, 84, v.height - 12); q.fillStyle = c; q.shadowColor = c; q.shadowBlur = 14; q.font = '800 62px Saira, Arial'; q.textAlign = 'center'; q.textBaseline = 'middle'; for (let i = 0; i < n; i++) q.fillText(t[i], 48, 54 + i * 64); const x = new THREE.CanvasTexture(v); x.colorSpace = THREE.SRGBColorSpace; const rgb = new THREE.Color(c); return { m: new THREE.MeshBasicMaterial({ map: x, transparent: true, side: THREE.DoubleSide, color: new THREE.Color(2.6, 2.6, 2.6) }), a: v.height / 96, c: [rgb.r, rgb.g, rgb.b].map(e => Math.round(255 * Math.sqrt(e))) }; });
  list.filter(b => b.d < 62 && b.h > 16).forEach((b, n) => { let bi = 0, bd = 1e12; for (const i of coarse) { const d = (T.x[i] - b.x) ** 2 + (T.z[i] - b.z) ** 2; if (d < bd) { bd = d; bi = i; } } const s = signs[n % signs.length], dx = T.x[bi] - b.x, dz = T.z[bi] - b.z, ax = Math.abs(dx) > Math.abs(dz), sx = ax ? Math.sign(dx) * (b.w / 2 + 1) : (n % 2 ? .3 : -.3) * b.w, sz = ax ? (n % 2 ? .3 : -.3) * b.l : Math.sign(dz) * (b.l / 2 + 1), h = Math.min(b.h * .7, 15), m = new THREE.Mesh(new THREE.PlaneGeometry(h / s.a, h), s.m); m.position.set(b.x + sx, b.y + 6 + h / 2, b.z + sz); m.rotation.y = ax ? 0 : Math.PI / 2; scene.add(m); pool(b.x + sx * 1.15, b.z + sz * 1.15, 24, s.c, .5); });
  // Laternen beidseitig im Wechsel, warmes und kaltes Licht; Flutlicht an Start und Ziel
  for (let i = 0; i < T.N; i += 15) { const s = (i / 15) % 2 ? 1 : -1, w = (s > 0 ? T.wallL : T.wallR)[i], lat = s * (w + 1), q = [T.x[i] + T.tz[i] * (lat - s * 2), T.y[i] + 8.3, T.z[i] - T.tx[i] * (lat - s * 2)]; add(i, lat, -s); heads.push(q); const warm = Math.floor(i / 300) % 2; pool(q[0] - T.tz[i] * s * 5, q[2] + T.tx[i] * s * 5, 34, warm ? [255, 200, 138] : [222, 232, 255], .6); }
  for (let i = -70; i < 70; i += 14) { const q = mod(i, T.N); pool(T.x[q], T.z[q], 34, [225, 235, 255], .34); }
  const tex = new THREE.CanvasTexture(C); tex.flipY = false; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true; tex.clone = () => tex; U.uGlow.value = tex; for (const k of ['standard', 'physical', 'lambert', 'phong']) THREE.ShaderLib[k].uniforms.uGlow.value = tex;
  // Lichthöfe der Laternen
  const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(heads.flat(), 3)); const hp = new THREE.Points(hg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying float f;void main(){vec4 p=modelViewMatrix*vec4(position,1.);f=1.-smoothstep(350.,900.,-p.z);gl_Position=projectionMatrix*p;gl_PointSize=clamp(2600./max(1.,-p.z),3.,130.);}', fragmentShader: 'varying float f;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(1.,.86,.66)*(exp(-r*r*60.)*3.+pow(max(0.,1.-r),3.)*.35)*f,1.);}' })); hp.frustumCulled = false; hp.layers.set(1); scene.add(hp);
  return { list, dist };
}
