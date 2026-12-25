// walk east (or west with WALK=-1) along the causeway and up the stair street; logs position
export default async ({ ev, shot, sleep, log, key }) => {
  const run = async s => { for (let i = 0; i < s * 4; i++) { await ev('KG.step(.25)'); await sleep(20); } };
  await run(2); const dir = +(process.env.WALK || 1);
  await ev(`KG.warp(${dir * 30},67.2,0,${dir * 1.57},0);1`); await run(2);
  log('start', JSON.stringify(await ev('K.game.player.p.map(a=>+a.toFixed(1))')));
  await key('down', 'w');
  for (let k = 0; k < 14; k++) { await run(3); log('t' + (k + 1) * 3, JSON.stringify(await ev(`[K.game.player.p.map(a=>+a.toFixed(1)),K.cam.yaw=${dir * 1.57}]`))); if (k === 4 || k === 11) await shot(`shots/hiwa-w${dir}-${k}.jpg`); }
  await key('up', 'w');
};
