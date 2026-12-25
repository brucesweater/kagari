// 30-break page test: blast + mend, then count what is still missing in the mend sphere
export default async ({ ev, shot, sleep, log }) => {
  const run = async s => { for (let i = 0; i < s * 4; i++) { await ev('KG.step(.25)'); await sleep(25); } };
  await ev(`window.MISS=(x,y,z,r)=>{const X=x*4,Y=y*4,Z=z*4,R=r*4;let miss=0,diff=0,far=0;const ys={};for(let a=Math.floor((X-R)/32);a<=Math.floor((X+R)/32);a++)for(let b=Math.floor((Z-R)/32);b<=Math.floor((Z+R)/32);b++){const c=K.world.col(a,b);if(!c||!c.o)continue;const oy0=c.oy0??c.y0;for(let y=Math.floor(Y-R);y<=Y+R;y++)for(let lz=0;lz<32;lz++)for(let lx=0;lx<32;lx++){const wx=a*32+lx,wz=b*32+lz;if((wx+.5-X)**2+(y+.5-Y)**2+(wz+.5-Z)**2>R*R)continue;const oi=y-oy0,di=y-c.y0;const o=oi<0||oi>=c.o.length/1024?0:c.o[lx+32*lz+1024*oi],d=di<0||di>=c.ny?0:c.d[lx+32*lz+1024*di];if(o&&!d){miss++;const k=Math.floor((y-Y)/16);ys[k]=(ys[k]||0)+1;}else if(o!==d)diff++;}}return {miss,diff,ys,bodies:K.brk.bodies.length,mends:K.brk.mends.length}}`);
  await run(1);
  await ev(`(()=>{const p=K.game.player;K.player.aim(p);K._t=p.aim.p.slice();K.brk.sphere(K._t[0],K._t[1],K._t[2],4.5,7,{by:p,debris:.6});})()`);
  await run(4); log('after blast', JSON.stringify(await ev('MISS(K._t[0],K._t[1],K._t[2],11)')), JSON.stringify(await ev('MISS(K._t[0],K._t[1],K._t[2],20)')));
  await shot('shots/30-break-m1.jpg');
  await ev(`K.brk.mend(K._t[0],K._t[1],K._t[2],11,{time:2.6})`);
  await run(1.2); await shot('shots/30-break-m2.jpg'); await run(5);
  log('after mend', JSON.stringify(await ev('MISS(K._t[0],K._t[1],K._t[2],11)')), JSON.stringify(await ev('MISS(K._t[0],K._t[1],K._t[2],20)')));
  await shot('shots/30-break-m3.jpg');
};
