'use strict';
/* Powers of Tsugu, the Mender: white porcelain, fine gold thread, things moving backwards. Contract: SPEC.md section 11; helpers K.pw in 34-powers.js.
   Cooldowns/costs come from K.FIGHTERS.mend.moves (17-fighters.js) except Thread (e), kept short so swings chain roof to roof. */
if (K.IS_PAGE) {
  const V = K.v3, M = K.M, P = K.powers, Q = K.pw, R = Q.rnd, TAU = Math.PI * 2, B = () => K.brk;
  const GOLD = [1, .8, .35], WHITE = [1, .98, .93];
  const toll = (at, vol, rate) => Q.snd('bell', at, vol, rate);
  const ok3 = a => a && isFinite(a[0]) && isFinite(a[1]) && isFinite(a[2]);
  const goldLine = (a, b, w, al = 1, sag = 0) => { const pts = []; for (let i = 0; i <= 12; i++) { const k = i / 12; pts.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - Math.sin(k * Math.PI) * sag, a[2] + (b[2] - a[2]) * k, w]); } Q.ribbon(pts, [GOLD[0], GOLD[1], GOLD[2], al], { kind: 'gold', add: true }); };
  /* one porcelain shard: a white kite with a gold rim, pointing along d */
  const shard = (at, d, len, w, al = 1) => { const b = V.mad(at, d, -len * .5), f = V.mad(at, d, len * .5);
    Q.ribbon([[...b, w * .15], [...V.mad(at, d, -len * .1), w], [...f, .01]], [WHITE[0], WHITE[1], WHITE[2], al], { kind: 'smooth' });
    Q.ribbon([[...b, w * .05], [...V.mad(at, d, -len * .1), w * .25], [...f, .01]], [GOLD[0], GOLD[1], GOLD[2], al * .8], { kind: 'gold', add: true }); };

  /* ---------- LMB Gold Needle: a gold needle on a fading thread; pins foes, stitches a gold seam where it strikes ---------- */
  P.def('mend', 'lmb', { down(p) {
    p.combo = ((p.combo || 0) + 1) % 3; Q.anim(p, 'hit' + (p.combo + 1), { dur: .25 }); const from = Q.hand(p), d = Q.dirTo(p, from); Q.snd('gold_chime', from, .35, R(1.5, 1.9));
    Q.puff('gold', from, { n: 3, speed: 1.5, life: .3 }); Q.light(from, 1.5, 1.1, .4, 3);
    Q.proj({ by: p, from, v: V.mul(d, 70), r: .45, life: 1.2, tn: 14, draw(f, dt, dd) {
        Q.trail(f, .1, [GOLD[0], GOLD[1], GOLD[2], .9], 'gold', true);
        Q.ribbon([[...V.mad(f.p, dd, -.9), .015], [...V.mad(f.p, dd, -.2), .11], [...V.mad(f.p, dd, .25), .01]], [1, .92, .6, 1], { kind: 'gold', add: true }); Q.light(f.p, 1.6, 1.1, .35, 4); },
      hit(f, h, dd) { Q.puff('gold', h.p, { n: 12, speed: 4, life: .5 });
        if (h.actor) { K.hit(h.actor, 17, { by: p, push: V.mul(dd, 1.5), at: h.p }); h.actor.stun = Math.max(h.actor.stun || 0, .9); if (h.actor.v) { h.actor.v[0] *= .2; h.actor.v[2] *= .2; }
          const a = h.actor; P.add({ update() { if (this.t > .9 || a.dead) return false; const c = [a.p[0], a.p[1] + (a.h || 1.75) * .5, a.p[2]], g = Q.ground(a.p[0], a.p[2], a.p[1] + 1); goldLine(c, [a.p[0] + .4, g, a.p[2] + .3], .03, 1 - this.t); goldLine(c, [a.p[0] - .4, g, a.p[2] - .2], .03, 1 - this.t); } });
          K.slow(.35, .04); return true; }
        B().sphere(h.p[0], h.p[1], h.p[2], .55, 4.2, { by: p, debris: .9, speed: 4 }); const c = Q.cells(), e = V.mad(h.p, dd, .3); c.add(e[0], e[1], e[2], M.goldseam); B().place(c.list, { grow: 0, life: 14, by: p }); Q.light(h.p, 2.5, 1.8, .5, 5); return false; } }); } });

  /* ---------- Q Mend: broken pieces fly back with gold seams; gold threads lead from the needle hand to them ---------- */
  P.def('mend', 'q', { down(p) {
    const h = p.aim.hit, a = h && V.dist(h.p, p.p) < 75 ? h.p.slice() : V.mad(p.p, p.aim.d, 14); if (!ok3(a)) return false;
    const m0 = B().mends.length; B().mend(a[0], a[1], a[2], 11, { time: 2.6, by: p }); const n = B().mends.length - m0;
    if (n === 0) { Q.puff('gold', a, { n: 12, spread: 2 }); K.emit('toast', { en: 'Nothing is broken there', zh: '那里没有坏掉的东西' }); return false; }
    Q.anim(p, 'channel', { dur: 1.6 }); Q.snd('rebuild', a, 1); Q.snd('gold_chime', a, .8); Q.shake(.12, .3, a);
    Q.wave('ring', a, 11, 1.5, 1.1, [GOLD[0], GOLD[1], GOLD[2], .7], 'gold', { h: .25 });   // gold ring drawing inward = time running backwards
    const seeds = []; for (let i = 0; i < 7; i++) seeds.push([R(-6, 6), R(-1, 5), R(-6, 6), R(0, TAU)]);
    P.add({ update() { const T = 2.6; if (this.t > T || p.dead) return false; const k = 1 - this.t / T, s = Q.hand(p);
      if (this.t < 1.9) seeds.forEach((q, i) => { const w = this.t * 2.2 + q[3], r = k * k, e = [a[0] + q[0] * r + Math.cos(w) * .8, a[1] + q[1] * r + 1, a[2] + q[2] * r + Math.sin(w) * .8]; goldLine(s, e, .045, .85 * Math.min(1, this.t * 4), -1.2); Q.ribbon([[...e, .01], [...V.lerp(e, a, .25), .08], [...V.lerp(e, a, .4), .01]], [WHITE[0], WHITE[1], WHITE[2], .8], { kind: 'smooth' }); });
      Q.light(a, 3.5 * k + .5, 2.6 * k + .4, .9 * k, 14); if ((this.t * 20 | 0) % 2 === 0) Q.puff('gold', [a[0] + R(-4, 4), a[1] + R(0, 4), a[2] + R(-4, 4)], { n: 1, vel: [0, 1.2, 0], life: 1.2, size: .6 }); } });
    Q.after(2.6, () => { Q.puff('gold', a, { n: 18, spread: 4, speed: 2, life: 1 }); Q.snd('gold_chime', a, .6, 1.4); Q.glow([a[0], a[1] + 1, a[2]], [3, 2.2, .7], 12, .8); }); } });

  /* ---------- E Thread: grapple. Needle flies, rope goes taut, gravity swings you, auto reel-in, release boost; chain from roof to roof ---------- */
  const anchorRay = p => { const o = p.aim.o, d = p.aim.d; if (!ok3(o) || !ok3(d)) return null;
    for (const lift of [0, .1, -.1, .22, -.2, .35]) { const dd = lift ? V.norm([d[0], d[1] + lift, d[2]]) : d, h = K.world.ray(o, dd, 80); if (h && V.dist(h.p, p.p) > 3.5 && h.p[1] > p.p[1] + (lift < 0 ? 1.5 : -2)) return h; }
    return null; };
  const ropeEnd = p => [p.p[0], p.p[1] + 1.2, p.p[2]];
  P.def('mend', 'e', { cd: 1.2, cost: 8, cancel(p) { p.thread = null; }, down(p) {
    const h = anchorRay(p); if (!h) return false; const a = V.mad(h.p, h.n || [0, 1, 0], .1), L = V.dist(a, ropeEnd(p));
    p.thread = { a, l: L, L, fly: Math.min(.18, L / 260) }; Q.anim(p, 'throw', { dur: .3 }); Q.snd('whoosh', p.p, .7, 1.6);
    if (p.ground) { p.v[1] = Math.max(p.v[1], 6); p.ground = false; } Q.after(p.thread.fly, () => { if (p.thread) { Q.snd('gold_chime', a, .6, 1.3); Q.puff('gold', a, { n: 14, speed: 3, life: .5 }); Q.glow(a, [2.5, 1.8, .5], 6, .4); } }); },
    hold(p, dt) { const t = p.thread; if (!t || p.dead || p.stun > 0) return false; const c = ropeEnd(p), hand = Q.hand(p), k = Math.min(1, p.holdT / t.fly);
      goldLine(hand, V.lerp(hand, t.a, k), .06, 1, (1 - k) * 1.2); goldLine(hand, V.lerp(hand, t.a, k), .018, .7, 0); Q.light(t.a, 1.6, 1.2, .4, 5);
      if (k < 1) return; const q = V.sub(t.a, c), l = V.len(q) || 1, d = V.mul(q, 1 / l), v = p.v, I = K.input || {};
      if (l < 2.2 || p.holdT > 6) return false;
      t.L = Math.max(2, Math.min(t.L, l) - (5 + (I.mz > 0 ? 9 : 0)) * dt);                       // reel in (faster while pressing forward)
      const f = K.fwd(K.cam.yaw, 0); v[0] += f[0] * (I.mz || 0) * 9 * dt; v[2] += f[2] * (I.mz || 0) * 9 * dt;   // pump the swing
      const r = K.fwd(K.cam.yaw + Math.PI / 2, 0); v[0] += r[0] * (I.mx || 0) * 6 * dt; v[2] += r[2] * (I.mx || 0) * 6 * dt;
      v[0] += d[0] * 7 * dt; v[1] += d[1] * 7 * dt; v[2] += d[2] * 7 * dt;                             // a light constant pull keeps it lively
      if (l > t.L) { const out = V.dot(v, d); if (out < 0) { v[0] -= d[0] * out; v[1] -= d[1] * out; v[2] -= d[2] * out; } const s = Math.min(14, (l - t.L) * 10); v[0] += d[0] * s * dt * 6; v[1] += d[1] * s * dt * 6; v[2] += d[2] * s * dt * 6; }
      const sp = V.len(v); if (sp > 34) p.v = V.mul(v, 34 / sp); p.ground = false;
      if (sp > 14 && (p.holdT * 10 | 0) % 2 === 0) Q.puff('gold', c, { n: 1, life: .4, size: .4 }); },
    up(p) { const t = p.thread; if (!t) return; p.thread = null; if (p.holdT < t.fly) return;
      const v = p.v, hs = Math.hypot(v[0], v[2]); if (hs > .5) { const b = Math.min(6, 2 + hs * .2); v[0] += v[0] / hs * b; v[2] += v[2] / hs * b; }
      v[1] = Math.max(v[1] + 4, Math.min(12, v[1] + 8)); p.jumps = 1; p.ground = false; Q.puff('gold', p.p, { n: 10, speed: 2.5, life: .5 }); Q.snd('whoosh', p.p, .5, 2); } });

  /* ---------- R Porcelain Storm: the porcelain arm bursts into shards that circle you, then shoot at the crosshair, then the arm is whole ---------- */
  P.def('mend', 'r', { down(p) {
    Q.anim(p, 'spin', { dur: .7 }); Q.snd('break_glass', p.p, .6, 1.2); Q.snd('rebuild', p.p, .6, 1.6); const hand = Q.hand(p);
    Q.puff('glass', hand, { n: 26, speed: 6, life: .6 }); Q.puff('gold', hand, { n: 10, speed: 3 }); Q.glow(hand, [3, 2.8, 2.4], 6, .35); Q.shake(.15, .2, p.p);
    const N = 18, sh = []; for (let i = 0; i < N; i++) sh.push({ a: i / N * TAU, h: .5 + (i % 3) * .6 + R(-.1, .1), r: 2 + (i % 2) * .5, fired: false });
    P.add({ update(dt) { let left = 0; if (p.dead) return false; const ch = [p.p[0], p.p[1] + 1.2, p.p[2]];
      sh.forEach((s, i) => { if (s.fired) return; left++; const k = Math.min(1, this.t / .3), a = s.a + this.t * (6 + this.t * 6), r = s.r * k, q = [p.p[0] + Math.cos(a) * r, p.p[1] + s.h, p.p[2] + Math.sin(a) * r], st = V.lerp(hand, q, k);
        shard(st, [-Math.sin(a), 0, Math.cos(a)], 1.1, .36);
        if (this.t > .75 + i * .045) { s.fired = true; const d = V.norm(V.add(Q.dirTo(p, st), [R(-.04, .04), R(-.02, .04), R(-.04, .04)])); Q.snd('slice', st, .3, R(1.5, 2));
          Q.proj({ by: p, from: st, v: V.mul(d, 60), r: .5, life: 1.2, tn: 6, draw(f, dt2, dd) { shard(f.p, dd, 1.2, .38); Q.trail(f, .1, [GOLD[0], GOLD[1], GOLD[2], .7], 'gold', true); },
            hit(f, h, dd) { B().sphere(h.p[0], h.p[1], h.p[2], 1.05, 3.7, { by: p, push: V.mul(dd, 6), debris: .8, speed: 6 }); Q.puff('glass', h.p, { n: 8, speed: 5 }); Q.puff('gold', h.p, { n: 4, speed: 3 }); Q.snd('break_glass', h.p, .4, 1.3);
              if (h.actor) K.hit(h.actor, 12, { by: p, push: V.mul(dd, 4), at: h.p }); return false; } }); } });
      if (this.t < .8) Q.light(ch, 1.6, 1.5, 1.3, 6);
      if (left === 0 && !this.whole) { this.whole = true; const hd = Q.hand(p); Q.puff('gold', hd, { n: 12, speed: 1.5, life: .6 }); Q.snd('gold_chime', hd, .6, 1.2); Q.glow(hd, [2.5, 1.9, .6], 4, .5); }
      return left > 0; } }); } });

  /* ---------- F As It Was: the district around you rebuilds itself over about 6 s while gold light rises ---------- */
  P.def('mend', 'f', { down(p) {
    const a = p.p.slice(), m0 = B().mends.length; B().mend(a[0], a[1], a[2], 58, { time: 6, by: p }); const n = B().mends.length - m0;
    if (n === 0) { K.emit('toast', { en: 'Nothing here needs mending', zh: '这里没有需要修补的' }); return false; }
    Q.anim(p, 'raise', { dur: 2.4 }); Q.snd('rebuild', a, 1, .6); toll(a, .4, 1.6); p.hp = Math.min(p.hpMax, p.hp + 50); K.slow(.4, .25); Q.shake(.25, .6, a);
    Q.wave('ring', [a[0], a[1] + .3, a[2]], 58, 3, 2.2, [GOLD[0], GOLD[1], GOLD[2], .9], 'gold', { h: .4 });   // the gold tide runs inwards, towards the mender
    Q.wave('sphere', [a[0], a[1] + 1, a[2]], .5, 5, .8, [1, .9, .6, .45], 'gold');
    P.add({ update() { const T = 6.5; if (this.t > T) return false; const k = K.smooth(0, .8, this.t) * K.smooth(T, T - 1.5, this.t);
      for (let i = 0; i < 6; i++) { const an = -this.t * .6 + i * TAU / 6, pts = []; for (let j = 0; j <= 18; j++) { const h = j / 18; pts.push([a[0] + Math.cos(an + h * 4) * (3 + h * 24), a[1] + .5 + h * 22 * Math.min(1, this.t / 1.5), a[2] + Math.sin(an + h * 4) * (3 + h * 24), .12 * (1 - h) * 2.2 + .04]); } Q.ribbon(pts, [GOLD[0], GOLD[1], GOLD[2], .7 * k], { kind: 'gold', add: true }); }
      Q.light([a[0], a[1] + 4, a[2]], 4 * k, 3 * k, 1.1 * k, 40);
      Q.ribbon([[a[0], a[1], a[2], .5 * k], [a[0], a[1] + 14 * Math.min(1, this.t), a[2], .25 * k], [a[0], a[1] + 30 * Math.min(1, this.t), a[2], .02]], [1, .88, .55, .55 * k], { kind: 'gold', add: true });
      for (let i = 0; i < 4; i++) { const an = R(0, TAU), r = R(6, 50), g = [a[0] + Math.cos(an) * r, 0, a[2] + Math.sin(an) * r]; g[1] = Q.ground(g[0], g[2], a[1] + 30); if (g[1] != null && isFinite(g[1])) Q.puff('gold', g, { n: 2, spread: 1.5, vel: [0, 3, 0], life: 2.4, size: .7 }); } } }); } });
}
