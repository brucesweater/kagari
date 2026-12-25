// dig a 6 m hole in front of the player and look at it
export default async ({ ev, shot, sleep, log }) => {
  for (let i = 0; i < 300; i++) { if (await ev('!!(window.KG&&KG.ready)')) break; await sleep(100); }
  await sleep(1500);
  log(await ev(`(() => { const p = K.game.player, f = K.fwd(K.cam.yaw), c = [p.p[0] + f[0] * 7, p.p[1], p.p[2] + f[2] * 7]; K.cam.pitch = -0.45;
    const t = performance.now(); let n = 0; for (let y = -12; y <= 12; y++) for (let z = -12; z <= 12; z++) for (let x = -12; x <= 12; x++) if (x*x+y*y+z*z <= 144) { if (K.world.set(Math.floor(c[0]*4) + x, Math.floor(c[1]*4) + y, Math.floor(c[2]*4) + z, 0)) n++; }
    window._b0 = K.world.stats.batches; window._t0 = performance.now(); return 'removed ' + n + ' in ' + (performance.now() - t).toFixed(2) + ' ms'; })()`));
  for (let i = 0; i < 50; i++) { const b = await ev('K.world.stats.batches - _b0'); if (b > 0) { log('remesh swapped after', await ev('(performance.now() - _t0).toFixed(0)'), 'ms'); break; } await sleep(20); }
  await sleep(1200);
  log(await ev('JSON.stringify({light: K.world.lightAt(K.game.player.p[0], K.game.player.p[1] + 1, K.game.player.p[2]), lt: [...Array(1)].map(()=>K.pool.done)})'));
  await shot('shots/engine-dig.png');
};
