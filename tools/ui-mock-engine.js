/* fake engine for tools/ui-mock.html: painted dusk scene, K.world/K.cam/K.game/K.input/K.setMode/K.startPlay/KG */
{
  const Q = new URLSearchParams(location.search), screen = Q.get('screen') || 'title';
  K.flags = { silent: true, q: 2 }; K.err = (t, e) => console.error(t, e && e.stack || e);
  try { K.initLand && K.initLand(); } catch (e) { console.error('initLand', e); }
  K.world = { progress: screen === 'load' ? .46 : 0, ready: false, quality() {}, get: () => 0 };
  K.cam = { p: [60, 110, 260], yaw: Math.PI * 1.1, pitch: -.1, fov: 1.08 };
  K.game = { mode: 'title', time: 17.6, timeRate: 1 / 60, player: null, actors: [], bodies: [], lang: Q.get('lang') || 'en', stats: { broken: 1284, mended: 316, felled: 3 }, quest: null };
  K.T = (en, zh) => K.game.lang === 'zh' && zh ? zh : en;
  K.input = { mx: 0, mz: 0, dx: 0, dy: 0, btn: {}, keys: new Set(), sens: .0025, touch: false };
  K.gfx = { render() {}, shake() {}, quality() {} };
  K.setMode = to => { const from = K.game.mode; if (from === to) return; K.game.mode = to; if (to === 'play' && !K.game.player) K.startPlay(K.game.fighter || 'kiln'); K.emit('mode', { to, from }); };
  K.startPlay = id => { const F = K.FIGHTERS && K.FIGHTERS[id]; K.game.fighter = id; K.game.player = { id: 'p1', fighter: id, p: [72, 80, 214], v: [0, 0, 0], hp: (F ? F.hp : 100) * .62, hpMax: F ? F.hp : 100, ki: 34, kiMax: 100, cd: { lmb: 0, q: 2.4, e: 0, r: 9.5, f: 30 }, cdMax: { lmb: .35, q: 6, e: 9, r: 14, f: 45 }, aim: { hit: { m: (K.M && K.M.plaster) || 1, t: 12, p: [70, 82, 200] } }, ground: true, dead: false }; K.setMode('play'); };
  window.KG = { warp(x, y, z) { if (K.game.player) K.game.player.p = [x, 80, z]; }, ready: true, K };
  // painted dusk backdrop on the game canvas
  const paint = () => { const c = document.getElementById('gl'), W = c.width = innerWidth, H = c.height = innerHeight, x = c.getContext('2d');
    let g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1b1e48'); g.addColorStop(.45, '#5a3c62'); g.addColorStop(.7, '#e0835a'); g.addColorStop(.78, '#f6c27a'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    const hill = (y0, amp, col, f, ph) => { x.fillStyle = col; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= W; i += 8) x.lineTo(i, y0 + Math.sin(i * f + ph) * amp + Math.sin(i * f * 2.7 + ph * 2) * amp * .35); x.lineTo(W, H); x.fill(); };
    hill(H * .62, 40, '#6a4a66', .004, 1); hill(H * .7, 30, '#3d2c48', .006, 2); hill(H * .8, 22, '#1e1a30', .01, 3);
    for (let i = 0; i < 40; i++) { const lx = (i * 97) % W, ly = H * .78 + ((i * 53) % 90); const r = x.createRadialGradient(lx, ly, 0, lx, ly, 16); r.addColorStop(0, 'rgba(255,190,90,.9)'); r.addColorStop(1, 'rgba(255,140,50,0)'); x.fillStyle = r; x.fillRect(lx - 16, ly - 16, 32, 32); }
    // a bright patch to check contrast over light scenes
    g = x.createRadialGradient(W * .55, H * .74, 0, W * .55, H * .74, W * .25); g.addColorStop(0, 'rgba(255,240,200,.95)'); g.addColorStop(1, 'rgba(255,200,120,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    // figure stand-in at screen right for the select screen
    if (screen === 'select') { x.fillStyle = '#120c14'; x.fillRect(W * .72, H * .38, W * .05, H * .36); x.beginPath(); x.arc(W * .745, H * .35, H * .04, 0, 7); x.fill(); } };
  window.MOCKBOOT = () => { paint(); addEventListener('resize', paint);
    if (Q.get('touch') === '1') document.dispatchEvent(new Event('x'));
    if (screen === 'load') { window.MOCKREADY = true; return; }
    setTimeout(() => { K.world.ready = true; K.world.progress = 1; K.ui.init(); if (Q.get('touch') === '1') { document.body.classList.add('k-touch'); window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' })); }
      const s = screen; if (s === 'select') K.setMode('select'); else if (['play', 'pause', 'map', 'defeat', 'victory', 'settings2'].includes(s)) { K.startPlay('stone'); K.emit('boss', { name: { en: 'Namazu, the Earthshaker', zh: '鯰 · 撼地者' }, hp: 2100, hpMax: 3000, show: true }); K.ui.toast('Thatch Hollow is burning', '茅葺谷起火了'); K.ui.toast('Not enough ember', '烬不够'); K.ui.banner('castle'); K.game.quest = { title: { en: 'The nine fire baskets', zh: '九座篝火' }, en: 'Relight the fire basket at Sumi Castle', zh: '重新点燃墨城的篝火', n: 3, of: 9 }; }
      if (s === 'pause') K.setMode('pause'); if (s === 'map') K.setMode('map'); if (s === 'settings') { K.ui.init; document.querySelector('#k-title [data-a=settings]').click(); } if (s === 'how') document.querySelector('#k-title [data-a=how]').click();
      if (s === 'defeat') { K.game.player.dead = true; K.game.player.hp = 0; } if (s === 'victory') K.emit('victory', {});
      let last = performance.now(); const loop = () => { const n = performance.now(), dt = Math.min(.1, (n - last) / 1000); last = n; K.game.time = (K.game.time + dt * K.game.timeRate) % 24; K.cam.yaw += dt * .05; K.ui.update(dt); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
      setTimeout(() => window.MOCKREADY = true, s === 'map' ? 5000 : 2600); }, 300); };
}
