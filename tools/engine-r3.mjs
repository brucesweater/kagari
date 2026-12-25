// engine round-3 check: start-up timings, then a fast high flight; logs pool timings, frame cost, memory
export default async ({ ev, shot, sleep, log }) => {
  log('ready', JSON.stringify(await ev('({t:performance.now()|0, plan:K.planMs|0, pool:K.pool.t, mode:K.pool.mode, w:K.pool.workers.length, PL:K.PL&&K.PL.length})')));
  const run = async s => { for (let i = 0; i < s * 4; i++) { await ev('KG.step(.25)'); await sleep(20); } };
  await run(2); await shot('shots/20-worker-a.jpg');
  log('stats0', JSON.stringify(await ev('({w:K.world.stats, mem:K.world.memory&&K.world.memory(), heap:performance.memory&&performance.memory.usedJSHeapSize>>20})')));
  await ev('KG.warp(150,60,0,1.57,-0.35);1');
  for (let k = 0; k < 6; k++) { for (let i = 0; i < 8; i++) { await ev(`(()=>{const p=K.game.player.p;p[0]+=9;p[1]=60;KG.warp(p[0],60,p[2],1.57,-0.35);KG.step(.25)})()`); await sleep(25); } if (k % 2) await shot('shots/20-worker-f' + k + '.jpg'); }
  log('stats1', JSON.stringify(await ev('({w:K.world.stats, mem:K.world.memory&&K.world.memory(), heap:performance.memory&&performance.memory.usedJSHeapSize>>20, q:K.pool.queue.length})')));
};
