// Nachbearbeitung der Stufe „Ultra“: Umgebungsverdeckung, Leuchten, Sonnenstrahlen, Linsenreflexe, Tiefenschärfe im Menü, Farbabstimmung.
import * as THREE from '../vendor/three.module.js';
import { compile } from './pbr.js';
import { SoftSmoke } from './smoke.js';
const VERT = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const HASH = 'float h1(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}';
const LEVELS = 6;
// Kamera-Bewegungsunschärfe: Tiefe und vorige Kameramatrix ergeben den Weg jedes Bildpunkts. Autos bewegen sich selbst, deshalb zählt in
// ihrem Kasten ihre eigene vorige Lage; das eigene Auto (Index 0) samt Cockpit bleibt scharf.
const HOT = 8, VECS = () => Array.from({ length: HOT }, () => new THREE.Vector4()), CARS = 5, MATS = () => Array.from({ length: CARS }, () => new THREE.Matrix4());
export class UltraPost {
  constructor(renderer, air, fx) {
    this.air = air;
    this.r = renderer; this.v = new THREE.Vector2(); const H = THREE.HalfFloatType, T = o => new THREE.WebGLRenderTarget(4, 4, { type: H, depthBuffer: false, ...o });
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: H, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.FloatType) });
    this.ao = T(); this.smk = T(); this.soft = new SoftSmoke(fx); this.aoB = T(); this.ray = T(); this.rayB = T(); this.down = Array.from({ length: LEVELS }, () => T()); this.up = Array.from({ length: LEVELS - 1 }, () => T());
    const S = (uniforms, fragmentShader, vertexShader = VERT) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, v]) => [k, { value: v }])), vertexShader, fragmentShader });
    const iP = this.iP = new THREE.Matrix4(), P = this.P = new THREE.Matrix4(), dep = this.rt.depthTexture;
    this.aoM = S({ dep, iP, P, px: new THREE.Vector2(), ph: 0 }, `varying vec2 u;uniform highp sampler2D dep;uniform mat4 iP,P;uniform vec2 px;uniform float ph;${HASH}
      vec3 vp(vec2 q){vec4 p=iP*vec4(vec3(q,texture2D(dep,q).r)*2.-1.,1.);return p.xyz/p.w;}
      void main(){float d=texture2D(dep,u).r;vec3 p=vp(u);if(d>=1.||p.z<-160.){gl_FragColor=vec4(1.,-p.z,0.,1.);return;}
        vec3 a=vp(u+vec2(px.x,0.))-p,b=p-vp(u-vec2(px.x,0.)),c=vp(u+vec2(0.,px.y))-p,e=p-vp(u-vec2(0.,px.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(e.z)?c:e));
        float R=.95,o=0.,rad=clamp(R*P[1][1]/-p.z*.5,px.y*3.,.22),j=h1(gl_FragCoord.xy)*6.283;
        for(int i=0;i<10;i++){float t=(float(i)+.5)/10.,w=j+float(i)*2.39996;vec2 q=u+vec2(cos(w)*px.x/px.y,sin(w))*rad*t;vec3 s=vp(q)-p;float l=length(s);o+=max(dot(n,s)/max(l,1e-4)-.09,0.)*smoothstep(R*1.7,R*.25,l);}
        gl_FragColor=vec4(mix(pow(clamp(1.-o/10.*2.1,0.,1.),1.35),1.,smoothstep(80.,160.,-p.z)),-p.z,0.,1.);}`);
    this.aoBlur = S({ t: this.ao.texture, px: new THREE.Vector2() }, `varying vec2 u;uniform sampler2D t;uniform vec2 px;void main(){vec2 c=texture2D(t,u).rg;float s=0.,w=0.;for(int x=-2;x<=2;x++)for(int y=-2;y<=2;y++){vec2 q=texture2D(t,u+vec2(x,y)*px).rg;float k=exp(-abs(q.g-c.g)/(c.g*.03+.04));s+=q.r*k;w+=k;}gl_FragColor=vec4(s/w,c.g,0.,1.);}`);
    this.rayM = S({ t: air.out.texture, dep, sun: new THREE.Vector3(), asp: 1 }, `varying vec2 u;uniform sampler2D t;uniform highp sampler2D dep;uniform vec3 sun;uniform float asp;${HASH}
      void main(){vec2 d=(sun.xy-u)*.85;float j=h1(gl_FragCoord.xy),s=0.;vec3 c=vec3(0.);for(int i=0;i<28;i++){float k=(float(i)+j)/28.;vec2 q=u+d*k;if(q.x<0.||q.x>1.||q.y<0.||q.y>1.)continue;float r=length((q-sun.xy)*vec2(asp,1.));c+=step(1.,texture2D(dep,q).r)*exp(-r*r*7.)*(1.-k*.75)*min(texture2D(t,q).rgb,vec3(2.2));}gl_FragColor=vec4(c/28.*sun.z,1.);}`);
    this.downM = S({ t: null, px: new THREE.Vector2(), first: 0 }, `varying vec2 u;uniform sampler2D t;uniform vec2 px;uniform float first;vec3 g(vec2 o){vec3 c=min(texture2D(t,u+o*px).rgb,vec3(40.));if(first>0.){float l=max(c.r,max(c.g,c.b));c*=max(l-1.05,0.)/max(l,1e-4);c/=1.+l*.04;}return c;}void main(){gl_FragColor=vec4(g(vec2(0.))*.25+(g(vec2(1.,1.))+g(vec2(-1.,1.))+g(vec2(1.,-1.))+g(vec2(-1.,-1.)))*.125+(g(vec2(2.,0.))+g(vec2(-2.,0.))+g(vec2(0.,2.))+g(vec2(0.,-2.)))*.0625,1.);}`);
    this.upM = S({ t: null, b: null, px: new THREE.Vector2() }, `varying vec2 u;uniform sampler2D t,b;uniform vec2 px;void main(){vec3 c=texture2D(t,u).rgb*4.;for(int i=0;i<4;i++){float a=float(i)*1.5708;vec2 d=vec2(cos(a),sin(a));c+=texture2D(t,u+d*px).rgb*2.+texture2D(t,u+(d+vec2(-d.y,d.x))*px).rgb;}gl_FragColor=vec4(c/16.+texture2D(b,u).rgb,1.);}`);
    this.m = S({ t: air.out.texture, dep, iP, ao: this.aoB.texture, ray: this.rayB.texture, bl: this.up[0].texture, px: new THREE.Vector2(), sun: new THREE.Vector3(), a: 0, drops: 0, time: 0, focus: 0, wet: 0, tint: new THREE.Vector3(), asp: 1, mb: 0, nC: 0, R: new THREE.Matrix4(), C: MATS(), O: MATS(), smk: this.smk.texture, smoke: 0, nH: 0, H: VECS(), Hz: new Float32Array(HOT * 2), road: 0, upV: new THREE.Vector3() }, `uniform sampler2D smk;uniform float smoke;uniform int nH;uniform vec4 H[${HOT}];uniform vec2 Hz[${HOT}];uniform float road;uniform vec3 upV;varying vec2 u;varying float vis;uniform float mb;uniform int nC;uniform mat4 R,C[${CARS}],O[${CARS}];uniform sampler2D t,ao,ray,bl;uniform highp sampler2D dep;uniform mat4 iP;uniform vec2 px;uniform vec3 sun;uniform vec3 tint;uniform float a,drops,time,focus,wet,asp;${HASH}
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float lz(vec2 q){vec4 p=iP*vec4(q*2.-1.,texture2D(dep,q).r*2.-1.,1.);return min(-p.z/p.w,900.);}
      vec3 col(vec2 q){return texture2D(t,q).rgb*mix(1.,texture2D(ao,q).r,.82);}
      bool box(vec4 l){vec3 p=l.xyz/l.w;return abs(p.x)<1.3&&p.y>.04&&p.y<2.6&&abs(p.z)<2.9;}
      vec4 clip(vec2 q){return vec4(vec3(q,texture2D(dep,q).r)*2.-1.,1.);}
      vec2 vel(vec2 q){vec4 c=clip(q),p=R*c;for(int i=0;i<${CARS};i++){if(i>=nC)break;if(box(C[i]*c)){if(i==0)return vec2(0.);p=O[i]*c;break;}}if(p.w<=0.)return vec2(0.);vec2 v=(q-p.xy/p.w*.5-.5)*mb;float l=length(v*vec2(asp,1.));return v*min(1.,.05/max(l,1e-6));}
      float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y)-.5;}
      // Hitzeflimmern: verzerrt nur, was hinter der heißen Luft liegt, und holt auch nur von dort Farbe. H: Ort im Bild, Radius, Stärke; Hz: Tiefe, Zeitversatz
      vec2 heat(vec2 q){float z=lz(q),near=1e5;vec2 o=vec2(0.);for(int i=0;i<${HOT};i++){if(i>=nH)break;vec4 s=H[i];vec2 e=(q-s.xy)*vec2(asp,1.)/s.z;float f=1.-dot(e,e);if(f<=0.||z<Hz[i].x-.1)continue;f*=f;vec2 n=e*5.5+vec2(Hz[i].y,Hz[i].y-time*8.);o+=vec2(vn(n)+.5*vn(n*2.1),vn(n+31.)+.5*vn(n*2.1+31.))*f*s.w*s.z*.045;near=min(near,Hz[i].x-.1);}
        if(road>0.&&z>30.){vec4 p=iP*vec4(q*2.-1.,1.,1.);vec3 r=normalize(p.xyz);float y=dot(r,upV),k=smoothstep(.045,0.,abs(y+.012))*smoothstep(30.,130.,z)*road;if(k>0.){vec2 n=vec2(atan(r.x,-r.z)*90.,y*420.-time*5.);o+=vec2(vn(n)*.5,vn(n*vec2(.6,1.)+17.))*k*px.y*4.5;near=min(near,28.);}}
        if(o!=vec2(0.)&&lz(q+o)<near)return vec2(0.);return o;}
      vec3 ghost(vec2 c,float r,vec3 k){float l=length((u-c)*vec2(asp,1.));return k*(smoothstep(r,r*.82,l)*.5+smoothstep(r*.12,0.,abs(l-r*.92))*.5);}
      void main(){vec2 w=vec2(0.);if(drops>0.){for(int k=0;k<3;k++){vec2 g=vec2(17.,10.)*(1.+float(k)*.8);vec2 q=u*g+float(k)*5.;vec2 id=floor(q);float r=h(id),f=fract(time*(.1+.2*r)+r*7.);vec2 o=fract(q)-vec2(.3+.4*h(id+3.),.75-.5*f);o.y*=.8;float s=(.09+.14*h(id+9.))*(1.-f*f)*step(.5,r);if(s>.01)w-=o*(1.-smoothstep(s*.4,s,length(o)))*.18*drops;}}
        vec2 q=u+w;if(nH>0||road>0.)q+=heat(q);vec2 d=q-vec2(.5,.54);float r=length(d*vec2(1.,.85)),j=h1(gl_FragCoord.xy);vec2 v=mb>0.?vel(q):vec2(0.);vec3 c;
        if(focus>0.){float z=lz(q),coc=clamp((abs(z-focus)-2.2)/z*1.5,0.,1.)*px.y*13.;vec3 s=col(q);float n=1.;for(int i=0;i<36;i++){float g=float(i)*2.39996+j*6.283,m=sqrt((float(i)+.5)/36.);vec2 o=vec2(cos(g)/asp,sin(g))*m*px.y*13.;float zz=lz(q+o),cc=clamp((abs(zz-focus)-2.2)/zz*1.5,0.,1.)*px.y*13.;float e=smoothstep(m*px.y*13.-px.y,m*px.y*13.+px.y,zz<z?cc:min(cc,coc));s+=min(col(q+o),vec3(12.))*e;n+=e;}c=s/n;}
        else if(length(v/px)>1.5){c=col(q);float n=1.;for(int i=0;i<12;i++){vec2 s=q+v*((float(i)+j)/12.-.5);if(nC>0&&box(C[0]*clip(s)))continue;c+=col(s);n++;}c/=n;}
        else{c=col(q);vec3 b=(texture2D(t,q+vec2(px.x,0.)).rgb+texture2D(t,q-vec2(px.x,0.)).rgb+texture2D(t,q+vec2(0.,px.y)).rgb+texture2D(t,q-vec2(0.,px.y)).rgb)*.25;vec3 e=texture2D(t,q).rgb-b;c=max(c+clamp(e*.6,-.14,.14),0.);vec2 o=d*r*r*.004;c.r+=(texture2D(t,q-o).r-texture2D(t,q).r)*.6;c.b+=(texture2D(t,q+o).b-texture2D(t,q).b)*.6;}
        if(smoke>0.){vec4 s=texture2D(smk,q);c=c*(1.-s.a)+s.rgb;}
        c+=texture2D(bl,q).rgb*mix(.022,.04,wet)+texture2D(ray,q).rgb*.15*tint;
        if(vis>0.&&sun.z>0.){vec2 e=vec2(.5)-sun.xy;c+=(ghost(sun.xy+e*.7,.035,vec3(.5,.7,.35))+ghost(sun.xy+e*1.32,.07,vec3(.25,.4,.6))+ghost(sun.xy+e*1.6,.03,vec3(.7,.4,.2)))*.03*vis*sun.z;c+=tint*exp(-abs(u.y-sun.y)*90.)*exp(-abs(u.x-sun.x)*4.)*.16*vis*sun.z;}
        c*=1.-(.12+a*.8)*smoothstep(.42,.95,length((u-.5)*vec2(1.05,1.)));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb+=(h(gl_FragCoord.xy+fract(time)*91.)-.5)*.018;}`,
      `varying vec2 u;varying float vis;uniform highp sampler2D dep;uniform vec3 sun;uniform float asp;void main(){u=uv;vis=0.;for(int i=0;i<12;i++){float a=float(i)*2.4,m=float(i)/12.;vec2 q=sun.xy+vec2(cos(a)/asp,sin(a))*m*.014;if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.)vis+=step(1.,textureLod(dep,q,0.).r)/12.;}gl_Position=vec4(position.xy,0.,1.);}`);
    this.m.toneMapped = true; this.scene = new THREE.Scene(); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m); this.q.frustumCulled = false; this.scene.add(this.q); this.cam = new THREE.Camera(); this.s = new THREE.Vector3(); this.VP = new THREE.Matrix4(); this.oldVP = new THREE.Matrix4(); this.iVP = new THREE.Matrix4(); this.eye = new THREE.Vector3(); this.dir = new THREE.Vector3(); this.cut = null; this.was = new Map();
  }
  size(w, h) {
    if (this.rt.width === w && this.rt.height === h) return; const z = (t, d) => t.setSize(Math.max(1, w / d | 0), Math.max(1, h / d | 0)); z(this.rt, 1); z(this.ao, 2); z(this.smk, 2); z(this.aoB, 2); z(this.ray, 4); z(this.rayB, 4); this.down.forEach((t, i) => z(t, 2 << i)); this.up.forEach((t, i) => z(t, 2 << i));
  }
  pass(m, to) { this.q.material = m; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }
  // Shader vorab übersetzen, wie sie render() braucht: alles in Zwischenbilder, nur m auf den Bildschirm
  warm() { const r = this.r, old = r.getRenderTarget(), go = (t, l) => { const s = new THREE.Scene(); for (const m of l) s.add(new THREE.Mesh(this.q.geometry, m)); r.setRenderTarget(t); return compile(r, s, this.cam); }, p = [go(this.ao, [this.aoM, this.aoBlur, this.rayM, this.downM, this.upM, this.air.m[16] ??= this.air.mk(16), this.air.mix, this.soft.m]), go(null, [this.m])]; r.setRenderTarget(old); return Promise.all(p); }
  // Speicher freigeben, wenn eine niedrigere Stufe gewählt wird
  release() { for (const t of [this.rt, this.smk, this.ao, this.aoB, this.ray, this.rayB, ...this.down, ...this.up]) t.dispose(); }
  // Belichtungszeit exp in s; cut: Kennung der Kamera, ein Wechsel oder ein Sprung setzt die Unschärfe zurück
  motion(cam, { exp, dt, cut, cars }) {
    const u = this.m.uniforms, e = this.eye, d = cam.getWorldDirection(this.s), jump = this.cut !== cut || e.distanceTo(cam.position) > 2 + 130 * dt || d.dot(this.dir) < .94; this.cut = cut; e.copy(cam.position); this.dir.copy(d);
    this.VP.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.iVP.copy(this.VP).invert(); u.mb.value = exp > 0 && dt > 0 && !jump ? exp / dt : 0; u.R.value.multiplyMatrices(this.oldVP, this.iVP);
    const l = cars.slice(0, CARS), old = this.was; u.nC.value = l.length; l.forEach((o, i) => { const C = u.C.value[i].copy(o.matrixWorld).invert().multiply(this.iVP); u.O.value[i].multiplyMatrices(this.oldVP, old.get(o) ?? o.matrixWorld).multiply(C); });
    for (const o of old.keys()) if (!l.includes(o)) old.delete(o); for (const o of l) old.set(o, (old.get(o) ?? new THREE.Matrix4()).copy(o.matrixWorld)); this.oldVP.copy(this.VP);
  }
  // hot: heiße Stellen als [x, y, z, Radius in m, Stärke]; road: Flimmern über der Straße, 0 bis 1
  haze(cam, hot, road, asp) {
    const u = this.m.uniforms, p = this.s; let n = 0; hot.forEach((a, i) => { if (n >= HOT || a[4] <= .02) return; p.set(a[0], a[1], a[2]).applyMatrix4(cam.matrixWorldInverse); const z = -p.z; if (z < .4 || z > 45) return; const r = a[3] * cam.projectionMatrix.elements[5] / z * .5; p.applyMatrix4(cam.projectionMatrix); if (Math.abs(p.x) > 1 + 2 * r || Math.abs(p.y) > 1 + 2 * r) return;
      u.H.value[n].set(p.x * .5 + .5, p.y * .5 + .5, r, a[4]); u.Hz.value[n * 2] = z; u.Hz.value[n * 2 + 1] = i * 7.3; n++; }); u.nH.value = n; u.road.value = road; u.upV.value.set(0, 1, 0).transformDirection(cam.matrixWorldInverse);
  }
  // sunDir: Richtung zur Sonne, sunK: Stärke der Strahlen; focus: Schärfeabstand in m (0 = aus)
  render(scene, cam, { amount, drops, time, sunDir, sunK, focus, wet, tint, far, scale = 1, blur = { exp: 0, dt: 0, cut: null, cars: [] }, hot = [], road = 0, smoke = true }) {
    const r = this.r, v = this.v, u = this.m.uniforms; r.getDrawingBufferSize(v); this.size(Math.round(v.x * scale), Math.round(v.y * scale)); r.setRenderTarget(this.rt); r.clear(); const pts = this.soft.fx.smoke; if (smoke) pts.visible = false; r.render(scene, cam); pts.visible = true; const air = this.air.run(this.rt, cam, 16, false, far);
    u.smoke.value = smoke && this.soft.render(r, this.smk, this.rt.depthTexture, cam, sunDir) ? 1 : 0; this.motion(cam, blur); this.haze(cam, hot, road, v.x / v.y); this.P.copy(cam.projectionMatrix); this.iP.copy(cam.projectionMatrixInverse); const asp = v.x / v.y, px = (m, t) => m.uniforms.px.value.set(1 / t.width, 1 / t.height);
    px(this.aoM, this.ao); this.pass(this.aoM, this.ao); px(this.aoBlur, this.ao); this.pass(this.aoBlur, this.aoB);
    const s = this.s.set(sunDir.x, sunDir.y, sunDir.z).transformDirection(cam.matrixWorldInverse), front = -s.z; s.applyMatrix4(cam.projectionMatrix); const x = s.x * .5 + .5, y = s.y * .5 + .5, off = Math.max(Math.abs(x - .5), Math.abs(y - .5)), k = front > 0 ? sunK * Math.min(1, Math.max(0, (1.1 - off) / .5)) : 0; u.sun.value.set(x, y, k);
    this.rayM.uniforms.sun.value.set(x, y, k); this.rayM.uniforms.asp.value = asp;
    if (k > 0) { this.pass(this.rayM, this.ray); this.upM.uniforms.b.value = this.ray.texture; this.upM.uniforms.t.value = this.ray.texture; this.upM.uniforms.px.value.set(1.5 / this.ray.width, 1.5 / this.ray.height); this.pass(this.upM, this.rayB); } else { r.setRenderTarget(this.rayB); r.clear(); }
    const D = this.downM.uniforms, B = this.upM.uniforms; let src = air; this.down.forEach((t, i) => { D.t.value = src.texture; D.first.value = i ? 0 : 1; D.px.value.set(1 / src.width, 1 / src.height); this.pass(this.downM, t); src = t; });
    for (let i = LEVELS - 2; i >= 0; i--) { B.t.value = src.texture; B.b.value = this.down[i].texture; B.px.value.set(1 / src.width, 1 / src.height); this.pass(this.upM, this.up[i]); src = this.up[i]; }
    px(this.m, this.rt); u.a.value = amount; u.drops.value = drops; u.time.value = time; u.focus.value = focus; u.wet.value = wet; u.tint.value.copy(tint); u.asp.value = asp; this.pass(this.m, null);
  }
}
