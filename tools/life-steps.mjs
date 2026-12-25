// life test: busy street by day, raid at night. node tools/try.mjs life 36-life.js --query "silent=1&auto=kiln&at=150,0&time=10" --wait "window.KG&&KG.ready" --steps tools/life-steps.mjs
export default async ({ ev, shot, sleep, log }) => {
  const st = async n => { for (let i = 0; i < n; i++) { await ev('KG.step(.25)'); await sleep(20); } };
  await st(40); log('day', JSON.stringify(await ev('K.life.stats()')));
  log('folk', JSON.stringify(await ev(`K.life._dbg.folk.slice(0,14).map(a=>{const W=K.world;const below=W.get(Math.floor(a.p[0]*4),Math.floor(a.p[1]*4)-1,Math.floor(a.p[2]*4));const inside=W.get(Math.floor(a.p[0]*4),Math.floor(a.p[1]*4)+2,Math.floor(a.p[2]*4));return [a.kind,a.st,a.act||'',+a.p[1].toFixed(2),+K.landH(a.p[0],a.p[2]).toFixed(1),K.MATS[below]&&K.MATS[below].name,inside,+Math.hypot(a.v[0],a.v[2]).toFixed(2)]})`)));
  // look at nearest folk closely
  await ev(`(()=>{const p=K.game.player,F=K.life._dbg.folk.filter(a=>!a.dead),nb=a=>F.filter(b=>Math.hypot(a.p[0]-b.p[0],a.p[2]-b.p[2])<9).length,f=F.sort((a,b)=>nb(b)-nb(a))[0];if(f){const y=Math.atan2(f.p[0]-p.p[0],f.p[2]-p.p[2]);const x=f.p[0]-Math.sin(y)*6,z=f.p[2]-Math.cos(y)*6;KG.warp(x,K.world.groundAt(x,z,f.p[1]+3)+.1,z,y,-.12);}})()`);
  await st(8); await shot('shots/life-day1.jpg');
  await ev('KG.warp(150,K.world.groundAt(150,0,400)+.1,0,1.57,-.08)'); await st(12); await shot('shots/life-day2.jpg');
  await ev('KG.warp(150,K.world.groundAt(150,0,400)+.1,0,-1.57,-.08)'); await st(6); await shot('shots/life-day3.jpg');
  // night raid
  await ev('KG.time(21)'); await ev('KG.warp(150,K.world.groundAt(150,0,400)+.1,0,1.57,-.1)'); await st(8);
  await ev(`(()=>{const p=K.game.player;return K.life.spawnRaid(p.p[0]+Math.sin(p.yaw)*12,p.p[2]+Math.cos(p.yaw)*12,5)})()`);
  await st(6); await shot('shots/life-raid1.jpg'); await st(6); await shot('shots/life-raid2.jpg');
  log('raid', JSON.stringify(await ev(`K.life._dbg.raiders.map(a=>[a.role,a.st,a.hp|0,+a.p[1].toFixed(1)])`)), JSON.stringify(await ev('[K.game.player.hp|0,K.life.stats().ms,K.life.stats().pots]')));
  await st(10); await shot('shots/life-raid3.jpg');
  // kill them
  await ev(`(()=>{const p=K.game.player;for(const r of K.life._dbg.raiders)K.hit(r,30,{by:p,push:[0,4,3],stun:1});})()`); await st(2); await shot('shots/life-raid4.jpg');
  await st(16); await shot('shots/life-raid5.jpg');
  log('fires', JSON.stringify(await ev('[K.brk&&K.brk.fires?K.brk.fires.size:-1, K.game.player.hp|0, K.life._dbg.raiders.map(a=>[a.role,a.st,a.hp|0,+(a.stun||0).toFixed(1)])]')));
  await ev('(()=>{const p=K.game.player;K.hit(p,999,{kind:"test"})})()'); await st(4); await shot('shots/life-down.jpg'); await ev('(()=>{const p=K.game.player;p.hp=100;p.dead=false;K.emit("respawn",{a:p})})()'); await st(14); await shot('shots/life-rise.jpg');
  log('end', JSON.stringify(await ev('[K.game.player.hp|0,K.game.player.dead,K.life.stats()]')));
};
