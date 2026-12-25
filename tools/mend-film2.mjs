export default async ({ ev, shot, sleep, log }) => {
  const run = async s => { for (let i = 0; i < Math.round(s * 4); i++) { await ev('KG.step(.25)'); await sleep(20); } };
  const fine = async (s, dt = .05) => { for (let i = 0; i < Math.round(s / dt); i++) { await ev(`KG.step(${dt})`); await sleep(8); } };
  const prep = `const p=K.game.player;p.ki=100;p.hp=p.hpMax;for(const k in p.cd)p.cd[k]=0;p.dead=false;`;
  const aimAt = (yaw, pitch) => `K.cam.yaw=${yaw};K.cam.pitch=${pitch};K.player.aim(K.game.player);`;
  await ev(`K.player.setFighter ? K.player.setFighter('mend') : K.startPlay('mend')`); await run(1);
  await ev(`KG.warp(150,null,0,1.57,0)`); await run(1);
  await ev(`(()=>{${prep}${aimAt(1.2, -0.05)}K.powers.cast(p,'lmb','down');})()`); await fine(.15); await shot('shots/mend-a-lmb1.jpg');
  await ev(`(()=>{${prep}${aimAt(1.2, -0.05)}K.powers.cast(p,'r','down')})()`); await fine(.4); await shot('shots/mend-d-r1.jpg'); await fine(.5); await shot('shots/mend-d-r2.jpg'); await fine(.5); await shot('shots/mend-d-r3.jpg');
  log('prof r', await ev(`JSON.stringify(K.prof.powers)`));
  // thread swing: aim high at a roof ahead
  await run(1); log('e', await ev(`(()=>{${prep}${aimAt(1.3, 0.15)}const ok=K.powers.cast(p,'e','down');return JSON.stringify([ok,p.thread&&p.thread.a])})()`));
  const tr = [];
  for (let i = 0; i < 30; i++) { await ev(`KG.step(.05)`); await sleep(8); if (i == 4) await shot('shots/mend-e-e1.jpg'); if (i == 14) await shot('shots/mend-e-e2.jpg'); if (i % 5 == 0) tr.push(await ev(`JSON.stringify([K.game.player.p.map(v=>+v.toFixed(1)),K.game.player.v.map(v=>+v.toFixed(1)),K.game.player.holding])`)); }
  log('swing', tr.join(' '));
  await ev(`K.powers.cast(K.game.player,'e','up')`); await fine(.3); await shot('shots/mend-e-e3.jpg');
  log('after', await ev(`JSON.stringify([K.game.player.p.map(v=>+v.toFixed(1)),K.game.player.v.map(v=>+v.toFixed(1))])`));
  // sky + feet
  log('sky', await ev(`(()=>{${prep}${aimAt(1.57, 1.5)}return K.powers.cast(p,'e','down')})()`)); await ev(`K.powers.cast(K.game.player,'e','up')`);
  log('feet', await ev(`(()=>{${prep}${aimAt(1.57, -1.5)}const a=K.powers.cast(p,'e','down');K.powers.cast(p,'e','up');const b=K.powers.cast(p,'lmb','down');p.cd.r=0;const c=K.powers.cast(p,'r','down');return [a,b,c]})()`)); await run(1.5);
  // F
  await ev(`KG.warp(150,null,0,1.57,0)`); await run(2); await ev(`(()=>{const p=K.game.player;K.brk.sphere(p.p[0]+9,p.p[1]+2,p.p[2]+5,5,7,{by:p})})()`); await run(2.5); await shot('shots/mend-f-f0.jpg');
  log('f', await ev(`(()=>{${prep}return K.powers.cast(p,'f','down')})()`)); await fine(.5); await shot('shots/mend-f-f1.jpg'); await run(2); await shot('shots/mend-f-f2.jpg'); await run(4.5); await shot('shots/mend-f-f3.jpg');
  log('end', await ev(`JSON.stringify([K.game.player.p,K.game.player.v,K.game.player.hp,K.powers.live.length,K.prof.powers])`));
};
