// run 20 s (sprint, jump each second) while streaming; report positions, frame cost, then a picture
export default async ({ ev, shot, sleep, log }) => {
  for (let i = 0; i < 300; i++) { if (await ev('!!(window.KG&&KG.ready)')) break; await sleep(100); }
  await sleep(600);
  log('spawn', await ev('JSON.stringify(K.game.player.p)'));
  await ev('K.input.touch = true; K.input.mz = 1; K.input.btn.sprint = true; 1');
  let worst = 0;
  for (let k = 0; k < 20; k++) {
    const r = await ev(`(() => { K.input.jumpPress = true; const t = performance.now(); KG.step(1); const p = K.game.player; return JSON.stringify({ ms: ((performance.now() - t) / 60).toFixed(2), p: p.p.map(v => +v.toFixed(1)), g: p.ground, mode: p.mode, w: p.water, q: K.world.stats.queue + '/' + K.world.stats.busy, lvl: K.world.levelAt(Math.floor(p.p[0]*4), Math.floor(p.p[2]*4)) }); })()`);
    if (k % 3 === 0) log(r); worst = Math.max(worst, +JSON.parse(r).ms); await sleep(100);
  }
  log('worst ms per frame (incl. world, no gpu wait)', worst);
  log(await ev('JSON.stringify(KG.stats())')); log('heapMB', await ev('(performance.memory.usedJSHeapSize/1048576).toFixed(0)'));
  await ev('K.input.mz = 0; K.input.btn.sprint = false; KG.step(.5); 1');
  await shot('shots/engine-run.png');
};
