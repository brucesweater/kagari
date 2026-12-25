export default async ({ ev, shot, sleep, log }) => {
  for (let i = 0; i < 300; i++) { if (await ev('!!(window.KG&&KG.ready)')) break; await sleep(100); }
  await sleep(1500);
  // dig a 6 m wide hole in front of the player
  log(await ev(`(() => { const p = K.game.player.p, cx = Math.floor((p[0]) * 4), cy = Math.floor(p[1] * 4), cz = Math.floor((p[2] - 8) * 4); let n = 0; const t = performance.now();
    for (let y = -12; y <= 12; y++) for (let z = -12; z <= 12; z++) for (let x = -12; x <= 12; x++) if (x*x+y*y+z*z <= 144) { K.world.set(cx + x, cy + y, cz + z, 0); n++; }
    return JSON.stringify({ n, ms: performance.now() - t, st: K.world.stats }); })()`));
  log(await ev(`(() => { const t = performance.now(); let n = 0; for (let i = 0; i < 30000; i++) { K.world.set(300 + (i % 40), 420 + ((i / 1600) | 0), 860 + ((i / 40 | 0) % 40), K.M.granite); n++; } return 'set30k ' + (performance.now() - t).toFixed(1) + 'ms'; })()`));
  await sleep(300);
  log(await ev('JSON.stringify(K.world.stats)'));
  await sleep(1000);
  log(await ev('JSON.stringify(K.world.stats)'));
  // far edit
  log(await ev(`K.world.need(2400, -2000, 2480, -1940).then(() => { const t = performance.now(); for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) for (let z=0; z<20; z++) K.world.set(2400 + x, 600 + y, -2000 + z, 0); return 'far edit ok ' + (performance.now()-t).toFixed(1) + ' ' + K.world.get(2410, 610, -1990); })`));
  await sleep(2000);
  log(await ev('JSON.stringify(K.world.stats)'));
};
