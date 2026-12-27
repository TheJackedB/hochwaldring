// Menüteile der Karriere: Streckenkarten, Kauf und Upgrades, Aufgaben, Medaillen, Meisterschaft, Abrechnung. Liefert HTML, die Bedienung liegt in main.js.
import { TRACKS, TRACK } from './tracks.js';
import { SHOP, UPS, upPrice, POINTS, CUP_LAPS } from './career.js';
import { carById, CARS } from './cars.js';
import { WEATHER } from './weather.js';
export const cr = v => Math.round(v).toLocaleString('de-DE') + ' CR';
const MED = ['Keine', 'Bronze', 'Silber', 'Gold'];
// Verlauf als kleine Karte, Ecken über Mittelpunkte gerundet; wie auf der Karte im Rennen ist x gespiegelt
const shape = t => { const p = t.pts.map(([x, z]) => [-x, -z]), n = p.length, mid = i => [(p[i % n][0] + p[(i + 1) % n][0]) / 2, (p[i % n][1] + p[(i + 1) % n][1]) / 2], xs = p.map(q => q[0]), zs = p.map(q => q[1]), x0 = Math.min(...xs) - 90, z0 = Math.min(...zs) - 90; return `<svg viewBox="${x0} ${z0} ${Math.max(...xs) - x0 + 90} ${Math.max(...zs) - z0 + 90}" aria-hidden="true"><path d="M${mid(n - 1)}${p.map((q, i) => `Q${q} ${mid(i)}`).join('')}Z"/></svg>`; };
export const trackCards = () => TRACKS.map(t => `<label><input type="radio" name="track" id="t-${t.id}" value="${t.id}"${t === TRACK ? ' checked' : ''}><span>${shape(t)}<b>${t.name}</b><small>${t.text}, ${t.km.toLocaleString('de-DE')} km</small></span></label>`).join('');
export const carTabs = c => CARS.map(o => `<label${o.secret ? ` id="tab-${o.id}" hidden` : ''}><input type="radio" name="car" id="k-${o.id}" value="${o.id}"><span><img src="textures/cars/${o.id}.jpg" alt="" loading="lazy"><b>${o.short}</b><small id="lk-${o.id}"></small></span></label>`).join('');
export const carNote = (c, id) => c.has(id) ? 'In deiner Garage' : SHOP[id].code ? '' : cr(SHOP[id].price);
export const myCar = id => `<img src="textures/cars/${id}.jpg" alt=""><span><small>Dein Auto</small><b>${carById(id).name}</b></span><em>Garage ›</em>`;
export function buyBox(c, id) {
  const b = c.block(id), s = SHOP[id]; if (b === 'owned' || b === 'code') return '';
  return `<button class="go" type="button" id="buycar"${b ? ' disabled' : ''}>Kaufen für ${cr(s.price)}</button><p class="fine">${b === 'money' ? `Dir fehlen noch ${cr(s.price - c.money)}.` : 'Anschauen kannst du es jetzt schon, fahren nach dem Kauf.'}</p>`;
}
export function upBox(c, id) {
  if (!c.has(id)) return ''; return `<h2>Upgrades</h2><ul class="ups">${UPS.map(u => { const lv = c.ups[id][u.id], p = upPrice(id, u.id, lv); return `<li><div><b>${u.name}</b><small>${u.text}</small></div><span class="dots" role="img" aria-label="Stufe ${lv} von 3">${'<i class="on"></i>'.repeat(lv)}${'<i></i>'.repeat(3 - lv)}</span><button type="button" class="alt" data-up="${u.id}"${p == null || p > c.money ? ' disabled' : ''}>${p == null ? 'Voll' : cr(p)}</button></li>`; }).join('')}</ul><p class="fine">Upgrades zählen in Rennen, Cup und Zeitfahren. In Online-Rennen fahren alle mit Serienautos.</p>`;
}
export const purse = c => `<span><b>Level ${c.level}</b><i class="bar"><i style="width:${Math.round(c.progress * 100)}%"></i></i></span><b>${cr(c.money)}</b>`;
const wxName = t => WEATHER[t].name;
export function cupBox(c, names, diffs) {
  const k = c.cup; if (!k) return `<p>${TRACKS.length} Rennen über je ${CUP_LAPS} Runden, eins auf jeder Strecke. Punkte: ${POINTS.join(', ')}. Der Sieger bekommt je nach Gegnern bis zu ${cr(30000)} extra.</p>`;
  return `<p>Rennen ${k.round + 1} von ${TRACKS.length}: <b>${TRACKS[k.round].name}</b>, ${wxName(k.wx[k.round])}. Gegner: ${diffs[k.diff]}.</p>${standings(k.points.map((p, i) => [i, p]).sort((a, b) => b[1] - a[1] || a[0] - b[0]), names)}<button type="button" class="alt" id="cupstop">Meisterschaft abbrechen</button>`;
}
export const standings = (t, names) => `<table class="cup"><tr><th></th><th>Fahrer</th><th>Punkte</th></tr>${t.map(([n, p], i) => `<tr class="${n ? '' : 'me'}"><td>${i + 1}</td><td>${names[n]}</td><td>${p}</td></tr>`).join('')}</table>`;
export function careerBox(c, times, fmt) {
  const nx = Object.keys(SHOP).filter(id => !c.has(id) && !SHOP[id].code).sort((a, b) => SHOP[a].price - SHOP[b].price)[0];
  return `<h2>Aufgaben</h2><ul class="tasks">${c.list().map(t => `<li><div><b>${t.text}</b><small>${t.n > 1 ? `${Math.floor(t.v)} von ${t.n}${t.unit ? ' ' + t.unit : ''}` : 'offen'}</small></div><b>${cr(t.pay)}</b><i class="bar"><i style="width:${Math.round(t.v / t.n * 100)}%"></i></i></li>`).join('')}</ul>
<h2>Medaillen im Zeitfahren</h2><table class="med"><tr><th>Strecke</th><th>Medaille</th></tr>${TRACKS.map(t => `<tr><td>${t.name}</td><td><i class="m${c.medals[t.id]}"></i>${MED[c.medals[t.id]]}</td></tr>`).join('')}</table>
<p class="fine">${TRACK.name} bei trockener Strecke: Bronze ${fmt(times[1])}, Silber ${fmt(times[2])}, Gold ${fmt(times[3])}. Jede Medaille bringt einmal Geld, zusammen bis zu ${cr(10500)} je Strecke.</p>
<h2>Bilanz</h2><p>${c.races} Rennen, ${c.wins} Siege, ${c.cups} gewonnene Meisterschaften${c.streak > 1 ? `, aktuelle Serie: ${c.streak} Siege` : ''}.</p><p>${nx ? `Nächstes Auto: ${carById(nx).name} für ${cr(SHOP[nx].price)}${c.money >= SHOP[nx].price ? ', das kannst du dir leisten' : ''}.` : 'Du besitzt alle Autos.'}</p>`;
}
export const earnBox = (r, cup, names) => `<h2>Verdient: ${cr(r.sum)}</h2><ul class="earn">${r.lines.map(([t, v]) => `<li><span>${t}</span><b>+${cr(v)}</b></li>`).join('')}<li><span>Erfahrung</span><b>+${r.xp}</b></li></ul>${r.level ? `<p class="lvl">Fahrerlevel ${r.level} erreicht!</p>` : ''}${r.unlocked.length ? `<p class="lvl">Jetzt kannst du dir leisten: ${r.unlocked.map(i => carById(i).name).join(', ')}.</p>` : ''}${cup ? `<h2>Meisterschaft${cup.done ? cup.pos === 1 ? ' gewonnen!' : `: Platz ${cup.pos}` : ''}</h2>${cup.done ? `<p>Preisgeld ${cr(cup.prize)}</p>` : ''}${standings(cup.table, names)}` : ''}`;
