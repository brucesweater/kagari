export default async ({ ev, log }) => { await ev('KG.step(1.5)');
 log(JSON.stringify(await ev(`[K.game.player.p.map(v=>+v.toFixed(1)),K.world.groundAt(150,0,400),K.world.groundAt(150,0,20),K.world.groundAt(150,4,20),K.world.groundAt(150,-4,20)]`)));
 await ev(`KG.warp(150,K.world.groundAt(150,0,12)+.05,0,1.57,0);KG.step(.5)`);
 log(JSON.stringify(await ev(`(()=>{const p=K.game.player,o=[];for(const y of [0,.785,1.57,2.36,3.14,-.785,-1.57,-2.36])for(const pi of [-.1,.15,.35]){K.cam.yaw=y;K.cam.pitch=pi;K.player.aim(p);const h=p.aim.hit;o.push([y,pi,h&&h.m&&K.MATS[h.m].name,h&&+K.v3.dist(h.p,p.p).toFixed(1)])}return [p.p.map(v=>+v.toFixed(1)),o]})()`))); };
