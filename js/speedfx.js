// Tempo-Nachbearbeitung: radiale Bewegungsunschärfe zum Rand hin, Bildmitte bleibt scharf.
import * as THREE from '../vendor/three.module.js';
export class SpeedBlur {
  constructor(renderer) {
    this.r = renderer; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); this.amount = 0;
    this.m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: this.rt.texture }, a: { value: 0 }, c: { value: new THREE.Vector2(.5, .54) } },
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `varying vec2 u;uniform sampler2D t;uniform float a;uniform vec2 c;
      void main(){vec2 d=u-c;float r=length(d*vec2(1.,.85));float k=a*smoothstep(.17,.62,r);float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);vec4 s=vec4(0.);for(int i=0;i<10;i++)s+=texture2D(t,u-d*k*(float(i)+j)/10.);s/=10.;gl_FragColor=vec4(s.rgb*(1.-a*1.1*smoothstep(.35,.8,r)),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` });
    this.scene = new THREE.Scene(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m); q.frustumCulled = false; this.scene.add(q); this.cam = new THREE.Camera(); this.v = new THREE.Vector2();
  }
  render(scene, cam, amount) {
    const r = this.r; if (amount < .004) return r.render(scene, cam);
    r.getDrawingBufferSize(this.v); if (this.rt.width !== this.v.x || this.rt.height !== this.v.y) this.rt.setSize(this.v.x, this.v.y);
    this.m.uniforms.a.value = amount; r.setRenderTarget(this.rt); r.render(scene, cam); r.setRenderTarget(null); r.render(this.scene, this.cam);
  }
}
