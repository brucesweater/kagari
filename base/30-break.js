'use strict';
/* 30-break.js  DESTRUCTION (SPEC section 10). Page only, but also runs in Node for tests (K.BREAK_TEST).
   K.brk: sphere capsule slash material (carving), structure solver (time-sliced flood + layer stress + span check),
   rigid voxel bodies (contacts, split, settle to rubble), lift/throw/chunk/hush/impulse, place, mend, fire.
   Main loop calls K.brk.update(dt). Units: metres in the API, voxels (0.25 m) inside. */
if (K.IS_PAGE || K.BREAK_TEST) {
  const B = K.brk = {};
  const VS = 0.25, G = 9.81, CELLKG = 15.6;
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  /* ---------- material tables ---------- */
  const HARD = new Float32Array(256), BURN = new Float32Array(256), MASS = new Float32Array(256), SOLID = new Uint8Array(256), KIND = new Uint8Array(256);
  // kinds: 1 wood 2 stone 3 earth 4 glass 5 paper/cloth 6 plaster 7 leaf 8 metal 9 tile
  const SNDK = ['stone', 'wood', 'stone', 'earth', 'glass', 'cloth', 'stone', 'leaf', 'metal', 'stone'];
  let NM = 0;
  const mats = () => {
    if (NM === K.MATS.length) return; NM = K.MATS.length;
    for (let i = 1; i < NM; i++) { const t = K.MATS[i]; if (!t) continue; HARD[i] = t.hard; BURN[i] = t.burn || 0; MASS[i] = t.mass ?? 1.5; SOLID[i] = t.liquid ? 0 : 1;
      const n = t.name, s = t.snd; KIND[i] = /^(plaster|plasterO|mudwall)$/.test(n) ? 6 : /^(kawara|copper|ridge)/.test(n) ? 9 : s === 'wood' ? 1 : s === 'stone' ? 2 : s === 'earth' ? 3 : s === 'glass' ? 4 : s === 'cloth' ? 5 : s === 'leaf' ? 7 : s === 'metal' ? 8 : 0; }
    SOLID[0] = 0; SOLID[255] = 0;
  };
  B.stats = { bodies: 0, cells: 0, fires: 0, ms: 0, avg: 0, max: 0, solverMs: 0, physMs: 0, cubes: 0, broken: 0, jobs: 0 };
  B.lim = { bodies: 40, cells: 400000, flood: 320000, solverMs: 3, physMs: 4, cubesFrame: 900, fires: 900, settlePerFrame: 25000 };
  B.bodies = [];
  /* ---------- world access with a column cache ---------- */
  const W = () => K.world;
  const CC = new Map(); let lcx = 1e9, lcz = 1e9, lcol = null;
  const colAt = (cx, cz) => { if (cx === lcx && cz === lcz) return lcol; const k = (cx + 4096) * 8192 + cz + 4096; let c = CC.get(k); if (c === undefined) { c = W().col ? W().col(cx, cz) : null; CC.set(k, c); } lcx = cx; lcz = cz; lcol = c; return c; };
  const flushCC = () => { CC.clear(); lcx = 1e9; lcol = null; };
  const rd = (x, y, z) => { const c = colAt(x >> 5, z >> 5); if (!c) return W().get(x, y, z); const yy = y - c.y0; if (yy < 0) return K.M.rock; if (yy >= c.ny) return 0; return c.d[(x & 31) + 32 * ((z & 31) + 32 * yy)]; };
  const loaded = (x, z) => !!colAt(x >> 5, z >> 5);
  const wr = (x, y, z, m) => { const o = W().set(x, y, z, m); return o; };
  const claimed = new Set();   // cells already handed to a body that is still waiting for its mesh
  const solidAt = (x, y, z) => { const m = rd(x, y, z); return SOLID[m] === 1 && (claimed.size === 0 || !claimed.has(KEY(x, y, z))); };
  const solid = m => SOLID[m] === 1;
  /* natural ground: below the terrain top of that column (K.ground, same as the generator); cached per column */
  const GH = new Map(), go = {};
  B.groundH = (x, z) => { K.ground(x + .5, z + .5, go); return Math.round(go.h * 4); };
  const gh = (x, z) => { const k = (x + 16384) * 32768 + z + 16384; let h = GH.get(k); if (h === undefined) { if (GH.size > 600000) GH.clear(); h = B.groundH(x, z); GH.set(k, h); } return h; };
  const fixedAt = (x, y, z) => y < gh(x, z) || !loaded(x, z);
  B.fixed = (x, y, z) => fixedAt(Math.floor(x * 4), Math.floor(y * 4), Math.floor(z * 4));
  const KEY = (x, y, z) => ((y + 64) * 16384 + (z + 8192)) * 16384 + (x + 8192);
  const UNKEY = (k, o) => { o[0] = k % 16384 - 8192; k = Math.floor(k / 16384); o[2] = k % 16384 - 8192; o[1] = Math.floor(k / 16384) - 64; return o; };
  /* ---------- growable int lists ---------- */
  class IL { constructor(n = 1024) { this.a = new Int32Array(n); this.n = 0; }
    room(k) { if (this.n + k > this.a.length) { const t = new Int32Array(Math.max(this.a.length * 2, this.n + k)); t.set(this.a); this.a = t; } }
    p3(x, y, z) { this.room(3); const a = this.a; a[this.n++] = x; a[this.n++] = y; a[this.n++] = z; }
    p4(x, y, z, m) { this.room(4); const a = this.a; a[this.n++] = x; a[this.n++] = y; a[this.n++] = z; a[this.n++] = m; } }
  /* ---------- open addressing hash (cells -> int), O(1) reset ---------- */
  const HB = 20, HS = 1 << HB, HM = HS - 1, HK = new Uint32Array(HS), HG = new Uint32Array(HS), HV = new Int32Array(HS);
  let hgen = 1, hox = 0, hoy = 0, hoz = 0;
  const hReset = (x, y, z) => { if (++hgen > 4e9) { HG.fill(0); hgen = 1; } hox = x - 1024; hoy = y - 512; hoz = z - 1024; };
  const hKey = (x, y, z) => { const a = x - hox, b = y - hoy, c = z - hoz; if (a < 0 || a > 2047 || b < 0 || b > 1023 || c < 0 || c > 2047) return -1; return (a | c << 11 | b << 22) >>> 0; };
  const hGet = k => { let i = Math.imul(k, 0x9E3779B1) >>> (32 - HB); for (;;) { if (HG[i] !== hgen) return 0; if (HK[i] === k) return HV[i]; i = (i + 1) & HM; } };
  const hSet = (k, v) => { let i = Math.imul(k, 0x9E3779B1) >>> (32 - HB); for (;;) { if (HG[i] !== hgen) { HG[i] = hgen; HK[i] = k; HV[i] = v; return; } if (HK[i] === k) { HV[i] = v; return; } i = (i + 1) & HM; } };
  const N6 = [[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0]];   // down last -> popped first
  /* ---------- small helpers ---------- */
  let seed = 12345; const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  B.rnd = rnd;
  let dustTick = 0;
  // dust: about a third of the puffs, smaller, darker, kept near the ground so a collapse never whites out the screen
  const fx = (kind, x, y, z, o) => { try { if (!K.fx || !K.fx.puff) return;
    if (kind === 'dust' && o) { const n0 = o.n || 8; o = Object.assign({}, o); o.n = Math.max(1, Math.round(n0 / 3)); o.size = (o.size || .6) * .55; o.life = Math.min(o.life || 2, 2.2); o.spread = Math.min(o.spread || 1, 3); o.up = Math.min(o.up ?? .3, .25);
      const c = o.color || [.6, .55, .48]; o.color = [c[0] * .62, c[1] * .6, c[2] * .58]; o.alpha = .55;
      const g = K.groundY ? K.groundY(x, z) : null; if (g != null && isFinite(g) && y > g + 1.2) { if ((dustTick = (dustTick + 1) & 1)) return; o.n = Math.max(1, o.n >> 1); y = Math.max(g + .5, y - (y - g) * .6); } }
    K.fx.puff(kind, x, y, z, o); } catch (e) {} };
  let cubeUsed = 0; const cubes = list => { if (!list.length) return; const room = B.lim.cubesFrame - cubeUsed; if (room <= 0) return; if (list.length > room) list.length = room; cubeUsed += list.length; B.stats.cubes += list.length; try { K.fx && K.fx.cubes && K.fx.cubes(list); } catch (e) {} };
  const snd = (name, at, vol = 1, rate = 1) => { try { K.audio && K.audio.play && K.audio.play(name, { at, vol, rate }); } catch (e) {} };
  const emit = (n, d) => { try { K.emit && K.emit(n, d); } catch (e) {} };
  const SNDNAME = { wood: 'break_wood', stone: 'break_stone', earth: 'break_earth', glass: 'break_glass', cloth: 'break_cloth', leaf: 'break_leaf', metal: 'break_metal' };
  B.SND = SNDNAME;
  const COLS = { 1: [.42, .3, .2], 2: [.55, .53, .5], 3: [.45, .36, .27], 4: [.8, .9, .9], 5: [.9, .87, .8], 6: [.9, .87, .8], 7: [.4, .5, .25], 8: [.4, .4, .42], 9: [.35, .37, .4] };

  /* ================= CARVING ================= */
  const pendCarve = [];
  // generic: bbox in voxels, dist(x,y,z) -> normalised 0..1 inside, noise amplitude
  function cut(bx0, by0, bz0, bx1, by1, bz1, dist, power, o, cx, cy, cz, rad, nAmp, retry) {
    mats(); o = o || {};
    if (by0 < 0) by0 = 0;
    // not loaded -> wait for the data
    for (let a = bx0 >> 5; a <= bx1 >> 5; a++) for (let b = bz0 >> 5; b <= bz1 >> 5; b++) if (!colAt(a, b)) {
      if (W().need && !retry) { W().need(bx0, bz0, bx1, bz1).then(() => { flushCC(); cut(bx0, by0, bz0, bx1, by1, bz1, dist, power, o, cx, cy, cz, rad, nAmp, true); }); return 0; }
      if (!retry) return 0; }
    const rem = new IL(4096), only = o.only, ext = [];
    for (let y = by0; y <= by1; y++) for (let z = bz0; z <= bz1; z++) for (let x = bx0; x <= bx1; x++) {
      const m = rd(x, y, z); if (!SOLID[m]) continue; const h = HARD[m]; if (h >= 99) continue; if (only && !only(m)) continue;
      let d = dist(x + .5, y + .5, z + .5); if (d > 1.2) continue;
      const k = KIND[m]; let n;
      if (k === 2 || k === 9) n = K.h3(x / 3 | 0, y / 3 | 0, z / 3 | 0, 77) * .7 + K.h3(x, y, z, 5) * .3; else n = K.h3(x, y, z, 77) * .6 + K.h3(x >> 2, y >> 2, z >> 2, 78) * .4;
      d += (n - .5) * nAmp; if (d >= 1) continue; if (d < 0) d = 0;
      const pw = power * (1 - d * d * d); if (pw < h) continue;
      rem.p4(x, y, z, m); if ((k === 4 || k === 5 || k === 6 || k === 7) && ext.length < 4000) ext.push(x, y, z, k);
    }
    // material reactions: glass panes, paper tears, plaster plates, leaves scatter
    if (ext.length) {
      const seen = new Set(); for (let i = 0; i < rem.n; i += 4) seen.add(KEY(rem.a[i], rem.a[i + 1], rem.a[i + 2]));
      const q = []; for (let i = 0; i < ext.length; i += 4) q.push(ext[i], ext[i + 1], ext[i + 2], ext[i + 3], 0);
      let added = 0;
      while (q.length && added < 3000) { const g = q.pop(), k = q.pop(), z = q.pop(), y = q.pop(), x = q.pop();
        const pl = k === 6 ? plate(x, y, z) : 0;
        for (let j = 0; j < 6; j++) { const X = x + N6[j][0], Y = y + N6[j][1], Z = z + N6[j][2], kk = KEY(X, Y, Z); if (seen.has(kk)) continue; const m = rd(X, Y, Z); if (!SOLID[m] || KIND[m] !== k) continue; if (only && !only(m)) continue;
          let ok = false;
          if (k === 4) ok = g < 600;                                                     // whole pane
          else if (k === 6) ok = plate(X, Y, Z) === pl && g < 14 && dist(X + .5, Y + .5, Z + .5) < 1.7;   // plates
          else ok = dist(X + .5, Y + .5, Z + .5) < (k === 5 ? 1.6 : 1.45) + (K.h3(X, Y, Z, 9) - .5) * .4;  // paper tears wide, leaves scatter
          if (!ok) continue; seen.add(kk); rem.p4(X, Y, Z, m); added++; q.push(X, Y, Z, k, g + 1); } }
    }
    if (!rem.n) return 0;
    return apply(rem, o, cx, cy, cz, rad, power);
  }
  const plate = (x, y, z) => { const j = K.noise2 ? K.noise2(x * .21 + z * .13, y * .23) * 2.2 : 0; return ((x + j) / 5 | 0) * 73856093 ^ ((y - j) / 4 | 0) * 19349663 ^ ((z + j) / 5 | 0) * 83492791; };
  // remove the cells, make debris, queue the structure check
  function apply(rem, o, cx, cy, cz, rad, power) {
    const a = rem.a, n = rem.n / 4, kc = new Float32Array(10); let mx = 0, my = 0, mz = 0;
    for (let i = 0; i < rem.n; i += 4) { wr(a[i], a[i + 1], a[i + 2], 0); kc[KIND[a[i + 3]]] += 1; unburn(a[i], a[i + 1], a[i + 2]); }
    const C = [cx * VS, cy * VS, cz * VS]; B.stats.broken += n; if (K.game && K.game.stats) K.game.stats.broken = (K.game.stats.broken || 0) + n;
    let dk = 0; for (let k = 1; k < 10; k++) if (kc[k] > kc[dk]) dk = k;
    if (!o.quiet) debris(rem, o, C, rad, power, kc, dk);
    emit('break', { at: C, n, snd: SNDK[dk], by: o.by, quiet: !!o.quiet });  // 40-audio plays the sound from this event
    if (o.fire) { for (let i = 0; i < rem.n && i < 4000; i += 4 * 7) igniteAround(a[i], a[i + 1], a[i + 2], 2, o.fire); }
    queueSolve(rem, C, o);
    return n;
  }
  function debris(rem, o, C, rad, power, kc, dk) {
    const a = rem.a, n = rem.n / 4, share = o.debris ?? .3, want = Math.min(360, Math.ceil(n * share)), step = Math.max(1, Math.floor(n / Math.max(1, want))), sp = o.speed ?? (2.5 + 1.4 * Math.min(power, 8)), push = o.push || [0, 0, 0], list = [];
    for (let i = 0, c = 0; i < n && c < want; i += step) { const j = (i + (rnd() * step | 0)) * 4; if (j >= rem.n) break; const m = a[j + 3], k = KIND[m]; if (k === 7 || k === 5) continue;
      const px = (a[j] + .5) * VS, py = (a[j + 1] + .5) * VS, pz = (a[j + 2] + .5) * VS; let dx = px - C[0], dy = py - C[1], dz = pz - C[2]; const l = Math.hypot(dx, dy, dz) || 1, f = sp * (.35 + rnd() * .8);
      const s = k === 2 ? VS * (.7 + rnd() * .7) : k === 9 ? VS * (.4 + rnd() * .4) : k === 4 ? VS * .3 : k === 6 ? VS * (.5 + rnd() * .5) : VS * (.35 + rnd() * .5);
      list.push({ p: [px, py, pz], v: [dx / l * f + push[0] + (rnd() - .5) * 2, dy / l * f + push[1] + 1.5 + rnd() * 2, dz / l * f + push[2] + (rnd() - .5) * 2], m, s }); c++; }
    cubes(list);
    const R = rad * VS, cnt = Math.min(36, 3 + Math.sqrt(n) * 1.2) | 0, col = COLS[dk] || COLS[2];
    fx('dust', C[0], C[1], C[2], { n: cnt, spread: R * .8 + .3, speed: 1.5 + power * .3, size: .5 + R * .25, life: 2.5, color: col, up: .6 });
    if (kc[4] > 0) fx('glass', C[0], C[1], C[2], { n: Math.min(40, 4 + kc[4]) | 0, spread: R, speed: 4 });
    if (kc[7] > 0) fx('leaf', C[0], C[1], C[2], { n: Math.min(40, 4 + kc[7] / 3) | 0, spread: R * 1.2, speed: 2.5 });
    if (kc[5] > 0) fx('petal', C[0], C[1], C[2], { n: Math.min(24, 3 + kc[5] / 4) | 0, spread: R, speed: 2, color: [.95, .92, .85] });
    if (kc[1] > 2) fx('spark', C[0], C[1], C[2], { n: Math.min(24, 2 + kc[1] / 20) | 0, spread: R * .6, speed: 5, color: [.55, .38, .22], size: .12, life: 1 });  // splinters
    if ((kc[2] + kc[8]) > 2 && power > 4) fx('spark', C[0], C[1], C[2], { n: 10, spread: R * .5, speed: 7 });
    if (K.gfx && K.gfx.shake && n > 400) K.gfx.shake(Math.min(1, n / 8000), .35);
  }
  const vox = v => Math.floor(v * 4);
  B.sphere = (x, y, z, r, power, o = {}) => { const X = x * 4, Y = y * 4, Z = z * 4, R = Math.max(.5, r * 4), E = Math.ceil(R * 1.2);
    return cut(vox(x) - E, vox(y) - E, vox(z) - E, vox(x) + E, vox(y) + E, vox(z) + E, (a, b, c) => { const u = a - X, v = b - Y, w = c - Z; return Math.sqrt(u * u + v * v + w * w) / R; }, power, o, X, Y, Z, R, .34); };
  B.capsule = (p0, p1, r, power, o = {}) => { const A = [p0[0] * 4, p0[1] * 4, p0[2] * 4], D = [p1[0] * 4 - A[0], p1[1] * 4 - A[1], p1[2] * 4 - A[2]], L2 = D[0] ** 2 + D[1] ** 2 + D[2] ** 2 || 1, R = Math.max(.5, r * 4), E = Math.ceil(R * 1.2);
    const dist = (a, b, c) => { let t = ((a - A[0]) * D[0] + (b - A[1]) * D[1] + (c - A[2]) * D[2]) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t; const u = a - A[0] - D[0] * t, v = b - A[1] - D[1] * t, w = c - A[2] - D[2] * t; return Math.sqrt(u * u + v * v + w * w) / R; };
    return cut(Math.floor(Math.min(A[0], A[0] + D[0]) - E), Math.floor(Math.min(A[1], A[1] + D[1]) - E), Math.floor(Math.min(A[2], A[2] + D[2]) - E), Math.ceil(Math.max(A[0], A[0] + D[0]) + E), Math.ceil(Math.max(A[1], A[1] + D[1]) + E), Math.ceil(Math.max(A[2], A[2] + D[2]) + E), dist, power, o, A[0] + D[0] / 2, A[1] + D[1] / 2, A[2] + D[2] / 2, R + Math.sqrt(L2) / 2, .3); };
  B.slash = (p, dir, up, length, height, power, o = {}) => {
    const d = norm([...dir]), u0 = [...up], dd = dot(u0, d); const u = norm([u0[0] - d[0] * dd, u0[1] - d[1] * dd, u0[2] - d[2] * dd]), n = cross(d, u), P = [p[0] * 4, p[1] * 4, p[2] * 4], L = length * 4, H = height * 2, T = o.thick ?? 1.1;
    const dist = (a, b, c) => { const x = a - P[0], y = b - P[1], z = c - P[2], s = x * d[0] + y * d[1] + z * d[2], h = x * u[0] + y * u[1] + z * u[2], e = Math.abs(x * n[0] + y * n[1] + z * n[2]); if (s < 0 || s > L || Math.abs(h) > H) return 2; return Math.max(e / T, .55 * s / L); };
    const pts = []; for (const s of [0, L]) for (const h of [-H, H]) pts.push([P[0] + d[0] * s + u[0] * h, P[1] + d[1] * s + u[1] * h, P[2] + d[2] * s + u[2] * h]);
    const mn = [0, 1, 2].map(i => Math.floor(Math.min(...pts.map(q => q[i])) - 2)), mx = [0, 1, 2].map(i => Math.ceil(Math.max(...pts.map(q => q[i])) + 2));
    o = { debris: .15, ...o }; if (!o.push) o.push = [d[0] * 2, d[1] * 2, d[2] * 2];
    return cut(mn[0], mn[1], mn[2], mx[0], mx[1], mx[2], dist, power, o, P[0] + d[0] * L / 2, P[1], P[2] + d[2] * L / 2, Math.max(L, H) / 2, .05);
  };
  B.material = (x, y, z, r, test, o = {}) => { const X = x * 4, Y = y * 4, Z = z * 4, R = r * 4, E = Math.ceil(R);
    return cut(vox(x) - E, vox(y) - E, vox(z) - E, vox(x) + E, vox(y) + E, vox(z) + E, (a, b, c) => Math.hypot(a - X, b - Y, c - Z) / R * .5, 1e9, { ...o, only: test }, X, Y, Z, R, 0); };

  /* ================= STRUCTURE SOLVER ================= */
  const jobs = []; let job = null;
  B.jobs = jobs;
  function queueSolve(rem, C, o) {
    // seeds: solid neighbours of removed cells. Merge into a job that has not started yet.
    let j = jobs.length ? jobs[jobs.length - 1] : null; if (!j || j.started || j.seeds.n > 600000) { j = { seeds: new IL(4096), rem: new IL(4096), C, by: o.by, push: o.push, started: false, t: 0 }; jobs.push(j); }
    const a = rem.a; for (let i = 0; i < rem.n; i += 4) { j.rem.p4(a[i], a[i + 1], a[i + 2], a[i + 3]); for (let k = 0; k < 6; k++) { const X = a[i] + N6[k][0], Y = a[i + 1] + N6[k][1], Z = a[i + 2] + N6[k][2]; if (solid(rd(X, Y, Z))) j.seeds.p3(X, Y, Z); } }
    if (o.push && !j.push) j.push = o.push;
  }
  B.queueCells = (list, o = {}) => { const rem = new IL(list.length * 4 + 4); for (const c of list) rem.p4(c[0], c[1], c[2], c[3] || 0); queueSolve(rem, [list[0][0] * VS, list[0][1] * VS, list[0][2] * VS], o); };
  const GROUND = 1;
  // phase 1: floating pieces. phase 2: stress of grounded pieces around the hole.
  function startJob(j) {
    j.started = true; const s = j.seeds.a; hReset(s[0], s[1], s[2]); j.si = 0; j.status = new Uint8Array(1024); j.lab = 1; j.stack = new IL(8192); j.comp = null; j.phase = 1; j.found = [];
    // bounds of the hole
    const r = j.rem.a; let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; for (let i = 0; i < j.rem.n; i += 4) { const x = r[i], y = r[i + 1], z = r[i + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    j.hb = [x0, y0, z0, x1, y1, z1];
  }
  const lab = (j) => { if (++j.lab >= j.status.length) { const t = new Uint8Array(j.status.length * 2); t.set(j.status); j.status = t; } return j.lab; };
  function stepJob(j, until) {
    let it = 0;
    if (j.phase === 1) {
      const S = j.seeds.a, st = j.stack;
      for (;;) {
        if (!j.comp) {   // next seed
          let found = false;
          while (j.si < j.seeds.n) { const x = S[j.si], y = S[j.si + 1], z = S[j.si + 2]; j.si += 3; const k = hKey(x, y, z); if (k < 0) continue; if (hGet(k)) continue; if (!solidAt(x, y, z) || fixedAt(x, y, z)) continue;
            const L = lab(j); hSet(k, L); st.n = 0; st.p3(x, y, z); j.comp = { L, cells: new IL(1024), ground: false }; found = true; break; }
          if (!found) { j.phase = 2; j.si = 0; j.comps = []; return stepJob(j, until); }
        }
        const c = j.comp, cl = c.cells;
        while (st.n) {
          if ((++it & 255) === 0 && now() > until) return false;
          st.n -= 3; const x = st.a[st.n], y = st.a[st.n + 1], z = st.a[st.n + 2]; cl.p3(x, y, z);
          if (cl.n / 3 > B.lim.flood) { c.ground = true; break; }
          for (let q = 0; q < 6; q++) { const X = x + N6[q][0], Y = y + N6[q][1], Z = z + N6[q][2], k = hKey(X, Y, Z); if (k < 0) { c.ground = true; break; }
            const v = hGet(k); if (v) { if (v !== c.L && j.status[v] === GROUND) { c.ground = true; break; } continue; }
            if (!solidAt(X, Y, Z)) continue; if (fixedAt(X, Y, Z)) { c.ground = true; break; }
            hSet(k, c.L); st.p3(X, Y, Z); }
          if (c.ground) break;
        }
        if (c.ground) j.status[c.L] = GROUND; else if (cl.n) j.found.push(cl);
        j.comp = null;
      }
    }
    if (j.phase === 2) {
      // floating pieces become bodies (a few per frame)
      while (j.found.length) { spawnFromCells(j.found.pop(), j, 'float'); if (now() > until) return false; }
      if (j.rem.n / 4 < 3 || j.noStress) { j.phase = 4; return true; }
      j.phase = 3; j.si = 0; hReset(j.seeds.a[0], j.seeds.a[1], j.seeds.a[2]); j.lab2 = 0; j.sc = null;
      const hb = j.hb, cx = (hb[0] + hb[3]) >> 1, cz = (hb[2] + hb[5]) >> 1, R = Math.min(200, Math.max(56, Math.max(hb[3] - hb[0], hb[5] - hb[2]) / 2 + 44));
      j.box = [cx - R, cz - R, cx + R, cz + R]; j.tested = 0;
    }
    if (j.phase === 3) {
      const S = j.seeds.a, st = j.stack, bx = j.box;
      for (;;) {
        if (j.gen) { while (!j.gen.next().done) if (now() > until) return false; j.gen = null; }
        if (!j.sc) {
          let found = false;
          while (j.si < j.seeds.n && j.tested < 6) { const x = S[j.si], y = S[j.si + 1], z = S[j.si + 2]; j.si += 3; const k = hKey(x, y, z); if (k < 0 || hGet(k)) continue; if (!solidAt(x, y, z) || fixedAt(x, y, z)) continue;
            const L = ++j.lab2; hSet(k, L); st.n = 0; st.p3(x, y, z); j.sc = { L, cells: new IL(4096), ms: [], contact: new IL(256), over: false }; found = true; break; }
          if (!found) { j.phase = 4; return true; }
        }
        const c = j.sc, cl = c.cells;
        while (st.n) {
          if ((++it & 255) === 0 && now() > until) return false;
          st.n -= 3; const x = st.a[st.n], y = st.a[st.n + 1], z = st.a[st.n + 2]; cl.p3(x, y, z); let con = false;
          if (cl.n / 3 > B.lim.flood) { c.over = true; break; }
          for (let q = 0; q < 6; q++) { const X = x + N6[q][0], Y = y + N6[q][1], Z = z + N6[q][2];
            if (X < bx[0] || X > bx[2] || Z < bx[1] || Z > bx[3]) { const m = rd(X, Y, Z); if (SOLID[m]) con = true; continue; }
            const k = hKey(X, Y, Z); if (k < 0) { con = true; continue; } if (hGet(k)) continue; if (!solidAt(X, Y, Z)) continue; if (fixedAt(X, Y, Z)) { if (q !== 0) con = true; continue; }
            hSet(k, c.L); st.p3(X, Y, Z); }
          if (con) c.contact.p3(x, y, z);
        }
        j.sc = null; j.tested++;
        if (!c.over && cl.n >= 30) j.gen = stress(j, c);
      }
    }
    return j.phase === 4;
  }
  // convex hull (monotone chain) of [x,z] points; returns array of points CCW
  function hull(P) {
    if (P.length < 3) return P.slice(); P.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
    for (const p of P) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
    for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
    up.pop(); lo.pop(); return lo.concat(up);
  }
  // signed distance of point inside convex CCW polygon (>0 inside)
  function inside(H, x, z) {
    if (H.length < 3) { if (!H.length) return -1e9; let best = -1e9; for (const p of H) best = Math.max(best, -Math.hypot(p[0] - x, p[1] - z)); if (H.length === 2) { const [a, b] = H, dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz || 1; let t = ((x - a[0]) * dx + (z - a[1]) * dz) / L; t = Math.max(0, Math.min(1, t)); best = -Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z); } return best; }
    let m = 1e9; for (let i = 0; i < H.length; i++) { const a = H[i], b = H[(i + 1) % H.length], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1, s = (dx * (z - a[1]) - dz * (x - a[0])) / L; if (s < m) m = s; } return m;
  }
  // rows -> extreme cell corners for a hull
  function rowPts(rows) { const P = []; for (const [z, r] of rows) { P.push([r[0], z], [r[0], z + 1], [r[1] + 1, z], [r[1] + 1, z + 1]); } return P; }
  const addRow = (rows, x, z) => { const r = rows.get(z); if (!r) rows.set(z, [x, x]); else { if (x < r[0]) r[0] = x; if (x > r[1]) r[1] = x; } };
  B.CAP = 900;  // load (mass units) one cell of hardness 1 can carry
  B.SPAN = 10;  // cells a floor/roof may reach beyond its nearest support before it sags
  function* stress(j, c) {
    let it = 0;
    const a = c.cells.a, n = c.cells.n / 3; let y0 = 1e9, y1 = -1e9; for (let i = 0; i < c.cells.n; i += 3) { const y = a[i + 1]; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const NY = y1 - y0 + 1, cnt = new Float64Array(NY + 1), mass = new Float64Array(NY + 1), sx = new Float64Array(NY + 1), sz = new Float64Array(NY + 1), ms = new Uint8Array(n);
    for (let i = 0, q = 0; i < c.cells.n; i += 3, q++) { if ((++it & 8191) === 0) yield; const m = rd(a[i], a[i + 1], a[i + 2]); ms[q] = m; const y = a[i + 1] - y0, w = MASS[m] || 1; cnt[y]++; mass[y] += w; sx[y] += w * (a[i] + .5); sz[y] += w * (a[i + 2] + .5); }
    // removed cells next to this piece (the "before" state)
    const r = j.rem.a, rb = []; for (let i = 0; i < j.rem.n; i += 4) { const x = r[i], y = r[i + 1], z = r[i + 2]; if (y < y0 - 1 || y > y1 + 1) continue; let near = false; for (let q = 0; q < 6 && !near; q++) { const k = hKey(x + N6[q][0], y + N6[q][1], z + N6[q][2]); if (k >= 0 && hGet(k) === c.L) near = true; } if (near && !fixedAt(x, y, z)) rb.push(x, y, z, r[i + 3]); }
    if (!rb.length) return;
    const isC = (x, y, z) => { const k = hKey(x, y, z); return k >= 0 && hGet(k) === c.L; };
    const RB = new Set(); let ry0 = 1e9, ry1 = -1e9; for (let i = 0; i < rb.length; i += 4) { RB.add(KEY(rb[i], rb[i + 1], rb[i + 2])); ry0 = Math.min(ry0, rb[i + 1]); ry1 = Math.max(ry1, rb[i + 1]); }
    // cells sorted by layer
    const start = new Int32Array(NY + 2); for (let i = 0; i < c.cells.n; i += 3) start[a[i + 1] - y0 + 1]++; for (let y = 0; y <= NY; y++) start[y + 1] += start[y];
    const ord = new Int32Array(n), fill = start.slice(); for (let i = 0, q = 0; i < c.cells.n; i += 3, q++) ord[fill[a[i + 1] - y0]++] = q;
    // suffix sums of mass above
    const SM = new Float64Array(NY + 2), SX = new Float64Array(NY + 2), SZ = new Float64Array(NY + 2); for (let y = NY - 1; y >= 0; y--) { SM[y] = SM[y + 1] + mass[y]; SX[y] = SX[y + 1] + sx[y]; SZ[y] = SZ[y + 1] + sz[y]; }
    const ca = c.contact.a; yield;
    let fail = null;
    const lo = Math.max(y0 + 1, ry0), hi = Math.min(y1, ry1 + 1);
    for (let yc = lo; yc <= hi && !fail; yc++) {
      const L = yc - y0; if (SM[L] <= 0) continue; yield;
      // after: supports = cells in layer yc-1 with a piece cell above, + contacts at or above yc
      const rowsA = new Map(), rowsB = new Map(); let strA = 0, strB = 0, nA = 0, nB = 0;
      for (let s = start[L - 1]; s < start[L]; s++) { const q = ord[s], x = a[q * 3], z = a[q * 3 + 2]; if (isC(x, yc, z) || RB.has(KEY(x, yc, z))) { const h = HARD[ms[q]]; if (isC(x, yc, z)) { addRow(rowsA, x, z); strA += h; nA++; } addRow(rowsB, x, z); strB += h; nB++; } }
      for (let i = 0; i < c.contact.n; i += 3) if (ca[i + 1] >= yc) { addRow(rowsA, ca[i], ca[i + 2]); addRow(rowsB, ca[i], ca[i + 2]); strA += 3; strB += 3; nA++; nB++; }
      // before: removed cells add supports (layer yc-1) and load (>= yc)
      let bm = 0, bx = 0, bz = 0;
      for (let i = 0; i < rb.length; i += 4) { const x = rb[i], y = rb[i + 1], z = rb[i + 2], w = MASS[rb[i + 3]] || 1; if (y >= yc) { bm += w; bx += w * (x + .5); bz += w * (z + .5); } else if (y === yc - 1 && (isC(x, yc, z) || RB.has(KEY(x, yc, z)))) { addRow(rowsB, x, z); strB += HARD[rb[i + 3]]; nB++; } }
      const MA = SM[L], cxA = SX[L] / MA, czA = SZ[L] / MA, MB = MA + bm, cxB = (SX[L] + bx) / MB, czB = (SZ[L] + bz) / MB;
      const HA = hull(rowPts(rowsA)), HBl = hull(rowPts(rowsB)), dA = inside(HA, cxA, czA), dB = inside(HBl, cxB, czB);
      const overA = MA > B.CAP * strA, overB = MB > B.CAP * strB;
      const badA = dA < .3 || overA, badB = dB < .3 || overB;
      if (badA && (!badB || nA < .4 * nB)) {
        let gx = 0, gz = 0; if (HA.length) { for (const p of HA) { gx += p[0]; gz += p[1]; } gx /= HA.length; gz /= HA.length; } else { gx = cxB; gz = czB; }
        let dx = cxA - gx, dz = czA - gz; const l = Math.hypot(dx, dz); if (l < .01) { dx = rnd() - .5; dz = rnd() - .5; } const ll = Math.hypot(dx, dz);
        fail = { yc, dir: [dx / ll, 0, dz / ll], why: overA ? 'load' : 'tip' };
      }
    }
    if (fail) {
      const cells = new IL(4096); for (let s = start[fail.yc - y0]; s < n; s++) { const q = ord[s]; cells.p3(a[q * 3], a[q * 3 + 1], a[q * 3 + 2]); }
      collapses.push({ cells, t: .45 + rnd() * .5, dir: fail.dir, at: [0, fail.yc * VS, 0], by: j.by, why: fail.why });
      creak(cells, fail.yc); return;
    }
    // span check: reach of the upper part beyond its supports, at a few planes through the hole
    const np = Math.min(8, hi - lo + 1); for (let s = 0; s < np; s++) { const yc = hi - Math.round(s * (hi - lo) / Math.max(1, np - 1)); yield; if (span(j, c, a, n, ord, start, y0, y1, yc, isC, RB, rb)) return; }
  }
  function span(j, c, a, n, ord, start, y0, y1, yc, isC, RB, rb) {
    if (yc <= y0 || yc > y1) return false; const L = yc - y0;
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let s = start[L]; s < n; s++) { const q = ord[s], x = a[q * 3], z = a[q * 3 + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    if (x0 > x1) return false; const NX = x1 - x0 + 1, NZ = z1 - z0 + 1; if (NX * NZ > 250000) return false;
    const foot = new Uint8Array(NX * NZ); for (let s = start[L]; s < n; s++) { const q = ord[s]; foot[a[q * 3] - x0 + NX * (a[q * 3 + 2] - z0)] = 1; }
    const sA = new Uint8Array(NX * NZ), sB = new Uint8Array(NX * NZ);
    const put = (S, x, z) => { if (x >= x0 && x <= x1 && z >= z0 && z <= z1) S[x - x0 + NX * (z - z0)] = 1; };
    for (let s = start[L - 1]; s < start[L]; s++) { const q = ord[s], x = a[q * 3], z = a[q * 3 + 2]; if (isC(x, yc, z)) { put(sA, x, z); put(sB, x, z); } }
    for (let i = 0; i < c.contact.n; i += 3) if (c.contact.a[i + 1] >= yc - 1) { put(sA, c.contact.a[i], c.contact.a[i + 2]); put(sB, c.contact.a[i], c.contact.a[i + 2]); }
    let any = false; for (let i = 0; i < rb.length; i += 4) if (rb[i + 1] <= yc - 1) { put(sB, rb[i], rb[i + 2]); any = true; }
    if (!any) return false;
    const dist = S => { const D = new Int16Array(NX * NZ).fill(9999), q = []; for (let i = 0; i < S.length; i++) if (S[i]) { D[i] = 0; q.push(i); }
      for (let h = 0; h < q.length; h++) { const i = q[h], x = i % NX, z = (i / NX) | 0, d = D[i] + 1; if (d > 60) continue; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + u, Z = z + v; if (X < 0 || Z < 0 || X >= NX || Z >= NZ) continue; const k = X + NX * Z; if (!foot[k] || D[k] <= d) continue; D[k] = d; q.push(k); } } return D; };
    const DA = dist(sA), DB = dist(sB), SP = B.SPAN, cut = new Uint8Array(NX * NZ); let nc = 0;
    for (let i = 0; i < foot.length; i++) if (foot[i] && DA[i] > SP + (K.h2(i, yc, 3) * 3 | 0) && DA[i] > DB[i] + 4) { cut[i] = 1; nc++; }
    if (nc < 12) return false;
    const cells = new IL(4096); let gx = 0, gz = 0, k = 0;
    for (let s = start[L]; s < n; s++) { const q = ord[s], x = a[q * 3], z = a[q * 3 + 2]; if (cut[x - x0 + NX * (z - z0)]) { cells.p3(x, a[q * 3 + 1], z); gx += x; gz += z; k++; } }
    // direction: away from the nearest support
    let sx = 0, sz = 0, ns = 0; for (let i = 0; i < sA.length; i++) if (sA[i]) { sx += i % NX + x0; sz += ((i / NX) | 0) + z0; ns++; }
    let dx = gx / k - (ns ? sx / ns : gx / k), dz = gz / k - (ns ? sz / ns : gz / k); const l = Math.hypot(dx, dz) || 1;
    collapses.push({ cells, t: .5 + rnd() * .5, dir: [dx / l, 0, dz / l], by: j.by, why: 'span', sag: true }); creak(cells, yc); return true;
  }
  const collapses = [];
  B.collapses = collapses;
  function creak(cells, yc) {
    const a = cells.a, n = cells.n / 3; let x = 0, z = 0; const st = Math.max(1, (n / 200) | 0) * 3; let k = 0; for (let i = 0; i < cells.n; i += st) { x += a[i]; z += a[i + 2]; k++; }
    const at = [x / k * VS, yc * VS, z / k * VS]; fx('dust', at[0], at[1], at[2], { n: 24, spread: Math.sqrt(n) * .03 + 1, speed: 1, size: .8, life: 3, color: [.6, .55, .48], up: .2 });
    emit('collapse', { at, n });
  }
  function runCollapses(dt) {
    for (let i = collapses.length - 1; i >= 0; i--) { const c = collapses[i]; c.t -= dt; if (c.t > 0) { if (rnd() < dt * 6) { const a = c.cells.a, q = ((rnd() * c.cells.n / 3) | 0) * 3; fx('dust', (a[q] + .5) * VS, (a[q + 1]) * VS, (a[q + 2] + .5) * VS, { n: 3, spread: .5, speed: .5, size: .5, life: 2, color: [.6, .55, .48] }); } continue; }
      collapses.splice(i, 1);
      // keep only cells still there
      const a = c.cells.a, ok = new IL(c.cells.n); for (let k = 0; k < c.cells.n; k += 3) if (solid(rd(a[k], a[k + 1], a[k + 2])) && !fixedAt(a[k], a[k + 1], a[k + 2])) ok.p3(a[k], a[k + 1], a[k + 2]);
      if (ok.n < 9) continue;
      const b = spawnFromCells(ok, { by: c.by }, c.why); if (!b) continue;
      const d = c.dir, s = c.sag ? .5 : .35; b.w = [-d[2] * s, 0, d[0] * s]; b.v = [d[0] * .4, 0, d[2] * .4]; b.tip = d;   // w = up x dir
    }
  }

  /* ================= RIGID VOXEL BODIES ================= */
  const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; v[0] /= l; v[1] /= l; v[2] /= l; return v; };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const qmat = (q, R) => { const [x, y, z, w] = q; R[0] = 1 - 2 * (y * y + z * z); R[1] = 2 * (x * y + z * w); R[2] = 2 * (x * z - y * w); R[3] = 2 * (x * y - z * w); R[4] = 1 - 2 * (x * x + z * z); R[5] = 2 * (y * z + x * w); R[6] = 2 * (x * z + y * w); R[7] = 2 * (y * z - x * w); R[8] = 1 - 2 * (x * x + y * y); return R; };
  const inv3 = (m) => { const [a, b, c, d, e, f, g, h, i] = m, A = e * i - f * h, Bq = -(d * i - f * g), C = d * h - e * g, det = a * A + b * Bq + c * C || 1e-9;
    return [A / det, -(b * i - c * h) / det, (b * f - c * e) / det, Bq / det, (a * i - c * g) / det, -(a * f - c * d) / det, C / det, -(a * h - b * g) / det, (a * e - b * d) / det]; };
  let BID = 1;
  /* cells (IL of x,y,z world voxels, still in the world) -> body. Removes them from the world when its mesh is ready. */
  function spawnFromCells(cl, j, why) {
    mats(); const a = cl.a, n = cl.n / 3; if (!n) return null;
    let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; for (let i = 0; i < cl.n; i += 3) { const x = a[i], y = a[i + 1], z = a[i + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    const sx = x1 - x0 + 1, sy = y1 - y0 + 1, sz = z1 - z0 + 1; if (sx > 1000 || sy > 1000 || sz > 1000) return null;
    const v = new K.Vox(sx, sy, sz), bot = [];
    for (let i = 0; i < cl.n; i += 3) { const m = rd(a[i], a[i + 1], a[i + 2]); if (!SOLID[m]) continue; v.d[(a[i] - x0) + sx * ((a[i + 2] - z0) + sz * (a[i + 1] - y0))] = m; }
    for (let i = 0; i < cl.n; i += 3) { const below = rd(a[i], a[i + 1] - 1, a[i + 2]); if (SOLID[below] && !v.get(a[i] - x0, a[i + 1] - 1 - y0, a[i + 2] - z0)) bot.push(a[i] - x0, a[i + 1] - y0, a[i + 2] - z0); }
    if (n <= 6) { // tiny: just cubes
      const list = []; for (let i = 0; i < cl.n; i += 3) { const m = rd(a[i], a[i + 1], a[i + 2]); wr(a[i], a[i + 1], a[i + 2], 0); list.push({ p: [(a[i] + .5) * VS, (a[i + 1] + .5) * VS, (a[i + 2] + .5) * VS], v: [0, 0, 0], m, s: VS }); } cubes(list); return null; }
    const b = makeBody(v, null, null, bot);
    if (!b) return null;
    b.p = [(x0 + b.com[0]) * VS, (y0 + b.com[1]) * VS, (z0 + b.com[2]) * VS]; b.src = b.p.slice(); b.by = j && j.by; b.why = why;
    remember(b.src, cl, Math.hypot(sx, sy, sz) * .5 * VS);
    b.world = { cells: cl, x0, y0, z0 };   // still in the world until the mesh is ready
    for (let i = 0; i < cl.n; i += 3) claimed.add(KEY(a[i], a[i + 1], a[i + 2]));
    if (why === 'float') { const pu = j && j.push; b.w = [(rnd() - .5) * .3, 0, (rnd() - .5) * .3]; if (pu) { const l = Math.hypot(pu[0], pu[2]) || 1; b.v = [pu[0] / l * .6, 0, pu[2] / l * .6]; b.w = [-pu[2] / l * .25, 0, pu[0] / l * .25]; } }
    addBody(b);
    return b;
  }
  /* mass properties + contact samples. bot: local cells resting on something (extra samples) */
  function makeBody(v, p, q, bot) {
    const { sx, sy, sz, d } = v; let M = 0, cx = 0, cy = 0, cz = 0, n = 0;
    for (let y = 0, i = 0; y < sy; y++) for (let z = 0; z < sz; z++) for (let x = 0; x < sx; x++, i++) { const m = d[i]; if (!m) continue; const w = MASS[m] || .5; M += w; cx += w * (x + .5); cy += w * (y + .5); cz += w * (z + .5); n++; }
    if (!n) return null; cx /= M; cy /= M; cz /= M;
    let Ixx = 0, Iyy = 0, Izz = 0, Ixy = 0, Ixz = 0, Iyz = 0;
    // extremes in 26 directions
    const DIRS = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) if (a || b || c) DIRS.push([a, b, c]);
    const best = new Float64Array(26).fill(-1e9), bi = new Int32Array(26 * 3), surf = [];
    for (let y = 0, i = 0; y < sy; y++) for (let z = 0; z < sz; z++) for (let x = 0; x < sx; x++, i++) { const m = d[i]; if (!m) continue; const w = (MASS[m] || .5) * CELLKG, rx = (x + .5 - cx) * VS, ry = (y + .5 - cy) * VS, rz = (z + .5 - cz) * VS;
      Ixx += w * (ry * ry + rz * rz); Iyy += w * (rx * rx + rz * rz); Izz += w * (rx * rx + ry * ry); Ixy += w * rx * ry; Ixz += w * rx * rz; Iyz += w * ry * rz;
      const open = x === 0 || !d[i - 1] || x === sx - 1 || !d[i + 1] || y === 0 || !d[i - sx * sz] || y === sy - 1 || !d[i + sx * sz] || z === 0 || !d[i - sx] || z === sz - 1 || !d[i + sx];
      if (!open) continue; if (surf.length < 3 * 4000) surf.push(x, y, z); else if (rnd() < .1) { const k = ((rnd() * 4000) | 0) * 3; surf[k] = x; surf[k + 1] = y; surf[k + 2] = z; }
      for (let k = 0; k < 26; k++) { const D = DIRS[k], s = D[0] * x + D[1] * y + D[2] * z; if (s > best[k]) { best[k] = s; bi[k * 3] = x; bi[k * 3 + 1] = y; bi[k * 3 + 2] = z; } } }
    const cs = (VS * VS / 6) * M * CELLKG; Ixx += cs; Iyy += cs; Izz += cs;
    const I = [Ixx, -Ixy, -Ixz, -Ixy, Iyy, -Iyz, -Ixz, -Iyz, Izz];
    const S = []; const addS = (x, y, z) => { // pulled a little inside so faces that only touch neighbours do not count as contacts
      const ix = Math.floor(x - 1e-6), iy = Math.floor(y - 1e-6), iz = Math.floor(z - 1e-6), fx0 = x - (Math.round(x) === x && !v.get(ix, iy < 0 ? 0 : Math.floor(y), iz < 0 ? 0 : Math.floor(z)) ? 0 : 0); S.push((x + (ix + .5 - x) * .08 - cx) * VS, (y + (Math.floor(y) + .5 - y) * .08 - cy) * VS, (z + (Math.floor(z) + .5 - z) * .08 - cz) * VS); };
    for (let k = 0; k < 26; k++) { const D = DIRS[k]; addS(bi[k * 3] + .5 + .5 * D[0], bi[k * 3 + 1] + .5 + .5 * D[1], bi[k * 3 + 2] + .5 + .5 * D[2]); }
    if (bot && bot.length) { // resting cells: extremes in x/z + random
      const ex = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
      for (const [u, w] of ex) { let bs = -1e9, bk = 0; for (let i = 0; i < bot.length; i += 3) { const s = u * bot[i] + w * bot[i + 2]; if (s > bs) { bs = s; bk = i; } } addS(bot[bk] + .5 + .5 * u, bot[bk + 1], bot[bk + 2] + .5 + .5 * w); }
      for (let k = 0; k < 10; k++) { const i = ((rnd() * bot.length / 3) | 0) * 3; addS(bot[i] + .5, bot[i + 1], bot[i + 2] + .5); }
    }
    const ns = Math.min(surf.length / 3, 36); for (let k = 0; k < ns; k++) { const i = ((rnd() * surf.length / 3) | 0) * 3; addS(surf[i] + .5, surf[i + 1] + .5, surf[i + 2] + .5); }
    let rad = 0; for (let i = 0; i < S.length; i += 3) rad = Math.max(rad, Math.hypot(S[i], S[i + 1], S[i + 2]));
    const b = { id: BID++, vox: v, n, mass: M * CELLKG, com: [cx, cy, cz], I, Ii: inv3(I), S: new Float32Array(S), rad: rad + VS, p: p || [0, 0, 0], q: q || [0, 0, 0, 1], v: [0, 0, 0], w: [0, 0, 0], R: new Float64Array(9), held: null, asleep: false, sleepT: 0, age: 0, gen: 0, handle: null, ready: false, wait: 0, hush: 0, hurtT: 0, hitT: .3, dis: 0, contacts: 0 };
    b.mat = domMat(v); return b;
  }
  const domMat = v => { const c = new Uint32Array(256); for (let i = 0; i < v.d.length; i += 3) c[v.d[i]]++; c[0] = 0; let b = 0; for (let i = 1; i < 256; i++) if (c[i] > c[b]) b = i; return b; };
  function addBody(b) {
    B.bodies.push(b); B.stats.cells += b.n;
    const mk = W() && W().bodyMesh;
    if (mk && K.gfx && K.gfx.mesh) { mk(b.vox).then(m => { if (b.dead) return; b.handle = K.gfx.mesh(m); onReady(b); }).catch(() => onReady(b)); }
    else onReady(b);
    enforceLimits();
  }
  function onReady(b) {
    b.ready = true; if (!b.world) { if (b.after) { b.after(); b.after = null; } return; }
    // take the cells out of the world now (same frame the body starts drawing); wait for the world's remesh before moving
    const { cells, x0, y0, z0 } = b.world, a = cells.a, v = b.vox, touched = new Map();
    for (let i = 0; i < cells.n; i += 3) { const x = a[i], y = a[i + 1], z = a[i + 2], m = v.get(x - x0, y - y0, z - z0); if (!m) continue; const cur = rd(x, y, z); if (cur === m || cur === K.M.ember) { wr(x, y, z, 0); unburn(x, y, z); const c = colAt(x >> 5, z >> 5); if (c) touched.set(c, c.ver); } else v.set(x - x0, y - y0, z - z0, 0); }
    for (let i = 0; i < cells.n; i += 3) claimed.delete(KEY(a[i], a[i + 1], a[i + 2]));
    b.world = null; b.touched = touched; b.wait = 14; if (b.after) { b.after(); b.after = null; }
  }
  const remeshDone = b => { if (!b.touched) return true; for (const [c, ver] of b.touched) if (c.node && c.node.alive && !(c.meshVer >= ver)) return false; return true; };
  function enforceLimits() {
    let cells = 0; for (const b of B.bodies) cells += b.n; B.stats.cells = cells;
    while (B.bodies.length > B.lim.bodies || cells > B.lim.cells) {
      let worst = null, ws = -1; for (const b of B.bodies) { if (b.held || b.settle) continue; const s = (b.age + 1) / Math.log(b.n + 3); if (s > ws) { ws = s; worst = b; } }
      if (!worst) break; cells -= worst.n; if (worst.n > 20000) settleNow(worst); else crumble(worst);
    }
  }
  function removeBody(b) { if (b.world) { const a = b.world.cells.a; for (let i = 0; i < b.world.cells.n; i += 3) claimed.delete(KEY(a[i], a[i + 1], a[i + 2])); } b.dead = true; const i = B.bodies.indexOf(b); if (i >= 0) B.bodies.splice(i, 1); if (b.handle && K.gfx && K.gfx.freeMesh) { try { K.gfx.freeMesh(b.handle); } catch (e) {} } b.handle = null; if (b.world) { b.world = null; } }
  // body cell -> world position (metres) of its centre
  const cellW = (b, x, y, z, o) => { const R = b.R, lx = (x + .5 - b.com[0]) * VS, ly = (y + .5 - b.com[1]) * VS, lz = (z + .5 - b.com[2]) * VS; o[0] = b.p[0] + R[0] * lx + R[3] * ly + R[6] * lz; o[1] = b.p[1] + R[1] * lx + R[4] * ly + R[7] * lz; o[2] = b.p[2] + R[2] * lx + R[5] * ly + R[8] * lz; return o; };
  function crumble(b, home) {
    if (b.world) { removeBody(b); return; }   // never left the world
    qmat(b.q, b.R); const v = b.vox, list = [], o = [0, 0, 0], st = Math.max(1, Math.floor(b.n / 150));
    let k = 0; for (let y = 0, i = 0; y < v.sy; y++) for (let z = 0; z < v.sz; z++) for (let x = 0; x < v.sx; x++, i++) { const m = v.d[i]; if (!m) continue; if (k++ % st) continue; cellW(b, x, y, z, o); list.push({ p: o.slice(), v: [b.v[0] + (rnd() - .5) * 2, b.v[1] + rnd() * 2, b.v[2] + (rnd() - .5) * 2], m, s: VS * (.5 + rnd() * .5) }); }
    cubes(list); fx('dust', b.p[0], b.p[1], b.p[2], { n: 20, spread: b.rad * .6, speed: 1, size: 1, life: 3, color: COLS[KIND[b.mat]] || COLS[2] });
    removeBody(b);
  }
  // write a resting body back into the world as rubble (rotation snapped to the nearest quarter turn)
  function settleNow(b) { if (b.world) { removeBody(b); return; } b.settle = prepSettle(b); while (b.settle && !runSettle(b, 1e9)); }
  function prepSettle(b) {
    qmat(b.q, b.R); const R = b.R, P = new Int8Array(9), used = [0, 0, 0];
    // snap each local axis to the closest world axis (greedy by confidence)
    const cand = []; for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) cand.push([Math.abs(R[c * 3 + r]), c, r]); cand.sort((a, b) => b[0] - a[0]); const done = [0, 0, 0];
    for (const [, c, r] of cand) { if (done[c] || used[r]) continue; done[c] = 1; used[r] = 1; P[c * 3 + r] = R[c * 3 + r] < 0 ? -1 : 1; }
    // keep it a proper rotation
    const c0 = [P[0], P[1], P[2]], c1 = [P[3], P[4], P[5]], c2 = cross(c0, c1); P[6] = c2[0]; P[7] = c2[1]; P[8] = c2[2];
    return { P, i: 0, wrote: 0, base: [b.p[0] * 4, b.p[1] * 4, b.p[2] * 4], src: b.src || b.p.slice(), touched: new Map(), w: [] };
  }
  B.rubble = new Map();    // world cell key -> source position (metres) of the structure it came from
  function runSettle(b, budgetCells) {
    const s = b.settle, v = b.vox, P = s.P, { sx, sy, sz } = v, N = sx * sy * sz, c = b.com; let k = 0;
    for (; s.i < N && k < budgetCells; s.i++) { const m = v.d[s.i]; if (!m) continue; k++;
      const x = s.i % sx, z = ((s.i / sx) | 0) % sz, y = (s.i / (sx * sz)) | 0, lx = x + .5 - c[0], ly = y + .5 - c[1], lz = z + .5 - c[2];
      const X = Math.floor(s.base[0] + P[0] * lx + P[3] * ly + P[6] * lz), Y = Math.floor(s.base[1] + P[1] * lx + P[4] * ly + P[7] * lz), Z = Math.floor(s.base[2] + P[2] * lx + P[5] * ly + P[8] * lz);
      const cur = rd(X, Y, Z); if (SOLID[cur]) continue; const mm = (P[0] === 0) && KIND[m] === 9 ? K.ROT90[m] : m;
      wr(X, Y, Z, mm); s.wrote++; s.w.push(X, Y, Z); if (B.rubble.size < 600000) B.rubble.set(KEY(X, Y, Z), s.src); const cc = colAt(X >> 5, Z >> 5); if (cc) s.touched.set(cc, cc.ver); }
    if (s.i < N) return false;
    B.stats.rubble = (B.stats.rubble || 0) + s.wrote; b.rubbleWrote = s.wrote; tidyRubble(s.w, s.src);
    b.touched = s.touched; b.settle = null; b.gone = 14;  // keep drawing until the world shows the rubble
    if (!W().bodyMesh || !b.handle) removeBody(b);
    return true;
  }
  // after a body is written back: bits that rest on nothing (snapped into the air, single cells) fall again or crumble to cubes
  function tidyRubble(w, src) {
    const n = w.length / 3; if (!n || n > 4000) return; const id = new Map(); for (let i = 0; i < n; i++) id.set(KEY(w[i * 3], w[i * 3 + 1], w[i * 3 + 2]), i);
    const comp = new Int32Array(n).fill(-1), st = []; let cubeList = [];
    for (let s0 = 0; s0 < n; s0++) { if (comp[s0] >= 0) continue; comp[s0] = s0; st.length = 0; st.push(s0); const mem = []; let held = false;
      while (st.length) { const i = st.pop(); mem.push(i); const x = w[i * 3], y = w[i * 3 + 1], z = w[i * 3 + 2];
        for (const q of N6) { const X = x + q[0], Y = y + q[1], Z = z + q[2], k = KEY(X, Y, Z), o = id.get(k);
          if (o !== undefined) { if (comp[o] < 0) { comp[o] = s0; st.push(o); } continue; }
          if (!held && SOLID[rd(X, Y, Z)] && (q[1] < 0 || mem.length > 3)) held = true; } }
      if (held) continue; const live = mem.filter(i => rd(w[i * 3], w[i * 3 + 1], w[i * 3 + 2])); if (!live.length) continue;
      // a small gap under it (snapping): just drop it straight down onto what is below
      const lk = new Set(); for (const i of live) lk.add(KEY(w[i * 3], w[i * 3 + 1], w[i * 3 + 2])); let drop = 24;
      for (const i of live) { const x = w[i * 3], y = w[i * 3 + 1], z = w[i * 3 + 2]; if (lk.has(KEY(x, y - 1, z))) continue; let d = 0; while (d < drop && !SOLID[rd(x, y - 1 - d, z)]) d++; drop = d; if (!drop) break; }
      if (drop > 0 && drop < 24) { const ms = live.map(i => rd(w[i * 3], w[i * 3 + 1], w[i * 3 + 2])); for (const i of live) { wr(w[i * 3], w[i * 3 + 1], w[i * 3 + 2], 0); B.rubble.delete(KEY(w[i * 3], w[i * 3 + 1], w[i * 3 + 2])); }
        live.forEach((i, t) => { const x = w[i * 3], y = w[i * 3 + 1] - drop, z = w[i * 3 + 2]; if (!SOLID[rd(x, y, z)]) { wr(x, y, z, ms[t]); if (src && B.rubble.size < 600000) B.rubble.set(KEY(x, y, z), src); } }); continue; }
      if (live.length <= 40 || (src && (src.re = (src.re | 0) + 1) > 3)) { for (const i of live) { const x = w[i * 3], y = w[i * 3 + 1], z = w[i * 3 + 2], m = rd(x, y, z); wr(x, y, z, 0); B.rubble.delete(KEY(x, y, z)); if (cubeList.length < 80) cubeList.push({ p: [(x + .5) * VS, (y + .5) * VS, (z + .5) * VS], v: [(rnd() - .5), 0, (rnd() - .5)], m, s: VS * .8 }); } }
      else { const cl = new IL(live.length * 3 + 3); for (const i of live) { cl.p3(w[i * 3], w[i * 3 + 1], w[i * 3 + 2]); B.rubble.delete(KEY(w[i * 3], w[i * 3 + 1], w[i * 3 + 2])); } const nb = spawnFromCells(cl, null, 'float'); if (nb && src) nb.src = src; } }
    if (cubeList.length) cubes(cubeList);
  }
  // contact of a world point (metres) with the voxel world: returns depth (m) and normal in out, or 0
  const NRM = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  function probe(get, px, py, pz, out) {
    const ix = Math.floor(px), iy = Math.floor(py), iz = Math.floor(pz); if (!SOLID[get(ix, iy, iz)]) return 0;
    let bd = 1e9, bn = -1; const ex = [ix + 1 - px, px - ix, iy + 1 - py, py - iy, iz + 1 - pz, pz - iz];
    for (let k = 0; k < 6; k++) { const n = NRM[k]; if (!SOLID[get(ix + n[0], iy + n[1], iz + n[2])]) { if (ex[k] < bd) { bd = ex[k]; bn = k; } } else if (!SOLID[get(ix + 2 * n[0], iy + 2 * n[1], iz + 2 * n[2])] && ex[k] + 1 < bd) { bd = ex[k] + 1; bn = k; } }
    if (bn < 0) { bd = .5; bn = 2; }
    out[0] = NRM[bn][0]; out[1] = NRM[bn][1]; out[2] = NRM[bn][2]; return bd * VS;
  }
  const getW = (x, y, z) => rd(x, y, z);
  const Rt = new Float64Array(9);
  const SM9 = new Float64Array(9);
  const IwOf = (b, T) => { const R = b.R, I = b.Ii; T = T || b.Iw || (b.Iw = new Float64Array(9)); const M = SM9; // R * Ii * R^T (column-major R)
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) M[r * 3 + c] = R[r] * I[c] + R[3 + r] * I[3 + c] + R[6 + r] * I[6 + c];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) T[r * 3 + c] = M[r * 3] * R[c] + M[r * 3 + 1] * R[3 + c] + M[r * 3 + 2] * R[6 + c]; return T; };
  const mul3 = (T, v) => [T[0] * v[0] + T[1] * v[1] + T[2] * v[2], T[3] * v[0] + T[4] * v[1] + T[5] * v[2], T[6] * v[0] + T[7] * v[1] + T[8] * v[2]];
  const CT = []; for (let i = 0; i < 160; i++) CT.push({ r: [0, 0, 0], n: [0, 0, 0], d: 0, ln: 0, ft: [0, 0, 0], kn: 0, bias: 0, o: null });
  const tmpN = [0, 0, 0], tp = [0, 0, 0];
  let dentsLeft = 2;
  function stepBody(b, h) {
    qmat(b.q, b.R); const R = b.R, S = b.S, Iw = IwOf(b), im = 1 / b.mass;
    if (b.held) { // follow the holder smoothly, no gravity, no world contacts
      const H = b.held, k = 10; for (let i = 0; i < 3; i++) b.v[i] = K.clamp((H.p[i] - b.p[i]) * k, -40, 40);
      if (H.q) { const q = b.q, t = H.q, d0 = t[3] * q[0] - t[0] * q[3] - t[1] * q[2] + t[2] * q[1], d1 = t[3] * q[1] + t[0] * q[2] - t[1] * q[3] - t[2] * q[0], d2 = t[3] * q[2] - t[0] * q[1] + t[1] * q[0] - t[2] * q[3], d3 = t[3] * q[3] + t[0] * q[0] + t[1] * q[1] + t[2] * q[2], sg = d3 < 0 ? -1 : 1; b.w = [d0 * sg * 2 * 6, d1 * sg * 2 * 6, d2 * sg * 2 * 6]; }
      else for (let i = 0; i < 3; i++) b.w[i] *= .9;
      integ(b, h); b.asleep = false; return;
    }
    b.v[1] -= G * h;
    let nc = 0, vmax = 0, hit = null, sumX = 0, sumY = 0, sumZ = 0;
    const others = B.bodies.length > 1 ? B.bodies.filter(o => o !== b && !o.dead && o.ready && !o.world && !o.settle && !o.gone && (o.sib !== b.sib || !b.sib || b.age > .4) && Math.hypot(o.p[0] - b.p[0], o.p[1] - b.p[1], o.p[2] - b.p[2]) < o.rad + b.rad) : [];
    for (let i = 0; i < S.length && nc < CT.length; i += 3) {
      const lx = S[i], ly = S[i + 1], lz = S[i + 2], rx = R[0] * lx + R[3] * ly + R[6] * lz, ry = R[1] * lx + R[4] * ly + R[7] * lz, rz = R[2] * lx + R[5] * ly + R[8] * lz;
      const px = b.p[0] + rx, py = b.p[1] + ry, pz = b.p[2] + rz;
      let d = probe(getW, px * 4, py * 4, pz * 4, tmpN), ob = null;
      if (!d) for (const o of others) { // other bodies
        qmat(o.q, Rt); const qx = px - o.p[0], qy = py - o.p[1], qz = pz - o.p[2]; if (qx * qx + qy * qy + qz * qz > o.rad * o.rad) continue;
        const ux = (Rt[0] * qx + Rt[1] * qy + Rt[2] * qz) * 4 + o.com[0], uy = (Rt[3] * qx + Rt[4] * qy + Rt[5] * qz) * 4 + o.com[1], uz = (Rt[6] * qx + Rt[7] * qy + Rt[8] * qz) * 4 + o.com[2];
        const dd = probe((x, y, z) => o.vox.get(x, y, z), ux, uy, uz, tmpN); if (!dd) continue;
        const n0 = tmpN[0], n1 = tmpN[1], n2 = tmpN[2]; tmpN[0] = Rt[0] * n0 + Rt[3] * n1 + Rt[6] * n2; tmpN[1] = Rt[1] * n0 + Rt[4] * n1 + Rt[7] * n2; tmpN[2] = Rt[2] * n0 + Rt[5] * n1 + Rt[8] * n2; d = dd; ob = o; break; }
      if (!d) continue;
      const c = CT[nc++]; c.r[0] = rx; c.r[1] = ry; c.r[2] = rz; c.n[0] = tmpN[0]; c.n[1] = tmpN[1]; c.n[2] = tmpN[2]; c.d = d; c.ln = 0; c.ft[0] = c.ft[1] = c.ft[2] = 0; c.o = ob;
      const rn = cross(c.r, c.n), t = mul3(Iw, rn), k = cross(t, c.r); let inv = im + dot(c.n, k);
      if (ob) { ob.asleep = false; ob.sleepT = 0; qmat(ob.q, ob.R); c.Iwo = IwOf(ob, new Float64Array(9)); c.ro = [px - ob.p[0], py - ob.p[1], pz - ob.p[2]]; const rn2 = cross(c.ro, c.n), t2 = mul3(c.Iwo, rn2); inv += 1 / ob.mass + dot(c.n, cross(t2, c.ro)); }
      c.kn = 1 / inv;
      const vn = dot(relV(b, c), c.n); if (-vn > vmax) { vmax = -vn; hit = c; }
      c.bias = (vn < -1.5 ? -.12 * vn : 0) + Math.min(2, Math.max(0, d - .01) * .2 / h);
      sumX += px; sumY += py; sumZ += pz;
    }
    b.contacts = nc;
    // impact: dent the world, split the body
    if (hit && vmax > 6 && b.hitT <= 0) {
      b.hitT = .25; const E = .5 * b.mass * vmax * vmax, at = [b.p[0] + hit.r[0], b.p[1] + hit.r[1], b.p[2] + hit.r[2]];
      if (dentsLeft > 0) { dentsLeft--; const rr = K.clamp(.25 + Math.cbrt(b.n) * .04, .4, 1.6), pw = K.clamp(Math.log10(E + 1) * .7 - 1.2, .8, 6);
        B.sphere(at[0] - hit.n[0] * .2, at[1] - hit.n[1] * .2, at[2] - hit.n[2] * .2, rr, pw, { by: b.by, debris: .35, push: [b.v[0] * .3, 2, b.v[2] * .3], noSplitSelf: true }); if (hit.o && !hit.o.dead) { hit.o.v[1] -= .5; } }
      fx('dust', at[0], at[1], at[2], { n: Math.min(40, 6 + b.n / 300) | 0, spread: Math.min(4, b.rad * .5), speed: 2 + vmax * .2, size: 1, life: 2.5, color: COLS[KIND[b.mat]] || COLS[2] });
      snd(SNDNAME[SNDK[KIND[b.mat]]] || 'break_stone', at, Math.min(1, .2 + Math.log10(E + 1) / 7), .8);
      if (K.gfx && K.gfx.shake && b.n > 2000) K.gfx.shake(Math.min(1, b.n / 40000 * vmax / 8), .4);
      if (b.gen < 3 && b.n > 120 && vmax > 7.5) b.split = Math.min(6, 2 + (Math.log10(E) - 3) | 0);
    }
    // sequential impulses
    for (let it = 0; it < 6; it++) for (let ci = 0; ci < nc; ci++) {
      const c = CT[ci], vr = relV(b, c), vn = dot(vr, c.n); let dl = (c.bias - vn) * c.kn; const l0 = c.ln; c.ln = Math.max(0, l0 + dl); dl = c.ln - l0;
      if (dl) imp(b, c, c.n[0] * dl, c.n[1] * dl, c.n[2] * dl, Iw);
      const vr2 = relV(b, c), vn2 = dot(vr2, c.n), tx = vr2[0] - c.n[0] * vn2, ty = vr2[1] - c.n[1] * vn2, tz = vr2[2] - c.n[2] * vn2;
      const f = c.ft, ox = f[0], oy = f[1], oz = f[2]; let nx = ox - tx * c.kn, ny = oy - ty * c.kn, nz = oz - tz * c.kn; const lim = .7 * c.ln, l = Math.hypot(nx, ny, nz); if (l > lim) { const s = lim / l; nx *= s; ny *= s; nz *= s; }
      f[0] = nx; f[1] = ny; f[2] = nz; imp(b, c, nx - ox, ny - oy, nz - oz, Iw);
    }
    // water: drag and lift
    const wm = rd(Math.floor(b.p[0] * 4), Math.floor(b.p[1] * 4), Math.floor(b.p[2] * 4)); if (wm && K.MATS[wm] && K.MATS[wm].liquid) { for (let i = 0; i < 3; i++) { b.v[i] *= .96; b.w[i] *= .95; } b.v[1] += G * h * .6; if (!b.splash) { b.splash = 1; fx('splash', b.p[0], b.p[1], b.p[2], { n: 30, spread: b.rad * .5, speed: 4 }); } }
    if (nc) { const damp = Math.pow(.6, h); for (let i = 0; i < 3; i++) b.w[i] *= damp; }
    integ(b, h);
    // sleep
    const sp = Math.hypot(b.v[0], b.v[1], b.v[2]), sw = Math.hypot(b.w[0], b.w[1], b.w[2]);
    if (nc >= 3 && sp < .3 && sw < .35) b.sleepT += h; else if (sp > .6 || sw > .6) b.sleepT = 0;
    // hurt actors underneath
    if (sp > 3.5 && K.hurt && (b.hurtT -= h) <= 0) { b.hurtT = .25; try { K.hurt(b.p[0], b.p[1] - b.rad * .3, b.p[2], Math.min(b.rad, 6), K.clamp(Math.cbrt(b.mass) * sp * .35, 5, 120), { by: b.by, push: [b.v[0] * .5, 2, b.v[2] * .5], kind: 'crush' }); } catch (e) {} }
  }
  const RV = [0, 0, 0];
  const relV = (b, c) => { const w = b.w, r = c.r; let x = b.v[0] + w[1] * r[2] - w[2] * r[1], y = b.v[1] + w[2] * r[0] - w[0] * r[2], z = b.v[2] + w[0] * r[1] - w[1] * r[0]; const o = c.o; if (o) { const ow = o.w, q = c.ro; x -= o.v[0] + ow[1] * q[2] - ow[2] * q[1]; y -= o.v[1] + ow[2] * q[0] - ow[0] * q[2]; z -= o.v[2] + ow[0] * q[1] - ow[1] * q[0]; } RV[0] = x; RV[1] = y; RV[2] = z; return RV; };
  const imp = (b, c, jx, jy, jz, Iw) => { const im = 1 / b.mass, r = c.r; b.v[0] += jx * im; b.v[1] += jy * im; b.v[2] += jz * im; const tx = r[1] * jz - r[2] * jy, ty = r[2] * jx - r[0] * jz, tz = r[0] * jy - r[1] * jx;
    b.w[0] += Iw[0] * tx + Iw[1] * ty + Iw[2] * tz; b.w[1] += Iw[3] * tx + Iw[4] * ty + Iw[5] * tz; b.w[2] += Iw[6] * tx + Iw[7] * ty + Iw[8] * tz;
    const o = c.o; if (o) { const om = 1 / o.mass, q = c.ro, I2 = c.Iwo; o.v[0] -= jx * om; o.v[1] -= jy * om; o.v[2] -= jz * om; const ux = -(q[1] * jz - q[2] * jy), uy = -(q[2] * jx - q[0] * jz), uz = -(q[0] * jy - q[1] * jx); o.w[0] += I2[0] * ux + I2[1] * uy + I2[2] * uz; o.w[1] += I2[3] * ux + I2[4] * uy + I2[5] * uz; o.w[2] += I2[6] * ux + I2[7] * uy + I2[8] * uz; } };
  function integ(b, h) {
    const sp = Math.hypot(b.v[0], b.v[1], b.v[2]); if (sp > 45) for (let i = 0; i < 3; i++) b.v[i] *= 45 / sp; const ws = Math.hypot(b.w[0], b.w[1], b.w[2]); if (ws > 8) for (let i = 0; i < 3; i++) b.w[i] *= 8 / ws;
    for (let i = 0; i < 3; i++) b.p[i] += b.v[i] * h;
    const q = b.q, [wx, wy, wz] = b.w, hh = h * .5, x = q[0], y = q[1], z = q[2], w = q[3];
    q[0] += hh * (wx * w + wy * z - wz * y); q[1] += hh * (-wx * z + wy * w + wz * x); q[2] += hh * (wx * y - wy * x + wz * w); q[3] += hh * (-wx * x - wy * y - wz * z);
    const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; q[0] /= l; q[1] /= l; q[2] /= l; q[3] /= l;
    if (!(isFinite(b.p[0]) && isFinite(b.p[1]) && isFinite(b.p[2]) && isFinite(q[3]))) { b.bad = true; }
  }
  // split by Voronoi cells around 2-6 random cells (= random planes), small pieces become cubes
  function doSplit(b) {
    const k = b.split; b.split = 0; const v = b.vox, { sx, sy, sz } = v, N = sx * sy * sz, seeds = [];
    for (let t = 0; t < 200 && seeds.length < k * 3; t++) { const i = (rnd() * N) | 0; if (!v.d[i]) continue; seeds.push(i % sx, (i / (sx * sz)) | 0, ((i / sx) | 0) % sz); }
    if (seeds.length < 6) return false;
    const K2 = seeds.length / 3, own = new Uint8Array(N), cnt = new Int32Array(K2), bbs = []; for (let s = 0; s < K2; s++) bbs.push([1e9, 1e9, 1e9, -1e9, -1e9, -1e9]);
    for (let y = 0, i = 0; y < sy; y++) for (let z = 0; z < sz; z++) for (let x = 0; x < sx; x++, i++) { if (!v.d[i]) continue; let bs = 0, bd = 1e18; const jn = (K.h3(x >> 1, y >> 1, z >> 1, b.id) - .5) * 6;
      for (let s = 0; s < K2; s++) { const dx = x - seeds[s * 3], dy = y - seeds[s * 3 + 1], dz = z - seeds[s * 3 + 2], d = dx * dx + dy * dy + dz * dz + jn * Math.sqrt(dx * dx + dy * dy + dz * dz + 1); if (d < bd) { bd = d; bs = s; } }
      own[i] = bs; cnt[bs]++; const bb = bbs[bs]; if (x < bb[0]) bb[0] = x; if (y < bb[1]) bb[1] = y; if (z < bb[2]) bb[2] = z; if (x > bb[3]) bb[3] = x; if (y > bb[4]) bb[4] = y; if (z > bb[5]) bb[5] = z; }
    qmat(b.q, b.R); const R = b.R, out = [], sib = b.id, small = [], o = [0, 0, 0];
    for (let s = 0; s < K2; s++) { if (!cnt[s]) continue; const bb = bbs[s];
      if (cnt[s] < 28) { for (let y = bb[1]; y <= bb[4]; y++) for (let z = bb[2]; z <= bb[5]; z++) for (let x = bb[0]; x <= bb[3]; x++) { const i = x + sx * (z + sz * y); if (v.d[i] && own[i] === s) { cellW(b, x, y, z, o); small.push({ p: o.slice(), v: [b.v[0] + (rnd() - .5) * 3, b.v[1] * .3 + rnd() * 3, b.v[2] + (rnd() - .5) * 3], m: v.d[i], s: VS }); } } continue; }
      const pv = new K.Vox(bb[3] - bb[0] + 1, bb[4] - bb[1] + 1, bb[5] - bb[2] + 1);
      for (let y = bb[1]; y <= bb[4]; y++) for (let z = bb[2]; z <= bb[5]; z++) for (let x = bb[0]; x <= bb[3]; x++) { const i = x + sx * (z + sz * y); if (v.d[i] && own[i] === s) pv.d[(x - bb[0]) + pv.sx * ((z - bb[2]) + pv.sz * (y - bb[1]))] = v.d[i]; }
      const nb = makeBody(pv, null, b.q.slice()); if (!nb) continue;
      const lx = (bb[0] + nb.com[0] - b.com[0]) * VS, ly = (bb[1] + nb.com[1] - b.com[1]) * VS, lz = (bb[2] + nb.com[2] - b.com[2]) * VS, r = [R[0] * lx + R[3] * ly + R[6] * lz, R[1] * lx + R[4] * ly + R[7] * lz, R[2] * lx + R[5] * ly + R[8] * lz];
      nb.p = [b.p[0] + r[0], b.p[1] + r[1], b.p[2] + r[2]]; const wr2 = cross(b.w, r), kick = .8; const rl = Math.hypot(r[0], r[1], r[2]) || 1;
      nb.v = [b.v[0] + wr2[0] + r[0] / rl * kick, b.v[1] * .5 + wr2[1] + Math.abs(b.v[1]) * .15, b.v[2] + wr2[2] + r[2] / rl * kick]; nb.w = [b.w[0] + (rnd() - .5), b.w[1] + (rnd() - .5), b.w[2] + (rnd() - .5)];
      nb.gen = b.gen + 1; nb.sib = sib; nb.src = b.src; nb.by = b.by; nb.hitT = .3; nb.age = 0; out.push(nb); }
    cubes(small);
    b.pieces = out; let left = out.length; if (!left) { removeBody(b); return true; }
    const mk = W() && W().bodyMesh;
    for (const nb of out) { if (mk && K.gfx && K.gfx.mesh) mk(nb.vox).then(m => { nb.handle = K.gfx.mesh(m); if (--left === 0) swapPieces(b); }).catch(() => { if (--left === 0) swapPieces(b); }); }
    if (!(mk && K.gfx && K.gfx.mesh)) swapPieces(b);
    return true;
  }
  function swapPieces(b) {
    if (b.dead) { for (const nb of b.pieces) if (nb.handle && K.gfx.freeMesh) K.gfx.freeMesh(nb.handle); return; }
    // pieces take the body's current motion (it kept moving while they meshed)
    qmat(b.q, b.R); const R = b.R;
    for (const nb of b.pieces) { const d = nb.p0 || null; nb.ready = true; nb.q = b.q.slice(); nb.sib = b.id; B.bodies.push(nb); }
    const dp = b.splitP; if (dp) { const dx = b.p[0] - dp[0], dy = b.p[1] - dp[1], dz = b.p[2] - dp[2]; for (const nb of b.pieces) { nb.p[0] += dx; nb.p[1] += dy; nb.p[2] += dz; } }
    removeBody(b); enforceLimits();
  }

  /* ---------- lift / throw / chunk / hush / impulse ---------- */
  B.lift = (x, y, z, o = {}) => {
    mats(); flushCC(); const max = o.max || 60000; let X = vox(x), Y = vox(y), Z = vox(z);
    if (!solid(rd(X, Y, Z)) || fixedAt(X, Y, Z)) { let f = false; for (const n of N6) { if (solid(rd(X + n[0], Y + n[1], Z + n[2])) && !fixedAt(X + n[0], Y + n[1], Z + n[2])) { X += n[0]; Y += n[1]; Z += n[2]; f = true; break; } } if (!f) return null; }
    hReset(X, Y, Z); const st = new IL(4096), cl = new IL(4096); hSet(hKey(X, Y, Z), 1); st.p3(X, Y, Z);
    while (st.n) { st.n -= 3; const a = st.a[st.n], b = st.a[st.n + 1], c = st.a[st.n + 2]; cl.p3(a, b, c); if (cl.n / 3 > max) return null;
      for (const n of N6) { const A = a + n[0], Bq = b + n[1], C = c + n[2], k = hKey(A, Bq, C); if (k < 0 || hGet(k)) continue; if (!solidAt(A, Bq, C) || fixedAt(A, Bq, C)) continue; hSet(k, 1); st.p3(A, Bq, C); } }
    const body = spawnFromCells(cl, { by: o.by }, 'lift'); if (!body) return null;
    body.held = { p: body.p.slice(), q: [0, 0, 0, 1] }; const rem = cellsToRem(cl); body.after = () => queueSolve(rem, body.p, { by: o.by, quiet: true }); if (body.ready && !body.world) { body.after(); body.after = null; } return body;
  };
  const cellsToRem = cl => { const r = new IL(cl.n / 3 * 4 + 4); for (let i = 0; i < cl.n; i += 3) r.p4(cl.a[i], cl.a[i + 1], cl.a[i + 2], 0); return r; };
  B.chunk = (x, y, z, r, o = {}) => {
    mats(); flushCC(); const X = x * 4, Y = y * 4, Z = z * 4, R = r * 4, E = Math.ceil(R), cl = new IL(4096);
    for (let b = vox(y) - E; b <= vox(y) + E; b++) for (let c = vox(z) - E; c <= vox(z) + E; c++) for (let a = vox(x) - E; a <= vox(x) + E; a++) { const m = rd(a, b, c); if (!SOLID[m] || HARD[m] >= 99) continue; const d = Math.hypot(a + .5 - X, b + .5 - Y, c + .5 - Z) / R + (K.h3(a, b, c, 31) - .5) * .25; if (d < 1) cl.p3(a, b, c); }
    if (cl.n < 9) return null; const body = spawnFromCells(cl, { by: o.by }, 'chunk'); if (!body) return null;
    body.held = o.hold === false ? null : { p: body.p.slice(), q: [0, 0, 0, 1] };
    fx('dust', x, y, z, { n: 24, spread: r, speed: 2, size: 1, life: 2 }); snd('break_earth', [x, y, z], .8, .8);
    const rem = cellsToRem(cl); body.after = () => queueSolve(rem, [x, y, z], { by: o.by, quiet: true }); if (body.ready && !body.world) { body.after(); body.after = null; } return body;
  };
  B.throw = (b, v, spin) => { if (!b) return; b.held = null; b.v = [v[0], v[1], v[2]]; if (Array.isArray(spin)) b.w = spin.slice(); else { const s = spin || 2; b.w = [(rnd() - .5) * s, (rnd() - .5) * s, (rnd() - .5) * s]; } b.asleep = false; b.sleepT = 0; b.age = 0; b.hitT = .15; };
  B.hush = (x, y, z, r, s) => { for (const b of B.bodies) if (Math.hypot(b.p[0] - x, b.p[1] - y, b.p[2] - z) < r + b.rad * .5) b.hush = Math.max(b.hush, s); try { K.fx && K.fx.hush && K.fx.hush(x, y, z, r, s); } catch (e) {} };
  B.impulse = (x, y, z, r, v) => { for (const b of B.bodies) { if (b.held) continue; const d = Math.hypot(b.p[0] - x, b.p[1] - y, b.p[2] - z); if (d > r + b.rad * .5) continue; const f = 1 - Math.min(1, d / (r + b.rad * .5)) * .6; b.v[0] += v[0] * f; b.v[1] += v[1] * f; b.v[2] += v[2] * f; b.w[0] += (rnd() - .5) * f; b.w[2] += (rnd() - .5) * f; b.asleep = false; b.sleepT = 0; } try { K.fx && K.fx.impulse && K.fx.impulse(x, y, z, r, v); } catch (e) {} };

  /* ================= PLACE ================= */
  const places = []; B.places = places;
  B.place = (cells, o = {}) => {
    mats(); if (!cells.length) return null; let cx = 0, cy = 0, cz = 0; for (const c of cells) { cx += c[0]; cy += c[1]; cz += c[2]; } cx /= cells.length; cy /= cells.length; cz /= cells.length;
    const list = cells.slice(); if (o.order === 'out') list.sort((a, b) => Math.hypot(a[0] - cx, a[1] - cy, a[2] - cz) - Math.hypot(b[0] - cx, b[1] - cy, b[2] - cz)); else list.sort((a, b) => a[1] - b[1] || (K.h3(a[0], a[1], a[2]) - K.h3(b[0], b[1], b[2])));
    const p = { cells: list, i: 0, t: 0, grow: o.grow ?? .6, life: o.life || 0, by: o.by, set: [], at: [cx * VS, cy * VS, cz * VS], kill: 0 };
    if (!p.grow) step(p, 0); places.push(p); return p;
  };
  function step(p, dt) {
    p.t += dt; const n = p.cells.length, upto = p.grow > 0 ? Math.min(n, Math.ceil(n * p.t / p.grow)) : n;
    for (; p.i < upto; p.i++) { const c = p.cells[p.i], cur = rd(c[0], c[1], c[2]); if (SOLID[cur] && HARD[cur] >= HARD[c[3]]) continue; wr(c[0], c[1], c[2], c[3]); p.set.push(c); }
    if (p.life && p.t > p.grow + p.life) { // crumble: from the top
      if (!p.kill) { p.kill = 1; p.set.sort((a, b) => b[1] - a[1]); p.k = 0; }
      const per = Math.max(1, Math.ceil(p.set.length * dt / .8)), list = [];
      for (let e = 0; e < per && p.k < p.set.length; e++, p.k++) { const c = p.set[p.k]; if (rd(c[0], c[1], c[2]) === c[3]) { wr(c[0], c[1], c[2], 0); if (rnd() < .2) list.push({ p: [(c[0] + .5) * VS, (c[1] + .5) * VS, (c[2] + .5) * VS], v: [(rnd() - .5) * 2, rnd() * 2, (rnd() - .5) * 2], m: c[3], s: VS * .6 }); } }
      cubes(list); if (list.length) fx('dust', p.at[0], p.at[1], p.at[2], { n: 4, spread: 1.5, speed: .6, size: .6 });
      if (p.k >= p.set.length) { B.queueCells(p.set.slice(0, 4000), { quiet: true }); return true; }
    }
    return p.i >= n && !p.life;
  }

  /* ================= MEND ================= */
  // every structure that left the world as a body is remembered (its world cells), so mend can put all of it back,
  // even the parts that fell outside the mend radius, burned, crumbled to cubes or settled as rubble far away
  const lost = new Map(); B.lost = lost; let lostN = 0;
  function remember(src, cl, rad) { const c = new Int32Array(cl.n); c.set(cl.a.subarray ? cl.a.subarray(0, cl.n) : cl.a.slice(0, cl.n)); lost.set(src, { cells: c, r: rad }); lostN += c.length;
    while (lostN > 3e6 && lost.size > 1) { const k = lost.keys().next().value; lostN -= lost.get(k).cells.length; lost.delete(k); } }
  function origAt(x, y, z) { const c = colAt(x >> 5, z >> 5); if (!c) return 0; if (!c.o) return rd(x, y, z); const oy0 = c.oy0 ?? c.y0, ony = c.ony ?? (c.o.length / 1024), oi = y - oy0; return oi < 0 ? K.M.rock : oi >= ony ? 0 : c.o[(x & 31) + 32 * (z & 31) + 1024 * oi]; }
  const mends = []; B.mends = mends;
  B.mend = (x, y, z, r, o = {}) => {
    flushCC(); mats(); const X = x * 4, Y = y * 4, Z = z * 4, R = r * 4, j = { X, Y, Z, R, time: o.time ?? 6, t: 0, list: [], gone: [], n: 0, cols: [], ci: 0, phase: 0, by: o.by, at: [x, y, z], rub: null };
    for (let a = Math.floor((X - R) / 32); a <= Math.floor((X + R) / 32); a++) for (let b = Math.floor((Z - R) / 32); b <= Math.floor((Z + R) / 32); b++) { const c = colAt(a, b); if (c && c.o) j.cols.push(c); }
    // fires out, bodies of this area pulled back
    B.douse(x, y, z, r);
    j.recs = new Set(); for (const [src, L] of lost) if (Math.hypot(src[0] - x, src[1] - y, src[2] - z) < r + L.r) j.recs.add(src);
    for (const b of B.bodies.slice()) { const s = b.src || b.p; if ((j.recs.has(b.src) || Math.hypot(s[0] - x, s[1] - y, s[2] - z) < r) && !b.held) { crumbleHome(b, j); } }
    mends.push(j); scanMend(j, now() + 9); return j.n;
  };
  function crumbleHome(b, j) { if (b.world) { removeBody(b); return; } qmat(b.q, b.R); const o = [0, 0, 0], st = Math.max(1, b.n / 40 | 0); let k = 0; const v = b.vox; for (let i = 0; i < v.d.length; i++) if (v.d[i] && (k++ % st) === 0) { const x = i % v.sx, z = ((i / v.sx) | 0) % v.sz, y = (i / (v.sx * v.sz)) | 0; cellW(b, x, y, z, o); j.gone.push(o[0], o[1], o[2]); } removeBody(b); }
  function scanMend(j, until) {
    const { X, Y, Z, R } = j, R2 = R * R;
    while (j.ci < j.cols.length) {
      if (now() > until) return false; const c = j.cols[j.ci++], O = c.o, oy0 = c.oy0 ?? c.y0, ony = c.ony ?? (O.length / 1024), D = c.d, dy0 = c.y0, dny = c.ny;
      const ylo = Math.max(Math.min(oy0, dy0), Math.floor(Y - R)), yhi = Math.min(Math.max(oy0 + ony, dy0 + dny) - 1, Math.ceil(Y + R));
      for (let y = ylo; y <= yhi; y++) for (let lz = 0; lz < 32; lz++) for (let lx = 0; lx < 32; lx++) {
        const wx = c.cx * 32 + lx, wz = c.cz * 32 + lz, dx = wx + .5 - X, dy = y + .5 - Y, dz = wz + .5 - Z; if (dx * dx + dy * dy + dz * dz > R2) continue;
        const oi = y - oy0, di = y - dy0, i = lx + 32 * lz, o = oi < 0 ? K.M.rock : oi >= ony ? 0 : O[i + 1024 * oi], d = di < 0 ? K.M.rock : di >= dny ? 0 : D[i + 1024 * di];
        if (o === d) continue;
        if (o) j.list.push(wx, y, wz, o); else { j.gone.push((wx + .5) * VS, (y + .5) * VS, (wz + .5) * VS); j.vanish = j.vanish || []; j.vanish.push(wx, y, wz); }
      }
    }
    if (j.phase === 0) { // whole fallen structures that started in the sphere, then rubble of this area that landed outside it
      if (j.recs && j.recs.size) { const have = new Set(); for (let i = 0; i < j.list.length; i += 4) have.add(KEY(j.list[i], j.list[i + 1], j.list[i + 2]));
        for (const src of j.recs) { const L = lost.get(src); if (!L) continue; const a = L.cells; for (let i = 0; i < a.length; i += 3) { const x = a[i], y = a[i + 1], z = a[i + 2], k = KEY(x, y, z); if (have.has(k)) continue; const o = origAt(x, y, z), d = rd(x, y, z); if (!o || o === d) continue; have.add(k); j.list.push(x, y, z, o); } lost.delete(src); } }
      j.vanish = j.vanish || []; for (const [k, s] of B.rubble) { if (!(j.recs && j.recs.has(s)) && Math.hypot(s[0] - j.at[0], s[1] - j.at[1], s[2] - j.at[2]) > R * VS) continue; const o = UNKEY(k, [0, 0, 0]); if (Math.hypot(o[0] + .5 - X, o[1] + .5 - Y, o[2] + .5 - Z) <= R) continue; j.vanish.push(o[0], o[1], o[2]); j.gone.push((o[0] + .5) * VS, (o[1] + .5) * VS, (o[2] + .5) * VS); B.rubble.delete(k); }
      // restore order: bottom up, goldseam veins on old break borders
      const L = j.list, n = L.length / 4, idx = new Int32Array(n); for (let i = 0; i < n; i++) idx[i] = i; idx.sort((a, b) => L[a * 4 + 1] - L[b * 4 + 1] || K.h3(L[a * 4], 0, L[a * 4 + 2], 4) - K.h3(L[b * 4], 0, L[b * 4 + 2], 4));
      const miss = new Set(); for (let i = 0; i < n; i++) miss.add(KEY(L[i * 4], L[i * 4 + 1], L[i * 4 + 2]));
      if (j.vanish && j.vanish.length) { const V = j.vanish, V2 = []; for (let i = 0; i < V.length; i += 3) if (!miss.has(KEY(V[i], V[i + 1], V[i + 2]))) V2.push(V[i], V[i + 1], V[i + 2]); j.vanish = V2; }
      j.ord = idx; j.gold = new Uint8Array(n); const gm = K.M.goldseam;
      for (let i = 0; i < n; i++) { const x = L[i * 4], y = L[i * 4 + 1], z = L[i * 4 + 2]; if (!SOLID[L[i * 4 + 3]] || HARD[L[i * 4 + 3]] >= 99 || y < gh(x, z)) continue; let border = false;
        for (const q of N6) { const X2 = x + q[0], Y2 = y + q[1], Z2 = z + q[2]; if (miss.has(KEY(X2, Y2, Z2))) continue; if (SOLID[rd(X2, Y2, Z2)]) { border = true; break; } }
        if (border && gm && Math.abs(K.noise3 ? K.noise3(x * .11, y * .11, z * .11) : K.h3(x, y, z) - .5) < .085) j.gold[i] = 1; }
      j.n = n; j.phase = 1; j.vi = 0;
    }
    return true;
  }
  function stepMend(j, dt) {
    if (j.phase === 0) { scanMend(j, now() + 2.5); return false; }
    j.t += dt; const T = j.time, L = j.list, n = L.length / 4, gm = K.M.goldseam, V = j.vanish || [];
    // rubble vanishes in the first quarter
    const vu = Math.min(V.length / 3, Math.ceil(V.length / 3 * Math.min(1, j.t / (T * .25)))); const dl = [];
    for (; j.vi < vu; j.vi++) { const x = V[j.vi * 3], y = V[j.vi * 3 + 1], z = V[j.vi * 3 + 2], m = rd(x, y, z); if (!m) continue; wr(x, y, z, 0); B.rubble.delete(KEY(x, y, z)); if (rnd() < .05) dl.push(x, y, z); }
    for (let i = 0; i < dl.length; i += 3) fx('gold', (dl[i] + .5) * VS, (dl[i + 1] + .5) * VS, (dl[i + 2] + .5) * VS, { n: 2, spread: .4, speed: 1.5 });
    // flying cubes leave a flight time ahead of their lock-in
    const t0 = T * .15, span = T * .85, fly = .9, list = [], st = Math.max(1, Math.floor(n / 1500)), g = j.gone;
    j.fi = j.fi || 0; const fup = Math.min(n, Math.floor(n * K.sat((j.t + fly - t0) / span)));
    for (; j.fi < fup; j.fi++) { if (j.fi % st) continue; const q = j.ord[j.fi], x = L[q * 4], y = L[q * 4 + 1], z = L[q * 4 + 2], m = L[q * 4 + 3], tx = (x + .5) * VS, ty = (y + .5) * VS, tz = (z + .5) * VS;
      let sx, sy, sz; if (g.length) { const k = ((rnd() * g.length / 3) | 0) * 3; sx = g[k]; sy = g[k + 1]; sz = g[k + 2]; } else { const a = rnd() * 6.28, d = 3 + rnd() * 6; sx = tx + Math.cos(a) * d; sz = tz + Math.sin(a) * d; sy = (K.groundY ? K.groundY(sx, sz) : ty - 4) + .3; }
      const T2 = fly * (.8 + rnd() * .4); list.push({ p: [sx, sy, sz], v: [(tx - sx) / T2, (ty - sy) / T2 + .5 * G * T2, (tz - sz) / T2], m, s: VS, home: [tx, ty, tz], t: T2 }); }
    cubes(list);
    const up = Math.min(n, Math.floor(n * K.sat((j.t - t0) / span))); j.li = j.li || 0; let lk = 0;
    for (; j.li < up; j.li++) { const q = j.ord[j.li], x = L[q * 4], y = L[q * 4 + 1], z = L[q * 4 + 2], m = j.gold[q] ? gm : L[q * 4 + 3]; wr(x, y, z, m); B.rubble.delete(KEY(x, y, z)); unburn(x, y, z); if (j.gold[q] && rnd() < .3 && lk++ < 30) fx('gold', (x + .5) * VS, (y + .5) * VS, (z + .5) * VS, { n: 2, spread: .2, speed: .6 }); }
    if (K.gfx && K.gfx.light && j.t < T) K.gfx.light(j.at[0], j.at[1] + 2, j.at[2], 1, .8, .35, Math.min(30, j.R * VS));
    if (j.li >= n && j.vi >= V.length / 3) { if (K.game && K.game.stats) K.game.stats.mended = (K.game.stats.mended || 0) + n; emit('mend', { at: j.at, n }); return true; }
    return false;
  }

  /* ================= FIRE ================= */
  const fires = new Map(); B.fires = fires; const chars = [];
  const unburn = (x, y, z) => { if (fires.size) fires.delete(KEY(x, y, z)); };
  function igniteCell(x, y, z, str) {
    if (fires.size >= B.lim.fires) return false; const m = rd(x, y, z); if (!SOLID[m] || BURN[m] <= 0) return false; const k = KEY(x, y, z); if (fires.has(k)) return false;
    // needs air next to it
    let air = false; for (const n of N6) if (!SOLID[rd(x + n[0], y + n[1], z + n[2])]) { air = true; break; } if (!air) return false;
    const kd = KIND[m], fast = kd === 5 || kd === 7 || /thatch/.test(K.MATS[m].name);
    fires.set(k, { x, y, z, m, t: 0, dur: (fast ? 2 + rnd() * 2.5 : 5 + rnd() * 6) / (.4 + BURN[m]), str: str ?? 1, fast });
    if (!fast && K.M.ember) wr(x, y, z, K.M.ember); return true;
  }
  function igniteAround(x, y, z, r, s) { let n = 0; for (let b = -r; b <= r; b++) for (let c = -r; c <= r; c++) for (let a = -r; a <= r; a++) if (rnd() < .4 * s && igniteCell(x + a, y + b, z + c, 1)) n++; return n; }
  B.ignite = (x, y, z, r = 1) => { mats(); flushCC(); const R = Math.max(1, Math.round(r * 4)), X = vox(x), Y = vox(y), Z = vox(z); let n = 0; for (let b = -R; b <= R; b++) for (let c = -R; c <= R; c++) for (let a = -R; a <= R; a++) { if (a * a + b * b + c * c > R * R) continue; if (igniteCell(X + a, Y + b, Z + c, 1)) n++; } if (n) snd('fire_start', [x, y, z], .7); return n; };
  B.douse = (x, y, z, r = 2) => { const X = x * 4, Y = y * 4, Z = z * 4, R = r * 4; let n = 0; for (const [k, f] of fires) { if (Math.hypot(f.x - X, f.y - Y, f.z - Z) > R) continue; fires.delete(k); n++; if (rd(f.x, f.y, f.z) === K.M.ember) wr(f.x, f.y, f.z, K.M.charcoal); if (n % 6 === 0) fx('steam', (f.x + .5) * VS, (f.y + .5) * VS, (f.z + .5) * VS, { n: 3, spread: .5, speed: 1.5 }); } return n; };
  let fireAcc = 0, fireSeeds = [];
  const NB = [[0, 1, 0, 3], [0, 1, 0, 3], [1, 0, 0, 1], [-1, 0, 0, 1], [0, 0, 1, 1], [0, 0, -1, 1], [0, -1, 0, .4], [1, 1, 0, 2], [-1, 1, 0, 2], [0, 1, 1, 2], [0, 1, -1, 2]];
  function stepFire(dt) {
    fireAcc += dt; if (fireAcc < .1) return; const h = fireAcc; fireAcc = 0; if (!fires.size && !chars.length) return;
    const rain = K.gfx && K.gfx.env && K.gfx.env.rain || 0, add = [], P = K.game && K.game.player && K.game.player.p, clus = new Map();
    let vis = 0; const visN = Math.max(1, (fires.size / 14) | 0);
    for (const [k, f] of fires) {
      f.t += h * (1 + rain * 2); const m = rd(f.x, f.y, f.z); if (!SOLID[m]) { fires.delete(k); continue; }
      // spread: mostly up and sideways; strength decays a little each generation (natural burn-out)
      if (f.t > .6 && f.str > .25) { const tries = f.fast ? 3 : 2; for (let t = 0; t < tries; t++) { const nb = NB[(rnd() * NB.length) | 0], X = f.x + nb[0], Y = f.y + nb[1], Z = f.z + nb[2], mm = rd(X, Y, Z);
        if (BURN[mm] > 0 && rnd() < h * BURN[mm] * nb[3] * 8 * f.str * (1 - rain)) add.push(X, Y, Z, f.str * (.998 - rnd() * .004)); }
        if (rnd() < h * .03 * f.str) { const X = f.x + ((rnd() - .5) * 20 | 0), Y = f.y + ((rnd() * 8) | 0), Z = f.z + ((rnd() - .5) * 20 | 0); add.push(X, Y, Z, f.str * .8); fx('ember', (f.x + .5) * VS, (f.y + 1) * VS, (f.z + .5) * VS, { n: 3, spread: .3, speed: 2, up: 3 }); } }
      if (vis++ % visN === 0) { fx('fire', (f.x + .5) * VS, (f.y + 1) * VS, (f.z + .5) * VS, { n: 1, spread: .3, size: .5 + f.str * .4, life: .8 }); if (rnd() < .3) fx('smoke', (f.x + .5) * VS, (f.y + 2) * VS, (f.z + .5) * VS, { n: 1, spread: .5, size: 1.2, life: 4, up: 1.5 }); }
      const ck = (f.x >> 4) * 100000 + (f.z >> 4); const cc = clus.get(ck); if (cc) { cc[0] += f.x; cc[1] += f.y; cc[2] += f.z; cc[3]++; } else clus.set(ck, [f.x, f.y, f.z, 1]);
      if (f.t > f.dur) { fires.delete(k); const hard = HARD[f.m] >= 2 && !f.fast; if (hard && rnd() < .65 && K.M.charcoal) { wr(f.x, f.y, f.z, K.M.charcoal); chars.push(f.x, f.y, f.z, 8 + rnd() * 20); } else { wr(f.x, f.y, f.z, 0); fireSeeds.push([f.x, f.y, f.z, f.m]); if (rnd() < .15) fx('ash', (f.x + .5) * VS, (f.y + .5) * VS, (f.z + .5) * VS, { n: 2, spread: .3 }); } }
    }
    for (let i = 0; i < add.length; i += 4) { const ok = igniteCell(add[i], add[i + 1], add[i + 2], 1); if (ok) fires.get(KEY(add[i], add[i + 1], add[i + 2])).str = add[i + 3]; }
    // charcoal crumbles later
    for (let i = chars.length - 4; i >= 0; i -= 4) { chars[i + 3] -= h; if (chars[i + 3] > 0) continue; const x = chars[i], y = chars[i + 1], z = chars[i + 2]; if (rd(x, y, z) === K.M.charcoal && rnd() < .55) { wr(x, y, z, 0); fireSeeds.push([x, y, z, K.M.charcoal]); } chars.splice(i, 4); }
    if (fireSeeds.length > 40 || (fireSeeds.length && rnd() < .1)) { B.queueCells(fireSeeds, { quiet: true }); fireSeeds = []; }
    // lights for the biggest clusters near the player
    if (K.gfx && K.gfx.light) { const L = [...clus.values()].map(c => [c[0] / c[3] * VS, c[1] / c[3] * VS + .5, c[2] / c[3] * VS, c[3]]); if (P) L.sort((a, b) => (Math.hypot(a[0] - P[0], a[2] - P[2]) - a[3] * .2) - (Math.hypot(b[0] - P[0], b[2] - P[2]) - b[3] * .2)); B.fireLights = L.slice(0, 6); }
    if (fires.size && K.audio && K.audio.loop && P) { const L = B.fireLights && B.fireLights[0]; if (L) try { K.audio.loop('brk-fire', 'fire', { at: L, vol: Math.min(1, fires.size / 150) }); } catch (e) {} } else if (!fires.size && K.audio && K.audio.stopLoop) try { K.audio.stopLoop('brk-fire'); } catch (e) {}
  }

  /* ================= UPDATE ================= */
  const M4 = new Float32Array(16);
  function drawBody(b) {
    if (!b.handle || !K.gfx || !K.gfx.body) return; qmat(b.q, b.R); const R = b.R, s = VS, c = b.com;
    M4[0] = R[0] * s; M4[1] = R[1] * s; M4[2] = R[2] * s; M4[3] = 0; M4[4] = R[3] * s; M4[5] = R[4] * s; M4[6] = R[5] * s; M4[7] = 0; M4[8] = R[6] * s; M4[9] = R[7] * s; M4[10] = R[8] * s; M4[11] = 0;
    M4[12] = b.p[0] - (R[0] * c[0] + R[3] * c[1] + R[6] * c[2]) * s; M4[13] = b.p[1] - (R[1] * c[0] + R[4] * c[1] + R[7] * c[2]) * s; M4[14] = b.p[2] - (R[2] * c[0] + R[5] * c[1] + R[8] * c[2]) * s; M4[15] = 1;
    try { K.gfx.body(b.handle, M4, b.dis ? { dissolve: b.dis } : undefined); } catch (e) {}
  }
  let avg = 0;
  B.update = (dt) => {
    const t0 = now(); mats(); flushCC(); cubeUsed = 0; dentsLeft = 2; dt = Math.min(dt || 0, 1 / 15);
    runCollapses(dt);
    // solver
    const ts = now(); while (now() - ts < B.lim.solverMs) { if (!job) { job = jobs.shift(); if (!job) break; startJob(job); } if (stepJob(job, ts + B.lim.solverMs)) job = null; }
    B.stats.solverMs = now() - ts; B.stats.jobs = jobs.length + (job ? 1 : 0);
    // bodies
    const tp0 = now(), subs = dt > 1 / 45 ? 2 : 1, h = dt / subs;
    for (const b of B.bodies.slice()) {
      if (b.dead) continue; b.age += dt; b.hitT -= dt;
      if (!b.ready || b.world) { drawBody(b); continue; }
      if (b.gone !== undefined) { if (--b.gone <= 0 || remeshDone(b)) removeBody(b); else drawBody(b); continue; }
      if (b.settle) { runSettle(b, B.lim.settlePerFrame); drawBody(b); continue; }
      if (b.wait > 0) { b.wait--; if (remeshDone(b)) b.wait = 0; drawBody(b); continue; }
      if (b.hush > 0) { b.hush -= dt; drawBody(b); continue; }
      if (b.pieces) { for (let s = 0; s < subs; s++) stepBody(b, h); drawBody(b); continue; }  // waiting for piece meshes
      if (now() - tp0 > B.lim.physMs * 2 && b.n < 2000 && !b.held) { drawBody(b); continue; }  // over budget: small ones wait a frame
      for (let s = 0; s < subs; s++) stepBody(b, h);
      if (b.bad) { b.bad = false; b.p = (b.src || [0, 0, 0]).slice(); b.v = [0, 0, 0]; b.w = [0, 0, 0]; b.q = [0, 0, 0, 1]; crumble(b); continue; }
      if (b.split && !b.pieces) { b.splitP = b.p.slice(); if (doSplit(b)) continue; }
      const fallen = b.p[1] < -60 || (K.groundY && b.age > 2 && b.p[1] < K.groundY(b.p[0], b.p[2]) - 30);
      if (fallen) { crumble(b); continue; }
      if (!b.held && (b.sleepT > .5 || b.age > 14)) { if (b.n < 30) crumble(b); else { b.settle = prepSettle(b); b.v = [0, 0, 0]; b.w = [0, 0, 0]; runSettle(b, B.lim.settlePerFrame); } }
      drawBody(b);
    }
    B.stats.physMs = now() - tp0;
    for (let i = places.length - 1; i >= 0; i--) if (step(places[i], dt)) places.splice(i, 1);
    for (let i = mends.length - 1; i >= 0; i--) if (stepMend(mends[i], dt)) mends.splice(i, 1);
    stepFire(dt);
    if (B.fireLights && K.gfx && K.gfx.light && fires.size) for (const L of B.fireLights) K.gfx.light(L[0], L[1], L[2], 1, .55, .2, Math.min(18, 4 + Math.sqrt(L[3]) * 2));
    const ms = now() - t0; avg = avg * .95 + ms * .05; let cells = 0; for (const b of B.bodies) cells += b.n;
    Object.assign(B.stats, { bodies: B.bodies.length, cells, fires: fires.size, ms, avg, max: Math.max(B.stats.max * .995, ms) });
  };
  B.busy = () => !!(job || jobs.length || collapses.length || B.bodies.length || places.length || mends.length);
}
