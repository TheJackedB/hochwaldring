// Licht wie an einem echten Ort: eine warme Sonne, Schatten bekommen nur Himmelslicht (rund ein Sechstel).
// Drei Schattenkarten: eigenes Auto, 150 m um das Auto, rund 2 km. Bergschatten stehen einmal berechnet in uTer.
import * as THREE from '../vendor/three.module.js';
import { U, GLOW, TER } from './gfx.js';
import { TRACK, NIGHT } from './tracks.js';
import { Air, SKYUV } from './air.js';
export const SUN = new THREE.Vector3(), EXPOSURE = 1.5, RATIO = 6; // die eine Belichtungszahl; Sonne zu Himmelslicht
export const setAngles = (az, el) => SUN.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)); setAngles(TRACK.sun[0] * Math.PI / 180, TRACK.sun[1] * Math.PI / 180); // Hochwaldring: aus 16 Probebildern gewählt (8 Richtungen, 14 und 22 Grad)
const POWER = NIGHT ? .3 : 9, TINT = NIGHT ? [.55, .8, 1.35] : [1, 1, 1]; // Sonne außerhalb der Luft; nachts ist der Mond das Hauptlicht
// Alle beleuchteten Materialien: Karte und Wolkenwerte gemeinsam, ohne je Material eigene Kopien
{ const own = o => { o.clone = () => o; return o; }; own(U.uTer.value); own(U.uSky.value); if (NIGHT) { const t = new THREE.DataTexture(new Uint8Array(4), 1, 1); own(U.uGlow.value = t); } for (const k of ['standard', 'physical', 'lambert', 'phong']) { THREE.ShaderLib[k].uniforms.uTer = { value: U.uTer.value }; THREE.ShaderLib[k].uniforms.uSky = { value: U.uSky.value }; if (NIGHT) THREE.ShaderLib[k].uniforms.uGlow = { value: U.uGlow.value }; }
  const c = THREE.ShaderChunk, s = c.lights_fragment_begin, a = s.indexOf('#if ( NUM_DIR_LIGHTS > 0 )'), b = s.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )'), sh = i => `getShadow( directionalShadowMap[ ${i} ], directionalLightShadows[ ${i} ].shadowMapSize, directionalLightShadows[ ${i} ].shadowIntensity, directionalLightShadows[ ${i} ].shadowBias, directionalLightShadows[ ${i} ].shadowRadius, vDirectionalShadowCoord[ ${i} ] )`;
  if (a < 0 || b < 0) throw Error('three.js: Lichtblock nicht gefunden');
  c.lights_fragment_begin = s.slice(0, a) + `#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
  { getDirectionalLightInfo( directionalLights[ 0 ], directLight ); vec3 gWP = cameraPosition + geometryPosition * mat3( viewMatrix );
    float lit = smoothstep( -9., 9., gWP.y + 4. - texture2D( uTer, ( gWP.xz - TC ) / TS + .5 ).r );
    if ( uSky.x > 0. ) { vec2 cq = gWP.xz * .0016 + uSky.y * vec2( .005, .003 ); lit *= 1. - uSky.x * smoothstep( .5, .72, texture2D( uTer, cq * .031 ).a * .65 + texture2D( uTer, cq * .11 + .3 ).a * .35 ); }
    #if defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 1 )
    if ( receiveShadow && lit > 0. ) { vec2 cq = abs( vDirectionalShadowCoord[ 0 ].xy * 2. - 1. ); float ck = smoothstep( .82, .98, max( cq.x, cq.y ) ), m = ck < 1. ? ${sh(0)} : 1.;
      #if NUM_DIR_LIGHT_SHADOWS > 2
      if ( ck > 0. ) m = mix( m, ${sh(2)}, ck );
      #endif
      lit *= m * ${sh(1)}; }
    #endif
    directLight.color *= lit; RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
    ${NIGHT ? `{ vec3 keep = directLight.color, gl = texture2D( uGlow, ( gWP.xz - TC ) / ${GLOW.size}. + .5 ).rgb; gl *= gl * 13. * ( 1. - smoothstep( 5., 17., gWP.y - texture2D( uTer, ( gWP.xz - TC ) / TS + .5 ).b ) ); if ( gl.r + gl.g + gl.b > .01 ) { directLight.color = gl; directLight.direction = normalize( ( viewMatrix * vec4( .12, 1., .08, 0. ) ).xyz ); RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight ); reflectedLight.indirectDiffuse += gl * .1 * material.diffuseColor; } directLight.color = keep; }` : ''} }
#endif
` + s.slice(b);
  c.lights_pars_begin = `uniform sampler2D uTer; uniform vec4 uSky;${NIGHT ? 'uniform sampler2D uGlow;' : ''}\n` + c.lights_pars_begin;
  // Dunst für Spiegelbilder und Rückspiegel, die keinen eigenen Tiefendurchgang haben: gleiche Dichten, ohne Bergschatten
  c.fog_fragment = '#ifdef USE_FOG\n gl_FragColor.rgb = mix( fogColor, gl_FragColor.rgb, exp( - vFogDepth * ( vec3( 5.8, 13.5, 33.1 ) * 4e-6 * fogNear + vec3( fogFar + 1.7e-5 * fogNear ) ) ) );\n#endif'; }

// ---------- Himmelskuppel: Farbe aus der Himmelstextur, dazu Sonnenscheibe, Wolken und geschlossene Wolkendecke
const dome = air => new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { lut: { value: air.lut.texture }, sun: { value: SUN }, sunC: { value: air.sunC }, skyL: { value: air.skyL }, over: { value: air.over }, gain: { value: 1 }, ov: { value: 0 }, env: { value: 0 }, tm: U.uTime },
  vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.9999999;}',
  fragmentShader: `varying vec3 d;uniform sampler2D lut;uniform vec3 sun,sunC,skyL,over;uniform float gain,ov,env,tm;${SKYUV}float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.07+3.1;a*=.5;}return s;}
  void main(){vec3 v=normalize(d);vec3 q=v;float sa=atan(sun.x,sun.z),ca=cos(sa),si=sin(sa);q.xz=vec2(v.x*ca-v.z*si,v.x*si+v.z*ca);vec3 c=textureLod(lut,skyUv(q),0.).rgb*gain;float s=max(dot(v,sun),0.);
  if(env<.5)c+=sunC*smoothstep(${NIGHT ? '.99972,.9998' : '.99988,.99995'},s)*(1.-ov)*${NIGHT ? '9.*(.75+.5*n(v.xy*170.))' : '24.'};
  ${NIGHT ? 'if(env<.5&&v.y>0.){vec3 g=floor(v*190.),f=fract(v*190.)-.5;float r=fract(sin(dot(g,vec3(12.9,78.2,37.7)))*43758.5);c+=step(.992,r)*exp(-dot(f,f)*26.)*(.2+1.1*fract(r*977.))*smoothstep(0.,.25,v.y)*(1.-ov);}c+=vec3(.05,.03,.022)*exp(-max(v.y,0.)*7.);' : ''}
  if(v.y>.012&&ov<1.){vec2 p=v.xz/(v.y+.1)*1.3;p+=tm*vec2(.004,.002);vec2 w=p+(vec2(fb(p*1.9),fb(p*1.9+8.))-.5)*.35;float m=fb(w+4.),k=smoothstep(.52,.76,m)*smoothstep(.012,.16,v.y),l=0.;for(int i=1;i<3;i++)l+=max(fb(w+4.+normalize(sun.xz)*.1*float(i))-.45,0.);l=exp(-l*6.);
   float ci=smoothstep(.45,.9,fb(vec2(p.x*.7+p.y*.4,p.y*2.6)+20.))*smoothstep(.05,.3,v.y);vec3 hi=sunC*(.11+.5*pow(s,10.));c+=ci*hi*.55;c=mix(c,skyL*.85+hi*(.12+l*1.25)+sunC*pow(s,40.)*(1.-k)*.6,k*.9);}
  if(ov>0.){vec2 p=v.xz/(max(v.y,0.)+.22)*1.3;float w=fb(p*1.4)*.6+fb(p*3.7+7.)*.4;vec3 o=over*mix(1.12,.85,smoothstep(0.,.6,max(v.y,0.)))*(.7+.62*w);if(env>.5&&v.y<0.)o=over*.12;c=mix(c,o,ov);}
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }` });
// Wetter: Anteil Sonne, Wolkendecke (Leuchtdichte), zusätzlicher grauer Dunst je Meter
const LOOK = { dry: { sun: 1, ov: 0, over: [0, 0, 0], grey: 0, cloud: .5 }, rain: { sun: .07, ov: 1, over: [.4, .45, .52], grey: 1 / 750, cloud: 0 }, snow: { sun: .12, ov: 1, over: [.4, .44, .5], grey: 1 / 800, cloud: 0 } };
if (NIGHT) { LOOK.dry.cloud = 0; for (const k of ['rain', 'snow']) LOOK[k].over = [.034, .032, .042]; }
const ZERO = new THREE.Vector3(), lum = c => c[0] * .2126 + c[1] * .7152 + c[2] * .0722;
export class Light {
  constructor(scene, renderer, height) {
    this.scene = scene; this.r = renderer; this.height = height; this.air = new Air(renderer, U); this.mat = dome(this.air); this.type = 'dry'; renderer.toneMappingExposure = EXPOSURE;
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(3500, 32, 20), this.mat); this.sky.renderOrder = 5; this.sky.frustumCulled = false; scene.add(this.sky); this.es = new THREE.Scene(); this.es.add(new THREE.Mesh(this.sky.geometry, this.mat)); this.pm = new THREE.PMREMGenerator(renderer);
    scene.fog = new THREE.Fog(0xffffff, 1, 0);
    // [halbe Breite, halbe Höhe, Tiefe, Bildpunkte, Vorspannung, entlang der Normalen]
    const mk = ([w, h, d, size, bias, nb]) => { const l = new THREE.DirectionalLight(0xffffff, 0), c = l.shadow.camera; l.castShadow = true; l.layers.enableAll(); l.shadow.mapSize.set(size, size); Object.assign(c, { left: -w, right: w, top: h, bottom: -h, near: 1, far: d }); l.shadow.bias = bias; l.shadow.normalBias = nb; l.shadow.autoUpdate = false; l.half = d / 2; l.size = w; scene.add(l, l.target); return l; };
    this.mid = mk([75, 52, 700, 2048, -.0003, .06]); this.car = mk([3.3, 2.7, 60, 1536, -.0006, .012]); this.far = mk([1000, 420, 4200, 2048, -.0004, .9]); this.far.visible = false; this.sun = this.mid;
    this.probe = new THREE.WebGLRenderTarget(1, 1); this.pc = new THREE.PerspectiveCamera(1, 1, .01, .02); this.pc.position.set(0, 5000, 0); this.pc.lookAt(0, 6000, 1); this.pc.updateMatrixWorld(); this.at = null; this.m = new THREE.Matrix4(); this.p = new THREE.Vector3(); this.setSun();
  }
  // Nach Änderung von SUN: Bergschatten, Himmel, Farben neu
  setSun() { this.shade(); this.air.setSun(SUN); this.air.T = this.air.T.map((v, i) => v * TINT[i]); U.uSunV.value.copy(SUN); this.envs = {}; this.envK = 0; this.at = null; this.setWeather(this.type); }
  // Von jedem Punkt der Höhenkarte zur Sonne laufen: Bis zu welcher Höhe liegt dort Schatten?
  shade() {
    const { h, n, size } = this.height, d = U.uTer.value.image.data, half = THREE.DataUtils.toHalfFloat, st = size / n, k = Math.hypot(SUN.x, SUN.z), dx = SUN.x / k, dz = SUN.z / k, rise = SUN.y / k * st; let top = -1e9; for (const v of h) top = Math.max(top, v);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = j * n + i, h0 = h[o]; let m = -1e3; for (let s = 1.5, l = Math.min(400, (top - h0) / rise); s < l; s += s < 24 ? 1 : 2) { const x = i + dx * s, z = j + dz * s, a = x | 0, b = z | 0; if (x < 0 || z < 0 || a >= n - 1 || b >= n - 1) break; const u = x - a, v = z - b, q = b * n + a, y = (h[q] * (1 - u) + h[q + 1] * u) * (1 - v) + (h[q + n] * (1 - u) + h[q + n + 1] * u) * v - s * rise; if (y > m) m = y; } d[o * 4] = half(m); }
    U.uTer.value.needsUpdate = true;
  }
  setWeather(type) {
    this.type = type; const l = LOOK[type], a = this.air, u = this.mat.uniforms, sun = a.T.map(v => v * POWER), gain = POWER * lum(a.T) / RATIO / lum(a.E); // Mehrfachstreuung fehlt in der Formel: Himmel so weit anheben, dass das Verhältnis stimmt
    a.sunC.set(...sun.map(v => v * l.sun)); u.gain.value = gain; a.skyL.set(...a.E.map(v => v * gain / Math.PI)); a.over.set(...l.over); if (l.ov) a.skyL.copy(a.over); a.u.grey.value = l.grey; u.ov.value = l.ov; const top = Math.max(...sun);
    for (const L of [this.mid, this.car, this.far]) { L.color.setRGB(...sun.map(v => v / top)); L.intensity = top * l.sun; } U.uSunC.value.copy(a.sunC); U.uSkyL.value.copy(a.skyL);
    if (l.ov) this.sunTint(.75); U.uSky.value.x = l.cloud; U.uWet.value = type === 'rain' ? 1 : 0; U.uRain.value = type === 'rain' ? 1 : 0; U.uSnow.value = type === 'snow' ? 1 : 0;
    if (!this.envs[type]) { u.env.value = 1; const q = this.scene.environment; this.envs[type] = this.pm.fromScene(this.es, 0, 1, 5000).texture; u.env.value = 0; } this.scene.environment = this.envs[type]; this.scene.environmentIntensity = l.ov ? 1 : this.balance();
    this.fogC = l.ov ? a.over.clone() : a.skyL.clone().multiplyScalar(1.1).addScaledVector(a.sunC, .03); this.haze(true);
  }
  // Himmelslicht samt Wolken (weiße waagerechte Fläche) und genau auf 1/RATIO der direkten Sonne stellen
  balance() { return this.envK ||= TRACK.env ?? this.measure(); } // fester Wert je Strecke (js/tracks.js), Messen hält das Laden an
  measure() {
    const r = this.r, s = new THREE.Scene(), t = new THREE.WebGLRenderTarget(1, 1, { type: THREE.FloatType }), c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 9), m = new THREE.Mesh(new THREE.PlaneGeometry(4, 4).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xffffff })), b = new Float32Array(4), old = r.getRenderTarget(); s.environment = this.envs.dry; s.add(m); c.position.y = 5; c.lookAt(0, 0, 0); c.updateMatrixWorld();
    r.setRenderTarget(t); r.render(s, c); r.readRenderTargetPixels(t, 0, 0, 1, 1, b); r.setRenderTarget(old); t.dispose(); m.geometry.dispose(); m.material.dispose(); const sky = lum(b) * Math.PI, sun = lum(this.air.T) * POWER; this.measured = { sun, sky }; return sky > 0 ? Math.min(2, Math.max(.3, sun / RATIO / sky)) : 1;
  }
  // Hinter Wolken wird das Sonnenlicht grau
  sunTint(k) { for (const L of [this.mid, this.car, this.far]) { const c = L.color, g = lum([c.r, c.g, c.b]); c.setRGB(c.r + (g - c.r) * k, c.g + (g - c.g) * k, c.b + (g - c.b) * k); } }
  // Nebenbilder rechnen den Dunst je Material, das Hauptbild danach aus dem Tiefenpuffer
  haze(on) { const f = this.scene.fog; f.color.setRGB(this.fogC.x, this.fogC.y, this.fogC.z); f.near = on ? 1 : 0; f.far = on ? this.air.u.grey.value : 0; }
  tier(q) { const s = q > 0 ? 2048 : 1536, L = this.mid.shadow; if (L.mapSize.x !== s) { L.mapSize.set(s, s); L.map?.dispose(); L.map = null; } this.far.visible = q > 1; this.at = null; if (q < 2) { this.far.shadow.map?.dispose(); this.far.shadow.map = null; } }
  // Licht auf einen Punkt richten, gerastet auf ganze Bildpunkte der Schattenkarte, sonst flimmern die Kanten
  aim(L, p) { const m = this.m.lookAt(SUN, ZERO, THREE.Object3D.DEFAULT_UP), e = m.elements, q = 2 * L.size / L.shadow.mapSize.x, t = L.target.position.set(0, 0, 0); for (let c = 0; c < 3; c++) { const o = c * 4, d = p.x * e[o] + p.y * e[o + 1] + p.z * e[o + 2], v = c < 2 ? Math.round(d / q) * q : d; t.x += e[o] * v; t.y += e[o + 1] * v; t.z += e[o + 2] * v; } L.position.copy(t).addScaledVector(SUN, L.half); L.updateMatrixWorld(); L.target.updateMatrixWorld(); }
  // Schatten je Bild: own ist das eigene Auto (Ebene 5), hide(true) blendet alle Autos aus
  shadows(own, yaw, hide) {
    const r = this.r, sm = r.shadowMap, old = r.getRenderTarget(), p = own.position, vis = own.visible, go = (L, layer) => { this.pc.layers.set(layer); L.shadow.needsUpdate = sm.needsUpdate = true; r.setRenderTarget(this.probe); r.render(this.scene, this.pc); };
    if (this.far.visible && !(this.at && this.at.distanceToSquared(p) < 3e4)) { (this.at ??= new THREE.Vector3()).copy(p); this.aim(this.far, p); hide(true); go(this.far, 0); hide(false); }
    this.aim(this.mid, this.p.set(p.x + Math.sin(yaw) * 32, p.y, p.z + Math.cos(yaw) * 32)); own.visible = false; go(this.mid, 0);
    this.aim(this.car, this.p.set(p.x, p.y + .5, p.z)); own.visible = true; own.traverse(o => o.layers.enable(5)); go(this.car, 5); own.visible = vis; sm.needsUpdate = false; r.setRenderTarget(old);
  }
}
