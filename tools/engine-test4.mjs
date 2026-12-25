export default async ({ ev, shot, sleep, log }) => {
  for (let i = 0; i < 300; i++) { if (await ev('!!(window.KG&&KG.ready)')) break; await sleep(100); }
  await sleep(1500);
  log(await ev('K.pool.done'));
  log(await ev(`K.world.need(2400, -2000, 2480, -1940).then(() => { const t = performance.now(); for (let y = 0; y < 400; y++) for (let x = 0; x < 40; x++) for (let z=0; z<20; z++) K.world.set(2400 + x, 300 + y, -2000 + z, K.M.gold); return 'far edit ok ' + (performance.now()-t).toFixed(1) + ' ' + K.world.get(2410, 610, -1990) + ' ' + JSON.stringify(K.world.stats); })`));
  await sleep(2500);
  log(await ev('K.pool.done + " " + JSON.stringify(K.world.stats)'));
  log(await ev(`(() => { const r = []; for (const n of K.world.leaves) { if (n.min[0] <= 600 && n.max[0] >= 600 && n.min[2] <= -500 && n.max[2] >= -500) r.push([n.lod, n.y0, n.ny, n.max[1]]); } return JSON.stringify(r); })()`));
};
