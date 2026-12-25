// 35-tide.js owner: error check
export default async ({ ev, sleep, log }) => {
  await ev(`K.player.setFighter ? K.player.setFighter('tide') : K.startPlay('tide')`); await ev('KG.step(.5)'); await sleep(20);
  log(await ev(`(()=>{const E=[];const o=K.err;K.err=(t,e)=>{E.push(t+':'+(e&&e.stack||e).slice(0,300));o(t,e)};const p=K.game.player;p.ki=100;for(const k in p.cd)p.cd[k]=0;K.cam.yaw=1.57;K.cam.pitch=-.05;K.player.aim(p);const a=K.powers.cast(p,'f','down');KG.step(.5);const n=K.powers.live.length;const b=K.powers.cast(p,'q','down');KG.step(.3);return JSON.stringify({a,n,b,hold:p.holding,E})})()`));
};
