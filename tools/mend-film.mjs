export default async ({ ev, shot, sleep, log }) => {
  const run = async s => { for (let i = 0; i < Math.round(s * 4); i++) { await ev('KG.step(.25)'); await sleep(20); } };
  const fine = async (s, dt = .05) => { for (let i = 0; i < Math.round(s / dt); i++) { await ev(`KG.step(${dt})`); await sleep(8); } };
  const prep = `const p=K.game.player;p.ki=100;p.hp=p.hpMax;for(const k in p.cd)p.cd[k]=0;p.dead=false;`;
  await ev(`K.player.setFighter ? K.player.setFighter('mend') : K.startPlay('mend')`); await run(1);
  await ev(`KG.warp(150,null,0,1.57,0)`); await run(1);
  // aim at a house to the side
  const aimAt = (yaw, pitch) => `K.cam.yaw=${yaw};K.cam.pitch=${pitch};K.player.aim(K.game.player);`;
  // LMB
  await ev(`(()=>{${prep}${aimAt(1.2, -0.05)}K.powers.cast(p,'lmb','down');})()`); await fine(.1); await shot('shots/mend-a-lmb1.jpg'); await fine(.15); await shot('shots/mend-a-lmb2.jpg');
  // break a house, then Q
  log('aimhit', await ev(`(()=>{${prep}${aimAt(1.2, -0.05)}K._t=p.aim.p.slice();K.brk.sphere(K._t[0],K._t[1]+1,K._t[2],4,7,{by:p,debris:.6});return JSON.stringify(p.aim.p)})()`));
  await run(3); await shot('shots/mend-b-broken.jpg');
  log('q', await ev(`(()=>{${prep}${aimAt(1.2, -0.05)}p.aim.p=K._t.slice();p.aim.hit={p:K._t.slice(),n:[0,1,0]};return K.powers.cast(p,'q','down')})()`));
  await fine(.3); await shot('shots/mend-c-q1.jpg'); await fine(.8); await shot('shots/mend-c-q2.jpg'); await run(2.5); await shot('shots/mend-c-q3.jpg');
  // R storm
  await ev(`(()=>{${prep}${aimAt(1.2, 0)}K.powers.cast(p,'r','down')})()`); await fine(.35); await shot('shots/mend-d-r1.jpg'); await fine(.5); await shot('shots/mend-d-r2.jpg'); await fine(.6); await shot('shots/mend-d-r3.jpg');
  log('prof', await ev(`JSON.stringify(K.prof)`));
  // E thread: aim up at a roof
  await ev(`(()=>{${prep}${aimAt(1.0, 0.35)}K.powers.cast(p,'e','down');})()`); await fine(.2); await shot('shots/mend-e-e1.jpg'); await fine(.6); await shot('shots/mend-e-e2.jpg');
  log('e pos', await ev(`JSON.stringify([K.game.player.p.map(v=>+v.toFixed(1)),K.game.player.v.map(v=>+v.toFixed(1)),K.game.player.holding])`));
  await ev(`K.powers.cast(K.game.player,'e','up')`); await fine(.4); await shot('shots/mend-e-e3.jpg');
  // F
  await run(2); await ev(`(()=>{const p=K.game.player;K.brk.sphere(p.p[0]+8,p.p[1]+2,p.p[2]+6,5,7,{by:p})})()`); await run(2);
  log('f', await ev(`(()=>{${prep}return K.powers.cast(p,'f','down')})()`)); await fine(.6); await shot('shots/mend-f-f1.jpg'); await run(2); await shot('shots/mend-f-f2.jpg'); await run(4); await shot('shots/mend-f-f3.jpg');
  log('nan', await ev(`JSON.stringify([K.game.player.p,K.game.player.v,K.game.player.hp])`));
};
