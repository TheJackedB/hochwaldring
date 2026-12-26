// Rückspiegel: Blick nach hinten in eine eigene Textur, seitenverkehrt oben ins Bild gelegt.
import * as THREE from '../vendor/three.module.js';
import { U } from './gfx.js';
export class RearView {
  constructor(renderer) {
    this.r = renderer; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); this.cam = new THREE.PerspectiveCamera(20, 4, .3, 4500); this.cam.layers.enable(1); this.cam.layers.enable(4); this.n = 0;
    const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, uniforms: { t: { value: this.rt.texture } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `varying vec2 u;uniform sampler2D t;void main(){vec2 p=abs(u-.5)*vec2(4.,1.);vec2 q=max(p-vec2(2.,.5)+.09,0.);if(length(q)>.09)discard;gl_FragColor=vec4(texture2D(t,vec2(1.-u.x,u.y)).rgb*1.05,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` });
    this.scene = new THREE.Scene(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; this.scene.add(q); this.flat = new THREE.Camera();
  }
  // Unter "Hoch" jedes Bild, sonst jedes zweite
  update(scene, me, quality) {
    if (quality < 2 && this.n++ % 2) return;
    const [w, h] = [[384, 96], [640, 160], [960, 240], [1600, 400]][quality]; if (this.rt.width !== w) this.rt.setSize(w, h);
    const [x, y, z, yaw] = me.pos, k = me.car, s = Math.sin(yaw), c = Math.cos(yaw), cam = this.cam, r = this.r, own = me.view.root.visible, on = U.uMirOn.value, cu = U.uCubeOn.value, sh = r.shadowMap.needsUpdate;
    cam.position.set(x - s * .4, y + 1.3, z - c * .4); cam.lookAt(x - s * 20, y + .75 - k.gradF * 20, z - c * 20);
    me.view.root.visible = false; U.uMirOn.value = 0; U.uCubeOn.value = 0; r.shadowMap.needsUpdate = false; r.setRenderTarget(this.rt); r.clear(); r.render(scene, cam); r.setRenderTarget(null);
    me.view.root.visible = own; U.uMirOn.value = on; U.uCubeOn.value = cu; r.shadowMap.needsUpdate = sh;
  }
  // Zeichnet in das Rechteck des HUD-Rahmens
  show(el) {
    const r = this.r, b = el.getBoundingClientRect(), y = innerHeight - b.bottom, a = r.autoClear; r.autoClear = false;
    r.setViewport(b.left, y, b.width, b.height); r.render(this.scene, this.flat); r.setViewport(0, 0, innerWidth, innerHeight); r.autoClear = a;
  }
}
