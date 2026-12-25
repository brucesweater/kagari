// node tools/try.mjs castle 13-castle.js --query "silent=1&free=1&at=430,100,-90&time=17.6" --wait "window.KG&&KG.ready" --steps tools/castle-steps.mjs
const V = (process.env.V || 'all').split(',');
const views = [
  ['path', -353, 1.7, -180, Math.PI, .2, 17.6],
  ['road', 430, 1.7, -96, Math.PI, .08, 17.6],
  ['bridge', 430, 1.7, -128, Math.PI, .12, 21.5],
  ['bailey', 438, 1.7, -175, Math.PI + .1, .22, 10],
  ['keepdoor', 434, 1.7, -236, Math.PI - .1, .3, 17.6],
  ['roof', 492, 32, -170, Math.PI + .7, -.22, 17.6],
  ['keepf1', 441, -133.7, -258, -2.2, -.1, 10],
  ['keeptop', 432, -155.7, -262, Math.PI, -.05, 17.6],
  ['palace', 410, -122.5, -226, 1.57, -.1, 21.5],
  ['palfront', 420, 1.7, -205, Math.PI, .05, 21.5],
  ['torii', -352, 1.7, -158, Math.PI, .12, 17.6],
  ['torii2', -372, 1.7, -240, Math.PI, .15, 21.5],
  ['summit', -440, 1.7, -394, Math.PI, .08, 10],
  ['sumview', -430, 4, -440, .6, -.05, 17.6],
];
export default async ({ ev, shot, sleep, log }) => {
  const files = []; await ev(`[...document.body.children].forEach(e=>{if(e.tagName!=='CANVAS'&&e.tagName!=='SCRIPT')e.style.display='none'})`);
  for (const [n, x, dy, z, yaw, pitch, t] of views) {
    if (V[0] !== 'all' && !V.includes(n)) continue;
    await ev(`KG.time(${t});KG.warp(${x}, (${dy}<0?${-dy}:K.landH(${x},${z})+${dy}), ${z}, ${yaw}, ${pitch})`);
    for (let i = 0; i < 14; i++) { await ev('KG.step(.25)'); await sleep(30); }
    // ground under me may be a building floor: recompute height from world if available
    const f = `shots/13-castle-v-${n}.jpg`; await shot(f); files.push(f);
    log(n, await ev(`JSON.stringify([K.landH(${x},${z}).toFixed(1), K.cam.p.map(v=>+v.toFixed(1))])`));
  }
  log('FILES', files.join(' '));
};
