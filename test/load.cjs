// Ladezeit: node test/load.cjs [ordner einer anderen Fassung zum Vergleich]. Eigener Server mit gzip, gedrosselt auf 50 Mbit/s und 40 ms wie ein DSL-Anschluss.
// Ohne Grafikkarte sind die Zeiten viel höher als auf einem echten Rechner; aussagekräftig ist nur der Vergleich.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib'); let bad = 0; const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) bad++; };
const TYPE = { '.js': 'text/javascript', '.html': 'text/html; charset=utf-8', '.woff2': 'font/woff2' };
async function measure(dir, track = 'hochwald') {
  const srv = http.createServer((q, r) => { const u = q.url.split('?')[0], f = path.join(dir, u === '/' ? 'index.html' : u); if (!f.startsWith(dir) || !fs.existsSync(f)) return r.writeHead(404).end(); r.writeHead(200, { 'content-type': TYPE[path.extname(f)] ?? 'application/octet-stream', 'content-encoding': 'gzip', 'cache-control': 'max-age=600' }); r.end(zlib.gzipSync(fs.readFileSync(f))); }).listen(0, '127.0.0.1'); await new Promise(r => srv.on('listening', r));
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), c = await b.newContext({ viewport: { width: 320, height: 200 } }), p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); await p.route(/googleapis|gstatic/, r => r.abort());
  const cd = await c.newCDPSession(p); await cd.send('Network.enable'); await cd.send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: 50e6 / 8, uploadThroughput: 1e6 }); let bytes = 0; cd.on('Network.loadingFinished', e => bytes += e.encodedDataLength);
  await p.addInitScript(track => { localStorage.setItem('hochwald.set', JSON.stringify({ track, mode: track === 'welt' ? 'roam' : 'race', gfx: '2', gfxV: 1 }));
    // Erstes und zweites Bild messen, danach steht die Schleife
    const raf = requestAnimationFrame.bind(window), t = window.__t = {}; let n = 0; window.requestAnimationFrame = f => { t.loop ??= performance.now(); if (n >= 2) return 0; return raf(x => { if (n++ >= 2) return; f(x); t['bild' + n] = performance.now(); }); };
    new MutationObserver(() => { if (document.querySelector('#cars')?.children.length) t.menu ??= performance.now(); }).observe(document, { childList: true, subtree: true }); }, track);
  await p.goto(`http://127.0.0.1:${srv.address().port}/`); await p.waitForFunction(() => window.__t.bild1 && window.__game, null, { timeout: 90000, polling: 200 }); const t = await p.evaluate(() => { const l = performance.getEntriesByType('resource').filter(e => /\.js/.test(e.name)); return { js: Math.round(Math.max(...l.map(e => e.responseEnd))), menu: Math.round(__t.menu), bild: Math.round(__t.bild1) }; });
  // Klick auf Losfahren: wie lange steht die Seite? Der Ton entsteht beim ersten Bild der Fahrt
  await p.evaluate(() => __game.ready); t.start = await p.evaluate(() => { const g = __game; g.renderer.render = () => {}; const a = performance.now(); g.begin(); try { g.snd.update(g.cars[0].car, g.active.slice(1).map(c => c.car), { x: 0, z: 0, rx: 1, rz: 0 }, true, 'dry'); } finally { return Math.round(performance.now() - a); } });
  t.kB = Math.round(bytes / 1024); await b.close(); srv.close(); return { t, errs };
}
(async () => {
  const show = (n, t) => console.log(`${n.padEnd(8)} Dateien da ${t.js} ms (${t.kB} kB), Menü ${t.menu} ms, erstes Bild ${t.bild} ms, Losfahren ${t.start} ms`), root = path.join(__dirname, '..');
  if (process.argv[2]) show('Vergleich', (await measure(path.resolve(process.argv[2]))).t);
  const { t, errs } = await measure(root); show('Jetzt', t); ok(!errs.length, 'keine Fehler ' + errs.join(' ')); ok(t.start < 400, 'Losfahren stockt nicht'); const w = await measure(root, 'welt'); show('Welt', w.t); ok(!w.errs.length, 'offene Welt ohne Fehler ' + w.errs.join(' ')); ok(w.t.bild < t.bild * 1.25 && w.t.start < 400, 'offene Welt lädt etwa so schnell wie eine Strecke'); ok(t.kB < 4700 && w.t.kB < 6600, 'Download unter 4,7 MB, offene Welt unter 6,6 MB'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
