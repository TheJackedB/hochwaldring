// Auspuffflammen für alle Grafikstufen: Fehlzündungen beim Schalten, Gaswegnehmen und Warten am Start.
// Jede Flamme ist ein Strahl aus kurzlebigen Feuerballen. Dasselbe Ereignis löst über onPop den Knall aus.
import * as THREE from '../vendor/three.module.js';
import { U } from './gfx.js';
const MAX = 420, rnd = (a, b) => a + Math.random() * (b - a), ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
export class Flames {
  constructor(scene, cars, onPop) {
    this.onPop = onPop; this.p = Array.from({ length: MAX }, () => ({ l: 0 })); this.i = 0;
    const g = this.g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 2); g.index = q.index; g.setAttribute('position', q.attributes.position);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3); g.setAttribute('a', this.a); g.setAttribute('b', this.b); g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...ADD, uniforms: { t: U.uTime }, vertexShader: 'attribute vec4 a;attribute vec3 b;varying vec2 q;varying vec3 k;void main(){q=position.xy;k=b;vec4 p=viewMatrix*vec4(a.xyz,1.);float c=cos(b.y*6.283),s=sin(b.y*6.283);p.xy+=mat2(c,-s,s,c)*position.xy*a.w;gl_Position=projectionMatrix*p;}',
      // k: Alter 0..1, Zufall, Hitze
      fragmentShader: `varying vec2 q;varying vec3 k;uniform float t;
float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
void main(){float s=k.y*37.;vec2 p=q*2.2+s;float w=n(p+t*7.)*.6+n(p*2.3-t*11.)*.3+n(p*5.)*.1,r=length(q);
float d=(1.-r)*1.25-(1.-w)*(.35+k.x*.95);if(d<=0.)discard;float hz=k.z>2.5?k.z-3.:k.z,e=clamp(d*hz*(1.35-k.x),0.,1.);
vec3 c=mix(vec3(.55,.05,.005),vec3(2.4,.62,.05),smoothstep(.0,.35,e));c=mix(c,vec3(4.2,2.5,.75),smoothstep(.3,.65,e));c=mix(c,vec3(5.,4.4,3.2),smoothstep(.62,.95,e));
c+=vec3(.12,.35,1.8)*(1.-smoothstep(0.,.22,k.x))*smoothstep(.1,.5,e)*.5;if(k.z>2.5)c=mix(vec3(.05,.22,1.6),vec3(1.6,2.6,5.),smoothstep(.25,.85,e))*(.5+e);gl_FragColor=vec4(c*smoothstep(0.,.18,d)*(1.-k.x*k.x),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; scene.add(this.mesh);
    // Lichtschein auf Straße und Heck
    const glow = new THREE.ShaderMaterial({ ...ADD, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 q;uniform float k;void main(){float r=max(0.,1.-length(q));gl_FragColor=vec4(vec3(1.,.36,.07)*r*r*k,1.);}' }), pl = new THREE.PlaneGeometry(3.4, 4.6).rotateX(-Math.PI / 2);
    for (const c of cars) { c.fl = { q: [], on: 0, size: 0, gear: 1, thr: 0, next: 0, k: 0 }; const m = c.fl.glow = new THREE.Mesh(pl, glow.clone()); m.position.set(0, .035, -3.3); m.visible = false; m.renderOrder = 5; c.view.root.add(m); }
  }
  clear(cars) { for (const p of this.p) p.l = 0; for (const c of cars) { c.fl.q.length = 0; c.fl.on = 0; c.fl.thr = 0; c.fl.gear = c.car.gear; } }
  // Reihe von Knallen: n Stück ab jetzt, Größe s0..s1
  series(f, n, s0, s1, gap) { let at = 0; for (let i = 0; i < n; i++) { f.q.push([at, rnd(s0, s1)]); at += rnd(...gap); } }
  // Wartet das Auto am Start mit Vollgas, knallt es aus dem Auspuff
  update(dt, active, waiting) {
    if (dt) for (const c of active) {
      const f = c.fl, k = c.car, rl = k.rl ?? 1, thr = k.thr; if (!c.pos) continue; f.next -= dt;
      if (k.gear > f.gear && f.gear > 0 && thr > .45 && k.rpm > 4200 * rl) f.q.push([0, rnd(.85, 1.15)]);
      else if (k.gear < f.gear && k.gear > 0 && k.rpm > 4000 * rl) this.series(f, 2, .5, .9, [.05, .12]);
      if (f.thr > .65 && thr < .25 && k.rpm > 4300 * rl && f.next < 0) { f.next = .7; this.series(f, 4 + Math.random() * 5 | 0, .45, 1.1, [.05, .19]); }
      if (waiting && thr > .6 && f.next < 0) { f.next = rnd(.12, .4); f.q.push([0, rnd(.5, 1)]); }
      if (c.boost) { f.on = Math.max(f.on, .05); f.size = .95; f.blue = 1; } else if (f.on <= 0) f.blue = 0;
      f.gear = k.gear; f.thr += (thr - f.thr) * Math.min(1, dt * 14);
      for (const e of f.q) if ((e[0] -= dt) <= 0 && !e[2]) { e[2] = 1; f.on = .07 + .11 * e[1]; f.size = e[1]; this.onPop(c, e[1]); } f.q = f.q.filter(e => !e[2]);
      const lit = f.on > 0; if (lit) { f.on -= dt; this.jet(c, f.size, dt); }
      f.k += ((lit ? f.size * rnd(.7, 1.3) : 0) - f.k) * Math.min(1, dt * (lit ? 40 : 14)); f.glow.visible = f.k > .02; f.glow.material.uniforms.k.value = f.k * .55;
    }
    let n = 0; const A = this.a.array, B = this.b.array;
    for (const p of this.p) { if (p.l <= 0) continue; p.l -= dt; if (p.l <= 0) continue; const age = 1 - p.l / p.L; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; A.set([p.x, p.y, p.z, p.s * (.45 + 1.15 * age ** .6)], n * 4); B.set([age, p.r, p.h], n++ * 3); }
    this.g.instanceCount = n; this.mesh.visible = n > 0; if (n) this.a.needsUpdate = this.b.needsUpdate = true;
  }
  jet(c, size, dt) {
    const [x, y, z, yaw] = c.pos, s = Math.sin(yaw), q = Math.cos(yaw), k = c.car, ex = c.view.pts.ex, n = dt * (ex.length > 2 ? 85 : 130), sc = ex.length > 2 ? .82 : 1;
    for (const [l, h, f] of ex) for (let m = n + Math.random(); m > 1; m--) {
      const p = this.p[this.i++ % MAX], back = rnd(5, 9.5) * size, t = Math.random() * Math.min(dt, .05), w = f - back * t; p.L = rnd(.1, .2) * (.7 + .4 * size); p.l = p.L; p.s = rnd(.13, .22) * size * sc; p.r = Math.random(); p.h = rnd(1.3, 1.9) + (c.fl.blue ? 3 : 0);
      p.x = x + s * w + q * l; p.y = y + h - k.gradF * w; p.z = z + q * w - s * l; const sd = rnd(-.6, .6); p.vx = k.vx - s * back + q * sd; p.vz = k.vz - q * back - s * sd; p.vy = rnd(.1, 1.1) - k.gradF * 0;
    }
  }
}
