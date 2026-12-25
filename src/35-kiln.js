'use strict';
/* Powers of Tane, the Kilnwright. Contract: SPEC.md section 11; helpers K.pw in 34-powers.js. */
if (K.IS_PAGE) {
  const V = K.v3, M = K.M, P = K.powers, Q = K.pw, R = Q.rnd, TAU = Math.PI * 2, B = () => K.brk;
  const mix = (a, b, t) => V.lerp(a, b, t);
  /* ================= KILN - Tane ================= */
  const fireball = (at, r) => {
    Q.puff('fire', at, { n: Math.round(14 * r / 3), spread: r * .5, speed: r * 2.4, size: r * .34, life: .6 }); Q.puff('smoke', at, { n: Math.round(5 * r / 3), spread: r * .5, speed: r * .9, size: r * .35, life: 2 }); Q.puff('spark', at, { n: Math.round(26 * r / 3), spread: r * .3, speed: r * 5, life: 1.1 }); Q.puff('ember', at, { n: Math.round(22 * r / 3), spread: r * .7, speed: r * 1.8, life: 3 });
    Q.wave('sphere', at, r * .3, r * 1.5, .32, [1, .62, .25, .7], 'shock'); Q.glow(at, [9, 4, 1.2], r * 5.5, .55); };
  P.def('kiln', 'lmb', { down(p) {
    p.combo = ((p.combo || 0) + 1) % 3; Q.anim(p, 'hit' + (p.combo + 1), { dur: .3 }); const from = Q.hand(p, 'tool'), d = Q.dirTo(p, from); Q.snd('fire_burst', from, .35, 1.5);
    Q.proj({ by: p, from, v: V.add(V.mul(d, 44), [0, 1.6, 0]), g: 9, r: .45, life: 2.4, tn: 9,
      draw(f) { Q.trail(f, .34, [1, .5, .12, .95], 'fire', true); Q.shape('sphere', f.p, .17, [1, .72, .3, 1], { kind: 'heat', t: f.t }); Q.light(f.p, 3.4, 1.5, .4, 7); if (Math.random() < .5) Q.puff('ember', f.p, { n: 1, speed: .6 }); },
      hit(f, h) { const a = h.p; B().sphere(a[0], a[1], a[2], 1.05, 2.8, { by: p, fire: .5, debris: .7, speed: 6 }); B().ignite(a[0], a[1], a[2], .9); K.hurt(a[0], a[1], a[2], 1.9, 17, { by: p, blast: 4, kind: 'fire' }); Q.puff('fire', a, { n: 9, spread: .4, speed: 3, size: .4 }); Q.puff('spark', a, { n: 12, speed: 8 }); Q.glow(a, [4, 1.8, .5], 8, .35); Q.snd('break_glass', a, .5); Q.shake(.12, .12, a);
        if (h.n && !h.actor) { const c = Q.cells(), n = h.n; for (let i = 0; i < 5; i++) c.add(a[0] + n[0] * .12 + R(-.5, .5) * (1 - Math.abs(n[0])), a[1] + n[1] * .12 + R(-.5, .5) * (1 - Math.abs(n[1])), a[2] + n[2] * .12 + R(-.5, .5) * (1 - Math.abs(n[2])), M.amber); B().place(c.list, { grow: .05, life: 9, by: p }); } } }); } });
  const glaze = (x, y, z, r) => { const X = Math.floor(x * 4), Y = Math.floor(y * 4), Z = Math.floor(z * 4), E = Math.round(r * 4); for (let i = 0; i < 26; i++) { const a = X + Math.round(R(-E, E)), c = Z + Math.round(R(-E, E)); for (let b = Y + 3; b > Y - 5; b--) { const m = K.world.get(a, b, c); if (!m || K.MATS[m].liquid) continue; const n = K.MATS[m].name; if (n === 'sand' || n === 'rake' || n === 'gravel') K.world.set(a, b, c, M.glass); else if (/^(grass|moss|dirt|path|forest|mud|rice)/.test(n)) K.world.set(a, b, c, Math.random() < .12 ? M.ember : M.ash); else if (n === 'snow' || n === 'ice') K.world.set(a, b, c, 0); break; } } };
  P.def('kiln', 'q', { down(p) { Q.anim(p, 'channel', { hold: true, dur: 9 }); p.tick = 0; Q.snd('fire_burst', p.p, .9, .7); try { K.audio && K.audio.loop && K.audio.loop('breath', 'fire_loop', { at: p.p, vol: 1 }); } catch (e) {} },
    hold(p, dt) {
      p.ki -= 15 * dt; if (p.ki <= 0) return false; p.yaw = K.cam.yaw; const o = Q.hand(p, 'tool'), d = Q.dirTo(p, o), [rt, up] = Q.basis(d), h = K.world.ray(o, d, 15), L = h ? h.t : 15, w = performance.now() / 90;
      for (let i = 0; i < 3; i++) { const k = Math.sqrt(Math.random()), a = R(0, TAU), s = .2 + k * 1.3; Q.puff('fire', V.mad(V.mad(V.mad(o, d, k * L * .85 + .4), rt, Math.cos(a) * s * .4), up, Math.sin(a) * s * .4), { n: 1, vel: V.mul(d, 13 - k * 8), spread: .1, size: .22 + k * .75, life: .4, color: k < .3 ? [1, .8, .45, 1] : [1, .42, .1, 1] }); }
      Q.shape('cone', V.mad(o, d, L), [.3 + L * .26, L, .3 + L * .26], [1, .55, .18, .45], { kind: 'heat', t: p.holdT, q: Q.quatY(V.mul(d, -1)) });
      for (let j = 0; j < 3; j++) { const pts = []; for (let i = 0; i <= 9; i++) { const k = i / 9, a = w * .7 + j * 2.1 + k * 5, s = k * (.2 + L * .08); pts.push([...V.mad(V.mad(V.mad(o, d, k * L), rt, Math.cos(a) * s), up, Math.sin(a) * s), .1 + k * .7]); } Q.ribbon(pts, j ? [1, .42, .08, .55] : [1, .85, .5, .7], { kind: 'fire', add: true }); }
      if (h) { const [t1, t2] = Q.basis(h.n); for (let i = 0; i < 2; i++) { const a = R(0, TAU), tv = V.add(V.mul(t1, Math.cos(a)), V.mul(t2, Math.sin(a))); Q.puff('fire', V.mad(h.p, h.n, .3), { n: 1, vel: V.add(V.mul(tv, 7), V.mul(h.n, .8)), spread: .2, size: .5, life: .5 }); } }
      Q.light(V.mad(o, d, Math.min(4, L * .6)), 2.6, 1.1, .3, 10); if (h) Q.light(V.mad(h.p, h.n, .6), 4, 1.6, .4, 11); if (Math.random() < .12) Q.puff('smoke', V.mad(o, d, L * .95), { n: 1, size: .9, speed: 1, life: 1.8 });
      p.tick -= dt; if (p.tick <= 0) { p.tick = .09; for (const a of K.game.actors) { if (a === p || a.dead || a.team === 'folk') continue; const q = V.sub([a.p[0], a.p[1] + (a.h || 1.7) * .5, a.p[2]], o), l = V.len(q); if (l < L + 2 && V.dot(q, d) > l * (a.r > 1 ? .75 : .9)) K.hit(a, 4.4, { by: p, push: V.mul(d, 1.3), kind: 'fire' }); } if (h) { K.hurt(h.p[0], h.p[1], h.p[2], 2.4, 2.5, { by: p, kind: 'fire' }); B().ignite(h.p[0], h.p[1], h.p[2], 1.5); B().sphere(h.p[0], h.p[1], h.p[2], .8, 1.5, { by: p, fire: 1, debris: .2, quiet: true }); if (h.n[1] > .5) glaze(h.p[0], h.p[1], h.p[2], 1.5); } } },
    up(p) { if (p.rig && p.rig.stop) p.rig.stop(); try { K.audio && K.audio.stopLoop && K.audio.stopLoop('breath'); } catch (e) {} } });
  P.def('kiln', 'e', { down(p) {
    Q.anim(p, 'raise', { dur: .5 }); const pitch = K.clamp(K.cam.pitch, -.45, .62), d = K.fwd(K.cam.yaw, pitch), rt = Q.basis(d)[0], c = Q.cells(), L = 30, s = [p.p[0], p.p[1] - .13, p.p[2]];
    const side = Math.sign(K.angDiff(p.yaw, K.cam.yaw) || 1), bend = t => Math.sin(Math.max(0, t) / L * Math.PI) * 2.2 * side, ctr = t => { const u = Math.max(0, t); return [s[0] + d[0] * t + rt[0] * bend(t), s[1] + d[1] * u + Math.sin(u / L * Math.PI) * 1.1, s[2] + d[2] * t + rt[2] * bend(t)]; }, edges = [[], []];
    for (let t = -1; t < L; t += .2) { const q = ctr(t), e = Math.min(1, (L - t) / 4); for (let w = -5 * e; w <= 5 * e; w += .5) { const x = q[0] + rt[0] * w * .25, z = q[2] + rt[2] * w * .25, rim = Math.abs(w) > 4 * e; c.add(x, q[1], z, rim || (Math.round(t * 5) % 10 === 0) ? M.amber : M.glass); if (rim && t > 1.2) c.add(x, q[1] + .25, z, M.amber); }
      if (t > 0 && Math.round(t * 5) % 5 === 0) for (const j of [0, 1]) edges[j].push([q[0] + rt[0] * (j ? 1.3 : -1.3) * e, q[1] + .45, q[2] + rt[2] * (j ? 1.3 : -1.3) * e, .14]); }
    P.add({ update() { const k = this.t / 3.2; if (k > 1) return false; const n = Math.min(edges[0].length, Math.ceil(edges[0].length * this.t / .55)); if (n < 2) return true; for (const E of edges) Q.ribbon(E.slice(0, n), [1, .62 - .2 * k, .2, .8 * (1 - k)], { kind: 'gold', add: true }); } });
    const at0 = c.list[0]; c.list.sort((a, b) => Math.hypot(a[0] - at0[0], a[1] - at0[1], a[2] - at0[2]) - Math.hypot(b[0] - at0[0], b[1] - at0[1], b[2] - at0[2])); const pl = B().place(c.list, { grow: .55, life: 16, by: p, order: 'given' }); if (pl) pl.cells = c.list;
    p.v[0] += d[0] * 8; p.v[2] += d[2] * 8; p.v[1] = Math.max(p.v[1], 2.2 + d[1] * 8); Q.snd('gold_chime', p.p, .7, .8); Q.snd('fire_burst', p.p, .5, 1.2);
    P.add({ update() { const k = this.t / .55; if (k > 1) return false; const a = V.mad(s, d, k * L); Q.puff('spark', a, { n: 5, speed: 4 }); Q.puff('fire', a, { n: 3, size: .4, speed: 1 }); Q.light(a, 5, 2.6, .9, 10); } }); } });
  const jar = () => { const v = new Vox(9, 11, 9); v.cyl(4, 0, 4, 2.4, 2, M.clay, 3.4).cyl(4, 2, 4, 3.8, 5, (x, y, z) => K.h3(x, y, z) < .2 ? M.ember : M.clay).cyl(4, 7, 4, 3, 2, M.clay, 2).cyl(4, 9, 4, 2.6, 1, M.rope); v.set(4, 10, 4, M.fire); return v; };
  /* Firing Jar: the thrown jar lands, swells into a tall clay jar round the target, glows from within, cracks with light, then blows */
  const sealJar = (p, at, foe) => {
    const g = Q.ground(at[0], at[2], at[1] + 2), cx = at[0], cz = at[2], R0 = foe ? 1.7 : 3.1, H = foe ? 4.2 : 7, c = Q.cells(), cracks = [];
    const prof = h => { const k = h / H; return R0 * (k < .55 ? .72 + .28 * Math.sin(k / .55 * Math.PI / 2) : k < .86 ? 1 - .58 * Math.sin((k - .55) / .31 * Math.PI / 2) : .42 + (k > .95 ? .1 : 0)); };
    for (let h = 0; h < H; h += .25) { const q = prof(h), n = Math.ceil(TAU * q * 4.4); for (let k = 0; k < n; k++) { const a = k / n * TAU, x = cx + Math.cos(a) * q, z = cz + Math.sin(a) * q; if (Math.hypot(x - p.p[0], z - p.p[2]) < .9 && Math.abs(g + h - p.p[1] - .8) < 1.4) continue; const band = Math.abs(h - H * .3) < .2 || Math.abs(h - H * .8) < .2; c.add(x, g + h, z, band ? M.charcoal : M.clay); } }
    for (let h = 0; h < .3; h += .25) for (let x = -R0 * .72; x <= R0 * .72; x += .25) for (let z = -R0 * .72; z <= R0 * .72; z += .25) if (x * x + z * z < (R0 * .72) ** 2) c.add(cx + x, g + h - .25, cz + z, M.clay);
    for (let j = 0; j < 6; j++) { let a = j / 6 * TAU + R(-.3, .3); const line = []; for (let h = .5; h < H - .4; h += .25) { a += R(-.05, .05); line.push([cx + Math.cos(a) * prof(h), g + h, cz + Math.sin(a) * prof(h)]); } cracks.push(line); }
    B().place(c.list, { grow: .32, life: 4, by: p }); Q.snd('stone', [cx, g, cz], .8, 1.4); Q.puff('dust', [cx, g + .3, cz], { n: 14, spread: R0, speed: 2, size: .7, life: 1.2 });
    if (foe && !foe.dead) { foe.stun = Math.max(foe.stun || 0, 1.9); if (foe.v) foe.v[0] = foe.v[2] = 0; }
    const mid = [cx, g + H * .42, cz], top = [cx, g + H + .2, cz];
    P.add({ cr: 0, update(dt) { const t = this.t;
      if (foe && !foe.dead && t < 1.45 && foe.p) { foe.p[0] += (cx - foe.p[0]) * Math.min(1, dt * 6); foe.p[2] += (cz - foe.p[2]) * Math.min(1, dt * 6); if (foe.v) foe.v[0] = foe.v[2] = 0; }
      if (t < .32) { Q.shape('ring', [cx, g + .1, cz], [R0 * (.6 + t * 1.5), .3, R0 * (.6 + t * 1.5)], [1, .7, .35, .5], { kind: 'heat', t }); return true; }
      const k = Math.min(1, (t - .32) / 1); Q.light(mid, 4 + 8 * k, 2 + 3 * k, .5 + k, R0 * 3 + 6 * k); Q.light(top, 6 * k, 3 * k, .8 * k, 8);
      if (Math.random() < .7) Q.puff('fire', top, { n: 1, vel: [0, 4 + 9 * k, 0], spread: R0 * .2, size: .5 + k, life: .5 }); if (Math.random() < .35) Q.puff('ember', top, { n: 2, vel: [0, 6, 0], spread: .4 });
      if (t > 1.05) { const s = Math.min(1, (t - 1.05) / .3); for (const L of cracks) { const n = Math.max(2, Math.ceil(L.length * s)), pts = []; for (let i = 0; i < n; i++) { const q = L[i], o = V.norm([q[0] - cx, 0, q[2] - cz]); pts.push([q[0] + o[0] * .16, q[1], q[2] + o[2] * .16, .22 + .1 * Math.sin(i * 1.7)]); } Q.ribbon(pts, [1, .86, .55, 1], { kind: 'electric', add: true }); }
        if (!this.cr) { this.cr = 1; Q.snd('break_glass', mid, .9, .6); Q.shake(.18, .3, mid); for (const L of cracks) for (let i = 0; i < L.length; i += 2) { const q = L[i]; const X = Math.floor(q[0] * 4), Y = Math.floor(q[1] * 4), Z = Math.floor(q[2] * 4), m = K.world.get(X, Y, Z); if (m === M.clay || m === M.charcoal) K.world.set(X, Y, Z, M.ember); } } }
      if (t > 1.42) { K.slow(.12, .08); const r = foe ? 3.6 : 5.4; Q.blast(mid, r, 6.8, 72, p, { fire: .9, speed: 17, blast: 17, impulse: [0, 10, 0], kind: 'fire' }); B().sphere(top[0], top[1] - 1, top[2], R0 * 1.1, 4, { by: p, fire: .6, debris: .8, speed: 14 });
        B().ignite(mid[0], mid[1], mid[2], r * .8); fireball(mid, r * .9); Q.wave('ring', [cx, g + .3, cz], 1, r * 2.6, .5, [1, .75, .45, .6], 'shock'); Q.wave('sphere', mid, R0, r * 1.3, .22, [1, .95, .8, .9], 'heat'); Q.snd('jar', mid, 1); Q.snd('fire_burst', mid, 1, .7);
        Q.puff('dust', [cx, g + .5, cz], { n: 7, spread: r * .8, speed: 4, size: .8, life: 1.6 }); return false; }
      return true; } });
  };
  P.def('kiln', 'r', { down(p) {
    Q.anim(p, 'throw', { dur: .5 }); Q.snd('whoosh', p.p, .8, .8); Q.after(.16, () => { if (p.dead) return; const from = Q.hand(p), d = Q.dirTo(p, from), dist = K.clamp(V.dist(p.aim.p, from), 4, 60), sp = K.clamp(dist * .9, 14, 34), T = dist / sp;
      Q.proj({ by: p, from, v: V.add(V.mul(d, sp), [0, 7 * T, 0]), g: 14, r: .4, life: 3.2, tn: 10,
        draw(f, dt) { Q.model('jar', jar, f.p, K.q4.euler(f.t * 7, f.t * 3, 0), .06, { glow: .35 }); Q.trail(f, .2, [1, .6, .2, .7], 'fire', true); Q.light(f.p, 2.6, 1.2, .3, 7); },
        hit(f, h) { const foe = h.actor && !h.actor.dead ? h.actor : null; let at = foe ? foe.p.slice() : h.p.slice(); if (!foe && h.n && h.n[1] < .5) at = V.mad(at, [-h.n[0], 0, -h.n[2]], 2.2); sealJar(p, at, foe); },
        end(f) { sealJar(p, f.p, null); } }); }); } });
  P.def('kiln', 'f', { down(p) {
    Q.anim(p, 'slam', { dur: .8 }); const d = Q.fwd(p), s = p.p.slice(); let y = p.p[1]; Q.snd('quake', s, 1); Q.shake(.5, 1.6, s);
    Q.steps(8, .2, i => { const r = 1.7 + i * .16, x = s[0] + d[0] * (4 + i * 4.3), z = s[2] + d[2] * (4 + i * 4.3); y = Q.ground(x, z, y + 9); const c = Q.cells(), at = [x, y, z], last = i === 7;
      Q.blast([x, y + 1, z], r + .6, 6.4, 46, p, { fire: .6, speed: 13, debris: .4, impulse: [0, 13, 0], kind: 'fire' }); const g = Q.ground(x, z, y + 1.2);
      for (let h = 0; h < r * 1.5; h += .25) { const q = r * Math.sqrt(Math.max(0, 1 - (h / (r * 1.5)) ** 2)), n = Math.ceil(q * 30); for (let k = 0; k < n; k++) { const a = k / n * TAU, ca = Math.cos(a), sa = Math.sin(a), front = (ca * d[2] - sa * d[0]); if (h < 1.1 && Math.abs(Math.abs(front) - 1) < .06) continue; for (const w of [0, .25]) c.add(x + ca * (q - w), g + h, z + sa * (q - w), K.h3(k, h * 4, i) < .16 ? M.ember : K.h3(k >> 2, h * 4, i) < .4 ? M.ishiD : M.clay); } }
      if (last) for (let h = r; h < r + 7; h += .25) for (let k = 0; k < 20; k++) { const a = k / 20 * TAU; c.add(x + Math.cos(a) * .8, g + h, z + Math.sin(a) * .8, h > r + 6.4 ? M.ember : M.clay); }
      B().place(c.list, { grow: .16, life: 13, by: p }); fireball([x, g + 1.2, z], r * 1.15); Q.snd('fire_burst', at, .8, .7 + i * .04);
      P.add({ n: 0, update(dt) { if (this.t > 4.6) return false; const top = [x, g + r * 1.4 + (last ? 7 : 0), z], k = this.t < 3.8 ? 1 : (4.6 - this.t) / .8; if (last || Math.random() < .5) Q.puff('fire', top, { n: last ? 2 : 1, vel: [0, (last ? 19 : 8) * k, 0], spread: last ? .5 : .3, size: last ? 1.1 : .6, life: last ? .8 : .5 }); if (Math.random() < (last ? .1 : .03)) Q.puff('smoke', [top[0], top[1] + 3, top[2]], { n: 1, size: 1.2, life: 2.5 }); if (Math.random() < .4) Q.puff('ember', top, { n: 2, vel: [0, 7, 0], spread: 1 }); Q.light([x, g + 2, z], 5 * k, 2.1 * k, .5 * k, 14); if ((this.n -= dt) <= 0) { this.n = .5; B().ignite(x + R(-3, 3), g + R(.5, 3), z + R(-3, 3), 1.4); K.hurt(x, g + 2, z, r + 2, 9, { by: p, kind: 'fire' }); } } }); }); } });
}
