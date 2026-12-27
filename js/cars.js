// Die Autos: Fahrwerte und gemessene Statistik. Sieben Rennversionen sind über die Rundenzeit aufeinander abgeglichen; der Lamborghini ist das
// geheime Belohnungsauto (secret) und absichtlich in jedem Wert der beste. lack: Werkslack, der ohne eigenen Lack immer gilt.
// stats entsteht aus der Fahrphysik: node tools/carstats.mjs schreibt sie, npm test prüft sie.
import { SPEC } from './physics.js';
const peak = (k, r) => SPEC.torque.map(([a, t]) => [a > 9000 ? a : Math.round(a * r), Math.round(t * k)]);
const car = o => ({ ...o, spec: { ...SPEC, ...o.spec, id: o.id } });
export const CARS = [
  car({ id: 'm2', name: 'BMW M2', short: 'M2', plus: 'Wendig, verzeiht viel', minus: 'Kein Bestwert auf der Geraden', engine: 'Reihensechszylinder', spec: { Iz: 1760, mu: 1.635 } }),
  car({ id: 'm4', name: 'BMW M4', short: 'M4', plus: 'Ruhig in schnellen Kurven', minus: 'Träger in engen Kehren', engine: 'Reihensechszylinder',
    spec: { m: 1375, Iz: 2250, a: 1.44, b: 1.40, h: .45, cda: 1.21, cla: 3.6, torque: peak(1.03, 1) } }),
  car({ id: 'c63', name: 'Mercedes C63 AMG', short: 'C63', plus: 'Gewaltiger Durchzug, Topspeed', minus: 'Schwer, längster Bremsweg', engine: 'V8',
    spec: { m: 1440, Iz: 2300, a: 1.38, b: 1.42, h: .46, mu: 1.6, cda: 1.12, cla: 3.05, redline: 7400, final: 2.95, brake: 9900, torque: peak(1.33, .925) } }),
  car({ id: 'supra', name: 'Toyota Supra', short: 'Supra', plus: 'Ausgewogen, dreht frei', minus: 'Nirgends der Beste', engine: 'Reihensechszylinder',
    spec: { m: 1340, Iz: 1980, a: 1.30, b: 1.25, h: .43, mu: 1.63, cda: 1.18, cla: 3.2, torque: peak(1.04, 1) } }),
  car({ id: 'gtr', name: 'Nissan GT-R', short: 'GT-R', plus: 'Viel Grip und Durchzug', minus: 'Schwer und träge beim Einlenken', engine: 'V6-Biturbo',
    spec: { m: 1500, Iz: 2450, a: 1.40, b: 1.38, h: .46, mu: 1.645, cda: 1.2, cla: 3.3, redline: 7500, final: 3.2, brake: 10200, torque: peak(1.24, .94) } }),
  car({ id: 'gt3', name: 'Porsche 911 GT3 RS', short: 'GT3 RS', plus: 'Bremsen und Abtrieb', minus: 'Wenig Drehmoment, niedriger Topspeed', engine: 'Sechszylinder-Boxer',
    spec: { m: 1230, Iz: 1720, a: 1.42, b: 1.04, h: .41, mu: 1.63, muRear: 1.2, cda: 1.36, cla: 3.65, aeroFront: .36, redline: 9000, final: 3.82, brake: 10400, bias: .58, torque: peak(.83, 1.125) } }),
  car({ id: 'burger', name: 'Burgermobil', short: 'Burger', plus: 'Leicht, stark im Gras und beim Start', minus: 'Dreht oben raus, langsam auf der Geraden', engine: 'Frittenfett-V8',
    spec: { m: 1060, Iz: 1400, a: 1.24, b: 1.2, h: .47, mu: 1.64, cda: 1.3, cla: 3, final: 3.95, brake: 8000, offroad: 1.35, torque: peak(.89, 1) } }),
  car({ id: 'lambo', secret: true, lack: { c: '#0a0a0b', a: '#d9a21b', f: 2 }, name: 'Lamborghini Aventador', short: 'Lamborghini', plus: 'In allem das beste Auto im Spiel', minus: 'Nur mit Geheimcode', engine: 'V12',
    spec: { m: 1050, Iz: 1420, a: 1.52, b: 1.22, h: .36, mu: 2.7, muRear: 1.2, cda: .34, cla: 6, aeroFront: .42, redline: 8800, gears: [4.4, 3, 2.25, 1.73, 1.34, 1.03], final: 2.152, brake: 19000, bias: .6, offroad: 1.6, torque: peak(2.7, 1.1) } }),
];
// Lackierungen des Aventador, jede fährt anders. Gelb wie das echte Auto, Schwarz ist die bisherige Fassung, Chrom fährt 1000 km/h.
// steerAy begrenzt beim Chrom den Lenkeinschlag, sonst wäre er bei Höchsttempo unfahrbar.
const LAMBO = CARS.find(c => c.id === 'lambo'), BLACK = LAMBO.spec;
export const VARIANTS = {
  gelb: { name: 'Gelb', text: 'Wie das echte Auto', plus: 'Fährt ungefähr wie das Original', lack: { c: '#f5c400', a: '#141414', f: 1 }, spec: { ...SPEC, id: 'lambo', m: 1575, Iz: 2300, a: 1.52, b: 1.22, h: .4, mu: 1.7, cda: .83, cla: 2.8, redline: BLACK.redline, gears: BLACK.gears, final: 2.82, brake: 11800, torque: peak(1.15, 1.1) } },
  schwarz: { name: 'Schwarz', text: '500 km/h', lack: LAMBO.lack, spec: BLACK },
  chrom: { name: 'Chrom', text: '1000 km/h, Monstergrip', lack: { c: '#e4e8ee', a: '#17181b', f: 3 }, spec: { ...BLACK, mu: 4.5, cda: .07, cla: 8, loadSens: .004, final: 1.065, brake: 45000, steerAy: 90, torque: peak(6.5, 1.1) } },
};
export const cleanVariant = v => Object.hasOwn(VARIANTS, v) ? v : 'schwarz';
export function setVariant(v) { v = cleanVariant(v); LAMBO.variant = v; LAMBO.lack = VARIANTS[v].lack; LAMBO.spec = VARIANTS[v].spec; }
LAMBO.variant = 'schwarz';
export const carById = id => CARS.find(c => c.id === id) ?? CARS[0];
// Autos, die Fahrer sehen dürfen: das geheime erst, wenn sie es besitzen
export const shownCars = has => CARS.filter(c => !c.secret || has(c.id));
export const cleanCar = id => carById(id).id;
