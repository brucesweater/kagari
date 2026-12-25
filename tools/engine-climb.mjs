export default async ({ ev, shot, sleep, log }) => {
  for (let i = 0; i < 300; i++) { if (await ev('!!(window.KG&&KG.ready)')) break; await sleep(100); }
  await sleep(1000);
  await ev('K.input.touch = true; K.input.mz = 1; K.input.btn.sprint = true; K.cam.yaw = Math.PI; 1');
  for (let k = 0; k < 16; k++) { const r = await ev(`(() => { if (${k} % 4 === 1) K.input.jumpPress = true; KG.step(.25); const p = K.game.player; return JSON.stringify({ p: p.p.map(v => +v.toFixed(2)), g: p.ground, mode: p.mode, ys: +p.ys.toFixed(2), wall: p.wall, climbT: +p.climbT.toFixed(2) }); })()`); log(r); }
};
