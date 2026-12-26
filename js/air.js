// Luft: Himmel und Dunst aus derselben Streuformel (Rayleigh, Mie, Ozon). Der Himmel liegt in einer kleinen Textur,
// der Dunst wird je Bildpunkt aus dem Tiefenpuffer gerechnet. Sonnenfarbe und Himmelslicht kommen aus denselben Zahlen.
import * as THREE from '../vendor/three.module.js';
import { TER } from './gfx.js';
const RP = 6360e3, RA = 6460e3, BR = [5.8e-6, 13.5e-6, 33.1e-6], BO = [.65e-6, 1.88e-6, .085e-6], BM = 4e-6, HR = 8000, HM = 1200, G = .76, ALT = 200;
export const HAZE = 4; // Spielwelten sind klein: Dunst viermal so dicht wie in echt
const v3 = a => `vec3(${a.map(x => x.toExponential(4)).join(',')})`;
export const ATMO = `const float PI_=3.14159265;const vec3 bR=${v3(BR)},bO=${v3(BO)};const float bM=${BM.toExponential()};
float phR(float c){return .0596831*(1.+c*c);}float phM(float c){const float g=${G};return .0795775*(1.-g*g)/pow(1.+g*g-2.*g*c,1.5);}`;
const LUT = `precision highp float;varying vec2 u;uniform vec3 sun;${ATMO}
const float RP=${RP}.,RA=${RA}.;vec3 dens(float h){return vec3(exp(-h/${HR}.),exp(-h/${HM}.),max(0.,1.-abs(h-25000.)/15000.));}
vec3 ext(vec3 t){return exp(-(bR*t.x+vec3(bM*1.1*t.y)+bO*t.z));}
float hit(vec3 p,vec3 d,float r){float b=dot(p,d),c=dot(p,p)-r*r,q=b*b-c;return q<0.?-1.:-b+(r>RP+1.?1.:-1.)*sqrt(q);}
vec3 toSun(vec3 p){if(hit(p,sun,RP)>0.)return vec3(0.);float L=hit(p,sun,RA);vec3 t=vec3(0.);for(int i=0;i<8;i++){float s=(float(i)+.5)/8.;t+=dens(length(p+sun*L*s*s)-RP)*L*(2.*float(i)+1.)/64.;}return ext(t);}
void main(){float az=(u.x-.5)*2.*PI_,e=(u.y-.5)*2.,el=sign(e)*e*e*PI_*.5;vec3 d=vec3(cos(el)*sin(az),sin(el),cos(el)*cos(az)),p=vec3(0.,RP+${ALT}.,0.);float L=hit(p,d,RP),mu=dot(d,sun);bool gr=L>0.;if(!gr)L=hit(p,d,RA);
 vec3 t=vec3(0.),R=vec3(0.),M=vec3(0.);for(int i=0;i<16;i++){float a=float(i)/16.,b=float(i+1)/16.,ds=L*(b*b-a*a),s=L*(a*a+b*b)*.5;vec3 q=p+d*s,k=dens(length(q)-RP)*ds;vec3 T=ext(t+k*.5)*toSun(q);R+=T*k.x;M+=T*k.y;t+=k;}
 vec3 c=R*bR*phR(mu)+M*bM*phM(mu);if(gr)c+=ext(t)*vec3(.06,.08,.045)/PI_*toSun(p)*max(sun.y,0.)*1.2;gl_FragColor=vec4(c,1.);}`;
export const SKYUV = 'vec2 skyUv(vec3 d){float e=asin(clamp(d.y,-1.,1.))/1.5707963;return vec2(atan(d.x,d.z)/6.2831853+.5,.5+.5*sign(e)*sqrt(abs(e)));}';
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
// ---------- Dieselbe Formel für einzelne Richtungen auf dem Prozessor
const dens = h => [Math.exp(-h / HR), Math.exp(-h / HM), Math.max(0, 1 - Math.abs(h - 25000) / 15000)], ext = t => BR.map((b, i) => Math.exp(-(b * t[0] + BM * 1.1 * t[1] + BO[i] * t[2]))), exit = (p, d, r) => { const b = p[0] * d[0] + p[1] * d[1] + p[2] * d[2], c = p[0] ** 2 + p[1] ** 2 + p[2] ** 2 - r * r, q = b * b - c; return q < 0 ? -1 : -b + (r > RP ? 1 : -1) * Math.sqrt(q); }, along = (p, d, s) => [p[0] + d[0] * s, p[1] + d[1] * s, p[2] + d[2] * s];
export function sunThrough(sun, p = [0, RP + ALT, 0]) { if (exit(p, sun, RP) > 0) return [0, 0, 0]; const L = exit(p, sun, RA), t = [0, 0, 0]; for (let i = 0; i < 8; i++) { const s = (i + .5) / 8, k = dens(Math.hypot(...along(p, sun, L * s * s)) - RP); for (let c = 0; c < 3; c++) t[c] += k[c] * L * (2 * i + 1) / 64; } return ext(t); }
export function skyRadiance(sun, d) { const p = [0, RP + ALT, 0], L = exit(p, d, RA), t = [0, 0, 0], o = [0, 0, 0], mu = d[0] * sun[0] + d[1] * sun[1] + d[2] * sun[2], pr = .0596831 * (1 + mu * mu), pm = .0795775 * (1 - G * G) / (1 + G * G - 2 * G * mu) ** 1.5; for (let i = 0; i < 16; i++) { const a = i / 16, b = (i + 1) / 16, ds = L * (b * b - a * a), q = along(p, d, L * (a * a + b * b) * .5), k = dens(Math.hypot(...q) - RP).map(v => v * ds), T = ext(t.map((v, c) => v + k[c] * .5)), S = sunThrough(sun, q); for (let c = 0; c < 3; c++) { o[c] += T[c] * S[c] * (k[0] * BR[c] * pr + k[1] * BM * pm); t[c] += k[c]; } } return o; }
// Bestrahlungsstärke des Himmels auf den waagerechten Boden, für Sonne der Stärke 1
export function skyIrradiance(sun) { const o = [0, 0, 0], ne = 7, na = 12; for (let i = 0; i < ne; i++) for (let j = 0; j < na; j++) { const y = (i + .5) / ne, r = Math.sqrt(1 - y * y), a = (j + .5) / na * 2 * Math.PI, c = skyRadiance(sun, [r * Math.sin(a), y, r * Math.cos(a)]), w = y * 2 * Math.PI / (ne * na); for (let k = 0; k < 3; k++) o[k] += c[k] * w; } return o; }

export class Air {
  constructor(renderer, U) {
    this.r = renderer; const H = THREE.HalfFloatType; this.lut = new THREE.WebGLRenderTarget(256, 128, { type: H, depthBuffer: false, wrapS: THREE.RepeatWrapping }); this.sun = new THREE.Vector3(0, 1, 0); this.sunC = new THREE.Vector3(); this.skyL = new THREE.Vector3(); this.over = new THREE.Vector3(); this.v = new THREE.Vector2();
    const S = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending, uniforms, vertexShader: VS, fragmentShader }); this.scene = new THREE.Scene(); this.cam = new THREE.Camera(); this.lutM = S({ sun: { value: new THREE.Vector3() } }, LUT); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.lutM); this.q.frustumCulled = false; this.scene.add(this.q);
    this.thin = new THREE.WebGLRenderTarget(4, 4, { type: H, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.out = new THREE.WebGLRenderTarget(4, 4, { type: H, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const sh = this.u = { dep: { value: null }, iP: { value: new THREE.Matrix4() }, cW: { value: new THREE.Matrix4() }, eye: { value: new THREE.Vector3() }, sun: { value: this.sun }, sunC: { value: this.sunC }, skyL: { value: this.skyL }, over: { value: this.over }, grey: { value: 0 }, uTer: U.uTer, far: { value: null }, farM: { value: new THREE.Matrix4() }, shaft: { value: 0 }, src: { value: null }, thin: { value: this.thin.texture }, px: { value: new THREE.Vector2() } };
    const COM = `varying vec2 u;uniform highp sampler2D dep;uniform mat4 iP,cW;uniform vec3 eye;uniform float grey;${ATMO}\nvec3 ray(vec2 q,out float D){float d=texture2D(dep,q).r;vec4 p=iP*vec4(vec3(q,d)*2.-1.,1.);p.xyz/=p.w;D=d>=1.?-1.:length(p.xyz);return normalize(mat3(cW)*p.xyz);}`;
    this.mk = steps => S(sh, `precision highp sampler2DShadow;${COM}uniform vec3 sun,sunC,skyL,over;uniform sampler2D uTer;uniform sampler2DShadow far;\n#define TC vec2(${TER.cx}.,${TER.cz}.)\n#define TS ${TER.size}.\nuniform mat4 farM;uniform float shaft;
      void main(){float D;vec3 d=ray(u,D);if(D<0.){gl_FragColor=vec4(0.,0.,0.,6e4);return;}float mu=dot(d,sun),j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));vec3 I=vec3(0.),T=vec3(1.);
       vec3 sR=bR*phR(mu)*${HAZE.toFixed(1)};float sM=bM*phM(mu)*${HAZE.toFixed(1)};
       for(int i=0;i<${steps};i++){float a=float(i)/${steps}.,b=float(i+1)/${steps}.,ds=D*(b*b-a*a);vec3 p=eye+d*D*mix(a*a,b*b,.25+.5*j);float r=exp(-max(p.y,0.)/${HR}.),m=exp(-max(p.y,0.)/${HM}.);
        float vis=smoothstep(-12.,12.,p.y-texture2D(uTer,(p.xz-TC)/TS+.5).r);if(shaft>0.&&vis>0.){vec4 q=farM*vec4(p,1.);if(all(lessThan(abs(q.xyz-.5),vec3(.49))))vis*=texture(far,q.xyz);}
        vec3 sr=bR*r*${HAZE.toFixed(1)},e=sr+vec3(bM*1.1*m*${HAZE.toFixed(1)}+grey);vec3 s=(sR*r+sM*m+grey*.08)*sunC*vis+(sr+bM*m*${HAZE.toFixed(1)})*skyL*.6+grey*over;vec3 k=exp(-e*ds);I+=T*s*(1.-k)/max(e,vec3(1e-9));T*=k;}
       gl_FragColor=vec4(I,D);}`);
    this.mix = S(sh, `${COM}uniform sampler2D src,thin;uniform vec2 px;void main(){vec4 c=texture2D(src,u);float D;vec3 d=ray(u,D);if(D<0.){gl_FragColor=vec4(c.rgb,1.);return;}
      vec2 g=u/px-.5,f=fract(g),b=(floor(g)+.5)*px;vec3 I=vec3(0.);float w=0.;for(int i=0;i<4;i++){vec2 o=vec2(i&1,i>>1);vec4 t=texture2D(thin,b+o*px);vec2 q=mix(1.-f,f,o)+.03;float k=q.x*q.y/(.02+abs(t.a-D)/D);I+=t.rgb*k;w+=k;}
      float y0=max(eye.y,0.),dy=d.y*D;vec2 H=vec2(${HR}.,${HM}.),h0=exp(-y0/H),L=abs(dy)>1.?H*(h0-exp(-max(y0+dy,0.)/H))/dy*D:h0*D;vec3 T=exp(-(bR*L.x+vec3(bM*1.1*L.y))*${HAZE.toFixed(1)}-grey*D);gl_FragColor=vec4(c.rgb*T+I/w,1.);}`); this.m = {};
  }
  pass(m, to) { this.q.material = m; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }
  setSun(dir) { const s = [dir.x, dir.y, dir.z], old = this.r.getRenderTarget(); this.sun.copy(dir); this.lutM.uniforms.sun.value.set(0, dir.y, Math.hypot(dir.x, dir.z)); /* Textur zählt ab der Sonnenrichtung */ this.pass(this.lutM, this.lut); this.r.setRenderTarget(old); this.T = sunThrough(s); this.E = skyIrradiance(s); }
  // Dunst über das fertige Bild legen; rt braucht eine Tiefentextur. Ergebnis liegt in this.out
  run(rt, cam, steps, mips, far) {
    const u = this.u, w = rt.width, h = rt.height; if (this.out.width !== w || this.out.height !== h) { this.out.setSize(w, h); this.thin.setSize(Math.ceil(w / 2), Math.ceil(h / 2)); } const t = this.out.texture; if (t.generateMipmaps !== mips) { this.out.dispose(); t.generateMipmaps = mips; t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; }
    u.dep.value = rt.depthTexture; u.src.value = rt.texture; u.iP.value.copy(cam.projectionMatrixInverse); u.cW.value.copy(cam.matrixWorld); u.eye.value.setFromMatrixPosition(cam.matrixWorld); u.px.value.set(1 / this.thin.width, 1 / this.thin.height); const d = far?.shadow.map?.depthTexture; u.shaft.value = d ? 1 : 0; u.far.value = d ?? null; if (d) u.farM.value.copy(far.shadow.matrix);
    this.pass(this.m[steps] ??= this.mk(steps), this.thin); this.pass(this.mix, this.out); this.r.setRenderTarget(null); return this.out;
  }
}
