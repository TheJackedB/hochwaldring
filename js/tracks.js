// Die Strecken: Verlauf, Höhen, Landschaftstyp und Licht. Die Welt wird beim Laden für genau eine Strecke gebaut, ein Wechsel lädt die Seite neu.
const S = Math.sin, C = Math.cos;
// y(p): Höhe über den Umlauf p = 0..2π. smooth: wie stark Ecken gerundet werden. sun: Richtung und Höhe in Grad, env: Faktor fürs Himmelslicht passend zu sun (weglassen = beim Laden messen, test/ultra.cjs prüft ihn)
import { BENCH } from './bench.js';
// Oval: zwei Geraden (1100 m) und zwei Halbkreise (Radius 300 m), Punkte etwa alle 100 m, Start auf der unteren Geraden
const oval = () => { const p = [], arc = (cx, a0) => { for (let i = 1; i < 10; i++) { const a = a0 + i * Math.PI / 10; p.push([cx + 300 * C(a), 300 + 300 * S(a)]); } }, run = (x0, x1, z) => { const n = Math.ceil(Math.abs(x1 - x0) / 100); for (let i = 0; i <= n; i++) p.push([x0 + (x1 - x0) * i / n, z]); };
  run(150, 1100, 0); arc(1100, -Math.PI / 2); run(1100, -1100, 600); arc(-1100, Math.PI / 2); run(-1100, 50, 0); return p; };
export const TRACKS = [
  { id: 'hochwald', km: 7.7, name: 'Hochwaldring', text: 'Waldkurs in den Bergen, Abendsonne', theme: 'wald', smooth: 90, sun: [225, 14], env: .8395, weather: ['dry', 'rain', 'snow'],
    y: p => 30 + 15 * S(p - 0.5) + 9 * S(2 * p + 1.1) + 4.5 * S(5 * p + 0.4),
    pts: [[150, 0], [420, 0], [690, 0], [860, 40], [900, 170], [800, 240], [660, 235], [560, 240], [525, 285], [560, 330], [660, 345], [780, 380], [860, 470], [950, 560], [1040, 680], [1030, 850], [900, 960], [720, 960], [600, 870], [520, 740], [400, 680], [290, 750], [280, 900], [340, 1060], [270, 1200], [90, 1250],
      [-90, 1200], [-150, 1060], [-90, 920], [20, 800], [10, 670], [-110, 600], [-250, 650], [-330, 790], [-420, 950], [-580, 1010], [-740, 930], [-780, 760], [-690, 650], [-620, 610], [-600, 540], [-540, 490], [-530, 420], [-600, 360], [-720, 320], [-850, 220], [-850, 70], [-720, 0], [-450, 0], [-150, 0]] },
  { id: 'canyon', km: 5.3, name: 'Rotfels Canyon', text: 'Wüste mit Tafelbergen, schnell und hügelig', theme: 'wueste', smooth: 45, sun: [235, 24], env: .8171, weather: ['dry', 'rain'],
    y: p => 46 - 22 * C(p) + 8 * S(2 * p) + 5 * S(4 * p + 1),
    pts: [[150, 0], [400, 0], [640, 20], [800, 110], [840, 260], [760, 390], [610, 420], [500, 500], [520, 640], [660, 730], [680, 880], [560, 980], [400, 960], [300, 840], [280, 690], [200, 570], [60, 530], [-60, 620], [-80, 780], [-180, 900], [-340, 900], [-430, 780], [-400, 630], [-300, 520], [-290, 390], [-400, 310], [-560, 300], [-660, 190], [-640, 60], [-520, 0], [-350, 0], [-100, 0]] },
  { id: 'kueste', km: 6, name: 'Costa Palma', text: 'Küstenstraße mit Meer, Palmen und weißen Häusern', theme: 'kueste', smooth: 60, sun: [320, 30], env: .819, weather: ['dry', 'rain'],
    y: p => 40 - 22 * C(p - .25) + 3 * S(3 * p) + 1.5 * S(6 * p),
    pts: [[150, 0], [420, 0], [640, -20], [820, -80], [1000, -90], [1150, -10], [1200, 140], [1120, 270], [960, 300], [860, 390], [880, 530], [1000, 630], [1010, 780], [890, 880], [720, 870], [600, 760], [560, 610], [440, 520], [290, 540], [210, 660], [90, 740], [-70, 700], [-130, 560], [-60, 430], [-40, 310], [-150, 230], [-310, 250], [-420, 360], [-570, 420], [-740, 370], [-820, 230], [-780, 90], [-650, 10], [-450, 0], [-150, 0]] },
  { id: 'nacht', km: 4.4, name: 'Neonstadt', text: 'Stadtkurs bei Nacht, enge Ecken und Flutlicht', theme: 'stadt', night: true, smooth: 22, sun: [215, 38], env: .708, weather: ['dry', 'rain', 'snow'],
    y: p => 20 + 4 * S(p) + 2 * S(3 * p + 1),
    pts: [[150, 0], [350, 0], [520, 0], [600, 10], [630, 60], [630, 200], [640, 260], [700, 290], [830, 290], [890, 320], [900, 380], [900, 520], [880, 580], [820, 600], [600, 600], [540, 580], [520, 520], [510, 420], [460, 380], [380, 380], [320, 410], [300, 480], [300, 640], [270, 700], [200, 720], [0, 720], [-60, 700], [-80, 640], [-80, 520], [-110, 460], [-180, 440], [-300, 440], [-360, 410], [-380, 350], [-380, 240], [-410, 180], [-480, 160], [-560, 150], [-600, 100], [-580, 30], [-500, 0], [-300, 0], [-100, 0]] },
  // bank: Neigung der Kurven in Grad, die Außenseite liegt höher. half: halbe Fahrbahnbreite
  { id: 'speedway', km: 6.3, name: 'Speedway', text: 'Oval mit zwei langen Geraden und zwei Steilkurven', theme: 'wald', smooth: 30, bank: 22, half: 8, sun: [225, 14], env: .8395, weather: ['dry', 'rain'],
    y: () => 30, pts: oval() },
];
// Offene Welt: eigener Modus neben den Rundkursen, Aufbau in js/map.js und js/open.js
export const WORLD = { id: 'welt', open: true, name: 'Hochland', text: 'Offene Welt mit Stadt, Bergen und Landstraßen', theme: 'welt', sun: [200, 24], env: .818, weather: ['dry', 'rain', 'snow'] };
export const trackById = id => TRACKS.find(t => t.id === id) ?? TRACKS[0];
export const cleanTrack = id => trackById(id).id;
// Gewählte Strecke dieser Sitzung; außerhalb des Browsers der Hochwaldring
let saved; try { saved = JSON.parse(globalThis.localStorage?.getItem('hochwald.set'))?.track; } catch { }
if (BENCH) saved = BENCH.track;
export const OPEN = saved === WORLD.id, TRACK = OPEN ? WORLD : trackById(saved), NIGHT = !!TRACK.night;
