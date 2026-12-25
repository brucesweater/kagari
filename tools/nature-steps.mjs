// views of the wild places (owner 10/18). V env = which views (comma list), default all
export default async ({ ev, shot, sleep, log }) => {
  const V = [
    ['far', [-150, 160, 420], [-330, 100, 600], 17.67],
    ['far2', [60, 190, 380], [220, 90, 620], 10],
    ['ced', [-345, 1.7, 528], [-330, 14, 575], 10],
    ['bam', [214, 1.7, 586], [262, 3, 585], 17.67],
    ['tea', [256, 2.2, 585], [272, 2, 585], 21.5],
    ['kiln', [598, 1.7, -468], [612, 6, -520], 21.5],
    ['kilnR', [555, 40, -430], [615, 0, -510], 17.67],
    ['lava', [690, 320, -610], [690, 264, -720], 21.5],
  ];
  const only = process.env.V ? process.env.V.split(',') : null;
  await ev('K.game.timeRate=0;KG.step(.5)');
  for (const [n, e, l, t] of V) { if (only && !only.includes(n)) continue;
    const r = await ev(`(()=>{const e=${JSON.stringify(e)},l=${JSON.stringify(l)};const g=K.groundY(e[0],e[2]);if(e[1]<20)e[1]+=g;if(l[1]<20)l[1]+=K.groundY(l[0],l[2]);const dx=l[0]-e[0],dy=l[1]-e[1],dz=l[2]-e[2];KG.warp(e[0],e[1],e[2],Math.atan2(dx,dz),Math.atan2(dy,Math.hypot(dx,dz)));K.game.time=${t};return [g,e[1]]})()`);
    for (let i = 0; i < 24; i++) { await ev('KG.step(.25)'); await sleep(120); }
    log(n, JSON.stringify(r)); await shot(`shots/nat-${n}.jpg`); }
};
