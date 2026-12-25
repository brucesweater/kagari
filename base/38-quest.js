'use strict';
/* KAGARI quest: the nine fire baskets (page only).
   K.quest = {update(dt), state, light(id), next(), callBoss(), onVictory(at), reset()}. Baskets start cold; stand beside one and hold G
   (or touch button 'use': K.input.btn.use) for 1 s to light it. All nine burning -> the Great Fire Tower flares, night falls, Namazu wakes
   in the crater lake. Victory -> lanterns rise over the lake, free play (K.game.unlocked), Namazu can be called again at the tower basket.
   K.game.quest = {en, zh, done, total, target:[x,y,z], hold 0..1, prompt:{en,zh}|null, stage}. Lit baskets saved in localStorage 'kagari.fires'.
   Calls K.namazu.update(dt) itself; 50-main.js calls K.quest.update. */
if (K.IS_PAGE) {
  const PI = Math.PI, TAU = PI * 2, M = K.M, KEY = 'kagari.fires'; const clamp01 = x => x < 0 ? 0 : x > 1 ? 1 : x;
  const ZH = { hiwa: '火环镇', castle: '墨城', shrine: '千门社', temple: '云泷寺', thatch: '茅葺谷', yumoto: '汤元', bamboo: '竹海', cedars: '神木林', volcano: '熾火山', harbor: '舟津港', kiln: '窑村' };
  const Q = K.quest = { state: { lit: [], stage: 'light', wins: 0 }, list: null };
  const store = { get() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }, set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} } };
  const fx = (k, x, y, z, o) => K.fx && K.fx.puff && K.fx.puff(k, x, y, z, o);
  const snd = (n, at, o = {}) => K.audio && K.audio.play && K.audio.play(n, Object.assign({ at }, o));
  const toast = (en, zh) => { K.emit && K.emit('toast', { en, zh }); };
  const siteName = id => { const S = K.SITES && K.SITES[id]; return { en: S && S.en ? S.en.split(',')[0] : id, zh: (S && S.zh) || ZH[id] || id }; };

  /* ---------- the baskets ---------- */
  const FIRE = new Set([M.fire, M.ember].filter(v => v !== undefined));
  const initList = () => {
    let B = null; try { B = K.BEACONS; } catch (e) { B = null; }
    if (!B || !B.length) { B = [{ id: 'hiwa', x: 0, y: 67, z: 0, r: 27, tower: true }]; for (const id in (K.SITES || {})) if (id !== 'hiwa' && B.length < 9) { const S = K.SITES[id], x = S.x + 18, z = S.z + 18; B.push({ id, x, z, y: K.landH ? K.landH(x, z) : 80, r: 6, fake: true }); } }
    Q.list = B.slice(0, 9).map(b => ({ id: b.id, x: b.x, y: b.y, z: b.z, tower: !!b.tower, fake: !!b.fake, fireY: b.y + (b.tower ? 40 : 5.4), cells: null, cold: false, beam: 0 }));
    const saved = store.get(); if (saved && Array.isArray(saved.lit)) Q.state.lit = saved.lit.filter(id => Q.list.some(b => b.id === id)); if (saved && saved.wins) Q.state.wins = saved.wins;
    if (Q.state.wins) { Q.state.stage = 'free'; K.game.unlocked = true; }
    for (const b of Q.list) douse(b);
  };
  // find the fire cells of a basket in the world and turn them to cold charcoal (kept so they can be lit again)
  const region = b => b.tower ? { x0: -7, x1: 7, z0: -7, z1: 7, y0: b.y + 12, y1: b.y + 75 } : { x0: b.x - 3, x1: b.x + 3, z0: b.z - 3, z1: b.z + 3, y0: b.y + 2, y1: b.y + 9 };
  const douse = b => {
    const W = K.world; if (!W || !W.need || !W.get || !W.set || b.fake) return; const r = region(b), vx0 = Math.floor(r.x0 * 4), vx1 = Math.floor(r.x1 * 4), vz0 = Math.floor(r.z0 * 4), vz1 = Math.floor(r.z1 * 4);
    let p; try { p = W.need(vx0, vz0, vx1, vz1); } catch (e) { return; }
    Promise.resolve(p).then(() => {
      const cells = []; let top = -1e9;
      for (let vy = Math.floor(r.y0 * 4); vy <= Math.floor(r.y1 * 4); vy++) for (let vz = vz0; vz <= vz1; vz++) for (let vx = vx0; vx <= vx1; vx++) { const m = W.get(vx, vy, vz); if (FIRE.has(m)) { cells.push([vx, vy, vz, m]); if (vy > top) top = vy; } }
      b.cells = cells; if (cells.length) b.fireY = top / 4 + .5;
      if (!Q.state.lit.includes(b.id)) { for (const c of cells) W.set(c[0], c[1], c[2], M.charcoal); b.cold = true; }
    }).catch(() => {});
  };
  const kindle = b => { const W = K.world; if (!W || !W.set) return;
    if (b.cells && b.cells.length) { for (const c of b.cells) W.set(c[0], c[1], c[2], c[3]); }
    else { const vx = Math.floor(b.x * 4), vz = Math.floor(b.z * 4), vy = Math.floor(b.fireY * 4); for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (let dy = 0; dy < 2; dy++) if (!W.get(vx + dx, vy + dy, vz + dz)) W.set(vx + dx, vy + dy, vz + dz, M.fire); }
    b.cold = false; };

  /* ---------- lighting ---------- */
  const lit = id => Q.state.lit.includes(id);
  const save = () => store.set({ lit: Q.state.lit, wins: Q.state.wins });
  let heal = null, flareT = 0, nightT = 0, wakeT = 0, lanterns = [], lantMesh = null, beamM = new Float32Array(16);
  Q.light = (id, quiet) => {
    if (!Q.list) initList(); const b = Q.list.find(q => q.id === id); if (!b || lit(id)) return false;
    Q.state.lit.push(id); kindle(b); save(); b.beam = 7; b.burst = 3;
    const n = Q.state.lit.length, nm = siteName(id);
    if (!quiet) { toast(nm.en + ' fire lit (' + n + '/9)', nm.zh + '篝火已点燃（' + n + '/9）'); snd('bell', [b.x, b.fireY, b.z], { vol: 1 }); snd('fireWhoosh', [b.x, b.fireY, b.z], {}); }
    fx('fire', b.x, b.fireY, b.z, { n: 60, spread: 1.2, speed: 4, up: 4, size: 1.6 }); fx('spark', b.x, b.fireY, b.z, { n: 80, spread: .8, speed: 9, up: 7 });
    const p = K.game && K.game.player; if (p && !p.dead) { const add = (p.hpMax || 100) * .4; p.hp = Math.min(p.hpMax || 100, (p.hp || 0) + add); p.ki = p.kiMax || p.ki; K.emit && K.emit('heal', { a: p, amount: add }); }
    // the Moth Clan sometimes answers the light with a small raid
    if (n < 9 && K.life && K.life.spawnRaid && (n === 2 || n === 4 || n === 6 || n === 8 || (n === 5 && Math.random() < .5))) { setTimeout(() => { try { const a = Math.random() * TAU; K.life.spawnRaid(b.x + Math.cos(a) * 30, b.z + Math.sin(a) * 30, 2 + (n >> 1)); toast('Moth Clan raiders saw the fire!', '蛾众看见了火光！'); } catch (e) {} }, 3500); }
    K.emit && K.emit('quest', { lit: id, n, total: 9 });
    if (n >= 9 && Q.state.stage === 'light') allNine();
    return true;
  };
  const allNine = () => { Q.state.stage = 'wake'; flareT = 9; nightT = 6; wakeT = 7; save();
    toast('All nine fires burn! The Great Fire Tower flares...', '九处篝火齐燃！大火塔烈焰冲天……'); snd('bell', [0, 100, 0], { vol: 1, rate: .7 }); };
  Q.callBoss = () => { if (!K.namazu || !K.namazu.start) return false; if (K.namazu.active) return false; const p = K.game && K.game.player, a = p ? Math.atan2(p.p[0], p.p[2]) : 0, R = 62;
    if (Q.state.stage !== 'free') Q.state.stage = 'boss'; else Q.state.rematch = true; K.namazu.start(Math.sin(a) * R, Math.cos(a) * R); return true; };
  Q.onVictory = at => { Q.state.wins = (Q.state.wins || 0) + 1; Q.state.stage = 'free'; Q.state.rematch = false; K.game.unlocked = true; save();
    toast('Namazu sinks back, calm. The lake lights up - Kagari is safe.', '鯰平静地沉回湖底，湖面亮起灯火——篝之国安宁了。'); snd('bell', at, { vol: 1 });
    K.emit && K.emit('unlock', { all: true }); K.emit && K.emit('quest', { victory: true });
    for (let i = 0; i < 140; i++) spawnLantern(i * .35); };
  Q.next = () => { if (!Q.list) initList(); const p = K.game && K.game.player, P = p ? p.p : [0, 70, 0]; let best = null, bd = 1e9;
    for (const b of Q.list) { if (lit(b.id)) continue; const d = Math.hypot(b.x - P[0], b.z - P[2]); if (d < bd) { bd = d; best = b; } } return best; };
  Q.reset = () => { Q.state = { lit: [], stage: 'light', wins: 0 }; save(); if (Q.list) for (const b of Q.list) { if (b.cells) for (const c of b.cells) K.world.set(c[0], c[1], c[2], M.charcoal); b.cold = true; } if (K.namazu && K.namazu.active) K.namazu.stop(); };

  /* ---------- lanterns over the lake ---------- */
  const spawnLantern = delay => { const a = Math.random() * TAU, r = 32 + Math.random() * 58; lanterns.push({ p: [Math.sin(a) * r, 64.2, Math.cos(a) * r], d: delay, t: 0, life: 70 + Math.random() * 50, sway: Math.random() * TAU, rise: .5 + Math.random() * .5 }); };
  const lanternMesh = () => { const v = new K.Vox(4, 5, 4); v.box(0, 1, 0, 4, 3, 4, M.lanternR || M.lanternW); v.box(1, 1, 1, 2, 3, 2, M.lanternW); v.box(0, 4, 0, 4, 1, 4, M.lacquerB || M.beam); v.box(1, 0, 1, 2, 1, 2, M.lacquerB || M.beam);
    const o = K.meshVox(v, new K.MeshOut(1 << 10), { bone: 0, ox: 510, oy: 510, oz: 510 }); return K.gfx.mesh({ o: o.o.slice(0, o.no), no: o.no, c: o.c.slice(0, o.nc), nc: o.nc }); };
  const drawLanterns = dt => {
    if (!lanterns.length || !K.gfx || !K.gfx.body) return; if (!lantMesh) { try { lantMesh = lanternMesh(); } catch (e) { lanterns = []; return; } }
    let li = 0;
    for (let i = lanterns.length - 1; i >= 0; i--) { const L = lanterns[i]; if (L.d > 0) { L.d -= dt; continue; } L.t += dt; if (L.t > L.life) { lanterns.splice(i, 1); continue; }
      L.p[1] += dt * L.rise * (L.t < 3 ? L.t / 3 : 1); L.p[0] += Math.sin(L.t * .3 + L.sway) * dt * .4 + dt * .3; L.p[2] += Math.cos(L.t * .23 + L.sway) * dt * .4;
      const s = .25 * (L.t < 1 ? L.t : L.t > L.life - 4 ? (L.life - L.t) / 4 : 1), m = beamM; m.fill(0); m[0] = m[5] = m[10] = s; m[15] = 1; for (let r = 0; r < 3; r++) m[12 + r] = L.p[r] - s * 512;
      K.gfx.body(lantMesh, m.slice(), { glow: .8 }); if (li++ < 10 && K.gfx.light) K.gfx.light(L.p[0], L.p[1], L.p[2], 1, .6, .3, 7); }
  };

  /* ---------- per frame ---------- */
  let msgT = 0;
  Q.update = dt => {
    const g = K.game; if (!g) return; if (!Q.list) { try { initList(); } catch (e) { K.err && K.err('quest.init', e); Q.list = []; } }
    const p = g.player, I = K.input || {}, hold = !!((I.keys && I.keys.has && I.keys.has('KeyG')) || (I.btn && I.btn.use)), st = Q.state;
    // basket beside the player
    let near = null; if (p && !p.dead) for (const b of Q.list) { const d = Math.hypot(b.x - p.p[0], b.z - p.p[2]), dy = p.p[1] - b.y;
      if (b.tower ? d < 18 && dy > -3 && dy < 60 : d < 5.5 && dy > -3 && dy < 8) { near = b; break; } }
    let prompt = null;
    if (near && !lit(near.id)) { prompt = { en: 'Hold G to light the fire basket', zh: '按住 G 点燃篝火' };
      if (hold) { st.hold = (st.hold || 0) + dt; if (Math.random() < .5) fx('spark', near.x, near.fireY - .5, near.z, { n: 3, speed: 2 + st.hold * 5, up: 3 }); if (st.hold >= 1) { st.hold = 0; Q.light(near.id); } } else st.hold = 0; }
    else if (near && near.tower && st.stage === 'free' && !(K.namazu && K.namazu.active)) { prompt = { en: 'Hold G to call Namazu again', zh: '按住 G 再次召唤鯰' };
      if (hold) { st.hold = (st.hold || 0) + dt; if (st.hold >= 1) { st.hold = 0; Q.callBoss(); } } else st.hold = 0; }
    else st.hold = 0;
    // effects of lit baskets: beams and spark pillars
    for (const b of Q.list) {
      if (b.burst > 0) { b.burst -= dt; fx('spark', b.x, b.fireY + 1, b.z, { n: 6, spread: .6, speed: 3, up: 14, life: 2.2 }); fx('ember', b.x, b.fireY + 1, b.z, { n: 2, speed: 2, up: 6 }); }
      if (b.beam > 0) { b.beam -= dt; const k = Math.min(1, b.beam / 2) * Math.min(1, (7 - b.beam) * 3);
        if (K.gfx && K.gfx.shape) { const m = new Float32Array(16); m[0] = m[10] = 1.4 + (1 - k) * 2; m[5] = 260; m[15] = 1; m[12] = b.x; m[13] = b.fireY; m[14] = b.z; K.gfx.shape('tube', m, [1, .7, .3, .45 * k], { kind: 'heat', t: b.beam });
          const m2 = m.slice(); m2[0] = m2[10] = .5; K.gfx.shape('tube', m2, [1, .95, .7, .8 * k], { kind: 'heat', t: b.beam }); }
        K.gfx && K.gfx.light && K.gfx.light(b.x, b.fireY + 3, b.z, 1, .7, .35, 30 * k + 8); }
      else if (lit(b.id) && K.gfx && K.gfx.light && p && Math.hypot(b.x - p.p[0], b.z - p.p[2]) < 120) K.gfx.light(b.x, b.fireY + 1, b.z, 1, .62, .3, 14);
    }
    // a soft gold pillar over the next cold basket so it can be found from far away (fades when you are close)
    if (st.stage === 'light' && K.gfx && K.gfx.shape && p) { const nb0 = Q.next(); if (nb0) { const d = Math.hypot(nb0.x - p.p[0], nb0.z - p.p[2]), k = clamp01((d - 8) / 40) * (.75 + .25 * Math.sin(g.time * 40 + (Q.t = (Q.t || 0) + dt) * 2.4));
      if (k > .02) { const m = new Float32Array(16); m[0] = m[10] = .9 + d / 400; m[5] = 180; m[15] = 1; m[12] = nb0.x; m[13] = nb0.fireY; m[14] = nb0.z; K.gfx.shape('tube', m, [1, .78, .4, .22 * k], { kind: 'heat', t: Q.t }); }
      if (d < 60 && K.gfx.light) K.gfx.light(nb0.x, nb0.fireY + 1, nb0.z, 1, .7, .35, 6 + 3 * Math.sin(Q.t * 3));
      if (d < 14 && Math.random() < dt * 6) fx('ember', nb0.x, nb0.fireY, nb0.z, { n: 1, speed: .6, up: 1.5 }); } }
    // the tower flares, night falls, Namazu wakes
    if (flareT > 0) { flareT -= dt; const t = Q.list.find(b => b.tower) || { x: 0, z: 0, fireY: 110 };
      fx('fire', t.x + (Math.random() - .5) * 8, t.fireY + 1, t.z + (Math.random() - .5) * 8, { n: 8, spread: 2, speed: 5, up: 10, size: 3 }); fx('spark', t.x, t.fireY + 2, t.z, { n: 10, speed: 12, up: 18, life: 3 });
      K.gfx && K.gfx.light && K.gfx.light(t.x, t.fireY + 6, t.z, 1, .6, .25, 120); if (K.gfx && K.gfx.shake && flareT > 7) K.gfx.shake(.3, .3); }
    if (nightT > 0) { nightT -= dt; const want = 21.6; let d = want - g.time; if (d < -12) d += 24; if (d > 12) d -= 24; g.time = (g.time + d * Math.min(1, dt * 1.2) + 24) % 24; }
    if (wakeT > 0) { wakeT -= dt; if (wakeT <= 0) Q.callBoss(); }
    drawLanterns(dt);
    if (K.namazu && K.namazu.update) { try { K.namazu.update(dt); } catch (e) { K.err ? K.err('namazu', e) : console.error(e); } }
    // the quest line
    const n = st.lit.length, nb = Q.next(), boss = K.namazu && K.namazu.active;
    let line;
    if (boss) { const h = K.namazu.pts && K.namazu.pts[0]; line = { en: st.stage === 'free' ? 'Rematch: defeat Namazu' : 'Defeat Namazu in the crater lake', zh: st.stage === 'free' ? '再战：击败鯰' : '在火口湖击败鯰', target: h ? h.slice() : [0, 64, 0] }; }
    else if (st.stage === 'wake') line = { en: 'The lake is stirring...', zh: '湖水在翻涌……', target: [0, 64, 40] };
    else if (st.stage === 'free') line = { en: 'Kagari burns bright. Free play - call Namazu again at the Great Fire Tower', zh: '篝之国长明。自由游玩——可在大火塔再次召唤鯰', target: null };
    else if (nb) { const nm = siteName(nb.id); line = { en: 'Light the fire baskets (' + n + '/9) - next: ' + nm.en, zh: '点燃篝火（' + n + '/9）——下一处：' + nm.zh, target: [nb.x, nb.fireY, nb.z] }; }
    else line = { en: 'Light the fire baskets', zh: '点燃篝火', target: null };
    g.quest = Object.assign(g.quest || {}, line, { done: n, total: 9, hold: Math.min(1, st.hold || 0), prompt, stage: st.stage, lit: st.lit.slice() });
    if (prompt && (msgT -= dt) <= 0 && near && K.ui && !K.ui.prompt) { msgT = 0; }
  };

  // 50-main.js calls K.quest.update(dt) every play frame.
}
