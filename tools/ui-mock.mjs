// 41-ui owner: builds tools/ui-mock.html (shared 00-02 + 16-17 files, a fake engine with a painted dusk scene, 40-audio, 41-ui) and takes pictures.
// node tools/ui-mock.mjs [--screen title|load|select|play|pause|map|settings|how|defeat|victory] [--lang zh] [--touch] [--w 1440 --h 900] [--out shots/ui-x.png] [--steps file.mjs]
import fs from 'fs'; import path from 'path'; import { spawnSync } from 'child_process'; import { fileURLToPath } from 'url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), A = process.argv.slice(2), opt = (n, d) => { const i = A.indexOf('--' + n); return i >= 0 ? A[i + 1] : d; };
const rd = f => fs.readFileSync(root + '/' + f, 'utf8');
const shared = ['00-core.js', '01-vox.js', '02-land.js', '16-rig.js', '17-fighters.js'].filter(f => spawnSync('node', ['--check', root + '/src/' + f]).status === 0).map(f => rd('src/' + f)).join('\n;\n');
const mock = rd('tools/ui-mock-engine.js');
let html = rd('src/index.html').replace('/*STYLE*/', () => rd('src/style.css')).replace('/*CODE*/', () => shared + '\n;\n' + mock + '\n;\n' + rd('src/40-audio.js') + '\n;\n' + rd('src/41-ui.js') + '\n;\nwindow.MOCKBOOT();');
fs.writeFileSync(root + '/tools/ui-mock.html', html);
const q = new URLSearchParams({ screen: opt('screen', 'title'), lang: opt('lang', 'en'), touch: A.includes('--touch') ? '1' : '0', silent: '1' });
const args = [root + '/tools/shot.mjs', root + '/tools/ui-mock.html', '--query', q.toString(), '--w', opt('w', '1440'), '--h', opt('h', '900'), '--wait', 'window.MOCKREADY', '--out', opt('out', root + '/shots/ui-' + opt('screen', 'title') + '.png'), '--timeout', '60000'];
if (A.includes('--touch')) args.push('--mobile'); if (opt('steps')) args.push('--steps', opt('steps')); for (const e of A.flatMap((a, i) => a === '--eval' ? [A[i + 1]] : [])) args.push('--eval', e);
const r = spawnSync('node', args, { encoding: 'utf8' }); console.log(r.stdout.trim().split('\n').slice(-14).join('\n'), r.stderr.slice(0, 800));
