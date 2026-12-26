// Spielablauf: Eingabe, Rennlogik, Kamera, HUD.
import * as THREE from '../vendor/three.module.js';
import { Car, SPEC, applyTrack, collide } from './physics.js';
import { buildTrack } from './track.js';
import { Driver } from './ai.js';
import { makeCar, ghostCar } from './carmodel.js';
import { buildWorld, Effects } from './world.js';
import { Sound } from './audio.js';
const $ = id => document.getElementById(id), clamp = (v, a, b) => v < a ? a : v > b ? b : v, DT = 1 / 120;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('hochwald.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('hochwald.' + k, JSON.stringify(v)); } catch { } } };
const fmt = t => { if (t == null) return '–'; const m = Math.round(t * 1000); return `${m / 60000 | 0}:${String(m / 1000 % 60 | 0).padStart(2, '0')}.${String(m % 1000).padStart(3, '0')}`; };
const COLORS = [['#c9201a', '#f2f2ee', 'Rot'], ['#f2f2ee', '#c9201a', 'Weiß'], ['#17508f', '#f3c417', 'Blau'], ['#f3c417', '#1d1f22', 'Gelb'], ['#2a2d31', '#e8641b', 'Graphit']];
const RIVALS = [['Varga', '#1f7a4d', '#f2f2ee', '7'], ['Lindqvist', '#2f6fc0', '#f2f2ee', '21'], ['Okoro', '#e8641b', '#1d1f22', '33'], ['Bellini', '#d9d9d2', '#17508f', '48'], ['Hartwig', '#6d2b7d', '#f3c417', '90']];
const PACE = [[.8, .82, .84, .86, .88], [.88, .9, .915, .93, .945], [.955, .97, .98, .99, 1.005]];

await new Promise(r => setTimeout(r, 30));
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true, powerPreference: 'high-performance' }); }
catch (e) { $('load').textContent = 'Dein Browser stellt kein WebGL bereit. Bitte Hardwarebeschleunigung aktivieren.'; throw e; }
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .82; renderer.shadowMap.enabled = true;
const T = buildTrack(), scene = new THREE.Scene(), world = buildWorld(scene, renderer, T), fx = new Effects(scene), cam = new THREE.PerspectiveCamera(60, 1, .15, 4500), snd = new Sound(5);
let pr = Math.min(devicePixelRatio, 2);
const size = () => { renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }; addEventListener('resize', size); size();

const set = { mode: 'race', diff: '1', laps: '3', abs: true, tc: true, auto: true, steerAid: true, color: 0, vol: 60, cam: 0, ...store.get('set', {}) };
$('sw').innerHTML = COLORS.map((c, i) => `<label title="${c[2]}"><input type="radio" name="color" id="c-${i}" value="${i}" aria-label="${c[2]}"><i style="background:${c[0]}"></i></label>`).join('');
$('rev').innerHTML = '<i></i>'.repeat(16);
const cars = [{ name: 'Du', me: true, view: makeCar(COLORS[0][0], COLORS[0][1], '1') }, ...RIVALS.map(r => ({ name: r[0], view: makeCar(r[1], r[2], r[3]) }))];
for (const c of cars) { c.car = new Car(); scene.add(c.view.root); }
const me = cars[0], ghost = ghostCar(); ghost.visible = false; scene.add(ghost);
let state = 'menu', mode = 'race', active = cars, clock = 0, count = 0, lit = 0, msg = '', msgT = 0, laps = 3, best = store.get('best', null), rec = null, menuT = 0;

function put(c, s, lat, v = 0) { const p = T.at(s, lat); c.car.place(p.x, p.z, p.yaw, v); c.car.q = T.query(p.x, p.z); c.prev = null; c.marks = [0, 0, 0, 0]; }
function setup() {
  mode = set.mode; laps = +set.laps; active = mode === 'race' ? cars : [me]; clock = 0; lit = 0; fx.clear(); steerX = 0; rec = null; msg = '';
  const order = mode === 'race' ? [5, 4, 3, 2, 1, 0] : [0]; // Schnellste vorn, Spieler hinten
  cars.forEach((c, i) => {
    c.view.root.visible = active.includes(c); if (!c.view.root.visible) return;
    const g = order.indexOf(i), s = mode === 'race' ? -10 - g * 9 : -330; put(c, s, mode === 'race' ? (g % 2 ? 3 : -3) : 0, mode === 'race' ? 0 : 38);
    Object.assign(c, { prog: s, lap: 0, t0: 0, last: null, best: null, valid: true, finish: null, ai: c.me ? null : new Driver(c.car, T, PACE[+set.diff][i - 1], i) });
  });
  for (const k of ['abs', 'tc', 'auto', 'steerAid']) me.car[k] = set[k];
  me.auto = new Driver(me.car, T, .93, 9); camPos = null; count = mode === 'race' ? 5.6 + Math.random() * .8 : 0;
}
// ---------- Eingabe
const keys = {}; let steerX = 0, thr = 0, brk = 0, padPrev = [];
addEventListener('keydown', e => {
  if (state === 'menu' || e.ctrlKey || e.metaKey) return; if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code) && state === 'drive') e.preventDefault();
  if (!e.repeat) { if (state === 'drive') act({ KeyQ: 'down', KeyE: 'up', KeyC: 'cam', KeyR: 'reset', Escape: 'pause', KeyP: 'pause' }[e.code]); else if (state === 'pause' && (e.code === 'Escape' || e.code === 'KeyP')) resume(); } keys[e.code] = true;
});
addEventListener('keyup', e => keys[e.code] = false); addEventListener('blur', () => { for (const k in keys) keys[k] = false; if (state === 'drive' && !window.__test) pause(); });
document.addEventListener('visibilitychange', () => document.hidden && state === 'drive' && pause());
function act(a) {
  if (a === 'down') me.car.shift(-1); if (a === 'up') me.car.shift(1); if (a === 'pause') pause();
  if (a === 'cam') { set.cam = (set.cam + 1) % 3; store.set('set', set); camPos = null; }
  if (a === 'reset' && count <= 0) { me.valid = false; put(me, me.car.q.s, 0); steerX = 0; say('Runde ungültig', 1.5); }
}
function input(dt) {
  const k = (...a) => a.some(c => keys[c]) ? 1 : 0, c = me.car, v = Math.abs(c.u); let st = k('KeyA', 'ArrowLeft') - k('KeyD', 'ArrowRight'), t = k('KeyW', 'ArrowUp'), b = k('KeyS', 'ArrowDown'), hand = k('Space'), analog = false;
  const p = [...(navigator.getGamepads?.() ?? [])].find(g => g?.connected);
  if (p) { const x = p.axes[0] ?? 0, B = i => p.buttons[i]?.value ?? 0; if (Math.abs(x) > .08) { st = -Math.sign(x) * ((Math.abs(x) - .08) / .92) ** 1.5; analog = true; } if (B(7) > .03) { t = B(7); thr = t; } if (B(6) > .03) { b = B(6); brk = b; } if (B(0) > .5) hand = 1; [[4, 'down'], [5, 'up'], [3, 'cam'], [1, 'reset'], [9, 'pause']].forEach(([i, a]) => { const d = B(i) > .5; if (d && !padPrev[i]) act(a); padPrev[i] = d; }); }
  const rate = analog ? 9 : st === 0 ? 5.5 : st * steerX < 0 ? 7 : 3.6 - Math.min(1.4, v * .025);
  steerX += clamp(st - steerX, -rate * dt, rate * dt); thr += clamp(t - thr, -9 * dt, 5 * dt); brk += clamp(b - brk, -10 * dt, 6 * dt);
  let steer = steerX * c.steerLimit(v); const beta = c.u > 6 ? Math.atan2(c.v, c.u) : 0; if (c.steerAid && Math.abs(beta) > .035) steer += (beta - Math.sign(beta) * .035) * .75;
  return { throttle: thr, brake: brk, steer: clamp(steer, -.6, .6), hand };
}
// ---------- Simulation
function tick() {
  if (state === 'result') clock += DT;
  if (count > 0) { count -= DT; const n = Math.min(5, Math.floor(6 - count + 0)); const want = count <= 0 ? 0 : clamp(Math.floor((6.4 - count)), 0, 5); if (want !== lit) { lit = want; snd.beep(lit ? 520 : 1040, lit ? .18 : .6); world.lights.forEach((l, i) => l.material.color.set(count <= 0 ? 0x30ff60 : i < lit ? 0xff1a10 : 0x220505)); } if (count <= 0) say('Los!', 1.2); }
  else if (state === 'drive') clock += DT;
  const hold = count > 0;
  for (const c of active) {
    const inp = c.me && !c.finish && !window.__auto ? input(DT) : (c.ai ?? c.auto).control(DT, c, active);
    if (c.finish) { inp.throttle = Math.min(inp.throttle, .35); if (c.car.u > 45) inp.brake = .25; }
    c.brake = inp.brake; c.prev = [c.car.x, c.car.z, c.car.yaw, c.car.q.y];
    if (hold) { c.car.rpm += ((1300 + inp.throttle * 4200) - c.car.rpm) * .06; c.car.thr = inp.throttle; continue; }
    c.car.step(DT, inp);
    const s = c.car.q.s, q = c.car.q = applyTrack(c.car, T, DT); let d = q.s - s; if (d < -T.L / 2) d += T.L; else if (d > T.L / 2) d -= T.L; c.prog += d;
    if (c.car.off === 4) { if (c.me && c.valid && c.lap > 0 && !c.finish) say(mode === 'time' ? 'Strecke verlassen, Runde ungültig' : 'Neben der Strecke', 1.8); c.valid = false; }
    if (c.prog > c.lap * T.L) line(c);
    if (c.ai && c.ai.stuck > 3.5) { put(c, q.s, 0); c.ai.stuck = 0; }
  }
  for (let i = 0; i < active.length; i++) for (let j = i + 1; j < active.length; j++) collide(active[i].car, active[j].car);
  if (rec && me.lap > 0 && mode === 'time') { const t = clock - me.t0, c = me.car; if (t >= rec.g.length * .1) rec.g.push([c.x, c.z, c.yaw, c.q.y].map(v => +v.toFixed(2))); const n = Math.floor((me.prog - (me.lap - 1) * T.L) / 10); while (rec.s.length <= n) rec.s.push(+t.toFixed(3)); }
}
function line(c) {
  if (c.lap > 0) { const t = clock - c.t0; c.last = t; const ok = c.valid; if (ok && (!c.best || t < c.best)) c.best = t;
    if (c.me && mode === 'time' && ok && (!best || t < best.t)) { const old = best?.t; best = { t, g: rec.g, s: rec.s }; store.set('best', best); say(`Bestzeit ${fmt(t)}${old ? ` (−${(old - t).toFixed(3)})` : ''}`, 3); } else if (c.me) say(ok ? fmt(t) : `${fmt(t)} ungültig`, 2.4); }
  c.lap++; c.t0 = mode === 'race' && c.lap === 1 ? 0 : clock; c.valid = true; if (c.me) rec = { g: [], s: [] };
  if (mode === 'race' && c.lap > laps && !c.finish) { c.finish = clock; if (c.me) { state = 'result'; showResult(); } }
}
const say = (t, s) => { msg = t; msgT = s; }, ranking = () => [...active].sort((a, b) => (a.finish ?? 1e9) - (b.finish ?? 1e9) || b.prog - a.prog);
// ---------- Darstellung
let camPos = null, camYaw = 0, shake = 0; const V = new THREE.Vector3(), LK = new THREE.Vector3();
const lerpA = (a, b, f) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * f;
function draw(c, f, dt) {
  const k = c.car, p = c.prev ?? [k.x, k.z, k.yaw, k.q.y], x = p[0] + (k.x - p[0]) * f, z = p[1] + (k.z - p[1]) * f, yaw = p[2] + (k.yaw - p[2]) * f, y = p[3] + (k.q.y - p[3]) * f, r = c.view.root; c.pos = [x, y, z, yaw];
  r.position.set(x, y, z); r.rotation.set(-Math.atan(k.gradF), yaw, Math.atan(k.gradL), 'YXZ');
  const b = k.w.some(w => w.surf) && k.speed > 5 ? (Math.random() - .5) * .012 : 0; c.view.shell.rotation.set(k.pitch, 0, k.roll); c.view.shell.position.y = b;
  k.w.forEach((w, i) => { const v = c.view.wheels[i]; v.st.rotation.y = i < 2 ? k.steer : 0; v.sp.rotation.x = w.rot; });
  c.view.tail.emissiveIntensity = c.brake > .05 ? 5 : .5;
  if (!dt) return; const sy = Math.sin(yaw), cy = Math.cos(yaw);
  k.w.forEach((w, i) => { const sl = k.speed > 3 ? (w.slip - 1.15) * Math.min(1, w.Fz / 2000) : 0, wx = x + sy * w.x + cy * w.y, wz = z + cy * w.x - sy * w.y, wy = y + k.gradF * w.x + k.gradL * w.y + .02;
    if (sl > 0 && w.surf < 2) { c.marks[i] = fx.mark(c.marks[i], wx, wy, wz, cy, -sy, clamp(sl * .8, .1, .55)); if (sl > .45 && Math.random() < dt * 26) fx.puff(wx, wy + .2, wz, k.vx * .25, k.vz * .25, clamp(sl * .2, .08, .32), 0); } else c.marks[i] = 0;
    if (w.surf === 2 && k.speed > 9 && Math.random() < dt * 20) fx.puff(wx, wy + .15, wz, k.vx * .35, k.vz * .35, .3, 1); });
}
function camera(dt) {
  const [x, y, z, yaw] = me.pos, k = me.car, v = k.speed; shake += (Math.min(1, k.hit * .08) - shake) * .2; let fov = 58;
  if (state === 'menu') { menuT += dt; const a = yaw + 2.55 + Math.sin(menuT * .12) * .35, wide = innerWidth > 820; cam.position.set(x + Math.sin(a + Math.PI) * 6.2, y + 1.55, z + Math.cos(a + Math.PI) * 6.2); cam.lookAt(x, y + .75, z); if (wide) cam.setViewOffset(innerWidth, innerHeight, -215, 0, innerWidth, innerHeight); else cam.clearViewOffset(); fov = 46; }
  else { cam.clearViewOffset(); const sy = Math.sin(yaw), cy = Math.cos(yaw);
    if (set.cam === 2) { cam.position.set(x + sy * .55, y + 1.2 + k.gradF * .55, z + cy * .55); const p = Math.atan(k.gradF) - k.pitch * .7; LK.set(cam.position.x + sy * 10, cam.position.y + p * 10 - .35, cam.position.z + cy * 10); cam.up.set(cy * Math.sin(-k.roll * .6), 1, -sy * Math.sin(-k.roll * .6)); cam.lookAt(LK); cam.up.set(0, 1, 0); fov = 66 + v * .1; }
    else { const far = set.cam ? 8.2 : 5.9, hi = set.cam ? 2.9 : 1.95, dir = v > 4 && k.u > 0 ? lerpA(yaw, Math.atan2(k.vx, k.vz), .45) : yaw; if (!camPos) camYaw = dir; camYaw = lerpA(camYaw, dir, 1 - Math.exp(-dt * 7)); const d = far + clamp(k.ax * .035, -.5, .5), g = Math.sin(camYaw) * k.q.tx + Math.cos(camYaw) * k.q.tz; const ty = y + hi - k.q.grade * g * d; camPos = camPos == null ? ty : camPos + (ty - camPos) * (1 - Math.exp(-dt * 14)); cam.position.set(x - Math.sin(camYaw) * d, camPos, z - Math.cos(camYaw) * d); cam.lookAt(LK.set(x + Math.sin(camYaw) * 6, y + 1.05 + k.q.grade * g * 6, z + Math.cos(camYaw) * 6)); fov = 58 + v * .19; }
    if (shake > .02) { cam.position.x += (Math.random() - .5) * shake * .3; cam.position.y += (Math.random() - .5) * shake * .3; } }
  if (Math.abs(cam.fov - fov) > .05) { cam.fov = fov; cam.updateProjectionMatrix(); }
  me.view.root.visible = !(state !== 'menu' && set.cam === 2) || state === 'menu';
  world.sky.position.copy(cam.position); V.set(x, y, z); const q = 150 / 2048 * 4; V.x = Math.round(V.x / q) * q; V.z = Math.round(V.z / q) * q; world.sun.target.position.copy(V).addScaledVector(LK.set(Math.sin(yaw), 0, Math.cos(yaw)), 30); world.sun.position.copy(world.sun.target.position).addScaledVector(sunDir, 210);
}
import { SUN as sunDir } from './world.js';
const mapBg = document.createElement('canvas'), mc = $('map').getContext('2d'); mapBg.width = 380; mapBg.height = 300; let mS, mX, mZ;
{ const x0 = Math.min(...T.x), x1 = Math.max(...T.x), z0 = Math.min(...T.z), z1 = Math.max(...T.z); mS = Math.min(350 / (x1 - x0), 270 / (z1 - z0)); mX = v => 190 - (v - (x0 + x1) / 2) * mS; mZ = v => 150 - (v - (z0 + z1) / 2) * mS; const g = mapBg.getContext('2d'); for (const [w, c] of [[15, '#14181ce0'], [6, '#fff']]) { g.beginPath(); for (let i = 0; i < T.N; i += 3) g.lineTo(mX(T.x[i]), mZ(T.z[i])); g.closePath(); g.lineWidth = w; g.strokeStyle = c; g.stroke(); } g.fillStyle = '#c9201a'; g.fillRect(mX(T.x[0]) - 3, mZ(T.z[0]) - 12, 6, 24); }
const revs = [...$('rev').children], tys = [...$('tyres').children], peds = [...document.querySelectorAll('#ped b')]; let hudT = 0;
function hud(dt) {
  const c = me.car; msgT -= dt; const wrong = c.speed > 6 && c.vx * c.q.tx + c.vz * c.q.tz < -4; $('msg').textContent = count > 0 ? '' : wrong ? 'Falsche Richtung' : msgT > 0 ? msg : mode === 'time' && !me.lap ? 'Einführungsrunde: Zeit läuft ab der Ziellinie' : '';
  $('gear').textContent = c.gear < 0 ? 'R' : c.gear; $('kmh').textContent = Math.round(Math.abs(c.u) * 3.6);
  const f = (c.rpm - 3800) / 3900 * 16, fl = c.rpm > 7600 && performance.now() % 120 < 60; revs.forEach((r, i) => r.style.background = i < f ? fl ? '#fff' : i < 7 ? '#5fd07f' : i < 12 ? '#f3c417' : '#ff4a3d' : '');
  c.w.forEach((w, i) => { const s = c.speed > 2 ? w.slip : 0; tys[i].style.background = s > 1.6 ? '#ff4a3d' : s > .95 ? '#f3c417' : s > .55 ? '#5fd07f' : '#8b9299'; tys[i].style.transform = `scaleY(${clamp(.55 + w.Fz / 9000, .5, 1.15)})`; });
  peds[0].style.transform = `scaleX(${c.thr})`; peds[1].style.transform = `scaleX(${c.brk ?? 0})`;
  if ((hudT -= dt) > 0) return; hudT = .06;
  $('lapno').textContent = mode === 'race' ? `Runde ${clamp(me.lap, 1, laps)} von ${laps}` : me.lap ? `Runde ${me.lap}` : 'Einführungsrunde'; $('cur').textContent = me.lap ? fmt(clock - me.t0) : fmt(mode === 'race' ? clock : 0); $('cur').className = me.valid || mode === 'race' ? '' : 'bad'; $('last').textContent = fmt(me.last); $('best').textContent = fmt(mode === 'race' ? me.best : best?.t);
  const D = $('delta'), n = Math.floor((me.prog - (me.lap - 1) * T.L) / 10), ref = best?.s?.[n], show = mode === 'time' && me.lap > 0 && ref != null && n > 5; D.hidden = !show; if (show) { const d = rec.s[n] - ref; D.textContent = (d >= 0 ? '+' : '−') + Math.abs(d).toFixed(2); D.className = 'plate ' + (d >= 0 ? 'plus' : 'minus'); }
  $('board').hidden = mode !== 'race'; if (mode === 'race') { const r = ranking(); $('board').innerHTML = r.map((o, i) => { const d = (r[0].prog - o.prog) / Math.max(o.car.speed, 20); return `<li class="${o.me ? 'me' : ''}"><span>${i + 1}</span><span>${o.name}</span><span>${o.finish ? 'Ziel' : i && clock > 1 ? '+' + d.toFixed(1) : ''}</span></li>`; }).join(''); }
  mc.clearRect(0, 0, 380, 300); mc.drawImage(mapBg, 0, 0); for (const o of [...active].reverse()) { mc.beginPath(); mc.arc(mX(o.car.x), mZ(o.car.z), o.me ? 11 : 8, 0, 7); mc.fillStyle = o.me ? COLORS[set.color][0] : RIVALS[cars.indexOf(o) - 1][1]; mc.fill(); mc.lineWidth = 3; mc.strokeStyle = o.me ? '#fff' : '#14181c'; mc.stroke(); }
}
function drawGhost() { const g = best?.g, t = clock - me.t0; ghost.visible = state !== 'menu' && mode === 'time' && !!g && me.lap > 0 && t / .1 < g.length - 1; if (!ghost.visible) return; const i = Math.floor(t / .1), f = t / .1 - i, a = g[i], b = g[i + 1]; ghost.position.set(a[0] + (b[0] - a[0]) * f, a[3] + (b[3] - a[3]) * f, a[1] + (b[1] - a[1]) * f); ghost.rotation.y = lerpA(a[2], b[2], f); }
// ---------- Menü
const form = $('menu'); for (const n of ['mode', 'diff', 'laps', 'color']) { const e = [...form.elements].find(x => x.name === n && x.value === String(set[n])); if (e) e.checked = true; } for (const n of ['abs', 'tc', 'auto', 'steerAid']) $(n).checked = set[n]; $('vol').value = set.vol;
function sync() { const d = new FormData(form); set.mode = d.get('mode'); set.diff = d.get('diff'); set.laps = d.get('laps'); set.color = +d.get('color') || 0; for (const n of ['abs', 'tc', 'auto', 'steerAid']) set[n] = $(n).checked; set.vol = +$('vol').value; snd.vol = set.vol / 100; store.set('set', set); $('raceopt').style.display = set.mode === 'race' ? 'grid' : 'none'; $('timeopt').hidden = set.mode === 'race'; $('timeopt').textContent = best ? `Deine Bestzeit: ${fmt(best.t)}${best.g ? '. Dein Geist fährt mit.' : ''}` : 'Fliegender Start. Deine beste Runde fährt danach als Geist mit.'; me.view.paint.color.set(COLORS[set.color][0]); me.view.acc.color.set(COLORS[set.color][1]); }
form.addEventListener('input', () => { const m = set.mode; sync(); if (m !== set.mode) setup(); }); form.addEventListener('submit', e => { e.preventDefault(); begin(); });
const show = s => { state = s; $('menu').hidden = s !== 'menu'; $('hud').hidden = s === 'menu' || s === 'result'; $('pause').hidden = s !== 'pause' && s !== 'result'; };
function begin() { sync(); setup(); world.lights.forEach(l => l.material.color.set(0x220505)); show('drive'); snd.start(); document.activeElement?.blur(); last = performance.now(); }
function pause() { if (state !== 'drive') return; show('pause'); $('ptitle').textContent = 'Pause'; $('result').textContent = ''; $('resume').hidden = false; $('resume').focus(); }
function resume() { show('drive'); last = performance.now(); document.activeElement?.blur(); }
function toMenu() { show('menu'); sync(); setup(); }
let resT = 0; function showResult() { show('result'); $('resume').hidden = true; tableRes(); $('restart').focus(); }
function tableRes() { const r = ranking(), p = r.indexOf(me) + 1; $('ptitle').textContent = p === 1 ? 'Sieg!' : `Platz ${p}`; $('result').innerHTML = `<table><tr><th></th><th>Fahrer</th><th>Zeit</th><th>Beste Runde</th></tr>${r.map((o, i) => `<tr class="${o.me ? 'me' : ''}"><td>${i + 1}</td><td>${o.name}</td><td>${o.finish ? i ? '+' + (o.finish - r[0].finish).toFixed(2) : fmt(o.finish) : 'fährt'}</td><td>${fmt(o.best)}</td></tr>`).join('')}</table>`; }
$('resume').onclick = resume; $('restart').onclick = begin; $('tomenu').onclick = toMenu;
// ---------- Hauptschleife
let last = performance.now(), acc = 0, slow = 0, frames = 0;
function render(dt, f = 1) { for (const c of active) draw(c, f, state === 'pause' ? 0 : dt); drawGhost(); camera(dt); fx.update(state === 'pause' ? 0 : dt); if (state === 'drive') hud(dt); if (state === 'result' && (resT -= dt) < 0) { resT = .5; tableRes(); }
  snd.update(me.car, active.slice(1).map(c => c.car), { x: cam.position.x, z: cam.position.z, rx: Math.cos(me.car.yaw), rz: -Math.sin(me.car.yaw) }, state === 'drive' || state === 'result'); renderer.render(scene, cam); }
function frame(now) {
  requestAnimationFrame(frame); if (window.__test) return; const raw = (now - last) / 1000, dt = clamp(raw, 0, .1); last = now;
  if (state === 'drive' || state === 'result') { acc += dt; while (acc >= DT) { tick(); acc -= DT; if (state === 'pause') break; } }
  render(dt, clamp(acc / DT, 0, 1));
  if (state === 'drive' && raw < .2) { slow += raw; if (++frames === 90) { const a = slow / 90; if (a > 1 / 42 && pr > .75) { pr = Math.max(.75, pr * .82); size(); } slow = frames = 0; } } // Auflösung an schwache GPUs anpassen
}
setup(); show('menu'); sync(); $('load').remove(); window.__game = { tick, render, cars, T, begin, get state() { return state; }, get clock() { return clock; }, set, renderer, keys };
requestAnimationFrame(frame);
