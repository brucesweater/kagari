// KAGARI build: joins src/style.css and src/*.js (name order) into dist/index.html (one inline script).
// node build.mjs [--out dist/index.html] [--extra tools/file.js ...]   Files failing `node --check` are skipped with a warning.
import fs from 'fs'; import path from 'path'; import { spawnSync } from 'child_process'; import { fileURLToPath } from 'url';
const root = path.dirname(fileURLToPath(import.meta.url)), A = process.argv.slice(2), opt = (n, d) => { const i = A.indexOf('--' + n); return i >= 0 ? A[i + 1] : d; };
const extras = A.flatMap((a, i) => a === '--extra' ? [A[i + 1]] : []);
const out = path.resolve(root, opt('out', 'dist/index.html'));
const src = root + '/src', base = opt('base') && path.resolve(root, opt('base')), own = (opt('own', '') || '').split(',').filter(Boolean);
// --base base --own a.js,b.js : take only your own files from src/, everything else from the frozen copy in base/
const at = f => base && !own.includes(f) && fs.existsSync(base + '/' + f) ? base + '/' + f : src + '/' + f;
const names = [...new Set([...(base ? fs.readdirSync(base) : fs.readdirSync(src)), ...own])].filter(f => /\.js$/.test(f) && fs.existsSync(at(f))).sort(), files = names.map(at).concat(extras.map(f => path.resolve(root, f)));
let js = '', skipped = [], used = [];
for (const f of files) {
  const r = spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' });
  if (r.status !== 0) { skipped.push(path.basename(f)); console.warn('WARNING: skipped ' + path.basename(f) + ' (syntax error)\n' + (r.stderr || '').split('\n').slice(0, 6).join('\n')); continue; }
  js += '\n/* ===== ' + path.basename(f) + ' ===== */\n' + fs.readFileSync(f, 'utf8') + '\n;'; used.push(path.basename(f));
}
js = js.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
const css = fs.existsSync(at('style.css')) ? fs.readFileSync(at('style.css'), 'utf8').replace(/<\/style/gi, '<\\/style') : '';
let html = fs.readFileSync(at('index.html'), 'utf8');
html = html.replace('/*STYLE*/', () => css).replace('/*CODE*/', () => js);
fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, html);
console.log('built ' + path.relative(root, out) + ' ' + (html.length / 1024).toFixed(0) + ' KB from ' + used.length + ' files' + (skipped.length ? '; SKIPPED ' + skipped.join(', ') : ''));
