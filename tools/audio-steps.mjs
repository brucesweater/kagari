// 40-audio owner: drives the live audio path into an OfflineAudioContext (never audible) while the game runs, fires every event, prints levels
export default async ({ ev, sleep, log, shot }) => {
  const run = async s => { for (let i = 0; i < s * 4; i++) { await ev('KG.step(.25)'); await sleep(20); } }, safe = async (n, s) => { try { log(n, JSON.stringify(await ev(s))); } catch (e) { log(n, 'FAILED', e.message.slice(0, 300)); } };
  await run(1); await safe('live', 'K.audio.testLive(16)');
  await safe('events', `(()=>{const p=K.game.player, at=p?p.p:[150,0,0], E=(n,d)=>K.emit(n,d);
    E('break',{at,n:30,snd:'wood'});E('break',{at,n:5,snd:'glass'});E('break',{at,n:80,snd:'stone'});E('collapse',{at,n:900});E('cast',{a:p,slot:'q'});
    E('hurt',{a:p,amount:5,at});E('kill',{a:{p:at}});E('denied',{slot:'q',why:'ki'});E('denied',{slot:'q',why:'ki'});E('place',{id:'hiwa'});E('mode',{to:'pause',from:'play'});E('mode',{to:'play',from:'pause'});
    E('boss',{name:'x',hp:10,hpMax:10,show:true});E('silence',{t:3,at:p});E('quest',{lit:1,n:1,total:9});E('quest',{victory:true});E('raid',{at,n:4});E('heal',{a:p,amount:10});E('blocked',{a:p,at});E('blind',{t:2});E('unlock',{all:true});E('respawn',{a:p});
    K.audio.play('pot',{at});K.audio.loop('t1','fire',{at,vol:1});K.audio.stopLoop('t1');K.audio.music('fight');K.audio.setVol({sfx:.8,music:.4,amb:.6});return 1})()`);
  await run(2); await safe('fly', '(()=>{const p=K.game.player; if(!p) return 0; p.ground=false; p.v=[0,-25,0]; K.audio.update(.1); p.water=.6; p.ground=true; p.v=[3,0,0]; K.audio.update(.1); return 1})()');
  await safe('warp forest', 'KG.warp(-300,0,-300,0,0),1'); await run(2); await safe('time', 'KG.time(23),1'); await run(1);
  await safe('finish', 'K.audio.testFinish().then(r=>window.__ar=r),1'); await sleep(4000); await safe('result', 'window.__ar');
};
