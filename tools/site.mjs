// Look at a piece of the real country (terrain + placements).
// node tools/site.mjs <site id | x,z> [--size 160 (metres)] [--lod 1] [--az 30] [--el 30] [--zoom 1] [--night] [--eye x,y,z --look x,y,z (metres, y absolute)] [--out shots/x.png] [--w 1200 --h 800] [--fog 3000]
// lod 0 = 0.25 m cells (keep size <= 90), 1 = 0.5 m (<= 180), 2 = 1 m (<= 400), 3 = 2 m (<= 900), 4 = 4 m (whole map: size 2000)
import { K, root } from './load.mjs'; import { render, orbit, png } from './ray.mjs';
const A = process.argv.slice(2), opt = (n, d) => { const i = A.indexOf('--' + n); return i < 0 ? d : A[i + 1] !== undefined && !A[i + 1].startsWith('--') ? A[i + 1] : true; };
let t = performance.now(); K.initWorld(); console.log('world init', (performance.now() - t).toFixed(0), 'ms,', K.PL.length, 'placements');
const S = K.SITES[A[0]], [x, z] = S ? [S.x, S.z] : A[0].split(',').map(Number), size = +opt('size', 160), lod = +opt('lod', 1), cell = .25 * (1 << lod), colM = 32 * cell;
const c0 = Math.floor((x - size / 2) / colM), c1 = Math.floor((x + size / 2) / colM), d0 = Math.floor((z - size / 2) / colM), d1 = Math.floor((z + size / 2) / colM);
t = performance.now(); const cols = []; let lo = 1e9, hi = -1e9; for (let a = c0; a <= c1; a++) for (let b = d0; b <= d1; b++) { const c = K.genColumn(lod, a, b); cols.push(c); lo = Math.min(lo, c.y0); hi = Math.max(hi, c.y0 + c.ny); }
console.log(cols.length, 'columns', ((performance.now() - t) / cols.length).toFixed(1), 'ms each, height', lo * cell, 'to', hi * cell, 'm');
const V = { sx: (c1 - c0 + 1) * 32, sy: hi - lo, sz: (d1 - d0 + 1) * 32 }; V.d = new Uint8Array(V.sx * V.sy * V.sz);
for (const c of cols) for (let y = 0; y < c.ny; y++) for (let k = 0; k < 32; k++) { const s = 1 + 34 * (k + 1 + 34 * (y + 1)); V.d.set(c.d.subarray(s, s + 32), (c.cx - c0) * 32 + V.sx * ((c.cz - d0) * 32 + k + V.sz * (c.y0 - lo + y))); }
for (const c of cols) for (let k = 0; k < 32; k++) for (let i = 0; i < 32; i++) for (let y = 0; y < c.y0 - lo; y++) V.d[(c.cx - c0) * 32 + i + V.sx * ((c.cz - d0) * 32 + k + V.sz * y)] = K.M.rock;
const toC = p => [(p[0] / cell) - c0 * 32, p[1] / cell - lo, p[2] / cell - d0 * 32]; let cam;
if (opt('eye')) cam = { eye: toC(opt('eye').split(',').map(Number)), at: toC(opt('look').split(',').map(Number)), fov: +opt('fov', 60) };
else { const gy = K.groundY(x, z); cam = orbit(V, +opt('az', 30), +opt('el', 30), +opt('zoom', 1.5), 35, toC([x, gy, z])); }
const W = +opt('w', 1200), H = +opt('h', 800), out = opt('out', root + '/shots/site-' + A[0] + '.png'); t = performance.now();
png(W, H, render(V, cam, W, H, { night: !!opt('night'), fog: opt('fog') ? +opt('fog') / cell : 0 }), out); console.log('render', (performance.now() - t).toFixed(0), 'ms ->', out);
