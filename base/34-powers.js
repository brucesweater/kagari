'use strict';
/* Powers core: damage, casting, live effects, helpers (K.pw) shared by 35-powers-a.js and 35-powers-b.js. Page only. */
if (K.IS_PAGE) {
  const V = K.v3, rnd = Math.random, P = K.powers = { defs: {}, live: [] }, Q = K.pw = {};
  /* ---------- damage ---------- */
  K.hit = (a, amount, o = {}) => {
    if (!a || a.dead) return 0; if (a.shieldT > 0 && !o.pierce) { K.emit('blocked', { a, at: o.at || a.p }); return 0; }
    if (a.onHurt && a.onHurt(amount, o) === false) return 0;
    amount = Math.max(0, amount); a.hp -= amount;
    if (o.push && a.v) { const w = a.weight || 1; a.v[0] += o.push[0] / w; a.v[1] += o.push[1] / w; a.v[2] += o.push[2] / w; if (o.push[1] > 2) a.ground = false; }
    if (a.hp > 0 && amount > 6 && a.rig && a.rig.play && a.team === 'hero') try { a.rig.play('hurt', { dur: .3 }); } catch (e) {}
    K.emit('hurt', { a, amount, at: o.at || a.p, by: o.by });
    if (a.hp <= 0) { a.hp = 0; a.dead = true; K.emit('kill', { a, by: o.by }); if (a.onDie) a.onDie(o); }
    return amount;
  };
  /* everything living inside the ball. o {by, push:[x,y,z], blast: radial speed, team: spare this team, kind, stun} */
  K.hurt = (x, y, z, r, amount, o = {}) => {
    let n = 0; const A = K.game && K.game.actors; if (!A) return 0;
    for (const a of A.slice()) { if (a.dead || a === o.by || (o.team !== undefined && a.team === o.team)) continue; if (o.by && o.by.team === 'hero' && a.team === 'folk' && !o.folk) { if (a.onScare) a.onScare(x, y, z); continue; }
      const h = a.h || 1.75, cy = K.clamp(y, a.p[1], a.p[1] + h), dx = a.p[0] - x, dy = cy - y, dz = a.p[2] - z, d = Math.hypot(dx, dy, dz) - (a.r || .3); if (d > r) continue;
      const k = 1 - .55 * Math.max(0, d) / r; let push = o.push ? V.mul(o.push, k) : null; if (o.blast) { const l = Math.hypot(dx, dz) || 1, b = o.blast * k; push = [(push ? push[0] : 0) + dx / l * b, (push ? push[1] : 0) + b * .55, (push ? push[2] : 0) + dz / l * b]; }
      if (o.stun) a.stun = Math.max(a.stun || 0, o.stun); n++; K.hit(a, amount * k, { ...o, push, at: [x, y, z] }); }
    return n;
  };
  /* ---------- casting ---------- */
  const DEF = { lmb: [.35, 0], q: [5, 18], e: [5, 16], r: [7, 24], f: [26, 55] };
  P.def = (id, slot, h) => { (P.defs[id] = P.defs[id] || {})[slot] = h; };
  P.move = (id, slot) => { const m = K.FIGHTERS && K.FIGHTERS[id] && K.FIGHTERS[id].moves && K.FIGHTERS[id].moves[slot] || {}, h = P.defs[id] && P.defs[id][slot] || {}; return { cd: h.cd ?? m.cd ?? DEF[slot][0], cost: h.cost ?? m.cost ?? DEF[slot][1] }; };
  P.cast = (p, slot, phase = 'down') => {
    const h = P.defs[p.fighter] && P.defs[p.fighter][slot]; if (!h) return false;
    if (phase === 'up') { if (p.holding === slot) { p.holding = null; if (h.up) h.up(p); } return true; }
    if (p.dead || p.stun > 0) return false; const mv = P.move(p.fighter, slot), free = h.free && h.free(p);
    if (!free) { if ((p.cd[slot] || 0) > 0) { if (slot !== 'lmb') K.emit('denied', { slot, why: 'cd' }); return false; } if (p.ki < mv.cost) { K.emit('denied', { slot, why: 'ki' }); return false; } }
    if (slot !== 'lmb' || Math.abs(K.angDiff(p.yaw, K.cam.yaw)) > .3) p.yaw = K.cam.yaw;
    const ok = h.down ? h.down(p) : true; if (ok === false) { K.emit('denied', { slot, why: 'aim' }); return false; }   // a move may refuse (nothing to grab): no cost
    if (!free || ok === 'spend') { p.ki -= mv.cost; p.cd[slot] = mv.cd; p.cdMax[slot] = mv.cd; }
    if (h.hold || h.up) { p.holding = slot; p.holdT = 0; } K.emit('cast', { a: p, slot }); return true;
  };
  P.add = f => { f.t = 0; P.live.push(f); return f; };
  P.reset = p => { if (p.holding) P.cast(p, p.holding, 'up'); for (const s in P.defs) for (const k in P.defs[s]) if (P.defs[s][k].cancel) P.defs[s][k].cancel(p); };
  let ts = 1, tsT = 0; K.slow = (f, s) => { ts = Math.min(ts, f); tsT = Math.max(tsT, s); };
  K.timeScale = dt => { if (tsT > 0) { tsT -= dt; if (tsT <= 0) ts = 1; } return ts; };
  P.update = dt => {
    const p = K.game.player; if (p) {
      if (p.team !== 'hero') p.team = 'hero'; if (p.shieldT > 0) p.shieldT -= dt; if (p.stun > 0) p.stun -= dt; p.ki = Math.min(p.kiMax, p.ki + dt * (p.holding ? 0 : 5));
      if (p.wasFighter !== p.fighter) { if (p.wasFighter) P.reset(p); p.wasFighter = p.fighter; }
      if (p.holding) { const h = P.defs[p.fighter] && P.defs[p.fighter][p.holding]; p.holdT += dt; if (!h || p.dead || (h.hold && h.hold(p, dt) === false)) P.cast(p, p.holding, 'up'); }
      else if (K.input && K.input.btn && K.input.btn.lmb && !(p.cd.lmb > 0) && K.game.mode === 'play') P.cast(p, 'lmb', 'down');
    }
    for (let i = 0; i < P.live.length; i++) { const f = P.live[i]; f.t += dt; let keep = true; try { keep = f.update(dt); } catch (e) { K.err && K.err('power', e); keep = false; } if (keep === false) { P.live[i] = P.live[P.live.length - 1]; P.live.pop(); i--; } }
  };
  K.on('fighter', () => { const p = K.game.player; if (p) P.reset(p); });
  /* ---------- helpers ---------- */
  Q.rnd = (a, b) => a + (b - a) * rnd();
  Q.snd = (n, at, vol = 1, rate = 1) => { try { K.audio && K.audio.play && K.audio.play(n, { at, vol, rate }); } catch (e) {} };
  Q.puff = (k, p, o) => K.fx && K.fx.puff && K.fx.puff(k, p[0], p[1], p[2], o);
  Q.light = (p, r, g, b, rad) => K.gfx.light && K.gfx.light(p[0], p[1], p[2], r, g, b, rad);
  Q.shake = (s, t, at) => { const d = at && K.cam ? V.dist(at, K.cam.p) : 0; K.gfx.shake && K.gfx.shake(s / (1 + d * d / 900), t); };
  Q.anim = (p, n, o) => { if (p.rig && p.rig.play) try { p.rig.play(n, o || {}); } catch (e) {} };
  Q.hand = (p, n = 'handR') => { let s = null; try { s = p.rig && p.rig.sock && p.rig.sock(n); } catch (e) {} const f = K.fwd(p.yaw, 0); return s && isFinite(s[0]) && V.dist(s, p.p) < 5 ? [s[0], s[1], s[2]] : [p.p[0] + f[0] * .6, p.p[1] + 1.3, p.p[2] + f[2] * .6]; };
  Q.fwd = p => K.fwd(K.cam.yaw, 0);
  Q.dirTo = (p, from) => { const d = V.sub(p.aim.p, from); return V.len(d) < 1.2 || V.dot(d, p.aim.d) < 0 ? p.aim.d.slice() : V.norm(d); };
  Q.basis = d => { const r = V.norm(Math.abs(d[1]) > .99 ? [1, 0, 0] : V.cross(d, [0, 1, 0])); return [r, V.cross(r, d)]; };
  Q.ground = (x, z, y) => K.world.groundAt(x, z, y === undefined ? 400 : y);
  /* aim point no further than max metres from the player; on = drop it to the ground */
  Q.point = (p, max, on) => { let a = p.aim.p.slice(); const d = V.sub(a, p.p), l = V.len(d); if (l > max) a = V.mad(p.p, d, max / l); if (on) a[1] = Q.ground(a[0], a[2], Math.max(a[1], p.p[1]) + 5); return a; };
  Q.quatY = d => { const y = [0, 1, 0], c = V.cross(y, d), w = 1 + d[1]; return w < 1e-4 ? [1, 0, 0, 0] : K.q4.norm([c[0], c[1], c[2], w]); };     // turns +y onto d
  Q.mat = (at, s, q) => { const S = typeof s === 'number' ? [s, s, s] : s, m = K.m4.trs(at, q || [0, 0, 0, 1], 1); for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) m[c * 4 + r] *= S[c]; return m; };
  Q.shape = (kind, at, s, col, o = {}) => K.gfx.shape && K.gfx.shape(kind, Q.mat(at, s, o.q), col, o);
  Q.ribbon = (pts, col, o) => pts.length > 1 && K.gfx.ribbon && K.gfx.ribbon(pts, col, o);
  Q.trail = (f, w, col, kind, add) => Q.ribbon(f.trail.map((p, i) => [p[0], p[1], p[2], w * (i + 1) / f.trail.length]), col, { kind, add });
  Q.bolt = (a, b, jag, w, col, seed = 0) => { const n = Math.max(6, Math.min(40, V.dist(a, b) / 1.6 | 0)), pts = []; for (let i = 0; i <= n; i++) { const t = i / n, j = jag * Math.sin(Math.PI * Math.min(1, t * 1.15)); pts.push([a[0] + (b[0] - a[0]) * t + (rnd() - .5) * j, a[1] + (b[1] - a[1]) * t + (rnd() - .5) * j * .4, a[2] + (b[2] - a[2]) * t + (rnd() - .5) * j, w * (1 - t * .35)]); } Q.ribbon(pts, col, { kind: 'electric', add: true }); return pts; };
  Q.after = (s, fn) => P.add({ update() { if (this.t >= s) { fn(); return false; } } });
  /* run fn(i) n times, one every `gap` seconds */
  Q.steps = (n, gap, fn) => P.add({ i: 0, update() { while (this.i < n && this.t >= this.i * gap) fn(this.i++); return this.i < n; } });
  /* grows a shape for `dur` seconds: wave(kind, at, r0, r1, dur, rgba, shaderKind) */
  Q.wave = (kind, at, r0, r1, dur, col, sk = 'shock', o = {}) => P.add({ update() { const k = this.t / dur; if (k >= 1) return false; const e = 1 - (1 - k) ** 2, r = r0 + (r1 - r0) * e; Q.shape(kind, at, kind === 'ring' || kind === 'disc' ? [r, o.h || r, r] : r, [col[0], col[1], col[2], col[3] * (1 - k)], { kind: sk, t: this.t, q: o.q }); } });
  Q.glow = (at, rgb, rad, dur) => P.add({ update() { const k = this.t / dur; if (k >= 1) return false; const f = (1 - k) ** 2; Q.light(at, rgb[0] * f, rgb[1] * f, rgb[2] * f, rad); } });
  Q.proj = o => P.add(Object.assign({ p: o.from.slice(), v: o.v.slice(), g: 0, r: .4, life: 2, trail: [o.from.slice()], tn: 12, n: 0 }, o, { update(dt) {
    this.life -= dt; if (this.life <= 0) { if (o.end) o.end(this); return false; } this.v[1] -= this.g * dt;
    const a = this.p, s = V.len(this.v) || 1, d = V.mul(this.v, 1 / s), L = s * dt, h = K.world.ray(a, d, L + .05); let hit = h;
    for (const c of K.game.actors) { if (c === this.by || c.dead || c.team === (this.by ? this.by.team : 'hero') || (c.team === 'folk' && this.by && this.by.team === 'hero') || (this.seen && this.seen.includes(c))) continue; const H = c.h || 1.75, t = K.clamp(V.dot(V.sub([c.p[0], c.p[1] + H / 2, c.p[2]], a), d), 0, L), q = V.mad(a, d, t), cy = K.clamp(q[1], c.p[1], c.p[1] + H); if (Math.hypot(q[0] - c.p[0], q[1] - cy, q[2] - c.p[2]) < this.r + (c.r || .3) && (!hit || t < hit.t)) hit = { actor: c, p: q, t, n: V.mul(d, -1) }; }
    if (hit) { if (hit.actor) (this.seen = this.seen || []).push(hit.actor); const go = o.hit ? o.hit(this, hit, d) : false; if (!go) { this.p = hit.p.slice(); return false; } }
    this.p = V.mad(a, d, L); this.trail.push(this.p.slice()); if (this.trail.length > this.tn) this.trail.shift(); if (o.draw) o.draw(this, dt, d); } }));
  /* unique voxel list in metres */
  Q.cells = () => { const S = new Set(), list = []; return { list, add(x, y, z, m) { const a = Math.floor(x * 4), b = Math.floor(y * 4), c = Math.floor(z * 4), k = a + 60000 + (c + 60000) * 131072 + b * 17179869184; if (S.has(k)) return; S.add(k); list.push([a, b, c, m]); } }; };
  const models = {}; Q.model = (name, build, at, q, s, opt) => { let h = models[name]; if (!h) { const v = build(), o = K.meshVox(v); h = models[name] = { h: K.gfx.mesh(o), c: [v.sx / 2, v.sy / 2, v.sz / 2] }; } const m = K.m4.trs([0, 0, 0], q || [0, 0, 0, 1], s), c = K.m4.point(m, h.c); m[12] = at[0] - c[0]; m[13] = at[1] - c[1]; m[14] = at[2] - c[2]; K.gfx.body(h.h, m, opt || {}); };
  Q.blast = (at, r, power, dmg, p, o = {}) => {
    K.brk.sphere(at[0], at[1], at[2], r, power, { by: p, fire: o.fire || 0, speed: o.speed || 9, debris: o.debris ?? .7, push: o.push }); K.hurt(at[0], at[1], at[2], r * 1.45, dmg, { by: p, blast: o.blast ?? 12, kind: o.kind, stun: o.stun });
    K.brk.impulse(at[0], at[1], at[2], r * 1.8, o.impulse || [0, 5, 0]); Q.shake(K.clamp(r * .14, .1, 1), .25 + r * .06, at);
  };
}
