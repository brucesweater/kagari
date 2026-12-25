// node tools/preview.mjs <prefab> [--v 0] [--az 35] [--el 22] [--zoom 1] [--night] [--cutx N|--cuty N|--cutz N] [--sheet] [--out shots/x.png]
// --sheet = four views in one picture (front-right, back-left, top, close front). --cut* removes everything past that cell (look inside).
// node tools/preview.mjs --list   lists prefabs with size and solid count
import { K, root } from './load.mjs'; import { render, orbit, png } from './ray.mjs';
const A = process.argv.slice(2), opt = (n, d) => { const i = A.indexOf('--' + n); return i < 0 ? d : A[i + 1] !== undefined && !A[i + 1].startsWith('--') ? A[i + 1] : true; };
if (A[0] === '--list') { for (const n in K.DEFS) { if (A[1] && !n.startsWith(A[1])) continue; const t = performance.now(), v = K.prefab(n), ms = performance.now() - t; console.log(n.padEnd(28), `${v.sx}x${v.sy}x${v.sz}`.padEnd(14), `${(v.sx / 4).toFixed(1)}x${(v.sy / 4).toFixed(1)}x${(v.sz / 4).toFixed(1)} m`.padEnd(22), 'solid', v.count(), 'variants', K.DEFS[n].variants, ms.toFixed(0) + 'ms'); } process.exit(); }
const name = A[0], v0 = K.prefab(name, +opt('v', 0)), v = new K.Vox(v0.sx, v0.sy, v0.sz); v.d.set(v0.d); for (let i = 0; i < v.d.length; i++) if (v.d[i] === 255) v.d[i] = 0;
for (const [k, ax] of [['cutx', 0], ['cuty', 1], ['cutz', 2]]) { const c = opt(k); if (c !== undefined && c !== true) for (let y = 0; y < v.sy; y++) for (let z = 0; z < v.sz; z++) for (let x = 0; x < v.sx; x++) if ([x, y, z][ax] >= +c) v.d[v.i(x, y, z)] = 0; }
const out = opt('out', root + '/shots/' + name + '.png'), night = !!opt('night');
if (opt('sheet')) { const W = 620, H = 460, S = new Uint8Array(W * 2 * H * 2 * 3), views = [[35, 18, 1], [215, 24, 1], [0, 80, 1], [8, 8, 1.6]]; views.forEach(([a, e, z], n) => { const r = render(v, orbit(v, a, e, z), W, H, { night }); for (let y = 0; y < H; y++) S.set(r.subarray(y * W * 3, (y + 1) * W * 3), ((y + (n >> 1) * H) * W * 2 + (n & 1) * W) * 3); }); png(W * 2, H * 2, S, out); }
else { const W = +opt('w', 1000), H = +opt('h', 750); png(W, H, render(v, orbit(v, +opt('az', 35), +opt('el', 22), +opt('zoom', 1)), W, H, { night }), out); }
console.log(out, `${v.sx}x${v.sy}x${v.sz} cells`, 'solid', v.count());
