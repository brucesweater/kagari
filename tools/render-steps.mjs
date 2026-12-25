// renderer look test: node tools/try.mjs rnd 22-render.js --query "silent=1&at=150,0&time=17.67" --wait "window.KG&&KG.ready" --steps tools/render-steps.mjs --timeout 200000
export default async ({ ev, shot, sleep, log }) => {
  const P = process.env.RP || 'r';
  const go = async (name, x, z, yaw, pitch, h, extra) => { await ev(`KG.time(${h});KG.warp(${x},null,${z},${yaw},${pitch});KG.step(.5)`); for (let i = 0; i < 8; i++) { await ev('KG.step(.25)'); await sleep(20); }
    if (extra) await ev(extra); else await ev('KG.step(.05)');
    log(name, await ev('JSON.stringify(K.gfx.stats)')); await shot(`shots/${P}-${name}.jpg`); };
  const shield = `(()=>{const p=K.game.player.p;const m=new Float32Array([1.6,0,0,0, 0,1.6,0,0, 0,0,1.6,0, p[0]+Math.sin(K.cam.yaw)*1.5,p[1]+1.2,p[2]+Math.cos(K.cam.yaw)*1.5,1]);K.gfx.shape('sphere',m,[.6,.85,1,.5],{kind:'shield'});K.gfx.light(p[0],p[1]+1,p[2],.5,.7,1,6);KG.step(1/60);})()`;
  await go('town1740', 150, 0, 1.57, -.05, 17.67, shield);
  await go('town1200', 150, 0, 1.57, -.05, 12, `(()=>{const r=K.gfx.rig,b=K.gfx.body;K.gfx.rig=(h,x,o)=>r(h,x,Object.assign({},o,{alpha:.5,ghost:1}));K.gfx.body=(h,x,o)=>b(h,x,Object.assign({},o,{alpha:.5}));try{KG.step(1/60)}finally{K.gfx.rig=r;K.gfx.body=b}})()`);
  await go('lake0800', 0, 104, -1.57, -.08, 8);
  await go('castle1740', 430, -200, 0, .05, 17.67);
  await go('harbour2130', 30, 870, 3.14, -.05, 21.5);
  await go('town2130', 150, 0, 1.57, -.05, 21.5);
};
