export default async ({ ev, shot, sleep, log }) => {
  await ev('KG.step(1)'); await sleep(200);
  const C = [[0,110],[36,104],[-36,104],[104,0],[0,-104],[72,214]];
  let i = 0;
  for (const [x, z] of C) {
    const yaw = Math.atan2(-x, -z);
    await ev(`KG.warp(${x},null,${z},${yaw},0.05)`);
    for (let k = 0; k < 8; k++) { await ev('KG.step(.25)'); await sleep(20); }
    const r = await ev(`(()=>{const p=K.game.player;return [p.p.map(v=>+v.toFixed(1)),p.water,p.ground]})()`);
    log(x, z, JSON.stringify(r)); await shot(`shots/player-scout-${i++}.jpg`);
  }
};
