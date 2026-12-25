export default async ({ ev, sleep, log }) => {
  await ev(`K.player.setFighter ? K.player.setFighter('mend') : K.startPlay('mend')`); for (let i=0;i<8;i++){await ev('KG.step(.25)');await sleep(20);}
  await ev(`KG.warp(150,null,0,1.57,0)`); for (let i=0;i<4;i++){await ev('KG.step(.25)');await sleep(20);}
  log('e', await ev(`(()=>{const p=K.game.player;p.ki=100;p.cd.e=0;K.cam.yaw=1.3;K.cam.pitch=.15;K.player.aim(p);return K.powers.cast(p,'e','down')})()`));
  const tr=[]; for (let i = 0; i < 12; i++) { await ev(`KG.step(.03)`); await sleep(5); tr.push(await ev(`JSON.stringify([K.game.player.p.map(v=>+v.toFixed(1)),K.game.player.v.map(v=>+v.toFixed(1)),K.game.player.holding,K.game.player.mode,K.game.player.thread&&+K.game.player.thread.L.toFixed(1)])`)); }
  log(tr.join('\n'));
};
