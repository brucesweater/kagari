// 40-audio owner: renders every sound, bed and music mood in an OfflineAudioContext (headless Chrome, muted) and prints levels.
// node tools/audio-test.mjs [names...]
import fs from 'fs'; import path from 'path'; import { spawnSync } from 'child_process'; import { fileURLToPath } from 'url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = ['00-core.js', '02-land.js', '40-audio.js'].map(f => fs.readFileSync(root + '/src/' + f, 'utf8')).join('\n;\n');
const only = process.argv.slice(2);
const test = `window.RUN = (async () => { const A = K.audio, out = {}, only = ${JSON.stringify(only)};
  for (const n of A.NAMES) if (!only.length || only.includes(n)) { const long = /collapse|thunder|bell|quake|boss|rebuild/.test(n); out[n] = await A.render(n, {size: 1}, long ? 9 : 3); if (/break_|collapse|land|bell/.test(n)) out[n + '@2'] = await A.render(n, {size: 2}, 10); }
  if (!only.length || only.includes('beds')) for (const b of A.BEDS) out['bed:' + b] = await A.renderAmb(b, 4);
  if (!only.length || only.includes('music')) for (const m of A.MOODS) out['music:' + m] = await A.renderMusic(m, 24);
  if (!only.length || only.includes('switch')) { out['switch:town>fight'] = await A.renderMusic('town', 30, 'fight'); out['switch:wild>night'] = await A.renderMusic('wild', 40, 'night'); }
  if (only.includes('form')) out['form:town'] = await A.renderMusic('town', 56);
  if (!only.length || only.includes('mix')) out.mix = await A.renderMix(8);
  window.OUT = out; return 1; })();`;
fs.writeFileSync(root + '/tools/audio-test.html', `<!doctype html><meta charset=utf-8><body><div id=ui></div><script>${src}\n${test}</script>`);
const r = spawnSync('node', [root + '/tools/shot.mjs', root + '/tools/audio-test.html', '--wait', 'window.OUT', '--eval', 'JSON.stringify(window.OUT)', '--timeout', '240000'], { encoding: 'utf8' });
const line = r.stdout.split('\n').find(l => l.startsWith('=>'));
if (!line) { console.log(r.stdout, r.stderr); process.exit(1); }
const o = JSON.parse(JSON.parse(line.slice(3)));
for (const [k, v] of Object.entries(o)) console.log(k.padEnd(18), 'peak', String(v.peakDb).padStart(6), 'rms', String(v.rmsDb).padStart(6), 'len', String(v.len).padStart(5), 'edge', v.edgeStart, v.edgeEnd, 'zc', v.zcHz, 'bands', v.bands.join('/'), (v.peakDb > -1 ? ' <-- HOT' : '') + (v.edgeStart > .05 ? ' <-- CLICK?' : '') + (v.env ? '\n   env dB/s ' + v.env.join(' ') : ''));
