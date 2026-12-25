// views of temple, harbour, thatch village, yumoto (owner 14/15). V env = which views (comma list), default all
export default async ({ ev, shot, sleep, log }) => {
  const V = [
    ['tA', [-78, 1.7, -612], [-100, 118, -655], 10],
    ['tB', [-40, 150, -585], [-125, 108, -645], 17.67],
    ['tIn', [-168, 2.2, -628], [-168, 2, -640], 21.5],
    ['hA', [0, 45.2, 886], [40, 50, 930], 17.67],
    ['hB', [-120, 44.7, 836], [0, 44, 836], 21.5],
    ['hC', [40, 72, 795], [10, 40, 900], 10],
    ['fA', [395, 132, 285], [455, 100, 375], 10],
    ['fB', [440, 1.7, 345], [470, 0, 385], 17.67],
    ['yA', [-500, 93.9, 140], [-420, 93, 140], 21.5],
    ['fN', [420, 1.7, 330], [450, 0, 370], 21.5],
    ['hD', [-60, 1.7, 834], [-120, 44, 828], 21.5],
    ['yB', [-505, 122, 100], [-430, 92, 140], 17.67],
  ];
  const only = process.env.V ? process.env.V.split(',') : null;
  await ev("K.game.timeRate=0;document.querySelectorAll('body>*').forEach(e=>{if(e.tagName!=='CANVAS'&&!e.querySelector('canvas'))e.style.display='none'});KG.step(.5)");
  for (const [n, e, l, t] of V) { if (only && !only.includes(n)) continue;
    const r = await ev(`(()=>{const e=${JSON.stringify(e)},l=${JSON.stringify(l)};const g=K.groundY(e[0],e[2]);if(e[1]<20)e[1]+=g;if(l[1]<20)l[1]+=K.groundY(l[0],l[2]);const dx=l[0]-e[0],dy=l[1]-e[1],dz=l[2]-e[2];KG.warp(e[0],e[1],e[2],Math.atan2(dx,dz),Math.atan2(dy,Math.hypot(dx,dz)));K.game.time=${t};return [g,e[1]]})()`);
    for (let i = 0; i < 24; i++) { await ev('KG.step(.25)'); await sleep(120); }
    log(n, JSON.stringify(r)); await shot(`shots/pv-${n}.jpg`); }
};
