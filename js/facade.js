// Fassaden der Großstadt: Ein Shader rechnet je Fenster die Laibung, den Rahmen, Vorhänge und den Raum dahinter mit Tiefe aus.
// Bauarten: 0 Gründerzeit, 1 Backstein, 2 Wohnhaus mit Balkonen, 3 Büro mit Fensterbändern, 4 Glasturm, 5 Kalkstein mit Pfeilern
import * as THREE from '../vendor/three.module.js';
import { U, NOISE, SURF } from './gfx.js';
export const GROUND = 4.6; // Höhe des Erdgeschosses
export const STYLE = [
  // fl Geschosshöhe, cw Fensterachse, ww Fensterbreite, lo Brüstung, hd Sturz, rc Tiefe der Laibung
  { fl: 3.7, cw: 2.6, ww: 1.2, lo: .7, hd: .6, rc: .3 }, { fl: 3.3, cw: 2.9, ww: 1.5, lo: .85, hd: .6, rc: .22 }, { fl: 3.1, cw: 3.6, ww: 2.3, lo: .2, hd: .45, rc: .26 },
  { fl: 3.5, cw: 1.6, ww: 9, lo: .95, hd: .5, rc: .16 }, { fl: 3.6, cw: 1.6, ww: 9, lo: .1, hd: .06, rc: .05 }, { fl: 3.4, cw: 2.4, ww: 1.35, lo: .7, hd: .45, rc: .42 },
];
const list = k => `float[6](${STYLE.map(s => s[k].toFixed(3)).join(',')})`;
const FACADE = `vec3 fN=vBN,V_=normalize(vWP-cameraPosition),gN=fN,col=diffuseColor.rgb,emi=vec3(0.);float dist=distance(vWP,cameraPosition),sun=1.,rough=.9,metal=0.,ao=1.;
vec3 T=vec3(fN.z,0.,-fN.x);float u=dot(vWP-vC,T),y=vWP.y-vTb.x,pu=max(fwidth(u),.0015),py=max(fwidth(y),.0015);
if(fN.y>.5){col=vec3(.2,.195,.185)*(.7+.6*nn(vWP.xz*.5))*(.85+.3*nn(vWP.xz*6.));col=mix(col,vec3(.78,.82,.88),uSnow);}
else{ const float FL[6]=${list('fl')},CW[6]=${list('cw')},WW[6]=${list('ww')},LO[6]=${list('lo')},HD[6]=${list('hd')},RC[6]=${list('rc')};
 int K=int(vTb.z+.5);float s=vTb.y,W=abs(fN.x)>.5?vS.z:vS.x;u+=W*.5;float fl=FL[K],cs=W/max(1.,floor(W/CW[K])),yy=y-${GROUND.toFixed(1)},row=floor(yy/fl),v=yy-row*fl,ci=floor(u/cs),x=u-(ci+.5)*cs,top=vC.y+vS.y-vTb.x;
 vec2 id=vec2(ci+floor(s*911.)+fN.x*31.+fN.z*57.,row+floor(s*377.));float r1=hh(id),r2=hh(id.yx+19.),a=WW[K]*.5,lo=LO[K],hi=fl-HD[K],dp=RC[K],nr=1.-smoothstep(.012,.05,py);
 float gr=nn(vec2(u,y)*.35+s*50.),run=nn(vec2(u*1.7+s*90.,y*.09));vec3 wall=col*(.86+.24*gr)*(1.-.2*smoothstep(.55,.85,run)),trim=min(col*1.35+.05,vec3(.72));float bump=0.;
 // Putz und Beton: Relief aus der Oberfläche „concrete“
 if(dist<140.&&K!=4){vec2 p=vec2(u,y);Sf t=two(6.,p,dFdx(p),dFdy(p),5.,1.-smoothstep(15.,110.,dist),4.);wall*=mix(1.,dot(t.c,vec3(.33))/MEAN[6],K==1?.25:.6);gN=normalize(fN-(T*t.g.x+vec3(0.,t.g.y,0.))*(K==2?.35:.6));ao=mix(1.,t.o,.6);}
 if(K==1){vec2 b=vec2(u/.25,y/.083);b.x+=.5*mod(floor(b.y),2.);vec2 f=fract(b);float j=min(min(f.x,1.-f.x)*.25,min(f.y,1.-f.y)*.083),q=1.-smoothstep(.004,.009+py*.5,j);wall*=mix(1.,.72+.56*hh(floor(b)+s*70.),nr);wall=mix(wall,vec3(.3,.28,.25),q*nr*.8);ao*=1.-.35*q*nr;}
 if(K==0||K==5){float h=K==0?.56:.9,on=K==0?1.-step(fl+${GROUND.toFixed(1)},y):1.;vec2 b=vec2(u/(K==0?1.1:1.2),y/h);b.x+=.5*mod(floor(b.y),2.);vec2 f=fract(b);float j=min(min(f.x,1.-f.x)*1.1,min(f.y,1.-f.y)*h),q=(1.-smoothstep(.012,.028+py,j))*on*(1.-smoothstep(.03,.12,py));wall*=1.-.45*q;wall*=1.+.12*on*(hh(floor(b)+s*30.)-.5);}
 bool up=yy>0.&&(row+1.)*fl+${GROUND.toFixed(1)}<top+.05;
 // Geschossband, Schatten unter dem Gesims, Umrahmung
 if(K<3&&yy>0.){float e=max(abs(x)-a,max(lo-v,v-hi));if(up&&K!=2)wall=mix(wall,trim,(1.-smoothstep(.15,.15+pu+py,e))*step(0.,e));if(K==1&&up&&v>hi&&v<hi+.24&&abs(x)<a+.16)wall=trim*.95;if(K==0)wall=mix(wall,trim,1.-smoothstep(.2,.2+py,v));if(K==2&&up&&r2>.55&&abs(x)>a&&abs(x)<a+.62&&v>lo&&v<hi)wall=mix(wall,fract(s*7.)>.5?vec3(.2,.12,.07):vec3(.1,.11,.12),.85);}
 if(K==5&&up)wall=mix(wall,wall*.42,(1.-smoothstep(a,a+pu,abs(x)))*(1.-step(lo,v)*step(v,hi)));
 if(K==3){wall=mix(wall,vec3(.12),(1.-smoothstep(.012,.02+pu,cs*.5-abs(x)))*.5);}
 wall*=1.-.35*smoothstep(.5,0.,top-y);
 float m=up?clamp((a-abs(x))/pu+.5,0.,1.)*clamp((v-lo)/py+.5,0.,1.)*clamp((hi-v)/py+.5,0.,1.):0.;if(up)m=mix(m,min(1.,a*2./cs)*(hi-lo)/fl,smoothstep(.2,.55,max(pu/cs,py/fl)));
 col=wall;rough=K==3?.55:.92;
 if(m>.004){vec3 c,wN=fN;float ro=.06,me=0.,vn=max(.03,-dot(V_,fN)),lod=1.-smoothstep(110.,240.,dist),ss_=1.;vec2 vt=vec2(dot(V_,T),V_.y),q=vec2(x,v)+vt*(dp*lod/vn);if(a>cs)q.x=mod(q.x+cs*.5,cs)-cs*.5;
  float A=min(a,cs*.5+.01);bool in_=abs(q.x)<A&&q.y>lo&&q.y<hi;
  if(!in_&&a<cs||a>cs&&(q.y<lo||q.y>hi)){c=wall*.85;ro=.92;wN=q.y<lo?vec3(0.,1.,0.):q.y>hi?vec3(0.,-1.,0.):-sign(q.x)*T;ss_=.55;}
  else{float ln=dot(uSunV,fN);if(ln>0.){vec2 o=q+vec2(dot(uSunV,T),uSunV.y)*dp/ln;ss_=(a>cs?1.:step(abs(o.x),a))*step(lo,o.y)*step(o.y,hi);ss_=mix(.6,ss_,lod);}
   // Raum: Strahl bis zur Wand, Decke oder zum Boden
   float R=cs*.5,tx=((vt.x>0.?R:-R)-q.x)/(vt.x>0.?max(vt.x,1e-4):min(vt.x,-1e-4)),ty=((vt.y>0.?fl-.15:.03)-q.y)/(vt.y>0.?max(vt.y,1e-4):min(vt.y,-1e-4)),tz=4.2/vn,t=min(tz,min(tx,ty));vec2 h=q+vt*t;float de=vn*t;
   vec3 wc=mix(vec3(.62,.55,.45),vec3(.45,.54,.6),r2);c=t==tz?wc*(abs(h.x-.3)<.35&&abs(h.y-1.7)<.3?mix(vec3(.5,.2,.1),vec3(.1,.3,.4),r1):vec3(1.)):t==ty?(vt.y>0.?vec3(.8):vec3(.3,.19,.1)):wc*.8;c*=exp(-de*.3);float lit=step(.8,r1);
   if(K<3||K==5){float cu=step(.3,r2)*(.2+.45*r1);if(abs(q.x)>a*(1.-cu))c=vec3(.78,.75,.69)*(.72+.28*sin(q.x*55.)*lod)*.8;if(r1>.6&&r1<.8&&q.y>hi-(hi-lo)*fract(r2*17.)*.75)c=vec3(.62,.6,.55)*(.8+.2*step(.5,fract(q.y*13.)));}
   else if(r2>.7&&q.y>hi-1.2*fract(r1*9.))c=vec3(.6);
   c=mix(vec3(.12)*(.5+r1),c,lod);emi=c*mix(vec3(1.,.74,.45),vec3(.85,.95,1.),step(2.5,vTb.z))*lit*.4*m;c*=.4;
   if(K==3){c*=vec3(.5,.62,.66);me=.45;c+=vec3(.06,.09,.1);}if(K==4){vec3 g=fract(s*5.)>.6?vec3(.36,.33,.26):fract(s*5.)>.3?vec3(.22,.32,.38):vec3(.28,.34,.36);c=c*.35+g*(.85+.3*r2);me=.82;ro=.05;emi*=.5;wN=normalize(fN+T*(r1-.5)*.03+vec3(0.,(r2-.5)*.03,0.));if(v>fl-.75||v<lo){c=g*.45;ro=.25;}}
   // Rahmen und Sprossen
   float e=min(a>cs?cs*.5-abs(q.x):a-abs(q.x),min(q.y-lo,hi-q.y)),w=K==4?.035:.065;if(K==0||K==5)e=min(e,min(abs(q.x)+.03,abs(q.y-mix(lo,hi,.7))+.03));if(K==1)e=min(e,abs(q.y-(lo+hi)*.5)+.02);if(K==2)e=min(e,abs(q.x-.35)+.02);
   float f=(1.-smoothstep(w,w+max(pu,py),e))*mix(.35,1.,lod);vec3 fc=K==0||K==1&&s>.5?vec3(.66,.65,.61):K>2?vec3(.16,.17,.18):vec3(.07,.075,.08);c=mix(c,fc,f);ro=mix(ro,.5,f);me*=1.-f*.6;emi*=1.-f;}
  col=mix(col,c,m);rough=mix(rough,ro,m);metal=me*m;gN=normalize(mix(gN,wN,m));sun=mix(1.,ss_,m);ao=mix(ao,1.,m);}
 // Erdgeschoss: ferne Läden vereinfacht, nah stehen echte Schaufenster davor (js/city.js)
 if(yy<=0.){float fx=mod(vTb.w,3.)-1.,fz=floor(vTb.w/3.)-1.;if(dot(fN.xz,vec2(fx,fz))>.5){float sw=W/max(1.,floor(W/7.2+.5)),i=floor(u/sw),sx=u-i*sw,h=hh(vec2(i+s*70.,fN.x*3.+fN.z*5.+9.));vec3 b=.5+.5*cos(6.283*(h*3.+vec3(0.,.33,.67)));
  if(sx>.45&&sx<sw-.45){if(y>.55&&y<3.3){col=vec3(.05,.05,.045);emi=vec3(.5,.38,.24)*(.12+.2*hh(vec2(floor(u*1.3),floor(y*1.6)+i)));rough=.1;}else if(y>3.45&&y<4.25)col=b*b*.5+.03;}}
  else{float d=min(abs(y-.6),abs(y-4.3));if(d<.1)col=trim*.8;}}
 col=mix(col,vec3(.75,.79,.85),uSnow*.12*(1.-m));}
rough*=1.-uWet*.3;col*=1.-uWet*.18;diffuseColor.rgb=col;`;
export function facadeMaterial() {
  const mat = new THREE.MeshStandardMaterial({ roughness: .9 }); mat.userData.patched = true; mat.customProgramCacheKey = () => 'facade';
  mat.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 tb;flat varying vec4 vTb;flat varying vec3 vC,vS,vBN;varying vec3 vWP;').replace('#include <project_vertex>', '#include <project_vertex>\nvTb=tb;vBN=normal;vC=instanceMatrix[3].xyz;vS=vec3(instanceMatrix[0].x,instanceMatrix[1].y,instanceMatrix[2].z);vWP=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nflat varying vec4 vTb;flat varying vec3 vC,vS,vBN;varying vec3 vWP;uniform float uSnow,uWet,uFine;uniform vec3 uSunV;${NOISE}${SURF}`).replace('#include <color_fragment>', '#include <color_fragment>\n' + FACADE).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=metal;').replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=emi;').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse*=sun;reflectedLight.directSpecular*=sun;reflectedLight.indirectDiffuse*=ao;'); };
  return mat;
}

// ---------- Schaufenster: Auslage knapp hinter dem Glas, Regalwand hinten, dazwischen echter Tiefeneindruck
export const SHOPS = [['Bäckerei Kornblum', 'Backstube Linde', 'Brot & Butter', 'Bäckerei Sonnig'], ['Modehaus Falke', 'Zwirn & Faden', 'Atelier Nord', 'Schuhwerk'], ['Buchladen am Markt', 'Lesezeichen', 'Papeterie Blau', 'Antiquariat Eule'], ['Blumen Marie', 'Obst & Gemüse', 'Hofladen Hochland', 'Blütenzeit'], ['Café Morgenrot', 'Café Kreuzung', 'Pizzeria Vesuvio', 'Eisdiele Polar'], ['Elektro Volt', 'Foto Linse', 'Radio Welle', 'Handy Punkt'], ['Apotheke Hirsch', 'Drogerie Klar', 'Optik Weitblick', 'Friseur Schnitt'], ['Spielwaren Kreisel', 'Fahrrad Speiche', 'Sport Gipfel', 'Musikhaus Dur']];
export const BRAND = [0x6b3a1a, 0x1b1d22, 0x1d3557, 0x24552f, 0x7a1f1f, 0x14213d, 0x0f5a4a, 0xb5561a];
export function shopTextures() {
  const C = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }, tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }; let q = 7; const r = () => (q = (q * 16807) % 2147483647) / 2147483647, pick = a => a[r() * a.length | 0];
  const [a, g] = C(1024, 1024); SHOPS.forEach((l, t) => l.forEach((n, i) => { const x = (t % 2) * 512, y = (t >> 1) * 256 + i * 64; g.fillStyle = '#' + BRAND[t].toString(16).padStart(6, '0'); g.fillRect(x, y, 512, 64); g.strokeStyle = 'rgba(255,236,200,.55)'; g.lineWidth = 2; g.strokeRect(x + 6, y + 6, 500, 52); g.fillStyle = '#fff3dc'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${i % 2 ? 700 : 600} 38px ${i % 2 ? 'Georgia, serif' : 'Saira, Arial'}`; g.fillText(n, x + 256, y + 34, 460); }));
  // 16 Bilder zu 512 x 256: je Ladenart Auslage (durchsichtig) und Rückwand
  const [b, k] = C(2048, 1024), cell = (n, f) => { k.save(); k.beginPath(); k.translate((n % 4) * 512, (n >> 2) * 256); k.rect(0, 0, 512, 256); k.clip(); f(); k.restore(); }, R = (c, x, y, w, h) => { k.fillStyle = c; k.fillRect(x, y, w, h); }, O = (c, x, y, w, h = w) => { k.fillStyle = c; k.beginPath(); k.ellipse(x, y, w, h, 0, 0, 7); k.fill(); };
  const PAL = [['#c98a3e', '#a8642a', '#e0b060', '#8a4a1e'], ['#22252c', '#8c2f39', '#d9cbb2', '#3d5a80', '#6b705c'], ['#7a2e2e', '#2e4a7a', '#3d6b4a', '#b08a3a', '#4a3a5a', '#c9bfa8'], ['#d8443a', '#f0b429', '#5a9a3a', '#c75a9a', '#f3ead2', '#e8792b'], ['#5a3a22', '#c0a080', '#8a2a22', '#e8e0d0'], ['#15181d', '#2a3038', '#3a4550'], ['#e8efe9', '#4aa08a', '#9ad0c2', '#d8e4ea', '#3a7a9a'], ['#e23b2e', '#2f80d0', '#f2c230', '#3aa05a', '#8a4ac0']];
  for (let t = 0; t < 8; t++) {
    const P = PAL[t]; cell(t * 2 + 1, () => { R(['#8a6a48', '#cfc8bc', '#5a4632', '#a8b89a', '#6a4a38', '#3a4452', '#dfe8e4', '#c8d4dc'][t], 0, 0, 512, 256); for (let y = 30; y < 250; y += 44) { R('rgba(30,20,12,.55)', 0, y + 36, 512, 5); for (let x = 6; x < 500;) { const w = t === 2 ? 5 + r() * 8 : 12 + r() * 22, h = 14 + r() * 20; if (r() > .1) { t === 0 || t === 3 ? O(pick(P), x + w / 2, y + 36 - h * .35, w / 2, h * .4) : R(pick(P), x, y + 36 - h, w, h); } x += w + (t === 2 ? 1 : 5); } } for (let x = 0; x < 512; x += 128) R('rgba(30,20,12,.5)', x, 20, 5, 236); });
    cell(t * 2, () => { const wood = t === 5 ? '#20262e' : t === 1 ? '#d8d2c6' : '#8a623c'; if (t === 1) for (let x = 60; x < 500; x += 92 + r() * 30) { const c = pick(P), d = pick(P); R('#30343a', x - 3, 200, 6, 50); O('#d8c0a6', x, 62, 11, 15); R(c, x - 24, 82, 48, 66); R(c, x - 34, 84, 10, 58); R(c, x + 24, 84, 10, 58); r() > .5 ? R(d, x - 18, 148, 36, 84) : (k.fillStyle = d, k.beginPath(), k.moveTo(x - 20, 146), k.lineTo(x + 20, 146), k.lineTo(x + 36, 216), k.lineTo(x - 36, 216), k.fill()); }
      else if (t === 4) for (let x = 50; x < 500; x += 118) { R('#e8e0d0', x, 176, 74, 6); R('#3a2a1c', x + 34, 182, 6, 74); R(pick(P), x - 22, 160, 8, 96); R(pick(P), x + 86, 160, 8, 96); O('#f3f0ea', x + 22, 170, 7, 6); O('#2c2018', x + 37, 34, 3, 34); O('#ffd48a', x + 37, 74, 15, 11); }
      else if (t === 5) for (let x = 14; x < 500; x += 98) for (const y of [70, 160]) { R('#0a0c10', x, y, 84, 56); const v = k.createLinearGradient(x, y, x + 84, y + 56); v.addColorStop(0, pick(['#2f80d0', '#e8792b', '#3aa05a', '#8a4ac0'])); v.addColorStop(1, pick(['#bfe0ff', '#ffe0a0', '#e0ffd0'])); k.fillStyle = v; k.fillRect(x + 4, y + 4, 76, 46); }
      else { for (const [y, n] of [[196, 1], [236, 2]]) { R(wood, 0, y, 512, 10); for (let x = 8; x < 500;) { const w = t === 2 ? 26 : 16 + r() * 26, h = t === 2 ? 34 : 12 + r() * 20; t === 0 || t === 3 ? (O(pick(P), x + w / 2, y - h * .4, w / 2, h * .5), t === 3 && r() > .5 && (R('#3a6a2a', x + w / 2 - 2, y - 44, 4, 36), O(pick(P), x + w / 2, y - 48, 10, 9))) : R(pick(P), x, y - h, w, h); x += w + 7; } } if (t === 7) for (let x = 70; x < 500; x += 170) { k.strokeStyle = '#22262c'; k.lineWidth = 5; for (const d of [0, 74]) { k.beginPath(); k.arc(x + d, 128, 28, 0, 7); k.stroke(); } k.strokeStyle = pick(P); k.lineWidth = 7; k.beginPath(); k.moveTo(x, 128); k.lineTo(x + 26, 84); k.lineTo(x + 62, 84); k.lineTo(x + 74, 128); k.moveTo(x + 26, 84); k.lineTo(x + 38, 128); k.lineTo(x + 62, 84); k.stroke(); } if (t === 6) { R('#1f9a6a', 232, 40, 48, 108); R('#1f9a6a', 202, 70, 108, 48); } } });
  }
  return { sign: tex(a), show: tex(b) };
}
// Attribut sa: Meter ab linker Kante, Meter über dem Gehweg, Breite, Ladenart (negativ: Tür)
export function shopMaterial(show) {
  const mat = new THREE.MeshStandardMaterial({ roughness: .05 }); mat.userData.patched = true; mat.customProgramCacheKey = () => 'shop';
  mat.onBeforeCompile = s => { s.uniforms.uShow = { value: show }; s.uniforms.uSnow = U.uSnow; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 sa;varying vec3 vSa;flat varying float vTy;flat varying vec3 vBN;varying vec3 vWP;').replace('#include <project_vertex>', '#include <project_vertex>\nvSa=sa.xyz;vTy=sa.w;vBN=normal;vWP=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSa;flat varying float vTy;flat varying vec3 vBN;varying vec3 vWP;uniform sampler2D uShow;vec4 pic(float n,vec2 p,vec2 dx,vec2 dy){p=clamp(p,.012,.988);vec2 c=vec2(mod(n,4.),floor(n/4.));return textureGrad(uShow,vec2((c.x+p.x)*.25,1.-(c.y+1.-p.y)*.25),dx*.25,dy*.25);}')
      .replace('#include <color_fragment>', `vec3 V_=normalize(vWP-cameraPosition),T=vec3(vBN.z,0.,-vBN.x);float vn=max(.04,-dot(V_,vBN)),W=vSa.z,ty=floor(abs(vTy)-1.+.5);vec2 vt=vec2(dot(V_,T),V_.y),q=vSa.xy,dx=dFdx(q)/vec2(5.2,2.75),dy=dFdy(q)/vec2(5.2,2.75);
      float tx=((vt.x>0.?W:0.)-q.x)/(vt.x>0.?max(vt.x,1e-4):min(vt.x,-1e-4)),tv=((vt.y>0.?3.4:.02)-q.y)/(vt.y>0.?max(vt.y,1e-4):min(vt.y,-1e-4)),tz=4.5/vn,t=min(tz,min(tx,tv));vec2 h=q+vt*t;float de=vn*t;vec3 c;
      if(t==tz)c=pic(ty*2.+1.,vec2(fract(h.x/5.2),h.y/3.4),dx,dy).rgb;else if(t==tv)c=vt.y>0.?vec3(.62)+2.2*step(.8,fract(h.x*.55))*step(.3,fract(de*.6)):vec3(.3,.2,.12)*(.8+.4*step(.5,fract(h.x*2.)));else c=vec3(.5,.44,.36);c*=exp(-de*.13);
      if(vTy>0.){float a=.75/vn;vec2 p=q+vt*a;if(a<t&&p.x>.05&&p.x<W-.05){vec4 g=pic(ty*2.,vec2(fract(p.x/5.2),(p.y-.4)/2.75),dx,dy);c=mix(c,g.rgb/max(g.a,.01),step(.01,p.y-.4)*g.a);}}
      vec3 emi=c*vec3(1.,.86,.66)*.5;diffuseColor.rgb=c*.12;`).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=emi;'); };
  return mat;
}
