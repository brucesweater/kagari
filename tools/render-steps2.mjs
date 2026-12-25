// renderer see-through + shield test (hooks stay on until the picture is taken)
export default async ({ ev, shot, sleep, log }) => {
  const P = process.env.RP || 'r';
  await ev(`window.__R0=K.gfx.render;K.gfx.render=function(cam,dt){const p=K.game.player.p;const s=1.5,m=new Float32Array([s,0,0,0, 0,s,0,0, 0,0,s,0, p[0]+Math.sin(K.cam.yaw)*1.2,p[1]+1.1,p[2]+Math.cos(K.cam.yaw)*1.2,1]);K.gfx.shape('sphere',m,[.6,.85,1,.6],{kind:'shield'});return __R0.call(this,cam,dt)};
    window.__G0=K.gfx.rig;window.__B0=K.gfx.body;K.gfx.rig=(h,x,o)=>__G0(h,x,Object.assign({},o,{alpha:.5,ghost:1}));K.gfx.body=(h,x,o)=>__B0(h,x,Object.assign({},o,{alpha:.5}));1`);
  for (const [n, h] of [['g1200', 12], ['g1740', 17.67], ['g2130', 21.5]]) { await ev(`KG.time(${h});KG.warp(150,null,0,1.57,-.05);KG.step(.5)`); for (let i = 0; i < 6; i++) { await ev('KG.step(.25)'); await sleep(20); } await sleep(200); await shot(`shots/${P}-${n}.jpg`); }
};
