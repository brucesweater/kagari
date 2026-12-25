export default async ({ ev, shot, sleep, log }) => {
  await ev('KG.step(1.5)'); await sleep(200);
  await ev('KG.warp(150,undefined,0,-1.57,0)'); for (let i=0;i<4;i++){await ev('KG.step(.25)');await sleep(20);}
  log('prep', await ev(`(()=>{const p=K.game.player;p.ki=100;for(const k in p.cd)p.cd[k]=0;K.cam.yaw=-1.57;K.cam.pitch=.1;KG.step(.05);K.player.aim(p);const d=K.fwd(K.cam.yaw,.1);window._s=[p.p.slice(),d];return [p.p,d,K.brk.places?K.brk.places.length:'np']})()`));
  log('cast', await ev(`K.powers.cast(K.game.player,'e','down')`));
  for (let i=0;i<6;i++){await ev('KG.step(.15)');await sleep(30);}
  log('cells', await ev(`(()=>{const [s,d]=window._s,o=[];for(let t=1;t<30;t+=3){const x=s[0]+d[0]*t,z=s[2]+d[2]*t;let f=[];for(let y=-1;y<6;y+=.25){const m=K.world.get(Math.floor(x*4),Math.floor((s[1]+y)*4),Math.floor(z*4));if(m===K.M.glass||m===K.M.amber)f.push(+y.toFixed(2))}o.push(t+':'+f.join(','))}return o.join(' | ')+' p '+K.game.player.p.map(v=>v.toFixed(1))})()`));
  await shot('shots/kiln-road.jpg');
};
