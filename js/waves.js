// Wellen in Pfützen (Stufe „Ultra“): Wellengleichung auf 256 x 256 Punkten in einem Feld um das eigene Auto. Reifen im Wasser drücken Dellen hinein,
// die Straße liest daraus die Neigung und verzerrt damit ihre Spiegelung. Rechnet nur, wenn es Pfützen gibt.
import * as THREE from '../vendor/three.module.js';
import { U } from './gfx.js';
const N = 256, SIZE = 18, CELL = SIZE / N, MAXW = 12, STEP = 1 / 60;
export class PuddleWaves {
  constructor(renderer) {
    this.r = renderer; const T = () => new THREE.WebGLRenderTarget(N, N, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false }); this.a = T(); this.b = T(); this.x = this.z = 0; this.acc = 0; this.fresh = true; this.old = new Map();
    this.m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { t: { value: null }, shift: { value: new THREE.Vector2() }, n: { value: 0 }, clr: { value: 0 }, seg: { value: Array.from({ length: MAXW }, () => new THREE.Vector4()) }, amp: { value: new Float32Array(MAXW) } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
      // r: Höhe jetzt, g: Höhe davor. seg: Weg eines Reifens in Feldkoordinaten (0..1), amp: Stärke. Der Weg reicht vier Bilder zurück und wird weich gewichtet: in Summe zählt jeder Punkt gleich viel, sonst entstehen bei Tempo Perlen
      fragmentShader: `varying vec2 u;uniform sampler2D t;uniform vec2 shift;uniform int n;uniform float clr;uniform vec4 seg[${MAXW}];uniform float amp[${MAXW}];
        vec2 at(vec2 p){return any(greaterThan(abs(p-.5),vec2(.5)))?vec2(0.):texture2D(t,p).rg;}
        void main(){if(clr>0.){gl_FragColor=vec4(0.);return;}vec2 p=u+shift;const float e=${(1 / N).toFixed(8)};vec2 c=at(p);float s=(at(p+vec2(e,0.)).r+at(p-vec2(e,0.)).r+at(p+vec2(0.,e)).r+at(p-vec2(0.,e)).r)*.5+(at(p+e).r+at(p-e).r+at(p+vec2(e,-e)).r+at(p+vec2(-e,e)).r)*.25;
          float h=c.r+(c.r-c.g)*.985+(s-3.*c.r)*.3;h*=.992;for(int i=0;i<${MAXW};i++){if(i>=n)break;vec2 a=seg[i].xy,d=seg[i].zw-a,q=u-a;float dd=dot(d,d),k=dot(q,d)/max(dd,1e-9);if(dd<1e-9||k<0.||k>=1.)continue;float l=length(q-d*k)*${SIZE.toFixed(1)};h-=amp[i]*.5*pow(sin(k*3.14159),2.)*(exp(-l*l*60.)-.35*exp(-l*l*14.));}
          vec2 w=min(u,1.-u);h*=smoothstep(0.,.06,min(w.x,w.y));gl_FragColor=vec4(clamp(h,-1.,1.),c.r,0.,1.);}` });
    this.scene = new THREE.Scene(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m); q.frustumCulled = false; this.scene.add(q); this.cam = new THREE.Camera(); U.uWave.value = this.a.texture;
  }
  // wheels: [Schlüssel, x, z, Stärke 0..1] aller Reifen im Wasser; on: es gibt Pfützen
  update(dt, x, z, wheels, on) {
    if (!on) { U.uWaveP.value.z = 0; this.fresh = true; return; } const u = this.m.uniforms;
    this.acc = Math.min(this.acc + dt, STEP * 3); const k = Math.floor(this.acc / STEP + 1e-6); if (!k && !this.fresh) return; this.acc -= k * STEP;
    const cx = Math.round(x / CELL) * CELL, cz = Math.round(z / CELL) * CELL; if (Math.hypot(cx - this.x, cz - this.z) > SIZE) this.fresh = true; const dx = (cx - this.x) / SIZE, dz = (cz - this.z) / SIZE; this.x = cx; this.z = cz;
    const f = (a, b, v) => v.set((a[0] - cx) / SIZE + .5, (a[1] - cz) / SIZE + .5, (b[0] - cx) / SIZE + .5, (b[1] - cz) / SIZE + .5), next = new Map(); let n = 0;
    for (const [id, wx, wz, s] of wheels) { const now = [wx, wz], l = this.old.get(id) ?? [], jump = l.length && Math.hypot(l.at(-1)[0] - wx, l.at(-1)[1] - wz) > 6, way = jump ? [now] : [...l, now].slice(-5), p = way[0]; next.set(id, way); if (n < MAXW && s > .01 && Math.abs(wx - cx) < SIZE / 2 && Math.abs(wz - cz) < SIZE / 2) { f(p, now, u.seg.value[n]); u.amp.value[n++] = s * .2; } } this.old = next;
    const old = this.r.getRenderTarget(); for (let i = 0; i < Math.max(1, k); i++) { u.clr.value = this.fresh ? 1 : 0; this.fresh = false; u.t.value = this.a.texture; u.shift.value.set(i ? 0 : dx, i ? 0 : dz); u.n.value = i ? 0 : n; this.r.setRenderTarget(this.b); this.r.render(this.scene, this.cam); [this.a, this.b] = [this.b, this.a]; } this.r.setRenderTarget(old);
    U.uWave.value = this.a.texture; U.uWaveP.value.set(cx, cz, 1 / SIZE);
  }
  release() { this.a.dispose(); this.b.dispose(); this.fresh = true; U.uWaveP.value.z = 0; }
}
