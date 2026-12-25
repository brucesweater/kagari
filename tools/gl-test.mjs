// Renderer harness (22-render.js owner). Builds tools/gl-test.html from src 00-19 + 22 + 24 and takes a picture.
// node tools/gl-test.mjs --at x,z [--eye x,y,z --look x,y,z] [--time 17.5] [--q 2] [--r 200] [--out shots/22-render-x.png] [--perf] [--fx] [--w 1512 --h 982 --dpr 1]
import fs from 'fs'; import path from 'path'; import { spawnSync } from 'child_process'; import { fileURLToPath } from 'url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const A = process.argv.slice(2), opt = (n, d) => { const i = A.indexOf('--' + n); return i >= 0 ? A[i + 1] : d; };
const files = fs.readdirSync(root + '/src').filter(f => /^(([01]\d)|22|24)-.*\.js$/.test(f)).sort();
const ok = f => spawnSync('node', ['--check', root + '/src/' + f]).status === 0;
const src = files.filter(f => ok(f) || (console.log('skip', f), false)).map(f => fs.readFileSync(root + '/src/' + f, 'utf8')).join('\n;\n');
const harness = fs.readFileSync(root + '/tools/gl-test-page.js', 'utf8');
fs.writeFileSync(root + '/tools/gl-test.html', `<!doctype html><meta charset=utf-8><style>html,body{margin:0;height:100%;overflow:hidden;background:#000}canvas{width:100%;height:100%;display:block}</style><canvas id=c></canvas><script>${src}\n</script><script>${harness}</script>`);
const q = new URLSearchParams({ at: opt('at', '0,0'), time: opt('time', '17.5'), q: opt('q', '2'), r: opt('r', '300') });
for (const k of ['eye', 'look', 'fx', 'perf', 'frames', 'scale']) if (opt(k)) q.set(k, opt(k)); if (A.includes('--perf')) q.set('perf', '1'); if (A.includes('--fx')) q.set('fx', '1');
const r = spawnSync('node', [root + '/tools/shot.mjs', root + '/tools/gl-test.html', '--query', q.toString(), '--w', opt('w', '1512'), '--h', opt('h', '982'), '--dpr', opt('dpr', '1'), '--wait', 'window.DONE', '--eval', 'window.INFO', '--out', opt('out', root + '/shots/22-render-test.png'), '--timeout', '150000'], { encoding: 'utf8' });
console.log(r.stdout.split('\n').filter(l => l.trim()).slice(0, 30).join('\n'), r.stderr.slice(0, 2000));
