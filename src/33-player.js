'use strict';
/* KAGARI player: input, controller, shoulder camera, aim (page only).
   Direction convention (shared with 16-rig.js and the renderer): forward = [sin(yaw)cos(pitch), sin(pitch), cos(yaw)cos(pitch)], yaw 0 looks +z, pitch > 0 looks up.
   K.input = {mx, mz (move -1..1, x right, z forward), dx, dy (look, pixels this frame), btn:{lmb,q,e,r,f,jump,sprint,roll,crouch}} ; touch UI writes these too.
   K.cam = {p, yaw, pitch, fov}. player.aim = {o, d, p, hit}. */
if (K.IS_PAGE) {
  K.fwd = (yaw, pitch = 0) => { const c = Math.cos(pitch); return [Math.sin(yaw) * c, Math.sin(pitch), Math.cos(yaw) * c]; };
  const I = K.input = { mx: 0, mz: 0, dx: 0, dy: 0, btn: {}, keys: new Set(), locked: false, drag: false, touch: false, sens: 0.0025 };
  const cam = K.cam = { p: [0, 120, 300], yaw: Math.PI, pitch: -0.2, fov: 62 * Math.PI / 180 };
  const SLOT = { KeyQ: 'q', KeyE: 'e', KeyR: 'r', KeyF: 'f' };
  const FIDS = ['kiln', 'stone', 'kite', 'tide', 'bell', 'mend'];
  const playing = () => K.game && K.game.mode === 'play';
  const cast = (slot, phase) => { const p = K.game && K.game.player; if (!p || !playing() || p.dead) return; if (K.powers && K.powers.cast) { try { K.powers.cast(p, slot, phase); } catch (e) { K.err && K.err('powers.cast', e); } } };
  const P = K.player = {};

  /* ---------- input ---------- */
  P.bind = canvas => {
    const PRESS = { Space: 'jump', KeyC: 'roll', ControlLeft: 'roll', ShiftLeft: 'sprint', ShiftRight: 'sprint', KeyQ: 'q', KeyE: 'e', KeyR: 'r', KeyF: 'f', KeyG: 'use' };
    const press = (name, d) => {   // every game button goes through K.input.press (41-ui) when it exists
      if (name === 'use') { I.btn.use = d; if (d) K.emit('use', { a: K.game.player }); return; }
      if (name === 'sprint') { I.btn.sprintK = d; return; }
      if (typeof I.press === 'function') { try { I.press(name, d); return; } catch (e) { K.err && K.err('input.press', e); } }
      if (['q', 'e', 'r', 'f'].includes(name)) { I.btn[name] = d; cast(name, d ? 'down' : 'up'); return; }
      if (name === 'jump') { I.btn.jump = d; if (d) I.jumpPress = true; }
      if (name === 'roll') { I.btn.roll = d; if (d) I.rollPress = true; }
    };
    P.press = press;
    const typing = e => { const t = e.target; return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable); };
    const down = e => {
      if (e.repeat || typing(e)) return; const c = e.code;
      if (c === 'Escape') { if (K.game.mode === 'play') K.setMode && K.setMode('pause'); else if (K.game.mode === 'pause') K.setMode && K.setMode('play'); return; }
      if (!playing()) return;
      I.keys.add(c);
      if (PRESS[c]) { press(PRESS[c], true); if (c === 'Space') e.preventDefault(); }
      if (/^Arrow/.test(c)) e.preventDefault();
      if (/^Digit[1-6]$/.test(c)) { const id = FIDS[+c.slice(5) - 1]; if (id) P.switchFighter(id); }
      if (c === 'KeyT') { K.game.time = (K.game.time + 1.5) % 24; }
    };
    const up = e => { const c = e.code; if (!I.keys.has(c)) return; I.keys.delete(c); if (PRESS[c]) press(PRESS[c], false); };
    const releaseAll = () => { for (const c of [...I.keys]) { I.keys.delete(c); if (PRESS[c]) press(PRESS[c], false); } I.keys.clear(); I.drag = false; I.btn.sprintK = false;
      for (const k in I.btn) if (I.btn[k]) { I.btn[k] = false; if (['lmb', 'q', 'e', 'r', 'f'].includes(k)) cast(k, 'up'); } I.mx = I.mz = 0; };
    P.releaseAll = releaseAll;
    K.on && K.on('mode', m => { if (m && m.to !== 'play') releaseAll(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });
    addEventListener('keydown', down); addEventListener('keyup', up);
    addEventListener('blur', releaseAll);
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    canvas.addEventListener('mousedown', e => {
      canvas.focus && canvas.focus();
      if (!playing()) return;
      if (!I.locked) { if (!I.lockRefused) try { const r = canvas.requestPointerLock && canvas.requestPointerLock(); if (r && r.catch) r.catch(() => { I.lockRefused = true; }); } catch (err) { I.lockRefused = true; } I.drag = true; I.lx = e.clientX; I.ly = e.clientY; }
      if (e.button === 0) { I.btn.lmb = true; cast('lmb', 'down'); }
      if (e.button === 2) I.btn.aim = true;
    });
    addEventListener('mouseup', e => { I.drag = false; if (e.button === 0 && I.btn.lmb) { I.btn.lmb = false; cast('lmb', 'up'); } if (e.button === 2) I.btn.aim = false; });
    addEventListener('mousemove', e => {
      if (I.locked) { I.dx += e.movementX; I.dy += e.movementY; }
      else if (I.drag && (e.buttons || 0) === 0) I.drag = false;
      else if (I.drag) { I.dx += e.clientX - I.lx; I.dy += e.clientY - I.ly; I.lx = e.clientX; I.ly = e.clientY; }
    });
    document.addEventListener('pointerlockerror', () => { I.lockRefused = true; });
    document.addEventListener('pointerlockchange', () => { I.locked = document.pointerLockElement === canvas; });
    canvas.addEventListener('wheel', e => { if (!playing()) return; P.zoom = K.clamp((P.zoom || 1) * (e.deltaY > 0 ? 1.08 : 0.92), .6, 1.8); }, { passive: true });
  };
  const readKeys = () => {
    if (I.touch) return; const k = I.keys;
    I.mx = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0);
    I.turn = (k.has('ArrowRight') ? 1 : 0) - (k.has('ArrowLeft') ? 1 : 0);   // arrow keys turn the view (works without pointer lock)
    I.mz = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
    I.btn.sprint = !!(I.btn.sprintK || I.btn.sprintT);
  };

  /* ---------- the player ---------- */
  P.create = (fid, at) => {
    const F = K.FIGHTERS && K.FIGHTERS[fid], hp = F && F.hp || 100;
    const p = { id: 'p1', fighter: fid, team: 0, p: at ? at.slice() : [0, 80, 120], v: [0, 0, 0], yaw: Math.PI, pitch: 0, hp, hpMax: hp, ki: 100, kiMax: 100,
      cd: { q: 0, e: 0, r: 0, f: 0, lmb: 0 }, cdMax: { q: 1, e: 1, r: 1, f: 1, lmb: .3 }, ground: false, rig: null, dead: false, r: .3, h: 1.75, step: .55,
      ys: 0, jumps: 0, wallT: 0, climbT: 0, rollT: 0, coyote: 0, mode: 'walk', glide: false, aim: { o: [0, 0, 0], d: [0, 0, 1], p: [0, 0, 0], hit: null }, speed: 0 };
    if (F && F.moves) for (const s of ['lmb', 'q', 'e', 'r', 'f']) if (F.moves[s] && F.moves[s].cd) p.cdMax[s] = F.moves[s].cd;
    P.makeRig(p); return p;
  };
  P.makeRig = p => {
    if (p.gfx && K.gfx && K.gfx.freeMesh) try { K.gfx.freeMesh(p.gfx); } catch (e) {}
    p.gfx = null; p.rig = null; p.boxFig = false;
    const F = K.FIGHTERS && K.FIGHTERS[p.fighter];
    if (F && F.rig) { try { p.rig = F.rig(); if (K.gfx && K.gfx.mesh) p.gfx = K.gfx.mesh(p.rig.mesh()); return; } catch (e) { K.err && K.err('rig', e); p.rig = null; } }
    // simple box figure (0.05 m cells): legs, body, head
    const v = new K.Vox(12, 36, 6), Mt = K.M; v.box(1, 0, 1, 4, 16, 4, Mt.indigo); v.box(7, 0, 1, 4, 16, 4, Mt.indigo); v.box(0, 16, 0, 12, 13, 6, Mt.persimmon); v.box(3, 29, 1, 6, 7, 5, Mt.hinoki); v.box(3, 33, 0, 6, 3, 6, Mt.lacquerB);
    p.boxFig = true; p.boxV = v;
    K.world.bodyMesh(v).then(m => { if (p.boxV === v && K.gfx && K.gfx.mesh) p.gfx = K.gfx.mesh(m); }).catch(e => K.err && K.err('boxfig', e));
  };
  P.switchFighter = id => {
    const p = K.game.player; if (!p || p.fighter === id || (K.FIGHTERS && !K.FIGHTERS[id] && Object.keys(K.FIGHTERS).length)) return;
    p.fighter = id; const F = K.FIGHTERS && K.FIGHTERS[id]; if (F && F.hp) { p.hpMax = F.hp; p.hp = Math.min(p.hp, F.hp); }
    P.makeRig(p); K.emit('toast', { en: (F && F.en) || id, zh: (F && F.zh) || id });
  };

  /* wall probe: normal of a wall within reach at chest height, or null */
  const probeWall = (p, reach = .45) => {
    let best = null;
    for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = p.p[0] - nx * reach, z = p.p[2] - nz * reach;
      if (K.world.solid(x, p.p[1] + 1.1, z) && K.world.solid(x, p.p[1] + .5, z)) { best = [nx, 0, nz]; break; } }
    return best;
  };
  const snd = (p, name, vol = .6, rate = 1) => { if (!K.audio || !K.audio.play) return; try { K.audio.play(name, { at: p.p, vol, rate }); } catch (e) { K.err && K.err('audio.play', e); } };
  const SURF = {};
  const surfOf = m => { if (SURF[m] !== undefined) return SURF[m]; const n = (Object.keys(K.M).find(k => K.M[k] === m) || '');
    let r = 'step_stone';
    if (/grass|moss|forest|leaf|rice|bamboo|maple|ginkgo|sakura/i.test(n)) r = 'step_grass';
    else if (/dirt|path|mud|clay|sand|gravel|rake|ash|scoria|snow|thatch/i.test(n)) r = 'step_earth';
    else if (/cedar|beam|hinoki|floor|lacquer|tatami|lattice|bark|yakisugi|shingle|wood|plank/i.test(n)) r = 'step_wood';
    return SURF[m] = r; };
  const stepName = p => { if (p.water > .08) return 'step_water'; const m = K.world.get(Math.floor(p.p[0] * 4), Math.floor((p.p[1] - .1) * 4), Math.floor(p.p[2] * 4)); return surfOf(m); };
  /* mantle: hands reach a ledge in front (top 0.5..2.1 m above the feet, room to stand on it) -> hop up onto it */
  const mantle = (p, wish, wl) => {
    if (wl < .1 || (p.mantleT || 0) > 0) return false; const W = K.world, dx = wish[0] / wl, dz = wish[2] / wl, fx = p.p[0] + dx * .55, fz = p.p[2] + dz * .55;
    if (!W.solid(fx, p.p[1] + .3, fz) && !W.solid(fx, p.p[1] + .9, fz)) return false;
    for (let h = .5; h <= 2.1; h += .25) {
      const y = p.p[1] + h; if (W.solid(fx, y, fz) || !W.solid(fx, y - .25, fz)) continue;
      if (W.solid(fx, y + .5, fz) || W.solid(fx, y + 1.2, fz) || W.solid(fx, y + 1.7, fz) || W.solid(p.p[0], y + 1.7, p.p[2])) return false;
      p.v[1] = Math.sqrt(2 * 28 * (h + .35)); p.v[0] = dx * 4.5; p.v[2] = dz * 4.5; p.mantleT = .35; p.jumps = 1; p.mode = 'climb';
      if (p.rig && p.rig.play) try { p.rig.play('climb', { dur: .3 }); } catch (e) {} snd(p, 'jump', .4, .8); return true;
    }
    return false;
  };
  const G = 28, RUN = 9, SPRINT = 16, JUMP = Math.sqrt(2 * G * 4), JUMP2 = Math.sqrt(2 * G * 3);
  P.update = (dt) => {
    const p = K.game.player; if (!p) return; readKeys();
    // look
    const sens = I.sens * (I.btn.aim ? .6 : 1);
    if (!K.game.free) { cam.yaw -= I.dx * sens + (K.game.mode === 'play' ? (I.turn || 0) * 2.4 * dt : 0); cam.pitch = K.clamp(cam.pitch - I.dy * sens, -1.35, 1.2); }
    I.dx = I.dy = 0;
    if (p.dead || K.game.mode !== 'play') { I.jumpPress = I.rollPress = false; P.camera(p, dt); return; }
    const W = K.world, F = K.FIGHTERS && K.FIGHTERS[p.fighter], spMul = F && F.speed ? K.clamp(F.speed / 6.2, .75, 1.25) : 1, jMul = F && F.jump ? K.clamp(Math.sqrt(F.jump / 9), .8, 1.2) : 1;   // fighter stats are relative (kiln = 1)
    const fwd = [Math.sin(cam.yaw), 0, Math.cos(cam.yaw)], right = [-Math.cos(cam.yaw), 0, Math.sin(cam.yaw)];
    let mx = I.mx, mz = I.mz; const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
    const wish = [fwd[0] * mz + right[0] * mx, 0, fwd[2] * mz + right[2] * mx], wl = Math.hypot(wish[0], wish[2]);
    const sprint = !!I.btn.sprint && wl > .1, swim = p.water > 1.05;
    let top = (sprint ? SPRINT : RUN) * spMul * Math.min(1, wl);
    if (swim) top = sprint ? 7 : 4.5;
    p.coyote = p.ground ? .12 : Math.max(0, p.coyote - dt);
    if (p.ground) { p.jumps = 0; p.wallT = 0; if (!p.wall) p.climbT = 0; p.glide = false; }
    // roll / dodge
    if (I.rollPress && p.rollT <= 0 && !swim) { p.rollT = .42; snd(p, 'roll', .6); const d = wl > .1 ? [wish[0] / wl, wish[2] / wl] : [Math.sin(p.yaw), Math.cos(p.yaw)]; p.rollDir = d; p.iframe = .3; if (p.rig && p.rig.play) try { p.rig.play('roll', { dur: .45 }); } catch (e) {} }
    I.rollPress = false;
    const v = p.v;
    if (p.rollT > 0) { p.rollT -= dt; const s = 13 * spMul * (0.5 + p.rollT / .42 * .6); v[0] = p.rollDir[0] * s; v[2] = p.rollDir[1] * s; }
    else {
      const acc = swim ? 10 : p.ground ? (sprint ? 50 : 70) : 14, tx = wish[0] / (wl || 1) * top, tz = wish[2] / (wl || 1) * top;
      const k = 1 - Math.exp(-acc / Math.max(top, 4) * dt);
      if (wl > .05 || p.ground || swim) { v[0] += (tx - v[0]) * k; v[2] += (tz - v[2]) * k; }
      if (!p.ground && wl < .05) { v[0] *= Math.exp(-.4 * dt); v[2] *= Math.exp(-.4 * dt); }
    }
    // facing
    const hs = Math.hypot(v[0], v[2]); p.speed = hs;
    if (I.btn.aim || I.btn.lmb) p.yaw = p.yaw + K.angDiff(p.yaw, cam.yaw) * Math.min(1, dt * 14);
    else if (hs > .5) p.yaw = p.yaw + K.angDiff(p.yaw, Math.atan2(v[0], v[2])) * Math.min(1, dt * 12);
    // wall run and wall climb (while sprinting against a wall)
    p.mode = swim ? 'swim' : p.ground ? (hs > 12 ? 'sprint' : hs > 5 ? 'run' : hs > .5 ? 'walk' : 'idle') : (v[1] > 0 ? 'jump' : 'fall');
    if ((!p.ground || (p.wall && wl > .1)) && !swim && (sprint || (!p.ground && p.v[1] > -4))) {
      const wn = p.wall || probeWall(p);
      if (wn) { const into = -(wish[0] * wn[0] + wish[2] * wn[2]) / (wl || 1);
        if (into > .75 && p.climbT < 1.4) { p.climbT += dt; v[1] = Math.max(v[1], 7); v[0] -= wn[0] * 2; v[2] -= wn[2] * 2; p.mode = 'climb'; }
        else if (into > -.2 && p.wallT < 1.3 && hs > 6) { p.wallT += dt; v[1] = Math.max(v[1], 1.2 - p.wallT * 3); v[0] -= wn[0] * 1.5 * dt * 60 * .02; v[2] -= wn[2] * 1.5 * dt * 60 * .02; p.mode = 'wallrun'; p.wallN = wn; } }
    }
    if (!swim && wl > .1 && !p.ground && v[1] < 4 && p.rollT <= 0) mantle(p, wish, wl);
    // jump / double jump / wall jump
    p.jumpBuf = Math.max(0, (p.jumpBuf || 0) - dt);
    if (I.jumpPress) {
      if (swim) v[1] = 6;
      else if (p.ground || p.coyote > 0) { v[1] = JUMP * jMul; p.ground = false; p.coyote = 0; p.jumps = 1; snd(p, 'jump', .7); }
      else if (mantle(p, wish, wl)) {}
      else if (p.mode === 'wallrun' || p.mode === 'climb') { const wn = p.wallN || p.wall || probeWall(p) || [0, 0, 0]; v[1] = JUMP2 * jMul; v[0] += wn[0] * 9; v[2] += wn[2] * 9; p.wallT = 0; p.climbT = 0; p.jumps = 1; }
      else if (p.jumps < 2) { v[1] = JUMP2 * jMul; p.jumps = 2; snd(p, 'jump', .5, 1.2); if (p.rig && p.rig.play) try { p.rig.play('roll', { dur: .35 }); } catch (e) {} }
      else p.jumpBuf = .14;   // pressed a moment too early: jump on landing
    }
    I.jumpPress = false; if (p.jumpBuf > 0 && (p.ground || p.coyote > 0) && !swim) { v[1] = JUMP * jMul; p.ground = false; p.coyote = 0; p.jumps = 1; p.jumpBuf = 0; snd(p, 'jump', .7); }
    // gravity, glide, swim
    if (swim) { v[1] += (I.btn.jump ? 8 : (p.water > 1.5 ? 3 : -1)) * dt; v[1] *= Math.exp(-3 * dt); }
    else if (!p.ground) {
      v[1] -= G * dt * (p.mode === 'wallrun' ? .25 : 1);
      p.glide = !!(p.canGlide || (K.powers && K.powers.glide && K.powers.glide(p))) && I.btn.jump && v[1] < 0;
      if (p.glide) { v[1] = Math.max(v[1], -2.5); p.mode = 'glide'; const s = Math.max(hs, 14); v[0] = K.damp(v[0], fwd[0] * s, 2, dt); v[2] = K.damp(v[2], fwd[2] * s, 2, dt); }
    } else if (p.mode !== 'climb') v[1] = Math.min(v[1], 0) - 2 * dt;
    v[1] = Math.max(v[1], -60);
    // move
    const bx = p.p[0], bz = p.p[2]; W.sweep(p, dt);
    if (p.stepped) p.ys -= p.stepped;
    if (p.ground && !p.wasGround && p.fallV < -6) { if (p.fallV < -15 && p.rig && p.rig.play) try { p.rig.play('land', { dur: .3 }); } catch (e) {} snd(p, 'land', K.clamp(-p.fallV / 25, .3, 1)); p.stepD = 0; }
    p.fallV = p.ground ? 0 : v[1]; p.wasGround = p.ground;
    if (p.ground || swim) { p.stepD = (p.stepD || 0) + Math.hypot(p.p[0] - bx, p.p[2] - bz); const stride = .65 + hs * .07; if (p.stepD > stride && hs > 1) { p.stepD = 0; snd(p, stepName(p), K.clamp(.25 + hs / 20, .25, .8), .9 + Math.random() * .2); } }
    p.ys = K.damp(p.ys, 0, 14, dt); if (Math.abs(p.ys) > 1.2) p.ys = Math.sign(p.ys) * 1.2;
    if (p.p[1] < -20) { p.p[1] = W.groundAt(p.p[0], p.p[2], 400) + 1; v[1] = 0; }
    // cooldowns
    for (const s in p.cd) p.cd[s] = Math.max(0, p.cd[s] - dt);
    p.mantleT = Math.max(0, (p.mantleT || 0) - dt); if (p.iframe > 0) p.iframe = Math.max(0, p.iframe - dt);
    p.ki = Math.min(p.kiMax, p.ki + dt * 6);
    P.camera(p, dt);
    P.aim(p);
    P.animate(p, dt);
  };

  /* ---------- shoulder camera ---------- */
  let camDist = 4.2, pivY = null, lagX = 0, lagZ = 0, shCur = .55;
  P.camera = (p, dt) => {
    if (K.game.free) return;
    const W = K.world, aim = !!I.btn.aim, sprinting = p.mode === 'sprint' || (p.speed > 11 && !p.ground);
    // pivot: feet + 1.55, height smoothed so stairs and step-ups do not jerk (fast when falling far)
    const py = p.p[1] + p.ys + 1.55; if (pivY === null || Math.abs(py - pivY) > 4) pivY = py; else pivY = K.damp(pivY, py, Math.abs(p.v[1]) > 8 ? 30 : 12, dt);
    // a little lag behind the body when sprinting, and look-ahead along the motion
    const lagK = sprinting ? .05 : .02; lagX = K.damp(lagX, -p.v[0] * lagK, 6, dt); lagZ = K.damp(lagZ, -p.v[2] * lagK, 6, dt);
    const piv = [p.p[0] + lagX, pivY, p.p[2] + lagZ], f = K.fwd(cam.yaw, cam.pitch), right = [-Math.cos(cam.yaw), 0, Math.sin(cam.yaw)];
    // narrow rooms: shorter distance when walls are close on both sides
    const side = (W.ray(piv, right, 1.2) ? 1 : 0) + (W.ray(piv, [-right[0], 0, -right[2]], 1.2) ? 1 : 0), ceil = W.ray(piv, [0, 1, 0], 1.6);
    const want = (aim ? 2.2 : sprinting ? 4.8 : 4.1) * (P.zoom || 1) * (side === 2 || ceil ? .78 : 1);
    // shoulder offset, pulled in when a wall is beside the shoulder
    let sh = aim ? .7 : .55; const sideHit = W.ray(piv, right, sh + .25); if (sideHit) sh = Math.max(0, sideHit.t - .25);
    shCur = K.damp(shCur, sh, 10, dt); if (shCur > sh) shCur = sh;
    const s0 = [piv[0] + right[0] * shCur, piv[1] + .15, piv[2] + right[2] * shCur];
    const back = [-f[0], -f[1], -f[2]];
    // three rays (centre and a little to each side) so thin posts do not flick the camera in and out
    let lim = want; for (const o of [0, .18, -.18]) { const st = [s0[0] + right[0] * o, s0[1], s0[2] + right[2] * o], hit = W.ray(st, back, want + .35); if (hit) lim = Math.min(lim, Math.max(.35, hit.t - .32)); }
    camDist = lim < camDist ? K.damp(camDist, lim, 40, dt) : K.damp(camDist, lim, 2.5, dt); if (camDist > lim + .3) camDist = lim + .3;
    let tgt = [s0[0] + back[0] * camDist, s0[1] + back[1] * camDist, s0[2] + back[2] * camDist];
    if (W.solid(tgt[0], tgt[1], tgt[2])) tgt = [s0[0] + back[0] * .3, s0[1] + back[1] * .3, s0[2] + back[2] * .3];   // last resort: never inside a wall
    if (!P._camInit) { cam.p = tgt; P._camInit = true; } else { const k = 1 - Math.exp(-(lim < camDist + .05 ? 40 : 24) * dt); cam.p = [cam.p[0] + (tgt[0] - cam.p[0]) * k, cam.p[1] + (tgt[1] - cam.p[1]) * k, cam.p[2] + (tgt[2] - cam.p[2]) * k]; }
    if (W.solid(cam.p[0], cam.p[1], cam.p[2])) cam.p = tgt;
    cam.fov = K.damp(cam.fov, (aim ? 46 : sprinting ? 70 : 62) * Math.PI / 180, 6, dt);
    // optional roll: anyone may set K.cam.rollKick (radians), it settles back to 0; wall runs lean a little
    const lean = p.mode === 'wallrun' && p.wallN ? -(p.wallN[0] * right[0] + p.wallN[2] * right[2]) * .08 : 0;
    cam.rollKick = K.damp(cam.rollKick || 0, 0, 4, dt); cam.roll = K.damp(cam.roll || 0, lean + cam.rollKick, 5, dt);
  };
  P.aim = p => {
    const d = K.fwd(cam.yaw, cam.pitch), h = K.world.ray(cam.p, d, 220);
    const o = cam.p.slice(), pt = h ? h.p : [o[0] + d[0] * 220, o[1] + d[1] * 220, o[2] + d[2] * 220];
    p.aim = { o, d, p: pt, hit: h };
  };
  /* ---------- drawing the figure ---------- */
  const mat = new Float32Array(16);
  P.animate = (p, dt) => {
    const at = [p.p[0], p.p[1] + p.ys, p.p[2]];
    if (p.rig) {
      try { p.rig.update(dt, { p: at, yaw: p.yaw, speed: p.speed, vy: p.v[1], ground: p.ground, wall: p.mode === 'wallrun' || p.mode === 'climb' ? (p.wallN || p.wall) : null, water: p.water, fly: p.glide || p.kiteT > 0, aimPitch: cam.pitch, scale: 1, mode: p.kiteT > 0 ? 'glide' : p.mode, roll: p.rollT > 0 }); } catch (e) { K.err && K.err('rig.update', e); }
    }
  };
  P.draw = p => {
    if (!p || !p.gfx || !K.gfx) return; if (K.cam && !K.game.free && Math.hypot(K.cam.p[0] - p.p[0], K.cam.p[1] - p.p[1] - 1.45, K.cam.p[2] - p.p[2]) < 1.15) return;   // camera too close: do not fill the view with the figure
    const at = [p.p[0], p.p[1] + p.ys, p.p[2]];
    try {
      if (p.rig && K.gfx.rig) K.gfx.rig(p.gfx, p.rig.bones, { tint: null });
      else if (p.boxFig && K.gfx.body) {
        const s = .05, c = Math.cos(p.yaw), sn = Math.sin(p.yaw), ox = 6, oz = 3; // local (x - ox, y, z - oz) * s rotated by yaw, then + at
        mat.fill(0); mat[0] = c * s; mat[2] = -sn * s; mat[5] = s; mat[8] = sn * s; mat[10] = c * s; mat[15] = 1;
        mat[12] = at[0] - (c * ox + sn * oz) * s; mat[13] = at[1]; mat[14] = at[2] - (-sn * ox + c * oz) * s;
        K.gfx.body(p.gfx, mat, {});
      }
    } catch (e) { K.err && K.err('player.draw', e); }
  };
}
