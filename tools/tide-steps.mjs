// films Mio's moves (35-tide.js owner)
export default async ({ ev, shot, sleep, log }) => {
  const S = async (s, n = 1) => { for (let i = 0; i < n; i++) { await ev(`KG.step(${s})`); await sleep(20); } };
  await ev(`K.player.setFighter ? K.player.setFighter('tide') : K.startPlay('tide')`); await S(.25, 4);
  const prep = (yaw, pitch) => `(()=>{const p=K.game.player;p.ki=100;p.hp=p.hpMax;for(const k in p.cd)p.cd[k]=0;p.dead=false;K.cam.yaw=${yaw};K.cam.pitch=${pitch};K.player.aim(p);return p.p.map(v=>+v.toFixed(1))})()`;
  const cast = (s, ph = 'down') => `(()=>{const p=K.game.player;K.player.aim(p);return K.powers.cast(p,'${s}','${ph}')})()`;
  const st = `(()=>{const p=K.game.player;return JSON.stringify({hp:p.hp|0,ki:p.ki|0,live:K.powers.live.length,hold:p.holding,nan:p.p.some(isNaN),prof:K.prof?Object.fromEntries(Object.entries(K.prof).map(([k,v])=>[k,+(+v).toFixed(2)])):0})})()`;
  const Y = +(process.env.Y || 1.57);
  // LMB
  log('pos', await ev(prep(Y, -.05)));
  await ev(cast('lmb')); await S(.06); await shot('shots/tide-1lmb-a.jpg'); await S(.12); await shot('shots/tide-1lmb-b.jpg');
  await S(.25, 3);
  // Q held, sweep
  log(await ev(prep(Y + .5, -.1))); await ev(cast('q')); await S(.1, 2); await shot('shots/tide-2q-a.jpg');
  for (let i = 0; i < 10; i++) { await ev(`K.cam.yaw-=.1;KG.step(.1)`); await sleep(20); } await shot('shots/tide-2q-b.jpg'); log('q', await ev(st));
  await ev(`K.cam.pitch=-1.4`); await S(.1, 2); log('qfeet', await ev(st)); await ev(`K.cam.pitch=1.4`); await S(.1, 2); log('qsky', await ev(st));
  await ev(cast('q', 'up')); await S(.25, 4); await shot('shots/tide-2q-c.jpg');
  // E skiff
  log(await ev(prep(Y, -.1))); await ev(cast('e')); await S(.1, 3); await shot('shots/tide-3e-a.jpg'); await S(.25, 4); await shot('shots/tide-3e-b.jpg'); log('e', await ev(st)); await S(.25, 8); log('e-end', await ev(st));
  // R freeze
  log(await ev(prep(Y, -.25))); await ev(cast('r')); await S(.1, 3); await shot('shots/tide-4r-a.jpg'); await S(.25, 4); await shot('shots/tide-4r-b.jpg'); log('r', await ev(st));
  // F
  log(await ev(prep(Y, -.05))); await ev(cast('f')); await S(.25, 4); await shot('shots/tide-5f-a.jpg'); await S(.25, 4); await shot('shots/tide-5f-b.jpg'); await S(.25, 6); await shot('shots/tide-5f-c.jpg'); log('f', await ev(st)); await S(.25, 12); log('f-end', await ev(st)); await shot('shots/tide-5f-d.jpg');
};
