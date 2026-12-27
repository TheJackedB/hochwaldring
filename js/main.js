// Spielablauf: Eingabe, Rennlogik, Kamera, HUD.
import * as THREE from '../vendor/three.module.js';
import { MODELS } from './aventador.js';
import { Car, applyTrack, collide } from './physics.js';
import { buildTrack, routeTrack, speedProfile } from './track.js';
import { WEATHER, cleanWeather, waterLevel } from './weather.js';
import { U, Mirror, CarCube, Precip } from './gfx.js';
import { Driver, LEVELS as RANKS, MOGGER, MIRROR, CAP, paceOf, mogger } from './ai.js';
import { makeCar, ghostCar, FINISH } from './carmodel.js';
import { CARS, carById, cleanCar, shownCars, VARIANTS, setVariant } from './cars.js';
import { STATS } from './carstats.js';
import { Flames } from './flames.js';
import { buildWorld, Effects } from './world.js';
import { Sound } from './audio.js';
import { mixer, gain } from './mixer.js';
import { SpeedBlur } from './speedfx.js';
import { compile } from './pbr.js';
import { UltraPost } from './ultra.js';
import { UltraFx } from './ultrafx.js';
import { PuddleWaves } from './waves.js';
import { RearView } from './rearview.js';
import { BENCH, runBench, without } from './bench.js';
import { Net, cleanCode } from './net.js';
import { TRACKS, TRACK, WORLD, OPEN, NIGHT, cleanTrack, trackById } from './tracks.js';
import { buildMap } from './map.js';
import { makeStreet } from './street.js';
import { buildOpen } from './open.js';
import { Roam, EVENTS, PLACES, SITES } from './roam.js';
import { inSite } from './map.js';
import { Career, UPS, FULL, HALF, LACK, tune, CUP_LAPS } from './career.js';
import { Navi, findCorners } from './navi.js';
import { measure } from './measure.js';
import * as ui from './garage.js';
const $ = id => document.getElementById(id), clamp = (v, a, b) => v < a ? a : v > b ? b : v, DT = 1 / 120;
const store = BENCH ? { get: (k, d) => k === 'set' ? BENCH.set : d, set() { } } : { get(k, d) { try { return JSON.parse(localStorage.getItem('hochwald.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('hochwald.' + k, JSON.stringify(v)); } catch { } } };
const fmt = t => { if (t == null) return '–'; const m = Math.round(t * 1000); return `${m / 60000 | 0}:${String(m / 1000 % 60 | 0).padStart(2, '0')}.${String(m % 1000).padStart(3, '0')}`; };
const COLORS = [['#c9201a', '#f2f2ee', 'Rot'], ['#f2f2ee', '#c9201a', 'Weiß'], ['#17508f', '#f3c417', 'Blau'], ['#f3c417', '#1d1f22', 'Gelb'], ['#2a2d31', '#e8641b', 'Graphit'], ['#17a3a8', '#f2f2ee', 'Türkis']];
const RIVALS = [['Varga', '#1f7a4d', '#f2f2ee', '7', 'm4'], ['Lindqvist', '#2f6fc0', '#f2f2ee', '21', 'c63'], ['Okoro', '#e8641b', '#1d1f22', '33', 'burger'], ['Bellini', '#d9d9d2', '#17508f', '48', 'm2'], ['Hartwig', '#6d2b7d', '#f3c417', '90', 'gt3']];
const career = new Career(store.get('career', null), d => store.set('career', d)); if (!store.get('career', null)) career.commit();
document.title = `${TRACK.name}, Hochwaldring Rennsimulation`; $('load').textContent = `${TRACK.name} wird gebaut …`;

// Schrift für Schilder und Startnummern abwarten, aber nicht lange
await Promise.race([Promise.all([document.fonts?.load('800 20px Saira'), new Promise(r => setTimeout(r, 20))]), new Promise(r => setTimeout(r, 400))]).catch(() => { });
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true, powerPreference: 'high-performance' }); }
catch (e) { $('load').textContent = 'Dein Browser stellt kein WebGL bereit. Bitte Hardwarebeschleunigung aktivieren.'; throw e; }
renderer.debug.checkShaderErrors = !!window.__test; /* Fehlerprotokolle abzufragen hält das Laden an */ renderer.toneMapping = THREE.ACESFilmicToneMapping; /* Belichtung setzt js/light.js */ renderer.shadowMap.enabled = true;
const M = OPEN ? buildMap(makeStreet) : null; let T = OPEN ? routeTrack(M.loop(['c04', 'c44', 'c45', 'c05', 'c04']), true, false) : buildTrack();
const scene = new THREE.Scene(), world = (OPEN ? buildOpen : buildWorld)(scene, renderer, M ?? T, !(store.get('set', {}).gfxV && +store.get('set', {}).gfx < 2) /* Niedrig und Mittel laden kleinere Oberflächen */), fx = new Effects(scene), mirror = new Mirror(), cube = new CarCube(), precip = new Precip(scene), blur = new SpeedBlur(renderer, world.light.air), rear = new RearView(renderer), cam = new THREE.PerspectiveCamera(60, 1, .15, 9000), snd = new Sound(5);
cam.layers.enable(1); cam.layers.enable(3); cam.layers.enable(4); renderer.shadowMap.autoUpdate = false; const wx = { type: 'dry', level: 0 };
// Bildfläche höchstens 5 Mio. Bildpunkte. Wie fein die Szene darin gerechnet wird, regelt pace() nach der Bildrate
let quality = 2; const basePr = () => Math.min(devicePixelRatio, 2, Math.max(1, Math.sqrt(5e6 / (innerWidth * innerHeight))));
let pr = basePr();
const size = () => { renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }; addEventListener('resize', () => { pr = basePr(); size(); }); size();

const set = { mode: 'race', level: null, laps: '3', car: 'm2', abs: true, tc: true, auto: true, steerAid: true, esp: true, blur: !matchMedia('(prefers-reduced-motion: reduce)').matches, color: 0, vol: 60, mb: 50, cam: 0, name: '', fill: true, mir: true, fps: true, navi: true, line: true, voice: false, hud: 100, weather: 'dry', far: 100, netkind: 'race', gfx: '2', last: 'hochwald', track: TRACK.id, ...store.get('set', {}) }; setVariant(set.variant); set.level ??= String([3, 5, 7, 8][set.diff] ?? 4); // alte Einstellung (4 Stufen) übernehmen

// Einmalig: wer schon gespielt hat, bekommt die neue höchste Stufe
if (!set.gfxV) { if (store.get('set', null)) set.gfx = '3'; set.gfxV = 1; store.set('set', set); }
if (!career.has(set.car)) set.car = 'm2'; let view = null;
$('sw').innerHTML = COLORS.map((c, i) => `<label title="${c[2]}"><input type="radio" name="color" id="c-${i}" value="${i}" aria-label="${c[2]}"><i style="background:${c[0]}"></i></label>`).join('') + '<label id="ownlack" title="Eigener Lack" hidden><input type="radio" name="color" id="c-6" value="6" aria-label="Eigener Lack aus der Werkstatt"><i></i></label>';
// Anzeigengröße in Prozent. Der Regler endet dort, wo sich im aktuellen Fenster Anzeigen überdecken würden; die Karte nimmt den Platz, der neben Zeiten und Tacho bleibt
const hudSize = () => {
  const w = innerWidth, h = innerHeight, narrow = w <= 820, cap = clamp(narrow ? Math.min(w / 850, h / 480) : Math.min((w - 64) / 534, (h - 44) / 295), 1, 2.5), max = Math.floor(cap * 20 + 1e-6) * 5, s = clamp(+set.hud || 100, 60, max), k = s / 100;
  $('hud').style.setProperty('--s', k); $('hud').style.setProperty('--map', narrow ? k : Math.min(k, Math.max(.6, Math.min((h - 48 - (set.fps ? 146 : 124) * k) / 221, (w - 48 - 264 * k) / 280))));
  for (const e of document.querySelectorAll('.hudsize')) { e.max = max; e.value = s; } for (const e of document.querySelectorAll('.hudval')) e.textContent = s + ' %'; for (const e of document.querySelectorAll('.hudnote')) e.hidden = max >= 250 || s < max;
};
for (const e of document.querySelectorAll('.hudsize')) e.addEventListener('input', () => { set.hud = +e.value; store.set('set', set); hudSize(); }); addEventListener('resize', hudSize); hudSize();
$('rev').innerHTML = '<i></i>'.repeat(16);
const cars = [{ name: 'Du', me: true, view: makeCar(COLORS[0][0], COLORS[0][1], '071', set.car = cleanCar(set.car)) }, ...RIVALS.map(r => ({ name: r[0], view: makeCar(r[1], r[2], r[3], r[4]) }))];
for (const c of cars) { c.car = new Car(); scene.add(c.view.root); }
const roam = OPEN ? new Roam(scene, M, world, career, (t, s) => say(t, s)) : null; if (OPEN) world.lights = roam.lights; else set.last = TRACK.id;
const ufx = new UltraFx(scene, cars), navi = new Navi(scene, T);
// Flamme und Knall gehören zusammen; Knalle der Gegner werden mit der Entfernung leiser
const flames = new Flames(scene, cars, (c, size) => { if (c.me) return snd.pop(size); const dx = c.car.x - cam.position.x, dz = c.car.z - cam.position.z, d = Math.hypot(dx, dz) + 1; snd.pop(size, { gain: Math.min(.5, 5 / d) * (d < 120 ? 1 : 0), pan: clamp((dz * Math.sin(me.car.yaw) - dx * Math.cos(me.car.yaw)) / d, -1, 1) }); });
// Grafikspeicher reicht nicht: eine Stufe tiefer neu starten
$('gl').addEventListener('webglcontextlost', () => { if (quality < 3 || document.hidden) return; set.gfx = '2'; store.set('set', set); location.reload(); });
const me = cars[0], ghost = ghostCar(); ghost.visible = false; scene.add(ghost);
let event = null, bigSel = null, state = 'menu', mode = 'race', active = cars, clock = 0, count = 0, lit = 0, msg = '', msgT = 0, laps = 3, best = null, rec = null, menuT = 0, net = null, race = null, overlay = false, sendT = 0, shop = null;
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), paintCar = (c, a, b, f = 0) => { c.col = a; c.view.lack(a, b, f); };
// Eigener Lack aus der Werkstatt (Farbe 6) oder eine der sechs Grundfarben
const ownLack = (id = set.car) => carById(id).lack ? career.paint[id] ?? carById(id).lack : set.color === 6 ? career.paint[id] ?? null : null, firstLack = id => { const [c, a] = lackOf({ color: set.color }); return career.paint[id] ?? carById(id).lack ?? { c, a, f: 0 }; }, lackOf = g => g.paint ? [g.paint.c, g.paint.a, g.paint.f] : COLORS[g.color] ? COLORS[g.color].slice(0, 2) : COLORS[0].slice(0, 2), paintMe = (id = set.car) => paintCar(me, ...lackOf({ color: set.color, paint: ownLack(id) }));
// Gemeinsame Fahrt in der offenen Welt
const party = () => OPEN && !!net?.players.length, together = () => !!race || party();
// Bauart zuweisen: Modell, Fahrwerte und Tempoprofil der KI für das aktuelle Wetter
// Upgrades gelten offline; auf „Legende“ fahren auch die Gegner voll ausgebaut
const clear = () => wx.type === 'dry' && !NIGHT, levelNow = () => race ? race.diff : conf().diff, upsOf = (c, id) => race ? null : c.me ? career.ups[id] : levelNow() >= MIRROR ? FULL : levelNow() === MIRROR - 1 ? HALF : null;
// Gegner-Fahrwerte: auf den oberen Stufen so schnell wie dein Auto, als Mogger noch etwas mehr
const rivalSpec = (spec, id) => { const l = levelNow(); if (l >= MIRROR && !race) spec = { ...me.car.spec, id: spec.id ?? id, cap: CAP }; return l === MOGGER ? mogger(spec) : spec; };
let paces = {}; const setCar = (c, id) => { id = cleanCar(id); const u = upsOf(c, id), own = tune(carById(id).spec, u), spec = c.me ? own : rivalSpec(own, id); c.view.model(id); c.car.use(spec); c.car.pace = paces[wx.type + id + (id === 'lambo' ? carById(id).variant : '') + (u ? UPS.map(o => u[o.id] ?? 0).join('') : '') + (c.me ? '' : `r${levelNow()}${levelNow() >= MIRROR && !race ? me.car.spec.mu + ':' + me.car.spec.m + ':' + me.car.spec.final : ''}`)] ??= speedProfile(T, WEATHER[wx.type].plan, spec); for (const m of c.view.lampM) m.emissiveIntensity = clear() ? 1.6 : 5; };

// Offene Welt: andere Strecke unterlegen (Rennen oder Weg zum Ziel); Ideallinie, Navi und Tempoprofile ziehen mit
function useRoute(t) { T = navi.T = t; navi.corners = findCorners(t); navi.said = null; roam.navi = navi; paces = {}; for (const c of cars) setCar(c, c.car.spec.id ?? 'm2'); }
function guideTo(p) { const t = roam.target(me.car, p); if (t) { useRoute(t); me.car.q = roam.step(me.car, 1e-4, wx, T, true); } }
function put(c, s, lat, v = 0) { const p = T.at(s, lat); c.car.place(p.x, p.z, p.yaw, v); c.car.q = OPEN ? roam.step(c.car, 1e-4, wx, T, false) : T.query(p.x, p.z); if (OPEN) c.car.vv = null; c.prev = null; c.marks = [0, 0, 0, 0]; }
const conf = () => event ? { weather: set.weather, laps: event.laps, diff: +set.level } : set.mode === 'cup' ? { weather: career.cup?.wx[career.cup.round] ?? 'dry', laps: CUP_LAPS, diff: career.cup?.diff ?? +set.level } : { weather: set.weather, laps: +set.laps, diff: +set.level };
// Medaillenzeiten: Idealzeit des Serien-M2 mal Zuschlag
const ideal = (() => { const v = speedProfile(T, WEATHER.dry.plan, carById('m2').spec); let t = 0; for (let i = 0; i < T.N; i++) t += T.ds / v[i]; return t; })(), medalT = [0, 1.17, 1.1, 1.03].map(f => ideal * f);
const bestKey = () => 'best2' + (TRACK.id === 'hochwald' ? '' : '-' + TRACK.id) + (wx.type === 'dry' ? '' : '-' + wx.type); let wxDone = '';
// Wetter setzen: Grip, Tempoprofil der KI, Licht, eigene Bestzeit je Wetter
function applyWeather(type) {
  wx.type = cleanWeather(type); if (!TRACK.weather.includes(wx.type)) wx.type = 'dry'; if (wxDone !== wx.type) { wxDone = wx.type; speedProfile(T, WEATHER[wx.type].plan); world.setWeather(wx.type); cubeAll = true; best = store.get(bestKey(), null); ghost.model(cleanCar(best?.car)); }
  for (const c of cars) { c.car.grip = WEATHER[wx.type].grip; setCar(c, c.car.spec.id ?? 'm2'); }
}
let cubeAll = true, plantAll = true, ultra = null, waves = null, tierDone = -1;
// Grafikstufe anwenden: Schatten, Effekte, Auflösung und Nachbearbeitung
function applyTier(q) { quality = q; if (tierDone === q) return; if (tierDone === 3) { ultra?.release(); waves?.release(); } tierDone = q; cubeAll = plantAll = true; world.tier(q); ufx.tier(q > 2); U.uFlake.value = q > 1 && !without('flakes') ? 1 : 0; if (q > 2) { ultra ??= new UltraPost(renderer, world.light.air, fx); waves ??= new PuddleWaves(renderer); } }
function setup() {
  shop = null; $('shop').hidden = true; if (OPEN && !event) return setupRoam();
  applyWeather(race ? race.weather : conf().weather);
  if (race) return setupOnline();
  mode = set.mode === 'time' && !event ? 'time' : 'race'; laps = conf().laps; active = mode === 'race' ? cars : [me]; cars.forEach((c, i) => { c.remote = false; c.nid = -1; if (i) { c.name = RIVALS[i - 1][0]; paintCar(c, RIVALS[i - 1][1], RIVALS[i - 1][2]); } }); clock = 0; lit = 0; fx.clear(); steerX = 0; rec = null; msg = '';
  setCar(me, set.car); cars.slice(1).forEach((c, i) => setCar(c, RIVALS[i][4])); flames.clear(cars);
  const order = mode === 'race' ? [5, 4, 3, 2, 1, 0] : [0]; // Schnellste vorn, Spieler hinten
  cars.forEach((c, i) => {
    c.view.root.visible = active.includes(c); if (!c.view.root.visible) return;
    const g = order.indexOf(i), s = mode === 'race' ? -10 - g * 9 : -330; put(c, s, mode === 'race' ? (g % 2 ? 3 : -3) : 0, mode === 'race' ? 0 : 38);
    Object.assign(c, { prog: s, lap: 0, t0: 0, last: null, best: null, valid: true, finish: null, ai: c.me ? null : new Driver(c.car, T, paceOf(conf().diff, i - 1), i) });
  }); fresh(); if (OPEN) { draw(me, 1, 0); cam.position.set(...me.pos.slice(0, 3)); }
  for (const k of ['abs', 'tc', 'auto', 'steerAid', 'esp']) me.car[k] = set[k];
  me.auto = new Driver(me.car, T, .93, 9); camPos = null; plantAll = true; count = mode === 'race' ? 5.6 + Math.random() * .8 : 0;
}
// Freie Fahrt: weiter am letzten Standort, sonst an der Uferstraße mit Blick auf See und Stadt
function setupRoam() {
  applyWeather(party() ? net.wx : set.weather); mode = 'roam'; laps = 0; active = [me]; cars.forEach((c, i) => { c.remote = false; c.nid = -1; c.view.root.visible = !i; }); clock = 0; lit = count = 0; fx.clear(); steerX = 0; rec = null; msg = ''; setCar(me, set.car); flames.clear(cars);
  const w = career.world.pos, e = M.edges.find(o => o.name === 'Uferstraße'); if (w) { me.car.place(w[0], w[1], w[2]); if (M.road(w[0], w[1])?.d < 2 || inSite(w[0], w[1])) { me.car.q = roam.step(me.car, 1e-4, wx, null, true); me.car.vv = null; } else roam.rescue(me.car); } else roam.set(me.car, e, Math.round(1150 / e.ds), -1);
  Object.assign(me, { prev: null, marks: [0, 0, 0, 0], prog: 0, lap: 0, t0: 0, last: null, best: null, valid: true, finish: null, ai: null, auto: { control: () => ({ throttle: 0, brake: .3, steer: 0, hold: true }) } }); fresh(); for (const k of ['abs', 'tc', 'auto', 'steerAid', 'esp']) me.car[k] = set[k]; paintMe(); me.nid = party() ? net.id : -1; roam.slot = party() ? net.id : 0; roam.time = party() ? () => net.now() / 1000 % 34000 : null; crew(); camPos = null; plantAll = true; roam.free(); if (roam.dest) guideTo(roam.dest);
}
// Mitspieler der gemeinsamen Fahrt: je Fahrer ein Auto; sichtbar, solange Daten von ihm kommen
function crew() {
  if (!OPEN || race) return; const l = party() ? net.players.filter(p => p.id !== net.id) : [], rest = cars.slice(1); for (const c of rest) if (c.mate && !l.some(p => p.id === c.nid)) { if (c.net) say(`${c.name} ist raus`, 2.5); c.mate = false; c.net = null; c.view.root.visible = false; }
  for (const p of l) { let c = rest.find(c => c.mate && c.nid === p.id); if (!c) { c = rest.find(c => !c.mate); if (!c) continue; Object.assign(c, { mate: true, nid: p.id, net: null, remote: true, ai: null, human: true, prev: null, marks: [0, 0, 0, 0], sig: 0 }); } c.name = p.name; paintCar(c, ...lackOf(p)); setCar(c, p.car); }
  mates();
}
function mates() { if (mode !== 'roam') return; const l = cars.filter(c => c.mate && c.net && net.now() - c.net[1] < 4000); for (const c of cars.slice(1)) c.view.root.visible = l.includes(c); active = [me, ...l]; roam.crew = l; roam.mates = l.map(c => c.car); }
// Zusammen unterwegs starten alle gemeinsam: Der Gastgeber stellt das Feld auf
function startEvent(ev, o = {}) { if (!OPEN || count > 0) return; if (o.laps) ev = { ...ev, laps: o.laps }; ev = { ...ev, from: o.from ?? null }; if (party()) { if (net.racing) return say('Es läuft gerade ein Rennen', 2.5); if (!net.isHost) say('Rennen wird gestartet', 3); return net.ask({ ev: ev.id, laps: ev.laps, diff: +set.level }); } roam.save(me.car); roam.target(me.car, null); event = ev; useRoute(roam.race(ev)); $('earn').innerHTML = ''; setup(); world.lights.forEach(l => l.material.color.set(0x220505)); show('drive'); last = performance.now(); }
function joinEvent(m) { const ev = EVENTS.find(e => e.id === m.ev); if (!ev) return; if (event) event = null; else if (mode === 'roam') roam.save(me.car); roam.target(me.car, null); bm.hidden = true; overlay = false; event = { ...ev, laps: m.laps }; race = m; useRoute(roam.race(event)); $('earn').innerHTML = ''; setup(); world.lights.forEach(l => l.material.color.set(0x220505)); show('drive'); snd.start(); last = performance.now(); }
function endEvent() { const p = event.from ?? T.at(-(party() ? net.id * 9 : 0)), n = event; event = null; career.world.pos = [p.x, p.z, p.yaw]; setup(); roam.near = null; roam.said = true; return n; }
function fresh() { me.sig = 0; me.clean = true; me.top = 0; }
// Online: Startaufstellung vom Gastgeber; Platz 0 ist lokal immer das eigene Auto
function setupOnline() {
  mode = 'race'; laps = race.laps; clock = 0; lit = 0; fx.clear(); steerX = 0; rec = null; msg = ''; overlay = false; let n = 1; active = [];
  cars.forEach(c => { c.view.root.visible = false; c.mate = false; c.sig = 0; });
  race.grid.forEach((g, i) => {
    const mine = !g.ai && g.id === net.id; if (!mine && n > 5) return; const c = mine ? me : cars[n++]; active.push(c); c.view.root.visible = true; put(c, -10 - i * 9, i % 2 ? 3 : -3);
    paintCar(c, ...(g.ai ? RIVALS[g.ai - 1].slice(1, 3) : lackOf(g))); setCar(c, g.ai ? RIVALS[g.ai - 1][4] : g.car); c.car.grip = WEATHER[wx.type].grip;
    Object.assign(c, { nid: g.ai ? 100 + g.ai : g.id, name: g.ai ? RIVALS[g.ai - 1][0] : g.name, human: !g.ai, prog: -10 - i * 9, lap: 0, t0: 0, last: null, best: null, valid: true, finish: null, brake: 0, net: null, remote: !mine && !(g.ai && net.isHost), ai: g.ai && net.isHost ? new Driver(c.car, T, paceOf(race.diff, g.ai - 1), g.ai) : null });
  }); fresh();
  for (const k of ['abs', 'tc', 'auto', 'steerAid', 'esp']) me.car[k] = set[k];
  me.auto = new Driver(me.car, T, .93, 9); camPos = null; count = Math.max(.001, (race.t0 - net.now()) / 1000);
}
const r3 = v => Math.round(v * 1000) / 1000;
const pack = c => { const k = c.car; return [c.nid, net.now(), k.x, k.z, k.yaw, k.vx, k.vz, k.r, k.steer, k.rpm, k.thr, c.brake ?? 0, k.roll, k.pitch, c.lap, c.prog, c.finish ?? 0, c.best ?? 0, k.w[2].slip, k.w[3].slip, k.u, k.q.y, c.sig ?? 0].map(r3); };
function receive(a) { const c = (race ? active : cars).find(o => (race ? o.remote : o.mate) && o.nid === a[0]); if (!race && !party() || !c || (c.net && a[1] <= c.net[1])) return; c.net = a; c.sig = a[22]; [c.lap, c.prog] = [a[14], a[15]]; c.finish = a[16] || null; c.best = a[17] || null; }
// Fremdes Auto: aus dem letzten Paket vorausrechnen und weich dorthin ziehen
function remoteTick(c) {
  const k = c.car, a = c.net; if (!a) return; const age = clamp((net.now() - a[1]) / 1000, 0, .3), live = net.now() - a[1] < 1500 ? 1 : 0;
  const yaw = a[4] + a[7] * age, tx = a[2] + a[5] * age, tz = a[3] + a[6] * age; k.vx = a[5] * live; k.vz = a[6] * live; k.r = a[7] * live; k.u = a[20] * live;
  k.x += k.vx * DT; k.z += k.vz * DT; k.yaw += k.r * DT; const far = Math.hypot(tx - k.x, tz - k.z) > 9, f = far ? 1 : .09;
  k.x += (tx - k.x) * f; k.z += (tz - k.z) * f; k.yaw += Math.atan2(Math.sin(yaw - k.yaw), Math.cos(yaw - k.yaw)) * f; if (far) { c.prev = null; c.marks = [0, 0, 0, 0]; }
  k.steer += (a[8] - k.steer) * .1; k.rpm += (a[9] - k.rpm) * .1; k.thr = a[10]; c.brake = a[11]; k.roll += (a[12] - k.roll) * .1; k.pitch += (a[13] - k.pitch) * .1; k.w[2].slip = a[18]; k.w[3].slip = a[19];
  if (OPEN) return ground(c, a, far); const q = k.q = T.query(k.x, k.z, far ? null : k.q), sy = Math.sin(k.yaw), cy = Math.cos(k.yaw); { const cr = q.cross ?? 0; k.gradF = (sy * q.tx + cy * q.tz) * q.grade + (sy * q.tz - cy * q.tx) * cr; k.gradL = (cy * q.tx - sy * q.tz) * q.grade + (cy * q.tz + sy * q.tx) * cr; } k.hit *= .9;
  for (const w of k.w) { w.rot += k.u / k.spec.R * DT; w.surf = Math.abs(q.lat) > T.half + 1 ? 2 : 0; }
}
// In der offenen Welt: Boden unter dem fremden Auto; die gesendete Höhe zählt auf Schanzen und im Sprung
function ground(c, a, far) {
  const k = c.car, E = 1.3, h = M.deck(k.x, k.z), gx = (M.deck(k.x + E, k.z) - M.deck(k.x - E, k.z)) / (2 * E), gz = (M.deck(k.x, k.z + E) - M.deck(k.x, k.z - E)) / (2 * E), sy = Math.sin(k.yaw), cy = Math.cos(k.yaw), up = Math.abs(a[21] - h) > .5, y = up ? far || !k.q ? a[21] : k.q.y + (a[21] - k.q.y) * .12 : h, rd = M.road(k.x, k.z);
  k.gradF = up ? 0 : sy * gx + cy * gz; k.gradL = up ? 0 : cy * gx - sy * gz; k.hit *= .9; k.air = up; const old = k.q?.T === T && !far ? k.q : null, q = race ? T.query(k.x, k.z, old) : { s: rd?.s ?? 0, lat: rd?.lat ?? 0, i: 0, tx: sy, tz: cy }; k.q = { ...q, T, y, grade: 0 };
  for (const w of k.w) { w.rot += k.u / k.spec.R * DT; w.surf = !rd || rd.d > 1 ? M.town(k.x, k.z) > .5 ? 1 : 2 : 0; }
}
// ---------- Blinker. sig: 1 links, -1 rechts, 2 Warnblinker, 0 aus. Nach dem Abbiegen geht er von selbst aus
const lit4 = () => performance.now() % 700 < 380; let sigWas = false;
function signal(s) { me.sig = me.sig === s ? 0 : s; me.turned = 0; }
function signalTick(k) { if (Math.abs(me.sig) !== 1) return; me.turned = (me.turned ?? 0) + k.r * DT * me.sig; if (me.turned > .6 && k.steer * me.sig < .02 && k.r * me.sig < .15) me.sig = 0; }
// ---------- Eingabe
const keys = {}; let steerX = 0, thr = 0, brk = 0, padPrev = [];
addEventListener('keydown', e => {
  if (state === 'menu' || e.ctrlKey || e.metaKey) return; if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code) && state === 'drive') e.preventDefault();
  if (!e.repeat) { if (overlay && (e.code === 'Escape' || e.code === 'KeyP')) resume(); else if (state === 'drive' && !overlay) act({ KeyQ: 'down', KeyE: 'up', KeyC: 'cam', KeyR: 'reset', KeyM: 'map', Enter: 'go', KeyF: 'go', Comma: 'left', Period: 'right', KeyH: 'hazard', Escape: 'pause', KeyP: 'pause' }[e.code]); else if (state === 'pause' && (e.code === 'Escape' || e.code === 'KeyP')) resume(); } keys[e.code] = true;
});
addEventListener('keyup', e => keys[e.code] = false); addEventListener('blur', () => { for (const k in keys) keys[k] = false; if (state === 'drive' && !together() && !window.__test && !BENCH) pause(); });
document.addEventListener('visibilitychange', () => document.hidden && state === 'drive' && !together() && !BENCH && pause());
function act(a) {
  if (a === 'down') me.car.shift(-1); if (a === 'up') me.car.shift(1); if (a === 'pause') pause(); if (a === 'left') signal(1); if (a === 'right') signal(-1); if (a === 'hazard') signal(2);
  if (a === 'cam') { set.cam = (set.cam + 1) % 3; store.set('set', set); camPos = null; }
  if (a === 'map' && OPEN && mode === 'roam') openMap(); if (a === 'go' && mode === 'roam' && roam.near) roam.near.site ? openShop(roam.near) : startEvent(roam.near);
  if (a === 'reset' && mode === 'roam') { roam.rescue(me.car); me.prev = null; me.marks = [0, 0, 0, 0]; steerX = 0; camPos = null; }
  else if (a === 'reset' && count <= 0) { me.valid = me.clean = false; put(me, me.car.q.s, 0); steerX = 0; say('Runde ungültig', 1.5); }
}
const gamepad = () => [...(navigator.getGamepads?.() ?? [])].find(g => g?.connected);
// Umsehen wie in Forza Horizon: Die Kamera kreist dorthin, wohin der rechte Stick zeigt. Rechts und links zur Seite, nach unten ganz nach hinten.
// Leicht gedrückt nur ein Stück, Loslassen führt zurück nach vorn. Stick gedrückt = sofort nach hinten.
const look = { yaw: 0, pitch: 0 };
// Achsen des rechten Sticks. Ohne Standardbelegung (Firefox, manche Controller am Mac) liegen sie je nach Hersteller anders
const rightStick = p => { const a = p.axes, [i, j] = p.mapping === 'standard' || a.length < 5 ? [2, 3] : /054c|sony|dual ?s|wireless controller/i.test(p.id) ? [2, 5] : [3, 4]; return [a[i] ?? 0, a[j] ?? 0]; };
function lookAround(dt) {
  const p = gamepad(), on = p && state !== 'menu' && !overlay, [x, y] = on ? rightStick(p) : [0, 0], r = Math.min(1, Math.hypot(x, y)), m = r < .15 ? 0 : ((r - .15) / .85) ** 1.3, back = on && p.mapping === 'standard' && p.buttons[11]?.pressed;
  // Stick nach oben bleibt vorn und hebt den Blick; zur Seite und nach unten zählt die Richtung des Sticks
  const ang = Math.atan2(-x, -y), to = back ? Math.PI : m ? ang * m : 0, up = back || !m ? 0 : Math.max(0, -y) * m * Math.max(0, Math.cos(ang));
  // Beim Kreisen über hinten den kurzen Weg nehmen statt einmal vorn herum
  let d = to - look.yaw; if (m > .8 && Math.abs(look.yaw) > 1.6) d = Math.atan2(Math.sin(d), Math.cos(d)); const f = 1 - Math.exp(-dt * (m || back ? 11 : 6)); look.yaw += d * f; look.pitch += (up - look.pitch) * f; if (Math.abs(look.yaw) > Math.PI + .3) look.yaw -= Math.sign(look.yaw) * 2 * Math.PI;
}
function input(dt) {
  if (overlay) { thr = 0; brk = .4; return { throttle: 0, brake: brk, steer: me.car.steer * .98, hold: true }; }
  const k = (...a) => a.some(c => keys[c]) ? 1 : 0, c = me.car, v = Math.abs(c.u); let st = k('KeyA', 'ArrowLeft') - k('KeyD', 'ArrowRight'), t = k('KeyW', 'ArrowUp'), b = k('KeyS', 'ArrowDown'), hand = k('Space'), analog = false;
  const p = gamepad();
  if (p) { const x = p.axes[0] ?? 0, B = i => p.buttons[i]?.value ?? 0; if (Math.abs(x) > .08) { st = -Math.sign(x) * ((Math.abs(x) - .08) / .92) ** 1.5; analog = true; } if (B(7) > .03) { t = B(7); thr = t; } if (B(6) > .03) { b = B(6); brk = b; } if (B(0) > .5) hand = 1; [[4, 'down'], [5, 'up'], [3, 'cam'], [1, 'reset'], [9, 'pause'], [8, 'map'], [12, 'go'], [13, 'hazard'], [14, 'left'], [15, 'right']].forEach(([i, a]) => { const d = B(i) > .5; if (d && !padPrev[i]) act(a); padPrev[i] = d; }); }
  const rate = analog ? 9 : st === 0 ? 5.5 : st * steerX < 0 ? 7 : 3.4 - Math.min(1.7, v * .035);
  steerX += clamp(st - steerX, -rate * dt, rate * dt); thr += clamp(t - thr, -9 * dt, 5 * dt); brk += clamp(b - brk, -10 * dt, 6 * dt);
  let steer = steerX * c.steerLimit(v); const beta = c.u > 6 ? Math.atan2(c.v, c.u) : 0; if (c.steerAid && Math.abs(beta) > .035) steer += (beta - Math.sign(beta) * .035) * .75;
  return { throttle: thr, brake: brk, steer: clamp(steer, -.6, .6), hand };
}
// ---------- Simulation
function tick() {
  wx.level = waterLevel(wx.type, clock);
  if (state === 'result') clock += DT;
  if (count > 0) { count -= DT; const n = Math.min(5, Math.floor(6 - count + 0)); const want = count <= 0 ? 0 : clamp(Math.floor((6.4 - count)), 0, 5); if (want !== lit) { lit = want; snd.beep(lit ? 520 : 1040, lit ? .18 : .6); world.lights.forEach((l, i) => l.material.color.set(count <= 0 ? 0x30ff60 : i < lit ? 0xff1a10 : 0x220505)); } if (count <= 0) say('Los!', 1.2); }
  else if (state === 'drive') clock += DT;
  const hold = count > 0;
  if (OPEN && mode !== 'roam') roam.life(DT, me.car, active.map(c => c.car));
  for (const c of active) {
    if (c.remote) { c.prev = [c.car.x, c.car.z, c.car.yaw, c.car.q?.y ?? 0]; remoteTick(c); continue; }
    const inp = c.me && !c.finish && !window.__auto ? input(DT) : (c.ai ?? c.auto).control(DT, c, active);
    if (c.finish) { inp.throttle = Math.min(inp.throttle, .35); if (c.car.u > 45) inp.brake = .25; }
    c.brake = inp.brake; c.prev = [c.car.x, c.car.z, c.car.yaw, c.car.q.y];
    if (hold) { c.car.rpm += ((1300 + inp.throttle * 4200) - c.car.rpm) * .06; c.car.thr = inp.throttle; c.ai?.waitOnGrid(); continue; }
    if (c.me) { const k = c.car; if (!c.finish) { c.top = Math.max(c.top, k.u * 3.6); if (k.off === 4 && clock > 0) c.clean = false; } }
    c.car.step(DT, inp); if (c.me) signalTick(c.car);
    if (mode === 'roam') { c.car.q = roam.step(c.car, DT, wx, roam.T, true); roam.play(DT, c.car); if (roam.fresh) { roam.fresh = false; if (roam.T) useRoute(roam.T); } continue; }
    const s = c.car.q.s, q = c.car.q = OPEN ? roam.step(c.car, DT, wx, T, c.me) : applyTrack(c.car, T, DT, wx); let d = q.s - s; if (d < -T.L / 2) d += T.L; else if (d > T.L / 2) d -= T.L; c.prog += d;
    if (c.car.off === 4 && !OPEN) { if (c.me && c.valid && c.lap > 0 && !c.finish) say(mode === 'time' ? 'Strecke verlassen, Runde ungültig' : 'Neben der Strecke', 1.8); c.valid = false; }
    if (c.prog > c.lap * T.L) line(c);
    if (c.ai && c.ai.stuck > 3.5) { put(c, q.s, 0); c.ai.stuck = 0; }
  }
  for (let i = 0; i < active.length; i++) for (let j = i + 1; j < active.length; j++) if (!(active[i].remote && active[j].remote)) collide(active[i].car, active[j].car);
  if (rec && me.lap > 0 && mode === 'time') { const t = clock - me.t0, c = me.car; if (t >= rec.g.length * .1) rec.g.push([c.x, c.z, c.yaw, c.q.y].map(v => +v.toFixed(2))); const n = Math.floor((me.prog - (me.lap - 1) * T.L) / 10); while (rec.s.length <= n) rec.s.push(+t.toFixed(3)); }
}
function line(c) {
  if (c.lap > 0) { const t = clock - c.t0; c.last = t; const ok = c.valid; if (ok && (!c.best || t < c.best)) c.best = t;
    if (c.me && mode === 'time' && ok && (!best || t < best.t)) { const old = best?.t; best = { t, g: rec.g, s: rec.s, car: set.car }; store.set(bestKey(), best); ghost.model(set.car); const r = career.record(TRACK.id, wx.type === 'dry' ? Math.max(0, medalT.findLastIndex(m => t <= m)) : 0); say(`Bestzeit ${fmt(t)}${old ? ` (−${(old - t).toFixed(3)})` : ''}${r.sum ? `. ${r.lines.map(l => l[0]).join(', ')}: +${ui.cr(r.sum)}` : ''}`, r.sum ? 5 : 3); } else if (c.me) say(ok ? fmt(t) : `${fmt(t)} ungültig`, 2.4); }
  c.lap++; c.t0 = mode === 'race' && c.lap === 1 ? 0 : clock; c.valid = true; if (c.me) rec = { g: [], s: [] };
  if (mode === 'race' && c.lap > laps && !c.finish) { c.finish = clock; if (c.me) { state = 'result'; settle(); showResult(); } }
}
// Abrechnung nach dem Zieleinlauf
let cupRes = null;
function settle() {
  const r = ranking(), diff = race ? race.diff : conf().diff, res = career.finish({ pos: r.indexOf(me) + 1, km: laps * T.L / 1000, laps, diff, weather: wx.type, track: TRACK.id, clean: me.clean, fastest: !!me.best && active.every(o => o === me || !o.best || o.best >= me.best), top: me.top });
  if (event) { const w = career.world.races, p = r.indexOf(me) + 1, old = w[event.id]; if (!old || p < old) w[event.id] = p; if (p === 1 && old !== 1) { const b = career.gain('Erster Sieg in diesem Rennen', 2500); res.lines.push(...b.lines); res.sum += b.sum; } career.commit(); }
  cupRes = !race && set.mode === 'cup' && career.cup ? career.cupRace(r.map(o => cars.indexOf(o))) : null; $('earn').innerHTML = ui.earnBox(res, cupRes, NAMES);
}
const NAMES = ['Du', ...RIVALS.map(r => r[0])];
const say = (t, s) => { msg = t; msgT = s; }, ranking = () => [...active].sort((a, b) => (a.finish ?? 1e9) - (b.finish ?? 1e9) || b.prog - a.prog);
// ---------- Darstellung
let camPos = null, camYaw = 0, camAx = 0, shake = 0; const V = new THREE.Vector3(), LK = new THREE.Vector3();
const lerpA = (a, b, f) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * f;
function draw(c, f, dt) {
  const k = c.car, p = c.prev ?? [k.x, k.z, k.yaw, k.q.y], x = p[0] + (k.x - p[0]) * f, z = p[1] + (k.z - p[1]) * f, yaw = p[2] + (k.yaw - p[2]) * f, y = p[3] + (k.q.y - p[3]) * f, r = c.view.root; c.pos = [x, y, z, yaw];
  r.position.set(x, y, z); r.rotation.set(-Math.atan(k.gradF), yaw, Math.atan(k.gradL), 'YXZ');
  const b = k.w.some(w => w.surf) && k.speed > 5 ? (Math.random() - .5) * .012 : 0; c.view.shell.rotation.set(k.pitch, 0, k.roll); c.view.shell.position.y = b - c.view.drop;
  k.w.forEach((w, i) => { const v = c.view.wheels[i]; v.st.rotation.y = i < 2 ? k.steer : 0; v.sp.rotation.x = w.rot; });
  c.view.blink(c.sig ?? 0, lit4()); for (const m of c.view.tailM) m.emissiveIntensity = c.brake > .05 ? 6 : clear() ? .5 : 2;
  if (!dt) return; const sy = Math.sin(yaw), cy = Math.cos(yaw), wet = wx.type === 'rain', sno = wx.type === 'snow';
  if (wet && k.speed > 12) for (let i = 2; i < 4; i++) { const w = k.w[i], n = dt * Math.min(1, k.speed / 45) * 34; if (Math.random() < n) fx.puff(x - sy * 2.1 + cy * w.y, y + .35, z - cy * 2.1 - sy * w.y, k.vx * .45, k.vz * .45, .1 + k.speed * .0016, 0, .8); }
  if (wet && k.speed > 5) k.w.forEach(w => { const p = c.remote ? T.puddleAt(k.q.s, k.q.lat + w.y, wx.level) : w.water; if (p > .4 && Math.random() < dt * 40) for (const s of [-1, 1]) fx.puff(x + sy * w.x + cy * w.y, y + .15, z + cy * w.x - sy * w.y, k.vx * .5 + cy * s * 4, k.vz * .5 - sy * s * 4, .34, 0, .5); });
  if (sno && k.speed > 8) for (let i = 2; i < 4; i++) if (Math.random() < dt * 26) { const w = k.w[i]; fx.puff(x - sy * 1.7 + cy * w.y, y + .2, z - cy * 1.7 - sy * w.y, k.vx * .35, k.vz * .35, .2, 0, .6); }
  k.w.forEach((w, i) => { const sl = k.speed > 3 ? (w.slip - 1.15) * Math.min(1, w.Fz / 2000) : 0, wx = x + sy * w.x + cy * w.y, wz = z + cy * w.x - sy * w.y, wy = y + k.gradF * w.x + k.gradL * w.y + .02;
    if (sno && c.me && k.speed > 1) c.marks[i] = fx.mark(c.marks[i], wx, wy, wz, cy, -sy, .3 + clamp(sl, 0, .3), 1.4); else if (sl > 0 && w.surf < 2 && !wet && !sno) { c.marks[i] = fx.mark(c.marks[i], wx, wy, wz, cy, -sy, clamp(sl * .8, .1, .55)); if (sl > .45 && Math.random() < dt * 26) fx.puff(wx, wy + .2, wz, k.vx * .25, k.vz * .25, clamp(sl * .2, .08, .32), 0); } else c.marks[i] = 0;
    if (w.surf === 2 && !wet && !sno && k.speed > 9 && Math.random() < dt * 20) fx.puff(wx, wy + .15, wz, k.vx * .35, k.vz * .35, .3, 1); });
}
function camera(dt) {
  lookAround(dt); const [x, y, z, yaw] = me.pos, k = me.car, v = k.speed, G = k.g ?? k.q; shake += (Math.min(1, k.hit * .08) - shake) * .2; let fov = 58;
  if (state === 'menu' || shop) { menuT += dt; const a = yaw + (shop?.id === 'race' ? 2.9 : 2.55) + Math.sin(menuT * .12) * .35, wide = innerWidth > 820, show = !shop && form.dataset.tab === 'garage' && innerWidth >= 1100, D = show ? Math.max(6.2, Math.min(10.5, 5200 / (innerWidth - 790))) : 6.2; cam.position.set(x + Math.sin(a + Math.PI) * D, y + 1.55 + (D - 6.2) * .2, z + Math.cos(a + Math.PI) * D); cam.lookAt(x, y + .75, z); if (wide) cam.setViewOffset(innerWidth, innerHeight, show ? -35 : -215, 0, innerWidth, innerHeight); else cam.clearViewOffset(); fov = 46; }
  else { cam.clearViewOffset(); const sy = Math.sin(yaw), cy = Math.cos(yaw);
    if (set.cam === 2) { cam.position.set(x + sy * .55, y + 1.2 + k.gradF * .55, z + cy * .55); const p = Math.atan(k.gradF) - k.pitch * .7; const ly = yaw + look.yaw, cl = Math.cos(look.yaw); LK.set(cam.position.x + Math.sin(ly) * 10, cam.position.y + p * 10 * cl - .35 + look.pitch * 6, cam.position.z + Math.cos(ly) * 10); cam.up.set(cy * Math.sin(-k.roll * .6), 1, -sy * Math.sin(-k.roll * .6)); cam.lookAt(LK); cam.up.set(0, 1, 0); fov = 66 + v * .3; }
    else { const fast = Math.min(1, v / 75), far = (set.cam ? 8.8 : 6.6) - fast * .9, hi = Math.max(.45, (set.cam ? 2.95 : 2.05) + fast * .25 - look.pitch * 1.6), dir = v > 4 && k.u > 0 ? lerpA(yaw, Math.atan2(k.vx, k.vz), .45) : yaw; if (!camPos) camYaw = dir; camYaw = lerpA(camYaw, dir, 1 - Math.exp(-dt * 7)); camAx += (clamp(k.ax * .03, -.2, .4) - camAx) * (1 - Math.exp(-dt * 2.5)); const d = far + camAx, ly = camYaw + look.yaw, ah = 6 * Math.max(0, 1 - Math.abs(look.yaw) / 1.2), g = clamp(G.grade, 0, .5) * (Math.sin(ly) * G.tx + Math.cos(ly) * G.tz); let ty = y + hi - g * d; if (OPEN) ty = Math.max(ty, M.land(x - Math.sin(ly) * d, z - Math.cos(ly) * d) + .7); camPos = camPos == null ? ty : camPos + (ty - camPos) * (1 - Math.exp(-dt * 14)); if (OPEN) camPos = Math.max(camPos, M.land(x - Math.sin(ly) * d, z - Math.cos(ly) * d) + .35); cam.position.set(x - Math.sin(ly) * d, camPos, z - Math.cos(ly) * d); cam.lookAt(LK.set(x + Math.sin(ly) * ah, y + 1.05 + g * ah + Math.max(0, look.pitch) * 1.5, z + Math.cos(ly) * ah)); fov = 58 + v * .42; }
    if (set.blur && v > 28) { const q = (Math.min(v, 130) - 28) / 50 * .022, n = performance.now() * .001; cam.position.y += Math.sin(n * 71) * q * .6 + Math.sin(n * 113) * q * .5; cam.position.x += Math.sin(n * 89) * q * .6; }
    if (shake > .02) { cam.position.x += (Math.random() - .5) * shake * .3; cam.position.y += (Math.random() - .5) * shake * .3; } }
  if (state !== 'menu' && !shop) fov = cam.fov + (Math.min(fov, 92) - cam.fov) * (1 - Math.exp(-dt * 6)); if (Math.abs(cam.fov - fov) > .02) { cam.fov = fov; cam.updateProjectionMatrix(); }
  me.view.root.visible = state === 'menu' || !!shop || set.cam !== 2;
  world.sky.position.copy(cam.position);
}
import { SUN } from './light.js';
const mapBg = document.createElement('canvas'), mc = $('map').getContext('2d'); mapBg.width = $('map').width = 1140; mapBg.height = $('map').height = 900; mc.scale(3, 3); /* scharf bis 250 % */ let mS, mX, mZ;
{ const x0 = Math.min(...T.x), x1 = Math.max(...T.x), z0 = Math.min(...T.z), z1 = Math.max(...T.z); mS = Math.min(350 / (x1 - x0), 270 / (z1 - z0)); mX = v => 190 - (v - (x0 + x1) / 2) * mS; mZ = v => 150 - (v - (z0 + z1) / 2) * mS; const g = mapBg.getContext('2d'); g.scale(3, 3); for (const [w, c] of [[15, '#14181ce0'], [6, '#fff']]) { g.beginPath(); for (let i = 0; i < T.N; i += 3) g.lineTo(mX(T.x[i]), mZ(T.z[i])); g.closePath(); g.lineWidth = w; g.strokeStyle = c; g.stroke(); } g.fillStyle = '#c9201a'; g.fillRect(mX(T.x[0]) - 3, mZ(T.z[0]) - 12, 6, 24); }
navi.spot = (x, z) => [mX(x), mZ(z)];
const revs = [...$('rev').children], tys = [...$('tyres').children], peds = [...document.querySelectorAll('#ped b')]; let hudT = 0;
function hud(dt) {
  const c = me.car, free = mode === 'roam'; msgT -= dt; const wrong = !free && c.speed > 6 && c.vx * c.q.tx + c.vz * c.q.tz < -4; $('msg').textContent = count > 0 ? '' : wrong ? 'Falsche Richtung' : msgT > 0 ? msg : mode === 'time' && !me.lap ? 'Einführungsrunde: Zeit läuft ab der Ziellinie' : '';
  $('gear').textContent = c.gear < 0 ? 'R' : c.gear; $('kmh').textContent = Math.round(Math.abs(c.u) * 3.6);
  const rpm = c.rpm / c.rl, f = (rpm - 3800) / 3900 * 16, fl = rpm > 7600 && performance.now() % 120 < 60; revs.forEach((r, i) => r.style.background = i < f ? fl ? '#fff' : i < 7 ? '#5fd07f' : i < 12 ? '#f3c417' : '#ff4a3d' : '');
  c.w.forEach((w, i) => { const s = c.speed > 2 ? w.slip : 0; tys[i].style.background = s > 1.6 ? '#ff4a3d' : s > .95 ? '#f3c417' : s > .55 ? '#5fd07f' : '#8b9299'; tys[i].style.transform = `scaleY(${clamp(.55 + w.Fz / 9000, .5, 1.15)})`; });
  peds[0].style.transform = `scaleX(${c.thr})`; peds[1].style.transform = `scaleX(${c.brk ?? 0})`;
  { const on = !!me.sig && lit4(); if (on !== sigWas) { sigWas = on; if (me.sig || !on) snd.click?.(on); } $('sigl').style.opacity = on && me.sig > 0 ? 1 : .0; $('sigr').style.opacity = on && (me.sig < 0 || me.sig === 2) ? 1 : 0; }
  if ((hudT -= dt) > 0) return; hudT = .06;
  if (free) { $('lapno').textContent = roam.place || 'Hochland'; $('cur').textContent = ui.cr(career.money); $('cur').className = ''; $('delta').hidden = $('board').hidden = true; mc.clearRect(0, 0, 380, 300); if (set.voice && roam.T) navi.voice(c, c.pace, set.vol / 100 * (snd.mix?.voice ?? 1), performance.now()); $('map').hidden = !set.navi; if (set.navi) roam.draw(mc, me, c.pace); return; }
  $('map').hidden = false; $('lapno').textContent = mode === 'race' ? `Runde ${clamp(me.lap, 1, laps)} von ${laps}` : me.lap ? `Runde ${me.lap}` : 'Einführungsrunde'; $('cur').textContent = me.lap ? fmt(clock - me.t0) : fmt(mode === 'race' ? clock : 0); $('cur').className = me.valid || mode === 'race' ? '' : 'bad'; $('last').textContent = fmt(me.last); $('best').textContent = fmt(mode === 'race' ? me.best : best?.t);
  const D = $('delta'), n = Math.floor((me.prog - (me.lap - 1) * T.L) / 10), ref = best?.s?.[n], show = mode === 'time' && me.lap > 0 && ref != null && n > 5; D.hidden = !show; if (show) { const d = rec.s[n] - ref; D.textContent = (d >= 0 ? '+' : '−') + Math.abs(d).toFixed(2); D.className = 'plate ' + (d >= 0 ? 'plus' : 'minus'); }
  $('board').hidden = mode !== 'race'; if (mode === 'race') { const r = ranking(); $('board').innerHTML = r.map((o, i) => { const d = (r[0].prog - o.prog) / Math.max(o.car.speed, 20); return `<li class="${o.me ? 'me' : ''}"><span>${i + 1}</span><span>${esc(o.name)}</span><span>${o.finish ? 'Ziel' : i && clock > 1 ? '+' + d.toFixed(1) : ''}</span></li>`; }).join(''); }
  mc.clearRect(0, 0, 380, 300); if (set.voice) navi.voice(c, c.pace, set.vol / 100 * gain(set.mix.voice), performance.now()); if (set.navi) return navi.draw(mc, me, active, c.pace, mapBg);
  mc.drawImage(mapBg, 0, 0, 380, 300); for (const o of [...active].reverse()) { mc.beginPath(); mc.arc(mX(o.car.x), mZ(o.car.z), o.me ? 11 : 8, 0, 7); mc.fillStyle = o.col; mc.fill(); mc.lineWidth = 3; mc.strokeStyle = o.me ? '#fff' : '#14181c'; mc.stroke(); }
}
function drawGhost() { const g = best?.g, t = clock - me.t0; ghost.visible = state !== 'menu' && mode === 'time' && !!g && me.lap > 0 && t / .1 < g.length - 1; if (!ghost.visible) return; const i = Math.floor(t / .1), f = t / .1 - i, a = g[i], b = g[i + 1]; ghost.position.set(a[0] + (b[0] - a[0]) * f, a[3] + (b[3] - a[3]) * f, a[1] + (b[1] - a[1]) * f); ghost.rotation.y = lerpA(a[2], b[2], f); }
// ---------- Menü
const form = $('menu'); $('cars').innerHTML = ui.carTabs(career); $('tracks').innerHTML = ui.trackCards();  $('sub').textContent = `${TRACK.name}: ${TRACK.text}`;
for (const w of ['dry', 'rain', 'snow']) $('w-' + w).parentElement.hidden = !TRACK.weather.includes(w); if (!TRACK.weather.includes(set.weather)) set.weather = 'dry';
// Reiter; der offene bleibt beim Streckenwechsel erhalten
const tabs = [...document.querySelectorAll('#tabs button')], openTab = t => { form.dataset.tab = t; for (const b of tabs) b.setAttribute('aria-selected', b.dataset.tab === t); for (const s of document.querySelectorAll('[data-p]')) s.hidden = s.dataset.p !== t; try { sessionStorage.setItem('hochwald.tab', t); } catch { } if (t !== 'garage' && view && view !== set.car) { $('k-' + set.car).checked = true; sync(); } };
for (const b of tabs) b.onclick = () => { openTab(b.dataset.tab); form.scrollTop = 0; };
// Eine andere Strecke heißt: Welt neu bauen, also Seite neu laden
function goTrack(id) { if (OPEN && id !== WORLD.id && mode === 'roam' && state !== 'menu') roam.save(me.car); set.track = id === WORLD.id ? id : cleanTrack(id); id = set.track; store.set('set', set); const l = document.createElement('div'); l.id = 'load'; l.textContent = `${id === WORLD.id ? WORLD.name : trackById(id).name} wird gebaut …`; document.body.append(l); setTimeout(() => location.reload(), 30); }
// Wertetabelle: gemessen mit der Fahrphysik (tools/carstats.mjs). Der Balken vergleicht mit den anderen Autos, voll ist der Bestwert
const de = (v, n) => v.toLocaleString('de-DE', { minimumFractionDigits: n, maximumFractionDigits: n }), ROWS = [['Beschleunigung 0–100', 't100', 's', 1, -1], ['Durchzug 0–200', 't200', 's', 1, -1], ['Topspeed', 'vmax', 'km/h', 0, 1], ['Bremsweg 200–0', 'brake', 'm', 0, -1], ['Handling, Einlenken', 'turn', 's', 2, -1], ['Kurvenhalt 100 km/h', 'g100', 'g', 2, 1], ['Kurvenhalt 200 km/h', 'g200', 'g', 2, 1], ['Halt im Gras', 'off', '%', 0, 1], ['Leistung', 'ps', 'PS', 0, 1], ['Drehmoment', 'nm', 'Nm', 0, 1], ['Gewicht', 'kg', 'kg', 0, -1]];
const statKey = id => id === 'lambo' && carById(id).variant !== 'schwarz' ? `lambo_${carById(id).variant}` : id, stat = (id, k) => k === 'off' ? carById(id).spec.offroad * 100 : STATS[statKey(id)][k];
const tuned = {}, upStats = id => { const u = career.ups[id]; if (!UPS.some(o => u[o.id])) return null; return tuned[statKey(id) + UPS.map(o => u[o.id]).join('')] ??= measure(tune(carById(id).spec, u)); };
function showCar(id) {
  const c = carById(id); $('carname').textContent = c.name; $('carinfo').textContent = `${c.engine}, Rennversion`; $('carcredit').hidden = !MODELS[id]; $('carcredit').innerHTML = MODELS[id]?.credit ?? ''; $('carplus').textContent = (id === 'lambo' && VARIANTS[c.variant].plus) || c.plus; $('carminus').textContent = c.minus;
  $('carstats').innerHTML = statRows(id);
  $('variants').innerHTML = id === 'lambo' ? Object.entries(VARIANTS).map(([k, v]) => `<button type="button" class="alt" data-var="${k}" aria-pressed="${k === c.variant}"><i style="background:${v.lack.c}"></i>${v.name}<small>${v.text}</small></button>`).join('') : '';
}
// Lackierung des Aventador: sie bestimmt Farbe und Fahrwerte, eigener Lack wird dabei ersetzt
$('variants').onclick = e => { const v = e.target.closest('[data-var]')?.dataset.var; if (!v) return; set.variant = v; store.set('set', set); setVariant(v); if (career.paint.lambo) { delete career.paint.lambo; career.commit(); } showCar('lambo'); if (view === 'lambo') { setCar(me, 'lambo'); paintMe('lambo'); } $('variants').querySelector(`[data-var=${v}]`)?.focus(); };
function statRows(id) {
  const up = upStats(id); return ROWS.map(([label, k, unit, n, dir]) => { const all = shownCars(o => o === id || career.has(o)).map(o => stat(o.id, k)), v0 = stat(id, k), v = up?.[k] ?? v0, lo = Math.min(...all), hi = Math.max(...all), q = hi === lo ? 1 : dir > 0 ? (v - lo) / (hi - lo) : (hi - v) / (hi - lo); return `<tr${q >= 1 ? ' class="top"' : ''}><th scope="row">${label}</th><td><i style="width:${22 + 78 * clamp(q, 0, 1)}%"></i></td><td${v !== v0 ? ' class="better"' : ''}>${de(v, n)} ${unit}</td></tr>`; }).join('') + `<tr><th scope="row">Runde Hochwaldring, Serie</th><td colspan="2">${fmt(STATS[statKey(id)].lap).slice(0, -2)}</td></tr>`;
}
for (const n of ['mode', 'car', 'level', 'laps', 'color', 'weather', 'gfx', 'netkind']) { const e = [...form.elements].find(x => x.name === n && x.value === String(set[n])); if (e) e.checked = true; } for (const n of ['abs', 'tc', 'auto', 'steerAid', 'esp', 'blur', 'mir', 'fps', 'navi', 'line', 'voice']) $(n).checked = set[n]; $('nm').value = set.name; $('fill').checked = set.fill;
const showMix = mixer(set, snd, () => store.set('set', set), v => navi.speak('Rechts, mittel', v));
function sync() { const d = new FormData(form); set.mode = d.get('mode'); { const id = cleanCar(d.get('car')); if (career.has(id)) { set.car = id; } if (id !== view) { view = id; showCar(id); if (state === 'menu' && !race) setCar(me, id); } } set.level = d.get('level'); set.laps = d.get('laps'); set.weather = cleanWeather(d.get('weather')); set.gfx = d.get('gfx') ?? '2'; applyTier(+set.gfx); set.netkind = d.get('netkind') ?? 'race'; if (net?.isHost && party()) net.weather(set.weather); if (state === 'menu' && !race) applyWeather(party() ? net.wx : conf().weather); set.color = +d.get('color') || 0; for (const n of ['abs', 'tc', 'auto', 'steerAid', 'esp', 'blur', 'mir', 'fps', 'navi', 'line', 'voice']) set[n] = $(n).checked; showMix(); store.set('set', set); set.name = $('nm').value.trim(); set.fill = $('fill').checked; store.set('set', set); const on = set.mode === 'online', free = net ? OPEN : set.netkind === 'world', own = career.paint[id0()]; $('ownlack').hidden = !own; if (own) $('ownlack').lastElementChild.style.background = own.c; net?.setCar(set.car, ownLack()); $('nhost').textContent = free ? 'Offene Welt eröffnen' : 'Rennen eröffnen'; $('raceopt').style.display = set.mode === 'race' || set.mode === 'roam' || (set.mode === 'cup' && !career.cup) || (on && net?.isHost && !free) ? 'grid' : 'none'; $('lapopt').hidden = $('trackopt').hidden = set.mode === 'cup' || set.mode === 'roam' || on && free; $('roamopt').hidden = set.mode !== 'roam'; $('trackopt').disabled = !!net; $('cupopt').hidden = set.mode !== 'cup'; $('timeopt').hidden = set.mode !== 'time'; $('wxopt').hidden = set.mode === 'cup' || (on && !net?.isHost); $('net').hidden = !on; $('start').hidden = on; $('timeopt').textContent = best ? `Deine Bestzeit: ${fmt(best.t)}${best.g ? '. Dein Geist fährt mit.' : ''}` : 'Fliegender Start. Deine beste Runde fährt danach als Geist mit.'; paintMe(id0()); status(); }
const id0 = () => view ?? set.car;
// Geld, Level, Kauf, Upgrades, Aufgaben und Meisterschaft anzeigen
function status() {
  const id = view ?? set.car, cup = career.cup; $('purse').innerHTML = ui.purse(career); $('buy').innerHTML = ui.buyBox(career, id); $('mycar').innerHTML = ui.myCar(set.car); $('ups').innerHTML = ui.upBox(career, id); $('career').innerHTML = ui.careerBox(career, medalT, fmt); $('cupopt').innerHTML = ui.cupBox(career, NAMES, RANKS);
  for (const c of CARS) { $('lk-' + c.id).textContent = ui.carNote(career, c.id); if (c.secret) $('tab-' + c.id).hidden = !career.has(c.id); } $('codebox').hidden = CARS.every(c => !c.secret || career.has(c.id));
  $('start').textContent = set.mode === 'roam' ? OPEN ? 'Losfahren' : 'Offene Welt laden' : OPEN && set.mode !== 'cup' ? `Weiter: ${trackById(set.last).name}` : set.mode === 'cup' ? !cup ? 'Meisterschaft starten' : TRACKS[cup.round] === TRACK ? `Rennen ${cup.round + 1} starten` : `Weiter: ${TRACKS[cup.round].name}` : career.has(id) ? 'Losfahren' : `Losfahren mit ${carById(set.car).short}`;
}
$('mycar').onclick = () => { openTab('garage'); form.scrollTop = 0; $('k-' + set.car).focus(); };
$('buy').onclick = e => { if (e.target.id !== 'buycar' || !career.buy(view)) return; snd.start(); snd.pop?.(.6); sync(); $('start').focus(); };
// Geheimcode in der Garage
function redeem() { const old = career.money, id = career.redeem($('code').value); $('codemsg').textContent = id ? `${carById(id).name} freigeschaltet!${career.money > old ? ' Dazu gibt es 1.000.000 CR.' : ''}` : 'Dieser Code stimmt nicht.'; if (!id) return $('code').select(); $('code').value = ''; $('k-' + id).checked = true; sync(); snd.start(); snd.pop?.(1); $('start').focus(); }
$('codego').onclick = redeem; $('code').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); redeem(); } }); for (const n of ['input', 'change']) $('code').addEventListener(n, e => e.stopPropagation());
$('ups').onclick = e => { const u = e.target.dataset?.up; if (!u || !career.upgrade(view, u)) return; showCar(view); setCar(me, view); status(); $('ups').querySelector(`[data-up=${u}]`)?.focus(); };
$('cupopt').onclick = e => { if (e.target.id !== 'cupstop') return; career.cup = null; career.commit(); sync(); };
$('tracks').addEventListener('change', e => { e.stopPropagation(); if (!net && e.target.value !== TRACK.id) goTrack(e.target.value); });
form.addEventListener('input', () => { const m = set.mode; sync(); if (OPEN && m !== set.mode) return; if (m !== set.mode) { if (net) leaveNet(); setup(); } }); form.addEventListener('submit', e => { e.preventDefault(); if (set.mode !== 'online') begin(); else if (!net) cleanCode($('ncode').value) ? $('njoin').click() : $('nhost').click(); });
const show = s => { state = s; if (s !== 'drive') navi.quiet(); $('phud').hidden = s === 'result'; $('fpsrow').hidden = !set.fps; hudSize(); $('menu').hidden = s !== 'menu'; $('hud').hidden = s === 'menu' || s === 'result'; $('hud').classList.toggle('roam', mode === 'roam'); $('pause').hidden = s !== 'pause' && s !== 'result'; };
function begin() { sync(); if (party() && !race) { setup(); show('drive'); snd.start(); document.activeElement?.blur(); last = performance.now(); return; } if (set.mode === 'roam' && !OPEN) return goTrack(WORLD.id); if (OPEN && !event && set.mode !== 'roam' && set.mode !== 'cup') return goTrack(set.last); if (set.mode === 'cup' && !race) { if (!career.cup) career.startCup(+set.level); const t = TRACKS[career.cup.round]; if (t !== TRACK) return goTrack(t.id); } if (view !== set.car) { $('k-' + set.car).checked = true; sync(); } $('earn').innerHTML = ''; setup(); world.lights.forEach(l => l.material.color.set(0x220505)); show('drive'); snd.start(); document.activeElement?.blur(); last = performance.now(); }
function pause() { if (state !== 'drive') return; const free = mode === 'roam'; $('openmap').hidden = !free; if (free) roam.save(me.car); if (together()) { overlay = true; $('pause').hidden = false; } else show('pause'); $('restart').hidden = together() || free; $('restart').disabled = false; $('restart').textContent = 'Neu starten'; $('tomenu').textContent = race && event && net?.isHost ? 'Rennen für alle beenden' : race || event ? 'Rennen verlassen' : party() ? 'Zur Lobby' : 'Zum Menü'; $('ptitle').textContent = 'Pause'; $('result').textContent = $('earn').textContent = ''; $('tomenu').disabled = false; $('resume').hidden = false; $('resume').focus(); }
function backToWorld() { race = null; overlay = false; endEvent(); show('drive'); last = performance.now(); document.activeElement?.blur(); }
function resume() { overlay = false; shop = null; $('shop').hidden = true; show('drive'); last = performance.now(); document.activeElement?.blur(); }
function toMenu() { if (event && race && net) { if (net.isHost) return net.lobby(); net.quit(); return backToWorld(); } if (party()) { roam.save(me.car); overlay = false; show('menu'); openTab('race'); return lobbyUi(); } if (event) { endEvent(); show('drive'); last = performance.now(); document.activeElement?.blur(); return; } if (net) leaveNet(); race = null; overlay = false; show('menu'); sync(); setup(); }
let resT = 0; function showResult() { show('result'); $('openmap').hidden = true; overlay = false; $('resume').hidden = true; $('restart').hidden = (!!race && (!net.isHost || !!event)) || !!cupRes?.done; $('restart').textContent = race ? 'Zur Lobby' : cupRes ? 'Nächstes Rennen' : 'Noch einmal'; $('tomenu').textContent = race && event && net.isHost ? 'Alle zurück in die Welt' : race && !event ? 'Rennen verlassen' : event ? 'Zurück in die Welt' : 'Zum Menü'; $('tomenu').disabled = false; tableRes(); ($('restart').hidden ? $('tomenu') : $('restart')).focus(); }
function tableRes() { const r = ranking(), p = r.indexOf(me) + 1; $('ptitle').textContent = p === 1 ? 'Sieg!' : `Platz ${p}`; $('result').innerHTML = `<table><tr><th></th><th>Fahrer</th><th>Zeit</th><th>Beste Runde</th></tr>${r.map((o, i) => `<tr class="${o.me ? 'me' : ''}"><td>${i + 1}</td><td>${esc(o.name)}</td><td>${o.finish ? i ? '+' + (o.finish - r[0].finish).toFixed(2) : fmt(o.finish) : 'fährt'}</td><td>${fmt(o.best)}</td></tr>`).join('')}</table>${race && !event && !net.isHost ? '<p>Der Gastgeber öffnet danach die Lobby für das nächste Rennen.</p>' : ''}`; if (race) (event && net.isHost ? $('tomenu') : $('restart')).disabled = active.some(c => c.human && !c.finish) && clock - me.finish < 60; }
$('resume').onclick = resume; $('restart').onclick = () => race ? net.lobby() : begin(); $('tomenu').onclick = toMenu;
// ---------- Online-Lobby
function leaveNet() { net?.leave(); net = null; race = null; crew(); lobbyUi(); }
function lobbyUi() {
  $('netform').hidden = !!net?.players.length; $('lobby').hidden = !net?.players.length; $('nhost').disabled = $('njoin').disabled = !!net; if (!net?.players.length) return sync();
  $('lcode').textContent = net.code; $('llink').value = location.href.split('#')[0] + '#r-' + net.code; $('fillrow').hidden = !net.isHost; $('lstart').hidden = !net.isHost && !OPEN; $('lstart').textContent = OPEN ? 'Losfahren' : 'Rennen starten'; $('lwait').textContent = OPEN ? 'Jeder fährt los, wann er will. Verkehr und Fußgänger sieht jeder für sich. Rennen starten für alle gemeinsam.' : net.isHost ? '' : net.racing ? 'Es läuft gerade ein Rennen. Du bist beim nächsten dabei.' : 'Warte auf den Start durch den Gastgeber.';
  $('plist').replaceChildren(...net.players.map(p => { const li = document.createElement('li'), i = document.createElement('i'); i.style.background = lackOf(p)[0]; li.append(i, p.name + ', ' + carById(p.car).short + (p.id === net.id ? ' (du)' : '') + (p.id === 0 ? ', Gastgeber' : '')); return li; })); sync();
}
async function connect(code) {
  if (net) return; sync(); if (!code && (set.netkind === 'world') !== OPEN) { try { sessionStorage.setItem('hochwald.host', '1'); } catch { } return goTrack(OPEN ? set.last : WORLD.id); } $('nerr').textContent = code ? 'Verbinde …' : 'Öffne Rennen …';
  const n = net = new Net({ track: id => { try { sessionStorage.setItem('hochwald.rejoin', n.code); } catch { } n.leave(); net = null; goTrack(id); }, roster: () => { if (n !== net) return; $('nerr').textContent = ''; if (party() && !race) { if (wx.type !== n.wx) applyWeather(n.wx); if (mode === 'roam') { me.nid = n.id; roam.slot = n.id; roam.time ??= () => n.now() / 1000 % 34000; } crew(); } lobbyUi(); }, state: receive,
    ask: (m, p) => { if (n !== net || n.racing || !OPEN || !EVENTS.some(e => e.id === m.ev)) return; if (p) say(`${p.name} startet ein Rennen`, 3); n.start({ t0: n.now() + 6500, weather: n.wx, laps: m.laps, diff: m.diff, ev: m.ev, grid: grid() }); },
    start: m => { if (n !== net) return; if (OPEN) return joinEvent(m); race = m; begin(); }, lobby: () => { if (OPEN) return void (race && backToWorld()); race = null; overlay = false; show('menu'); setup(); lobbyUi(); },
    left: id => { const c = race && active.find(o => o.human && o.remote && o.nid === id); if (!c || c.finish) return; c.view.root.visible = false; active = active.filter(o => o !== c); say(`${c.name} ist raus`, 2.5); },
    end: t => { if (n !== net) return; const ev = event; net = null; race = null; overlay = false; if (ev) { const p = T.at(0); event = null; career.world.pos = [p.x, p.z, p.yaw]; } show('menu'); setup(); openTab('race'); lobbyUi(); $('nerr').textContent = t; } });
  lobbyUi();
  try { await (code ? n.join(code, set.name, set.color, set.car, ownLack()) : n.host(set.name, set.color, set.car, ownLack())); n.wx = n.isHost ? wx.type : n.wx; } catch (e) { if (n === net && !n.dead) { leaveNet(); $('nerr').textContent = Net.text(e); } }
}
$('nhost').onclick = () => connect(); $('njoin').onclick = () => { const c = cleanCode($('ncode').value); if (c.length === 5) connect(c); else $('nerr').textContent = 'Der Code hat 5 Zeichen.'; };
$('lleave').onclick = () => { leaveNet(); setup(); }; $('lcopy').onclick = async () => { try { await navigator.clipboard.writeText($('llink').value); $('lcopy').textContent = 'Kopiert'; setTimeout(() => $('lcopy').textContent = 'Link kopieren', 1500); } catch { $('llink').select(); } };
const grid = () => { const h = net.players.map(p => ({ id: p.id, ai: 0, name: p.name, color: p.color, car: p.car, paint: p.paint })); for (let i = h.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[h[i], h[j]] = [h[j], h[i]]; }
  const ai = set.fill ? [5, 4, 3, 2, 1].slice(0, 6 - h.length).map(i => ({ id: 0, ai: i, name: '', color: 0 })) : []; return [...ai, ...h]; };
$('lstart').onclick = () => { if (OPEN && net) return begin(); if (!net?.isHost) return; sync(); net.start({ t0: net.now() + 6500, weather: set.weather, laps: +set.laps, diff: +set.level, grid: grid() }); };
const invite = () => { const m = /^#r-([A-Za-z0-9]{5})$/.exec(location.hash); if (!m || net) return; openTab('race'); $('m-online').checked = true; $('ncode').value = m[1].toUpperCase(); sync(); $('nerr').textContent = 'Einladung erkannt: Namen eingeben und beitreten.'; $('nm').focus(); };
addEventListener('hashchange', invite);
// ---------- Große Karte der offenen Welt: Ziel setzen, Schnellreise. Maus, Tastatur und Controller
const bm = $('bigmap'), bc = $('bigc'); let items = [], gb = [];
function listMap() { const g = [['', PLACES], ['Werkstätten und Racing-Center', SITES], ['Rennen', EVENTS], ['Mitspieler', (roam.crew ?? []).map(c => ({ id: 'm-' + c.nid, mate: true, name: c.name, x: c.car.x, z: c.car.z }))]]; items = g.flatMap(q => q[1]); let n = 0; $('worldlist').innerHTML = g.map(([t, l]) => l.length ? (t ? `<h2>${t}</h2>` : '') + l.map(p => `<button type="button" data-g="${n++}">${esc(p.name)}</button>`).join('') : '').join(''); gb = [...$('worldlist').querySelectorAll('button')]; }
function openMap() { if (state !== 'drive' && state !== 'pause') return; roam.save(me.car); listMap(); if (party()) overlay = true; else show('pause'); $('pause').hidden = true; bm.hidden = false; $('hud').hidden = true; bc.width = bc.height = Math.min(1600, Math.round(Math.min(innerHeight, innerWidth) * Math.min(2, devicePixelRatio))); roam.bg = null; const w = career.world; $('worldsum').textContent = `${w.places.length} von ${PLACES.length} Orten, ${w.boards.length} von ${roam.boards.length} Tafeln, ${Object.values(w.cams).reduce((a, b) => a + b, 0) + Object.values(w.jumps).reduce((a, b) => a + b, 0)} von ${3 * (roam.cams.length + roam.jumps.length)} Sternen`; choose(roam.dest ?? items[0]); }
function choose(p) { bigSel = p; roam.big(bc, me.car, p); gb.forEach((b, i) => b.setAttribute('aria-pressed', items[i] === p)); gb[items.indexOf(p)]?.scrollIntoView({ block: 'nearest' }); const ev = EVENTS.includes(p), best = career.world.races[p.id], seen = ev || p.site || p.mate || career.world.places.includes(p.id); $('bigname').textContent = p.name; $('biginfo').textContent = ev ? `${p.km.toFixed(1).replace('.', ',')} km, ${p.laps} ${p.laps > 1 ? 'Runden' : 'Runde'}. ${best ? `Bester Platz: ${best}` : 'Noch nicht gefahren'}` : p.site ? p.text : p.mate ? 'Fährt mit dir durch die Welt' : seen ? 'Entdeckt' : p.id.startsWith('n-') ? 'Punkt auf der Karte' : 'Noch nicht entdeckt. Schnellreise erst nach dem ersten Besuch.'; $('biggo').textContent = roam.dest === p ? 'Ziel löschen' : 'Route setzen'; $('bigfly').hidden = !seen; }
function closeMap() { bm.hidden = true; resume(); }
function mapGo() { if (roam.dest === bigSel) roam.target(me.car, null); else guideTo(bigSel); closeMap(); }
function mapFly() { if ($('bigfly').hidden) return; roam.target(me.car, null); roam.goto(me.car, bigSel); me.prev = null; me.marks = [0, 0, 0, 0]; camPos = null; draw(me, 1, 0); cam.position.set(...me.pos.slice(0, 3)); plantAll = true; closeMap(); }
$('worldlist').onclick = e => { const i = gb.indexOf(e.target.closest('button')); if (i >= 0) choose(items[i]); }; bc.onclick = e => { const r = bc.getBoundingClientRect(), k = bc.width / r.width, p = roam.pick(bc.width, (e.clientX - r.left) * k, (e.clientY - r.top) * k); if (p) choose(p); };
$('biggo').onclick = mapGo; $('bigfly').onclick = mapFly; $('bigclose').onclick = closeMap; $('openmap').onclick = openMap;
addEventListener('keydown', e => { if (bm.hidden) return; const i = items.indexOf(bigSel), n = items.length, f = { ArrowDown: () => choose(items[(i + 1) % n]), ArrowUp: () => choose(items[(i - 1 + n) % n]), KeyM: closeMap, Escape: closeMap }[e.code]; if (f) { e.preventDefault(); e.stopImmediatePropagation(); f(); } }, true);
let bigPrev = null; function padMap() { if (bm.hidden) { bigPrev = null; return; } const p = gamepad(); if (!p) return; const d = [0, 1, 2, 8, 12, 13].map(i => p.buttons[i]?.pressed); if (bigPrev) d.forEach((v, k) => { if (!v || bigPrev[k] || bm.hidden) return; const i = items.indexOf(bigSel), n = items.length; [mapGo, closeMap, mapFly, closeMap, () => choose(items[(i - 1 + n) % n]), () => choose(items[(i + 1) % n])][k](); }); bigPrev = d; if (bm.hidden) for (const k of [0, 1, 2, 8, 12, 13]) padPrev[k] = true; }
// ---------- Racing-Center, Tuner, Lackierwerkstatt
const sh = $('shop'), HUES = ['#c9201a', '#e8641b', '#f3c417', '#8bbf1f', '#1f7a4d', '#17a3a8', '#4db4ff', '#17508f', '#2a2f6b', '#6d2b7d', '#d4148c', '#ff9ac8', '#f2f2ee', '#c3c8cc', '#6f767c', '#2a2d31', '#0c0d0f', '#6a4a2a', '#c8a24a', '#4a5a34']; let draft = null, pickEv = EVENTS[0], pickLaps = 0;
const seg = (name, l, v) => `<div class="seg">${l.map(([k, t]) => `<label><input type="radio" name="${name}" value="${k}"${String(k) === String(v) ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div>`, loops = ev => ev.via[0] === ev.via.at(-1);
function openShop(p) {
  if (state !== 'drive' || mode !== 'roam') return; roam.save(me.car); me.car.vx = me.car.vz = me.car.r = 0; if (party()) overlay = true; else show('pause'); $('pause').hidden = true; $('hud').hidden = true; shop = p; view = set.car; draft = { ...firstLack(set.car) }; pickLaps = 0; sh.hidden = false; shopUi(); sh.scrollTop = 0; camPos = null; sh.querySelector('input:checked,button:not(:disabled)')?.focus();
}
function closeShop() { set.car = career.has(view) ? view : set.car; view = set.car; $('k-' + set.car).checked = true; setCar(me, set.car); paintMe(); fresh(); sync(); resume(); }
function shopUi() {
  const own = CARS.filter(c => career.has(c.id)), money = `<div class="purse">${ui.purse(career)}</div>`, cars = l => `<fieldset><legend>Auto</legend>${seg('scar', l.map(c => [c.id, c.short]), view)}</fieldset>`; let h = '';
  if (shop.id === 'tuner') h = money + cars(shownCars(o => career.has(o))) + `<b class="big">${carById(view).name}</b>` + ui.buyBox(career, view).replace('id="buycar"', 'data-buy="1"') + ui.upBox(career, view) + `<h2>Werte</h2><table class="stats">${statRows(view)}</table>`;
  if (shop.id === 'paint') h = money + (own.length > 1 ? cars(own) : '') + `<fieldset><legend>Farbe</legend><div class="sw many">${HUES.map(c => `<label title="${c}"><input type="radio" name="lc" value="${c}" aria-label="Farbe ${c}"${c === draft.c ? ' checked' : ''}><i style="background:${c}"></i></label>`).join('')}</div><label class="mix">Freie Farbe <input type="color" data-free="c" value="${draft.c}"></label></fieldset><fieldset><legend>Zierstreifen und Bremssättel</legend><div class="sw many">${HUES.map(c => `<label title="${c}"><input type="radio" name="la" value="${c}" aria-label="Zweitfarbe ${c}"${c === draft.a ? ' checked' : ''}><i style="background:${c}"></i></label>`).join('')}</div><label class="mix">Freie Farbe <input type="color" data-free="a" value="${draft.a}"></label></fieldset><fieldset><legend>Oberfläche</legend>${seg('lf', FINISH.map((f, i) => [i, f[0]]), draft.f)}</fieldset><button class="go" type="button" data-lack="1"${career.money < LACK ? ' disabled' : ''}>Lackieren für ${ui.cr(LACK)}</button>${career.money < LACK ? `<p class="fine">Dir fehlen noch ${ui.cr(LACK - career.money)}.</p>` : ''}`;
  if (shop.id === 'race') { const n = pickLaps || pickEv.laps; h = `<fieldset><legend>Rennen in der offenen Welt</legend><div class="evs">${EVENTS.map(e => `<label><input type="radio" name="sev" value="${e.id}"${e === pickEv ? ' checked' : ''}><span><b>${e.name}</b><small>${e.km.toFixed(1).replace('.', ',')} km je Runde${career.world.races[e.id] ? `, bester Platz: ${career.world.races[e.id]}` : ', noch nicht gefahren'}</small></span></label>`).join('')}</div></fieldset><fieldset><legend>Runden</legend>${seg('slaps', [1, 2, 3, 5].map(v => [v, v]), n)}</fieldset><fieldset><legend>Gegner</legend><div class="lvw">${seg('sdiff', RANKS.map((d, i) => [i, d]), set.level)}</div></fieldset>${party() ? '<p class="fine">Alle Mitspieler starten gemeinsam mit Serienautos.</p>' : `<fieldset><legend>Wetter</legend>${seg('swx', [['dry', 'Sonne'], ['rain', 'Regen'], ['snow', 'Schnee']], set.weather)}</fieldset>`}<button class="go" type="button" data-start="1">Rennen starten</button>${party() ? '' : `<h2>Rundkurse</h2><p class="fine">Die Strecke lädt neu, danach startest du dort im Menü.</p>${TRACKS.map(t => `<button class="alt" type="button" data-track="${t.id}">${t.name}, ${t.km.toLocaleString('de-DE')} km</button>`).join('')}`}`; }
  sh.innerHTML = `<h1>${shop.name}</h1><p>${shop.text}</p>${h}<button class="alt" type="button" data-close="1">Zurück auf die Straße</button>`;
}
const reShop = q => { const y = sh.scrollTop; shopUi(); sh.scrollTop = y; (sh.querySelector(q) ?? sh.querySelector('[data-close]')).focus({ preventScroll: true }); };
sh.addEventListener('input', e => { const t = e.target, v = t.value; if (t.name === 'scar') { view = v; setCar(me, v); if (shop.id === 'paint') { draft = { ...firstLack(v) }; paintCar(me, draft.c, draft.a, draft.f); } else paintMe(v); reShop(`[name=scar][value=${v}]`); } if (t.name === 'lc') draft.c = v; if (t.name === 'la') draft.a = v; if (t.name === 'lf') draft.f = +v; if (t.dataset.free) draft[t.dataset.free] = v; if (shop.id === 'paint') paintCar(me, draft.c, draft.a, draft.f); if (t.name === 'sev') { pickEv = EVENTS.find(q => q.id === v); pickLaps = 0; reShop(`[name=sev][value=${v}]`); } if (t.name === 'slaps') pickLaps = +v; if (t.name === 'sdiff') { $('d-' + v).checked = true; sync(); } if (t.name === 'swx') { $('w-' + v).checked = true; set.weather = v; sync(); } });
sh.addEventListener('click', e => { const d = e.target.closest('button')?.dataset; if (!d) return; if (d.close) return closeShop(); if (d.up && career.upgrade(view, d.up)) { setCar(me, view); snd.pop?.(.4); reShop(`[data-up=${d.up}]`); } if (d.buy && career.buy(view)) { set.car = view; setCar(me, view); snd.pop?.(.6); reShop('[name=scar]:checked'); }
  if (d.lack && career.lacquer(view, draft)) { set.car = view; set.color = 6; $('ownlack').hidden = false; $('c-6').checked = true; store.set('set', set); snd.burst?.(5200, 2600, .5, .5, {}); closeShop(); say('Frisch lackiert', 2.5); } if (d.start) { const ev = pickEv, laps = pickLaps || ev.laps, from = { x: shop.x, z: shop.z, yaw: shop.yaw }; closeShop(); startEvent(ev, { laps, from }); } if (d.track) { closeShop(); set.mode = 'race'; set.last = d.track; goTrack(d.track); } });
addEventListener('keydown', e => { if (shop && e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); closeShop(); } }, true);
// Menüs mit dem Controller: Steuerkreuz oder linker Stick wählt, A bestätigt, B schließt, links und rechts verstellt Regler
let uiPrev = null, uiAt = 0;
function padUi() {
  const root = !sh.hidden ? sh : !$('pause').hidden ? $('pause') : state === 'menu' ? form : null, p = root && bm.hidden && gamepad(); if (!p) { uiPrev = null; return; }
  const ax = p.axes[0] ?? 0, ay = p.axes[1] ?? 0, d = [0, 1, 9, 12, 13, 14, 15].map(i => !!p.buttons[i]?.pressed); d[3] ||= ay < -.6; d[4] ||= ay > .6; d[5] ||= ax < -.6; d[6] ||= ax > .6; const was = uiPrev, now = performance.now(); uiPrev = d; for (const i of [0, 1, 9, 12, 13, 14, 15]) if (p.buttons[i]?.pressed) padPrev[i] = true; if (!was) { uiAt = now + 500; return; }
  const hits = d.map((v, i) => v && (!was[i] || i > 2 && now > uiAt)), hit = i => hits[i], step = d.findIndex((v, i) => i > 2 && v); if (step < 0) uiAt = 0; if (!hits.some(v => v)) return; if (step >= 0) uiAt = now + (was[step] ? 90 : 380);
  if (hit(1) || hit(2)) { if (root === sh) closeShop(); else if (root === $('pause') && !$('resume').hidden) resume(); return; }
  const l = [...root.querySelectorAll('button,input,summary')].filter(e => !e.disabled && e.type !== 'text' && !e.readOnly && e.getClientRects().length), at = l.indexOf(document.activeElement), el = l[at]; if (hit(0)) { el?.click(); return; } if (!l.length) return;
  const go = e => { if (!e) return; for (const o of document.querySelectorAll('.padf')) o.classList.remove('padf'); e.classList.add('padf'); e.focus({ preventScroll: true }); e.scrollIntoView({ block: 'nearest' }); if (e.type === 'radio' && el?.name === e.name) e.click(); };
  if (el?.type === 'range' && (hit(5) || hit(6))) { el.value = +el.value + (hit(6) ? 1 : -1) * (+el.step || 1); el.dispatchEvent(new Event('input', { bubbles: true })); return; }
  // Gruppen aus Auswahlfeldern zählen beim Hoch und Runter als eine Zeile
  const first = l.filter(e => e.type !== 'radio' || e.checked || !l.some(o => o.name === e.name && o.checked) && l.find(o => o.name === e.name) === e), row = first.indexOf(el); if (hit(3)) go(first[row < 0 ? 0 : (row - 1 + first.length) % first.length]); else if (hit(4)) go(first[(row + 1) % first.length]); else { const s = el?.type === 'radio' ? l.filter(o => o.name === el.name) : l; go(s[(s.indexOf(el) + (hit(6) ? 1 : -1) + s.length) % s.length]); }
}
addEventListener('pointerdown', () => { for (const o of document.querySelectorAll('.padf')) o.classList.remove('padf'); });
// Namen über den Autos der Mitspieler
const tagEl = $('tags'), tagV = new THREE.Vector3();
function tags() {
  const l = mode === 'roam' && state === 'drive' && !overlay ? active.slice(1) : []; while (tagEl.children.length < l.length) tagEl.append(document.createElement('span'));
  [...tagEl.children].forEach((e, i) => { const c = l[i]; if (!c?.pos) { e.hidden = true; return; } const d = Math.hypot(c.pos[0] - cam.position.x, c.pos[2] - cam.position.z); tagV.set(c.pos[0], c.pos[1] + 1.9 + d * .012, c.pos[2]).project(cam); e.hidden = tagV.z > 1 || d > 900 || Math.abs(tagV.x) > 1.1 || Math.abs(tagV.y) > 1.1; if (e.hidden) return; const t = d > 60 ? `${c.name}, ${Math.round(d / 10) * 10} m` : c.name; if (e.textContent !== t) e.textContent = t; e.style.transform = `translate(-50%,-100%) translate(${((tagV.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - tagV.y) / 2 * innerHeight).toFixed(1)}px)`; });
}
// Sichtweite in Prozent
const farUi = () => { $('far').value = set.far; $('farv').textContent = set.far + ' %'; }; set.far = clamp(Math.round((+set.far || 100) / 10) * 10, 50, 250); $('far').addEventListener('input', e => { e.stopPropagation(); set.far = +e.target.value; store.set('set', set); farUi(); world.view(set.far / 100); }); farUi();
const mbUi = () => { $('mb').value = set.mb; $('mbv').textContent = set.mb ? set.mb + ' %' : 'aus'; }; set.mb = clamp(Math.round((+set.mb || 0) / 10) * 10, 0, 100); $('mb').addEventListener('input', e => { e.stopPropagation(); set.mb = +e.target.value; store.set('set', set); mbUi(); }); mbUi();
// ---------- Hauptschleife
// Rechnet das Rennen um dt weiter; online zählt die gemeinsame Uhr
function advance(dt) {
  if (mode === 'roam' && net) mates(); if (race) { const r = (race.t0 - net.now()) / 1000; if (count > 0) count = Math.max(r + acc, 1e-4); else if (Math.abs(clock + r) > .2) clock = -r; }
  acc += dt; while (acc >= DT) { tick(); acc -= DT; if (state === 'pause') break; }
  if (net && (race || mode === 'roam' && state !== 'menu' && me.nid >= 0) && (sendT -= dt) <= 0) { sendT = .033; net.send(active.filter(c => !c.remote).map(pack)); }
}
const running = () => state === 'drive' || state === 'result';
// Im Hintergrund steht requestAnimationFrame still: Online-Rennen laufen dann über einen Worker-Takt weiter
try { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),33)'], { type: 'text/javascript' }))); w.onmessage = () => { if (!document.hidden || !together() || !running() || window.__test) return; const now = performance.now(), dt = clamp((now - last) / 1000, 0, .1); last = now; advance(dt); }; } catch { }
const gN = new THREE.Vector3(), gP = new THREE.Vector3(), dbs = new THREE.Vector2();
// Zusatzbilder vor dem Hauptbild: Schatten einmal, Würfelkarte des Autos, Spiegelbild der Straße
// Detailmodelle nur für die nächsten Autos im Hauptbild; Spiegelungen, Rückspiegel und Würfelkarte nehmen das einfache Modell
function lod(eye) { const n = [1, 2, 3, 4][quality], r = [9, 18, 26, 32][quality], l = eye ? active.map(c => [c, c.view.root.position.distanceTo(eye)]).filter(e => e[1] < r).sort((a, b) => a[1] - b[1]).slice(0, n).map(e => e[0]) : []; for (const c of cars) c.view.setNear(l.includes(c)); }
const hidden = [], hideCars = on => { if (on) { hidden.length = 0; for (const c of cars) if (c.view.root.visible) { hidden.push(c); c.view.root.visible = false; } } else for (const c of hidden) c.view.root.visible = true; };
// Reifen im Wasser: das eigene Auto und die nächsten in Reichweite des Wellenfelds
function puddleWaves(dt) {
  if (quality < 3 || !waves) return; const on = wx.type === 'rain' && U.uLevel.value > 0 && !without('wellen'), l = []; if (on) for (const c of active) { if (!c.pos || Math.hypot(c.pos[0] - me.pos[0], c.pos[2] - me.pos[2]) > 12) continue; const [x, , z, yaw] = c.pos, s = Math.sin(yaw), q = Math.cos(yaw), k = c.car; k.w.forEach((w, i) => { const p = c.remote ? T.puddleAt(k.q.s, k.q.lat + w.y, wx.level) : w.water; l.push([c.view.root.id * 4 + i, x + s * w.x + q * w.y, z + q * w.x - s * w.y, p * Math.min(1, k.speed / 9)]); }); }
  waves.update(dt, me.pos[0], me.pos[2], l, on);
}
let turn = 0; // Würfelkarte und Rückspiegel wechseln sich von Bild zu Bild ab
function reflections() {
  turn++;
  const q = me.car.q, [x, y, z] = me.pos, own = me.view.root.visible; world.light.haze(true); lod(null); world.plants(cam.position, q.s, quality, plantAll); plantAll = false; world.nearTrees(false); U.uCubeOn.value = quality > 1 ? 1 : 0; U.uMirOn.value = wx.type === 'rain' && quality > 0 ? 1 : 0;
  if (quality > 1) { me.view.root.visible = false; world.nearTrees(false); if (cubeAll || turn % 2 === 0) cube.step(renderer, scene, x, y, z, cubeAll ? 6 : 1); cubeAll = false; me.view.root.visible = own; }
  world.light.shadows(me.view.root, me.pos[3], hideCars);
  if (U.uMirOn.value) { const a = OPEN ? { x: x + Math.sin(me.pos[3]) * 9, z: z + Math.cos(me.pos[3]) * 9 } : T.at(q.s + (state === 'menu' ? 0 : 9)), q_ = me.car.g ?? q; if (OPEN) a.y = M.deck(a.x, a.z); gP.set(a.x, a.y + .01, a.z); gN.set(-q_.grade * q_.tx, 1, -q_.grade * q_.tz).normalize(); renderer.getDrawingBufferSize(dbs).multiplyScalar([0, .35, .5, .7][quality] * LEVELS[lv]).floor(); mirror.render(renderer, scene, cam, gP, gN, dbs.x, dbs.y); }
}
let last = performance.now(), acc = 0;
// Hält 60 Bilder je Sekunde: erst die innere Auflösung senken, reicht das nicht, die Grafikstufe. Bei Luft nach oben geht es wieder hoch.
const LEVELS = [1, .87, .76, .66, .57, .5]; let lv = clamp(store.get('lv', 1), 0, 5), sum = 0, num = 0, good = 0, base = 0, upAt = -1e9, cap = 0, capT = 0, rest = 0;
function pace(ms, now = performance.now()) {
  if (ms > 200 || now < rest) return; sum += ms; if (++num < 45) return; const a = sum / num, to = v => { lv = clamp(v, 0, 5); store.set('lv', lv); }; sum = num = 0;
  if (a <= 18.2) { base = 0; good++; if (lv > 0 && good >= (a < 14 ? 2 : 7) && (lv - 1 >= cap || now > capT)) { good = 0; upAt = now; to(lv - 1); } return; }
  good = 0; if (now - upAt < 4000) { cap = lv + 1; capT = now + 9e4; } // Versuch nach oben ging schief: eine Weile nicht wiederholen
  base ||= a; if (lv < 5) return to(lv + (a > 26 ? 2 : 1));
  // Kleinste Auflösung und trotzdem nicht schneller: fester Takt des Bildschirms (30 oder 50 Hz) oder der Prozessor bremst
  const fixed = Math.abs(a - 33.3) < 1 || Math.abs(a - 20) < .6; if (a > base * .93 && fixed) { to(0); rest = now + 12e4; base = 0; return; }
  if (a > 22 && quality > 0) { applyTier(quality - 1); base = 0; to(2); say(`Grafik auf „${['Niedrig', 'Mittel', 'Hoch'][quality]}“ gesenkt, damit es flüssig läuft`, 4); }
}
// FPS-Anzeige: Mittel und langsamstes Bild der letzten halben Sekunde
let fS = 0, fN = 0, fM = 0; function showFps(ms) { fS += ms; fN++; fM = Math.max(fM, ms); if (fS < 500) return; $('fpsv').textContent = `${Math.round(1000 * fN / fS)}, min. ${Math.round(1000 / fM)}`; fS = fN = fM = 0; }
function render(dt, f = 1) { for (const c of active) draw(c, f, state === 'pause' ? 0 : dt); drawGhost(); camera(dt); if (OPEN) { roam.update(f, cam.position, !!event); padMap(); } padUi(); tags(); navi.updateLine(me.car, me.car.pace, set.line && (state === 'drive' || state === 'pause') && (mode !== 'roam' || !!roam.T && me.car.q.T === roam.T && Math.abs(me.car.q.lat) < 14 && me.car.q.s < T.L - 300)); fx.update(state === 'pause' ? 0 : dt); if (state === 'drive') hud(dt); if (state === 'result' && (resT -= dt) < 0) { resT = .5; tableRes(); }
  snd.update(me.car, mode === 'roam' ? roam.sounds(me.car) : active.slice(1).map(c => c.car), { x: cam.position.x, z: cam.position.z, rx: Math.cos(me.car.yaw), rz: -Math.sin(me.car.yaw) }, state === 'drive' || state === 'result', wx.type, wx.level, set.cam === 2); U.uTime.value = U.uSky.value.y = performance.now() / 1000 % 1000; U.uLevel.value = waterLevel(wx.type, state === 'menu' ? 70 : clock); precip.update(state === 'pause' ? 0 : dt, cam, wx.type); flames.update(state === 'pause' || state === 'menu' ? 0 : dt, active, count > 0); ufx.update(state === 'pause' ? 0 : dt, cam, active, wx.type, renderer.domElement.height); puddleWaves(state === 'pause' ? 0 : dt); reflections();
  const mirOn = set.mir && (state === 'drive' || state === 'pause'); $('mirror').hidden = !mirOn; if (mirOn && turn % 2 === 1) rear.update(scene, me, quality); lod(cam.position); world.nearTrees(true); world.light.haze(false);
  const amount = set.blur && running() ? clamp((me.car.speed - 17) / 60, 0, 1) * .15 * Math.min(1, set.mb / 50) : 0, drops = wx.type === 'rain' && set.cam === 2 && state !== 'menu' ? 1 : 0;
  if (quality > 2) ultra.render(scene, cam, { amount, drops, time: U.uTime.value, sunDir: SUN, sunK: clear() ? 1 : 0, focus: state === 'menu' ? cam.position.distanceTo(me.view.root.position) : 0, wet: wx.type === 'rain' ? 1 : 0, tint: U.uSunC.value.clone().multiplyScalar(.16), far: world.light.far, scale: LEVELS[lv], smoke: !without('rauch'), hot: without('haze') || state === 'menu' ? [] : ufx.hot, road: TRACK.theme === 'wueste' && wx.type === 'dry' && !without('haze') ? 1 : 0, blur: { exp: set.blur && running() && !without('blur') ? set.mb / 100 * .03 : 0, dt, cut: set.cam + state, cars: [me, ...active.filter(c => c !== me && c.pos).sort((a, b) => Math.hypot(a.pos[0] - me.pos[0], a.pos[2] - me.pos[2]) - Math.hypot(b.pos[0] - me.pos[0], b.pos[2] - me.pos[2]))].slice(0, 5).map(c => c.view.root) } });
  else blur.render(scene, cam, amount, drops, U.uTime.value, LEVELS[lv], [8, 12, 16][quality], quality > 1 ? world.light.far : null);
  if (mirOn) rear.show($('mirror')); }
function frame(now) {
  requestAnimationFrame(frame); if (window.__test || BENCH) return; const raw = (now - last) / 1000, dt = clamp(raw, 0, .1); last = now;
  if (running()) advance(dt);
  render(dt, clamp(acc / DT, 0, 1));
  if (state === 'drive') { pace(raw * 1000); showFps(raw * 1000); }
}
// Das Menü ist sofort bedienbar, das Bild folgt, sobald alles dafür übersetzt ist. Alle Shader zugleich in Auftrag geben und warten:
// ein Zeichnen vorher würde sie einzeln nacheinander übersetzen und die Seite so lange einfrieren.
const target = () => (ultra ?? blur).rt, prepare = o => { const old = renderer.getRenderTarget(); renderer.setRenderTarget(target()); const p = compile(renderer, o, cam, o === scene ? null : scene); renderer.setRenderTarget(old); return p; };
async function launch() {
  await Promise.race([me.view.ready, new Promise(r => setTimeout(r, 8000))]); // Der Lamborghini lädt seine Modelldatei
  me.view.setNear(true); me.view.setNear(false); await Promise.all([prepare(scene), ultra?.warm(), world.surfaces.draw()]);
  $('load').remove(); world.view(set.far / 100); last = performance.now(); requestAnimationFrame(frame);
  // Gegner: Detailmodelle und Shader im Hintergrund, sonst stockt das Bild, sobald einer zum ersten Mal nah kommt
  for (const c of cars.slice(1)) { await new Promise(r => setTimeout(r, window.__test ? 0 : 60)); c.view.setNear(true); c.view.setNear(false); await prepare(c.view.root); }
  if (!window.__test && !BENCH) await snd.prepare([set.car, ...CARS.map(c => c.id)]);
}
setup(); show('menu'); lobbyUi(); $('gl').after($('load')); /* hinter das Menü */ { let t = 'race', code = null, hosting = null; try { hosting = sessionStorage.getItem('hochwald.host'); sessionStorage.removeItem('hochwald.host'); t = sessionStorage.getItem('hochwald.tab') ?? t; code = sessionStorage.getItem('hochwald.rejoin'); sessionStorage.removeItem('hochwald.rejoin'); } catch { } openTab(tabs.some(b => b.dataset.tab === t) ? t : 'race'); if (code) { openTab('race'); $('m-online').checked = true; $('ncode').value = code; connect(cleanCode(code)); } else if (hosting) { openTab('race'); $('m-online').checked = true; connect(); } else invite(); } const ready = launch().catch(e => { console.error(e); }); if (window.__test) await ready; window.__game = { roam, M, startEvent, endEvent, openShop, resume, signal, tags, padUi, advance, get shop() { return shop; }, guideTo, openMap, choose, mapFly, mapGo, get mode() { return mode; }, get event() { return event; }, navi, career, status, goTrack, tick, render, cars, get T() { return T; }, begin, put, wx, applyWeather, ultra: () => ultra, waves: () => waves, ufx, flames, fx, snd, setCar, world, U, SUN, blur, ready, pace, showFps, get lv() { return lv; }, set lv(v) { lv = v; }, get tier() { return quality; }, quality: applyTier, get net() { return net; }, get active() { return active; }, get state() { return state; }, get clock() { return clock; }, set clock(v) { clock = v; }, set count(v) { count = v; }, jump() { camPos = null; plantAll = cubeAll = true; }, set, scene, renderer, keys, look, cam, lod: (c, s) => { lod(c.position); world.nearTrees(true); if (s != null) { world.plants(c.position, s, quality, true); } } };
if (BENCH) ready.then(() => runBench(window.__game));
