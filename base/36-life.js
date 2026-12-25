'use strict';
/* KAGARI life (page only): townsfolk, animals, Moth Clan raiders, hazards (fire at the feet, long falls) and player death/respawn.
   K.life = {update(dt), spawnRaid(x,z,n), clear(), stats()}. Actors join K.game.actors with team 'folk' | 'moth' | 'beast'.
   Animals have rig null (they are drawn from their own part meshes). Events emitted: 'raid' {at,n}, 'heal' {a,amount}, 'blind' {t}.
   onHurt applies the knock-back push itself. Defines K.hit / K.hurt only if 34-powers did not. */
if (K.IS_PAGE) {
  const L = K.life = {}, W = K.world, M = K.M, TAU = Math.PI * 2, VS = .25;
  const rnd = Math.random, rr = (a, b) => a + (b - a) * rnd(), pick = a => a[(rnd() * a.length) | 0];
  const GR = 22; // gravity for life actors
  const D = (n, o) => K.defMat('l_' + n, o);
  const furO = D('furO', { c: '#c9783a', c2: '#e09a5a', pat: 'hair', rough: .8, hard: .5, burn: 1, snd: 'cloth', mass: .3 });
  const furK = D('furK', { c: '#26221f', c2: '#3a3430', pat: 'hair', rough: .8, hard: .5, burn: 1, snd: 'cloth', mass: .3 });
  const furW = D('furW', { c: '#ece6da', c2: '#d8d0c0', pat: 'hair', rough: .8, hard: .5, burn: 1, snd: 'cloth', mass: .3 });
  const deerC = D('deer', { c: '#8a5a33', c2: '#a06c40', pat: 'hair', rough: .8, hard: .5, burn: 1, snd: 'cloth', mass: .3 });
  const duckB = D('duck', { c: '#7a6450', c2: '#9a8068', pat: 'hair', rough: .7, hard: .5, burn: 1, snd: 'cloth', mass: .2 });
  const duckH = D('duckHead', { c: '#1f5a3c', c2: '#2c7a52', pat: 'hair', rough: .4, spec: .6, hard: .5, burn: 1, snd: 'cloth', mass: .2 });
  const beak = D('beak', { c: '#e3a22a', c2: '#f0b840', pat: 'plain', rough: .5, hard: .6, snd: 'cloth', mass: .2 });
  const heronG = D('heron', { c: '#9aa1a8', c2: '#c3c8cc', pat: 'hair', rough: .7, hard: .5, burn: 1, snd: 'cloth', mass: .2 });
  const eyeA = D('eyeAmber', { c: '#f0b020', c2: '#ffd060', pat: 'plain', rough: .1, spec: 1, glow: .4, hard: .5, snd: 'cloth' });
  const potM = D('firePot', { c: '#5a3a26', c2: '#ff8a2a', pat: 'plain', rough: .5, glow: 1.2, hard: .8, snd: 'pot' });
  const STREET = new Uint8Array(256); for (const n of ['path', 'cobble', 'flag', 'gravel', 'rake', 'dirt', 'sand', 'floor', 'granite', 'ishigaki', 'clay', 'mud']) if (M[n] !== undefined) STREET[M[n]] = 1;
  const ROOF = new Uint8Array(256); for (const n in M) if (/^(kawara|shingle|thatch|copper|ridge)/.test(n)) ROOF[M[n]] = 1;
  const isLiq = m => m && m !== 255 && K.MATS[m] && K.MATS[m].liquid;
  const g = () => K.game;

  /* ---------- tiny maths ---------- */
  const rot3 = (yaw, pitch, roll, o = new Float32Array(9)) => { // Ry*Rx*Rz, column-major
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
    // Rx*Rz columns
    const a0 = [cr, sr * cp, sr * sp], a1 = [-sr, cr * cp, cr * sp], a2 = [0, -sp, cp];
    const ry = v => [cy * v[0] + sy * v[2], v[1], -sy * v[0] + cy * v[2]];
    const c0 = ry(a0), c1 = ry(a1), c2 = ry(a2); o[0] = c0[0]; o[1] = c0[1]; o[2] = c0[2]; o[3] = c1[0]; o[4] = c1[1]; o[5] = c1[2]; o[6] = c2[0]; o[7] = c2[1]; o[8] = c2[2]; return o; };
  const mul3 = (A, B, o = new Float32Array(9)) => { for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) o[c * 3 + r] = A[r] * B[c * 3] + A[3 + r] * B[c * 3 + 1] + A[6 + r] * B[c * 3 + 2]; return o; };
  const ap3 = (R, v) => [R[0] * v[0] + R[3] * v[1] + R[6] * v[2], R[1] * v[0] + R[4] * v[1] + R[7] * v[2], R[2] * v[0] + R[5] * v[1] + R[8] * v[2]];
  const mat4 = (R, s, wp, pc, o = new Float32Array(16)) => { // world = wp + R*s*(cell - (pc+512))
    for (let c = 0; c < 3; c++) { for (let r = 0; r < 3; r++) o[c * 4 + r] = R[c * 3 + r] * s; o[c * 4 + 3] = 0; }
    for (let r = 0; r < 3; r++) o[12 + r] = wp[r] - s * (R[r] * (pc[0] + 512) + R[3 + r] * (pc[1] + 512) + R[6 + r] * (pc[2] + 512)); o[15] = 1; return o; };
  const fwd = y => [Math.sin(y), Math.cos(y)];
  const dist2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
  const yawTo = (a, b) => Math.atan2(b[0] - a[0], b[2] - a[2]);
  // tilt a whole rig about the feet (ragdoll-like fall); axis horizontal
  const tiltBones = (B, n, f, R) => { for (let i = 0; i < n; i++) { const k = i * 16;
    for (let c = 0; c < 3; c++) { const x = B[k + c * 4], y = B[k + c * 4 + 1], z = B[k + c * 4 + 2]; B[k + c * 4] = R[0] * x + R[3] * y + R[6] * z; B[k + c * 4 + 1] = R[1] * x + R[4] * y + R[7] * z; B[k + c * 4 + 2] = R[2] * x + R[5] * y + R[8] * z; }
    const x = B[k + 12] - f[0], y = B[k + 13] - f[1], z = B[k + 14] - f[2]; B[k + 12] = f[0] + R[0] * x + R[3] * y + R[6] * z; B[k + 13] = f[1] + R[1] * x + R[4] * y + R[7] * z; B[k + 14] = f[2] + R[2] * x + R[5] * y + R[8] * z; } };
  const axisRot = (ax, az, ang) => { // rotation by ang about horizontal axis (ax,0,az), column-major
    const l = Math.hypot(ax, az) || 1, x = ax / l, z = az / l, c = Math.cos(ang), s = Math.sin(ang), t = 1 - c;
    return new Float32Array([t * x * x + c, s * z, t * x * z, -s * z, c, s * x, t * x * z, -s * x, t * z * z + c]); };

  /* ---------- meshes ---------- */
  const handles = new Map();
  const rigH = rig => { const d = rig.def; let h = handles.get(d); if (!h && K.gfx && K.gfx.mesh) { h = K.gfx.mesh(rig.mesh()); handles.set(d, h); } return h; };
  const voxH = (key, build) => { let h = handles.get(key); if (h === undefined) { const v = build(), out = new K.MeshOut(1 << 13); K.meshVox(v, out, { bone: 0, ox: 512, oy: 512, oz: 512 }); h = K.gfx && K.gfx.mesh ? K.gfx.mesh({ o: out.o.slice(0, out.no * 8), no: out.no, c: out.c.slice(0, out.nc * 8), nc: out.nc }) : null; handles.set(key, h); } return h; };
  const V = (x, y, z) => new K.Vox(x, y, z);
  // props carried by folk (cell .05 m)
  const PROPS = {
    crate: () => V(8, 6, 6).box(0, 0, 0, 8, 6, 6, (x, y, z) => x === 0 || x === 7 || y === 5 ? M.beam : M.cedar),
    sack: () => V(7, 6, 5).box(0, 0, 0, 7, 5, 5, M.linen).box(2, 5, 1, 3, 1, 3, M.rope),
    basket: () => V(8, 5, 8).box(0, 0, 0, 8, 5, 8, (x, y, z) => (x > 0 && x < 7 && z > 0 && z < 7 && y > 0) ? (y === 4 ? M.persimmon : 0) : M.bamboo),
    broom: () => V(3, 30, 3).box(1, 6, 1, 1, 24, 1, M.bamboo).box(0, 0, 0, 3, 7, 3, M.thatch),
    pot: () => V(5, 6, 5).box(1, 0, 1, 3, 5, 3, potM).box(0, 1, 1, 5, 3, 3, potM).box(1, 1, 0, 3, 3, 5, potM).box(2, 5, 2, 1, 1, 1, M.ember)
  };
  // animals: parts {key, build, pc (pivot cell), at (metres in animal space)}
  const cat = c => { const coat = c === 0 ? furO : c === 1 ? furK : (x, y, z) => K.h3(x >> 1, y >> 1, z >> 1, 3) > .6 ? furO : K.h3(x >> 1, y, z >> 1, 5) > .7 ? furK : furW; return [
    { k: 'cat.body' + c, b: () => V(5, 8, 11).box(0, 0, 1, 1, 3, 1, coat).box(4, 0, 1, 1, 3, 1, coat).box(0, 0, 9, 1, 3, 1, coat).box(4, 0, 9, 1, 3, 1, coat).box(0, 3, 0, 5, 4, 11, coat), pc: [2.5, 0, 5.5], at: [0, 0, 0] },
    { k: 'cat.head' + c, b: () => V(5, 6, 4).box(0, 0, 0, 5, 4, 4, coat).set(0, 4, 1, coat).set(4, 4, 1, coat).set(0, 5, 1, coat).set(4, 5, 1, coat).set(1, 2, 3, eyeA).set(3, 2, 3, eyeA).set(2, 1, 3, M.lip || coat), pc: [2.5, 1, 1], at: [0, .32, .27], head: 1 },
    { k: 'cat.tail' + c, b: () => V(1, 10, 1).box(0, 0, 0, 1, 10, 1, coat), pc: [.5, 0, .5], at: [0, .32, -.27], tail: 1 }]; };
  const duck = [
    { k: 'duck.body', b: () => V(6, 5, 9).box(0, 0, 1, 6, 4, 7, duckB).box(1, 1, 0, 4, 3, 9, duckB).box(1, 4, 2, 4, 1, 5, furW).box(2, 2, 8, 2, 3, 1, furW), pc: [3, 1, 4.5], at: [0, 0, 0] },
    { k: 'duck.head', b: () => V(3, 7, 5).box(0, 0, 0, 3, 3, 2, duckH).box(0, 3, 0, 3, 3, 4, duckH).box(1, 3, 4, 1, 1, 2, beak).set(0, 5, 3, M.charcoal).set(2, 5, 3, M.charcoal), pc: [1.5, 0, 1], at: [0, .17, .17], head: 1 }];
  const heron = [
    { k: 'heron.body', b: () => V(5, 22, 10).box(2, 0, 4, 1, 14, 1, M.charcoal).box(2, 0, 6, 1, 14, 1, M.charcoal).box(0, 14, 1, 5, 5, 8, heronG).box(1, 19, 2, 3, 1, 6, heronG).box(1, 15, 0, 3, 3, 2, furK), pc: [2.5, 0, 5], at: [0, 0, 0] },
    { k: 'heron.neck', b: () => V(3, 12, 8).box(1, 0, 0, 1, 10, 1, furW).box(0, 9, 0, 3, 3, 3, heronG).box(1, 10, 3, 1, 1, 5, beak).set(0, 11, 1, furK).set(2, 11, 1, furK), pc: [1.5, 0, .5], at: [0, 1.0, .35], head: 1 }];
  const deer = [
    { k: 'deer.body', b: () => V(7, 7, 16).box(0, 0, 0, 7, 7, 16, (x, y, z) => y < 2 && z > 2 && z < 13 ? furW : deerC).box(2, 3, 0, 3, 3, 1, furW), pc: [3.5, 0, 8], at: [0, .62, 0] },
    { k: 'deer.neck', b: () => V(5, 14, 7).box(1, 0, 0, 3, 9, 3, deerC).box(0, 8, 0, 5, 4, 7, deerC).box(1, 9, 6, 3, 2, 1, M.charcoal).set(0, 12, 1, deerC).set(4, 12, 1, deerC).set(0, 13, 1, deerC).set(4, 13, 1, deerC).set(0, 10, 3, M.charcoal).set(4, 10, 3, M.charcoal), pc: [2.5, 0, 1.5], at: [0, .9, .32], head: 1 },
    ...[[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz], i) => ({ k: 'deer.leg', b: () => V(2, 13, 2).box(0, 0, 0, 2, 13, 2, (x, y) => y < 1 ? M.charcoal : deerC), pc: [1, 13, 1], at: [sx * .11, .66, sz * .3], leg: i }))];

  /* ---------- fallback damage (if 34-powers has not defined it) ---------- */
  if (!K.hit) K.hit = (a, amount, o = {}) => { if (!a || a.dead || !(amount > 0)) return 0; if (a.onHurt && a.onHurt(amount, o) === false) return 0;
    a.hp -= amount; if (!a.onHurt && o.push && a.v) { a.v[0] += o.push[0]; a.v[1] += o.push[1]; a.v[2] += o.push[2]; }
    K.emit('hurt', { a, amount, at: a.p.slice() }); if (a.hp <= 0) { a.hp = 0; a.dead = true; a.onDie && a.onDie(o); K.emit('kill', { a, by: o.by }); } return amount; };
  if (!K.hurt) K.hurt = (x, y, z, r, amount, o = {}) => { let n = 0; for (const a of (g().actors || []).slice()) { if (!a || a.dead || a === o.by || (o.team && a.team === o.team)) continue;
    const cy = a.p[1] + (a.h || 1.7) * .5, d = Math.hypot(a.p[0] - x, cy - y, a.p[2] - z); if (d > r + (a.r || .3) + .4) continue;
    const k = 1 - .5 * K.clamp(d / (r + .5), 0, 1), dx = a.p[0] - x, dz = a.p[2] - z, l = Math.hypot(dx, dz) || 1, pw = o.push ? Math.hypot(...o.push) : 4;
    K.hit(a, amount * k, { ...o, push: o.push ? o.push : [dx / l * pw, 2, dz / l * pw] }); n++; } return n; };

  /* ---------- state ---------- */
  const folk = [], raiders = [], beasts = [], pots = [], clouds = [], embers = [];
  let uid = 0, clock = 0, spawnT = 0, beastT = 0, hazT = 0, fly = 0, nextRaid = 100, msAvg = 0, frameN = 0;
  const camF = [0, 0, 1];
  const addActor = a => { a.id = 'L' + (++uid); g().actors.push(a); return a; };
  const dropActor = a => { const A = g().actors, i = A.indexOf(a); if (i >= 0) A.splice(i, 1); a.gone = true; };
  const siteAt = (x, z) => { let best = null, bd = 1e9; for (const k in K.SITES) { const s = K.SITES[k], d = Math.hypot(x - s.x, z - s.z); if (d < s.r && d / s.r < bd) { bd = d / s.r; best = k; } } return best; };
  const KINDS = {
    hiwa: ['man', 'woman', 'woman', 'child', 'elder', 'merchant', 'merchant', 'man', 'guard', 'sailor'], castle: ['guard', 'guard', 'guard', 'man', 'merchant'],
    shrine: ['monk', 'woman', 'elder', 'man', 'child'], temple: ['monk', 'monk', 'monk', 'elder'], thatch: ['farmer', 'farmer', 'farmer', 'child', 'elder', 'woman'],
    yumoto: ['woman', 'man', 'elder', 'merchant', 'elder'], harbor: ['sailor', 'sailor', 'sailor', 'merchant', 'man', 'woman'], bamboo: ['man', 'elder', 'farmer'],
    cedars: ['monk', 'elder', 'man'], volcano: ['man', 'man', 'merchant', 'elder'] };
  const dayK = () => { const t = g().time; return t >= 7 && t < 17.5 ? 1 : t >= 17.5 && t < 20 ? K.lerp(1, .45, (t - 17.5) / 2.5) : t >= 5 && t < 7 ? .5 : t >= 20 && t < 22 ? .3 : .15; };
  const dusk = () => { const t = g().time; return t >= 17.2 || t < 5.5; };
  const quality = () => { try { const q = K.gfx && K.gfx.quality ? K.gfx.quality() : 2; return K.clamp(q | 0, 0, 3); } catch (e) { return 2; } };

  /* ---------- ground probing ---------- */
  // ground top near (x,z) between y-drop and y+up, or null. bounded loop.
  const probeG = (x, z, y, up, drop) => { const vx = Math.floor(x * 4), vz = Math.floor(z * 4); let vy = Math.floor((y + up) * 4); const lo = Math.floor((y - drop) * 4);
    if (W.solid(x, y + up + .1, z)) return null; // blocked high up
    for (; vy >= lo; vy--) { const m = W.get(vx, vy, vz); if (!m || m === 255) continue; if (isLiq(m)) return { y: (vy + 1) * VS, m, liq: 1 }; if (W.solid(x, vy * VS + .1, z)) return { y: (vy + 1) * VS, m, liq: 0 }; }
    return null; };
  const openAt = (x, y, z, h = 1.6) => !(W.boxHit ? W.boxHit(x, y + .05, z, .25, h) : W.solid(x, y + 1, z));
  // can a walker go one stride along yaw? returns score (-1 no)
  const stride = (a, yaw, d = 1.4, leap = false) => { const f = fwd(yaw), x = a.p[0] + f[0] * d, z = a.p[2] + f[1] * d;
    const q = probeG(x, z, a.p[1], leap ? 4 : .6, leap ? 16 : 1.15); if (!q || q.liq) return -1; if (!openAt(x, q.y, z, 1.5)) return -1;
    let s = STREET[q.m] ? 1 : ROOF[q.m] ? -.6 : 0; if (a.home) { const S = K.SITES[a.home]; if (Math.hypot(x - S.x, z - S.z) > S.r * .93) s -= 2; }
    const q2 = probeG(a.p[0] + f[0] * d * 2, a.p[2] + f[1] * d * 2, q.y, .6, 1.15); if (!q2 || q2.liq) s -= .8; return s + 2.5; };
  const OFFS = [0, .45, -.45, .9, -.9, 1.5, -1.5, 2.2, -2.2, Math.PI];
  const steer = (a, want, leap) => { let best = null, bs = -1; for (let i = 0; i < OFFS.length; i++) { const y = want + OFFS[i] * (a.side || 1), s = stride(a, y, 1.4, leap) - Math.abs(OFFS[i]) * .35; if (s > bs) { bs = s; best = y; } if (i >= 2 && bs > 2.6) break; }
    return bs > 0 ? best : null; };

  /* ---------- spawning places ---------- */
  const viewOK = (x, z, min) => { const P = K.cam.p, dx = x - P[0], dz = z - P[2], d = Math.hypot(dx, dz); return d > min || (dx * camF[0] + dz * camF[2]) / (d || 1) < .2; };
  const findSpot = (cx, cz, r0, r1, o = {}) => {
    for (let k = 0; k < (o.tries || 6); k++) {
      const an = rnd() * TAU, r = rr(r0, r1), x = cx + Math.sin(an) * r, z = cz + Math.cos(an) * r;
      if (W.levelAt(Math.floor(x * 4), Math.floor(z * 4)) > 0) continue;
      if (o.hidden && !viewOK(x, z, 60)) continue;
      const site = siteAt(x, z); if (o.site && !site) continue;
      if (site === 'volcano' && Math.hypot(x - 610, z + 500) > 90) continue;
      const lh = K.landH(x, z), q = probeG(x, z, lh + (o.roof ? 30 : 2.5), 0, o.roof ? 34 : 5); if (!q || q.liq) continue;
      if (!o.roof && (ROOF[q.m] || q.y > lh + 1.6)) continue; if (!openAt(x, q.y, z)) continue;
      if (o.street && !STREET[q.m] && rnd() < .75) continue;
      if (q.y < K.SEA + .6) continue;
      return { p: [x, q.y, z], site, m: q.m };
    }
    return null; };

  /* ---------- people ---------- */
  const mkPerson = (kind, team, p, seed) => {
    const rig = K.makeFolk(seed, kind), moth = team === 'moth';
    const a = { kind, team, p: p.slice(), v: [0, 0, 0], yaw: rnd() * TAU, r: .28, h: 1.7, step: .55, hp: moth ? 70 : 24, hpMax: moth ? 70 : 24, weight: moth ? 1.3 : 1, stun: 0, lean: 0, dead: false, rig, ground: true, life: 1,
      st: 'walk', t: 0, hd: 0, spd: 1.2, think: rnd() * .3, side: rnd() < .5 ? 1 : -1, airTop: null, stag: 0, ragT: 0, tilt: 0, rigAcc: 0, burnT: 0, last: p.slice(), stuckT: 0 };
    a.hd = a.yaw; a.onHurt = (amt, o) => onHurt(a, amt, o); a.onDie = o => onDie(a, o); return addActor(a); };
  const onHurt = (a, amt, o = {}) => {
    if (a.dying) return false;
    let px = 0, pz = 0, py = 0; const tick = (o.kind === 'fire' || o.kind === 'dust') && amt < 4; if (o.push) { px = o.push[0]; py = o.push[1]; pz = o.push[2]; } else if (o.by && o.by.p) { const dx = a.p[0] - o.by.p[0], dz = a.p[2] - o.by.p[2], l = Math.hypot(dx, dz) || 1; px = dx / l * 3; pz = dz / l * 3; py = 1.5; }
    if (!o.push) { a.v[0] += px; a.v[1] += Math.max(0, py); a.v[2] += pz; } if (py > 1) a.ground = false;   // K.hit itself applies o.push (divided by a.weight)
    if (!tick) { a.stag = Math.max(a.stag, .28 + Math.min(.55, amt / 40)); if (a.rig) a.rig.play('hurt', { speed: 1.2 }); a.lean = Math.min(1, .35 + amt / 30); a.leanY = Math.atan2(px, pz); }
    if (a.team === 'moth') { if (amt > 7 && a.st === 'wind') { a.st = 'chase'; a.tok = false; a.glint = 0; a.cd = Math.max(a.cd, .8); } a.flash = .15; if (amt > 18 && a.st !== 'dead') { a.st = 'chase'; a.tok = false; } }
    else if (a.team === 'folk' && o.kind !== 'fire') scare(a, o.by && o.by.p ? o.by.p : [a.p[0] - px, a.p[1], a.p[2] - pz], 1);
    return true; };
  const onDie = (a, o = {}) => {
    if (a.dying) return; a.dying = true; a.dead = true; a.tok = false; a.st = 'dead'; a.ragT = 0;
    const dx = o.push ? o.push[0] : a.v[0], dz = o.push ? o.push[2] : a.v[2], l = Math.hypot(dx, dz);
    a.fallAx = l > .1 ? [dz / l, -dx / l] : [Math.cos(a.yaw), -Math.sin(a.yaw)]; // tilt axis: perpendicular to push, falls along push
    if (l < .1) { const f = fwd(a.yaw + Math.PI); a.v[0] += f[0] * 2; a.v[2] += f[1] * 2; }
    a.v[1] = Math.max(a.v[1], 3.5); a.ground = false; if (a.rig) a.rig.play('down', { hold: true });
    if (a.team === 'moth' && g().stats) g().stats.felled = (g().stats.felled || 0) + 1; };

  // folk become afraid of a point
  const scare = (a, at, k = 1) => { if (a.dead || a.st === 'dead') return; if (a.kind === 'guard' && k < 2) { a.st = 'alert'; a.t = 0; a.dur = rr(4, 8); a.look = at.slice(); return; }
    a.st = 'flee'; a.t = 0; a.dur = rr(4, 7) * k; a.from = at.slice(); if (a.rig) a.rig.stop(); };
  const scareAll = (at, R) => { for (const a of folk) if (!a.dead && dist2(a.p, at) < R) scare(a, at, dist2(a.p, at) < R * .4 ? 1.5 : 1); for (const b of beasts) if (dist2(b.p, at) < R * 1.4) { b.st = 'flee'; b.t = 0; b.from = at.slice(); } };
  K.on('break', d => { if (!d || !d.at) return; const n = d.n || 1; if (n > 6) scareAll(d.at, Math.min(45, 10 + Math.sqrt(n) * 1.6)); });
  K.on('collapse', d => { if (d && d.at) scareAll(d.at, Math.min(70, 25 + Math.sqrt(d.n || 1) * .4)); });

  let fillT = 3; const lastP = [0, -999, 0];
  const spawnFolk = (open = false) => {
    const pl = g().player, P = pl.p, cap = [12, 22, 32, 40][quality()], want = Math.round(cap * dayK());
    // remove the far, and the extra ones out of sight
    for (let i = folk.length - 1; i >= 0; i--) { const a = folk[i], d = dist2(a.p, P); if (a.gone || d > 115 || (folk.length > want + 3 && d > 40 && viewOK(a.p[0], a.p[2], 70) && a.st !== 'dead')) { dropActor(a); folk.splice(i, 1); } }
    if (folk.length >= want) return;
    const s = open ? findSpot(P[0], P[2], 5, 40, { site: true, street: true, tries: 8 }) : findSpot(P[0], P[2], 22, 85, { hidden: true, site: true, street: true, tries: 5 }); if (!s) return;
    const kinds = KINDS[s.site] || KINDS.hiwa, n = rnd() < .28 && folk.length + 1 < want ? 2 : 1;
    let first = null;
    for (let i = 0; i < n; i++) {
      const kind = pick(kinds), q = i ? [s.p[0] + Math.sin(first.yaw) * 1.3, s.p[1], s.p[2] + Math.cos(first.yaw) * 1.3] : s.p;
      if (i && !openAt(q[0], q[1], q[2])) break;
      const a = mkPerson(kind, 'folk', q, (rnd() * 1e9) | 0); a.home = s.site; a.spd = kind === 'child' ? rr(1.4, 1.9) : kind === 'elder' ? rr(.6, .9) : kind === 'guard' ? .9 : rr(1.0, 1.45);
      a.carry = ['man', 'farmer', 'sailor', 'merchant', 'woman'].includes(kind) && rnd() < .3 ? pick(kind === 'farmer' ? ['basket', 'sack'] : kind === 'sailor' ? ['crate', 'sack'] : ['crate', 'basket', 'sack']) : null;
      if (s.site === 'hiwa') a.hd = a.yaw = Math.round(a.yaw / (Math.PI / 2)) * Math.PI / 2;
      folk.push(a);
      if (i) { a.yaw = yawTo(a.p, first.p); first.yaw = yawTo(first.p, a.p); a.st = first.st = 'chat'; a.t = first.t = 0; a.dur = first.dur = rr(8, 22); a.mate = first; first.mate = a; }
      else first = a;
    }
  };

  // activities while standing still
  const ACTS = { man: ['browse', 'look', 'sit'], woman: ['browse', 'look', 'sweep', 'sit'], child: ['look', 'play'], elder: ['sit', 'look', 'sit'], monk: ['pray', 'sweep', 'look'], merchant: ['browse', 'look', 'call'],
    farmer: ['farm', 'farm', 'look'], sailor: ['look', 'browse', 'sit'], guard: ['post', 'post', 'look'] };
  const startIdle = a => { a.st = 'idle'; a.t = 0; a.act = pick(ACTS[a.kind] || ACTS.man); a.dur = a.act === 'post' ? rr(10, 25) : rr(3, 11);
    if (a.act === 'sit') { const s = seatNear(a); if (s === null) a.act = 'look'; else { a.yaw = s; a.rig.play('sit', { hold: true }); } }
    if (a.act === 'browse') { const w = wallNear(a); if (w !== null) a.yaw = w; else a.act = 'look'; }
    if (a.act === 'sweep' && a.carry) a.act = 'look'; if (a.act === 'sweep') a.broom = 1;
    if (a.act === 'pray') a.rig.play('bow', { speed: .7 }); };
  // a seat: something 0.3..0.65 m high right behind (we sit facing away from it)
  const seatNear = a => { for (let i = 0; i < 4; i++) { const y = a.yaw + i * Math.PI / 2, f = fwd(y), x = a.p[0] - f[0] * .45, z = a.p[2] - f[1] * .45;
      if (W.solid(x, a.p[1] + .35, z) && !W.solid(x, a.p[1] + .7, z) && !W.solid(x, a.p[1] + 1.1, z)) return y; } return null; };
  const wallNear = a => { for (let i = 0; i < 4; i++) { const y = Math.round(a.yaw / (Math.PI / 2)) * Math.PI / 2 + i * Math.PI / 2, f = fwd(y); const h = W.ray([a.p[0], a.p[1] + 1.2, a.p[2]], [f[0], 0, f[1]], 2.6); if (h) return y; } return null; };

  const nearRaider = (p, R) => { let best = null, bd = R; for (const r of raiders) if (!r.dead) { const d = dist2(r.p, p); if (d < bd) { bd = d; best = r; } } return best; };

  const thinkFolk = (a, dt, pl) => {
    a.t += dt; const dP = pl && !pl.dead ? dist2(a.p, pl.p) : 1e9;
    if (a.st === 'dead') return 0;
    if (a.stun > 0) { a.stun -= dt; return 0; }
    if (a.stag > 0) return 0;
    // raiders around -> flee
    if (a.st !== 'flee' && a.st !== 'cower' && raiders.length && (a.think -= dt) < 0) { a.think = .4; const r = nearRaider(a.p, 26); if (r) scare(a, r.p, 1); }
    if (a.st === 'walk') {
      if ((a.probe = (a.probe || 0) - dt) < 0) { a.probe = .25 + rnd() * .1; a.hd += (rnd() - .5) * .25; if (a.home === 'hiwa' && rnd() < .3) a.hd = K.lerp(a.hd, Math.round(a.hd / (Math.PI / 2)) * Math.PI / 2, .5);
        const s = steer(a, a.hd); if (s === null) { a.hd += Math.PI * (.6 + rnd() * .5); a.side = -a.side; startIdle(a); a.dur = 1.5; return 0; } a.hd = s; }
      if (a.t > (a.walkFor || (a.walkFor = rr(8, 30)))) { a.walkFor = 0; startIdle(a); return 0; }
      // greet the player
      if (dP < 2.4 && clock > (a.bowed || 0) && pl.speed !== undefined && (pl.speed || 0) < 4.5) { a.bowed = clock + 25; a.st = 'greet'; a.t = 0; a.yaw = yawTo(a.p, pl.p); a.rig.play('bow'); return 0; }
      a.yaw = a.yaw + K.angDiff(a.yaw, a.hd) * Math.min(1, dt * 6); return a.spd;
    }
    if (a.st === 'greet') { a.yaw += K.angDiff(a.yaw, yawTo(a.p, pl.p)) * Math.min(1, dt * 5); if (a.t > 1.6) { a.st = 'walk'; a.t = 0; } return 0; }
    if (a.st === 'chat') { const m = a.mate; if (!m || m.dead || m.st !== 'chat') { a.st = 'walk'; a.t = 0; return 0; } a.yaw += K.angDiff(a.yaw, yawTo(a.p, m.p)) * Math.min(1, dt * 4);
      if ((a.gest = (a.gest || rr(1, 4)) - dt) < 0) { a.gest = rr(2, 6); a.rig.play(pick(['cheer', 'raise', 'bow']), { speed: pick([.5, .6, .8]) }); if (a.rig.a && a.rig.a.name === 'raise') a.rig.stop(); }
      if (dP < 5 && clock > (a.bowed || 0)) { a.bowed = clock + 30; a.yaw = yawTo(a.p, pl.p); a.rig.play('bow'); }
      if (a.t > a.dur) { a.st = 'walk'; a.t = 0; a.hd = a.yaw + Math.PI * .5 * a.side; a.mate = null; } return 0; }
    if (a.st === 'idle') {
      if (a.act === 'look' && dP < 9) a.yaw += K.angDiff(a.yaw, yawTo(a.p, pl.p)) * Math.min(1, dt * 2);
      if (a.act === 'sweep') a.sw = Math.sin(a.t * 2.6) * .45;
      if (a.act === 'farm' && (a.gest = (a.gest || 0) - dt) < 0) { a.gest = rr(1.6, 2.6); a.rig.play('slam', { speed: .45 }); }
      if (a.act === 'call' && (a.gest = (a.gest || 0) - dt) < 0) { a.gest = rr(3, 6); a.rig.play('raise', { dur: .8 }); setTimeout(() => a.rig && a.rig.stop(), 900); }
      if (a.act === 'pray' && (a.gest = (a.gest || 3) - dt) < 0) { a.gest = rr(4, 7); a.rig.play('bow', { speed: .6 }); }
      if (a.act === 'post' && dP < 12) a.yaw += K.angDiff(a.yaw, yawTo(a.p, pl.p)) * Math.min(1, dt * 1.5);
      if (dP < 2.2 && a.act !== 'sit' && clock > (a.bowed || 0)) { a.bowed = clock + 25; a.yaw = yawTo(a.p, pl.p); a.rig.play('bow'); }
      if (a.t > a.dur) { if (a.act === 'sit') a.rig.stop(); a.broom = 0; a.sw = 0; a.st = 'walk'; a.t = 0; a.hd = a.yaw + (rnd() - .5) * 2.5; } return 0;
    }
    if (a.st === 'alert') { if (a.look) a.yaw += K.angDiff(a.yaw, yawTo(a.p, a.look)) * Math.min(1, dt * 4); const r = nearRaider(a.p, 20); if (r) a.look = r.p; if (a.t > a.dur) { a.st = 'walk'; a.t = 0; } return 0; }
    if (a.st === 'flee') {
      if ((a.probe = (a.probe || 0) - dt) < 0) { a.probe = .2; const away = yawTo(a.from, a.p), s = steer(a, away); if (s !== null) a.hd = s; else { a.st = 'cower'; a.t = 0; a.dur = rr(3, 6); a.rig.play('sit', { hold: true }); return 0; } }
      a.yaw += K.angDiff(a.yaw, a.hd) * Math.min(1, dt * 9); if (a.t > a.dur && !nearRaider(a.p, 22)) { a.st = 'cower'; a.t = 0; a.dur = rr(3, 7); a.rig.play('sit', { hold: true }); }
      return a.kind === 'elder' ? 2.6 : a.kind === 'child' ? 3.8 : 4.4;
    }
    if (a.st === 'cower') { if (a.t > a.dur) { if (nearRaider(a.p, 18)) { a.t = 0; a.dur = 3; } else { a.rig.stop(); a.st = 'walk'; a.t = 0; a.hd = a.home ? yawTo(a.p, [K.SITES[a.home].x, 0, K.SITES[a.home].z]) : a.yaw; } } return 0; }
    a.st = 'walk'; return 0;
  };

  /* ---------- raiders ---------- */
  const meleeTok = () => { let n = 0; for (const r of raiders) if (r.tok && !r.dead && r.role === 'hook') n++; return n; };
  const tokens = () => { let n = 0; for (const r of raiders) if (r.tok && !r.dead) n++; return n; };
  const ROLES = { hook: { hp: 84, spd: 5.6, range: [1.5, 2.3] }, lamp: { hp: 62, spd: 4.4, range: [9, 15] }, duster: { hp: 68, spd: 4.6, range: [5, 9] } };
  L.spawnRaid = (x, z, n = 5) => {
    const pl = g().player; n = K.clamp(n | 0, 1, 9); let made = 0;
    for (let i = 0; i < n; i++) {
      const role = i === 0 ? 'hook' : i === 1 ? 'lamp' : i === 2 ? 'duster' : pick(['hook', 'hook', 'lamp', 'duster']);
      const s = findSpot(x, z, 1, 9, { roof: true, tries: 8 }) || { p: [x + rr(-3, 3), W.groundAt(x, z, 400), z + rr(-3, 3)] };
      const p = s.p.slice(); if (role === 'duster') p[1] += rr(10, 16);
      const a = mkPerson('moth', 'moth', p, (rnd() * 1e9) | 0), R = ROLES[role]; a.role = role; a.hp = a.hpMax = R.hp; a.spd = R.spd * rr(.9, 1.1); a.st = 'chase'; a.cd = rr(.5, 2.5);
      a.orbit = rr(5.5, 8.5); a.ground = role !== 'duster'; if (role === 'duster') a.glide = 1; if (pl) a.yaw = yawTo(a.p, pl.p);
      raiders.push(a); made++;
      K.fx && K.fx.puff('dust', p[0], p[1] + .8, p[2], { n: 10, spread: .8, color: [.86, .84, .76, .5], size: .8 });
    }
    K.emit('raid', { at: [x, 0, z], n: made }); K.emit('toast', { en: 'The Moth Clan is here!', zh: '蛾众来袭！' });
    return made; };
  const raidSchedule = (dt, pl) => {
    if (raiders.some(r => !r.dead)) { nextRaid = Math.max(nextRaid, clock + 150); return; }
    if (clock < nextRaid || !dusk() || pl.dead) return;
    const s = findSpot(pl.p[0], pl.p[2], 24, 38, { roof: true, hidden: true, tries: 10 }); if (!s) return;
    L.spawnRaid(s.p[0], s.p[2], 4 + ((rnd() * 4) | 0)); nextRaid = clock + rr(150, 260); };

  const handPos = a => { try { return a.rig.sock('handR'); } catch (e) { return [a.p[0], a.p[1] + 1.2, a.p[2]]; } };
  const thinkRaider = (a, dt, pl) => {
    a.t += dt; a.cd -= dt; if (a.st === 'dead') return 0;
    if (a.stun > 0) { a.stun -= dt; a.tok = false; a.glint = 0; if (a.st === 'wind' || a.st === 'combo' || a.st === 'throw') { a.st = 'chase'; a.cd = Math.max(a.cd, .6); }
      if (K.fx && rnd() < dt * 6) { const hd = [a.p[0], a.p[1] + 1.85, a.p[2]], an = clock * 7; K.fx.puff('spark', hd[0] + Math.sin(an) * .3, hd[1], hd[2] + Math.cos(an) * .3, { n: 1, speed: .2, size: .5, life: .35, color: [1, .92, .5, 1] }); }
      a.yaw += Math.sin(clock * 5) * dt * .8; return 0; }
    if (a.stag > 0) { a.tok = false; return 0; }
    if (!pl || pl.dead) { a.tok = false; if (a.st !== 'roam') { a.st = 'roam'; a.t = 0; a.hd = a.yaw; } if ((a.probe = (a.probe || 0) - dt) < 0) { a.probe = .3; const s = steer(a, a.hd + (rnd() - .5)); if (s !== null) a.hd = s; } a.yaw += K.angDiff(a.yaw, a.hd) * Math.min(1, dt * 5); return 1.6; }
    const P = pl.p, d = dist2(a.p, P), toP = yawTo(a.p, P), R = ROLES[a.role], dy = P[1] - a.p[1];
    if (a.st === 'roam') a.st = 'chase';
    const face = (k = 8) => { a.yaw += K.angDiff(a.yaw, toP) * Math.min(1, dt * k); };
    const leap = (yaw, h, fw) => { if (!a.ground) return; const f = fwd(yaw); a.v[0] = f[0] * fw; a.v[2] = f[1] * fw; a.v[1] = Math.sqrt(2 * GR * Math.max(1, h)); a.ground = false; a.rig.play('roll'); };
    if (a.st === 'chase') {
      const inR = d < R.range[1] + (a.role === 'hook' ? 0 : 2);
      if (inR && a.cd <= 0 && a.ground && (a.tok || (tokens() < 3 && (a.role !== 'hook' || meleeTok() < 2)))) { a.tok = true; a.st = 'wind'; a.t = 0; a.combo = 0; a.long = rnd() < .45; a.rig.play(a.role === 'duster' ? 'channel' : 'raise', { dur: .5, hold: true }); a.vx = 0; return 0; }
      // move: hook runs in; others keep their range; circle when no token
      let want = toP, sp = a.spd;
      const keep = a.role === 'hook' ? (tokens() >= 3 && !a.tok ? a.orbit : 1.6) : K.lerp(R.range[0], R.range[1], .5);
      if (d < keep - .8) { want = toP + Math.PI; sp *= .7; } else if (d < keep + 1.5) { want = toP + Math.PI / 2 * a.side; sp *= .45; if ((a.flip = (a.flip || rr(2, 5)) - dt) < 0) { a.flip = rr(2, 5); a.side = -a.side; } }
      // up on the roof after the player
      if (a.role === 'hook' && dy > 2.2 && d < 11 && a.ground && a.cd <= 0) { leap(toP, dy + 1.2, Math.min(9, d * 1.6)); a.cd = .6; return 0; }
      if ((a.probe = (a.probe || 0) - dt) < 0) { a.probe = .2; const s = steer(a, want, true); if (s !== null) a.hd = s; else if (a.ground) { leap(want, 3.2, 4); } }
      if (a.wall && a.ground && rnd() < dt * 3) leap(a.hd, 2.6, 3.5);
      a.yaw += K.angDiff(a.yaw, d < 12 ? (Math.abs(K.angDiff(want, toP)) < 1 ? toP : a.hd) : a.hd) * Math.min(1, dt * 8);
      return sp;
    }
    if (a.st === 'wind') { face(10); const hp = handPos(a); a.glint = 1;
      if (K.gfx) K.gfx.light(hp[0], hp[1], hp[2], a.role === 'lamp' ? 1 : .9, a.role === 'lamp' ? .5 : .88, a.role === 'lamp' ? .15 : .75, a.role === 'lamp' ? 4 : 2.5);
      if (a.role === 'duster' && rnd() < .5 && K.fx) K.fx.puff('dust', hp[0], hp[1], hp[2], { n: 1, spread: .3, speed: .3, color: [.9, .88, .8, .4], size: .25, life: .6 });
      if (a.t >= (a.role === 'lamp' ? .75 : a.role === 'duster' ? .7 : .6)) { a.glint = 0; a.t = 0;
        if (a.role === 'hook') { a.st = 'combo'; a.combo = 1; a.hitDone = false; a.rig.play('hit1'); }
        else { a.st = 'throw'; a.thrown = false; a.rig.play('throw'); } }
      return 0; }
    if (a.st === 'combo') { const dur = a.combo === 3 ? .62 : .4; face(a.combo === 3 ? 3 : 6);
      if (a.t < .2) { const f = fwd(a.yaw); a.v[0] = f[0] * 3.5; a.v[2] = f[1] * 3.5; }
      if (!a.hitDone && a.t > .17) { a.hitDone = true; const f = fwd(a.yaw), ang = Math.abs(K.angDiff(a.yaw, toP)), hp = handPos(a);
        if (K.fx) K.fx.puff('spark', hp[0] + f[0] * .4, hp[1], hp[2] + f[1] * .4, { n: 4, speed: 3, size: .8 });
        if (d < 2.7 && ang < 1.2 && Math.abs(dy) < 1.8) { const pw = a.combo === 3 ? 8 : 2.5; K.hit(pl, a.combo === 3 ? 14 : a.combo === 2 ? 10 : 8, { by: a, push: [f[0] * pw, a.combo === 3 ? 4 : 1, f[1] * pw], kind: 'hook', team: 'moth', at: hp });
          if (K.gfx) K.gfx.shake(a.combo === 3 ? .5 : .2, .2); }
        else if (a.wall || W.solid(hp[0] + f[0] * .5, hp[1], hp[2] + f[1] * .5)) { K.brk && K.brk.sphere && K.brk.sphere(hp[0] + f[0] * .6, hp[1], hp[2] + f[1] * .6, .45, 2.4, { by: a, debris: .6 }); } }
      if (a.t > dur) { if (a.combo < (a.long ? 3 : 2) && d < 3.2) { a.combo++; a.t = 0; a.hitDone = false; a.rig.play('hit' + a.combo); } else { a.st = 'recover'; a.t = 0; a.dur = rr(.8, 1.3); } }
      return 0; }
    if (a.st === 'throw') { face(8);
      if (!a.thrown && a.t > .24) { a.thrown = true; const hp = handPos(a);
        if (a.role === 'lamp') { // fire pot, lobbed with a little lead and error
          const T = K.clamp(d / 11, .7, 1.5), pv = pl.v || [0, 0, 0], tx = P[0] + pv[0] * T * .5 + rr(-1, 1), tz = P[2] + pv[2] * T * .5 + rr(-1, 1), ty = P[1] + .3, gg = 14;
          pots.push({ p: hp.slice(), v: [(tx - hp[0]) / T, (ty - hp[1] + .5 * gg * T * T) / T, (tz - hp[2]) / T], g: gg, t: 0, by: a, spin: 0 });
        } else { // pale dust cloud between us
          const f = fwd(a.yaw), cx = a.p[0] + f[0] * Math.min(d, 4.5), cz = a.p[2] + f[1] * Math.min(d, 4.5), cy = a.p[1] + 1.1;
          clouds.push({ p: [cx, cy, cz], r: 3.2, t: 0, life: 3.2, by: a });
          if (K.fx) { K.fx.puff('dust', cx, cy, cz, { n: 40, spread: 2.2, speed: 1.4, color: [.9, .88, .8, .7], size: 1.4, life: 3 }); K.fx.puff('dust', hp[0], hp[1], hp[2], { n: 8, spread: .4, speed: 3, vel: [f[0] * 5, .5, f[1] * 5], color: [.92, .9, .82, .6], size: .6 }); }
        } }
      if (a.t > .6) { a.st = 'recover'; a.t = 0; a.dur = rr(.6, 1.1); if (a.role === 'duster') { leap(toP + Math.PI + rr(-.6, .6), rr(4, 7), 4); a.glide = 1; } }
      return 0; }
    if (a.st === 'recover') { face(3); if (a.t > a.dur) { a.st = 'chase'; a.tok = false; a.cd = a.role === 'hook' ? rr(1.6, 2.8) : a.role === 'lamp' ? rr(3.5, 6) : rr(5, 8); } return a.role === 'hook' ? 0 : .8; }
    a.st = 'chase'; return 0;
  };

  /* ---------- moving and drawing people ---------- */
  const DRAW = { rig: null };
  const moveBody = (a, dt, sp) => {
    const air = !a.ground;
    if (a.stag > 0) { a.stag -= dt; sp = 0; } if (a.lean > 0) a.lean = Math.max(0, a.lean - dt * 2.6);
    const f = fwd(a.yaw), want = a.st === 'combo' ? null : [f[0] * sp, f[1] * sp], k = a.ground ? 10 : 1.5;
    if (want && a.st !== 'dead') { a.v[0] += (want[0] - a.v[0]) * Math.min(1, dt * k); a.v[2] += (want[1] - a.v[2]) * Math.min(1, dt * k); }
    else if (a.ground) { a.v[0] *= Math.max(0, 1 - dt * 6); a.v[2] *= Math.max(0, 1 - dt * 6); }
    a.v[1] -= GR * dt; if (a.glide && a.v[1] < -2.4) a.v[1] = -2.4;
    if (W.sweep) W.sweep(a, dt); else { a.p[0] += a.v[0] * dt; a.p[1] += a.v[1] * dt; a.p[2] += a.v[2] * dt; }
    if (a.ground) { a.glide = 0; if (a.v[1] < 0) a.v[1] = 0; }
    // long falls
    if (!a.ground) a.airTop = Math.max(a.airTop ?? a.p[1], a.p[1]);
    else if (a.airTop !== null) { const drop = a.airTop - a.p[1]; a.airTop = null; if (drop > 14 && !a.dying) K.hit(a, (drop - 14) * 7 + 22, { kind: 'fall', team: 'world', push: [0, 0, 0] }); else if (drop > 3 && K.fx) K.fx.puff('dust', a.p[0], a.p[1] + .1, a.p[2], { n: 5, spread: .4, speed: 1 }); }
    // water: turn back
    if (a.water > .5 && a.team === 'folk') { a.hd = a.yaw + Math.PI; a.yaw = a.hd; a.v[0] = -a.v[0]; a.v[2] = -a.v[2]; }
    if (a.p[1] < -20) { a.hp = 0; a.dead = true; a.gone = true; }
  };
  const tiltM = new Float32Array(9);
  const drawPerson = (a, dt, near, vis) => {
    const rig = a.rig; if (!rig) return;
    a.rigAcc += dt; const every = near < 30 ? 0 : near < 70 ? 1 / 30 : 1 / 15;
    if (vis && a.rigAcc >= every) { const sp = Math.hypot(a.v[0], a.v[2]);
      rig.update(a.rigAcc, { p: a.p, yaw: a.yaw + (a.sw || 0), speed: a.st === 'dead' ? 0 : sp, vy: a.v[1], ground: a.ground, fly: !!a.glide && !a.ground, aimPitch: 0, scale: a.kind === 'child' ? 1 : 1 }); a.rigAcc = 0;
      if (a.tilt > .01) { const ax = a.fallAx || [1, 0]; tiltBones(rig.bones, rig.n, a.p, axisRot(ax[0], ax[1], a.tilt)); }
      else if (a.lean > .02 && a.st !== 'dead') { const l = a.lean * a.lean * .45; tiltBones(rig.bones, rig.n, a.p, axisRot(Math.cos(a.leanY), -Math.sin(a.leanY), l)); } }
    if (!vis || !K.gfx) return;
    const h = rigH(rig); if (!h) return;
    const o = a.opt || (a.opt = {}); o.dissolve = a.dis || 0; o.flash = a.flash > 0 ? 1 : 0; o.tint = a.burnT > 0 ? [1, .6, .4] : null; K.gfx.rig(h, rig.bones, o);
    if (a.carry && a.st !== 'dead' && a.st !== 'cower' && a.st !== 'flee') { const c = rig.sock('chest'), f = fwd(a.yaw), pm = PROPS[a.carry], ph = voxH('prop.' + a.carry, pm);
      if (ph) K.gfx.body(ph, mat4(rot3(a.yaw, 0, 0, tiltM), .05, [c[0] + f[0] * .28, c[1] - .2, c[2] + f[1] * .28], [4, 2, 3]), {}); }
    if (a.broom) { const hnd = rig.sock('handR'), ph = voxH('prop.broom', PROPS.broom); if (ph) K.gfx.body(ph, mat4(rot3(a.yaw + (a.sw || 0) * .6, -.5, a.sw || 0, tiltM), .05, hnd, [1.5, 18, 1.5]), {}); }
    if (a.team === 'moth' && a.role === 'lamp' && (a.st === 'wind' || (a.st === 'chase' && a.cd < 1))) { const hp = rig.sock('handR'), ph = voxH('prop.pot', PROPS.pot); if (ph) K.gfx.body(ph, mat4(rot3(a.yaw, 0, 0, tiltM), .05, hp, [2.5, 3, 2.5]), { glow: 1 }); }
  };

  /* ---------- deaths: ragdoll, dust, ember ---------- */
  const updateDead = (a, dt) => {
    a.ragT += dt; if (!a.ground) a.tilt = Math.min(1.45, a.tilt + dt * 4.5); else a.tilt = Math.min(1.45, a.tilt + dt * 6);
    if (a.ground && a.ragT > .3) { a.tilt = K.damp(a.tilt, 0, 4, dt); } // the down pose takes over once on the ground
    if (a.ragT > (a.team === 'moth' ? 1.6 : 5)) { a.dis = Math.min(1, (a.dis || 0) + dt / .8);
      if (!a.puffed) { a.puffed = true; const c = [a.p[0], a.p[1] + .4, a.p[2]];
        if (K.fx) { K.fx.puff('dust', c[0], c[1], c[2], { n: a.team === 'moth' ? 30 : 12, spread: .9, speed: 1.2, color: a.team === 'moth' ? [.88, .86, .78, .7] : [.6, .55, .48, .5], size: 1.1, up: .6 }); }
        if (a.team === 'moth') embers.push({ p: [c[0], c[1] + .4, c[2]], v: [rr(-.5, .5), 2.2, rr(-.5, .5)], t: 0 }); } }
    return a.dis >= 1; };
  const updateEmbers = (dt, pl) => { for (let i = embers.length - 1; i >= 0; i--) { const e = embers[i]; e.t += dt;
      if (pl && !pl.dead && e.t > .8) { const tx = pl.p[0], ty = pl.p[1] + 1.1, tz = pl.p[2], dx = tx - e.p[0], dy = ty - e.p[1], dz = tz - e.p[2], d = Math.hypot(dx, dy, dz) || 1, s = Math.min(18, 3 + e.t * 6);
        e.v[0] = K.damp(e.v[0], dx / d * s, 5, dt); e.v[1] = K.damp(e.v[1], dy / d * s, 5, dt); e.v[2] = K.damp(e.v[2], dz / d * s, 5, dt);
        if (d < .7) { const amt = 6; pl.hp = Math.min(pl.hpMax || 100, pl.hp + amt); K.emit('heal', { a: pl, amount: amt }); if (K.fx) K.fx.puff('ember', tx, ty, tz, { n: 10, spread: .4, speed: 1.5 }); embers.splice(i, 1); continue; } }
      else e.v[1] = K.damp(e.v[1], .6, 2, dt);
      e.p[0] += e.v[0] * dt; e.p[1] += e.v[1] * dt; e.p[2] += e.v[2] * dt;
      if (K.fx && (fly++ & 1)) K.fx.puff('ember', e.p[0], e.p[1], e.p[2], { n: 1, spread: .05, speed: .2, life: .5, size: 2.2 });
      if (K.gfx) K.gfx.light(e.p[0], e.p[1], e.p[2], 1, .5, .15, 3);
      if (e.t > 8) embers.splice(i, 1); } };

  /* ---------- fire pots and dust clouds ---------- */
  const updatePots = (dt, pl) => { for (let i = pots.length - 1; i >= 0; i--) { const o = pots[i]; o.t += dt; let hit = false;
      for (let s = 0; s < 2 && !hit; s++) { const h = dt / 2; o.v[1] -= o.g * h; o.p[0] += o.v[0] * h; o.p[1] += o.v[1] * h; o.p[2] += o.v[2] * h;
        if (W.solid(o.p[0], o.p[1], o.p[2]) || (pl && Math.hypot(pl.p[0] - o.p[0], pl.p[1] + .9 - o.p[1], pl.p[2] - o.p[2]) < .8) || o.t > 4) hit = true; }
      o.spin += dt * 9; const ph = voxH('prop.pot', PROPS.pot);
      if (ph && K.gfx) K.gfx.body(ph, mat4(rot3(o.spin, o.spin * .7, 0, tiltM), .05, o.p, [2.5, 3, 2.5]), { glow: 1 });
      if (K.gfx) K.gfx.light(o.p[0], o.p[1], o.p[2], 1, .45, .12, 5); if (K.fx && rnd() < .7) K.fx.puff('fire', o.p[0], o.p[1], o.p[2], { n: 1, spread: .05, speed: .3, size: .5, life: .35 });
      if (hit) { const [x, y, z] = o.p; pots.splice(i, 1);
        if (K.fx) { K.fx.puff('fire', x, y, z, { n: 26, spread: .9, speed: 3 }); K.fx.puff('spark', x, y, z, { n: 20, speed: 6 }); K.fx.puff('smoke', x, y + .5, z, { n: 6, spread: .8 }); K.fx.puff('glass', x, y, z, { n: 8, speed: 3, color: [.4, .26, .16, 1] }); }
        if (K.brk) { try { K.brk.sphere && K.brk.sphere(x, y, z, .7, 1.4, { by: o.by, fire: 1, debris: .4 }); K.brk.ignite && K.brk.ignite(x, y, z, 1.8); } catch (e) { K.err && K.err('life.pot', e); } }
        K.hurt && K.hurt(x, y, z, 2.3, 12, { by: o.by, team: 'moth', kind: 'fire' });
        if (pl && K.gfx && Math.hypot(pl.p[0] - x, pl.p[2] - z) < 10) K.gfx.shake(.25, .25);
        try { K.audio && K.audio.play && K.audio.play('pot', { at: [x, y, z] }); } catch (e) {} } } };
  let blind = 0, fadeK = 0, ovB = null, ovF = null;
  const overlay = (col, z) => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;pointer-events:none;opacity:0;transition:none;z-index:' + z + ';background:' + col; document.body.appendChild(d); return d; };
  const updateClouds = (dt, pl) => { for (let i = clouds.length - 1; i >= 0; i--) { const c = clouds[i]; c.t += dt; c.p[1] += dt * .15;
      if (pl && !pl.dead && Math.hypot(pl.p[0] - c.p[0], pl.p[1] + 1 - c.p[1], pl.p[2] - c.p[2]) < c.r * (1 - c.t / c.life * .4)) { if (blind < .2) K.emit('blind', { t: 2.5 }); blind = Math.min(1, blind + dt * 3); if ((c.hurt = (c.hurt || 0) - dt) < 0) { c.hurt = .5; K.hit(pl, 2, { by: c.by, kind: 'dust', team: 'moth' }); } }
      if (c.t > c.life) clouds.splice(i, 1); }
    blind = Math.max(0, blind - dt * .45);
    if (blind > 0 || ovB) { if (!ovB) ovB = overlay('radial-gradient(circle at 50% 50%, rgba(238,232,214,.82), rgba(226,220,200,.97))', 40); ovB.style.opacity = (K.smooth(0, 1, blind) * .92).toFixed(3); } };

  /* ---------- hazards: fire at the feet, lava ---------- */
  const fireSet = new Set(); const fk = (x, y, z) => ((x & 2047) << 21) | ((y & 1023) << 11) | (z & 2047);
  const hazards = (dt, pl) => {
    fireSet.clear(); const F = K.brk && K.brk.fires; if (F && F.size) for (const f of F.values()) fireSet.add(fk(f.x >> 2, f.y >> 2, f.z >> 2));
    const all = [...folk, ...raiders]; if (pl && !pl.dead) all.push(pl);
    for (const a of all) { if (a.dead) continue; let hot = 0; const X = Math.floor(a.p[0]), Y = Math.floor(a.p[1]), Z = Math.floor(a.p[2]);
      if (fireSet.size) for (let dy = 0; dy < 2 && !hot; dy++) for (let dx = -1; dx <= 1 && !hot; dx++) for (let dz = -1; dz <= 1; dz++) if (fireSet.has(fk(X + dx, Y + dy, Z + dz))) { hot = dx || dz ? .5 : 1; break; }
      const m = W.get(Math.floor(a.p[0] * 4), Math.floor(a.p[1] * 4) - 1, Math.floor(a.p[2] * 4)), m2 = W.get(Math.floor(a.p[0] * 4), Math.floor(a.p[1] * 4), Math.floor(a.p[2] * 4));
      if (m === M.lava || m2 === M.lava) hot = 4; else if (m === M.fire || m2 === M.fire || m === M.ember) hot = Math.max(hot, 1);
      if (hot) { K.hit(a, 7 * hot * dt, { kind: 'fire', team: 'world' }); a.burnT = .6; if (K.fx) K.fx.puff('fire', a.p[0], a.p[1] + .5, a.p[2], { n: 2, spread: .3, size: .6 }); if (a.team === 'folk' && a.st !== 'flee') scare(a, [a.p[0] + rr(-1, 1), a.p[1], a.p[2] + rr(-1, 1)], 1); }
      else a.burnT = Math.max(0, (a.burnT || 0) - dt); } };

  /* ---------- player death ---------- */
  let downT = -1;
  const playerDeath = (dt, pl) => {
    if (downT < 0 && pl.hp <= 0 && !pl.needGround) { downT = 0; pl.dead = true; pl.v = [0, 0, 0]; pl.tok = false; if (pl.rig) pl.rig.play('down', { hold: true }); K.emit('toast', { en: 'You fall...', zh: '你倒下了……' }); }
    if (downT >= 0) { downT += dt;
      if (pl.rig) try { pl.rig.update(dt, { p: [pl.p[0], pl.p[1] + (pl.ys || 0), pl.p[2]], yaw: pl.yaw, speed: 0, vy: 0, ground: true }); } catch (e) {}
      fadeK = K.smooth(1.2, 2.6, downT) * .55;   // the interface's defeat card (41-ui) asks to rise; 'respawn' event below
      if (downT > 25 || (downT > .5 && !pl.dead && pl.hp > 0)) { // rose (card button) or nobody answered: wake at the nearest site if raiders are near
        if (!pl.dead && pl.hp > 0 && !raiders.some(r => !r.dead && dist2(r.p, pl.p) < 40)) { downT = -1; blind = 0; for (const r of raiders) r.tok = false; return; }
        let best = 'hiwa', bd = 1e9; for (const k in K.SITES) { const s = K.SITES[k], d = Math.hypot(pl.p[0] - s.x, pl.p[2] - s.z) - s.r * .3; if (d < bd) { bd = d; best = k; } }
        const S = K.SITES[best], RESP = { hiwa: [72, 214], harbor: [0, 830], volcano: [600, -480] }, at = RESP[best] || [S.x + (pl.p[0] - S.x) * .25, S.z + (pl.p[2] - S.z) * .25];
        pl.p = [at[0], 0, at[1]]; pl.v = [0, 0, 0]; pl.needGround = true; pl.hp = pl.hpMax || 100; pl.dead = false; pl.stun = 0; if (pl.ki !== undefined) pl.ki = pl.kiMax || 100;
        if (pl.rig) pl.rig.play('rise'); downT = -1; nextRaid = Math.max(nextRaid, clock + 120); blind = 0; for (const r of raiders) { r.tok = false; if (!r.dead && dist2(r.p, pl.p) > 60) r.gone = true; }
        K.emit('toast', { en: 'You wake at ' + (S.en || best), zh: '你在' + (S.zh || best) + '醒来' }); } }
    else fadeK = Math.max(0, fadeK - dt * .9);
    if (fadeK > 0 || ovF) { if (!ovF) ovF = overlay('#07060a', 41); ovF.style.opacity = fadeK.toFixed(3); } };

  /* ---------- animals ---------- */
  const AN = { cat: { parts: null, r: .15, h: .4, hp: 6 }, duck: { r: .15, h: .3, hp: 4 }, heron: { r: .2, h: 1.2, hp: 6 }, deer: { r: .35, h: 1.4, hp: 16 } };
  const waterSpot = (P, wantEdge) => { for (let k = 0; k < 8; k++) { const an = rnd() * TAU, r = rr(18, 60), x = P[0] + Math.sin(an) * r, z = P[2] + Math.cos(an) * r;
      if (W.levelAt(Math.floor(x * 4), Math.floor(z * 4)) > 0 || !viewOK(x, z, 45)) continue; const lh = K.landH(x, z), q = probeG(x, z, lh + 6, 0, 10); if (!q) continue;
      if (!wantEdge && q.liq) { const deep = W.get(Math.floor(x * 4), Math.floor(q.y * 4) - 3, Math.floor(z * 4)); if (isLiq(deep)) return [x, q.y, z]; }
      if (wantEdge && !q.liq) { for (const [dx, dz] of [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]]) { const q2 = probeG(x + dx, z + dz, q.y + 1, 0, 1.5); if (q2 && q2.liq) return [x, q.y, z]; } } } return null; };
  const spawnBeast = pl => {
    const P = pl.p, t = g().time, n = { cat: 0, duck: 0, heron: 0, deer: 0 }; for (const b of beasts) n[b.kind]++;
    for (let i = beasts.length - 1; i >= 0; i--) { const b = beasts[i]; if (b.gone || dist2(b.p, P) > 120) { dropActor(b); beasts.splice(i, 1); } }
    if (beasts.length >= 12) return;
    const here = siteAt(P[0], P[2]), want = [];
    if (['hiwa', 'yumoto', 'thatch', 'harbor', 'shrine', 'temple'].includes(here) && n.cat < 4) want.push('cat');
    if (n.duck < 4 && t > 5 && t < 20) want.push('duck'); if (n.heron < 1) want.push('heron');
    if (n.deer < 3 && (!here || ['cedars', 'bamboo', 'shrine', 'temple'].includes(here))) want.push('deer');
    if (!want.length) return; const kind = pick(want); let p = null;
    if (kind === 'duck') p = waterSpot(P, false); else if (kind === 'heron') p = waterSpot(P, true);
    else if (kind === 'cat') { const s = findSpot(P[0], P[2], 15, 55, { hidden: true, site: true, roof: true, tries: 6 }); if (s && !ROOF[s.m] || s && rnd() < .3) p = s.p; }
    else { const s = findSpot(P[0], P[2], 30, 80, { hidden: true, tries: 6 }); if (s && !STREET[s.m]) p = s.p; }
    if (!p) return;
    const A = AN[kind], c = (rnd() * 3) | 0, parts = kind === 'cat' ? cat(c) : kind === 'duck' ? duck : kind === 'heron' ? heron : deer;
    const b = addActor({ kind, team: 'beast', p: p.slice(), v: [0, 0, 0], yaw: rnd() * TAU, r: A.r, h: A.h, step: .5, hp: A.hp, hpMax: A.hp, dead: false, rig: null, ground: true, parts, st: 'idle', t: 0, dur: rr(3, 9), ph: rnd() * 10, swim: kind === 'duck', airTop: null });
    b.hd = b.yaw; b.onHurt = (amt, o) => { b.st = 'flee'; b.t = 0; b.from = o && o.by && o.by.p ? o.by.p : [b.p[0] + rr(-1, 1), 0, b.p[2] + rr(-1, 1)]; if (o && o.push) { b.v[0] += o.push[0]; b.v[1] += Math.max(0, o.push[1]); b.v[2] += o.push[2]; } };
    b.onDie = () => { if (K.fx) K.fx.puff(kind === 'duck' || kind === 'heron' ? 'leaf' : 'dust', b.p[0], b.p[1] + .3, b.p[2], { n: 14, spread: .4, speed: 2, color: kind === 'heron' ? [.8, .82, .85, 1] : undefined }); b.gone = true; };
    beasts.push(b); };
  const R0 = new Float32Array(9), R1 = new Float32Array(9), R2 = new Float32Array(9), M4 = new Float32Array(16);
  const updateBeast = (b, dt, pl) => {
    b.t += dt; b.ph += dt; const dP = pl && !pl.dead ? dist2(b.p, pl.p) : 1e9, sk = { cat: 4, duck: 6, heron: 10, deer: 16 }[b.kind];
    if (b.st !== 'flee' && dP < sk) { b.st = 'flee'; b.t = 0; b.from = pl.p.slice(); if (b.kind === 'heron' || b.kind === 'duck') b.fly = 1; }
    let sp = 0;
    if (b.st === 'idle') { if (b.kind === 'cat' && dP < 12) b.yaw += K.angDiff(b.yaw, yawTo(b.p, pl.p)) * Math.min(1, dt); if (b.t > b.dur) { b.st = 'walk'; b.t = 0; b.dur = rr(2, 6); b.hd = b.yaw + rr(-1.5, 1.5); } }
    else if (b.st === 'walk') { sp = b.kind === 'deer' ? .9 : b.kind === 'duck' ? .4 : .5; if (b.t > b.dur) { b.st = 'idle'; b.t = 0; b.dur = rr(3, 10); } }
    else if (b.st === 'flee') { sp = b.kind === 'deer' ? 7 : b.kind === 'cat' ? 4 : b.kind === 'duck' ? 1.6 : 3; b.hd = yawTo(b.from, b.p) + Math.sin(b.t * 1.3) * .4; if (b.t > (b.fly ? 4 : 3.5)) { b.st = 'idle'; b.t = 0; b.dur = rr(2, 6); b.fly = 0; } }
    if (sp && !b.fly && (b.probe = (b.probe || 0) - dt) < 0) { b.probe = .3;
      if (b.swim) { const f = fwd(b.hd), m = W.get(Math.floor((b.p[0] + f[0]) * 4), Math.floor((b.p[1] - .1) * 4), Math.floor((b.p[2] + f[1]) * 4)); if (!isLiq(m)) b.hd += Math.PI * rr(.6, 1.2); }
      else { const s = steer(b, b.hd); if (s === null) { b.hd += Math.PI; } else b.hd = s; } }
    b.yaw += K.angDiff(b.yaw, b.hd) * Math.min(1, dt * (b.kind === 'deer' ? 5 : 3));
    const f = fwd(b.yaw);
    if (b.fly) { b.v = [f[0] * 6, 3.5, f[1] * 6]; b.p[0] += b.v[0] * dt; b.p[1] += b.v[1] * dt; b.p[2] += b.v[2] * dt; if (b.t > 3.5) b.gone = true; }
    else if (b.swim) { b.p[0] += f[0] * sp * dt; b.p[2] += f[1] * sp * dt; }
    else { b.v[0] = f[0] * sp; b.v[2] = f[1] * sp; b.v[1] -= GR * dt; W.sweep(b, dt); if (b.ground && b.v[1] < 0) b.v[1] = 0; if (b.water > .4) { b.hd += Math.PI; } }
    // pose and draw
    if (!K.gfx || dP > 110) return; const P = K.cam.p, dx = b.p[0] - P[0], dz = b.p[2] - P[2]; if ((dx * camF[0] + dz * camF[2]) < -4) return;
    const gait = sp > 0 ? b.ph * (b.kind === 'deer' ? (sp > 3 ? 11 : 6) : 9) : 0, bob = b.swim ? Math.sin(b.ph * 2.1) * .02 : b.kind === 'deer' && sp > 3 ? Math.abs(Math.sin(gait * .5)) * .25 : 0;
    const Rb = rot3(b.yaw, b.fly ? .3 : b.swim ? Math.sin(b.ph * 1.7) * .05 : 0, b.swim ? Math.sin(b.ph * 2.3) * .06 : 0, R0), base = [b.p[0], b.p[1] + bob + (b.swim ? -.06 : 0), b.p[2]];
    for (const pt of b.parts) {
      let yaw = 0, pitch = 0, roll = 0;
      if (pt.head) { if (b.kind === 'deer') pitch = b.st === 'idle' && Math.sin(b.ph * .3) > -.2 && dP > sk + 6 ? -1.1 : .1; else if (b.kind === 'cat') { yaw = dP < 12 ? K.clamp(K.angDiff(b.yaw, yawTo(b.p, pl.p)), -1, 1) : Math.sin(b.ph * .4) * .5; }
        else if (b.kind === 'duck') pitch = Math.sin(b.ph * 1.1) > .85 ? -1.2 : Math.sin(b.ph * 3) * .1; else if (b.kind === 'heron') { pitch = b.fly ? -1.2 : Math.sin(b.ph * .25) > .95 ? -1.5 : 0; } }
      if (pt.tail) { pitch = -1.2 + Math.sin(b.ph * 1.6) * .25 - (sp > 1 ? .5 : 0); roll = Math.sin(b.ph * 2.2) * .5; }
      if (pt.leg !== undefined) pitch = sp ? Math.sin(gait + (pt.leg === 0 || pt.leg === 3 ? 0 : Math.PI) + (pt.leg > 1 ? .4 : 0)) * (sp > 3 ? .8 : .45) : 0;
      rot3(yaw, pitch, roll, R1); mul3(Rb, R1, R2); const at = ap3(Rb, pt.at);
      const h = voxH(pt.k, pt.b); if (h) K.gfx.body(h, mat4(R2, .05, [base[0] + at[0], base[1] + at[1], base[2] + at[2]], pt.pc, M4), {}); } };

  /* ---------- fireflies ---------- */
  if (K.fx && K.fx.def) K.fx.def('firefly', { c: [.8, 1, .35, 1], c2: [.55, .9, .2, 0], size: [.045, .035], life: 3.5, g: 0, drag: 2.2, up: .05, add: 1, glow: 8, flick: 1 });
  const fireflies = (dt, pl) => { const t = g().time; if (!(t > 19 || t < 4.5) || !K.fx) return; const site = siteAt(pl.p[0], pl.p[2]);
    const rate = (site === 'yumoto' || site === 'bamboo' || site === 'thatch' || site === 'cedars' || site === 'shrine' || site === 'temple' ? 14 : 5) * dt;
    for (let n = rate + rnd(); n >= 1; n--) { const an = rnd() * TAU, r = rr(3, 20), x = pl.p[0] + Math.sin(an) * r, z = pl.p[2] + Math.cos(an) * r, q = probeG(x, z, pl.p[1] + 6, 0, 14); if (!q || ROOF[q.m]) continue;
      K.fx.puff('firefly', x, q.y + rr(.3, 2.2), z, { n: 1, spread: .1, speed: .35, life: rr(2, 4.5) }); } };

  /* ---------- main update ---------- */
  L.update = dt => {
    const G = g(), pl = G.player; if (!pl || !W.ready || !dt) return; const t0 = performance.now(); clock += dt; frameN++;
    const cf = K.fwd ? K.fwd(K.cam.yaw, 0) : [Math.sin(K.cam.yaw), 0, Math.cos(K.cam.yaw)]; camF[0] = cf[0]; camF[2] = cf[2];
    if (!pl.needGround) playerDeath(dt, pl);
    if (Math.hypot(pl.p[0] - lastP[0], pl.p[2] - lastP[2]) > 30) fillT = 2.5; lastP[0] = pl.p[0]; lastP[2] = pl.p[2]; if (fillT > 0) fillT -= dt;   // after a jump/warp the street fills at once
    if ((spawnT -= dt) < 0) { spawnT = fillT > 0 ? .05 : .4; if (!pl.needGround) { try { for (let k = fillT > 0 ? 2 : 1; k > 0; k--) spawnFolk(fillT > 0); } catch (e) { K.err && K.err('life.spawn', e); } } }
    if ((beastT -= dt) < 0) { beastT = 1.3; if (!pl.needGround) try { spawnBeast(pl); } catch (e) { K.err && K.err('life.beast', e); } }
    if (!pl.needGround) raidSchedule(dt, pl);
    const CP = K.cam.p;
    // people
    for (const list of [folk, raiders]) for (let i = list.length - 1; i >= 0; i--) { const a = list[i];
      if (a.gone) { dropActor(a); list.splice(i, 1); continue; }
      if (!a.dying && a.hp <= 0) onDie(a, {});
      let sp = 0; a.flash = (a.flash || 0) - dt;
      if (a.st === 'dead') { if (updateDead(a, dt)) { dropActor(a); list.splice(i, 1); continue; } }
      else sp = a.team === 'moth' ? thinkRaider(a, dt, pl) : thinkFolk(a, dt, pl);
      const d = Math.hypot(a.p[0] - CP[0], a.p[2] - CP[2]), unl = W.levelAt(Math.floor(a.p[0] * 4), Math.floor(a.p[2] * 4)) > 0;
      if (!unl) moveBody(a, dt, sp);
      const vis = d < 130 && ((a.p[0] - CP[0]) * camF[0] + (a.p[2] - CP[2]) * camF[2] > -3 || d < 6);
      drawPerson(a, dt, d, vis);
    }
    // keep people apart
    const ppl = folk.concat(raiders); for (let i = 0; i < ppl.length; i++) { const a = ppl[i]; if (a.dead) continue; for (let j = i + 1; j < ppl.length; j++) { const b = ppl[j]; if (b.dead) continue;
        const dx = b.p[0] - a.p[0], dz = b.p[2] - a.p[2], d2 = dx * dx + dz * dz; if (d2 > .64 || d2 < 1e-6 || Math.abs(b.p[1] - a.p[1]) > 1) continue; const d = Math.sqrt(d2), k = (.8 - d) * .5 / d; a.p[0] -= dx * k * .5; a.p[2] -= dz * k * .5; b.p[0] += dx * k * .5; b.p[2] += dz * k * .5; } }
    for (let i = beasts.length - 1; i >= 0; i--) { const b = beasts[i]; if (b.gone || b.dead) { dropActor(b); beasts.splice(i, 1); continue; } try { updateBeast(b, dt, pl); } catch (e) { K.err && K.err('life.beast', e); } }
    updatePots(dt, pl); updateClouds(dt, pl); updateEmbers(dt, pl);
    if ((hazT -= dt) < 0) { hazT = .25; hazards(.25, pl); }
    fireflies(dt, pl);
    const ms = performance.now() - t0; msAvg = msAvg * .95 + ms * .05;
  };
  L.clear = () => { for (const l of [folk, raiders, beasts]) { for (const a of l) dropActor(a); l.length = 0; } pots.length = clouds.length = embers.length = 0; nextRaid = clock + 95; blind = 0; };
  L.stats = () => ({ folk: folk.length, raiders: raiders.filter(r => !r.dead).length, beasts: beasts.length, pots: pots.length, ms: +msAvg.toFixed(3), nextRaid: +(nextRaid - clock).toFixed(1), clock: +clock.toFixed(1),
    states: folk.reduce((o, a) => (o[a.st] = (o[a.st] || 0) + 1, o), {}), kinds: beasts.map(b => b.kind).join(',') });
  L._dbg = { folk, raiders, beasts, setClock: c => { clock = c; } };
}
