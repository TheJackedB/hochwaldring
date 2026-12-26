// Tonregler: node test/mixer.cjs <ordner> (Server muss laufen). Prüft Regler, Speichern, Hörprobe und die Wirkung je Geräuschgruppe
const { chromium } = require('playwright'), out = process.argv[2] || '.'; let bad = 0; const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage({ viewport: { width: 1280, height: 800 } }); p.on('pageerror', e => ok(false, e.message + e.stack));
  await p.addInitScript(() => { window.__test = true; if (!localStorage.getItem('hochwald.set')) localStorage.setItem('hochwald.set', JSON.stringify({ gfx: '0', gfxV: 1, vol: 45, voice: true, mix: { motor: 'x', pops: 900 } })); window.said = []; speechSynthesis.speak = u => said.push(u.volume); });
  const load = async () => { await p.waitForFunction(() => window.__game, null, { timeout: 60000 }); await p.evaluate(() => { __game.renderer.render = () => {}; }); };
  await p.goto('http://localhost:5173/', { timeout: 60000 }); await load(); p.setDefaultTimeout(8000);
  const put = (box, k, v) => p.evaluate(([box, k, v]) => { const e = document.querySelector(`${box} [data-mix=${k}]`); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, [box, k, v]), val = (box, k) => p.evaluate(([box, k]) => document.querySelector(`${box} [data-mix=${k}]`).value, [box, k]), st = () => p.evaluate(() => JSON.parse(localStorage.getItem('hochwald.set')));
  ok(await val('#menu', 'all') === '45' && await val('#menu', 'motor') === '100' && await val('#menu', 'pops') === '200', 'alte Lautstärke bleibt, kaputte Werte werden bereinigt');
  await put('#menu', 'motor', 60); await put('#menu', 'all', 70); await put('#menu', 'pops', 100); let s = await st(); ok(s.vol === 70 && s.mix.motor === 60, 'Menü speichert'); ok(await val('#pause', 'motor') === '60' && await val('#pause', 'all') === '70', 'Pause zeigt dieselben Werte');
  await put('#menu', 'voice', 50); ok(Math.abs(await p.evaluate(() => said.at(-1)) - .7 * .25 * 1.5) < .01, 'Navi-Stimme spricht Hörprobe in eingestellter Lautstärke');
  await p.evaluate(() => { document.querySelector('#voice').click(); }); ok(await p.evaluate(() => document.querySelector('#menu [data-mix=voice]').disabled), 'Regler der Navi-Stimme ist aus, wenn die Stimme aus ist');
  await p.click('#tabs [data-tab=opts]'); await p.click('#menu .mixer summary'); await p.locator('#menu .mixer button').scrollIntoViewIfNeeded(); await p.screenshot({ path: `${out}/mixer-menu.png` });
  await p.evaluate(() => { __game.begin(); __game.render(.1); }); await p.keyboard.press('Escape'); await put('#pause', 'tyres', 30); ok((await st()).mix.tyres === 30, 'Pause speichert'); await p.click('#pause .mixer summary'); await p.screenshot({ path: `${out}/mixer-pause.png` });
  ok(await p.evaluate(() => [...document.querySelectorAll('.mixer')].every(e => e.scrollWidth <= e.clientWidth)), 'Regler passen in die Breite');
  await p.reload({ timeout: 60000 }); await load(); ok(await val('#menu', 'motor') === '60' && await val('#menu', 'tyres') === '30' && await val('#menu', 'all') === '70', 'Werte bleiben nach Neuladen');
  await p.evaluate(() => document.querySelector('#menu .mixer button').click()); s = await st(); ok(Object.values(s.mix).every(v => v === 100) && s.vol === 70, 'Standard setzt nur die einzelnen Geräusche zurück');
  // Klang ohne Lautsprecher rechnen: jede Gruppe allein, je einmal in Fahrt und als Hörprobe
  const r = await p.evaluate(async () => {
    const { Sound } = await import('./js/audio.js'), { gain } = await import('./js/mixer.js'), G = ['motor', 'pops', 'tyres', 'weather', 'rivals'], spec = __game.cars[0].car.spec, R = 44100, w = (slip, water) => [0, 1, 2, 3].map(() => ({ surf: 0, slip, Fz: 4000, water }));
    const run = async ({ mix = {}, demo = null, weather = 'dry', vol = .6, drive = true, change = null }) => {
      const c = new OfflineAudioContext(2, 3 * R, R), s = new Sound(5); s.vol = vol; Object.assign(s.mix, mix); s.start(c); s.start = () => {}; const car = { spec, x: 0, z: 0, vx: 0, vz: 30, speed: 30, rpm: 6000, thr: 1, shiftT: 0, gear: 3, hit: 0, w: w(1.7, .5) };
      const step = i => { if (demo && i === 30) s.preview(demo); if (drive && i % 24 === 12) s.pop(1); if (change && i === 90) Object.assign(s.mix, change); s.update(car, [{ ...car, x: 4, z: 6 }], { x: 0, z: -6, rx: 1, rz: 0 }, drive, weather, 1); };
      step(0); for (let i = 1; i < 178; i++) c.suspend((i + .4) / 60).then(() => { step(i); c.resume(); }); const a = await c.startRendering(), d = a.getChannelData(0); const db = (x, y) => { let e = 0; for (let i = x * R | 0; i < y * R; i++) e += d[i] ** 2; return +(10 * Math.log10(e / ((y - x) * R) + 1e-12)).toFixed(1); }; let peak = 0; for (const v of d) peak = Math.max(peak, Math.abs(v)); return { all: db(.6, 1.4), late: db(2.4, 2.9), peak: +peak.toFixed(3) };
    };
    const zero = Object.fromEntries(G.map(k => [k, 0])), o = { none: await run({ mix: zero, weather: 'rain' }), loud: await run({ mix: Object.fromEntries(G.map(k => [k, gain(200)])), weather: 'rain', vol: 1 }), live: await run({ mix: { ...zero, motor: 1 }, change: { motor: gain(50) } }), idle: await run({ drive: false }), solo: {}, demo: {} };
    await Promise.all(G.map(async k => { o.solo[k] = await run({ mix: { ...zero, [k]: 1 }, weather: 'rain' }); o.demo[k] = await run({ demo: k, drive: false }); })); o.demo.all = await run({ demo: 'all', drive: false }); return o;
  }); console.log(JSON.stringify(r));
  ok(r.none.all < -80, `alle Gruppen auf 0: still (${r.none.all} dB)`); for (const [k, v] of Object.entries(r.solo)) ok(v.all > -50, `${k} allein hörbar (${v.all} dB)`);
  ok(r.live.all - r.live.late > 4, `Motor von 100 auf 50 % wirkt während der Fahrt: ${r.live.all} auf ${r.live.late} dB`); ok(r.loud.peak <= .981, `alles auf Anschlag: Spitze ${r.loud.peak}`);
  ok(r.idle.all < -80, 'ohne Verstellen bleibt das Menü still'); for (const [k, v] of Object.entries(r.demo)) ok(v.all > -50 && v.late < -45, `Hörprobe ${k}: ${v.all} dB, danach still (${v.late} dB)`);
  await b.close(); process.exit(bad ? 1 : 0); })();
