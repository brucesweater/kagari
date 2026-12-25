// node tools/break-test.mjs [name]   Destruction tests against a flat mock world (ground top at voxel y 100).
import fs from 'fs'; import vm from 'vm';
import { K, root } from './load.mjs';
K.BREAK_TEST = true;
vm.runInThisContext(fs.readFileSync(root + '/src/30-break.js', 'utf8'), { filename: '30-break.js' });
const B = K.brk, M = K.M, H0 = 100, only = process.argv[2];
function mockWorld() {
  const cols = new Map(), key = (a, b) => a * 65536 + b;
  const mk = (cx, cz) => { const y0 = 80, ny = 420, d = new Uint8Array(1024 * ny); for (let y = 0; y < H0 - y0; y++) d.fill(y > 15 ? M.dirt : M.rock, y * 1024, (y + 1) * 1024); const c = { cx, cz, y0, ny, d, o: null, ver: 0 }; cols.set(key(cx, cz), c); return c; };
  const col = (cx, cz) => cols.get(key(cx, cz)) || mk(cx, cz);
  return { cols, col, get(x, y, z) { const c = col(x >> 5, z >> 5), yy = y - c.y0; if (yy < 0) return M.rock; if (yy >= c.ny) return 0; return c.d[(x & 31) + 32 * ((z & 31) + 32 * yy)]; },
    set(x, y, z, m) { const c = col(x >> 5, z >> 5), yy = y - c.y0; if (yy < 0 || yy >= c.ny) return 0; const i = (x & 31) + 32 * ((z & 31) + 32 * yy), o = c.d[i]; if (o === m) return o; if (!c.o) { c.o = c.d.slice(); c.oy0 = c.y0; c.ony = c.ny; } c.d[i] = m; c.ver++; return o; },
    need: () => Promise.resolve() };
}
let W;
const reset = () => { W = K.world = mockWorld(); B.groundH = () => H0; K.groundY = () => H0 / 4; B.bodies.length = 0; B.rubble.clear(); B.fires.clear(); B.stats.max = 0; };
const box = (x, y, z, w, h, d, m) => { for (let b = y; b < y + h; b++) for (let c = z; c < z + d; c++) for (let a = x; a < x + w; a++) W.set(a, b, c, m); };
const count = (x0, y0, z0, x1, y1, z1, f) => { let n = 0; for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const m = W.get(x, y, z); if (m && f(m, x, y, z)) n++; } return n; };
const notGround = (m, x, y) => y >= H0;
let spawned = 0, collapsed = 0, maxBodies = 0, nan = 0; K.on('collapse', (e) => { collapsed++; if (process.env.DBG) console.log('      collapse', JSON.stringify(e)); });
function run(maxS, label) {
  const t0 = performance.now(); let frames = 0, idle = 0, worst = 0, sum = 0, t = 0; const seen = new Set();
  for (; t < maxS; t += 1 / 60) { const a = performance.now(); B.update(1 / 60); const ms = performance.now() - a; frames++; sum += ms; if (ms > worst) worst = ms; if (ms > 14 && process.env.DBG) console.log('      slow frame', ms.toFixed(1), 'solver', B.stats.solverMs.toFixed(1), 'phys', B.stats.physMs.toFixed(1), 'bodies', B.bodies.map(b => b.n + (b.settle ? 's' : '') + (b.world ? 'w' : '') + (b.split ? 'x' : '')).join(','));
    for (const b of B.bodies) { if (!seen.has(b)) { seen.add(b); spawned++; } if (![...b.p, ...b.v, ...b.w, ...b.q].every(Number.isFinite)) nan++; }
    maxBodies = Math.max(maxBodies, B.bodies.length);
    if (!B.busy()) { if (++idle > 30) break; } else idle = 0; }
  const r = { sim: +t.toFixed(2), frames, avgMs: +(sum / frames).toFixed(2), worstMs: +worst.toFixed(1), bodies: seen.size, left: B.bodies.length, real: +((performance.now() - t0) / 1000).toFixed(2) };
  console.log('   ' + label + ' run', JSON.stringify(r)); return r;
}
const results = []; const ok = (name, cond, info) => { results.push([name, cond]); console.log((cond ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + info : '')); };
const T = (name, f) => { if (only && !name.includes(only)) return; reset(); spawned = 0; collapsed = 0; nan = 0; try { f(); } catch (e) { console.log('ERROR', name, e.stack); results.push([name, false]); } };
// ---------- structures ----------
function house(x0, z0) {   // 32 x 24 cells, walls 12 high, posts 2x2, plaster panels, beam ring, tiled roof slab with overhang
  const Wd = 32, D = 24, y = H0, h = 12;
  box(x0, y, z0, Wd, 1, D, M.floor);
  for (let x = x0; x < x0 + Wd; x++) for (const z of [z0, z0 + D - 1]) box(x, y, z, 1, h, 1, M.plaster);
  for (let z = z0; z < z0 + D; z++) for (const x of [x0, x0 + Wd - 1]) box(x, y, z, 1, h, 1, M.plaster);
  for (let x = x0; x <= x0 + Wd - 2; x += 6) for (const z of [z0, z0 + D - 2]) box(x, y, z, 2, h, 2, M.beam);
  for (let z = z0; z <= z0 + D - 2; z += 6) for (const x of [x0, x0 + Wd - 2]) box(x, y, z, 2, h, 2, M.beam);
  box(x0 + Wd - 2, y, z0 + D - 2, 2, h, 2, M.beam); box(x0 + 13, y + 1, z0 + D - 1, 6, 9, 1, 0);   // door
  for (let l = 0; l < 7; l++) { const o = 3 - l * 2; box(x0 - o, y + h + l, z0 - o, Wd + 2 * o, 1, D + 2 * o, l < 2 ? M.kawara : M.beam); }
  return { x0, z0, Wd, D };
}
function pagoda(x0, z0) {   // 24 x 24, 5 storeys of 16 cells, roofs with 4-cell eaves
  const S = 24; for (let s = 0; s < 5; s++) { const y = H0 + s * 16, i = s; // slight taper
    box(x0 + i, y, z0 + i, S - 2 * i, 1, S - 2 * i, M.floor);
    for (let a = x0 + i; a < x0 + S - i; a++) for (const z of [z0 + i, z0 + S - 1 - i]) box(a, y + 1, z, 1, 13, 1, M.plaster);
    for (let c = z0 + i; c < z0 + S - i; c++) for (const x of [x0 + i, x0 + S - 1 - i]) box(x, y + 1, c, 1, 13, 1, M.plaster);
    for (const [px, pz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) box(px ? x0 + S - 2 - i : x0 + i, y + 1, pz ? z0 + S - 2 - i : z0 + i, 2, 13, 2, M.beam);
    box(x0 + i - 4, y + 14, z0 + i - 4, S - 2 * i + 8, 2, S - 2 * i + 8, M.kawara); }
  box(x0 + 11, H0 + 80, z0 + 11, 2, 16, 2, M.bronze);
}
const centroid = (x0, z0, x1, z1, f) => { let n = 0, sx = 0, sy = 0, sz = 0; for (let y = H0; y < H0 + 140; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const m = W.get(x, y, z); if (m && f(m)) { n++; sx += x; sy += y; sz += z; } } return { n, x: sx / n, y: sy / n, z: sz / n }; };
// ---------- tests ----------
T('house loses one post', () => {
  const h = house(0, 0), roof0 = count(-4, 112, -4, 36, 119, 28, notGround);
  const t = performance.now(), n = B.sphere(1 / 4, 105 / 4, 1 / 4, .8, 5); console.log('   carved', n, 'cells in', (performance.now() - t).toFixed(2), 'ms');
  run(10, 'post'); const roof1 = count(-4, 112, -4, 36, 119, 28, notGround);
  ok('house loses one post: roof stays', roof1 >= roof0 * .99 && collapsed === 0, `roof ${roof1}/${roof0}, collapses ${collapsed}, bodies ${spawned}`);
});
let houseCells0 = null;
T('house loses a whole side', () => {
  house(0, 0); houseCells0 = count(-4, 100, -4, 36, 119, 28, notGround);
  const roofFront0 = count(-4, 112, 18, 36, 119, 28, notGround), roofBack0 = count(-4, 112, -4, 36, 119, 8, notGround);
  let n = 0; for (const y of [101.5, 104.5, 107.5, 110.5]) n += B.capsule([-1 / 4, y / 4, 22.5 / 4], [33 / 4, y / 4, 22.5 / 4], .75, 6);
  console.log('   carved', n);
  run(20, 'side'); const roofFront1 = count(-4, 112, 18, 36, 119, 28, notGround), roofBack1 = count(-4, 112, -4, 36, 119, 8, notGround);
  ok('house loses a whole side: that side falls', roofFront1 < roofFront0 * .8 && roofBack1 > roofBack0 * .8, `front roof ${roofFront1}/${roofFront0}, back roof ${roofBack1}/${roofBack0}, bodies ${spawned}, collapses ${collapsed}`);
  // mend
  const tm = performance.now(); const nm = B.mend(16 / 4, 106 / 4, 12 / 4, 14, { time: 6 }); console.log('   mend found', nm, 'cells in', (performance.now() - tm).toFixed(1), 'ms');
  run(10, 'mend'); let bad = 0, gold = 0, tot = 0;
  for (const c of W.cols.values()) { if (!c.o) continue; for (let i = 0; i < c.d.length; i++) { const y = c.y0 + ((i / 1024) | 0), x = c.cx * 32 + (i & 31), z = c.cz * 32 + ((i >> 5) & 31); if (Math.hypot(x + .5 - 16, y + .5 - 106, z + .5 - 12) > 56) continue; const o = c.o[i], d = c.d[i]; if (o) tot++; if (o === d) continue; if (d === M.goldseam && o) { gold++; continue; } bad++; } }
  ok('mend restores every original cell (apart from gold seams)', bad === 0, `wrong ${bad}, gold ${gold} of ${tot} (${(gold / tot * 100).toFixed(2)}%)`);
});
T('pagoda base cut on one side topples that way', () => {
  pagoda(0, 0); const f = m => m !== M.dirt && m !== M.rock, c0 = centroid(-80, -80, 104, 104, f);
  const n = B.capsule([26 / 4, 102 / 4, -3 / 4], [26 / 4, 102 / 4, 27 / 4], 4, 6); console.log('   carved', n);
  run(30, 'pagoda'); const c1 = centroid(-80, -80, 104, 104, f), dx = (c1.x - c0.x) / 4, dz = (c1.z - c0.z) / 4, dy = (c1.y - c0.y) / 4;
  ok('pagoda topples east (+x)', dx > 2 && dx > Math.abs(dz) && dy < -2, `centre of mass moved dx ${dx.toFixed(2)} m, dz ${dz.toFixed(2)} m, dy ${dy.toFixed(2)} m; cells ${c0.n} -> ${c1.n} (${(c1.n / c0.n * 100).toFixed(0)}%), bodies ${spawned}`);
  ok('pagoda rubble conserves material', c1.n > c0.n * .55, `${(c1.n / c0.n * 100).toFixed(0)}% of cells`);
});
T('floating roof falls', () => {
  for (const [x, z] of [[0, 0], [18, 0], [0, 18], [18, 18]]) box(x, H0, z, 2, 16, 2, M.beam);
  box(-2, H0 + 16, -2, 24, 2, 24, M.kawara); const n0 = count(-6, 100, -6, 26, 130, 26, notGround);
  let n = 0; for (const [x, z] of [[0, 0], [18, 0], [0, 18], [18, 18]]) n += B.sphere((x + 1) / 4, 108 / 4, (z + 1) / 4, .9, 5);
  const r = run(15, 'roof'); const top = count(-6, 116, -6, 26, 117, 26, notGround), n1 = count(-6, 100, -6, 26, 130, 26, notGround), low = count(-6, 100, -6, 26, 112, 26, (m, x, y) => m === M.kawara);
  ok('floating roof falls and settles as rubble', spawned >= 1 && top === 0 && low > 0 && r.left === 0, `bodies ${spawned}, kawara left high ${top}, kawara low ${low}`);
  ok('rubble conserves a plausible amount', n1 > (n0 - n) * .7, `${n1} of ${n0 - n} cells (${((n1 / (n0 - n)) * 100).toFixed(0)}%)`);
});
T('tree cut at the trunk falls', () => {
  box(0, H0, 0, 3, 44, 3, M.bark); for (let y = -9; y <= 9; y++) for (let z = -9; z <= 9; z++) for (let x = -9; x <= 9; x++) if (x * x + y * y + z * z < 81 && !(Math.abs(x - 0) < 2 && Math.abs(z) < 2 && y < 0)) W.set(1 + x, 144 + y, 1 + z, M.leafG);
  const n = B.slash([-1 / 4, 104 / 4, -1 / 4], [1, 0, 0], [0, 0, 1], 2, 2, 5, { push: [3, 0, 0] }); console.log('   slash cut', n);
  run(20, 'tree'); const hi = count(-30, 130, -30, 30, 160, 30, (m) => m === M.leafG || m === M.bark), c = centroid(-50, -50, 50, 50, m => m === M.leafG || m === M.bark);
  ok('tree falls over', spawned >= 1 && hi < 50, `cells still high ${hi}, crown/trunk centre now at y ${(c.y / 4).toFixed(1)} m, x ${(c.x / 4).toFixed(1)} m`);
});
T('castle hit by 20 blasts', () => {
  const t0 = performance.now(); box(-48, H0, -48, 96, 20, 96, M.ishigaki);
  const k0 = -20, S = 40; for (let s = 0; s < 4; s++) { const y = H0 + 20 + s * 14; box(k0, y, k0, S, 1, S, M.floor); for (let a = 0; a < S; a++) for (const b of [0, 1, S - 2, S - 1]) { box(k0 + a, y + 1, k0 + b, 1, 13, 1, s ? M.plaster : M.ishigaki); box(k0 + b, y + 1, k0 + a, 1, 13, 1, s ? M.plaster : M.ishigaki); } box(k0 - 3, y + 13, k0 - 3, S + 6, 1, S + 6, M.kawara); }
  const cells = count(-60, 100, -60, 60, 200, 60, notGround); console.log('   castle cells', cells, 'built in', (performance.now() - t0).toFixed(0), 'ms');
  let worstCarve = 0, tot = 0, nrem = 0; const rng = K.rng(5);
  for (let i = 0; i < 20; i++) { const x = rng.range(-12, 12), z = rng.range(-12, 12), y = (H0 + rng.range(18, 70)) / 4; const a = performance.now(); nrem += B.sphere(x, y, z, 2.6, 6, { by: 'test' }); const ms = performance.now() - a; tot += ms; worstCarve = Math.max(worstCarve, ms);
    for (let f = 0; f < 6; f++) B.update(1 / 60); }
  console.log(`   20 blasts removed ${nrem} cells, carve avg ${(tot / 20).toFixed(2)} ms worst ${worstCarve.toFixed(2)} ms`);
  const r = run(40, 'castle');
  ok('castle: frame budget (avg < 5 ms, worst < 14 ms)', r.avgMs < 5 && r.worstMs < 14 && worstCarve < 15, `avg ${r.avgMs} ms, worst ${r.worstMs} ms, bodies ${r.bodies}, max live ${maxBodies}`);
});
T('big carve 40000 cells', () => {
  box(-40, H0, -40, 80, 40, 80, M.ishigaki); const a = performance.now(), n = B.sphere(0, (H0 + 20) / 4, 0, 5.4, 99, { debris: .2 }); const ms = performance.now() - a;
  ok('one call removes ~40000 cells quickly', n > 30000 && ms < 40, `${n} cells in ${ms.toFixed(1)} ms`); run(10, 'big');
});
T('fire burns a street and burns out', () => {
  for (let i = 0; i < 5; i++) { const x0 = i * 30; box(x0, H0, 0, 24, 1, 20, M.floor); for (let a = 0; a < 24; a++) { box(x0 + a, H0 + 1, 0, 1, 10, 1, M.cedar); box(x0 + a, H0 + 1, 19, 1, 10, 1, M.cedar); } for (let c = 0; c < 20; c++) { box(x0, H0 + 1, c, 1, 10, 1, M.cedar); box(x0 + 23, H0 + 1, c, 1, 10, 1, M.cedar); } box(x0 - 2, H0 + 11, -2, 28, 2, 24, M.thatch); if (i < 4) box(x0 + 24, H0 + 11, 4, 6, 1, 4, M.thatch); }
  const wood0 = count(-4, 100, -4, 160, 115, 26, m => m === M.cedar || m === M.thatch || m === M.floor);
  B.ignite(1 / 4, 106 / 4, 1 / 4, 1); let maxF = 0, t = 0; for (; t < 150; t += 1 / 30) { B.update(1 / 30); maxF = Math.max(maxF, B.fires.size); if (t > 5 && !B.fires.size) break; }
  const wood1 = count(-4, 100, -4, 160, 115, 26, m => m === M.cedar || m === M.thatch || m === M.floor), lastHouse = count(120, 101, -4, 150, 115, 26, m => m === M.cedar || m === M.thatch);
  ok('fire burns most of a joined street within 150 s', wood1 < wood0 * .45 && lastHouse < 1800, `wood ${wood1}/${wood0} after ${t.toFixed(0)} s, max burning ${maxF}, last house ${lastHouse} cells left, bodies ${spawned}`);
});
T('lift and throw', () => {
  box(0, H0, 0, 2, 10, 2, M.cedar); box(-3, H0 + 10, -3, 8, 1, 8, M.cedar);
  const b = B.lift(.25, (H0 + 5) / 4, .25); ok('lift tears the whole thing loose', !!b && b.n === 40 + 64, b ? 'cells ' + b.n : 'null');
  if (!b) return; for (let i = 0; i < 30; i++) { b.held.p = [b.p[0], b.p[1] + .1, b.p[2]]; B.update(1 / 60); } B.throw(b, [8, 4, 0], 3); const r = run(15, 'throw');
  ok('thrown body lands and settles', r.left === 0 && nan === 0, `left ${r.left}`);
});
console.log('NaN states:', nan);
const bad = results.filter(r => !r[1]); console.log(bad.length ? bad.length + ' FAILED: ' + bad.map(r => r[0]).join('; ') : 'all ' + results.length + ' passed');
