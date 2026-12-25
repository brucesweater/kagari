'use strict';
/* KAGARI boss: Namazu 鯰, the great earthquake catfish (page only). Own design: a 34 m slate-skinned catfish with a lantern-yellow belly,
   glowing fault-line seams down its back, a shrine rope and broken gate beams stuck in its hide, long jointed whiskers.
   It swims THROUGH the ground like water. K.namazu = {start(x,z), stop(), active, update(dt), hp, hpMax, mode, force(attack), pts}.
   Attacks (all with tells): breach, tail sweep, whisker lash, swallow-and-spit, deep quake. Stranded after a breach for 5 s = belly glows, x3 damage.
   Body = 11 jointed segments (head + 9 body + tail) + jaw + 2 whisker chains of 4 links, cell 0.25 m, drawn with K.gfx.rig. */
if (K.IS_PAGE) {
  const C = 0.25, PI = Math.PI, TAU = PI * 2, V = K.v3 || {};
  const len3 = (a) => Math.hypot(a[0], a[1], a[2]), sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s], nrm = a => { const l = len3(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t, sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const ex = (k, dt) => 1 - Math.exp(-k * dt);
  let seed = 12345; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

  /* ---------- materials (page only, used only by this mesh) ---------- */
  const D = K.defMat;
  const MS = {
    skin: D('namaSkin', { c: '#3b4450', c2: '#55606c', pat: 'skin', rough: .4, spec: .55, hard: 99, snd: 'stone' }),
    spot: D('namaSpot', { c: '#262c34', c2: '#343c46', pat: 'skin', rough: .45, spec: .5, hard: 99 }),
    belly: D('namaBelly', { c: '#e2b04a', c2: '#f6d98a', pat: 'skin', rough: .5, spec: .35, glow: .12, hard: 99 }),
    seam: D('namaSeam', { c: '#ffb43c', c2: '#ffe9a0', pat: 'ember', glow: 1.6, hard: 99 }),
    maw: D('namaMaw', { c: '#ff5a24', c2: '#ffcf6a', pat: 'ember', glow: 2.4, hard: 99 }),
    eye: D('namaEye', { c: '#fff0a8', c2: '#ffc54a', pat: 'glass', glow: 3, spec: 1, rough: .05, hard: 99 })
  };
  const M = K.M;

  /* ---------- body plan ---------- */
  // segment: len, front width/height, back width/height (metres)
  const SEG = [{ len: 8, head: true }];
  const BW = [8.4, 8.0, 7.4, 6.7, 5.9, 5.0, 4.1, 3.2, 2.4, 1.7], BH = [5.2, 5.0, 4.7, 4.3, 3.8, 3.3, 2.8, 2.3, 1.8, 1.4];
  for (let i = 0; i < 9; i++) SEG.push({ len: 2.6, w0: BW[i], w1: BW[i + 1], h0: BH[i], h1: BH[i + 1], k: i + 1 });
  SEG.push({ len: 3.2, tail: true });
  const NS = SEG.length, NP = NS + 1;                       // 11 segments, 12 spine points
  const B_JAW = NS, B_WH = NS + 1, WL = 4, WLEN = 2.3;        // bones: 0..10 segments, 11 jaw, 12..19 whiskers
  const NB = NS + 1 + WL * 2;
  const RAD = SEG.map(s => s.head ? 2.7 : s.tail ? 1.0 : s.h0 / 2);   // lying radius per spine point

  /* ---------- voxel model ---------- */
  const segDist = (p, a, b) => { const ab = sub(b, a), t = clamp(dot(sub(p, a), ab) / dot(ab, ab), 0, 1); return len3(sub(p, add(a, mul(ab, t)))); };
  const H3 = (x, y, z, s) => K.h3 ? K.h3(Math.floor(x * 4), Math.floor(y * 4), Math.floor(z * 4), s) : .5;
  const bodyShape = (s, x, y, z) => {
    // z in [-len, +0.6]; ellipse-ish cross-section with flat belly
    const t = clamp(-z / s.len, 0, 1), a = lerp(s.w0, s.w1, t) / 2 * (z > 0 ? .97 : 1), b = lerp(s.h0, s.h1, t) / 2 * (z > 0 ? .97 : 1);
    const yb = y < 0 ? b * .82 : b, q = Math.pow(Math.abs(x) / a, 2.3) + Math.pow(Math.abs(y) / yb, 2.1);
    let m = 0;
    if (q <= 1 && z >= -s.len) {
      if (y < -b * .32) m = MS.belly;
      else if (Math.abs(x) < .3 && y > b * .78) m = MS.seam;
      else if (y > b * .45 && H3(x * .5, 0, z + s.k * 7, 7) > .86 && Math.abs(x) < a * .7) m = MS.seam;
      else m = H3(x * .7, y * .7, z * .7 + s.k * 11, 3) > .78 ? MS.spot : MS.skin;
      if (q < .55) return m;             // inside: any solid
    }
    // pectoral fins on the first body segment
    if (s.k === 1 && Math.abs(x) > a * .8 && Math.abs(x) < a + 2.4 && y > -b * .55 && y < -b * .55 + .5 && z < -.3 && z > -2.6 + (Math.abs(x) - a) * .5) return m || MS.skin;
    // small dorsal fin
    if (s.k === 4 && Math.abs(x) < .3 && y > 0 && y < b + 1.6 * (1 - Math.abs(z + 1.2) / 1.3) && z < 0 && z > -2.5) return m || MS.skin;
    // shrine rope (shimenawa) around the second body segment, paper streamers hanging off it
    if (s.k === 2) { const zz = z + 1.3, qq = Math.pow(Math.abs(x) / (a + .55), 2.3) + Math.pow(Math.abs(y) / (yb + .55), 2.1);
      if (Math.abs(zz) < .42 && qq <= 1 && y > -b * .45 && !m) return M.rope;
      for (const sx of [-1, 1]) for (const k of [0, 1]) { const px = sx * (a * (k ? .62 : .95) + .3), py = k ? b + .25 : .1;
        if (Math.abs(x - px) < .26 && y < py && y > py - 1.6 && Math.abs(zz - ((Math.floor((py - y) / .5) & 1) ? .25 : -.25)) < .26 && !m) return M.linen; } }
    // broken gate pillar and beams stuck in the back
    if (s.k === 3 && segDist([x, y, z], [1.0, b * .6, -.8], [3.4, b + 5.6, -2.6]) < .5) return segDist([x, y, z], [1.0, b * .6, -.8], [3.4, b + 5.6, -2.6]) < .5 && y > b + 5.0 ? M.lacquerB : M.lacquer;
    if (s.k === 5 && segDist([x, y, z], [-.6, b * .6, -.6], [-3.6, b + 3.2, -1.8]) < .45) return M.beam;
    if (s.k === 5 && segDist([x, y, z], [-4.6, b + 3.0, -1.0], [-1.2, b + 3.9, -2.4]) < .42) return M.lacquer;
    if (s.k === 6 && segDist([x, y, z], [.4, b * .6, -.6], [1.6, b + 2.6, .2]) < .38) return M.beam;
    return m;
  };
  const headShape = (x, y, z, jaw) => {
    const t = clamp(-z / 8, 0, 1); if (z > 0 || z < -8.3) return 0;
    const rr = t >= .32 ? 1 : Math.sqrt(1 - Math.pow((.32 - t) / .32, 2)), a = 4.5 * (.55 + .45 * rr) * (1 - .04 * t);
    const top = 1.1 + 1.7 * sm(0, .8, t), bot = -1.2 - 1.5 * sm(0, .7, t), f = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(x) / a, 2.6)));
    const nose = t < .03 ? 1 - (.03 - t) * 12 : 1;
    if (Math.abs(x) > a || y > top * f * nose || y < bot * f * nose) return 0;
    const mouthZ = -5.4, ML = -.6, inMouth = z > mouthZ;
    if (inMouth && !jaw && y < ML) return 0;
    if (inMouth && jaw && y >= ML) return 0;
    if (!inMouth && jaw) return 0;
    // eyes
    for (const sx of [-1, 1]) if (Math.hypot(x - sx * a * .86, y - .55, z + 2.7) < .42) return MS.eye;
    // mouth: glowing inside of the upper jaw and the tongue, lips stay skin
    const lip = Math.abs(x) > a * .86 || t < .045;
    if (inMouth && !lip && !jaw && y < ML + .55) return MS.maw;
    if (inMouth && !lip && jaw && y > ML - .5) return MS.maw;
    if (y < bot * f * .3 - .1) return MS.belly;
    if (Math.abs(x) < .3 && y > top * f * .92 && t > .35) return MS.seam;
    if (y > top * f * .7 && H3(x * .6, 1, z * .6, 9) > .9) return MS.seam;
    return H3(x * .6, y * .6, z * .6, 4) > .8 ? MS.spot : MS.skin;
  };
  const tailShape = (x, y, z) => {
    if (z > .6 || z < -3.2) return 0; const t = clamp(-z / 3.2, 0, 1), hh = .7 + 2.6 * Math.sin(t * PI * .55) - (t > .85 ? (t - .85) * 8 : 0);
    const notch = t > .7 && Math.abs(y) < (t - .7) * 3; if (notch) return 0;
    const th = .55 * (1 - t * .7); if (Math.abs(x) > th || Math.abs(y) > hh) return 0;
    if (Math.abs(y) > hh - .3) return MS.spot; return y < -hh * .5 && t < .3 ? MS.belly : MS.skin;
  };
  const whiskShape = (k) => (x, y, z) => { const r = .36 - k * .06; if (z > .15 || z < -WLEN - .1) return 0; if (Math.hypot(x, y) > r) return 0;
    return k === WL - 1 && z < -WLEN + .7 ? MS.seam : ((Math.floor(-z / .5) & 1) ? MS.skin : MS.spot); };

  // build one part: shape over metre bounds -> {skin Vox, belly Vox, ox,oy,oz}
  const part = (fn, x0, x1, y0, y1, z0, z1, bone, pivot = [0, 0, 0]) => {
    const ix0 = Math.floor(x0 / C), iy0 = Math.floor(y0 / C), iz0 = Math.floor(z0 / C), sx = Math.ceil(x1 / C) - ix0, sy = Math.ceil(y1 / C) - iy0, sz = Math.ceil(z1 / C) - iz0;
    const vs = new K.Vox(sx, sy, sz), vb = new K.Vox(sx, sy, sz);
    for (let y = 0; y < sy; y++) for (let z = 0; z < sz; z++) for (let x = 0; x < sx; x++) {
      const m = fn((ix0 + x + .5) * C + pivot[0], (iy0 + y + .5) * C + pivot[1], (iz0 + z + .5) * C + pivot[2]); if (!m) continue;
      (m === MS.belly ? vb : vs).set(x, y, z, m); }
    return { vs, vb, o: { bone, ox: 512 + ix0, oy: 512 + iy0, oz: 512 + iz0 } };
  };
  const JAWP = [0, -.6, -5.4];
  let meshes = null;
  const buildMesh = () => {
    const parts = [];
    parts.push(part((x, y, z) => headShape(x, y, z, false), -4.8, 4.8, -3, 3.2, -8.3, .1, 0));
    parts.push(part((x, y, z) => headShape(x, y, z, true), -4.8, 4.8, -2.8, .4, -.2, 5.6, B_JAW, JAWP));
    for (let i = 1; i < NS - 1; i++) { const s = SEG[i], hw = Math.max(s.w0 / 2 + 2.8, 5.2); parts.push(part((x, y, z) => bodyShape(s, x, y, z), -hw, hw, -s.h0 / 2 - .4, s.h0 / 2 + 6.4, -s.len - .2, .8, i)); }
    parts.push(part(tailShape, -.8, .8, -3.6, 3.6, -3.4, .8, NS - 1));
    for (let w = 0; w < 2; w++) for (let k = 0; k < WL; k++) parts.push(part(whiskShape(k), -.5, .5, -.5, .5, -WLEN - .2, .3, B_WH + w * WL + k));
    const os = new K.MeshOut(1 << 16), ob = new K.MeshOut(1 << 14);
    for (const p of parts) { K.meshVox(p.vs, os, p.o); K.meshVox(p.vb, ob, p.o); }
    const pack = o => ({ o: o.o.slice(0, o.no), no: o.no, c: o.c.slice(0, o.nc), nc: o.nc });
    meshes = { skin: pack(os), belly: pack(ob) };
    meshes.hs = K.gfx.mesh(meshes.skin); meshes.hb = K.gfx.mesh(meshes.belly);
    // boulder for the spit attack
    const rv = new K.Vox(7, 7, 7); for (let y = 0; y < 7; y++) for (let z = 0; z < 7; z++) for (let x = 0; x < 7; x++) if (Math.hypot(x - 3, y - 3, z - 3) < 3.2 + (K.h3 ? K.h3(x, y, z, 5) - .5 : 0)) rv.set(x, y, z, (x + y + z) % 3 ? M.basalt : M.mossrock || M.basalt);
    const ro = K.meshVox(rv, new K.MeshOut(1 << 12), { bone: 0, ox: 509, oy: 509, oz: 509 }); meshes.rock = K.gfx.mesh(pack(ro));
  };

  /* ---------- world helpers ---------- */
  const LAKE = 64;
  const surf = (x, z) => { const h = K.landH ? K.landH(x, z) : 64; if (h < LAKE && K.craterR && K.craterR(x, z) < 100) return { y: LAKE, water: true, g: h }; return { y: h, water: false, g: h }; };
  const NATURAL = new Set(); ['grass', 'grassD', 'grassDry', 'moss', 'forest', 'dirt', 'path', 'mud', 'clay', 'sand', 'gravel', 'rake', 'rock', 'basalt', 'cliff', 'mossrock', 'ash', 'scoria', 'snow', 'water', 'spring', 'fall', 'ice', 'lava', 'leafC', 'leafG', 'leafL', 'leafP', 'maple', 'mapleO', 'ginkgo', 'sakura', 'bamboo', 'bambooL', 'rice', 'riceG', 'bark', 'barkD', 'barkP'].forEach(n => M[n] !== undefined && NATURAL.add(M[n]));
  const wget = (x, y, z) => K.world && K.world.get ? K.world.get(Math.floor(x * 4), Math.floor(y * 4), Math.floor(z * 4)) : 0;
  const builtAt = (x, z) => { const g = K.landH ? K.landH(x, z) : 64; for (const dy of [1.2, 2.6, 4]) { const m = wget(x, g + dy, z); if (m && m !== 255 && !NATURAL.has(m) && K.MATS[m] && !K.MATS[m].liquid) return g; } return null; };
  const protectedAt = (x, z) => Math.abs(x) < 15 && Math.abs(z) < 15;        // the Great Fire Tower stands
  const budget = { cells: 0, houses: 0, max: 60000, maxHouses: 20 };
  const brk = (x, y, z, r, pw, o = {}) => { if (!K.brk || !K.brk.sphere || protectedAt(x, z) || budget.cells > budget.max) return 0;
    try { const n = K.brk.sphere(x, y, z, r, pw, Object.assign({ by: N.actor, debris: .7, team: 'boss' }, o)) | 0; budget.cells += n; return n; } catch (e) { K.err && K.err('namazu.brk', e); return 0; } };
  const shake = (s, t) => K.gfx && K.gfx.shake && K.gfx.shake(s, t);
  const puff = (k, x, y, z, o) => K.fx && K.fx.puff && K.fx.puff(k, x, y, z, o);
  const snd = (n, at, o = {}) => K.audio && K.audio.play && K.audio.play(n, Object.assign({ at }, o));
  const dirtCubes = (x, y, z, n, sp, up, mat) => { if (!K.fx || !K.fx.cubes) return; const L = []; const m = mat || wget(x, y - .3, z) || M.dirt;
    for (let i = 0; i < n; i++) { const a = rnd() * TAU, s = sp * (.3 + rnd()); L.push({ p: [x + Math.cos(a) * rnd() * 2, y + .2, z + Math.sin(a) * rnd() * 2], v: [Math.cos(a) * s, up * (.6 + rnd() * .7), Math.sin(a) * s], m: K.MATS[m] && !K.MATS[m].liquid ? m : M.dirt, s: .25 + rnd() * .3 }); }
    K.fx.cubes(L); };

  /* ---------- hitting actors ---------- */
  const targets = () => { const g = K.game || {}, L = (g.actors || []).filter(a => a && !a.dead && a.team !== 'boss' && a.team !== 'moth' && a.p); if (g.player && !g.player.dead && !L.includes(g.player)) L.push(g.player); return L; };
  const hitActor = (a, amt, o) => {
    if (!a || a.dead || !(amt > 0) || !isFinite(amt)) return; amt = Math.min(20, amt); o = Object.assign({ by: N.actor, team: 'boss' }, o);
    if (o.push && !o.push.every(isFinite)) delete o.push;
    if (K.hit) { try { K.hit(a, amt, o); } catch (e) { K.err && K.err('namazu.hit', e); } return; }
    if (a.onHurt && a.onHurt(amt, o) === false) return;
    a.hp = Math.max(0, (a.hp || 0) - amt); if (o.push && a.v) { a.v[0] += o.push[0]; a.v[1] += o.push[1]; a.v[2] += o.push[2]; }
    K.emit && K.emit('hurt', { a, amount: amt, at: a.p.slice() }); if (a.hp <= 0 && a !== K.game.player) { a.dead = true; a.onDie && a.onDie(o); }
  };
  const area = (x, y, z, r, amt, kind, pushK = 10, set) => { for (const a of targets()) { if (set && set.has(a)) continue; const c = [a.p[0], a.p[1] + (a.h || 1.7) / 2, a.p[2]], d = len3(sub(c, [x, y, z]));
      if (d < r + (a.r || .4)) { set && set.add(a); const dir = nrm([c[0] - x, .0001, c[2] - z]); hitActor(a, amt * (1 - .4 * d / (r + 1)), { kind, push: [dir[0] * pushK, pushK * .55, dir[2] * pushK] }); } } };

  /* ---------- state ---------- */
  const N = K.namazu = { active: false, mode: 'off', hp: 3000, hpMax: 3000, phase: 1, pts: [], name: { en: 'Namazu, the Earthshaker', zh: '鯰 · 撼地者' } };
  let S = null;   // fight state
  const bones = new Float32Array(16 * NB), segM = []; for (let i = 0; i < NB; i++) segM.push(new Float32Array(16));
  const frame = (o, f, roll, M16) => {   // write bone matrix for a frame at pivot o, forward f, roll
    let up = Math.abs(f[1]) > .97 ? [0, 0, 1] : [0, 1, 0]; let x = nrm(cross(up, f)), y = cross(f, x);
    if (roll) { const c = Math.cos(roll), s = Math.sin(roll), x2 = add(mul(x, c), mul(y, s)), y2 = add(mul(x, -s), mul(y, c)); x = x2; y = y2; }
    M16[0] = x[0]; M16[1] = x[1]; M16[2] = x[2]; M16[3] = 0; M16[4] = y[0]; M16[5] = y[1]; M16[6] = y[2]; M16[7] = 0; M16[8] = f[0]; M16[9] = f[1]; M16[10] = f[2]; M16[11] = 0; M16[12] = o[0]; M16[13] = o[1]; M16[14] = o[2]; M16[15] = 1;
    return M16; };
  const toBone = (M16, i) => { const k = i * 16; for (let r = 0; r < 3; r++) { bones[k + r] = M16[r] * C; bones[k + 4 + r] = M16[4 + r] * C; bones[k + 8 + r] = M16[8 + r] * C;
      bones[k + 12 + r] = M16[12 + r] - (M16[r] + M16[4 + r] + M16[8 + r]) * C * 512; } bones[k + 3] = bones[k + 7] = bones[k + 11] = 0; bones[k + 15] = 1; };
  const lp = (M16, p) => [M16[12] + M16[0] * p[0] + M16[4] * p[1] + M16[8] * p[2], M16[13] + M16[1] * p[0] + M16[5] * p[1] + M16[9] * p[2], M16[14] + M16[2] * p[0] + M16[6] * p[1] + M16[10] * p[2]];

  const mkActor = (id, i) => ({ id: 'namazu-' + id, kind: 'namazu', team: 'boss', boss: true, seg: i, p: [0, 0, 0], v: [0, 0, 0], yaw: 0, r: 3, h: 5, hp: 3000, hpMax: 3000, dead: false,
    onHurt(amount, o) { if (!S || N.mode === 'dying' || (o && (o.team === 'boss' || (o.by && o.by.team === 'boss')))) return false; N.damage(amount, o, this); return false; }, onDie() {} });

  N.start = (x = 0, z = -60) => {
    if (S) N.stop(); seed = 777 + Math.floor(Math.abs(x * 13 + z * 7));
    const s0 = surf(x, z), yaw = Math.atan2(-x, -z) + .6;
    S = { t: 0, head: [x, s0.y - 12, z], yaw, spd: 0, depth: 12, lift: 0, pitch: 0, roll: 0, rollT: 0, jaw: 0, jawT: 0, weak: 0, flash: 0, atk: null, next: 4, last: '', trav: 0, house: 0,
      wh: [[], []], boulders: [], rings: [], dmgSet: null, wave: 0, hpShown: -1, barT: 0, glowL: 0, orbit: rnd() < .5 ? 1 : -1, sinkT: 0 };
    N.hp = N.hpMax; N.phase = 1; budget.cells = 0; budget.houses = 0;
    N.pts = []; for (let i = 0; i < NP; i++) N.pts.push([x - Math.sin(yaw) * i * 3, s0.y - 14 - i * .5, z - Math.cos(yaw) * i * 3]);
    for (let w = 0; w < 2; w++) for (let k = 0; k <= WL; k++) S.wh[w].push({ p: [x, s0.y - 12, z], q: [x, s0.y - 12, z] });
    N.actors = [mkActor('head', 0), mkActor('fore', 2), mkActor('mid', 4), mkActor('back', 6), mkActor('rear', 8), mkActor('tail', 10)];
    const g = K.game; if (g && g.actors) for (const a of N.actors) g.actors.push(a); N.actor = N.actors[0];
    N.active = true; setMode('intro'); emitBar(true);
    K.emit && K.emit('toast', { en: 'The lake boils. Namazu wakes!', zh: '湖水沸腾——鯰醒了！' });
    snd('quake', [x, s0.y, z], { vol: 1 });
  };
  N.stop = () => { if (!S) return; const g = K.game; if (g && g.actors && N.actors) g.actors = g.actors.filter(a => !N.actors.includes(a)); S = null; N.active = false; N.mode = 'off'; emitBar(false); };
  const emitBar = show => K.emit && K.emit('boss', { name: N.name, hp: Math.max(0, Math.round(N.hp)), hpMax: N.hpMax, show, phase: N.phase, weak: !!(S && S.weak > 0) });
  N.damage = (amount, o, part) => {
    if (!S || N.mode === 'dying' || !(amount > 0)) return;
    const key = (o && o.by && o.by.id || '?') + '|' + (o && o.kind || ''); if (S.hitF !== S.t) { S.hitF = S.t; S.hitK = new Set(); } if (S.hitK.has(key)) return; S.hitK.add(key);   // one blast = one hit, however many body parts it touches
    const pt = N.pts[part ? part.seg : 0], s = surf(pt[0], pt[2]);
    const exposed = pt[1] + RAD[Math.min(part ? part.seg : 0, NS - 1)] + .8 > s.y; if (!exposed) return;               // deep in the earth: out of reach
    let k = S.weak > 0 ? 3 : (N.mode === 'stranded' ? 1.5 : 1); if (part && part.seg === 0 && N.mode === 'swallow' && S.jaw > .4) k *= 1.6;
    N.hp -= amount * k; S.flash = Math.min(1, S.flash + .5 + (S.weak > 0 ? .5 : 0));
    if (S.weak > 0) puff('spark', pt[0], pt[1] + 1, pt[2], { n: 14, speed: 7, color: [1, .85, .3, 1] });
    const ph = N.hp < N.hpMax / 3 ? 3 : N.hp < N.hpMax * 2 / 3 ? 2 : 1;
    if (ph !== N.phase) { N.phase = ph; S.next = Math.min(S.next, 1.2); S.forceNext = 'quake';
      K.emit && K.emit('toast', ph === 2 ? { en: 'Namazu thrashes harder - it will swallow the town!', zh: '鯰越发狂暴——它要吞下整座城！' } : { en: 'The earth splits - Namazu is desperate!', zh: '大地崩裂——鯰拼死一搏！' }); }
    if (N.hp <= 0) { N.hp = 0; setMode('dying'); }
    emitBar(true);
  };
  N.force = name => { if (S) { S.forceNext = name; S.next = 0; if (N.mode !== 'swim') setMode('swim'); } };

  /* ---------- modes ---------- */
  const setMode = (m, o = {}) => { N.mode = m; if (!S) return; S.mt = 0; S.mo = o; S.dmgSet = new Set(); };
  const player = () => (K.game && K.game.player) || null;
  const tgtPos = () => { const p = player(); return p ? p.p : [0, 70, 60]; };
  const phaseK = () => N.phase === 3 ? 1.35 : N.phase === 2 ? 1.15 : 1;

  const pickAttack = () => {
    if (S.forceNext) { const f = S.forceNext; S.forceNext = null; return f; }
    const p = tgtPos(), h = S.head, d = Math.hypot(p[0] - h[0], p[2] - h[2]), L = [];
    L.push(['breach', 3]); if (d < 22) L.push(['whisker', 2.2]); if (d < 26) L.push(['tail', 1.8]);
    if (N.phase >= 2 && d > 10) L.push(['swallow', 2.2]); if (N.phase >= 3) L.push(['quake', 1.6]);
    let tot = 0; for (const e of L) { if (e[0] === S.last) e[1] *= .25; tot += e[1]; } let r = rnd() * tot; for (const e of L) { r -= e[1]; if (r <= 0) return e[0]; } return 'breach';
  };

  // steer the head along the ground toward a point; depth below the surface
  const steer = (dt, to, spd, depth, turn = 1.1) => {
    const h = S.head, want = Math.atan2(to[0] - h[0], to[2] - h[2]); let dy = want - S.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    S.yaw += clamp(dy, -turn * dt, turn * dt); S.spd = lerp(S.spd, spd, ex(2, dt));
    h[0] += Math.sin(S.yaw) * S.spd * dt; h[2] += Math.cos(S.yaw) * S.spd * dt;
    const s = surf(h[0], h[2]); S.depth = lerp(S.depth, depth, ex(1.6, dt)); h[1] = lerp(h[1], s.y - S.depth + S.lift, ex(5, dt)); return s;
  };

  const surfaceTrail = (dt, s) => {   // the travelling bulge: dust, flying earth, broken houses
    const h = S.head; if (h[1] < s.y - 7) { S.trav = 0; return; }
    S.trav += S.spd * dt; S.dust = (S.dust || 0) + dt;
    const fx = h[0] - Math.sin(S.yaw) * 3, fz = h[2] - Math.cos(S.yaw) * 3, sy = surf(fx, fz);
    if (S.dust > .07) { S.dust = 0;
      if (sy.water) { puff('splash', fx, sy.y + .2, fz, { n: 10, spread: 2.5, speed: 5, up: 3 }); if (rnd() < .25) puff('mist', fx, sy.y + .5, fz, { n: 1, spread: 3 }); }
      else { puff('dust', fx, sy.y + .6, fz, { n: 8, spread: 3, speed: 3, up: 1.5, size: 1.6 }); dirtCubes(fx, sy.y, fz, 3, 3, 6); } }
    if (S.trav > 3) { S.trav = 0; shake(.25, .3);
      if (!sy.water) { if (budget.cells < budget.max * .6) brk(fx, sy.y - .1, fz, .8, 2.6, { debris: .9, quiet: true });
        const hb = builtAt(fx, fz); if (hb !== null && budget.houses < budget.maxHouses && S.house < 2) { S.house++; budget.houses++; brk(fx, hb + .9, fz, 2.8, 4.5, { debris: 1 }); shake(.6, .6); snd('collapse', [fx, hb, fz]); } } }
  };

  /* ---------- update ---------- */
  N.update = dt => {
    if (!S) return; dt = Math.min(dt, 1 / 20); S.t += dt; S.mt += dt; const ph = phaseK(); const h = S.head, P = tgtPos();
    S.flash = Math.max(0, S.flash - dt * 3); S.lift = lerp(S.lift, S.liftT || 0, ex(4, dt)); S.liftT = 0; S.jawT = 0; S.rollT = 0; S.pitchT = 0; S.weak = Math.max(0, S.weak - dt);
    let s = surf(h[0], h[2]); const mo = S.mo || {};
    switch (N.mode) {
      case 'intro': { // rise from the lake, rear up, roar, dive
        const t = S.mt; S.liftT = t < 3.6 ? 13 * sm(0, 1.4, t) : 0; S.jawT = t > 1 && t < 3.2 ? 1 : 0; S.pitchT = t < 3.4 ? -.9 * sm(.3, 1.6, t) : 0;
        steer(dt, [h[0] + Math.sin(S.yaw) * 10, 0, h[2] + Math.cos(S.yaw) * 10], t < 3.4 ? 1.5 : 9, t < 3.4 ? 1.5 : 6);
        if (t > .6 && t < 3) { shake(.5, .3); if (rnd() < .5) puff('splash', h[0], LAKE + .3, h[2], { n: 10, spread: 6, speed: 8, up: 6 }); }
        if (t > 1.2 && !mo.roar) { mo.roar = 1; snd('roar', h, { vol: 1 }); }
        if (t > 5) setMode('swim'); break; }
      case 'swim': {
        const a = Math.atan2(h[0] - P[0], h[2] - P[2]) + S.orbit * .55, R = 24 + 6 * Math.sin(S.t * .3);
        s = steer(dt, [P[0] + Math.sin(a) * R, 0, P[2] + Math.cos(a) * R], 10 * ph, 2.4, 1.2);
        surfaceTrail(dt, s);
        S.next -= dt; if (S.next <= 0) { const atk = pickAttack(); S.last = atk; S.house = 0; setMode(atk); }
        if (rnd() < dt * .08) S.orbit *= -1; break; }
      case 'breach': {
        const t = S.mt; if (!mo.B) { mo.B = P.slice(); if (mo.n === undefined) mo.n = N.phase >= 3 && rnd() < .6 ? 2 : 1; }
        const B = mo.B, sb = surf(B[0], B[2]);
        if (!mo.launched) {
          // rumble circle at the target while the fish runs at it deep down
          s = steer(dt, B, 22, 8, 3); const tell = 1.2;
          const k = t / tell; if (K.gfx && K.gfx.shape) { const r = 5.5; K.gfx.shape('ring', K.m4.trs([B[0], sb.y + .15, B[2]], [0, 0, 0, 1], 1, new Float32Array(16)).map((v, i) => i === 0 || i === 10 ? v * r * (1.15 - .15 * k) : i === 5 ? v * 1.5 : v), [1, .55 + .3 * k, .2, .5 + .4 * k], { kind: 'heat', t });
            K.gfx.shape('disc', K.m4.trs([B[0], sb.y + .08, B[2]], [0, 0, 0, 1], 1, new Float32Array(16)).map((v, i) => i === 0 || i === 10 ? v * r * k : v), [1, .62, .22, .16 * k], { kind: 'heat', t }); }
          if (rnd() < .6) { puff('dust', B[0] + (rnd() - .5) * 9, sb.y + .3, B[2] + (rnd() - .5) * 9, { n: 3, speed: 2, up: 1.2 }); dirtCubes(B[0] + (rnd() - .5) * 8, sb.y, B[2] + (rnd() - .5) * 8, 1, 1, 3.5 * k + 1); }
          shake(.15 + .35 * k, .2); if (!mo.rum) { mo.rum = 1; snd('rumble', B, { vol: .9 }); }
          if (t >= tell) { // burst out
            mo.launched = 1; mo.lt = 0; { const a0 = Math.hypot(B[0] - h[0], B[2] - h[2]) > 1 ? Math.atan2(B[0] - h[0], B[2] - h[2]) : S.yaw; let best = a0;
              for (const da of [0, .5, -.5, 1, -1, 1.6, -1.6, 2.4, -2.4, PI]) { const a = a0 + da, q = surf(B[0] + Math.sin(a) * 20, B[2] + Math.cos(a) * 20); if (!q.water && !protectedAt(B[0] + Math.sin(a) * 20, B[2] + Math.cos(a) * 20) && Math.abs(q.y - sb.y) < 9) { best = a; break; } } S.yaw = best; }
            const T = 2.3, g = 16, D2 = 20, L2 = [B[0] + Math.sin(S.yaw) * D2, 0, B[2] + Math.cos(S.yaw) * D2], sl = surf(L2[0], L2[2]);
            h[0] = B[0] - Math.sin(S.yaw) * 2; h[2] = B[2] - Math.cos(S.yaw) * 2; h[1] = sb.y - 4;
            mo.v = [Math.sin(S.yaw) * D2 / T, (sl.y + 2.4 - h[1] + .5 * g * T * T) / T, Math.cos(S.yaw) * D2 / T]; mo.g = g;
            brk(B[0], sb.y - .3, B[2], 2.5, 6, { debris: 1, push: [0, 14, 0] }); area(B[0], sb.y + 1, B[2], 5.5, 16 * (N.phase > 1 ? 1.15 : 1), 'breach', 14);
            shake(1.6, .8); snd('burst', B, { vol: 1 }); dirtCubes(B[0], sb.y, B[2], 60, 9, 16); puff(sb.water ? 'splash' : 'dust', B[0], sb.y + 1, B[2], { n: 34, spread: 4, speed: 12, up: 5, size: 1.4 });
          }
        } else {
          mo.lt += dt; S.jawT = mo.lt < 1.2 ? 1 : 0; const v = mo.v; v[1] -= mo.g * dt; h[0] += v[0] * dt; h[1] += v[1] * dt; h[2] += v[2] * dt; S.spd = Math.hypot(v[0], v[2]);
          S.yaw = Math.atan2(v[0], v[2]); S.pitchExact = -Math.atan2(v[1], S.spd); s = surf(h[0], h[2]);
          if (v[1] < 0 && h[1] <= s.y + 2.4) { // crash
            h[1] = s.y + 2.4; S.pitchExact = null; brk(h[0], s.y + .3, h[2], 2.7, 6.5, { debris: 1, push: [v[0] * .3, 6, v[2] * .3] });
            area(h[0], s.y + 1.5, h[2], 7.5, 19, 'crash', 16); shake(2.2, 1); snd('crash', h, { vol: 1 }); dirtCubes(h[0], s.y, h[2], 80, 10, 12);
            puff(s.water ? 'splash' : 'dust', h[0], s.y + 1, h[2], { n: 40, spread: 6, speed: 10, up: 3, size: 1.5 });
            if (s.water && mo.n <= 1) { setMode('dive'); } else if (--mo.n > 0) { setMode('breach', { n: mo.n }); } else setMode('stranded', { v: [v[0], 0, v[2]] });
          }
        }
        break; }
      case 'stranded': { // lies on its side, belly glowing: triple damage
        const t = S.mt, v = mo.v || [0, 0, 0], f = Math.exp(-2.2 * t); h[0] += v[0] * f * dt; h[2] += v[2] * f * dt; S.spd = Math.hypot(v[0], v[2]) * f;
        s = surf(h[0], h[2]); h[1] = lerp(h[1], s.y + 2.2, ex(6, dt)); S.rollT = 1.15 + .12 * Math.sin(t * 5); S.weak = t > .5 && t < 5.5 ? .2 : 0;
        S.jawT = .3 + .3 * Math.sin(t * 3); if (t > .5 && !mo.tw) { mo.tw = 1; K.emit && K.emit('toast', { en: 'Namazu is stranded - strike the glowing belly!', zh: '鯰搁浅了——快打发光的腹部！' }); }
        if (t > 1 && rnd() < dt * 2) { shake(.3, .3); dirtCubes(h[0], s.y, h[2], 6, 4, 5); }
        if (t > 5.5) setMode('dive'); break; }
      case 'dive': {
        const t = S.mt; s = steer(dt, [h[0] + Math.sin(S.yaw) * 20, 0, h[2] + Math.cos(S.yaw) * 20], 8, 7, .4); S.pitchT = .5;
        if (t < .4 && !mo.d) { mo.d = 1; puff(s.water ? 'splash' : 'dust', h[0], s.y + 1, h[2], { n: 40, spread: 5, speed: 7, up: 3 }); dirtCubes(h[0], s.y, h[2], 30, 6, 9); }
        if (t > 2.4) { S.next = (2.6 + rnd() * 2) / phaseK(); setMode('swim'); } break; }
      case 'tail': { // tail rises out of the ground behind and sweeps round
        const t = S.mt; s = steer(dt, P, t < .9 ? 4 : 1, 1.2, .8); S.liftT = .5;
        if (t > 3.2) { S.next = (2.4 + rnd() * 2) / phaseK(); setMode('swim'); } break; }
      case 'whisker': { // head rears up and lashes the whiskers forward
        const t = S.mt; s = steer(dt, P, t < .5 ? 7 : 0, 1.5, 2.2); S.liftT = 4.2; S.pitchT = -.35;
        if (t > .6 && t < 1.3) { if (!mo.tell) { mo.tell = 1; snd('hiss', h, {}); } }
        if (t > 1.3 && !mo.lash) { mo.lash = 1; snd('whip', h, { vol: 1 }); shake(.6, .4); }
        if (mo.lash && t < 1.75) { const f = [Math.sin(S.yaw), 0, Math.cos(S.yaw)];
          for (const a of targets()) { if (S.dmgSet.has(a)) continue; const d = sub(a.p, h), dist = Math.hypot(d[0], d[2]); if (dist < 15 && dist > 0 && (d[0] * f[0] + d[2] * f[2]) / dist > .2 && Math.abs(d[1]) < 8) {
            S.dmgSet.add(a); hitActor(a, 15 * (N.phase > 2 ? 1.2 : 1), { kind: 'whisker', push: [f[0] * 12 + d[0] / dist * 5, 6, f[2] * 12 + d[2] / dist * 5] }); } } }
        if (t > 2.6) { S.next = (2.2 + rnd() * 2) / phaseK(); setMode('swim'); } break; }
      case 'swallow': { // mouth open, sucks rubble in, spits a boulder volley
        const t = S.mt, sucking = t > .8 && t < 3.6; s = steer(dt, P, t < .8 ? 6 : 0, 1.6, 1.6); S.liftT = 3.6; S.pitchT = -.25;
        S.jawT = t < .6 ? 0 : t < 3.6 ? 1.15 : t < 4.1 ? .05 : t < 5.6 ? 1.1 : 0;
        const mouth = add(h, [Math.sin(S.yaw) * .5, -.2, Math.cos(S.yaw) * .5]);
        if (sucking) { if (!mo.s) { mo.s = 1; snd('suck', mouth, { vol: 1 }); }
          for (let i = 0; i < 3; i++) { const a = S.yaw + (rnd() - .5) * 2.2, r = 5 + rnd() * 14, q = [h[0] + Math.sin(a) * r, 0, h[2] + Math.cos(a) * r], sq = surf(q[0], q[2]); q[1] = sq.y + .3;
            const d = nrm(sub(mouth, q)); puff('dust', q[0], q[1], q[2], { n: 2, vel: mul(d, 9 + r * .4), speed: .8, size: 1.2, life: 1.2 });
            if (rnd() < .5 && K.fx && K.fx.cubes) K.fx.cubes([{ p: q, v: add(mul(d, 10 + r * .6), [0, 4, 0]), m: M.dirt, s: .3 }]); }
          const pl = player(); if (pl && pl.v) { const d = sub(mouth, pl.p), dist = len3(d); if (dist < 26 && dist > 2) { const k = 7 * (1 - dist / 26) * dt * 6; pl.v[0] += d[0] / dist * k; pl.v[2] += d[2] / dist * k; } }
          if (K.brk && K.brk.impulse && rnd() < .2) { try { K.brk.impulse(mouth[0], mouth[1], mouth[2], 16, -6); } catch (e) {} }
          if (t > 3.3 && !mo.chomp) { mo.chomp = 1; area(mouth[0], mouth[1], mouth[2], 4.5, 12, 'bite', 6); } }
        if (t > 4.1 && !mo.spit) { mo.spit = 1; snd('spit', mouth, { vol: 1 }); shake(.8, .5); const n = N.phase >= 3 ? 8 : 6;
          for (let i = 0; i < n; i++) { const tp = [P[0] + (rnd() - .5) * 12, 0, P[2] + (rnd() - .5) * 12]; tp[1] = surf(tp[0], tp[2]).y; const T = 1.0 + rnd() * .7, g = 14;
            S.boulders.push({ p: mouth.slice(), v: [(tp[0] - mouth[0]) / T, (tp[1] - mouth[1] + .5 * g * T * T) / T, (tp[2] - mouth[2]) / T], g, t: 0, spin: rnd() * TAU, s: .8 + rnd() * .5 }); }
          puff('dust', mouth[0], mouth[1], mouth[2], { n: 40, speed: 9, size: 1.8 }); }
        if (t > 6.2) { S.next = (2.6 + rnd() * 2) / phaseK(); setMode('swim'); } break; }
      case 'quake': { // dives deep; ring waves run outward - jump them
        const t = S.mt; if (!mo.c) { mo.c = 1; mo.n = N.phase >= 3 ? 2 : 1; }
        s = steer(dt, P, t < 1.6 ? 9 : 2, 16, 1); if (t < 1.6) { shake(.2 + t * .3, .2); if (!mo.r) { mo.r = 1; snd('rumble', h, { vol: 1 }); K.emit && K.emit('toast', { en: 'Deep quake - jump the wave!', zh: '深层地震——跳过冲击波！' }); } }
        if (t >= 1.6 && !mo.w1) { mo.w1 = 1; S.rings.push({ c: [h[0], h[2]], y: surf(h[0], h[2]).y, R: 2, set: new Set() }); shake(1.4, .8); snd('quake', h, { vol: 1 }); }
        if (mo.n > 1 && t >= 2.6 && !mo.w2) { mo.w2 = 1; S.rings.push({ c: [h[0], h[2]], y: surf(h[0], h[2]).y, R: 2, set: new Set() }); shake(1.4, .8); snd('quake', h, { vol: 1 }); }
        if (t > 4.2) { S.next = .6; S.forceNext = rnd() < .5 ? 'breach' : null; setMode('swim'); } break; }
      case 'dying': {
        const t = S.mt; if (!mo.d) { mo.d = 1; emitBar(true); snd('roar', h, { vol: .8, rate: .7 }); K.emit && K.emit('namazu', { down: true, at: h.slice() }); shake(1.5, 1.5); }
        S.spd = lerp(S.spd, 0, ex(2, dt)); s = surf(h[0], h[2]); S.liftT = t < 2 ? 1 : 0; h[1] = lerp(h[1], s.y + 1 - t * 1.6, ex(1.5, dt)); S.jawT = t < 2 ? .6 : 0; S.rollT = t < 1.6 ? .5 * Math.sin(t * 6) * (1 - t / 1.6) : 0;
        if (rnd() < dt * 8) puff(s.water ? 'splash' : 'dust', h[0] + (rnd() - .5) * 8, s.y + .3, h[2] + (rnd() - .5) * 8, { n: 6, spread: 2, speed: 3 });
        if (t > 7) { const at = h.slice(); N.stop(); N.defeated = (N.defeated || 0) + 1; K.emit && K.emit('boss', { name: N.name, hp: 0, hpMax: N.hpMax, show: false }); K.emit && K.emit('namazu', { calm: true, at });
          K.quest && K.quest.onVictory && K.quest.onVictory(at); return; } break; }
    }
    S.roll = lerp(S.roll, S.rollT, ex(3, dt)); S.jaw = lerp(S.jaw, S.jawT, ex(N.mode === 'swallow' && S.mt > 4.05 ? 14 : 5, dt)); S.pitch = lerp(S.pitch, S.pitchT, ex(3, dt));
    spine(dt); frames(); whiskers(dt); boulders(dt); rings(dt); proxies();
    S.barT -= dt; if (S.barT <= 0) { S.barT = .25; emitBar(true); }
    draw();
  };

  /* ---------- body: spine follows the head through earth and air ---------- */
  const spine = dt => {
    const pts = N.pts, h = S.head;
    pts[0][0] = h[0]; pts[0][1] = h[1]; pts[0][2] = h[2];
    // head pitch: a point behind the snout set by pitch so the head can rear up
    const pitch = S.pitchExact != null ? S.pitchExact : S.pitch, f0 = [Math.sin(S.yaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(S.yaw) * Math.cos(pitch)];
    const want1 = sub(pts[0], mul(f0, SEG[0].len)); pts[1] = [lerp(pts[1][0], want1[0], ex(6, dt)), lerp(pts[1][1], want1[1], ex(6, dt)), lerp(pts[1][2], want1[2], ex(6, dt))];
    const lying = N.mode === 'stranded' || N.mode === 'dying', tail = N.mode === 'tail';
    for (let i = 1; i < NP; i++) {
      const a = pts[i - 1], b = pts[i], L = SEG[i - 1].len; let d = sub(b, a); const l = len3(d) || 1; d = mul(d, L / l); pts[i] = add(a, d);
      // swimming wave
      if (N.mode === 'swim' || N.mode === 'dive' || N.mode === 'intro') { const w = Math.sin(S.t * 3.2 - i * .7) * .09 * i * Math.min(1, S.spd / 6) * dt * 10; pts[i][0] += Math.cos(S.yaw) * w; pts[i][2] -= Math.sin(S.yaw) * w; }
      if (lying && i > 1) { const s = surf(pts[i][0], pts[i][2]); pts[i][1] = lerp(pts[i][1], Math.max(s.y + RAD[Math.min(i, NS - 1)] * .8, pts[i][1] - 30 * dt), ex(3, dt)); }
    }
    if (tail) { // overwrite the rear: lift and sweep around the middle of the body
      const t = S.mt, piv = pts[4], tell = .9, sw = 1.6 / phaseK();
      const ang = t < tell ? -1.0 * sm(0, tell, t) : t < tell + sw * .55 ? lerp(-1.0, 2.3, sm(tell, tell + sw * .55, t)) : 2.3 * (1 - sm(tell + sw * .55, 3.2, t));
      const lift = (t < 2.6 ? sm(0, .7, t) : 1 - sm(2.6, 3.2, t)) * 3.2, base = Math.atan2(pts[5][0] - piv[0], pts[5][2] - piv[2]);
      if (!S.mo.sweepBase) S.mo.sweepBase = base; const b0 = S.mo.sweepBase;
      let dist = 0; for (let i = 5; i < NP; i++) { dist += SEG[i - 1].len; const a = b0 + ang * Math.min(1, (i - 4) / 3), sp = surf(piv[0] + Math.sin(a) * dist, piv[2] + Math.cos(a) * dist);
        const tgt = [piv[0] + Math.sin(a) * dist, sp.y + lift * Math.min(1, (i - 4) / 2) + RAD[Math.min(i, NS - 1)] * .3, piv[2] + Math.cos(a) * dist];
        pts[i] = [lerp(pts[i][0], tgt[0], ex(14, dt)), lerp(pts[i][1], tgt[1], ex(10, dt)), lerp(pts[i][2], tgt[2], ex(14, dt))]; }
      if (t > .3 && t < tell && rnd() < .5) { const q = pts[NP - 2], sq = surf(q[0], q[2]); dirtCubes(q[0], sq.y, q[2], 4, 3, 7); puff('dust', q[0], sq.y + .5, q[2], { n: 4, speed: 3 }); }
      if (t >= tell && t < tell + sw * .6) { if (!S.mo.sw) { S.mo.sw = 1; snd('whoosh', piv, { vol: 1 }); }
        for (let i = 6; i < NP; i++) { const q = pts[i], sq = surf(q[0], q[2]); area(q[0], q[1], q[2], 2.6, 16, 'tail', 15, S.dmgSet);
          if (rnd() < .3) { puff('dust', q[0], sq.y + .4, q[2], { n: 3, speed: 4 }); }
          if (q[1] - sq.y < 3.5 && rnd() < .12 && budget.houses < budget.maxHouses) { const hb = builtAt(q[0], q[2]); if (hb !== null) { budget.houses++; brk(q[0], hb + 1.5, q[2], 2.2, 4, { debris: 1, push: [Math.cos(b0 + ang) * 8, 4, -Math.sin(b0 + ang) * 8] }); } } }
        if (K.gfx && K.gfx.ribbon) K.gfx.ribbon(pts.slice(5).map(q => [q[0], q[1], q[2], 1.4]), [1, .85, .5, .35], { kind: 'wind' }); }
    }
  };
  const whiskers = dt => {
    const hm = segM[0]; const f = [hm[8], hm[9], hm[10]], up = [hm[4], hm[5], hm[6]], side = [hm[0], hm[1], hm[2]];
    const n = Math.max(1, Math.ceil(dt / (1 / 60))), h = dt / n;
    for (let w = 0; w < 2; w++) { const ch = S.wh[w], sx = w ? 1 : -1, root = lp(hm, [sx * 3.9, -.35, -1.0]);
      for (let st = 0; st < n; st++) {
        ch[0].p = root; ch[0].q = root;
        let force = [0, -7, 0];
        if (N.mode === 'whisker') { const t = S.mt; if (t < 1.3) force = add(add(mul(f, -26), mul(up, 10)), mul(side, sx * 8)); else if (t < 1.8) force = add(add(mul(f, 70), mul(side, -sx * 40)), [0, -10, 0]); }
        else force = add(force, mul(f, -S.spd * 2.2));
        for (let k = 1; k <= WL; k++) { const c = ch[k], v = sub(c.p, c.q); c.q = c.p; c.p = add(add(c.p, mul(v, .93)), mul(force, h * h * (k / WL + .3))); }
        for (let it = 0; it < 3; it++) for (let k = 1; k <= WL; k++) { const a = ch[k - 1].p, c = ch[k]; const d = sub(c.p, a), l = len3(d) || 1; c.p = add(a, mul(d, WLEN / l)); }
        if (S.head[1] > surf(S.head[0], S.head[2]).y - 1) for (let k = 1; k <= WL; k++) { const c = ch[k], s = surf(c.p[0], c.p[2]); if (c.p[1] < s.y + .25) c.p[1] = s.y + .25; }
      }
      if (N.mode === 'whisker' && S.mt > 1.25 && S.mt < 1.9 && K.gfx && K.gfx.ribbon) K.gfx.ribbon(ch.map(c => [c.p[0], c.p[1], c.p[2], .7]), [1, .8, .35, .8], { kind: 'gold' });
    }
  };
  const boulders = dt => {
    for (let i = S.boulders.length - 1; i >= 0; i--) { const b = S.boulders[i]; b.t += dt; b.v[1] -= b.g * dt; b.p = add(b.p, mul(b.v, dt)); b.spin += dt * 6;
      if (rnd() < .5) puff('dust', b.p[0], b.p[1], b.p[2], { n: 1, speed: .3, size: .8, life: .6 });
      const s = surf(b.p[0], b.p[2]), m = wget(b.p[0], b.p[1], b.p[2]), hitW = b.t > .25 && (b.p[1] < s.y + .3 || (m && m !== 255 && K.MATS[m] && !K.MATS[m].liquid));
      if (hitW || b.t > 5) { brk(b.p[0], b.p[1], b.p[2], 1.6, 5, { debris: .8, push: mul(b.v, .3) }); area(b.p[0], b.p[1], b.p[2], 3.2, 13, 'boulder', 9);
        puff('dust', b.p[0], b.p[1] + .5, b.p[2], { n: 30, spread: 1.5, speed: 6, size: 1.6 }); dirtCubes(b.p[0], b.p[1], b.p[2], 14, 6, 7, M.basalt); shake(.5, .3); snd('impact', b.p, {}); S.boulders.splice(i, 1); continue; }
      if (meshes && meshes.rock && K.gfx.body) { const q = [Math.sin(b.spin / 2) * .6, Math.sin(b.spin / 2) * .8, 0, Math.cos(b.spin / 2)], m = K.m4.trs(b.p, q, C * b.s * 1.6, new Float32Array(16));
        for (let r = 0; r < 3; r++) m[12 + r] = b.p[r] - (m[r] + m[4 + r] + m[8 + r]) * 512.5; K.gfx.body(meshes.rock, m, {}); }
    }
  };
  const rings = dt => {
    for (let i = S.rings.length - 1; i >= 0; i--) { const r = S.rings[i]; r.R += dt * 15; if (r.R > 62) { S.rings.splice(i, 1); continue; }
      const n = Math.ceil(r.R * 1.2);
      for (let k = 0; k < 3; k++) { const a = rnd() * TAU, x = r.c[0] + Math.sin(a) * r.R, z = r.c[1] + Math.cos(a) * r.R, s = surf(x, z);
        puff(s.water ? 'splash' : 'dust', x, s.y + .4, z, { n: 3, spread: .6, speed: 3, up: 3, size: 1.3 }); dirtCubes(x, s.y, z, 2, 1.5, 7); }
      if (K.gfx && K.gfx.shape) { const m = new Float32Array(16); m[0] = r.R; m[5] = 9; m[10] = r.R; m[15] = 1; m[12] = r.c[0]; m[13] = r.y + .4; m[14] = r.c[1]; K.gfx.shape('ring', m, [1, .62, .25, .8 * (1 - r.R / 62)], { kind: 'shock', t: r.R }); }
      for (const a of targets()) { if (r.set.has(a)) continue; const d = Math.hypot(a.p[0] - r.c[0], a.p[2] - r.c[1]); if (Math.abs(d - r.R) > 1.5) continue;
        const g = surf(a.p[0], a.p[2]).y; const grounded = a.ground !== undefined ? a.ground && a.p[1] - g < 1.2 : a.p[1] - g < .6; if (!grounded) continue;
        r.set.add(a); const dir = [(a.p[0] - r.c[0]) / (d || 1), 0, (a.p[2] - r.c[1]) / (d || 1)]; hitActor(a, 14, { kind: 'quake', push: [dir[0] * 7, 11, dir[2] * 7] }); }
    }
  };
  const proxies = () => { if (!N.actors) return; for (const a of N.actors) { const p = N.pts[a.seg], r = a.seg === 0 ? 4.2 : RAD[a.seg] + .8; a.r = r; a.h = r * 2; a.p[0] = p[0]; a.p[1] = p[1] - r; a.p[2] = p[2]; a.yaw = S.yaw; a.hp = N.hp; a.hpMax = N.hpMax; a.weak = S.weak > 0; } };

  const frames = () => { const pts = N.pts; for (let i = 0; i < NS; i++) frame(pts[i], nrm(sub(pts[i], pts[i + 1])), S.roll * (i === 0 ? 1 : Math.max(.4, 1 - i * .04)), segM[i]); };
  /* ---------- drawing ---------- */
  const draw = () => {
    if (!K.gfx || !K.gfx.mesh) return; if (!meshes) { try { buildMesh(); } catch (e) { K.err ? K.err('namazu.mesh', e) : console.error(e); meshes = { fail: true }; } }
    if (meshes.fail) return; const pts = N.pts, tmp = new Float32Array(16);
    for (let i = 0; i < NS; i++) toBone(segM[i], i);
    // jaw
    const hm = segM[0], jp = lp(hm, JAWP), a = S.jaw * .62, c = Math.cos(a), s = Math.sin(a);
    const fy = [hm[4], hm[5], hm[6]], fz = [hm[8], hm[9], hm[10]], fx = [hm[0], hm[1], hm[2]];
    const jy = add(mul(fy, c), mul(fz, s)), jz = add(mul(fy, -s), mul(fz, c));
    tmp.set([fx[0], fx[1], fx[2], 0, jy[0], jy[1], jy[2], 0, jz[0], jz[1], jz[2], 0, jp[0], jp[1], jp[2], 1]); toBone(tmp, B_JAW);
    for (let w = 0; w < 2; w++) for (let k = 0; k < WL; k++) { const ch = S.wh[w]; const p0 = ch[k].p, p1 = ch[k + 1].p; frame(p0, nrm(sub(p0, p1)), 0, tmp); toBone(tmp, B_WH + w * WL + k); }
    const weak = S.weak > 0, pulse = .5 + .5 * Math.sin(S.t * 9);
    K.gfx.rig(meshes.hs, bones, { flash: S.flash, dissolve: N.mode === 'dying' ? clamp((S.mt - 4) / 3, 0, 1) : 0 });
    K.gfx.rig(meshes.hb, bones, { flash: S.flash, glow: weak ? 1.2 + pulse * 1.4 : 0, dissolve: N.mode === 'dying' ? clamp((S.mt - 4) / 3, 0, 1) : 0 });
    if (K.gfx.light) { const m = pts[3]; if (weak) K.gfx.light(m[0], m[1] + 1, m[2], 1, .75, .3, 16 + pulse * 6);
      if (S.jaw > .2) { const mo = lp(hm, [0, -.3, -2]); K.gfx.light(mo[0], mo[1], mo[2], 1, .4, .15, 6 + S.jaw * 10); }
      const e = lp(hm, [0, 1, -2.7]); if (e[1] > surf(e[0], e[2]).y - 1) K.gfx.light(e[0], e[1], e[2], 1, .9, .5, 5); }
  };
  N.debug = () => S && { mode: N.mode, hp: N.hp, phase: N.phase, head: S.head.slice(), weak: S.weak, budget: { ...budget }, boulders: S.boulders.length, rings: S.rings.length };
  N.jump = (mode, o) => { if (S) setMode(mode, o || {}); };   // tests: force a mode now
}
