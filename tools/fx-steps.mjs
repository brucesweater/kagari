// fx test: spawns each effect kind in front of the camera, near and far, then films it
export default async ({ ev, shot, sleep, log }) => {
  const step = async n => { for (let i = 0; i < n; i++) { await ev('KG.step(.25)'); await sleep(20); } };
  await step(8);
  const spawn = (d, side) => `(()=>{const v=K.fx.view();if(!v.cam)return 'nocam';const c=v.cam,f=v.fwd,r=[-f[2],0,f[0]];const P=(a,s,h)=>[c[0]+f[0]*a+r[0]*s,c[1]-1.2+h,c[2]+f[2]*a+r[2]*s];
    let p=P(${d},-${side}*2,0);K.fx.puff('dust',...p,{n:40,spread:1.5,speed:3});p=P(${d},-${side},0);K.fx.puff('fire',...p,{n:30,spread:.4});
    p=P(${d},0,1);K.fx.puff('spark',...p,{n:60,speed:7});p=P(${d},${side},0);K.fx.puff('splash',...p,{n:40,speed:4,up:3});K.fx.puff('steam',...P(${d},${side}*2,0),{n:12});
    K.fx.puff('leaf',...P(${d},${side}*.5,3),{n:20,spread:2});K.fx.puff('glass',...P(${d},-${side}*.5,1),{n:30,speed:4});K.fx.puff('gold',...P(${d},${side}*1.5,1.5),{n:30,speed:3});K.fx.puff('ember',...P(${d},0,0),{n:30});K.fx.puff('smoke',...P(${d},-${side}*1.5,0),{n:12});
    const L=[];for(let i=0;i<300;i++)L.push({p:P(${d}+Math.random()*2,(Math.random()-.5)*3,2+Math.random()*2),v:[(Math.random()-.5)*4,Math.random()*4,(Math.random()-.5)*4],m:K.M.cedar||K.M.stone||3,s:.25});K.fx.cubes(L);return JSON.stringify(K.fx.count())})()`;
  log('near', await ev(spawn(3, 1))); await step(1); await shot('shots/24-fx-near-day.jpg');
  await step(3); await shot('shots/24-fx-near-day-later.jpg');
  log('far', await ev(spawn(14, 4))); await step(2); await shot('shots/24-fx-far-day.jpg');
  await step(16); log('settled', await ev('JSON.stringify(K.fx.count())')); await shot('shots/24-fx-settled.jpg');
  await ev('K.game.time=22'); await step(2);
  log('nfar', await ev(spawn(10, 3))); await step(2); await shot('shots/24-fx-night.jpg');
  log('nnear', await ev(spawn(2.5, 1))); await step(1); await shot('shots/24-fx-night-near.jpg');
  // ambient: waterfall + temple, hot springs at night
  await ev('KG.warp(-110,0,-630,3.14,0)'); await ev('K.game.time=10'); await step(16); log('falls', await ev('JSON.stringify(K.fx.count())')); await shot('shots/24-fx-amb-falls.jpg');
  await ev('KG.warp(-470,0,125,0,0)'); await ev('K.game.time=21'); await step(16); log('spring', await ev('JSON.stringify(K.fx.count())')); await shot('shots/24-fx-amb-spring.jpg');
  log('err', await ev('String(K.fx._ambErr||"")'));
};
