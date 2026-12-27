// Bausteine der Nahmodelle: Lack-Shader, Grundkörper, Innenraum mit Fahrer, Räder mit Bremsen, gemeinsame Materialien.
import * as THREE from '../vendor/three.module.js';
import { SPEC } from './physics.js';
import { U, BEADS } from './gfx.js';
import { surf, paper, emblem, joinGeo } from './carshape.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const LIB = 'float rb(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}float ln(float d,float w){d=abs(d);return 1.-smoothstep(w,w+fwidth(d)*1.3+.0004,d);}';
// Gebrauchter Rennlack: Nieten, Steinschlag und Kratzer bis aufs Blech, Staub unten, Ruß um die Auspuffrohre, Startnummer.
// Maße kommen als Werte vom Auto (uDim: Achsen, Hecklage, Nummer an; uEx: Lage der Rohre). doors: Umrisse von Tür und Haube vorhanden
const WORK_LIB = `uniform sampler2D uNum;uniform float uNew,uMatt;uniform vec4 uDim,uEx;uniform highp sampler2DArray uA;float n3(vec3 p){vec3 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(mix(bh(i),bh(i+vec3(1,0,0)),f.x),mix(bh(i+vec3(0,1,0)),bh(i+vec3(1,1,0)),f.x),f.y),mix(mix(bh(i+vec3(0,0,1)),bh(i+vec3(1,0,1)),f.x),mix(bh(i+vec3(0,1,1)),bh(i+vec3(1,1,1)),f.x),f.y),f.z);}
float row(float t,float s,float d){return length(vec2((fract(t/s)-.5)*s,d));}`;
const work = doors => `float wH=0.,wM=0.,wS=0.,wD=0.,wF=0.;{float sd=step(.5,abs(vON.x)),near=1.-smoothstep(6.,18.,distance(vWP,cameraPosition)),rv=9.,ed=0.;
vec2 pa=vec2(o.z-uDim.x,o.y-.34),pb=vec2(o.z+uDim.y,o.y-.34);float ra=length(pa),r2=length(pb);
if(sd>.5){if(o.y>.24){rv=min(row(atan(pa.y,pa.x)*.425,.05,ra-.424),row(atan(pb.y,pb.x)*.425,.05,r2-.424));}ed=max(ed,smoothstep(.05,0.,min(abs(ra-.4),abs(r2-.4))));
 if(o.z<uDim.x-.52&&o.z>.52-uDim.y)rv=min(rv,row(o.z,.08,o.y-.285));ed=max(ed,.6*smoothstep(.36,.2,o.y));}
${doors ? `if(sd>.5){float d=sDoor(vec2(o.z,o.y));if(o.y>.37&&o.y<.86)rv=min(rv,row(o.y,.07,d-.02));ed=max(ed,.8*smoothstep(.03,0.,abs(d)));}
if(vON.y>.5&&o.z>.95){float d=sHood(vec2(ax,o.z));if(o.z<2.)rv=min(rv,row(o.z,.085,d+.022));ed=max(ed,.7*smoothstep(.03,0.,abs(d)));}` : ''}
ed=max(ed,.75*smoothstep(1.6,2.3,o.z));float q=n3(o*47.)*.46+n3(o*121.)*.32+n3(o*260.)*.22,w=q+ed*.135;float chip=smoothstep(.785,.8,w),prim=smoothstep(.755,.767,w);
float sc=smoothstep(.45,.9,1.-texture(uA,vec3((sd>.5?o.zy:o.xz)*.62,7.)).a)*smoothstep(.5,.72,n3(o*2.6))*near;
if(uDim.w>.5){vec2 u=vec2(.5);if(sd>.5&&o.y<.9)u=vec2((o.x>0.?-1.:1.)*(o.z-.1-.24*uNew)/mix(.74,.62,uNew)+.5,(o.y-.6+.03*uNew)/mix(.37,.31,uNew)+.5);else if(vON.y>.6&&o.z>.9)u=vec2(o.x/.86+.5,(1.42-o.z)/.43+.5);else u=vec2(-1.);
 if(all(lessThan(abs(u-.5),vec2(.5)))){float a=texture2D(uNum,u).r;float l=dot(diffuseColor.rgb,vec3(.3,.6,.1));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(l>.35?.012:.78),smoothstep(.45,.55,a));wF=smoothstep(.45,.55,a);}}
wD=smoothstep(.6,.16,o.y)*(.25+.75*q)*.5+(sd*smoothstep(.75,.42,ra)*step(pa.x,0.)+sd*smoothstep(.75,.42,r2)*step(pb.x,0.))*.22*q;
for(int i=0;i<2;i++){vec2 e=i==0?uEx.xy:uEx.zw;vec3 d=vec3(ax-e.x,o.y-e.y,o.z+uDim.z);d.y*=d.y>0.?.5:1.;wS+=exp(-dot(d,d)*34.);}wS=clamp(wS*(.35+1.3*q),0.,.96)*step(o.z,-1.4);
rv=mix(9.,rv,step(.01,near)*(1.-uNew));float R=.0085,rd=smoothstep(.0135,R,rv)*near*(1.-uNew);chip*=1.-uNew;prim*=1.-uNew;sc*=1.-.8*uNew;wD*=1.-.6*uNew;wH=sqrt(max(0.,1.-rv*rv/(R*R)))*.004*near-chip*.0004*near;
diffuseColor.rgb*=1.-.6*rd*step(R,rv);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.2,.2,.19),prim);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.5,.5,.49),max(chip,max(sc*.6,rd*step(rv,R)*.55)));
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.125,.085),wD*.62);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.011,.01,.009),wS);wM=clamp(max(max(prim,wS),wD*.8),0.,1.);wF=1.-(1.-wF)*(1.-wM)*(1.-clamp(sc*1.4,0.,1.))*(1.-rd);}`;
// Metallic-Flakes unter dem Klarlack: Raster in Objektkoordinaten, jede Zelle mit eigener Normale. Die Zellen werden nie kleiner als ein Bildpunkt
// (zwei Rastergrößen überblendet), sonst flimmert es; von 3 bis 7,5 m blenden sie aus. uFlk: Farbe und Stärke je Lack
const FLAKES = `if(uFlake*uFlk.w>0.&&wF<.98){float fd=1.-smoothstep(3.,7.5,distance(vWP,cameraPosition));if(fd>0.){float lv=max(0.,log2(max(length(dFdx(vO)),length(dFdy(vO)))*1500.)),l0=floor(lv);vec3 H=normalize(uSunV-V);float gl=0.,sh=0.;
for(int i=0;i<2;i++){float z=l0+float(i),w=i==0?1.-fract(lv):fract(lv);vec3 c=floor(vO*(1500./exp2(z)))+z*37.;vec3 r=vec3(bh(c),bh(c+17.3),bh(c+41.7))-.5;vec3 f=normalize(n+r*.42);float hit=max(dot(f,H),0.);gl+=w*smoothstep(.955,.999,hit)*(.4+1.2*bh(c+71.));sh+=w*(r.x*1.5+max(dot(f,-V),0.)-max(dot(n,-V),0.));}
outgoingLight+=uFlk.rgb*uFlk.w*fd*(1.-wF)*(directLight.color*gl*.2+uSkyL*sh*.13);}}`;
// Umgebung im Lack wie in gfx.reflective, dazu Ausschnitte (cut) und Fugen (gap)
export function skin(m, key, { base, strength, cut = '', gap = '', sdf = '', glass = false, wear = null }) {
  const flakes = wear && key !== 'farpaint'; m.customProgramCacheKey = () => 'car-' + key;
  m.onBeforeCompile = s => { s.uniforms.uCube = U.uCube; s.uniforms.uCubeOn = U.uCubeOn; s.uniforms.uWet = U.uWet; s.uniforms.uFine = U.uFine; if (wear) Object.assign(s.uniforms, wear, { uA: U.uA, uFlake: U.uFlake, uSunV: U.uSunV, uSkyL: U.uSkyL });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP,vWN,vO,vON;').replace('#include <project_vertex>', '#include <project_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;vWN=mat3(modelMatrix)*objectNormal;vO=transformed;vON=objectNormal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP,vWN,vO,vON;uniform samplerCube uCube;uniform float uCubeOn,uWet,uFine;${BEADS}${cut || gap ? LIB + sdf : ''}${wear ? WORK_LIB : ''}${flakes ? 'uniform vec4 uFlk;uniform float uFlake;uniform vec3 uSunV,uSkyL;' : ''}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\nvec3 o=vO;float ax=abs(o.x),gp=0.;${cut}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + (wear ? work(!!sdf) : ''))
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>' + (wear ? '\nroughnessFactor=mix(roughnessFactor,.85,max(wS,wD*.8));' : ''))
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>' + (wear ? '\nmetalnessFactor*=1.-max(wS,wD);' : ''))
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + (wear ? '\n{vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1);normal=normalize(abs(dt)*normal-sign(dt)*(dFdx(wH)*r1+dFdy(wH)*r2));}' : ''))
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>' + (wear ? '\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat*=1.-wM;\n#endif' : ''))
      // „Ultra“: nur die scharfe Spiegelung zählt, die unscharfe Umgebung würde den Lack ausbleichen
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n{float pk=1.-.6*uFine*step(.5,uCubeOn);reflectedLight.indirectSpecular*=pk;\n#ifdef USE_CLEARCOAT\nclearcoatSpecularIndirect*=pk;\n#endif\n}')
      .replace('#include <opaque_fragment>', `${gap}{vec3 V=normalize(vWP-cameraPosition),n=normalize(vWN);if(dot(V,n)>0.)n=-n;${flakes ? FLAKES : ''}n=beads(n,vO,uWet*uFine*(1.-smoothstep(3.,9.,distance(vWP,cameraPosition))));float F=${base}+(1.-${base})*pow(1.-max(dot(-V,n),0.),5.)+uFine*(.09+.07*uWet);vec3 R=reflect(V,n);if(uCubeOn>0.)outgoingLight=mix(outgoingLight,min(textureCube(uCube,R).rgb,vec3(6.)),clamp(F*${strength},0.,1.)*uCubeOn${wear ? '*(1.-.9*wM)*(1.-.8*uMatt)' : ''});${glass ? 'diffuseColor.a=clamp(diffuseColor.a+F*.9,0.,1.);' : ''}}\noutgoingLight*=1.-.9*gp;\n#include <opaque_fragment>`); };
  return m;
}
// Sammelt Teile je Material: put(Material, Geometrie, Lage)
export function bag() { const l = {}, put = (k, g, m) => { g = g.index ? g.toNonIndexed() : g.clone(); if (m) g.applyMatrix4(m); (l[k] ??= []).push(g); }; put.done = () => Object.fromEntries(Object.entries(l).map(([k, a]) => [k, joinGeo(a)])); return put; }
export const rbox = (x, y, w, h, r) => { const p = []; for (const [cx, cy, a] of [[x + w - r, y + h - r, 0], [x - w + r, y + h - r, 1], [x - w + r, y - h + r, 2], [x + w - r, y - h + r, 3]]) for (let i = 0; i <= 4; i++) { const b = (a + i / 4) * Math.PI / 2; p.push([cx + Math.cos(b) * r, cy + Math.sin(b) * r]); } return p; };
export const mat = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z);
// Abgerundeter Quader
export function rb(w, h, d, r = .01, n = 3) { const g = new THREE.BoxGeometry(w, h, d, n * 2, n * 2, n * 2), p = g.attributes.position, q = g.attributes.normal, b = [w / 2 - r, h / 2 - r, d / 2 - r], S = [w, h, d], v = V(), c = V(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); ['x', 'y', 'z'].forEach((k, j) => { const t = v[k] / (S[j] / 2), a = Math.abs(t); v[k] = Math.sign(t) * (a > .99 ? S[j] / 2 : a > .6 ? b[j] + r * .45 : a > .3 ? b[j] : b[j] * a); c[k] = Math.max(-b[j], Math.min(b[j], v[k])); }); v.sub(c); if (v.lengthSq() < 1e-12) v.fromBufferAttribute(q, i); v.normalize(); q.setXYZ(i, v.x, v.y, v.z); p.setXYZ(i, c.x + v.x * r, c.y + v.y * r, c.z + v.z * r); } return g; }
export const tube = (p, r, n = 24, k = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(q => V(...q)), false, 'catmullrom', .1), n, r, k);
export const lathe = (p, n = 40) => new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), n);
export const dense = (p, n = 7) => p.flatMap((a, i) => { const b = p[(i + 1) % p.length]; return Array.from({ length: n }, (_, k) => [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); });

// Innenraum der Rennversion: Armaturen, Schalensitze, Überrollkäfig, Fahrer. dy, dz verschieben ihn passend zum Dach
export function interior(put0, { dy = 0, dz = 0, cage = true, floor = 2.4, zc = -.4 } = {}) {
  const shift = new THREE.Matrix4().makeTranslation(0, dy, dz), put = (k, g, m) => put0(k, g, m ? shift.clone().multiply(m) : shift);
  put('cloth', rb(1.5, .06, floor, .02), mat(0, .42 - dy, zc)); for (const m of [1, -1]) { put('cloth', rb(.05, .46, floor - .1, .02), mat(m * .74, .67, zc)); put('acc', rb(.012, .02, .3, .004), mat(m * .712, .86, -.05)); put('gloss', rb(.02, .1, .7, .008), mat(m * .714, .74, .02)); }
  put('cloth', rb(1.42, .2, .5, .07, 4), mat(0, .87, .66, .08)); put('cloth', rb(.2, .28, .95, .05), mat(0, .62, .05));
  put('screen', new THREE.PlaneGeometry(.78, .15), mat(.17, 1.03, .45, -.2, Math.PI)); put('gloss', rb(.8, .165, .014, .005), mat(.17, 1.03, .462, .2));
  for (const x of [-.2, -.62, .66]) { put('gloss', new THREE.TorusGeometry(.036, .006, 8, 24), mat(x, .9, .4, .2, Math.PI)); put('dark', new THREE.CircleGeometry(.034, 20), mat(x, .9, .402, -.2, Math.PI)); }
  for (let i = 0; i < 8; i++) put(i % 3 ? 'chrome' : 'acc', rb(.016, .012, .012, .004), mat(-.06 + .04 * (i % 4), .775 - .035 * (i >> 2), .1 + .3)); // Schalterleiste
  put('chrome', new THREE.CylinderGeometry(.007, .009, .2, 10), mat(0, .84, .16, .25)); put('acc', new THREE.SphereGeometry(.024, 14, 10), mat(0, .945, .186)); // Schalthebel
  for (const m of [1, -1]) {
    put('seat', rb(.5, .14, .52, .06, 4), mat(m * .37, .55, -.12, -.12)); put('seat', rb(.46, .66, .11, .05, 4), mat(m * .37, .87, -.45, -.2)); put('seat', rb(.27, .2, .1, .045, 4), mat(m * .37, 1.18, -.53, -.12));
    for (const k of [1, -1]) { put('cloth', rb(.07, .5, .2, .03), mat(m * .37 + k * .225, .82, -.36, -.2)); put('cloth', rb(.05, .17, .16, .022), mat(m * .37 + k * .15, 1.19, -.47, -.12)); put('acc', rb(.045, .5, .01, .004), mat(m * .37 + k * .07, .92, -.388, -.2)); }
  }
  if (cage) { const c = (...p) => put('acc', tube(p, .019, 24, 8)); // Käfig aus Rohren
    for (const m of [1, -1]) { c([m * .7, .5, -.72], [m * .67, 1.0, -.74], [m * .5, 1.29, -.76], [m * .3, 1.33, -.76]); c([m * .5, 1.29, -.76], [m * .54, 1.27, -.1], [m * .6, 1.13, .34], [m * .68, .88, .62]); c([m * .5, 1.27, -.78], [m * .52, .95, -1.2], [m * .54, .74, -1.5]); c([m * .69, .82, -.7], [m * .7, .62, .1], [m * .7, .56, .6]); }
    c([.32, 1.33, -.76], [-.32, 1.33, -.76]); c([.6, 1.05, -.76], [-.6, .6, -.76]); c([-.6, 1.05, -.77], [.6, .6, -.77]); }
  { const W = mat(.37, .93, .3, -.42); put('cloth', new THREE.TorusGeometry(.17, .017, 10, 40), W); for (const a of [0, Math.PI, -Math.PI / 2]) put('gloss', rb(.16, .03, .012, .005), W.clone().multiply(mat(Math.cos(a) * .09, Math.sin(a) * .09, 0, 0, 0, a))); put('cloth', rb(.11, .09, .03, .014), W); put('acc', rb(.03, .036, .036, .006), W.clone().multiply(mat(0, .17, 0))); for (const m of [1, -1]) put('chrome', rb(.05, .075, .006, .002), W.clone().multiply(mat(m * .12, .02, .03))); }
  // Fahrer
  put('suit', rb(.4, .5, .24, .1, 4), mat(.37, .84, -.27, -.15)); put('helmet', new THREE.SphereGeometry(.135, 28, 20).scale(.94, 1.02, 1.1), mat(.37, 1.165, -.2)); put('gloss', rb(.13, .06, .07, .025), mat(.37, 1.1, -.085)); put('visor', new THREE.SphereGeometry(.137, 28, 10, Math.PI * .12, Math.PI * .76, 1.25, .48).scale(.95, 1.02, 1.11), mat(.37, 1.165, -.2)); put('dark', rb(.3, .05, .2, .02), mat(.37, 1.065, -.27));
  for (const m of [1, -1]) { put('acc', rb(.05, .4, .012, .004), mat(.37 + m * .085, .88, -.14, -.12)); put('suit', tube([[.37 + m * .2, 1.0, -.28], [.37 + m * .27, .84, -.02], [.37 + m * .16, .95, .27]], .048, 14, 8)); put('cloth', new THREE.SphereGeometry(.045, 12, 10), mat(.37 + m * .165, .965, .29)); }
}

// ---------- Rad: Reifen mit Profil, Felge je Auto, gelochte und belüftete Bremsscheibe
export function wheelParts({ n = 5, s0 = .16, s1 = .2, w: [w0, w1] = [.011, .0095], lock = false, food = false }) {
  const put = bag(), X = new THREE.Matrix4().makeRotationZ(-Math.PI / 2), R = SPEC.R, w = .145, at = (x, r, q) => new THREE.Matrix4().makeTranslation(x, Math.cos(q) * r, Math.sin(q) * r);
  put('tyre', lathe([[.252, -w + .02], [.262, -w + .004], [.285, -w - .003], [.305, -w + .004], [R - .012, -w + .012], [R - .003, -w + .026], [R, -w + .05], [R, 0], [R, w - .05], [R - .003, w - .026], [R - .012, w - .012], [.305, w - .004], [.285, w + .003], [.262, w - .004], [.252, w - .02]], 72), X);
  put('rim', lathe([[.2, -w + .02], [.236, -w + .03], [.255, -w + .012], [.258, -w + .02]], 60), X); put('rim', lathe([[.236, -.1], [.232, .02], [.238, w - .035], [.246, w - .012], [.25, w - .006], [.255, w - .006], [.26, w - .014]], 72), X);
  put('acc', new THREE.TorusGeometry(.2505, .0025, 6, 72), new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(w - .005, 0, 0)); put('chrome', new THREE.CylinderGeometry(.004, .004, .035, 8), at(w - .03, .225, .32).multiply(new THREE.Matrix4().makeRotationX(.32))); // Ventil
  if (food) { put('tomato', surf(60, 14, (u, v) => { const a = u * 2 * Math.PI, r = .24 * v; return [.108 + .02 * Math.sqrt(1 - v * v) - .012 * v, Math.cos(a) * r, Math.sin(a) * r]; }, (u, v) => [.5 + Math.cos(u * 2 * Math.PI) * v * .5, .5 + Math.sin(u * 2 * Math.PI) * v * .5])); put('chrome', new THREE.SphereGeometry(.035, 24, 12).scale(.6, 1, 1), at(.122, 0, 0)); }
  else {
    put('rim', lathe([[0, .092], [.04, .096], [.06, .088], [.068, .06], [.068, .02]], 40), X);
    // Speiche: Querschnitt entlang einer nach außen gewölbten Bahn, außen mit Kante
    const bar = (a0, a1) => surf(12, 12, (u, v) => { const r = .045 + .197 * u, a = a0 + (a1 - a0) * u ** .8, x = .082 + .045 * u ** 2.2, h = w0 + (w1 - w0) * u + .006 * bell2(u), c = v * 2 * Math.PI, cx = Math.cos(c), cy = Math.sin(c), s = Math.sign(cx) * Math.abs(cx) ** .6 * h, t = Math.sign(cy) * Math.abs(cy) ** .6; return [x + (t > 0 ? t * .009 : t * .034), Math.cos(a) * r - Math.sin(a) * s, Math.sin(a) * r + Math.cos(a) * s]; });
    for (let k = 0; k < n; k++) { const b = k / n * 2 * Math.PI; for (const s of [1, -1]) put('rim', bar(b + s * s0, b + s * s1)); }
    if (lock) { put('acc', new THREE.CylinderGeometry(.036, .04, .03, 6), at(.106, 0, 0).multiply(X)); put('badge', new THREE.CircleGeometry(.024, 24), new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(.1215, 0, 0)); }
    else { put('badge', new THREE.CircleGeometry(.024, 24), new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(.0975, 0, 0)); for (let k = 0; k < 5; k++) { const q = (k + .5) / 5 * 2 * Math.PI; put('dark', new THREE.CylinderGeometry(.0095, .0095, .012, 12), at(.0905, .043, q).multiply(X)); put('chrome', new THREE.CylinderGeometry(.0065, .0065, .02, 6), at(.0915, .043, q).multiply(X)); } }
  }
  // Scheibe aus zwei Ringen mit Kühlkanälen, Topf mit Schrauben
  const ring = (x, f) => surf(72, 1, (u, v) => { const a = u * 2 * Math.PI, r = .108 + .09 * v; return [x, Math.cos(a) * r, Math.sin(a) * r * f]; }, (u, v) => [u * 12, v]); put('disc', ring(.022, 1)); put('disc', ring(-.012, 1)); put('steel', lathe([[.198, .022], [.198, .013], [.19, .013], [.19, -.003], [.198, -.003], [.198, -.012]], 60), X); for (let k = 0; k < 36; k++) { const q = k / 36 * 2 * Math.PI; put('steel', rb(.016, .02, .006, .001, 1), at(.005, .188, q).multiply(new THREE.Matrix4().makeRotationX(q))); }
  put('dark', lathe([[0, .05], [.075, .05], [.082, .045], [.09, .022], [.11, .02]], 40), X); for (let k = 0; k < 10; k++) put('chrome', new THREE.CylinderGeometry(.005, .005, .01, 6), at(.024, .1, k / 10 * 2 * Math.PI).multiply(X)); put('dark', new THREE.CircleGeometry(.235, 40), new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(-.03, 0, 0));
  return put.done();
}
const bell2 = u => Math.exp(-(((u - 1) / .16) ** 2));
// Sechskolben-Bremssattel mit Kolbendeckeln, Steg und Leitung
export function caliper() {
  const put = bag(); put('cal', surf(28, 12, (u, v) => { const a = -.62 + 1.24 * u, c = v * 2 * Math.PI, e = Math.sin(u * Math.PI) ** .2; return [.012 + Math.sign(Math.cos(c)) * Math.abs(Math.cos(c)) ** .5 * .044 * e, Math.sin(a) * (.172 + Math.sin(c) * .04 * e), Math.cos(a) * (.172 + Math.sin(c) * .04 * e)]; }));
  for (const a of [-.4, 0, .4]) { put('cal', new THREE.CylinderGeometry(.017, .019, .012, 20).rotateZ(Math.PI / 2), mat(.058, Math.sin(a) * .172, Math.cos(a) * .172)); put('chrome', new THREE.CylinderGeometry(.006, .006, .015, 6).rotateZ(Math.PI / 2), mat(.06, Math.sin(a + .2) * .19, Math.cos(a + .2) * .19)); }
  put('dark', tube([[.05, -.09, .14], [.03, -.16, .1], [-.05, -.12, .06], [-.1, -.02, .04]], .006, 16, 6)); return put.done();
}
// ---------- Texturen
const tex = (w, h, draw, rep) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const lin = t => { t.colorSpace = THREE.NoColorSpace; return t; };
let S = null; // gemeinsame Materialien, erst beim ersten Bedarf gebaut
export function shared() {
  if (S) return S;
  const M = (color, rough, metal, o) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, side: THREE.DoubleSide, ...o });
  const honey = tex(128, 128, (g, w) => { g.fillStyle = '#020203'; g.fillRect(0, 0, w, w); g.strokeStyle = '#3a3d42'; g.lineWidth = 5; for (let y = -1; y < 5; y++) for (let x = -1; x < 5; x++) { const cx = x * 42.67 + (y % 2 ? 21.3 : 0), cy = y * 32; g.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + Math.PI / 6; g.lineTo(cx + Math.cos(a) * 21, cy + Math.sin(a) * 19); } g.closePath(); g.stroke(); } }, true);
  const weave = tex(64, 64, g => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const o = ((x + y) >> 1) % 2, q = g.createLinearGradient(x * 8, y * 8, x * 8 + (o ? 8 : 0), y * 8 + (o ? 0 : 8)); q.addColorStop(0, '#1b1d20'); q.addColorStop(.5, o ? '#3b3f45' : '#2a2d32'); q.addColorStop(1, '#15171a'); g.fillStyle = q; g.fillRect(x * 8, y * 8, 8, 8); } }, true);
  // Reifen: u um den Umfang, v quer (Flanke, Lauffläche, Flanke)
  const tread = (hgt) => (g, w, h) => { g.fillStyle = hgt ? '#999' : '#1b1b1c'; g.fillRect(0, 0, w, h); const a = h * .33, b = h * .67; g.fillStyle = hgt ? '#111' : '#0b0b0c'; for (const v of [.42, .5, .58]) g.fillRect(0, h * v - 5, w, 10); g.strokeStyle = g.fillStyle; g.lineWidth = 5; for (let i = 0; i < 64; i++) { const x = i / 64 * w; g.beginPath(); g.moveTo(x, a); g.lineTo(x + 18, h * .42); g.moveTo(x + 18, b); g.lineTo(x, h * .58); g.moveTo(x + 9, h * .42); g.lineTo(x + 20, h * .47); g.moveTo(x + 9, h * .58); g.lineTo(x + 20, h * .53); g.stroke(); }
    g.font = '800 ' + h * .06 + 'px Saira, Arial'; g.textAlign = 'center'; g.fillStyle = hgt ? '#fff' : '#c8c8c4'; for (const v of [.24, .79]) for (let k = 0; k < 4; k++) g.fillText(k % 2 ? '275/35 ZR19' : 'NORDLICHT  SPORT', (k + .5) / 4 * w, h * v); };
  const map = tex(2048, 512, tread(false), true), bump = lin(tex(2048, 512, tread(true), true));
  // Lochbild der Scheibe: eine Kachel je Lochgruppe, dazu Schleifspuren
  const disc = tex(256, 256, (g, w) => { g.fillStyle = '#8f9296'; g.fillRect(0, 0, w, w); for (let i = 0; i < 260; i++) { const c = i % 2 ? 255 : 0; g.fillStyle = `rgba(${c},${c},${c},.06)`; g.fillRect(0, Math.random() * w, w, 1.5); } g.fillStyle = '#0a0a0b'; for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(32 + k * 64, 40 + k * 56, 15, 13, 0, 0, 7); g.fill(); } }, true);
  const screen = tex(512, 100, (g, w, h) => { g.fillStyle = '#05070a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#3fa2ff'; g.lineWidth = 3; for (const x of [60, 190]) { g.beginPath(); g.arc(x, 52, 34, 2.4, 7); g.stroke(); } g.fillStyle = '#e8eef5'; g.font = '700 26px Saira, Arial'; g.fillText('SPORT', 88, 60); g.fillStyle = '#d3202a'; g.fillRect(86, 76, 78, 5); g.fillStyle = '#1b3b63'; g.fillRect(270, 10, 230, 80); g.strokeStyle = '#7fd08f'; g.beginPath(); g.moveTo(280, 80); g.bezierCurveTo(330, 10, 380, 90, 490, 20); g.stroke(); });
  // Rot-weißer Keks der Tomatenscheibe
  const tom = tex(256, 256, (g, w) => { g.fillStyle = '#c3271a'; g.fillRect(0, 0, w, w); g.translate(128, 128); g.strokeStyle = '#e8694c'; g.lineWidth = 10; g.beginPath(); g.arc(0, 0, 112, 0, 7); g.stroke(); for (let k = 0; k < 7; k++) { g.rotate(6.2832 / 7); g.fillStyle = '#e4593a'; g.beginPath(); g.ellipse(0, -66, 34, 34, 0, 0, 7); g.fill(); g.fillStyle = '#f5d98a'; for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(-20 + (i % 3) * 20, -84 + (i / 3 | 0) * 18, 3.4, 6, .3 * (i % 3 - 1), 0, 7); g.fill(); } } });
  const gloss = skin(M(0x0a0b0d, .16, .3), 'gloss', { base: '.05', strength: '.9' });
  return S = { gloss, dark: M(0x0b0c0e, .8, .1), chrome: skin(M(0xd4d7db, .14, 1), 'chrome', { base: '.5', strength: '.7' }), mirr: skin(M(0x9aa4ad, .03, 1), 'mirr', { base: '.85', strength: '1.' }), mesh: M(0xffffff, .5, .4, { map: honey }), carbon: skin(new THREE.MeshPhysicalMaterial({ map: weave, roughness: .4, metalness: .3, clearcoat: 1, clearcoatRoughness: .04, side: THREE.DoubleSide }), 'carbon', { base: '.04', strength: '.4' }),
    tailBack: M(0x2c0406, .35, .3), refl: M(0x7a0a0c, .2, .1),
    glass: skin(M(0x0a0f12, .04, .1, { transparent: true, opacity: .4, depthWrite: false }), 'glass', { base: '.06', strength: '1.', glass: true }), lens2: skin(M(0xbfd0e0, .03, 0, { transparent: true, opacity: .16, depthWrite: false }), 'lens2', { base: '.08', strength: '1.', glass: true }), cloth: M(0x17181b, .85, 0), seat: M(0x2a2c30, .7, 0), suit: M(0xd9dbdd, .8, 0), visor: skin(M(0x0a0c12, .05, .6), 'visor', { base: '.15', strength: '.9' }), screen: M(0x000000, .2, 0, { emissive: 0xffffff, emissiveMap: screen, emissiveIntensity: .9 }),
    lampE: M(0xffffff, .3, 0, { emissive: 0xeef4ff, emissiveIntensity: 3 }), lampE2: M(0xffb060, .3, 0), tyre: M(0xffffff, .88, 0, { map, bumpMap: bump, bumpScale: 2.2 }), steel: M(0x6d7074, .4, .9), tomato: M(0xffffff, .28, 0, { map: tom }), disc: M(0xffffff, .3, .85, { map: disc }) };
}
