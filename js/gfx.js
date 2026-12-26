// Grafikbausteine: prozedurale Texturen mit Relief, Nässe-/Schnee-Shader, Spiegelungen, Niederschlag.
import * as THREE from '../vendor/three.module.js';
import { COVER, SOFT } from './weather.js';
import { rng } from './rand.js';
export const U = { uWet: { value: 0 }, uSnow: { value: 0 }, uLevel: { value: 0 }, uTime: { value: 0 }, uRain: { value: 0 }, uPud: { value: null }, uMir: { value: null }, uMirOn: { value: 0 }, uMirM: { value: new THREE.Matrix4() }, uMirP: { value: new THREE.Vector4() }, uCube: { value: null }, uCubeOn: { value: 0 } };

// ---------- Texturen
const wrap = t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
// draw(g, size, tile) malt Farbe; aus der Helligkeit entstehen Relief und Rauheit
function surface(size, draw, relief, rough) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d', { willReadFrequently: true });
  const tile = (x, y, r, f) => { for (const a of [0, -size, size]) for (const b of [0, -size, size]) if (x + a > -r && x + a < size + r && y + b > -r && y + b < size + r) f(x + a, y + b); };
  draw(g, size, tile); const d = g.getImageData(0, 0, size, size).data, h = new Float32Array(size * size), n = new Uint8Array(size * size * 4), ro = new Uint8Array(size * size * 4), m = size - 1;
  for (let i = 0; i < h.length; i++) h[i] = (d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11) / 255;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const i = y * size + x, dx = (h[y * size + ((x + 1) & m)] - h[y * size + ((x - 1) & m)]) * relief, dy = (h[((y + 1) & m) * size + x] - h[((y - 1) & m) * size + x]) * relief, l = 1 / Math.hypot(dx, dy, 1), r = Math.min(255, Math.max(0, (rough[0] + (rough[1] - rough[0]) * h[i]) * 255)); n.set([(-dx * l * .5 + .5) * 255, (dy * l * .5 + .5) * 255, (l * .5 + .5) * 255, 255], i * 4); ro.set([255, r, 0, 255], i * 4); }
  const mk = a => { const t = wrap(new THREE.DataTexture(a, size, size)); t.flipY = false; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; };
  const map = wrap(new THREE.CanvasTexture(c)); map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; return { map, normalMap: mk(n), roughnessMap: mk(ro) };
}
export const asphalt = () => surface(1024, (g, s, tile) => {
  const r = rng(4); g.fillStyle = 'rgb(66,67,70)'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 90; i++) { const R = 40 + r() * 110, v = r() > .5 ? 82 : 52; tile(r() * s, r() * s, R, (x, y) => { const q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, `rgba(${v},${v},${v + 3},.22)`); q.addColorStop(1, `rgba(${v},${v},${v + 3},0)`); g.fillStyle = q; g.fillRect(x - R, y - R, 2 * R, 2 * R); }); }
  for (let i = 0; i < 30000; i++) { const v = 46 + r() ** 1.8 * 68 | 0, R = .9 + r() * 2.5, w = r() * 10 - 4 | 0, a = r() * 3, e = .6 + r() * .4; tile(r() * s, r() * s, R, (x, y) => { g.fillStyle = `rgb(${v + w},${v},${v - w * .6 | 0})`; g.beginPath(); g.ellipse(x, y, R, R * e, a, 0, 7); g.fill(); }); }
  g.lineCap = 'round'; for (let k = 0; k < 4; k++) { let x = r() * s, y = r() * s, a = r() * 6; for (let i = 0; i < 60; i++) { const X = x + Math.cos(a) * 9, Y = y + Math.sin(a) * 9; tile(x, y, 12, (p, q) => { g.strokeStyle = 'rgba(18,18,20,.8)'; g.lineWidth = 1 + r() * 1.6; g.beginPath(); g.moveTo(p, q); g.lineTo(p + X - x, q + Y - y); g.stroke(); }); x = (X + s) % s; y = (Y + s) % s; a += (r() - .5) * 1.1; } }
}, 2.6, [1, .72]);
export const grass = () => surface(1024, (g, s, tile) => {
  const r = rng(9); g.fillStyle = 'rgb(58,72,30)'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 70; i++) { const R = 50 + r() * 120, c = r() > .55 ? '120,116,52' : '44,66,26'; tile(r() * s, r() * s, R, (x, y) => { const q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, `rgba(${c},.35)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - R, y - R, 2 * R, 2 * R); }); }
  for (let i = 0; i < 34000; i++) { const l = 6 + r() * 15, a = r() * 6.3, v = .55 + r() * .75, dry = r() > .9, c = dry ? [150, 138, 78] : [84, 112, 42]; tile(r() * s, r() * s, l, (x, y) => { g.strokeStyle = `rgb(${c.map(k => k * v | 0)})`; g.lineWidth = 1 + v; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * .5, y + Math.sin(a) * l * .5, x + Math.cos(a + .5) * l, y + Math.sin(a + .5) * l); g.stroke(); }); }
}, 2.2, [1, .85]);
// Ausgestanzte Texturen: Farbe der leeren Pixel angleichen, sonst dunkle Säume
function cutout(w, h, draw, fill) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); draw(g, w, h); const d = g.getImageData(0, 0, w, h).data, o = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = (y * w + x) * 4, b = ((h - 1 - y) * w + x) * 4, A = d[a + 3]; if (A < 40) o.set([...fill, A], b); else o.set([d[a], d[a + 1], d[a + 2], Math.min(255, A * 1.4)], b); }
  const t = new THREE.DataTexture(o, w, h); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; return t;
}
// Unterster Streifen (v < 0.06) ist deckend und dient als Rinde
const bark = (g, w, h) => { g.fillStyle = '#b9a48c'; g.fillRect(0, h * .93, w, h * .07); };
export const needles = () => cutout(512, 256, (g, w, h) => { const r = rng(3); g.lineCap = 'round'; for (let k = 0; k < 15; k++) { const x0 = (k + .5) / 15 * w, len = h * (.72 + r() * .2), sway = (r() - .5) * 24; for (let i = 0; i < 95; i++) { const t = i / 95, y = t * len, x = x0 + sway * t, l = (7 + 25 * Math.sin(Math.min(1, t * 1.25) * 2.7)) * (.7 + r() * .5); for (const s of [-1, 1]) { const v = 105 + r() * 130 | 0; g.strokeStyle = `rgb(${v * .82 | 0},${v},${v * .72 | 0})`; g.lineWidth = 2 + r() * 1.6; for (const o of [0, -w, w]) { g.beginPath(); g.moveTo(x + o, y); g.lineTo(x + o + s * l, y + l * .55); g.stroke(); } } } } g.clearRect(0, h * .93, w, h); bark(g, w, h); }, [128, 156, 112]);
export const leaves = () => cutout(256, 256, (g, w, h) => { const r = rng(5); for (let i = 0; i < 520; i++) { const a = r() * 6.3, R = Math.sqrt(r()) * 104 * (.8 + .2 * Math.sin(a * 5)), x = 128 + Math.cos(a) * R, y = 116 + Math.sin(a) * R, v = 95 + (1 - y / h) * 80 + r() * 70 | 0; g.fillStyle = `rgb(${v * .93 | 0},${v},${v * .62 | 0})`; g.beginPath(); g.ellipse(x, y, 5 + r() * 5, 2.6 + r() * 2.4, r() * 6, 0, 7); g.fill(); } g.clearRect(0, h * .93, w, h); bark(g, w, h); }, [150, 165, 100]);
export const blades = () => cutout(128, 64, (g, w, h) => { const r = rng(6); for (let i = 0; i < 46; i++) { const x = 6 + r() * (w - 12), l = h * (.45 + r() * .5), v = 80 + r() * 90; g.fillStyle = `rgb(${v * .8 | 0},${v},${v * .42 | 0})`; const b = (r() - .5) * 22; g.beginPath(); g.moveTo(x - 1.8, h); g.quadraticCurveTo(x + b * .3, h - l * .6, x + b, h - l); g.quadraticCurveTo(x + b * .3 + 1.8, h - l * .5, x + 1.8, h); g.fill(); } }, [96, 122, 50]);

// ---------- Nässe, Schnee, Pfützen als Zusatz zu MeshStandardMaterial
const NOISE = `float hh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}`;
export function patch(m, kind = 'prop') {
  if (m.userData.patched) return m; m.userData.patched = true; const road = kind === 'road', leaf = kind === 'leaf';
  m.customProgramCacheKey = () => 'wx-' + kind;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;varying vec3 vWN;${road ? 'attribute vec3 tk;varying vec3 vTk;' : ''}`).replace('#include <project_vertex>', `#include <project_vertex>
      vec4 wq=vec4(transformed,1.);vec3 wn=objectNormal;
      #ifdef USE_INSTANCING
      wq=instanceMatrix*wq;wn=mat3(instanceMatrix)*wn;
      #endif
      vWP=(modelMatrix*wq).xyz;vWN=mat3(modelMatrix)*wn;${road ? 'vTk=tk;' : ''}`);
    let f = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;varying vec3 vWN;uniform float uWet,uSnow,uLevel,uTime,uRain,uMirOn;uniform sampler2D uPud,uMir;uniform mat4 uMirM;uniform vec4 uMirP;${NOISE}
      ${road ? `varying vec3 vTk;vec2 rip(vec2 p,float t){vec2 g=floor(p),o=vec2(0.);for(int i=0;i<2;i++){vec2 c=g+float(i)*vec2(.5);vec2 q=p+float(i)*vec2(.37,.71);c=floor(q);float h=hh(c+float(i)*17.);float k=fract(t*.9+h);vec2 d=fract(q)-.5-.25*(vec2(hh(c+3.1),hh(c+7.7))-.5);float r=length(d);float w=sin((r-k*.5)*46.)*(1.-smoothstep(0.,.09,abs(r-k*.5)))*(1.-k);o+=d/max(r,.01)*w;}return o;}` : ''}`);
    f = f.replace('#include <color_fragment>', `#include <color_fragment>
      float up=${kind === 'ground' || road ? '1.' : 'normalize(vWN).y'};float gn=nn(vWP.xz*.9+vWP.y*.7);
      ${kind === 'prop' ? 'diffuseColor.rgb*=.86+.2*nn(vWP.xz*2.3+vWP.y*3.1)+.08*gn;' : ''}
      ${kind === 'ground' ? 'diffuseColor.rgb*=.8+.4*nn(vWP.xz*.11)*(.7+.6*gn);' : ''}
      float pud=0.;
      ${road ? `diffuseColor.rgb*=.86+.28*nn(vWP.xz*.35);float pr=texture2D(uPud,vTk.xy).r+(nn(vWP.xz*3.)-.5)*.018;pud=uLevel>0.?smoothstep(0.,1.,(pr-(1.-${COVER}*uLevel))/${SOFT.toFixed(3)}):0.;
      float lnx=abs(vTk.z),rut=(1.-smoothstep(.12,.5,abs(lnx-.8)))*.8+(1.-smoothstep(.6,3.2,lnx))*.28;float cov=clamp(1.02-rut*(.6+.6*nn(vWP.xz*vec2(1.7))),0.,1.);
      diffuseColor.rgb*=1.-uWet*(.42+.2*pud);diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.34,.37,.42),vec3(.56,.61,.68),smoothstep(1.6,4.8,lnx))*(.82+.3*gn),uSnow*cov);`
        : `float sn=uSnow*smoothstep(${leaf ? '-.15,.75' : '.35,.75'},up+(gn-.5)*.5);diffuseColor.rgb*=1.-uWet*.22;${leaf ? 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.9,.76)*dot(diffuseColor.rgb,vec3(.33)),uSnow*.75);' : ''}diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.82,.88)*(.9+.14*gn),sn*${leaf ? '.66' : '.96'});`}`);
    f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      ${road ? `float dMir=abs(dot(vec4(vWP,1.),uMirP));float mk=uMirOn*exp(-dMir*.9)*(1.-smoothstep(60.,190.,distance(vWP,cameraPosition)));
      roughnessFactor=mix(roughnessFactor,mix(.34,.04,pud),uWet);roughnessFactor=mix(roughnessFactor,.95,max(mk*uWet,uSnow*cov));` : `roughnessFactor*=1.-uWet*${leaf ? '.2' : '.45'};roughnessFactor=mix(roughnessFactor,.9,sn);`}`);
    if (road) {
      f = f.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(mix(normal,nonPerturbedNormal,max(pud,uSnow*cov*.8)));');
      f = f.replace('#include <opaque_fragment>', `if(uWet>0.&&mk>.003){vec3 V=normalize(cameraPosition-vWP);float cs=clamp(V.y,0.,1.);float F=mix(.05,.16,pud)+.84*pow(1.-cs,mix(3.4,2.6,pud));vec4 pc=uMirM*vec4(vWP,1.);vec2 uv=pc.xy/pc.w;
        vec2 rp=uRain*pud>.02?rip(vWP.xz*2.6,uTime)*(1.-smoothstep(8.,45.,distance(vWP,cameraPosition))):vec2(0.);vec2 mic=(vec2(nn(vWP.xz*22.),nn(vWP.zx*22.+9.))-.5);uv+=rp*.02*pud+mic*mix(.035,.0035,pud);
        vec3 r=textureLod(uMir,clamp(uv,.002,.998),mix(3.2,0.,pud)).rgb;outgoingLight=mix(outgoingLight,r,clamp(F*mix(.72,1.,pud),0.,1.)*mk*uWet);outgoingLight+=vec3(.5,.55,.6)*max(rp.x+rp.y,0.)*.10*pud;}\n#include <opaque_fragment>`);
    }
    s.fragmentShader = f;
  };
  return m;
}
// Lack und Scheiben: scharfe Spiegelung der Umgebung (Würfelkarte um das eigene Auto)
export function reflective(m, base, strength) {
  m.customProgramCacheKey = () => 'cube' + base + strength;
  m.onBeforeCompile = s => { s.uniforms.uCube = U.uCube; s.uniforms.uCubeOn = U.uCubeOn; s.uniforms.uSnow = U.uSnow;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;varying vec3 vWN;').replace('#include <project_vertex>', '#include <project_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;vWN=mat3(modelMatrix)*objectNormal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;varying vec3 vWN;uniform samplerCube uCube;uniform float uCubeOn;').replace('#include <opaque_fragment>', `if(uCubeOn>0.){vec3 V=normalize(vWP-cameraPosition),n=normalize(vWN);if(dot(V,n)>0.)n=-n;float F=${base}+(1.-${base})*pow(1.-max(dot(-V,n),0.),5.);outgoingLight=mix(outgoingLight,min(textureCube(uCube,reflect(V,n)).rgb,vec3(6.)),clamp(F*${strength},0.,1.)*uCubeOn);}\n#include <opaque_fragment>`); };
  return m;
}

// ---------- Ebene Spiegelung der Fahrbahn (Szene wird an der Straßenebene gespiegelt gerendert)
export class Mirror {
  constructor() { this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.cam = new THREE.PerspectiveCamera(); this.cam.layers.set(0); U.uMir.value = this.rt.texture; this.v = [0, 1, 2, 3, 4].map(() => new THREE.Vector3()); this.pl = new THREE.Plane(); this.c4 = new THREE.Vector4(); this.q = new THREE.Vector4(); }
  render(r, scene, cam, point, normal, w, h) {
    if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h);
    const [eye, view, look, tgt] = this.v, c = this.cam; cam.updateMatrixWorld(); eye.setFromMatrixPosition(cam.matrixWorld);
    view.copy(point).sub(eye).reflect(normal).negate().add(point); look.set(0, 0, -1).transformDirection(cam.matrixWorld).add(eye); tgt.copy(point).sub(look).reflect(normal).negate().add(point);
    c.position.copy(view); c.up.set(0, 1, 0).transformDirection(cam.matrixWorld).reflect(normal); c.lookAt(tgt); c.near = cam.near; c.far = cam.far; c.updateMatrixWorld(); c.projectionMatrix.copy(cam.projectionMatrix);
    U.uMirM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse); U.uMirP.value.set(normal.x, normal.y, normal.z, -normal.dot(point));
    this.pl.setFromNormalAndCoplanarPoint(normal, point).applyMatrix4(c.matrixWorldInverse); const p = this.c4.set(this.pl.normal.x, this.pl.normal.y, this.pl.normal.z, this.pl.constant), e = c.projectionMatrix.elements, q = this.q; // schräge Nahebene
    q.set((Math.sign(p.x) + e[8]) / e[0], (Math.sign(p.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); p.multiplyScalar(2 / p.dot(q)); e[2] = p.x; e[6] = p.y; e[10] = p.z + 1; e[14] = p.w; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const on = U.uMirOn.value; U.uMirOn.value = 0; r.setRenderTarget(this.rt); r.clear(); r.render(scene, c); r.setRenderTarget(null); U.uMirOn.value = on;
  }
}
// Würfelkarte: pro Bild wird nur eine der sechs Seiten erneuert
export class CarCube {
  constructor(size = 256) { this.rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.cc = new THREE.CubeCamera(.6, 1500, this.rt); this.i = 0; U.uCube.value = this.rt.texture; }
  step(r, scene, x, y, z, all) {
    const c = this.cc; if (c.coordinateSystem !== r.coordinateSystem) { c.coordinateSystem = r.coordinateSystem; c.updateCoordinateSystem(); } c.position.set(x, y + .7, z); c.updateMatrixWorld();
    const on = U.uCubeOn.value, mo = U.uMirOn.value; U.uCubeOn.value = 0; U.uMirOn.value = 0; for (let n = all ? 6 : 1; n--;) { const k = this.i++ % 6, cam = c.children[k]; cam.layers.enable(1); this.rt.texture.generateMipmaps = k === 5; r.setRenderTarget(this.rt, k); r.clear(); r.render(scene, cam); } r.setRenderTarget(null); U.uCubeOn.value = on; U.uMirOn.value = mo;
  }
}
// ---------- Regen und Schneefall: Partikelkasten, der mit der Kamera wandert
export class Precip {
  constructor(scene) {
    const n = 9000, r = rng(2), a = new Float32Array(n * 6), e = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const p = [r(), r(), r()]; a.set([...p, ...p], i * 6); e[i * 2 + 1] = 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 1));
    this.u = { off: { value: new THREE.Vector3() }, cam: { value: new THREE.Vector3() }, vel: { value: new THREE.Vector3() }, box: { value: new THREE.Vector3(34, 18, 34) } };
    this.rain = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: 'attribute float e;uniform vec3 off,cam,vel,box;varying float a;void main(){vec3 p=mod(position*box+off-cam,box)-box*.5;float d=length(p.xz);a=(1.-e*.8)*(1.-smoothstep(8.,17.,d))*smoothstep(.6,2.5,d)*.34;p+=cam-vel*e*.026;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fragmentShader: 'varying float a;void main(){gl_FragColor=vec4(.62,.68,.74,a);}' }));
    const m = 7000, b = new Float32Array(m * 3); for (let i = 0; i < b.length; i++) b[i] = r(); const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.BufferAttribute(b, 3));
    this.snow = new THREE.Points(h, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...this.u, t: U.uTime }, vertexShader: 'uniform vec3 off,cam,box;uniform float t;varying float a;void main(){vec3 q=position*box+off;q.x+=sin(t*1.3+position.y*40.)*.5;q.z+=cos(t*1.1+position.x*40.)*.5;vec3 p=mod(q-cam,box)-box*.5;float d=length(p);a=(1.-smoothstep(7.,17.,d))*smoothstep(.5,2.,d)*.85;vec4 v=viewMatrix*vec4(p+cam,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp((26.+22.*position.x)/max(.5,-v.z),1.5,14.);}', fragmentShader: 'varying float a;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(.82,.86,.9,a*(1.-smoothstep(.35,1.,r)));}' }));
    for (const o of [this.rain, this.snow]) { o.frustumCulled = false; o.layers.set(1); o.visible = false; scene.add(o); } this.last = null;
  }
  update(dt, cam, type) {
    this.rain.visible = type === 'rain'; this.snow.visible = type === 'snow'; if (type === 'dry') return; const u = this.u, f = type === 'rain' ? [2.2, -15, 1] : [1.4, -1.9, .7], b = u.box.value;
    u.off.value.x = (u.off.value.x + f[0] * dt) % b.x; u.off.value.y = (u.off.value.y + f[1] * dt) % b.y; u.off.value.z = (u.off.value.z + f[2] * dt) % b.z;
    const c = cam.position, v = u.vel.value; if (this.last && dt > 0 && this.last.distanceTo(c) < 12) { const k = Math.min(1, dt * 12); v.x += (f[0] - (c.x - this.last.x) / dt - v.x) * k; v.y += (f[1] - v.y) * k; v.z += (f[2] - (c.z - this.last.z) / dt - v.z) * k; } else v.set(...f); (this.last ??= c.clone()).copy(c); u.cam.value.copy(c);
  }
}
