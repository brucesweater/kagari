// Rig viewer: poses a fighter/folk rig and rasterises it with the software ray caster into contact sheets.
// node tools/rig.mjs <fighter id | folk:kind:seed> [--poses idle,walk:.3,run:.2,sprint,hit1:.5,...] [--az 30] [--el 10] [--cols 4] [--w 300] [--h 360] [--out shots/16-rig-x.png]
// A pose is state[:time seconds]. States: idle walk run sprint jump fall land wallrun climb glide swim, or any action name (played from t=0).
import fs from 'fs'; import vm from 'vm'; import path from 'path'; import os from 'os'; import { fileURLToPath, pathToFileURL } from 'url';
// own loader: only the core files and the rig files, so a half-written file of another builder cannot stop this tool
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
for (const f of fs.readdirSync(root + '/src').filter(f => /^(0[0-3]|1[67])-.*\.js$/.test(f)).sort()) vm.runInThisContext(fs.readFileSync(root + '/src/' + f, 'utf8'), { filename: f });
const K = globalThis.K, tmp = path.join(os.tmpdir(), 'kagari-ray-' + process.pid + '.mjs');
fs.writeFileSync(tmp, fs.readFileSync(root + '/tools/ray.mjs', 'utf8').replace(/import \{ K \} from '\.\/load\.mjs';/, 'const K = globalThis.K;'));
const { render, png } = await import(pathToFileURL(tmp).href); fs.unlinkSync(tmp);
const A = process.argv.slice(2), opt = (n, d) => { const i = A.indexOf('--' + n); return i < 0 ? d : A[i + 1]; };
const who = A[0] || 'kiln';
// several figures: kiln,stone,... (comma list) poses each with the first --poses entry
const whos = who.split(','), mkW = w => w.startsWith('folk:') ? K.makeFolk(+(w.split(':')[2] || 1), w.split(':')[1]) : K.FIGHTERS[w].rig();
let cur = whos[0]; const mk = () => mkW(cur);
let poses = (opt('poses', 'idle,walk:.25,walk:.55,run:.2,run:.37,sprint:.3,jump:.15,fall:.5,land:.12,hit1:.21,hit1:.3,hit3:.38,throw:.36,raise:.8,glide:1,swim:.6')).split(',');
if (whos.length > 1) poses = whos.map(w => w + '@' + poses[0]);
const az = +opt('az', 30) * Math.PI / 180, el = +opt('el', 8) * Math.PI / 180, W = +opt('w', 260), H = +opt('h', 340), cols = +opt('cols', Math.min(8, poses.length)), zoom = +opt('zoom', 1);
const G = .025, NX = 120, NY = 132, NZ = 120;
const LOCO = { idle: { speed: 0 }, walk: { speed: 1.5 }, run: { speed: 4.6 }, sprint: { speed: 8 }, jump: { ground: false, vy: 5 }, fall: { ground: false, vy: -7 }, wallrun: { ground: false, wall: [1, 0, 0], speed: 6 }, climb: { ground: false, wall: [0, 0, -1], speed: 0, vy: 1.2 }, glide: { ground: false, fly: true, speed: 8, vy: -1 }, swim: { water: 1.5, speed: 1.6 }, land: { } };
function pose(name, t) {
  const r = mk(), lo = LOCO[name], m = { p: [0, 0, 0], yaw: 0, speed: 0, vy: 0, ground: true, aimPitch: 0, scale: 1, ...(lo || {}) }, dt = 1 / 60;
  if (name === 'land') { for (let i = 0; i < 30; i++) r.update(dt, { ...m, ground: false, vy: -10 }); }
  if (!lo) { for (let i = 0; i < 20; i++) r.update(dt, m); r.play(name); }
  const n = Math.round(t / dt); for (let i = 0; i < n; i++) r.update(dt, m); if (n === 0) r.update(1e-4, m);
  return r;
}
function raster(r) {
  const V = { d: new Uint8Array(NX * NY * NZ), sx: NX, sy: NY, sz: NZ }, c = r.def.cell, S = [.17, .5, .83];
  for (const p of r.def.parts) { const M = r.bones.subarray(p.bone * 16, p.bone * 16 + 16), v = p.vox;
    for (let y = 0; y < v.sy; y++) for (let z = 0; z < v.sz; z++) for (let x = 0; x < v.sx; x++) { const m = v.d[x + v.sx * (z + v.sz * y)]; if (!m) continue;
      for (const a of S) for (const b of S) for (const e of S) { const P = [x + p.o[0] + 512 + a, y + p.o[1] + 512 + b, z + p.o[2] + 512 + e], w = K.m4.point(M, P);
        const i = Math.floor(w[0] / G + NX / 2), j = Math.floor(w[1] / G + 8), k = Math.floor(w[2] / G + NZ / 2); if (i >= 0 && j >= 0 && k >= 0 && i < NX && j < NY && k < NZ) V.d[i + NX * (k + NZ * j)] = m; } } }
  for (let k = 0; k < NZ; k++) for (let i = 0; i < NX; i++) if (!V.d[i + NX * (k + NZ * 7)]) V.d[i + NX * (k + NZ * 7)] = (i + k) % 8 < 4 ? K.M.flag : K.M.gravel; // floor tile at y=-8 cells... row 0
  return V;
}
const rows = Math.ceil(poses.length / cols), S = new Uint8Array(W * cols * H * rows * 3);
poses.forEach((ps, n) => {
  let [name, ts] = ps.split(':'); if (name.includes('@')) { cur = name.split('@')[0]; name = name.split('@')[1]; } else if (whos.length > 1) { cur = whos[0]; } ; if (ps.split('@').length > 1 && ps.split('@')[0].startsWith('folk')) { cur = ps.split('@')[0]; [name, ts] = ps.split('@')[1].split(':'); } const r = pose(name, +(ts || 0)), V = raster(r);
  const at = [NX / 2, 8 + +opt('ay', .9) / G, NZ / 2], R = 170 / zoom, eye = [at[0] + Math.sin(az) * Math.cos(el) * R, at[1] + Math.sin(el) * R + 6, at[2] + Math.cos(az) * Math.cos(el) * R];
  const img = render(V, { eye, at, fov: 34 }, W, H, { sky: [200, 206, 214] });
  for (let y = 0; y < H; y++) S.set(img.subarray(y * W * 3, (y + 1) * W * 3), ((y + Math.floor(n / cols) * H) * W * cols + (n % cols) * W) * 3);
});
const out = opt('out', root + '/shots/16-rig-' + who.replace(/[:,]/g, '-').slice(0, 40) + '.png'); png(W * cols, H * rows, S, out); console.log(out, poses.join(' '));
