// node tools/try.mjs nz 37-namazu.js,38-quest.js --query "silent=1&auto=kiln&at=0,104&time=16" --wait "window.KG&&KG.ready" --steps tools/namazu-steps.mjs
export default async ({ ev, shot, sleep, log }) => {
  const st = async s => { for (let i = 0; i < s * 4; i++) { await ev('KG.step(.25);(K.game.player.hp=Math.max(K.game.player.hp,60));1'); await sleep(20); } };
  const look = async (back = 34, up = 10, seg = 3) => ev(`(()=>{K.game.free=true;const h=K.namazu.pts[${seg}]||[0,64,0],p=K.game.player.p;let dx=p[0]-h[0],dz=p[2]-h[2];const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;const x=h[0]+dx*${back}+dz*${back}*.5,z=h[2]+dz*${back}-dx*${back}*.5,y=Math.max(K.landH(x,z),64)+${up};const ex=h[0]-x,ez=h[2]-z;KG.warp(x,y,z,Math.atan2(ex,ez),-Math.atan2(y-h[1],Math.hypot(ex,ez)));return [x|0,y|0,z|0]})()`);
  const S = async (n, l) => { await shot('shots/namazu-' + n + '.jpg'); log(n, JSON.stringify(await ev('[K.namazu.mode,Math.round(K.namazu.hp),K.namazu.phase,K.game.player.hp|0,K.gfx.stats&&K.gfx.stats.fps]'))); };
  const hurtLog = 'window.__h=[];K.on&&K.on("hurt",e=>{if(e.a===K.game.player)__h.push((e.by&&e.by.kind||"?")+Math.round(e.amount))});1';
  await st(2); log('hook', JSON.stringify(await ev(hurtLog)));
  await ev('KG.warp(0,null,104)'); await st(1); await ev('K.quest.callBoss()'); await st(2.5); await look(40); await st(.5); await S('intro');
  await st(2.5); await ev('K.game.free=false;(()=>{const h=K.namazu.pts[0];const x=h[0]+18,z=h[2]+18;KG.warp(x,null,z,Math.atan2(-18,-18),-.1)})()'); await st(1); await ev('K.namazu.force("breach")'); await st(.75); await S('tell');
  for (let i = 0; i < 16; i++) { await st(.25); const m = await ev('K.namazu.mode+"|"+(K.namazu.debug().head[1]-K.landH(K.namazu.debug().head[0],K.namazu.debug().head[2])).toFixed(1)'); if (i == 3) await S('breach'); if (m.startsWith('stranded')) break; }
  await S('crash'); await st(1.5); await look(26, 6); await st(.25); await S('stranded');
  // hits from a power
  log('hit', JSON.stringify(await ev('(()=>{const a=K.namazu.actors[2],h0=K.namazu.hp;K.hurt(a.p[0],a.p[1]+1,a.p[2],2,20,{by:K.game.player,team:"hero",kind:"test"});return [h0,K.namazu.hp,K.namazu.debug().weak]})()')));
  await st(5); await ev('K.game.free=false;(()=>{const h=K.namazu.pts[0];const x=h[0]+12,z=h[2]+12;KG.warp(x,null,z,Math.atan2(-12,-12),-.05)})()'); await st(1); await ev('K.namazu.force("whisker")'); await st(1.4); await S('whisker');
  await st(3); await ev('K.namazu.force("tail")'); await st(1.4); await S('tail');
  log('hurts', JSON.stringify(await ev('__h')));
  await ev('K.namazu.hp=5;K.namazu.damage(50,{by:K.game.player,kind:"fin"},K.namazu.actors[0])'); await st(8.5); log('after', JSON.stringify(await ev('[K.namazu.active,K.quest.state.stage,K.game.quest.en]')));
  await ev('K.game.time=21.5;KG.warp(0,78,120,3.14,-.05)'); await st(6); await ev('document.querySelectorAll(".k-modal,.k-win,.k-dialog,[class*=win]").forEach(e=>e.style.display="none");K.game.free=true;KG.warp(0,90,140,3.14,-.12)'); await st(.5); await S('finale');
  // basket at night
  log('b', JSON.stringify(await ev('(()=>{const b=K.quest.list.find(b=>!b.tower);K.game.time=21;K.game.free=true;KG.warp(b.x+16,b.y+9,b.z+16,Math.atan2(-16,-16),-.3);return [b.id,b.x,b.y,b.z,b.cold,!!b.cells&&b.cells.length]})()')));
  await st(2); await S('cold'); await ev('K.quest.state.lit=K.quest.state.lit.filter(i=>i!==K.quest.list.find(b=>!b.tower).id);K.quest.light(K.quest.list.find(b=>!b.tower).id)'); await st(1.5); await S('lit'); await st(6); await S('lit2');
};
