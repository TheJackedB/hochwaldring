// Fahrzeugeffekte der Stufe „Ultra“: Lichthöfe, Scheinwerferkegel, Funken, glühende Bremsen, fallendes Laub.
import * as THREE from '../vendor/three.module.js';
import { U } from './gfx.js';
import { NIGHT, TRACK } from './tracks.js';
import { SPEC } from './physics.js';
import { rng } from './rand.js';
const MAXG = 72, NS = 420, ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
export class UltraFx {
  constructor(scene, cars) {
    this.cars = cars; this.n = 0; const g = new THREE.BufferGeometry(); this.gp = new Float32Array(MAXG * 3); this.gc = new Float32Array(MAXG * 4); g.setAttribute('position', new THREE.BufferAttribute(this.gp, 3)); g.setAttribute('c', new THREE.BufferAttribute(this.gc, 4));
    this.glow = new THREE.Points(g, new THREE.ShaderMaterial({ ...ADD, uniforms: { h: { value: 700 } }, vertexShader: 'attribute vec4 c;uniform float h;varying vec3 k;void main(){k=c.rgb;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(c.a*h/max(.5,-p.z),900.);}', fragmentShader: 'varying vec3 k;void main(){vec2 q=(gl_PointCoord-.5)*2.;float r=length(q);float s=pow(max(0.,1.-r),2.6)*.55+exp(-r*r*70.)*1.6+exp(-abs(q.y)*42.)*pow(max(0.,1.-abs(q.x)),3.)*.3;gl_FragColor=vec4(k*s*(1.-smoothstep(.85,1.,r)),1.);}' }));
    // Funken als kurze leuchtende Striche
    const s = new THREE.BufferGeometry(); this.sp = new Float32Array(NS * 6); this.sc = new Float32Array(NS * 6); this.st = Array.from({ length: NS }, () => ({ l: 0, v: [0, 0, 0], p: [0, 0, 0] })); this.si = 0; s.setAttribute('position', new THREE.BufferAttribute(this.sp, 3)); s.setAttribute('color', new THREE.BufferAttribute(this.sc, 3)); this.sparks = new THREE.LineSegments(s, new THREE.LineBasicMaterial({ ...ADD, vertexColors: true, toneMapped: false, fog: false }));
    // Laub: Partikelkasten um die Kamera
    const r = rng(21), n = 420, b = new Float32Array(n * 3); for (let i = 0; i < b.length; i++) b[i] = r(); const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(b, 3));
    this.leaves = new THREE.Points(lg, new THREE.ShaderMaterial({ transparent: true, uniforms: { t: U.uTime, cam: { value: new THREE.Vector3() }, h: { value: 700 } }, vertexShader: 'uniform float t,h;uniform vec3 cam;varying vec3 k;varying vec2 w;void main(){vec3 box=vec3(60.,14.,60.),q=position*box;float s=position.x*40.;q+=vec3(t*1.1+sin(t*1.3+s)*.9,-t*(.55+position.z*.5),t*.6+cos(t*1.1+s)*.9);vec3 p=mod(q-cam,box)-box*.5;w=vec2(t*(1.+position.y*2.)+s,sin(t*(2.+position.z*3.)+s));k=mix(vec3(.42,.33,.07),vec3(.2,.27,.06),position.y);vec4 v=viewMatrix*vec4(p+cam,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp(.085*h/max(.6,-v.z),1.,40.);}', fragmentShader: 'varying vec3 k;varying vec2 w;void main(){vec2 q=(gl_PointCoord-.5)*2.;float c=cos(w.x),s=sin(w.x);q=mat2(c,-s,s,c)*q;q.y/=.25+.6*abs(w.y);if(abs(q.y)>.55*(1.-q.x*q.x))discard;gl_FragColor=vec4(k*(.75+.7*abs(w.y))*(abs(q.y)<.06?1.4:1.),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
    for (const o of [this.glow, this.sparks, this.leaves]) { o.frustumCulled = false; o.visible = false; scene.add(o); } this.leaves.layers.set(1);
    // Lichtkegel in Regen und Schnee, dazu echtes Licht vor dem eigenen Auto
    const cone = new THREE.CylinderGeometry(.1, 2.1, 13, 28, 1, true).translate(0, -6.5, 0).rotateX(-Math.PI / 2 + .035), cm = this.cm = new THREE.ShaderMaterial({ ...ADD, side: THREE.DoubleSide, uniforms: { k: { value: 0 }, t: U.uTime }, vertexShader: 'varying float l;varying vec3 n,e;void main(){l=uv.y;vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;e=p.xyz;gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform float k;varying float l;varying vec3 n,e;void main(){float f=abs(dot(normalize(n),normalize(e)));gl_FragColor=vec4(vec3(.8,.9,1.)*k*pow(l,3.)*f*f*f*smoothstep(5.,11.,-e.z),1.);}' });
    this.cones = cars.map(c => [-1, 1].map(s => { const m = new THREE.Mesh(cone, cm); m.visible = false; m.layers.set(1); c.view.root.add(m); return m; }));
    const l = this.spot = new THREE.SpotLight(0xe6efff, 0, NIGHT ? 130 : 60, .78, 1, 1.05); l.position.y = .8; l.target.position.set(0, -.1, 16); l.visible = false; const h = this.head = new THREE.Group(); h.add(l, l.target); scene.add(h); // eigene Gruppe: In der Cockpit-Sicht ist das Auto ausgeblendet, das Licht muss bleiben
    const ring = new THREE.RingGeometry(.085, .19, 48).rotateY(Math.PI / 2);
    for (const c of cars) { c.fxs = { heat: 0, gear: 1, thr: 0, hit: 0 }; c.heatM = [0, 1].map(() => new THREE.MeshBasicMaterial({ ...ADD, color: 0, side: THREE.DoubleSide, toneMapped: false, fog: false })); c.view.wheels.forEach((w, i) => { const o = new THREE.Mesh(ring, c.heatM[i < 2 ? 0 : 1]); o.position.x = i % 2 ? -.024 : .024; w.sp.add(o); (c.rings ??= []).push(o); }); }
  }
  tier(on) { this.on = on; this.spot.visible = on || NIGHT; this.glow.visible = this.sparks.visible = on; if (!on) { this.leaves.visible = false; for (const p of this.cones) for (const m of p) m.visible = false; for (const c of this.cars) for (const o of c.rings) o.visible = false; } }
  add(p, r, g, b, s) { if (this.n >= MAXG) return; this.gp.set(p, this.n * 3); this.gc.set([r, g, b, s], this.n++ * 4); }
  burst(x, y, z, vx, vz, n, up = 3) { for (let i = 0; i < n; i++) { const s = this.st[this.si++ % NS], a = Math.random() * 6.283, q = Math.random() * 5; s.l = .25 + Math.random() * .6; s.p = [x, y, z]; s.v = [vx + Math.cos(a) * q, Math.random() * up + .4, vz + Math.sin(a) * q]; } }
  update(dt, cam, active, type, height) {
    this.spot.intensity = NIGHT ? type === 'snow' ? 45 : 115 : type === 'dry' ? 0 : 24; { const r = this.cars[0].view.root; this.head.position.copy(r.position); this.head.quaternion.copy(r.quaternion); }
    // Licht und Kegel sitzen an den Scheinwerfern des jeweiligen Autos; die Quelle knapp vor der Nase, sonst strahlt sie die eigene Haube an
    this.cars.forEach((c, i) => { const P = c.view.pts; if (!P || c.lampPts === P) return; c.lampPts = P; const [x, y, z] = P.head; if (!i) this.spot.position.z = z + .3; this.cones[i].forEach((m, k) => m.position.set((k ? x : -x), y, z)); });
    if (!this.on) return; const dry = type === 'dry' && !NIGHT, C = cam.position; this.n = 0; this.glow.material.uniforms.h.value = this.leaves.material.uniforms.h.value = height / (2 * Math.tan(cam.fov * Math.PI / 360)); this.leaves.visible = dry && TRACK.theme === 'wald'; this.leaves.material.uniforms.cam.value.copy(C); this.cm.uniforms.k.value = type === 'dry' ? .035 : type === 'rain' ? .16 : .1; 
    this.hot.length = 0;
    this.cars.forEach((c, i) => {
      const vis = active.includes(c), S = c.fxs, k = c.car; for (const m of this.cones[i]) m.visible = vis && !dry; for (const o of c.rings) o.visible = vis; if (!vis || !c.pos) return; const [x, y, z, yaw] = c.pos, s = Math.sin(yaw), q = Math.cos(yaw), at = (l, h, f) => [x + s * f + q * l, y + h - k.gradF * f, z + q * f - s * l];
      const dx = C.x - x, dz = C.z - z, D = Math.hypot(dx, dz) || 1, facing = (dx * s + dz * q) / D, br = c.brake > .05;
      const P = c.view.pts, own = !i && D < 2; /* Kamera im eigenen Auto: eigene Lichthöfe nicht zeigen */ if (own) { } else if (facing > .05) { const e = facing ** 2 * (dry ? .5 : 1.5); for (const l of [-1, 1]) this.add(at(l * P.head[0], P.head[1], P.head[2]), .85 * e, .93 * e, 1.1 * e, dry ? .8 : 2.1); }
      if (!own && facing < -.05) { const e = -facing * (br ? 1.5 : .45) * (dry ? .5 : 1); if (br || !dry) for (const l of [-1, 1]) this.add(at(l * P.tail[0], P.tail[1], P.tail[2]), .9 * e, .05 * e, .03 * e, br ? 1.7 : 1.1); }
      if (!dt) return;
      // Bremsen: Wärme aus Bremsdruck mal Tempo, Abkühlung im Fahrtwind
      S.heat = Math.min(1, Math.max(0, S.heat + dt * ((c.brake ?? 0) * k.speed * .017 - S.heat * (.16 + k.speed * .003) - (dry ? 0 : S.heat * .25)))); const g = Math.max(0, S.heat - .22) / .78; c.heatM[0].color.setRGB(2.8 * g ** 1.3, .5 * g ** 2.4, .05 * g ** 4); c.heatM[1].color.copy(c.heatM[0].color).multiplyScalar(.55);
      // Heiße Luft: Fahne hinter dem Auspuff (im Stand steigt sie auf), Bremsen ab dunkler Glut. Nur nah genug, um sie zu sehen
      if (D < 30) { const wind = Math.min(1, k.speed / 45), force = (.45 + .55 * k.thr) * (1 - .45 * wind) + (c.fl?.on > 0 ? .5 : 0); for (const l of [-1, 1]) { const e = P.ex.filter(p => p[0] * l >= 0); if (e.length) this.hot.push([...at(e.reduce((a, p) => a + p[0], 0) / e.length, e[0][1] + .28 - .14 * wind, e[0][2] - .3 - .35 * wind), .42 + .2 * wind, force]); } if (g > 0) for (const l of [-1, 1]) this.hot.push([...at(l * .86, .62, 1.35), .42, g * .9]); }
      // Funkenflug beim Hochschalten unter Last und beim Gaswegnehmen
      if ((k.gear > S.gear && k.gear > 1 && k.thr > .5) || (S.thr > .7 && k.thr < .3 && k.rpm > 5600)) { this.burst(...at(...P.ex[0]), k.vx * .8, k.vz * .8, 8, 1); } S.gear = k.gear; S.thr += (k.thr - S.thr) * Math.min(1, dt * 14);
      if (c.fl?.on > 0) for (const [l, h, f] of P.ex) this.add(at(l, h, f - .3), 1.5, .6, .16, 1.1 * c.fl.size + Math.random() * .4); // Lichthof der Auspuffflamme
      // Kontakt mit Leitplanke oder Gegner
      if (k.hit > 1.2 && k.hit > S.hit && k.speed > 4) { const w = Math.abs(k.q.lat) > 8 ? Math.sign(k.q.lat) * Math.sign(s * k.q.tx + q * k.q.tz) : 0; this.burst(...at(w * .95, .5, w ? 1.2 : 2), k.vx * .75, k.vz * .75, Math.min(90, 14 + k.hit * 9 | 0), 4.5); } S.hit = k.hit * .97;
    });
    for (let i = this.n; i < MAXG; i++) this.gc[i * 4 + 3] = this.gc[i * 4] = this.gc[i * 4 + 1] = this.gc[i * 4 + 2] = 0; const ga = this.glow.geometry.attributes; ga.position.needsUpdate = ga.c.needsUpdate = true; this.glow.geometry.setDrawRange(0, this.n);
    let any = false; this.st.forEach((s, i) => { if (s.l <= 0) { if (this.sc[i * 6]) this.sc.fill(0, i * 6, i * 6 + 6); return; } any = true; s.l -= dt; s.v[1] -= 9.81 * dt; if (s.p[1] < this.floor && s.v[1] < 0) s.v[1] *= -.4; for (let j = 0; j < 3; j++) { s.p[j] += s.v[j] * dt; this.sp[i * 6 + j] = s.p[j]; this.sp[i * 6 + 3 + j] = s.p[j] - (s.v[j] - (j === 1 ? 0 : this.vel[j >> 1] * .8)) * .03; } const e = Math.min(1, Math.max(0, s.l) * 3); this.sc.set([7 * e, 3 * e, .8 * e, 2.5 * e, .7 * e, .1 * e], i * 6); });
    const me = this.cars[0]; this.floor = me.pos ? me.pos[1] + .02 : 0; this.vel = [me.car.vx, me.car.vz]; const a = this.sparks.geometry.attributes; a.position.needsUpdate = a.color.needsUpdate = true; this.sparks.visible = any;
  }
  vel = [0, 0]; floor = 0; hot = [];
}
