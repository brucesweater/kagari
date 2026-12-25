'use strict';
/* KAGARI effects (page only): soft particles (K.fx.puff) and bouncing voxel debris (K.fx.cubes). Drawn by 22-render.js through
   K.fx._init(gl, gfx), _opaque(VP, setCommon) (lit debris), _shadow(lightVP) (debris shadows) and _draw(ctx) (particles).
   Round 2: every particle fades out within 3 m of the camera and is capped in screen size; soft kinds are lit by sun, sky, ground and
   the sun shadow map; sparks are thin streaks; fire is a torn flame with dark smoke above. K.fx.hush / K.fx.impulse calm or push debris.
   Ambient life near the camera (F.ambient, run from F.update): chimney and kiln smoke, embers over fire baskets and fire voxels, steam at
   K.STEAM, maple leaves, waterfall spray, sun motes, fireflies at night and dawn mist over water. K.fx.ambientOn = false turns it off. */
if (K.IS_PAGE) {
  const F = K.fx = K.fx || {};
  // particle kinds: c colour, c2 end colour, size [start,end] m, life s, g gravity, drag, add (additive), glow, up rise speed, spin,
  // stretch (velocity streak), cap (max size / distance), mode 1 flame 2 glint 3 droplet 4 pulse, hug (keeps low), wob (flutter)
  const KINDS = F.KINDS = {
    dust:  { c: [.5, .45, .37, .26], size: [.5, 2.6], life: 3.2, g: -.35, drag: 1.9, up: .08, soft: 1, lit: 1, cap: .45, hug: 1 },
    smoke: { c: [.2, .19, .18, .42], size: [.6, 4.2], life: 5, g: 0, drag: .8, up: 1.3, soft: 1, lit: 1, cap: .5 },
    fire:  { c: [1.0, .5, .13, 1], size: [.6, .2], life: .75, g: 0, drag: 1.2, up: 2.4, add: 1, glow: 2.2, mode: 1, cap: .3 },
    spark: { c: [1, .72, .32, 1], size: [.03, .015], life: .8, g: -9.8, drag: .25, add: 1, glow: 4.5, stretch: 1, cap: .005 },
    ember: { c: [1, .42, .1, 1], size: [.035, .02], life: 3, g: .25, drag: .7, up: .7, add: 1, glow: 3, flick: 1, cap: .006, wob: .8 },
    steam: { c: [.86, .88, .9, .16], size: [.5, 3.2], life: 3.6, g: 0, drag: .6, up: .9, soft: 1, lit: 1, cap: .5 },
    splash:{ c: [.72, .84, .9, .75], size: [.05, .09], life: .9, g: -9.8, drag: .3, lit: 1, stretch: .7, mode: 3, cap: .012 },
    spray: { c: [.82, .88, .92, .18], size: [.4, 2.2], life: 2.2, g: -1.2, drag: 1.2, up: .4, soft: 1, lit: 1, cap: .5 },
    mist:  { c: [.82, .85, .9, .07], size: [3, 8], life: 7, g: 0, drag: .3, up: .05, soft: 1, lit: 1, cap: .7, hug: 1 },
    leaf:  { c: [.72, .3, .12, 1], size: [.1, .1], life: 9, g: -.9, drag: 2.6, lit: 1, spin: 1, flat: 1, cap: .06, wob: 2 },
    petal: { c: [.98, .78, .85, 1], size: [.06, .06], life: 8, g: -.6, drag: 2.6, lit: 1, spin: 1, flat: 1, cap: .05, wob: 2.4 },
    glass: { c: [.75, .9, .95, .9], size: [.07, .05], life: 1.6, g: -9.8, drag: .2, lit: 1, spin: 1, flat: 1, mode: 2, cap: .03 },
    gold:  { c: [1, .78, .32, 1], size: [.04, .025], life: 1.8, g: -2, drag: .8, add: 1, glow: 1.6, mode: 2, cap: .012, wob: .6 },
    ash:   { c: [.3, .29, .28, .85], size: [.04, .035], life: 8, g: -.25, drag: 2.2, lit: 1, spin: 1, flat: 1, cap: .03, wob: 1.4 },
    bubble:{ c: [.8, .95, 1, .5], size: [.05, .1], life: 1.5, g: 2, drag: 1.5, lit: 1, ring: 1, cap: .03 },
    mote:  { c: [1, .95, .8, .55], size: [.012, .012], life: 7, g: 0, drag: 3, up: .02, lit: 1, mode: 5, cap: .004, wob: .3 },
    firefly:{ c: [.72, 1, .35, 1], size: [.045, .045], life: 6, g: 0, drag: 1.2, add: 1, glow: 2.2, mode: 4, cap: .008, wob: 1.2 }
  };
  F.def = (kind, o) => { KINDS[kind] = Object.assign({}, KINDS[kind] || KINDS.dust, o); };
  const MAXP = 8000, ST = 16;   // per particle floats: p3 v3 age life size0 size1 kind seed r g b a
  const P = new Float32Array(MAXP * ST); let np = 0; const KL = Object.keys(KINDS);
  const kindIdx = k => { let i = KL.indexOf(k); if (i < 0) { KL.push(k); i = KL.length - 1; } return i; };
  let seed = 1; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  F.puff = (kind, x, y, z, o = {}) => {
    if (!(kind in KINDS)) kind = 'dust';
    const k = KINDS[kind], ki = kindIdx(kind), n = Math.min(o.n ?? 12, 1500), sp = o.spread ?? .4, sp2 = o.speed ?? 2, vel = o.vel || [0, 0, 0], up = o.up ?? k.up ?? 0;
    for (let i = 0; i < n; i++) writeP(np < MAXP ? np++ : (rnd() * MAXP) | 0, k, ki, x, y, z, o, sp, sp2, vel, up);
    // a fire puff carries its own dark smoke above it
    if (kind === 'fire' && !o.noSmoke && n > 1) { const m = Math.min(6, Math.ceil(n * .15)), sk = KINDS.smoke, si = kindIdx('smoke'), sz = o.size ?? 1;
      const so = { size: sz * .8, life: 3.5, color: [.1, .09, .085, .38] }; for (let i = 0; i < m; i++) writeP(np < MAXP ? np++ : (rnd() * MAXP) | 0, sk, si, x, y + .6 * sz + sp, z, so, sp * .6, .4, vel, 1.6); }
  };
  const writeP = (j, k, ki, x, y, z, o, sp, sp2, vel, up) => {
    const b = j * ST, u = rnd() * 2 - 1, th = rnd() * Math.PI * 2, r = Math.sqrt(1 - u * u), d = [r * Math.cos(th), u, r * Math.sin(th)], q = rnd() ** .5;
    if (k.hug) { d[1] = d[1] * .25 + .05; }   // dust and mist spread along the ground
    P[b] = x + d[0] * sp * q; P[b + 1] = y + d[1] * sp * q; P[b + 2] = z + d[2] * sp * q;
    const s = sp2 * (.4 + .6 * rnd()); P[b + 3] = vel[0] + d[0] * s; P[b + 4] = vel[1] + d[1] * s + up; P[b + 5] = vel[2] + d[2] * s;
    P[b + 6] = 0; P[b + 7] = (o.life ?? k.life) * (.7 + .6 * rnd()); const sz = o.size ?? 1; P[b + 8] = k.size[0] * sz * (.7 + .6 * rnd()); P[b + 9] = k.size[1] * sz * (.7 + .6 * rnd());
    P[b + 10] = ki; P[b + 11] = rnd(); const c = o.color || k.c; P[b + 12] = c[0]; P[b + 13] = c[1]; P[b + 14] = c[2]; P[b + 15] = c[3] ?? k.c[3];
  };
  // ---- debris cubes: p3 v3 ang angv size mat life seed rest ----
  const MAXC = 6000, CS = 13; const C = new Float32Array(MAXC * CS); let nc = 0;
  F.cubes = list => { for (const c of list) { const j = nc < MAXC ? nc++ : (rnd() * MAXC) | 0, b = j * CS; const v = c.v || [0, 0, 0];
    C[b] = c.p[0]; C[b + 1] = c.p[1]; C[b + 2] = c.p[2]; C[b + 3] = v[0]; C[b + 4] = v[1]; C[b + 5] = v[2]; C[b + 6] = rnd() * 6; C[b + 7] = (rnd() - .5) * 12; C[b + 8] = c.s || .25; C[b + 9] = c.m || 1; C[b + 10] = 12 + rnd() * 10; C[b + 11] = rnd(); C[b + 12] = 0; } };
  const solid = (x, y, z) => { const w = K.world; if (!w || !w.get) return y < 0; const m = w.get(Math.floor(x * 4), Math.floor(y * 4), Math.floor(z * 4)); return m && m !== 255 && K.MATS[m] && !K.MATS[m].liquid && !K.MATS[m].clear; };
  F.count = () => ({ particles: np, cubes: nc, ms: F.ms }); F.view = () => ({ cam, fwd });
  // calm debris and particles in a ball (mend power, 30-break hush); s = seconds of calm (or strength)
  F.hush = (x, y, z, r, s) => { const r2 = r * r;
    for (let i = 0; i < nc; i++) { const b = i * CS, dx = C[b] - x, dy = C[b + 1] - y, dz = C[b + 2] - z; if (dx * dx + dy * dy + dz * dz > r2) continue; C[b + 3] *= .1; C[b + 4] = Math.min(C[b + 4] * .1, 0); C[b + 5] *= .1; C[b + 7] *= .1; C[b + 12] = Math.max(C[b + 12], .2); }
    for (let i = 0; i < np; i++) { const b = i * ST, dx = P[b] - x, dy = P[b + 1] - y, dz = P[b + 2] - z; if (dx * dx + dy * dy + dz * dz > r2) continue; P[b + 3] *= .2; P[b + 4] *= .2; P[b + 5] *= .2; } };
  // push debris (waking resting cubes) and stir smoke/dust in a ball
  F.impulse = (x, y, z, r, v) => { if (!v) return; const rr = r + .2;
    for (let i = 0; i < nc; i++) { const b = i * CS, d = Math.hypot(C[b] - x, C[b + 1] - y, C[b + 2] - z); if (d > rr) continue; const f = 1 - d / rr * .6;
      C[b + 3] += v[0] * f; C[b + 4] += v[1] * f; C[b + 5] += v[2] * f; C[b + 7] += (rnd() - .5) * 10 * f; C[b + 12] = 0; }
    for (let i = 0; i < np; i++) { const b = i * ST, d = Math.hypot(P[b] - x, P[b + 1] - y, P[b + 2] - z); if (d > rr) continue; const f = (1 - d / rr) * .5;
      P[b + 3] += v[0] * f; P[b + 4] += v[1] * f; P[b + 5] += v[2] * f; } };
  const TAU = Math.PI * 2;
  F.update = dt => {
    dt = Math.min(dt, .05); if (dt <= 0) return; const t0 = performance.now(); const wind = (K.gfx && K.gfx.env && K.gfx.env.wind) || [0, 0];
    for (let i = 0; i < np; i++) { const b = i * ST; P[b + 6] += dt; if (P[b + 6] >= P[b + 7]) { np--; if (i !== np) P.copyWithin(b, np * ST, np * ST + ST); i--; continue; }
      const k = KINDS[KL[P[b + 10]]] || KINDS.dust, dr = Math.exp(-k.drag * dt), wk = k.soft ? .9 : .6;
      P[b + 3] = P[b + 3] * dr + wind[0] * (1 - dr) * wk; P[b + 4] = P[b + 4] * dr + k.g * dt; P[b + 5] = P[b + 5] * dr + wind[1] * (1 - dr) * wk;
      if (k.wob) { const a = P[b + 6], s = P[b + 11]; P[b + 3] += Math.sin(a * 2.7 + s * 20) * dt * 2 * k.wob; P[b + 5] += Math.cos(a * 2.1 + s * 9) * dt * 2 * k.wob; if (k.flat) P[b + 4] += Math.sin(a * 4.3 + s * 31) * dt * 1.4 * k.wob; else if (!k.g) P[b + 4] += Math.sin(a * 1.7 + s * 13) * dt * .6 * k.wob; }
      P[b] += P[b + 3] * dt; P[b + 1] += P[b + 4] * dt; P[b + 2] += P[b + 5] * dt;
      if ((k.g < -.2 || k.flat) && P[b + 4] < 0 && (i + frameN & 3) === 0 && solid(P[b], P[b + 1], P[b + 2])) {
        P[b + 1] = Math.floor(P[b + 1] * 4) / 4 + .27; P[b + 4] *= -.2; P[b + 3] *= .4; P[b + 5] *= .4;
        if (k.flat || k.soft) { P[b + 3] = P[b + 4] = P[b + 5] = 0; if (k.flat && P[b + 7] - P[b + 6] > 3) P[b + 6] = P[b + 7] - 3; } }   // leaves lie, then fade
    }
    for (let i = 0; i < nc; i++) { const b = i * CS; C[b + 10] -= dt; if (C[b + 10] <= 0) { nc--; if (i !== nc) C.copyWithin(b, nc * CS, nc * CS + CS); i--; continue; }
      if (C[b + 12] >= 1) {   // resting: check now and then that the floor is still there
        if ((i + frameN) % 24 === 0 && !solid(C[b], C[b + 1] - C[b + 8] * .5 - .06, C[b + 2])) C[b + 12] = 0; else continue; }
      C[b + 4] -= 9.8 * dt; const h = C[b + 8] * .5; let nx = C[b] + C[b + 3] * dt, ny = C[b + 1] + C[b + 4] * dt, nz = C[b + 2] + C[b + 5] * dt;
      if (C[b + 4] < 0 && solid(C[b], ny - h, C[b + 2])) {   // floor: bounce, then slide and roll to rest
        const fy = Math.floor((ny - h) * 4) / 4 + .25; ny = Math.max(ny, fy + h);
        if (C[b + 4] < -1.2) { C[b + 4] *= -.32; C[b + 3] *= .7; C[b + 5] *= .7; C[b + 7] = C[b + 7] * .6 + (rnd() - .5) * 3; }
        else { C[b + 4] = 0; const fr = Math.exp(-5 * dt); C[b + 3] *= fr; C[b + 5] *= fr; const sp = Math.hypot(C[b + 3], C[b + 5]);
          C[b + 7] = sp / Math.max(.05, h) * .6 * (C[b + 11] > .5 ? 1 : -1);   // rolling
          if (sp < .25) { const tgt = Math.round(C[b + 6] / TAU) * TAU; C[b + 6] += (tgt - C[b + 6]) * Math.min(1, dt * 6); C[b + 12] += dt * 2; if (Math.abs(tgt - C[b + 6]) < .02) C[b + 12] = Math.max(C[b + 12], 1); } } }
      else C[b + 12] = 0;
      if (solid(nx, ny, C[b + 2])) { C[b + 3] *= -.35; nx = C[b]; }
      if (solid(nx, ny, nz)) { C[b + 5] *= -.35; nz = C[b + 2]; }
      C[b] = nx; C[b + 1] = ny; C[b + 2] = nz; C[b + 6] += C[b + 7] * dt;
      if (ny < -200) C[b + 10] = 0;
    }
    frameN++;
    if (F.ambientOn !== false) try { ambient(dt); } catch (e) { if (!F._ambErr) { F._ambErr = 1; console.warn('fx ambient', e); } }
    F.ms = F.ms ? F.ms * .95 + (performance.now() - t0) * .05 : performance.now() - t0;
  };
  let frameN = 0;
  // ---- ambient life near the camera ----
  let cam = null, fwd = [0, 0, -1]; const AMB = { scanT: 0, near: [], srcs: null, falls: new Map() };
  const hours = () => { const e = K.gfx && K.gfx.env; return e && e.time != null ? ((e.time % 24) + 24) % 24 : 12; };
  const matSet = names => { const s = new Set(); for (const n of names) if (K.M && K.M[n] !== undefined) s.add(K.M[n]); return s; };
  let MF = null, ML = null, MP = null, MW = null;
  const buildSrcs = () => {
    const S = []; MF = matSet(['fire', 'ember']); ML = matSet(['maple', 'mapleO']); MP = matSet(['cherry', 'blossom', 'sakura']); MW = matSet(['water', 'spring']);
    for (const p of K.PL) { const n = p.n; let kind = 0;
      if (/kiln|forge|smith|chimney|kitchen|charcoal|bathhouse|kama\b/.test(n)) kind = 1; else if (/brazier|\.fire|torch|bonfire/.test(n)) kind = 2; else if (/fall|cascade/.test(n)) kind = 3;
      if (!kind) continue; let bx; try { bx = K.boxOf(p); } catch (e) { continue; }
      S.push({ k: kind, x: (bx[0] + bx[3] / 2) / 4, y: (bx[1] + bx[4]) / 4, y0: bx[1] / 4, z: (bx[2] + bx[5] / 2) / 4, w: Math.max(bx[3], bx[5]) / 4, n }); }
    for (const s of K.STEAM || []) S.push({ k: 4, x: s[0], y: s[1], z: s[2], s: s[3] || 1 });
    return S; };
  const fallBase = s => {   // lowest water in the falls box, found once the world there has loaded
    if (s.base !== undefined) return s.base; const w = K.world; if (!w || !w.get) return null;
    for (let y = Math.floor(s.y0 * 4); y < s.y * 4; y++) for (const [dx, dz] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2], [6, 0], [-6, 0], [0, 6], [0, -6]]) {
      const m = w.get(Math.floor(s.x * 4) + dx * 2, y, Math.floor(s.z * 4) + dz * 2); if (m === 255) return null; if (m && K.MATS[m] && K.MATS[m].liquid) { s.base = [s.x + dx / 2, y / 4 + .3, s.z + dz / 2]; return s.base; } }
    s.base = [s.x, s.y0 + 1, s.z]; return s.base; };
  const chance = r => rnd() < r;
  const ambient = dt => {
    if (!cam || !K.game || !K.PL) return; const g = K.game; if (g.mode === 'pause') return;
    if (!AMB.srcs) AMB.srcs = buildSrcs();
    const cx = cam[0], cy = cam[1], cz = cam[2], hr = hours(), night = hr < 5 || hr > 19.3, crowd = np > 3800 ? .25 : np > 2500 ? .6 : 1;
    AMB.scanT -= dt; if (AMB.scanT <= 0) { AMB.scanT = 1; AMB.near = AMB.srcs.filter(s => { const d = Math.hypot(s.x - cx, s.z - cz); return d < (s.k === 3 ? 260 : s.k === 1 ? 220 : 90); }); }
    for (const s of AMB.near) {
      if (s.k === 1) { if (chance(dt * 2.2 * crowd)) F.puff('smoke', s.x + (rnd() - .5) * .4, s.y + .3, s.z + (rnd() - .5) * .4, { n: 1, spread: .2, speed: .25, up: 1.1, size: 1.3, life: 7, color: [.3, .29, .28, .3] }); }
      else if (s.k === 2) { if (chance(dt * 5 * crowd)) F.puff('ember', s.x, s.y - .2, s.z, { n: 1, spread: .35, speed: .5, up: 1.6, life: 2.6 });
        if (chance(dt * 1.2 * crowd)) F.puff('smoke', s.x, s.y + .4, s.z, { n: 1, spread: .15, speed: .2, up: 1.3, size: .7, life: 4, color: [.14, .13, .12, .3] }); }
      else if (s.k === 3) { const b = fallBase(s); if (!b) continue; const d = Math.hypot(b[0] - cx, b[2] - cz), big = s.w > 12;
        const r = (big ? 18 : 8) * crowd * (d < 120 ? 1 : .4);
        if (chance(dt * r)) F.puff('spray', b[0] + (rnd() - .5) * (big ? 4 : 2), b[1], b[2] + (rnd() - .5) * (big ? 4 : 2), { n: 1, spread: big ? 1.5 : .6, speed: big ? 3 : 1.5, up: big ? 1.4 : .6, size: big ? 1.6 : .8 });
        if (d < 40 && chance(dt * r * .8)) F.puff('splash', b[0] + (rnd() - .5) * 2, b[1], b[2] + (rnd() - .5) * 2, { n: 2, spread: .4, speed: 3.5, up: 2.5 }); }
      else if (s.k === 4) { if (Math.hypot(s.x - cx, s.z - cz) < 60 && chance(dt * 1.6 * s.s * crowd)) F.puff('steam', s.x + (rnd() - .5) * 2, s.y, s.z + (rnd() - .5) * 2, { n: 1, spread: .5, speed: .2, size: .9 * s.s, life: 4 }); }
    }
    for (const b of (() => { try { return K.BEACONS || []; } catch (e) { return []; } })()) { if (!b.lit) continue; const d = Math.hypot(b.x - cx, b.z - cz); if (d > 220) continue; const fy = b.y + 5;
      if (chance(dt * 9 * crowd)) F.puff('ember', b.x, fy + .5, b.z, { n: 1, spread: .7, speed: .8, up: 2.2, life: 3.2 });
      if (chance(dt * 3 * crowd)) F.puff('smoke', b.x, fy + 1.8, b.z, { n: 1, spread: .4, speed: .3, up: 1.8, size: 1.3, life: 6, color: [.1, .095, .09, .4] }); }
    // random voxel samples around the camera: fire voxels breathe embers, maples drop leaves
    const w = K.world; if (w && w.get && crowd > .3) for (let i = 0; i < 28; i++) {
      const x = cx + (rnd() - .5) * 56, y = cy - 6 + rnd() * 22, z = cz + (rnd() - .5) * 56, vx = Math.floor(x * 4), vy = Math.floor(y * 4), vz = Math.floor(z * 4), m = w.get(vx, vy, vz);
      if (!m || m === 255) continue;
      if (MF.has(m)) { if (!w.get(vx, vy + 1, vz)) { F.puff('ember', x, y + .3, z, { n: 1, spread: .1, speed: .4, up: 1.2, life: 2 }); if (chance(.25)) F.puff('smoke', x, y + .8, z, { n: 1, spread: .1, speed: .2, size: .6, life: 3.5, color: [.12, .11, .1, .3] }); } }
      else if (ML.has(m) || MP.has(m)) { if (chance(.2) && !w.get(vx, vy - 1, vz)) { const red = K.MATS[m] && K.MATS[m].c === '#b23a22';
        F.puff(MP.has(m) ? 'petal' : 'leaf', x, y - .2, z, { n: 1, spread: 0, speed: .2, up: 0, color: MP.has(m) ? null : red ? [.62, .17, .09, 1] : [.78, .4, .13, 1] }); } }
    }
    // water: fireflies at night, mist at dawn (sampled on the water level of the land)
    const dawn = hr > 4.6 && hr < 7.6;
    if ((night || dawn) && K.ground && crowd > .3) { const eo = {}; for (let i = 0; i < 3; i++) { const x = cx + (rnd() - .5) * 50, z = cz + (rnd() - .5) * 50;
      try { K.ground(Math.floor(x * 4), Math.floor(z * 4), eo); } catch (e) { break; } if (!(eo.w > eo.h)) continue;
      if (night && chance(.25)) F.puff('firefly', x, eo.w + .4 + rnd() * 1.2, z, { n: 1, spread: 0, speed: .3, up: 0 });
      if (dawn && chance(.35)) F.puff('mist', x, eo.w + .5, z, { n: 1, spread: 1, speed: .15, up: 0 }); } }
    // dust motes floating in the sun just in front of the camera
    if (!night && hr > 6.5 && hr < 18 && chance(dt * 6 * crowd)) { const d = 2.5 + rnd() * 6, x = cx + fwd[0] * d + (rnd() - .5) * 4, y = cy + fwd[1] * d + (rnd() - .5) * 2.5, z = cz + fwd[2] * d + (rnd() - .5) * 4;
      if (!solid(x, y, z)) F.puff('mote', x, y, z, { n: 1, spread: 0, speed: .05, up: 0 }); }
  };
  // ---- GL ----
  let gl, gfx, pBuf, pVA, cBuf, cVA, cubeVB, progP, progC, progCS;
  const PV = `layout(location=0) in vec2 aQ; layout(location=1) in vec4 aP; layout(location=2) in vec4 aV; layout(location=3) in vec4 aK; layout(location=4) in vec4 aC;
uniform mat4 uVP; uniform vec3 uCamP; out vec2 vQ; out vec4 vC; out vec4 vK; out vec3 vW; out float vA;
uniform vec4 uFl[32];
void main(){ float age=aV.w; float life=aK.x; float a=clamp(age/life,0.,1.); vA=a; int k=int(aK.z);
  float sz=mix(aK.y,aK.w,sqrt(a)); vec3 p=aP.xyz; vec3 v=aV.xyz;
  float dc=length(uCamP-p); float st=uFl[k].x; float spin=uFl[k].y; float flt=uFl[k].z; float cap=uFl[k].w;
  sz=min(sz,max(dc,.05)*cap);
  vec3 f=(uCamP-p)/max(dc,.001); vec3 r=normalize(cross(vec3(0,1,0),f)); vec3 u=cross(f,r);
  vec2 q=aQ;
  float an=aP.w*6.28+age*spin*(aP.w-.5)*6.; mat2 R=mat2(cos(an),-sin(an),sin(an),cos(an)); if(st==0.&&flt==0.) q=R*q;
  vec3 w; float lv=length(v);
  if(st>0.&&lv>.4){ vec3 vd=v/lv; vec3 s=normalize(cross(vd,f)); float len=min(sz+lv*.03*st,dc*.12); w=p+s*q.x*sz+vd*(q.y*.5-.5)*len; }
  else if(flt>0.){ vec3 ax=normalize(vec3(cos(an),.3*sin(an*1.7),sin(an))); vec3 by=normalize(cross(ax,vec3(sin(an*.7),1.,cos(an*.4)))); w=p+(ax*q.x+by*q.y)*sz; }
  else w=p+(r*q.x+u*q.y)*sz;
  vQ=aQ; vK=vec4(aK.z,aP.w,a,smoothstep(.7,3.,dc)); vW=w; vC=aC; gl_Position=uVP*vec4(w,1.); }`;
  const PF = `in vec2 vQ; in vec4 vC; in vec4 vK; in vec3 vW; in float vA; uniform sampler2D uSD; uniform vec2 uRes; uniform float uNear; uniform float uFar; uniform vec4 uK[64]; uniform int uAdd; out vec4 o;
float linz(float z){ z=z*2.-1.; return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear)); }
void main(){ int k=int(vK.x); vec4 ka=uK[k*2], kb=uK[k*2+1]; float add=ka.x, glow=ka.y, soft=ka.z, lit=ka.w, flick=kb.x, ring=kb.y, flt=kb.z, mode=kb.w;
  if((add>.5)!=(uAdd==1)) discard;
  float r=length(vQ); if(r>1.) discard;
  vec3 c=vC.rgb; float a=vC.a; float vd=length(vW-uCam);
  vec3 amb=uSkyZ*.45+uSkyH*.25+uGnd*.3;
  float shape;
  if(mode>.5&&mode<1.5){ // flame: hot core, licking tongues, torn top
    vec2 q=vQ; float n=vn3(vec3(q.x*2.6+vK.y*9.,q.y*1.6-uT*4.,uT*.8+vK.y*5.)); float n2=vn3(vec3(q*4.5+vec2(vK.y*3.,-uT*6.),uT));
    float body=length(vec2(q.x*(1.25+q.y*.5),(q.y+.25)*.75)); shape=smoothstep(1.,.25,body+(n-.5)*.9+(n2-.5)*.35*(q.y+1.));
    shape*=smoothstep(.15,.55,n2+.45-q.y*.35);
    float core=smoothstep(.55,.0,body+(n-.5)*.5); c=mix(c*vec3(.9,.55,.4),vec3(1.,.82,.45),core)*(1.-vA*.6); }
  else if(soft>0.){ float n=vn3(vec3(vQ*2.2+vK.y*9.,uT*.3+vK.y*5.))*.6+vn3(vec3(vQ*5.+vK.y*3.,uT*.5))*.4; shape=smoothstep(1.,.15,r+(.5-n)*.9)*(.45+.75*n);
    // lit volume: sky and ground from around, sun through the shadow map, brighter toward the sun side, darker inside
    float sh=shadowAt(vW,vec3(0.,1.,0.),vd); float sl=dot(normalize(vec3(vQ,.6)),normalize(vec3(uL.x,uL.y,.3)));
    c=c*(amb*(.55+.45*n)+uLC*sh*(.25+.4*max(sl,0.)+.25*n))+uLant*.04*uNight;
    a*=1.-vA*vA; }
  else if(flt>0.){ shape=smoothstep(1.,.7,r); float sh=shadowAt(vW,vec3(0.,1.,0.),vd); c=c*(amb+uLC*sh*.7);
    if(mode>1.5&&mode<2.5){ float gl2=pow(max(sin(uT*7.+vK.y*60.),0.),30.); c+=uLC*sh*gl2*3.+vec3(.2,.25,.3)*gl2; } }
  else if(ring>0.){ shape=smoothstep(.6,.8,r)*smoothstep(1.,.85,r)+smoothstep(.5,.0,length(vQ-vec2(-.35,.35)))*.6; c=c*(uSkyZ+uSkyH+uLC*.4); }
  else if(mode>2.5&&mode<3.5){ shape=smoothstep(1.,.3,r); float sh=shadowAt(vW,vec3(0.,1.,0.),vd); c=mix(c*(amb+uLC*sh*.5),uSkyH*1.1+uLC*sh*.3,.45)+uLC*sh*smoothstep(.5,.0,length(vQ-vec2(.3,.4)))*.8; }
  else if(mode>4.5){ shape=smoothstep(1.,0.,r); float sh=shadowAt(vW,vec3(0.,1.,0.),vd); c=c*uLC*sh*2.2; a*=sh*.9; }
  else { shape=pow(max(1.-r,0.),1.5); if(lit>0.){ float sh=shadowAt(vW,vec3(0.,1.,0.),vd); c=c*(amb+uLC*sh*.7); } }
  if(glow>0.){ float fl=flick>0.? .65+.35*sin(uT*17.+vK.y*50.):1.; if(mode>3.5&&mode<4.5) fl=pow(.5+.5*sin(uT*2.1+vK.y*40.),3.);
    if(mode>1.5&&mode<2.5) fl*=1.+3.*pow(max(sin(uT*9.+vK.y*70.),0.),24.);
    c=c*glow*fl*(1.+(1.-vA)*.5)*mix(vec3(1.),vec3(1.,.55,.3),vA*(mode>3.5?0.:1.)); shape*=1.-vA*vA; }
  a*=shape*vK.w;
  float sd=linz(texture(uSD,gl_FragCoord.xy/uRes).r); a*=clamp((sd-vd)*(soft>0.?.6:4.),0.,1.);
  if(add<.5){ c=fogApply(c,vW,false); a=min(a,.85); }
  else { float fd=1.-exp(-vd*uFogD*.7); a*=1.-fd*.8; c=min(c,vec3(6.)); }
  o=vec4(c*a,add>.5?0.:a); }`;
  const CV = `layout(location=0) in vec3 aQ; layout(location=1) in vec3 aN; layout(location=2) in vec4 aP; layout(location=3) in vec4 aR;
uniform mat4 uVP; out vec3 vW; out vec3 vN; flat out int vM; out vec3 vL;
void main(){ float an=aR.x; vec3 ax=normalize(vec3(sin(aR.w*7.),1.,cos(aR.w*13.))); float c=cos(an),s=sin(an);
  mat3 R=mat3(c+ax.x*ax.x*(1.-c), ax.y*ax.x*(1.-c)+ax.z*s, ax.z*ax.x*(1.-c)-ax.y*s, ax.x*ax.y*(1.-c)-ax.z*s, c+ax.y*ax.y*(1.-c), ax.z*ax.y*(1.-c)+ax.x*s, ax.x*ax.z*(1.-c)+ax.y*s, ax.y*ax.z*(1.-c)-ax.x*s, c+ax.z*ax.z*(1.-c));
  float sz=aR.y; vec3 w=aP.xyz+R*(aQ*sz); vW=w; vN=R*aN; vL=aQ*sz; vM=int(aR.z); gl_Position=uVP*vec4(w,1.); }`;
  const CF = `in vec3 vW; in vec3 vN; flat in int vM; in vec3 vL; uniform sampler2D uMat; out vec4 o;
void main(){ vec4 m0=texelFetch(uMat,ivec2(vM,0),0), m1=texelFetch(uMat,ivec2(vM,1),0), m2=texelFetch(uMat,ivec2(vM,2),0);
  vec3 n=normalize(vN); vec3 c=mix(m0.rgb,m1.rgb,vn3(vL*12.+float(vM))); vec3 e=abs(vL)/max(max(abs(vL.x),abs(vL.y)),abs(vL.z)); float edge=smoothstep(.8,1.,e.x+e.y+e.z-max(e.x,max(e.y,e.z))-min(e.x,min(e.y,e.z)));
  c*=1.-.25*edge; float vd; vec3 col=shade(c,n,vW,m1.a,m2.r,.9,m2.g,0.,vd); col=fogApply(col,vW,false); o=vec4(col,1.); }`;
  const CSV = `layout(location=0) in vec3 aQ; layout(location=2) in vec4 aP; layout(location=3) in vec4 aR; uniform mat4 uVP;
void main(){ float an=aR.x; vec3 ax=normalize(vec3(sin(aR.w*7.),1.,cos(aR.w*13.))); float c=cos(an),s=sin(an);
  mat3 R=mat3(c+ax.x*ax.x*(1.-c), ax.y*ax.x*(1.-c)+ax.z*s, ax.z*ax.x*(1.-c)-ax.y*s, ax.x*ax.y*(1.-c)-ax.z*s, c+ax.y*ax.y*(1.-c), ax.z*ax.y*(1.-c)+ax.x*s, ax.x*ax.z*(1.-c)+ax.y*s, ax.y*ax.z*(1.-c)-ax.x*s, c+ax.z*ax.z*(1.-c));
  gl_Position=uVP*vec4(aP.xyz+R*(aQ*aR.y),1.); }`;
  const fl = new Float32Array(32 * 4), kf = new Float32Array(64 * 4);
  F._init = (g, G) => {
    gl = g; gfx = G; const S = G._GLSL;
    progP = G._prog('fxp', S.HEAD + PV, S.HEAD + S.COMMON + S.LIGHT + PF);
    progC = G._prog('fxc', S.HEAD + CV, S.HEAD + S.COMMON + S.LIGHT + `uniform sampler2D uMat;\n` + CF.replace('uniform sampler2D uMat;', ''));
    progCS = G._prog('fxcs', S.HEAD + CSV, S.HEAD + 'out vec4 o; void main(){ o=vec4(1.); }');
    const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    pBuf = gl.createBuffer(); pVA = gl.createVertexArray(); gl.bindVertexArray(pVA); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, pBuf); gl.bufferData(gl.ARRAY_BUFFER, MAXP * ST * 4, gl.DYNAMIC_DRAW);
    // aP = p.xyz + seed, aV = v.xyz + age, aK = life,size0,kind,size1, aC = rgba : repack on upload
    for (let i = 1; i <= 4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 64, (i - 1) * 16); gl.vertexAttribDivisor(i, 1); }
    const pos = [], nor = []; const F6 = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    for (const n of F6) { const a = n[0] ? [0, 1, 0] : [1, 0, 0], b = [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]];
      const cs = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]; for (const [u, v] of cs) { pos.push((n[0] + a[0] * u + b[0] * v) * .5, (n[1] + a[1] * u + b[1] * v) * .5, (n[2] + a[2] * u + b[2] * v) * .5); nor.push(...n); } }
    const cb = new Float32Array(36 * 6); for (let i = 0; i < 36; i++) { cb.set(pos.slice(i * 3, i * 3 + 3), i * 6); cb.set(nor.slice(i * 3, i * 3 + 3), i * 6 + 3); }
    cubeVB = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, cubeVB); gl.bufferData(gl.ARRAY_BUFFER, cb, gl.STATIC_DRAW);
    cBuf = gl.createBuffer(); cVA = gl.createVertexArray(); gl.bindVertexArray(cVA); gl.bindBuffer(gl.ARRAY_BUFFER, cubeVB);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.bindBuffer(gl.ARRAY_BUFFER, cBuf); gl.bufferData(gl.ARRAY_BUFFER, MAXC * 32, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, 0); gl.vertexAttribDivisor(2, 1); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 32, 16); gl.vertexAttribDivisor(3, 1);
    gl.bindVertexArray(null);
  };
  const pUp = new Float32Array(MAXP * 16), cUp = new Float32Array(MAXC * 8); let cFrame = -1;
  const uploadCubes = () => { if (cFrame === frameN) return; cFrame = frameN; for (let i = 0; i < nc; i++) { const b = i * CS, o = i * 8; cUp[o] = C[b]; cUp[o + 1] = C[b + 1] - Math.max(0, .8 - C[b + 10]) * C[b + 8] * .6; cUp[o + 2] = C[b + 2]; cUp[o + 3] = 0; cUp[o + 4] = C[b + 6]; cUp[o + 5] = C[b + 8] * Math.min(1, C[b + 10] * 1.25); cUp[o + 6] = C[b + 9]; cUp[o + 7] = C[b + 11]; }
    gl.bindBuffer(gl.ARRAY_BUFFER, cBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, cUp.subarray(0, nc * 8)); };
  F._shadow = m => { if (!nc) return; uploadCubes(); gl.useProgram(progCS.p); gl.uniformMatrix4fv(progCS.u.uVP, false, m); gl.bindVertexArray(cVA); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, nc); };
  F._opaque = (VP, setCommon) => { if (!nc) return; uploadCubes(); gl.useProgram(progC.p); setCommon(progC); gl.bindVertexArray(cVA); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, nc); };
  F._draw = ctx => {
    cam = ctx.cam; if (ctx.view) { const V = ctx.view; fwd = [-V[2], -V[6], -V[10]]; }
    if (!np) return;
    for (let i = 0; i < np; i++) { const b = i * ST, o = i * 16; pUp[o] = P[b]; pUp[o + 1] = P[b + 1]; pUp[o + 2] = P[b + 2]; pUp[o + 3] = P[b + 11]; pUp[o + 4] = P[b + 3]; pUp[o + 5] = P[b + 4]; pUp[o + 6] = P[b + 5]; pUp[o + 7] = P[b + 6];
      pUp[o + 8] = P[b + 7]; pUp[o + 9] = P[b + 8]; pUp[o + 10] = P[b + 10]; pUp[o + 11] = P[b + 9]; pUp[o + 12] = P[b + 12]; pUp[o + 13] = P[b + 13]; pUp[o + 14] = P[b + 14]; pUp[o + 15] = P[b + 15]; }
    gl.bindBuffer(gl.ARRAY_BUFFER, pBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, pUp.subarray(0, np * 16));
    KL.forEach((k, i) => { const d = KINDS[k]; if (i >= 32) return; fl[i * 4] = d.stretch || 0; fl[i * 4 + 1] = d.spin || 0; fl[i * 4 + 2] = d.flat || 0; fl[i * 4 + 3] = d.cap || .5;
      kf.set([d.add ? 1 : 0, d.glow || 0, d.soft || 0, d.lit || 0, d.flick || 0, d.ring || 0, d.flat || 0, d.mode || 0], i * 8); });
    const Pp = progP; gl.useProgram(Pp.p); ctx.setCommon(Pp); gl.uniform4fv(Pp.u.uFl, fl); gl.uniform4fv(Pp.u.uK, kf); gl.uniform3fv(Pp.u.uCam, ctx.cam); if (Pp.u.uCamP) gl.uniform3fv(Pp.u.uCamP, ctx.cam); gl.uniformMatrix4fv(Pp.u.uVP, false, ctx.VP);
    gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, ctx.depth); gl.uniform1i(Pp.u.uSD, 5); gl.uniform2f(Pp.u.uRes, ctx.IW, ctx.IH); gl.uniform1f(Pp.u.uNear, ctx.near); gl.uniform1f(Pp.u.uFar, ctx.far);
    gl.disable(gl.CULL_FACE); gl.bindVertexArray(pVA);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.uniform1i(Pp.u.uAdd, 0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, np);
    gl.blendFunc(gl.ONE, gl.ONE); gl.uniform1i(Pp.u.uAdd, 1); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, np);
    gl.enable(gl.CULL_FACE); gl.bindVertexArray(null);
  };
}
