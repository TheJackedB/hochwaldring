// Tempo-Nachbearbeitung: radiale Bewegungsunschärfe zum Rand hin, Bildmitte bleibt scharf.
import * as THREE from '../vendor/three.module.js';
export class SpeedBlur {
  constructor(renderer, air) {
    this.air = air; this.r = renderer; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.FloatType) }); this.amount = 0;
    this.m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: air.out.texture }, a: { value: 0 }, drops: { value: 0 }, time: { value: 0 }, c: { value: new THREE.Vector2(.5, .54) } },
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `varying vec2 u;uniform sampler2D t;uniform float a,drops,time;uniform vec2 c;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      void main(){vec2 w=vec2(0.);if(drops>0.){for(int k=0;k<2;k++){vec2 g=vec2(17.,10.)*(1.+float(k)*.9);vec2 q=u*g+float(k)*5.;vec2 id=floor(q);float r=h(id),t=fract(time*(.12+.2*r)+r*7.);vec2 o=fract(q)-vec2(.3+.4*h(id+3.),.75-.5*t);o.y*=.8;float s=(.09+.13*h(id+9.))*(1.-t*t)*step(.55,r);if(s>.01)w-=o*(1.-smoothstep(s*.4,s,length(o)))*.16*drops;}}
      vec2 u=u+w;vec2 d=u-c;float r=length(d*vec2(1.,.85));float k=a*smoothstep(.17,.62,r);float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);vec4 s=vec4(0.);for(int i=0;i<10;i++)s+=texture2D(t,u-d*k*(float(i)+j)/10.);s/=10.;vec3 gl=textureLod(t,u,4.).rgb*.4+textureLod(t,u,5.5).rgb*.35+textureLod(t,u,7.).rgb*.25;s.rgb+=max(gl-1.05,vec3(0.))*.12;gl_FragColor=vec4(s.rgb*(1.-a*1.1*smoothstep(.35,.8,r)),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` });
    this.scene = new THREE.Scene(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m); q.frustumCulled = false; this.scene.add(q); this.cam = new THREE.Camera(); this.v = new THREE.Vector2();
  }
  render(scene, cam, amount, drops = 0, time = 0, scale = 1, steps = 16, far = null) {
    const r = this.r; 
    r.getDrawingBufferSize(this.v); const w = Math.round(this.v.x * scale), h = Math.round(this.v.y * scale); if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h);
    this.m.uniforms.a.value = amount; this.m.uniforms.drops.value = drops; this.m.uniforms.time.value = time; r.setRenderTarget(this.rt); r.render(scene, cam); this.air.run(this.rt, cam, steps, true, far); r.setRenderTarget(null); r.render(this.scene, this.cam);
  }
}
