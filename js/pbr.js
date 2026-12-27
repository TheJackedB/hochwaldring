// Materialien aus Code: je Oberfläche ein kachelbares Höhenfeld, daraus Farbe, Neigung (Normale), Rauheit und Verdeckung.
// uA: rgb = Wurzel der Albedo, a = Höhe 0..1 | uB: xy = Neigung (±2), z = Rauheit, w = Umgebungsverdeckung
import * as THREE from '../vendor/three.module.js';
export const LAYER = { rock: 0, grass: 1, forest: 2, snow: 3, shore: 4, asphalt: 5, concrete: 6, metal: 7, wood: 8, bark: 9 };
// Mittlere Albedo der echten Oberfläche; wird beim Erzeugen gemessen und eingestellt
export const ALBEDO = [.2, .08, .06, .8, .09, .05, .3, .5, .2, .09];
// Verstärkung je Oberfläche, damit ALBEDO stimmt, für 1024 und 512 Bildpunkte. Einmal gemessen, denn Zurücklesen von der Grafikkarte hält das Laden an.
// Nach Änderungen an HEIGHT oder DERIVE: node test/ultra.cjs prüft die Helligkeit und nennt die neuen Werte
const GAIN = { 1024: [1.0866, 1.3135, 1.4019, .9731, .8786, 1.3654, 1.0437, 1.0164, 1.4117, 1.3622], 512: [1.0845, 1.2827, 1.3742, .9698, .8729, 1.3572, 1.0415, 1.0139, 1.4165, 1.3409] };
const N = ALBEDO.length;
const LIB = `precision highp float;varying vec2 u;
vec2 h2(vec2 c,float P,float s){c=mod(c,P);vec3 q=fract(vec3(c.xyx)*vec3(.1031,.1030,.0973)+s*.137);q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p,float P,float s){p*=P;vec2 i=floor(p),f=p-i;f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h2(i,P,s).x,h2(i+vec2(1,0),P,s).x,f.x),mix(h2(i+vec2(0,1),P,s).x,h2(i+vec2(1,1),P,s).x,f.x),f.y);}
float fb(vec2 p,float P,float s){float a=.5,r=0.,n=0.;for(int i=0;i<6;i++){r+=a*vn(p,P,s+float(i));n+=a;a*=.5;P*=2.;}return r/n;}
// Voronoi: x Abstand zum Kern, y Abstand zur (geraden) Zellkante, zw Zufall der Zelle; r Vektor zum Kern
vec4 vo(vec2 p,float P,float s,out vec2 r){p*=P;vec2 i=floor(p),f=p-i,g0;float d=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=g+h2(i+g,P,s)*.9+.05-f;float l=dot(o,o);if(l<d){d=l;r=o;g0=g;}}
 float e=9.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 g=g0+vec2(x,y),o=g+h2(i+g,P,s)*.9+.05-f,q=o-r;if(dot(q,q)>1e-5)e=min(e,dot(.5*(r+o),normalize(q)));}return vec4(sqrt(d),e,h2(i+g0,P,s+31.));}
// Ebene Bruchfläche je Zelle, zufällig gekippt
float facet(vec2 p,float P,float s,float tilt,out float e){vec2 r;vec4 v=vo(p,P,s,r);e=v.y;vec2 g=h2(floor(v.zw*911.),997.,s+3.)-.5;return v.z*.6-dot(r,g)*tilt;}
// Halme, Nadeln, Kratzer: n kurze gerade Striche je Zelle; gibt Höhe und Zufall des obersten Strichs
vec2 dash(vec2 p,float P,float s,float len,float w,float dir,float spread){vec2 b=vec2(0.);p*=P;vec2 i=floor(p),f=p-i;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)for(int k=0;k<2;k++){vec2 g=vec2(x,y),h=h2(i+g,P,s+float(k)*7.),q=h2(i+g,P,s+50.+float(k)*7.);float a=dir+(q.x-.5)*spread;vec2 d=f-g-h,t=vec2(cos(a),sin(a));float al=dot(d,t),ac=dot(d,vec2(-t.y,t.x))+al*al*(q.y-.5)*.8;float l=len*(.6+.6*q.y);float z=(1.-smoothstep(w*.3,w,abs(ac)*(1.+max(al/l,0.))))*step(abs(al),l)*(.45+.55*h.x+.2*al/l);if(z>b.x)b=vec2(z,h.y);}return b;}
`;
// H liefert: x Höhe in m (Kachel 5 m), yzw Masken für Farbe und Rauheit
const HEIGHT = `${LIB}uniform int L;
vec4 H(vec2 p){vec2 r;float e1,e2,e3;
 if(L==0){vec2 q=p+(vec2(fb(p,3.,1.),fb(p,3.,9.))-.5)*.02;float a=facet(q,4.,1.,1.5,e1),b=facet(q,9.,2.,1.6,e2),c=facet(q,23.,3.,1.6,e3);float cr=min(mix(1.,smoothstep(.0,.016,e1),smoothstep(.35,.6,vn(p,4.,14.))),mix(1.,smoothstep(.0,.03,e2),.6*smoothstep(.45,.6,vn(p,5.,4.))));
  vec4 k=vo(p*vec2(1.,1.),3.,8.,r);cr=min(cr,smoothstep(.0,.007,k.y));return vec4(a*.34+b*.17+c*.06+fb(p,40.,5.)*.012-(1.-cr)*.09,cr,fb(p,6.,6.),a);}
 if(L==1){vec2 a=dash(p,26.,1.,.85,.09,0.,6.28),b=dash(p,41.,2.,.8,.1,0.,6.28),c=dash(p,63.,3.,.7,.12,0.,6.28);float m=max(a.x,max(b.x*.8,c.x*.6)),id=a.x>=m?a.y:b.x*.8>=m?b.y:c.y;return vec4(m*.05+fb(p,5.,4.)*.1,m,id,fb(p,4.,5.));}
 if(L==2){vec4 v=vo(p,62.,1.,r);vec2 o=normalize(v.zw-.5+1e-3);float al=dot(r,o),ac=dot(r,vec2(-o.y,o.x));float leaf=smoothstep(.42,.36,length(vec2(al*.8,ac*1.5)));float rib=1.-smoothstep(.0,.05,abs(ac));vec2 n=dash(p,48.,2.,.9,.05,0.,6.28),t=dash(p,9.,3.,.55,.02,0.,6.28);float on=leaf*step(.42,v.z);
  float base=fb(p,8.,4.)*.09+fb(p,60.,6.)*.012;float h=base+on*(.018+.02*v.w-ac*.03+rib*.004)+n.x*.008+t.x*.022*step(.5,t.y);return vec4(h,on>.5?.5+.5*v.w:n.x*.35,t.x>.1&&t.y>.5?1.:0.,fb(p,5.,7.));}
 if(L==3){float w=vn(p*vec2(1.,1.)+vec2(0.,fb(p,3.,2.)*.12),1.,1.);vec2 q=p+vec2(fb(p,3.,2.),fb(p,3.,5.))*.09;float d=fb(q,4.,3.),rp=.5+.5*sin(6.2832*(q.x*2.+q.y*17.+fb(p,4.,8.)*1.6));return vec4(d*.16+rp*.012*smoothstep(.4,.6,vn(p,3.,6.))+vn(p,256.,9.)*.0025+vn(p,120.,7.)*.003,d,rp,vn(p,300.,4.));}
 if(L==4){vec4 a=vo(p,30.,1.,r);float s1=step(.45,a.z)*sqrt(max(0.,1.-pow(a.x/(.28+.3*a.w),2.)));vec2 r2;vec4 b=vo(p,64.,2.,r2);float s2=step(.35,b.z)*sqrt(max(0.,1.-pow(b.x/(.3+.25*b.w),2.)));float mud=fb(p,6.,3.)*.09+.004*sin(6.2832*(p.y*24.+fb(p,3.,5.)*3.));float st=max(s1*.055*(.5+a.w*.5),s2*.022);return vec4(mud+st,st>.004?1.:0.,s1*.055>s2*.022?a.w:b.w,fb(p,40.,6.));}
 if(L==5){vec4 a=vo(p,170.,1.,r);vec2 r2;vec4 b=vo(p,310.,2.,r2);float s=smoothstep(.62,.12,a.x)*(.4+.6*a.z),t=smoothstep(.6,.1,b.x)*(.3+.5*b.z);float m=max(s,t*.75);return vec4(m*.0075+fb(p,6.,4.)*.01,m,s>t*.75?a.w:b.w,fb(p,3.,5.));}
 if(L==6){vec2 q=p*2.,c=fract(q);float jo=min(min(c.x,1.-c.x),min(c.y,1.-c.y));float bo=fract(p.y*14.),bd=smoothstep(0.,.04,min(bo,1.-bo));vec4 v=vo(p,60.,1.,r);float pore=step(.8,v.z)*smoothstep(.22,.1,x_(v));vec4 k=vo(p+(fb(p,9.,8.)-.5)*.03,2.,6.,r);float cr=smoothstep(.0,.006,k.y);vec2 an=abs(c-.5)-.3;float hole=1.-smoothstep(.012,.018,length(an));
  return vec4(fb(p,5.,2.)*.006+vn(p,200.,3.)*.0012+floor(p.y*14.)*0.+bd*.0022-pore*.006-(1.-smoothstep(.004,.009,jo))*.012-(1.-cr)*.004*step(.5,vn(p,3.,7.))-hole*.02,min(smoothstep(.004,.009,jo),1.-hole),fb(p*vec2(1.,.25)+.0,4.,9.),fb(p,7.,4.));}
 if(L==7){float br=vn(p*vec2(1.,1.),512.,1.)*.3+vn(vec2(p.x,floor(p.y*512.)/512.),8.,2.)*.0;vec2 a=dash(p,5.,3.,.9,.006,.4,1.2),b=dash(p,11.,4.,.9,.012,2.,6.28),c=dash(p,27.,5.,.9,.03,.1,.9);float s=max(a.x,max(b.x*.7,c.x*.5));vec2 r2;vec4 z=vo(p,22.,7.,r2);return vec4(fb(p,6.,6.)*.004-s*.0035+br*.0008,s,z.z,fb(p,5.,8.));}
 if(L==8){float w=6.,bi=floor(p.x*w),bx=fract(p.x*w);float gap=smoothstep(0.,.03,min(bx,1.-bx));float sh=h2(vec2(bi,3.),w,4.).x;vec2 q=vec2(p.x,p.y+sh);float bend=(fb(vec2(q.x,q.y),4.,2.)-.5);vec2 kn;vec4 k=vo(q,5.,5.,kn);float kd=length(kn*vec2(1.6,.55));float knot=step(.7,k.z)*smoothstep(.3,.0,kd);
  float ring=sin(6.2832*(q.x*w*7.+bend*7.+knot*5.)),fib=vn(vec2(q.x,q.y*.03125*1.),256.,6.)*.6+.4*vn(vec2(q.x,q.y*.0625),128.,8.);return vec4(ring*.0012+fib*.003+gap*.014-knot*.001,ring*.5+.5,knot,sh*.5+fib*.5+(1.-gap)*-1.);}
 {vec2 r1;vec2 q=vec2((p.x+(fb(p,6.,3.)-.5)*.035)*3.,p.y+(fb(p,5.,1.)-.5)*.05);vec4 v=vo(q,11.,2.,r),w=vo(q+.37,23.,5.,r1);float pl=smoothstep(.0,.22,v.y),p2=smoothstep(.0,.16,w.y);return vec4((pl*.6+p2*.25)*.05+v.z*.012+fb(p,40.,6.)*.014,clamp(pl*(.55+.45*p2),0.,1.),v.z,fb(p,8.,7.));}
}
void main(){gl_FragColor=H(u);}`.replace('x_(v)', 'v.x');
// Farbe und Rauheit folgen Höhe und Masken, Neigung und Verdeckung direkt dem Höhenfeld
const DERIVE = `${LIB}uniform int L;uniform sampler2D h;uniform float px,gain,mode;
void main(){vec4 m=texture2D(h,u);float a=0.,d=5.*px*2.;vec2 g=vec2(texture2D(h,u+vec2(px,0.)).x-texture2D(h,u-vec2(px,0.)).x,texture2D(h,u+vec2(0.,px)).x-texture2D(h,u-vec2(0.,px)).x)/d;
 for(int i=0;i<24;i++){float t=float(i)*2.39996,R=(1.5+float(i)*float(i)*.075);vec2 o=vec2(cos(t),sin(t))*R*px;a+=clamp((texture2D(h,u+o).x-m.x)/(R*px*5.),0.,1.4);}float ao=1./(1.+a/24.*2.6);
 vec3 c;float ro;float big=fb(u,3.,40.);
 if(L==0){c=mix(vec3(.17,.175,.18),vec3(.25,.23,.2),smoothstep(.3,.7,m.z))*(.72+.6*fract(m.w*7.3))*mix(.35,1.,m.y);float li=smoothstep(.56,.68,fb(u,14.,21.));c=mix(c,vec3(.2,.21,.13),li*.45);ro=.86-.12*fract(m.w*5.);}
 else if(L==1){c=mix(vec3(.022,.03,.008),mix(vec3(.06,.115,.022),vec3(.15,.15,.05),step(.86,m.z)+.35*m.w*m.w),smoothstep(.0,.75,m.y))*(.8+.45*m.z);ro=.9-.2*m.y;}
 else if(L==2){vec3 lf=mix(vec3(.12,.066,.026),vec3(.19,.125,.05),fract(m.y*9.7));lf=mix(lf,vec3(.05,.085,.02),step(.93,fract(m.y*5.3)));c=m.y>=.5?lf:mix(vec3(.026,.022,.013),vec3(.11,.08,.038),m.y*2.4);c=mix(c,vec3(.09,.075,.06),m.z);c=mix(c,vec3(.035,.06,.012),smoothstep(.55,.7,m.w)*.8*(1.-m.z));ro=.93-.15*step(.5,m.y);}
 else if(L==3){c=mix(vec3(.74,.8,.88),vec3(.9,.91,.92),smoothstep(.3,.7,m.y))*(.96+.06*m.w);ro=.62-.12*m.w;}
 else if(L==4){c=mix(vec3(.075,.06,.042),mix(vec3(.1,.1,.1),vec3(.2,.17,.13),m.z),m.y)*(.8+.4*m.w);ro=mix(.32,.2,m.y);}
 else if(L==5){c=mix(vec3(.02),mix(vec3(.045,.046,.05),vec3(.1,.096,.09),m.z*m.z),smoothstep(.12,.6,m.y))*(.85+.3*m.w);ro=mix(.95,.74,m.y);}
 else if(L==6){c=mix(vec3(.24,.235,.22),vec3(.36,.355,.34),m.w)*mix(.45,1.,m.y);c*=mix(1.,.72,smoothstep(.55,.8,m.z));ro=.9-.1*m.w;}
 else if(L==7){c=mix(vec3(.46,.475,.49),vec3(.56,.565,.57),m.z*.6+.2)+m.y*.16;float ru=smoothstep(.63,.74,fb(u,9.,33.));c=mix(c,vec3(.2,.085,.035),ru*.8);ro=mix(.3+.16*m.z,.24,m.y)+ru*.45;}
 else if(L==8){c=mix(vec3(.13,.075,.036),vec3(.3,.19,.1),m.y*.55+.45*clamp(m.w,0.,1.));c=mix(c,vec3(.06,.032,.017),m.z);c*=m.w<-.2?.25:1.;ro=.7+.15*m.y;}
 else{c=mix(vec3(.022,.016,.012),mix(vec3(.14,.105,.078),vec3(.13,.125,.11),m.w),m.y);c=mix(c,vec3(.05,.075,.025),smoothstep(.62,.75,m.w)*.5);ro=.95;}
 c*=mix(1.,ao,.35)*(.9+.2*big);c*=gain;
 if(mode<.5)gl_FragColor=vec4(c*.5,1.);else if(mode<1.5)gl_FragColor=vec4(sqrt(clamp(c,0.,1.)),clamp(L==0?m.x/.36:L==1?m.y:L==2?m.x*7.:L==4?m.x*7.:L==5?m.y:L==7?1.-m.y:L==8?m.y:m.x*5.+.4,0.,1.));else gl_FragColor=vec4(clamp(g*.25+.5,0.,1.),clamp(ro,0.,1.),ao);}`;
// Fotos von Poly Haven (CC0, Quellen in textures/README.md, umgerechnet mit tools/surfaces.py): Wiederholungen je 5 m. Schnee, Asphalt und blankes Metall bleiben gerechnet, das sah besser aus.
const PHOTO = { rock: 1, grass: 2, forest: 2, shore: 2, concrete: 2, wood: 2, bark: 1 };
const COPY = `precision highp float;varying vec2 u;uniform sampler2D c,n,h;uniform float rep,mode;void main(){vec2 q=u*rep;vec4 k=texture2D(h,q);gl_FragColor=mode<1.5?vec4(texture2D(c,q).rgb,k.r):vec4(texture2D(n,q).rgb,k.g);}`;
// Alle Bilder einer Oberfläche; fehlt eines, bleibt die gerechnete Fassung stehen
const photo = (name, size) => Promise.all(['c', 'n', 'h'].map(k => new THREE.TextureLoader().loadAsync(`./textures/${name}_${k}${size}.webp?v=1`))).then(t => { for (const x of t) { x.wrapS = x.wrapT = THREE.RepeatWrapping; x.colorSpace = THREE.NoColorSpace; x.generateMipmaps = false; x.minFilter = THREE.LinearFilter; } return t; }).catch(() => null);
// Liefert sofort leere Texturen und lässt die Shader übersetzen; draw() füllt sie, sobald das fertig ist. check() misst zur Kontrolle nach
export function makeSurfaces(r, size = 1024) {
  const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', S = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending, uniforms, vertexShader: VS, fragmentShader });
  const L = { value: 0 }, hr = new THREE.WebGLRenderTarget(size, size, { type: THREE.FloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }), small = new THREE.WebGLRenderTarget(64, 64, { depthBuffer: false });
  if (!r.extensions.has('EXT_color_buffer_float')) hr.texture.type = THREE.HalfFloatType;
  const hm = S({ L }, HEIGHT), dm = S({ L, h: { value: hr.texture }, px: { value: 1 / size }, gain: { value: 1 }, mode: { value: 0 } }, DERIVE), cm = S({ c: { value: null }, n: { value: null }, h: { value: null }, rep: { value: 1 }, mode: { value: 1 } }, COPY), scene = new THREE.Scene(), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), hm), cam = new THREE.Camera(); q.frustumCulled = false; scene.add(q);
  const arr = () => { const t = new THREE.WebGLArrayRenderTarget(size, size, N, { depthBuffer: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true }); t.texture.anisotropy = 4; return t; }, A = arr(), B = arr(), buf = new Uint8Array(64 * 64 * 4);
  const pass = (m, t, k = 0) => { q.material = m; r.setRenderTarget(t, k); r.render(scene, cam); }, D = dm.uniforms;
  const measure = () => { D.mode.value = 0; pass(dm, small); r.readRenderTargetPixels(small, 0, 0, 64, 64, buf); let s = 0; for (let i = 0; i < buf.length; i += 4) s += buf[i] * .2126 + buf[i + 1] * .7152 + buf[i + 2] * .0722; return s / (64 * 64) / 255 * 2; };
  const guard = f => { const old = r.getRenderTarget(), sh = r.shadowMap.needsUpdate; r.shadowMap.needsUpdate = false; try { return f(); } finally { r.setRenderTarget(old); r.shadowMap.needsUpdate = sh; } };
  const G = GAIN[size], paint = (skip = []) => { for (let k = 0; k < N; k++) { if (skip.includes(k)) continue; L.value = k; D.gain.value = G[k]; pass(hm, hr); for (const [t, m] of [[A, 1], [B, 2]]) { D.mode.value = m; t.texture.generateMipmaps = k === N - 1; pass(dm, t, k); } } };
  const shots = Object.keys(PHOTO).map(k => [k, photo(k, size)]);
  // Fotos über die gerechneten Schichten legen; Mipmaps erst mit dem letzten Bild
  const develop = l => { const C = cm.uniforms; l.forEach(([k, [c, n, h]], i) => { C.c.value = c; C.n.value = n; C.h.value = h; C.rep.value = PHOTO[k]; for (const [t, m] of [[A, 1], [B, 2]]) { C.mode.value = m; t.texture.generateMipmaps = i === l.length - 1; pass(cm, t, LAYER[k]); } for (const t of [c, n, h]) t.dispose(); }); };
  const free = () => { for (const t of [hr, small, hm, dm, cm, q.geometry]) t.dispose(); };
  const compiled = guard(() => { const s2 = new THREE.Scene().add(new THREE.Mesh(q.geometry, hm), new THREE.Mesh(q.geometry, dm), new THREE.Mesh(q.geometry, cm)); r.setRenderTarget(hr); return compile(r, s2, cam); });
  return { A: A.texture, B: B.texture, draw: async () => {
    // Erst die Fotos, dann nur die übrigen Schichten rechnen. Langsames Netz: alles rechnen und losfahren, die Fotos kommen nach
    await compiled; const got = Promise.all(shots.map(async ([k, p]) => [k, await p])).then(l => l.filter(e => e[1])), l = await Promise.race([got, new Promise(ok => setTimeout(ok, 4000))]);
    guard(() => { paint(l?.map(e => LAYER[e[0]])); if (l?.length) develop(l); }); if (l) free(); else got.then(l => { if (l.length) guard(() => develop(l)); free(); });
  }, check: () => { const c = guard(() => G.map((g, k) => { L.value = k; pass(hm, hr); D.gain.value = 1; const m = measure(); D.gain.value = g; return { mean: measure(), gain: ALBEDO[k] / m }; })); free(); return c; } };
}
// Shader übersetzen, ohne auf sie zu warten; das Versprechen ist erfüllt, wenn sie bereit sind
export async function compile(r, scene, cam, target = null) { if (r.extensions.has('KHR_parallel_shader_compile')) await Promise.race([r.compileAsync(scene, cam, target), new Promise(ok => setTimeout(ok, 20000))]); /* nie ewig warten */ else r.compile(scene, cam, target); }
