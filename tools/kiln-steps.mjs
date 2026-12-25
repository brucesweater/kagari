export default async ({ ev, shot, sleep, log }) => {
  await ev('KG.step(1.5)'); await sleep(200);
  const prep = (yaw, pitch) => `(()=>{const p=K.game.player;p.ki=100;p.hp=p.hpMax;for(const k in p.cd)p.cd[k]=0;K.cam.yaw=${yaw};K.cam.pitch=${pitch};KG.step(.05);K.player.aim(p);return p.aim.p.map(v=>+v.toFixed(1))})()`;
  const run = async (n, dt, name) => { for (let i = 0; i < n; i++) { await ev(`KG.step(${dt})`); await sleep(20); } if (name) await shot(`shots/kiln-${name}.jpg`); };
  // Firing Jar at a house, slower film
  log('jar aim', await ev(prep(2.1, -.05))); await ev(`K.powers.cast(K.game.player,'r','down')`);
  await run(3, .2, 'r1'); await run(3, .2, 'r2'); await run(2, .2, 'r3'); await run(2, .1, 'r4'); await run(10, .25, 'r5');
  // Breath at a house further away
  log('q aim', await ev(prep(.4, -.05))); await ev(`K.powers.cast(K.game.player,'q','down')`); await run(6, .1, 'q1'); await run(10, .1, 'q2');
  await ev(`K.powers.cast(K.game.player,'q','up')`);
  // Glass road on flat street west
  log('e', await ev(prep(-1.57, .1))); await ev(`K.powers.cast(K.game.player,'e','down')`); await run(3, .1, 'e1'); await run(6, .25, 'e2');
  await ev('KG.warp(150,undefined,0,-1.57,0)'); await run(8, .25);
  log('f', await ev(prep(-1.57, 0))); await ev(`K.powers.cast(K.game.player,'f','down')`); await run(5, .2, 'f1'); await run(8, .25, 'f2'); await run(12, .25, 'f3');
  log('nan', await ev('JSON.stringify(K.game.player.p)+" hp "+K.game.player.hp'));
};
