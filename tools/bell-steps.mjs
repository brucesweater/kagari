// films Bon's five moves (bell owner)
export default async ({ ev, shot, sleep, log }) => {
  const S = process.env.S ? process.env.S.split(',') : ['lmb','q','e','r','f'];
  await ev('KG.step(1.5)'); await ev(`K.player.setFighter ? K.player.setFighter('bell') : K.startPlay('bell')`); await ev('KG.step(.4)');
  const prep = (yaw, pitch) => `(()=>{const p=K.game.player;KG.warp(150,null,0,${yaw},${pitch});KG.step(.6);K.cam.yaw=${yaw};K.cam.pitch=${pitch};p.ki=100;p.hp=p.hpMax;for(const k in p.cd)p.cd[k]=0;p.dead=false;K.player.aim(p);return [p.p.map(v=>+v.toFixed(1)),p.aim.hit&&p.aim.hit.m,p.aim.hit&&p.aim.hit.p.map(v=>+v.toFixed(1))]})()`;
  const cast = (s, ph='down') => `(()=>{const p=K.game.player;K.player.aim(p);const ok=K.powers.cast(p,'${s}','${ph}');return [ok,K.powers.live.length]})()`;
  const st = (t) => `(()=>{const t0=performance.now();KG.step(${t});const p=K.game.player;return [+(performance.now()-t0).toFixed(1),K.powers.live.length,K.brk.bodies.length,p.hp|0,p.ki|0,isFinite(p.p[0]+p.p[1]+p.p[2]),K.prof?JSON.stringify(K.prof).slice(0,120):'']})()`;
  const plan = { lmb: [0, .05, [.12, .22]], q: [2.36, .15, [.5, .85, 1.5]], e: [1.57, -.15, [.1, .35, 1.5]], r: [1.57, -.05, [1.5, 5.5]], f: [1.57, -.25, [1.2, 4.6]] };
  for (const s of S) { const [yaw, pitch, times] = plan[s]; log(s, 'prep', JSON.stringify(await ev(prep(yaw, pitch))));
    if (s === 'r') { await ev(`(()=>{const p=K.game.player;K.cam.yaw=0;K.cam.pitch=.15;K.player.aim(p);const a=p.aim.p;K.brk.sphere(a[0],a[1]+1,a[2],2.5,9,{debris:1,speed:4});K.cam.yaw=1.57;K.cam.pitch=-.05;KG.step(.15)})()`); await sleep(40); await ev('KG.step(.1)'); }
    log(s, 'cast', JSON.stringify(await ev(cast(s)))); let last = 0;
    for (const t of times) { let d = t - last; last = t; while (d > 1e-3) { const q = Math.min(.25, d); log(s, JSON.stringify(await ev(st(q)))); d -= q; await sleep(20); } await shot(`shots/bell-${s}-${t}.jpg`); }
    if (s === 'e') { log('e end', JSON.stringify(await ev(cast('e')))); await ev('KG.step(.2)'); await shot('shots/bell-e-end.jpg'); }
    await ev(`KG.step(1)`); }
};
