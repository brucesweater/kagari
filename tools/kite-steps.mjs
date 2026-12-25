const i0 = t => String(t).replace('.', '_');
export default async ({ ev, shot, sleep, log }) => {
  await ev("K.player.setFighter ? K.player.setFighter('kite') : K.startPlay('kite')"); await ev('KG.step(1)'); await sleep(300); await ev("window._errs=[];const ce=console.error;console.error=(...a)=>{window._errs.push(String(a[0]).slice(0,300));ce(...a)}");
  const prep = (yaw, pitch) => `(()=>{const p=K.game.player;KG.warp(150,null,0,${yaw},${pitch});p.ki=100;p.hp=p.hpMax;for(const k in p.cd)p.cd[k]=0;p.dead=false;})()`;
  const plan0 = { lmb: [-.05, [.05, .2, .6, 1.5]], e: [-.05, [.08, .3, .8, 2]], r: [-.05, [.2, .5, .8, 2]], f: [.05, [1, 3, 5, 8]], q: [0, [.6, 1.5, 3, 5]] };
  const plan = plan0; for (const s of (process.env.S||'lmb,e,r,f').split(',')) { const [pt, times] = plan[s]; await ev(prep(1.57, pt)); for (let i = 0; i < 6; i++) { await ev('KG.step(.25)'); await sleep(20); }
    await ev(prep(+(process.env.Y||1.57), pt)); await ev('KG.step(.05)'); await ev(`(()=>{const p=K.game.player;K.player.aim(p);window._ok=K.powers.cast(p,'${s}','down');})()`); if (s === 'q') await ev("K.input.mz=1");
    let t = 0; for (const tt of times) { while (t < tt - 1e-6) { await ev('KG.step(.1)'); t += .1; await sleep(15); }
      const r = await ev(`(()=>{const p=K.game.player;return [window._ok,p.hp,p.p.map(v=>+v.toFixed(1)),+(K.prof.powers||0).toFixed(2),K.powers.live.length,K.brk.bodies.length,p.v.some(isNaN)]})()`); log(s, tt, JSON.stringify(r)); await shot(`shots/kite-${s}-${i0(tt)}.jpg`); }
    await ev("K.input.mz=0;K.powers.cast(K.game.player,'"+s+"','up')"); for (let i = 0; i < 8; i++) { await ev('KG.step(.25)'); await sleep(20); } log('errs', JSON.stringify(await ev('window._errs'))); } };
