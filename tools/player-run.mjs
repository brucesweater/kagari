export default async ({ ev, shot, sleep, log }) => {
  const st = async (n) => { for (let k = 0; k < n; k++) { await ev('KG.step(.25)'); await sleep(20); } };
  const pos = () => ev(`(()=>{const p=K.game.player;return [p.p.map(v=>+v.toFixed(2)),+p.speed.toFixed(1),p.mode,+(p.water||0).toFixed(2),K.cam.p.map(v=>+v.toFixed(1))]})()`);
  await st(6); log('start', JSON.stringify(await pos())); await shot('shots/player-r0.jpg');
  // sprint into the lake
  await ev(`K.input.keys.add('KeyW');K.input.btn.sprintK=true`);
  for (let i = 0; i < 12; i++) { await st(2); log('lake', JSON.stringify(await pos())); }
  await shot('shots/player-r1.jpg');
  // town street, run east uphill over terraces
  await ev(`K.input.keys.clear();K.input.btn.sprintK=false;KG.warp(150,null,0,1.57,-.1)`); await st(6);
  await ev(`K.input.keys.add('KeyW');K.input.btn.sprintK=true`);
  for (let i = 0; i < 16; i++) { await st(2); if (i % 4 == 3) { await ev(`K.input.jumpPress=true`); } log('street', JSON.stringify(await pos())); }
  await shot('shots/player-r2.jpg');
  await ev(`K.input.keys.clear();K.input.btn.sprintK=false`);
  await ev(`K.ui&&K.ui.travel?K.ui.travel('castle'):KG.warp(430,null,-140)`); await st(10); log('castle', JSON.stringify(await pos())); await shot('shots/player-r3.jpg');
  await ev(`K.setMode('pause');K.game.player=null;K.setMode('select');K.game.fighter='kiln';K.emit('select',{id:'kiln'})`);
  await st(10); await shot('shots/player-r4.jpg');
  await ev(`K.game.fighter='stone';K.emit('select',{id:'stone'})`); await st(5); await shot('shots/player-r5.jpg');
  await ev(`K.setMode('title')`); await st(12); log('title', JSON.stringify(await ev('K.cam.p.map(v=>+v.toFixed(1))'))); await shot('shots/player-r6.jpg');
};
