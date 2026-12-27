// Weicher Rauch der Stufe „Ultra“: Reifenrauch, Staub und Gischt aus Effects in halber Auflösung, mit weichen Kanten an Straße und Autos,
// Sonnenlicht, Selbstschattierung und Verwirbelung. Niedrigere Stufen zeichnen weiter die einfachen Punkte.
import * as THREE from '../vendor/three.module.js';
import { U } from './gfx.js';
import { NIGHT, TRACK } from './tracks.js';
const DIRT = TRACK.theme === 'wueste' ? 'vec3(.34,.2,.11)' : 'vec3(.14,.1,.045)';
export class SoftSmoke {
  constructor(fx) {
    this.fx = fx; const k = fx.k, g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3)); g.setIndex([0, 1, 2, 2, 1, 3]);
    const at = n => { const a = new THREE.InstancedBufferAttribute(new Float32Array(k * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }; this.a = at('a'); this.b = at('b'); this.tau = new Float32Array(k); this.live = []; this.turn = 0;
    this.m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, toneMapped: false,
      uniforms: { dep: { value: null }, iP: { value: new THREE.Matrix4() }, res: { value: new THREE.Vector2() }, sun: { value: new THREE.Vector3() }, uSunC: U.uSunC, uSkyL: U.uSkyL },
      // a: Ort und Größe; b: Deckkraft, Schmutz, Nummer (ganzzahlig) plus Alter/8, Schatten
      vertexShader: `attribute vec4 a,b;varying vec2 q;varying vec4 k;varying float seed,z,R;void main(){seed=floor(b.z)*1.37;k=vec4(b.xy,fract(b.z)*8.,b.w);q=position.xy;R=a.w*.5;vec3 w=a.xyz;float t=k.z;w+=vec3(sin(seed+t*1.7),sin(seed*1.9+t*1.3)*.5,cos(seed*2.3+t*1.5))*.28*t;w.y+=R*.25;
        vec4 p=viewMatrix*vec4(w,1.);z=-p.z;k.x*=smoothstep(1.2,5.,z);p.xy+=position.xy*R*1.15;gl_Position=k.x>0.?projectionMatrix*p:vec4(0.,0.,2.,1.);}`,
      fragmentShader: `varying vec2 q;varying vec4 k;varying float seed,z,R;uniform highp sampler2D dep;uniform mat4 iP;uniform vec2 res;uniform vec3 sun,uSunC,uSkyL;
        float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
        // Dichte an einer Stelle der Wolke: gedreht, verwirbelt, mit dem Alter ausfransend
        float den(vec2 p){float r=length(p);if(r>1.)return 0.;float a=seed*2.+k.z*(fract(seed*3.7)-.5)*1.6;vec2 s=mat2(cos(a),-sin(a),sin(a),cos(a))*p*1.7+seed;vec2 w=vec2(n(s+k.z*.7),n(s+19.-k.z*.6))-.5;s+=w*1.7;float m=n(s*1.6)*.55+n(s*3.7+7.)*.3+n(s*8.1+3.)*.15;return smoothstep(.12+.1*min(k.z,1.5),.75,m*(1.25-r*r)+.22*(1.-r))*smoothstep(1.,.7,r);}
        void main(){float d=den(q);if(d<=.004)discard;vec2 u=gl_FragCoord.xy/res;vec4 p=iP*vec4(vec3(u,texture2D(dep,u).r)*2.-1.,1.);float sz=-p.z/p.w,soft=clamp((sz-z+R*.12)/(R*.55),0.,1.);if(soft<=0.)discard;
          float r2=dot(q,q);vec3 nn=normalize(vec3(q,sqrt(max(1.-r2,.05))));vec3 s=sun;float toS=den(q+s.xy*.32);float shade=exp(-toS*1.5-k.w),lit=.42+.58*clamp(dot(nn,s)*.6+.4,0.,1.);
          vec3 V=normalize(vec3((u*2.-1.)*vec2(iP[0][0],iP[1][1]),-1.));float c=max(dot(V,s),0.),ph=1.+1.8*pow(c,6.)*(1.-d*.6);
          vec3 alb=mix(vec3(.74,.76,.79),${DIRT},k.y);vec3 col=alb*(uSunC*.3*lit*shade*ph+uSkyL*(.62+.3*nn.y)*(1.-.35*min(k.w,1.))${NIGHT ? '+vec3(.07,.075,.09)' : ''});float al=clamp(k.x*d*soft*1.5,0.,1.);gl_FragColor=vec4(col*al,al);}` });
    this.mesh = new THREE.Mesh(g, this.m); this.mesh.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.mesh);
  }
  // Lebende Wolken von hinten nach vorn sortieren; ein Sechstel je Bild bekommt frische Schatten der Wolken, die zur Sonne hin liegen
  sort(cam, sun) {
    const { sp, sd, sa, k } = this.fx, l = this.live, e = cam.matrixWorldInverse.elements, a = this.a.array, b = this.b.array, z = this.z ??= new Float32Array(k); l.length = 0;
    for (let i = 0; i < k; i++) if (sd[i * 3 + 1] > 0) { z[i] = e[2] * sp[i * 3] + e[6] * sp[i * 3 + 1] + e[10] * sp[i * 3 + 2]; l.push(i); } else this.tau[i] = 0;
    this.turn = (this.turn + 1) % 6; for (const i of l) { if (i % 6 !== this.turn) continue; const x = sp[i * 3], y = sp[i * 3 + 1], w = sp[i * 3 + 2]; let t = 0; for (const j of l) { if (j === i) continue; const dx = sp[j * 3] - x, dy = sp[j * 3 + 1] - y, dz = sp[j * 3 + 2] - w, f = dx * sun.x + dy * sun.y + dz * sun.z; if (f <= 0 || f > 9) continue; const r = sd[j * 3] * .5 + .2, o = (dx * dx + dy * dy + dz * dz - f * f) / (r * r); if (o < 1) t += sd[j * 3 + 1] * (1 - o); } this.tau[i] = Math.min(1.6, t * .9); }
    l.sort((p, q) => z[p] - z[q]); l.forEach((i, n) => { n *= 4; a[n] = sp[i * 3]; a[n + 1] = sp[i * 3 + 1]; a[n + 2] = sp[i * 3 + 2]; a[n + 3] = sd[i * 3]; b[n] = sd[i * 3 + 1]; b[n + 1] = sd[i * 3 + 2]; b[n + 2] = i + Math.min(.99, sa[i] / 8); b[n + 3] = this.tau[i]; });
    this.g.instanceCount = l.length; this.a.needsUpdate = this.b.needsUpdate = true; return l.length;
  }
  render(r, to, dep, cam, sunDir) {
    if (!this.sort(cam, sunDir)) return false; const u = this.m.uniforms; u.dep.value = dep; u.iP.value.copy(cam.projectionMatrixInverse); u.res.value.set(to.width, to.height); u.sun.value.copy(sunDir).transformDirection(cam.matrixWorldInverse);
    const al = r.getClearAlpha(); r.setRenderTarget(to); r.setClearAlpha(0); r.clear(); r.render(this.scene, cam); r.setClearAlpha(al); return true;
  }
}
