// Tonregler für Menü und Pause: Gesamtlautstärke und je eine Geräuschgruppe. Werte in Prozent, 100 = Grundabmischung.
export const GROUPS = [['motor', 'Motor'], ['pops', 'Auspuffknallen'], ['tyres', 'Reifen und Aufprall'], ['weather', 'Regen und Wind'], ['rivals', 'Gegner'], ['voice', 'Navi-Stimme']];
const max = k => k === 'voice' ? 100 : 200, clean = (v, k) => v == null || !Number.isFinite(+v) ? 100 : Math.min(max(k), Math.max(0, +v));
// Quadratisch: der Regler wirkt dann über den ganzen Weg etwa gleichmäßig
export const gain = v => (v / 100) ** 2;
// set: gespeicherte Einstellungen, save: speichern, say(Lautstärke): Hörprobe der Navi-Stimme
export function mixer(set, snd, save, say) {
  const mix = set.mix = Object.fromEntries(GROUPS.map(([k]) => [k, clean(set.mix?.[k], k)])), boxes = [...document.querySelectorAll('.mixer')];
  const row = (k, name, top) => `<label class="vol"><span>${name}</span><input type="range" data-mix="${k}" min="0" max="${top}" step="${k === 'all' ? 1 : 5}"><output></output></label>`;
  for (const b of boxes) b.innerHTML = row('all', 'Lautstärke', 100) + `<details><summary>Einzelne Geräusche</summary>${GROUPS.map(([k, n]) => row(k, n, max(k))).join('')}<button class="alt" type="button">Auf Standard setzen</button></details>`;
  const show = () => {
    snd.vol = set.vol / 100; for (const k in snd.mix) snd.mix[k] = gain(mix[k]);
    for (const e of document.querySelectorAll('[data-mix]')) { const k = e.dataset.mix, off = k === 'voice' && !set.voice; e.value = k === 'all' ? set.vol : mix[k]; e.disabled = off; e.nextElementSibling.textContent = off ? 'aus' : e.value + ' %'; }
  };
  for (const b of boxes) {
    b.addEventListener('input', e => { const k = e.target.dataset.mix; if (!k) return; if (k === 'all') set.vol = +e.target.value; else mix[k] = +e.target.value; save(); show(); if (k !== 'voice') snd.preview(k); });
    b.addEventListener('change', e => { if (e.target.dataset.mix === 'voice') say(set.vol / 100 * gain(mix.voice)); });
    b.querySelector('button').onclick = () => { for (const [k] of GROUPS) mix[k] = 100; save(); show(); snd.preview('all'); };
  }
  show(); return show;
}
