// films Iwao's five moves (35-stone.js)
export default async ({ ev, shot, sleep, log }) => {
  const S = 'shots/stone-'; const st = async (t, n = 1) => { for (let i = 0; i < n; i++) { await ev(`KG.step(${t})`); await sleep(25); } };
  const prep = (yaw, pitch) => `(()=>{const p=K.game.player;p.ki=100;p.hp=p.hpMax;for(const k in p.cd)p.cd[k]=0;K.cam.yaw=${yaw};K.cam.pitch=${pitch};p.yaw=${yaw};K.player.aim(p);return JSON.stringify({p:p.p.map(v=>+v.toFixed(1)),hit:p.aim.hit?[p.aim.hit.p.map(v=>+v.toFixed(1)),p.aim.hit.m]:null})})()`;
  const cast = (s, ph = 'down') => `K.powers.cast(K.game.player,'${s}','${ph}')`;
  await ev('KG.step(1.5)'); await ev(`K.player.setFighter ? K.player.setFighter('stone') : K.startPlay('stone')`); await st(.25, 2);
  const Y = +(process.env.Y || 0);
  await ev(`KG.warp(150,undefined,0,${Y},-.05)`); await st(.25, 4);
  log('fist aim', await ev(prep(Y, -.05)));
  for (let i = 0; i < 3; i++) { log('lmb', await ev(cast('lmb'))); await st(.1, 3); await st(.25, 1); await ev('K.game.player.cd.lmb=0'); if (i === 1) await shot(S + '1fist2.jpg'); }
  await st(.05, 2); await shot(S + '2fist3.jpg'); await st(.25, 4);
  log('q aim', await ev(prep(Y, -.05)));
  log('q', await ev(cast('q')), await ev(`JSON.stringify(K.game.player.lift?{rad:K.game.player.lift.body.rad,n:K.game.player.lift.body.n||K.game.player.lift.body.count,kind:K.game.player.lift.body.kind}:null)`));
  await st(.1, 4); await shot(S + '3lift-mid.jpg'); await st(.25, 4); await shot(S + '4lift-held.jpg');
  log('prof', await ev('JSON.stringify(K.prof)'));
  await ev(`K.cam.yaw=${Y}+1.2;K.game.player.yaw=K.cam.yaw;K.player.aim(K.game.player)`); await st(.25, 2);
  log('throw', await ev(cast('q'))); await st(.1, 4); await shot(S + '5throw.jpg'); await st(.25, 6); await shot(S + '6crash.jpg');
  await ev(`KG.warp(150,undefined,0,${Y},-.05)`); await st(.25, 3);
  log('e aim', await ev(prep(Y + 3.14, -.1))); log('e', await ev(cast('e'))); await st(.1, 2); await shot(S + '7wall-rise.jpg'); await st(.25, 3); await shot(S + '8wall.jpg');
  log('e down', await ev(prep(Y, -1.2))); log('e2', await ev(cast('e'))); await st(.1, 5); await shot(S + '9pillar.jpg'); await st(.25, 6);
  await ev(`KG.warp(150,undefined,0,${Y},-.05)`); await st(.25, 3);
  log('r', await ev(prep(Y, -.2)), await ev(cast('r'))); await st(.1, 3); await shot(S + 'a-leap.jpg'); await st(.1, 6); await shot(S + 'b-slam.jpg'); await st(.25, 5); await shot(S + 'c-cracks.jpg');
  log('f aim', await ev(prep(Y, -.12))); log('f', await ev(cast('f'))); await st(.1, 6); await shot(S + 'd-mtn-wind.jpg'); await st(.1, 6); await shot(S + 'e-mtn.jpg'); await st(.25, 6); await shot(S + 'f-mtn-after.jpg');
  log('final', await ev('JSON.stringify({p:K.game.player.p,hp:K.game.player.hp,dead:K.game.player.dead,prof:K.prof,live:K.powers.live.length})'));
};
