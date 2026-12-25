// engine smoke test: node tools/shot.mjs dist/index.html --query "silent=1&auto=kiln" --steps tools/engine-test.mjs
export default async ({ ev, shot, sleep, log }) => {
  const t0 = Date.now(); let r;
  for (let i = 0; i < 300; i++) { r = await ev('[!!(window.KG&&KG.ready), K.world.progress, JSON.stringify(K.world.stats)]'); if (r[0]) break; await sleep(100); }
  log('ready after', Date.now() - t0, 'ms', r);
  await sleep(1500);
  log(await ev('JSON.stringify(KG.stats())'));
  await shot('shots/engine-start.png');
};
