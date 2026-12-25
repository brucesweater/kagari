'use strict';
/* KAGARI main: boot, loop, modes, URL flags, window.KG (page only).
   Update order: input, player, powers, brk, life, fx, world, gfx, ui. K.prof[part] = smoothed main-thread ms. */
if (K.IS_PAGE) {
  const seen = new Set();
  K.err = (tag, e) => { const msg = tag + ': ' + (e && e.stack || e && e.message || e); const k = msg.slice(0, 200); if (seen.has(k)) return; seen.add(k); console.error('[kagari] ' + msg); };
  K.prof = {};
  const prof = (name, f) => { const t = performance.now(); try { f(); } catch (e) { K.err(name, e); } const ms = performance.now() - t; K.prof[name] = (K.prof[name] || 0) * .9 + ms * .1; };
  const Q = new URLSearchParams(location.search), num = (n, d) => Q.has(n) && Q.get(n) !== '' && isFinite(+Q.get(n)) ? +Q.get(n) : d;
  K.flags = { silent: Q.get('silent') === '1', auto: Q.get('auto'), at: Q.get('at') ? Q.get('at').split(',').map(Number) : null, yaw: num('yaw', null), pitch: num('pitch', null), time: num('time', null), q: num('q', null), free: Q.get('free') === '1' };
  let lang = 'en'; try { lang = (localStorage.getItem('kagari.lang') || (navigator.language || '').startsWith('zh') && 'zh') || 'en'; } catch (e) {}
  K.game = K.game || { mode: 'title', time: K.flags.time ?? 17.6, timeRate: 1 / 60, player: null, actors: [], bodies: [], lang, stats: { broken: 0, mended: 0, felled: 0 }, quest: null, free: K.flags.free };
  K.T = (en, zh) => K.game.lang === 'zh' && zh ? zh : en;
  const has = (o, f) => o && typeof o[f] === 'function';
  const TITLE_C = [0, 0], FID0 = 'kiln';
  /* where a new game starts: the north quay of the lake front, open stone, the Great Fire Tower ahead (a little left of centre so the figure does not hide it) */
  const START = [36, 104], TOWER = [0, 0], faceYaw = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
  K.START = { p: START, yaw: faceYaw(START[0], START[1], TOWER[0], TOWER[1]) + .2 };
  /* arrival spots for travel: open ground, facing the sight (x, z, look-at x, z). Unlisted places face their K.SITES centre. */
  K.ARRIVE = { hiwa: [36, 104, 0, 0], castle: [430, -116, 430, -250], shrine: [-352, -170, -400, -300], temple: [-140, -584, -110, -650], thatch: [430, 260, 450, 370],
    yumoto: [-400, 128, -480, 140], bamboo: [200, 600, 190, 560], cedars: [-310, 650, -330, 560], volcano: [610, -500, 690, -720], harbor: [70, 820, 0, 880] };

  K.setMode = to => {
    const g = K.game, from = g.mode; if (from === to) return; g.mode = to;
    if (to === 'play' && !g.player) K.startPlay(g.fighter || FID0);
    if (to !== 'play' && document.pointerLockElement) try { document.exitPointerLock(); } catch (e) {}
    K.emit('mode', { to, from });
  };
  /* start playing as a fighter (UI calls this from the select screen) */
  K.startPlay = (fid, at) => {
    const g = K.game; fid = fid || FID0; g.fighter = fid;
    const a = at || K.flags.at || [START[0], 0, START[1]];
    if (!g.player) { const p = K.player.create(fid, [a[0], a.length > 2 && a[1] ? a[1] : 0, a[a.length > 2 ? 2 : 1]]); g.player = p; if (!(a.length > 2 && a[1])) p.needGround = true; g.actors.includes(p) || g.actors.push(p); }
    else K.player.switchFighter(fid);
    if (K.flags.yaw !== null) K.cam.yaw = K.flags.yaw; else if (!at && !K.flags.at) K.cam.yaw = K.START.yaw;
    if (K.flags.pitch !== null) K.cam.pitch = K.flags.pitch; else K.cam.pitch = -0.06;
    K.player._camInit = false;
    g.player.yaw = K.cam.yaw;
    if (g.mode !== 'play') K.setMode('play');
  };

  /* ---------- title flight ---------- */
  let titleT = 0;
  let titleY = null, titleG = 0, titleGT = 0;
  const titleCam = dt => { titleT += dt; const c = K.cam, a = titleT * .03 + 2.2, R = 190 + Math.sin(titleT * .021) * 25;
    const x = TITLE_C[0] + Math.sin(a) * R, z = TITLE_C[1] + Math.cos(a) * R;
    // clearance: look a little ahead along the path too, so the camera rises before a roof, never through it
    titleGT -= dt; if (titleGT <= 0 && K.world.groundAt) { titleGT = .25; const a2 = a + .06; titleG = Math.max(K.world.groundAt(x, z, 220), K.world.groundAt(TITLE_C[0] + Math.sin(a2) * R, TITLE_C[1] + Math.cos(a2) * R, 220)); }
    const want = Math.max(124 + Math.sin(titleT * .05) * 8, titleG + 24); titleY = titleY === null ? want : K.damp(titleY, want, want > titleY ? 2 : .6, dt);
    c.p = [x, titleY, z]; c.yaw = faceYaw(x, z, TITLE_C[0], TITLE_C[1]) + .18 + Math.sin(titleT * .04) * .06; c.pitch = Math.atan2(80 - titleY, R) * .8; c.fov = 58 * Math.PI / 180; c.roll = 0; };
  /* ---------- fighter select: the live figure on the quay, right third of the view ---------- */
  const SEL = { id: null, rig: null, gfx: null, t: 0, g: null, gT: 0, at: null, dir: null };
  const selFree = () => { if (SEL.gfx && K.gfx && K.gfx.freeMesh) try { K.gfx.freeMesh(SEL.gfx); } catch (e) {} SEL.gfx = SEL.rig = null; SEL.id = null; };
  const selBuild = id => {
    selFree(); SEL.id = id; const F = K.FIGHTERS && K.FIGHTERS[id]; if (!F || !F.rig) return;
    try { SEL.rig = F.rig(); if (K.gfx && K.gfx.mesh) SEL.gfx = K.gfx.mesh(SEL.rig.mesh()); } catch (e) { K.err('select.rig', e); SEL.rig = null; return; }
    SEL.pose = .5;   // signature pose a moment after the figure appears
  };
  K.on('select', d => { if (d && d.id && d.id !== SEL.id) selBuild(d.id); else if (d && d.id && SEL.rig) SEL.pose = .05; });
  K.on('mode', m => { if (!m) return; if (m.to === 'select') { const p = K.game.player; SEL.at = p ? [p.p[0], p.p[2]] : START.slice(); SEL.dir = p ? [-Math.sin(K.cam.yaw), -Math.cos(K.cam.yaw)] : null; SEL.g = null; SEL.t = 0; if (K.game.fighter && K.game.fighter !== SEL.id) selBuild(K.game.fighter); }
    else if (m.from === 'select') selFree(); });
  const POSE = { kiln: 'raise', stone: 'slam', kite: 'spin', tide: 'channel', bell: 'raise', mend: 'bow' };
  const selectCam = dt => {
    SEL.t += dt; const c = K.cam, at = SEL.at || START;
    SEL.gT -= dt; if (SEL.g === null || SEL.gT <= 0) { SEL.gT = .5; const gy = K.world.groundAt(at[0], at[1], (K.game.player ? K.game.player.p[1] : 90) + 6); if (gy > 0) SEL.g = gy; }
    const gy = SEL.g ?? 76.5, d = SEL.dir || (() => { const l = Math.hypot(at[0] - TOWER[0], at[1] - TOWER[1]) || 1; return [(TOWER[0] - at[0]) / l, (TOWER[1] - at[1]) / l]; })();
    const drift = Math.sin(SEL.t * .18) * .16, ca = Math.atan2(d[0], d[1]) + drift, dist = 3.5 + Math.sin(SEL.t * .11) * .25;
    const cx = at[0] + Math.sin(ca) * dist, cz = at[1] + Math.cos(ca) * dist;
    c.p = [cx, gy + 1.3 + Math.sin(SEL.t * .23) * .06, cz]; c.yaw = faceYaw(cx, cz, at[0], at[1]) + .27; c.pitch = -.03; c.fov = K.damp(c.fov, 50 * Math.PI / 180, 3, dt); c.roll = 0;
    if (SEL.rig) {
      const fy = faceYaw(at[0], at[1], cx, cz) - .35;
      try {
        if (SEL.pose > 0) { SEL.pose -= dt; if (SEL.pose <= 0 && SEL.rig.play) SEL.rig.play(POSE[SEL.id] || 'cheer', { dur: 1.3 }); }
        SEL.rig.update(dt, { p: [at[0], gy, at[1]], yaw: fy, speed: 0, vy: 0, ground: true, wall: null, water: 0, fly: false, aimPitch: 0, scale: 1, mode: 'idle' });
      } catch (e) { K.err('select.anim', e); }
    }
  };
  const selectDraw = () => { if (SEL.rig && SEL.gfx && K.gfx && K.gfx.rig) try { K.gfx.rig(SEL.gfx, SEL.rig.bones, { tint: null }); } catch (e) { K.err('select.draw', e); } };

  /* ---------- one frame ---------- */
  let last = 0, acc = 0, pauseN = 0, dirty = false;
  const frame = (raw, draw = true) => {
    const dt = raw * (K.timeScale && K.game.mode === 'play' ? K.timeScale(raw) : 1);
    const g = K.game; g.time = (g.time + dt * g.timeRate * (g.mode === 'pause' ? 0 : 1)) % 24;
    const play = g.mode === 'play', p = g.player;
    if (p && p.needGround && K.world.ready) { p.p = K.world.spawnAt(p.p[0], p.p[2]); p.needGround = false; }
    prof('input', () => {});
    prof('player', () => { if (p && (play || g.mode === 'pause') && !p.needGround) K.player.update(play ? dt : 0); else if (p && p.needGround && K.flags.free) {} });
    if (play) {
      prof('powers', () => { if (has(K.powers, 'update')) K.powers.update(dt); });
      prof('brk', () => { if (has(K.brk, 'update')) K.brk.update(dt); });
      prof('life', () => { if (has(K.life, 'update')) K.life.update(dt); });
      prof('quest', () => { if (has(K.quest, 'update')) K.quest.update(dt); });
    }
    if (g.mode === 'select' && !K.flags.free) selectCam(dt);
    else if (!play && g.mode !== 'pause' && !K.flags.free) titleCam(dt);
    const paused = g.mode === 'pause'; pauseN = paused ? pauseN + 1 : 0; const idle = paused && pauseN > 3 && !dirty;   // in pause: draw a few frames, then do nothing
    if (idle) { prof('ui', () => { if (has(K.ui, 'update')) K.ui.update(dt); }); KG.ready = !!K.world.ready && (!p || !p.needGround); return; }
    dirty = false;
    if (K.flags.free && K.flags.at) { const c = K.cam; c.p = K.flags.at.slice(); if (K.flags.yaw !== null) c.yaw = K.flags.yaw; if (K.flags.pitch !== null) c.pitch = K.flags.pitch; }
    prof('fx', () => { if (has(K.fx, 'update')) K.fx.update(g.mode === 'pause' ? 0 : dt); });
    prof('world', () => K.world.update(K.cam.p, dt));
    if (draw) prof('gfx', () => {
      if (!K.gfx) return; if (K.gfx.env) { K.gfx.env.time = g.time; }
      if (p && (play || g.mode === 'pause')) K.player.draw(p);
      if (g.mode === 'select') selectDraw();
      if (has(K.gfx, 'render')) K.gfx.render(K.cam, dt);
    });
    prof('ui', () => { if (has(K.ui, 'update')) K.ui.update(dt); });
    if (K.world.ready && !K.PL) { const t0 = performance.now(); K.initWorld(); K.planMs = performance.now() - t0; }   // page copy of the plan: pads, K.free, beacons
    KG.ready = !!K.world.ready && (!p || !p.needGround);
  };
  let stepping = false;
  const tick = t => {
    if (stepping) return; const n = t || performance.now(); let dt = last ? (n - last) / 1000 : 1 / 60; last = n; dt = K.clamp(dt, 0, 1 / 15);
    try { frame(dt); } catch (e) { K.err('frame', e); }
    K.frames = (K.frames || 0) + 1;
  };
  const raf = t => { lastRaf = performance.now(); tick(t); requestAnimationFrame(raf); };
  let lastRaf = 0;
  // timer fallback: hidden tab / headless without rAF
  setInterval(() => { if (performance.now() - lastRaf > 120) tick(performance.now()); }, 33);

  const KG = window.KG = {
    ready: false, K,
    /* run the game for `seconds` in fixed 1/60 steps (renders the last one) */
    step(seconds = 1) { stepping = true; try { const n = Math.max(1, Math.round(seconds * 60)); for (let i = 0; i < n; i++) frame(1 / 60, i === n - 1 || i % 6 === 5); } catch (e) { K.err('step', e); } stepping = false; last = performance.now(); return KG.ready; },
    warp(x, y, z, yaw, pitch) { const p = K.game.player;
      if (yaw === undefined && (y === undefined || y === null) && K.SITES) {   // travel: pick the place, use its arrival spot, face the sight
        let best = null, bd = 1e9; for (const id in K.SITES) { const S = K.SITES[id], dd = Math.hypot(x - S.x, z - S.z) / (S.r || 100); if (dd < bd) { bd = dd; best = id; } }
        if (best && bd < 1.2) { const A = K.ARRIVE[best]; if (A && Math.hypot(A[0] - x, A[1] - z) < 160) { x = A[0]; z = A[1]; yaw = faceYaw(x, z, A[2], A[3]) + (best === 'hiwa' ? .2 : 0); } else yaw = faceYaw(x, z, K.SITES[best].x, K.SITES[best].z); pitch = -.06; }
        if (p) { p.yaw = yaw ?? p.yaw; K.player._camInit = false; }
      } if (p) { p.p = [x, y ?? 0, z]; p.v = [0, 0, 0]; if (y === undefined || y === null) p.needGround = true; } if (yaw !== undefined) K.cam.yaw = yaw; if (pitch !== undefined) K.cam.pitch = pitch; if (!p || K.game.free) K.cam.p = [x, y ?? 120, z]; if (K.flags.free) K.flags.at = [x, y ?? 120, z]; },
    time(h) { if (h !== undefined) K.game.time = h; return K.game.time; },
    stats() { return { world: K.world.stats, prof: K.prof, gfx: K.gfx && K.gfx.stats, mem: K.world.memory(), pool: { done: K.pool.done, ms: K.pool.ms } }; }
  };

  /* ---------- boot ---------- */
  const boot = async () => {
    const canvas = document.getElementById('gl');
    try { if (has(K.gfx, 'init')) K.gfx.init(canvas); } catch (e) { K.err('gfx.init', e); }
    const q = K.flags.q ?? ((navigator.hardwareConcurrency || 4) >= 8 ? 2 : 1);
    try { if (has(K.gfx, 'quality')) K.gfx.quality(q); } catch (e) { K.err('gfx.quality', e); }
    K.world.quality(q);
    addEventListener('resize', () => { dirty = true; try { has(K.gfx, 'resize') && K.gfx.resize(); } catch (e) { K.err('resize', e); } });
    K.player.bind(canvas);
    await K.world.init();
    try { if (has(K.ui, 'init')) K.ui.init(); } catch (e) { K.err('ui.init', e); }
    const startAudio = () => { removeEventListener('pointerdown', startAudio); removeEventListener('keydown', startAudio); if (K.flags.silent) { try { has(K.audio, 'setOn') && K.audio.setOn(false); } catch (e) {} return; } try { has(K.audio, 'init') && K.audio.init(); } catch (e) { K.err('audio.init', e); } };
    addEventListener('pointerdown', startAudio); addEventListener('keydown', startAudio);
    if (K.flags.silent) try { has(K.audio, 'setOn') && K.audio.setOn(false); } catch (e) {}
    if (K.flags.auto) K.startPlay(K.flags.auto);
    else if (K.flags.free && K.flags.at) { K.cam.p = K.flags.at.slice(); }
    K.bootAt = performance.now();
    requestAnimationFrame(raf);
  };
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', () => boot().catch(e => K.err('boot', e))); else boot().catch(e => K.err('boot', e));
}
