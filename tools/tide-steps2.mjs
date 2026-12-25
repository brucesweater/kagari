// 35-tide.js owner: LMB, Q, F from the open street
export default async ({ ev, shot, sleep, log }) => {
  const S = async (s, n = 1) => { for (let i = 0; i < n; i++) { await ev(`KG.step(${s})`); await sleep(20); } };
  await ev(`K.player.setFighter ? K.player.setFighter('tide') : K.startPlay('tide')`); await S(.25, 4);
  const prep = (yaw, pitch) => `(()=>{const p=K.game.player;p.ki=100;p.hp=p.hpMax;for(const k in p.cd)p.cd[k]=0;p.dead=false;K.cam.yaw=${yaw};K.cam.pitch=${pitch};K.player.aim(p);return p.p.map(v=>+v.toFixed(1))})()`;
  const cast = (s, ph = 'down') => `(()=>{const p=K.game.player;K.player.aim(p);return K.powers.cast(p,'${s}','${ph}')})()`;
  const st = `(()=>{const p=K.game.player;return JSON.stringify({hp:p.hp|0,live:K.powers.live.length,hold:p.holding,nan:p.p.some(isNaN),pw:+(K.prof.powers||0).toFixed(2),brk:+(K.prof.brk||0).toFixed(2),gfx:+(K.prof.gfx||0).toFixed(2)})})()`;
  log(await ev(prep(2.6, -.08))); await ev(cast('lmb')); await S(.05, 2); await shot('shots/tide-b1lmb.jpg'); await S(.25, 3);
  log(await ev(prep(2.3, -.05))); await ev(cast('q')); await S(.1, 3); await shot('shots/tide-b2q-a.jpg');
  for (let i = 0; i < 8; i++) { await ev(`K.cam.pitch+=.03;K.cam.yaw+=.03;KG.step(.1)`); await sleep(20); } await shot('shots/tide-b2q-b.jpg'); log('q', await ev(st));
  await ev(`K.game.player.stun=.5`); await S(.1, 2); log('q-stun', await ev(st)); await shot('shots/tide-b2q-c.jpg'); await S(.25, 3);
  log(await ev(prep(1.57, -.05))); await ev(cast('f')); await S(.25, 3); await ev('K.cam.yaw=-1.2;K.cam.pitch=.1'); await S(.05); await shot('shots/tide-b5f-a.jpg'); await S(.25, 3); await shot('shots/tide-b5f-b.jpg'); log('f', await ev(st)); await ev('K.cam.yaw=1.57'); await S(.25, 4); await shot('shots/tide-b5f-c.jpg'); await S(.25, 8); await shot('shots/tide-b5f-d.jpg'); log('f-end', await ev(st));
};
