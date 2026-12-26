// Verkleinert three.js zu einer Datei: npm install, danach node tools/vendor.mjs. Nur nach einem Update von three.js nötig.
// Das Repository behält die lesbare Fassung (vendor/three.*.js), der Browser lädt vendor/three.min.js.
import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const v = f => fileURLToPath(new URL('../vendor/' + f, import.meta.url));
execFileSync('npx', ['--yes', 'esbuild@0.25', v('three.module.js'), '--bundle', '--format=esm', '--minify', '--target=es2022', '--legal-comments=inline', '--outfile=' + v('three.min.js')], { stdio: 'inherit' });
