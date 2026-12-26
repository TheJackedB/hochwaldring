// Die fünf Autos: Fahrwerte und gemessene Statistik. Alle sind Rennversionen und über die Rundenzeit aufeinander abgeglichen.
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
  car({ id: 'gt3', name: 'Porsche 911 GT3 RS', short: 'GT3 RS', plus: 'Bremsen und Abtrieb', minus: 'Wenig Drehmoment, niedriger Topspeed', engine: 'Sechszylinder-Boxer',
    spec: { m: 1230, Iz: 1720, a: 1.42, b: 1.04, h: .41, mu: 1.63, muRear: 1.2, cda: 1.36, cla: 3.65, aeroFront: .36, redline: 9000, final: 3.82, brake: 10400, bias: .58, torque: peak(.83, 1.125) } }),
  car({ id: 'burger', name: 'Burgermobil', short: 'Burger', plus: 'Leicht, stark im Gras und beim Start', minus: 'Dreht oben raus, langsam auf der Geraden', engine: 'Frittenfett-V8',
    spec: { m: 1060, Iz: 1400, a: 1.24, b: 1.2, h: .47, mu: 1.64, cda: 1.3, cla: 3, final: 3.95, brake: 8000, offroad: 1.35, torque: peak(.89, 1) } }),
];
export const carById = id => CARS.find(c => c.id === id) ?? CARS[0];
export const cleanCar = id => carById(id).id;
