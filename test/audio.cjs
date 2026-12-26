// Klang messen: node test/audio.cjs [ordner für WAV] (Server muss laufen). Fährt je Wetter dieselbe Strecke und rechnet den Ton ohne Lautsprecher aus.
const { chromium } = require('playwright'), fs = require('node:fs'), out = process.argv[2]; let bad = 0; const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), r = {};
  const one = async type => { const p = await b.newPage({ viewport: { width: 640, height: 360 } }); p.on('pageerror', e => ok(false, e.message + e.stack));
  await p.addInitScript(() => { window.__test = true; window.__auto = true; localStorage.setItem('hochwald.set', JSON.stringify({ gfx: '0', gfxV: 1 })); }); await p.goto('http://localhost:5173/'); await p.waitForFunction(() => window.__game, null, { timeout: 60000 });
  // Fahrt aufzeichnen: 60 Bilder je Sekunde, ohne Zeichnen
  await p.evaluate(() => { __game.renderer.render = () => {};
    window.record = (type, sec) => { const g = __game; document.querySelector('#w-' + type).click(); g.begin(); const fr = []; for (let i = 0; i < sec * 60; i++) { g.tick(); g.tick(); const m = g.cars[0].car, s = k => ({ x: k.x, z: k.z, vx: k.vx, vz: k.vz, rpm: k.rpm }); fr.push({ car: { ...s(m), speed: m.speed, yaw: m.yaw, thr: m.thr, shiftT: m.shiftT, gear: m.gear, hit: m.hit, w: m.w.map(w => ({ surf: w.surf, slip: w.slip, Fz: w.Fz, water: w.water || 0 })) }, riv: g.active.slice(1).map(c => s(c.car)), level: g.wx.level }); } return fr; };
    window.play = async (fr, type, { from = 0, sec = fr.length / 60, inside = false, still = false, vol = .6, beep = false, crash = false, pops = false } = {}) => {
      const { Sound } = await import('./js/audio.js'), R = 44100, c = new OfflineAudioContext(2, sec * R, R), s = new Sound(5), t0 = performance.now(); s.vol = vol; s.start(c); const build = performance.now() - t0;
      const step = i => { let f = fr[Math.min(fr.length - 1, Math.round(from * 60) + i)]; if (still) f = { ...f, riv: [], car: { ...f.car, speed: 0, vx: 0, vz: 0, rpm: 1100, thr: 0, hit: 0, w: f.car.w.map(w => ({ ...w, slip: 0, water: 0 })) } }; if (crash && i >= 60) f = { ...f, car: { ...f.car, hit: 20 * .9 ** ((i - 60) * 2) } }; const k = f.car; if (pops && i > 40 && i % 9 === 0) s.pop(1); s.update(k, f.riv, { x: k.x - Math.sin(k.yaw) * 6, z: k.z - Math.cos(k.yaw) * 6, rx: Math.cos(k.yaw), rz: -Math.sin(k.yaw) }, true, type, f.level, inside); };
      step(0); if (beep) c.suspend(1).then(() => { s.beep(1040, .6); c.resume(); }); for (let i = 1; i < sec * 60 - 1; i++) c.suspend((i + .4) / 60).then(() => { step(i); c.resume(); }); const a = await c.startRendering();
      // Kennwerte: Spitze, Effektivwert gesamt, 2-8 kHz und größter Sprung zwischen Nachbarwerten; erste halbe Sekunde (Einblenden) zählt nicht mit
      const o = new OfflineAudioContext(2, a.length, R), q = o.createBufferSource(), h = o.createBiquadFilter(), l = o.createBiquadFilter(); q.buffer = a; h.type = 'highpass'; h.frequency.value = 2000; l.frequency.value = 8000; q.connect(h).connect(l).connect(o.destination); q.start(); const z = await o.startRendering();
      const db = v => +(20 * Math.log10(v + 1e-9)).toFixed(1), rms = (x, i0, i1) => { let e = 0; for (const ch of [0, 1]) { const d = x.getChannelData(ch); for (let i = i0; i < i1; i++) e += d[i] * d[i]; } return Math.sqrt(e / 2 / (i1 - i0)); };
      let peak = 0, over = 0, nan = 0; for (const ch of [0, 1]) for (const v of a.getChannelData(ch)) { const m = Math.abs(v); if (!(m >= 0)) nan++; if (m > peak) peak = m; if (m > 1) over++; }
      const secs = []; for (let i = 1; i < sec; i++) secs.push(db(rms(a, i * R, Math.min(a.length, (i + 1) * R))));
      const seam = Math.max(...[s.rain, s.roof, s.crunch].map(l => { const d = l.s.buffer.getChannelData(0), n = d.length; let e = 0; for (let i = 1; i < n; i++) e = Math.max(e, Math.abs(d[i] - d[i - 1])); return Math.abs(d[0] - d[n - 1]) / e; }));
      window.wav = a; return { seam: +seam.toFixed(2), build: Math.round(build), peak: +peak.toFixed(3), over, nan, rms: db(rms(a, R / 2, a.length)), high: db(rms(z, R / 2, a.length)), secs };
    };
    window.wav16 = () => { const a = window.wav, L = a.getChannelData(0), Q = a.getChannelData(1), o = new Int16Array(a.length * 2); for (let i = 0; i < a.length; i++) { o[i * 2] = Math.max(-1, Math.min(1, L[i])) * 32767; o[i * 2 + 1] = Math.max(-1, Math.min(1, Q[i])) * 32767; } const u = new Uint8Array(o.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
  });
  const save = async n => { if (!out) return; const d = Buffer.from(await p.evaluate(() => wav16()), 'base64'), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + d.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(44100, 24); h.writeUInt32LE(176400, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(d.length, 40); fs.writeFileSync(`${out}/${n}.wav`, Buffer.concat([h, d])); };
    await p.evaluate(([t]) => { window.fr = record(t, 110); }, [type]); const go = (o, t = type) => p.evaluate(([t, o]) => play(fr, t, o), [t, o]);
    r[type] = { still: await go({ sec: 6, still: true }), stillLate: await go({ from: 100, sec: 6, still: true }), drive: await go({ from: 0, sec: 24 }) }; await save(type); r[type].late = await go({ from: 92, sec: 14 }); r[type].inside = await go({ from: 92, sec: 14, inside: true }); r[type].loud = await go({ from: 92, sec: 14, vol: 1 }); r[type].beep = await go({ from: 100, sec: 3, still: true, vol: 1, beep: true }); r[type].crash = await go({ from: 92, sec: 3, vol: 1, crash: true });
    r[type].pops = await go({ from: 92, sec: 3, vol: 1, pops: true });
    if (type !== 'dry') r[type].asDry = await go({ from: 92, sec: 14 }, 'dry');
    for (const [k, v] of Object.entries(r[type])) console.log(type.padEnd(5), k.padEnd(10), JSON.stringify({ ...v, secs: undefined }), k === 'drive' ? v.secs.join(' ') : '');
    for (const [k, v] of Object.entries(r[type])) ok(!v.nan && !v.over, `${type} ${k}: Spitze ${v.peak}, keine Übersteuerung`);
    ok(r[type].drive.seam < .8, `${type}: Schleifen ohne Knacks am Übergang (${r[type].drive.seam} des größten normalen Sprungs)`); await p.close(); };
  await Promise.all(['dry', 'rain', 'snow'].map(one)); // gleichzeitig, sonst dauert es dreimal so lange
  ok(r.rain.still.high > r.dry.still.high + 10, `Regen im Stand hörbar: Höhen ${r.rain.still.high} statt ${r.dry.still.high} dB`);
  ok(r.rain.stillLate.high > r.rain.still.high + 1.5, `Regen wird stärker: ${r.rain.still.high} auf ${r.rain.stillLate.high} dB`);
  ok(r.rain.late.high > r.rain.asDry.high + 5, `Regen in voller Fahrt: Höhen ${r.rain.late.high} statt ${r.rain.asDry.high} dB`);
  ok(r.snow.still.rms > r.dry.still.rms + 1, `Schneewind im Stand: ${r.snow.still.rms} statt ${r.dry.still.rms} dB`);
  for (const t of ['rain', 'snow']) ok(Math.abs(r[t].late.rms - r[t].asDry.rms) < 4, `${t}: Gesamtlautstärke ${r[t].late.rms} statt ${r[t].asDry.rms} dB`);
  await b.close(); process.exit(bad ? 1 : 0); })();
