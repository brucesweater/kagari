// UI round check: node tools/try.mjs ui 41-ui.js,style.css,49-fallback.js --query "silent=1" --wait "window.KG&&KG.ready" --steps tools/ui-round.mjs   (env UIP=prefix)
export default async ({ ev, shot, sleep, log, key }) => {
  const P = 'shots/ui-' + (process.env.UIP || 'd') + '-';
  const run = async s => { for (let i = 0; i < s * 4; i++) { await ev('KG.step(.25)'); await sleep(20); } };
  const safe = async (n, s) => { try { log(n, JSON.stringify(await ev(s))); } catch (e) { log(n, 'FAILED', e.message.slice(0, 200)); } };
  const over = "(()=>{const o=[];document.querySelectorAll('#ui .k-scr.on *').forEach(e=>{if(!e.children.length&&e.textContent.trim()&&(e.scrollWidth>e.clientWidth+2&&getComputedStyle(e).overflow!=='visible'))o.push(e.className+':'+e.textContent.slice(0,20))});const L=document.getElementById('k-load');return {load:L&&getComputedStyle(L).display!=='none'&&getComputedStyle(L).opacity,clip:o.slice(0,6)}})()";
  await run(1); await safe('title', over); await shot(P + '1title.jpg');
  await safe('set', "document.querySelector('[data-a=settings]').click();1"); await run(.5); await shot(P + '2settings.jpg');
  await safe('how', "document.dispatchEvent(new KeyboardEvent('keydown',{code:'Escape',key:'Escape',bubbles:true}));document.querySelector('[data-a=how]').click();1"); await run(.5); await shot(P + '3how.jpg');
  await safe('sel', "document.dispatchEvent(new KeyboardEvent('keydown',{code:'Escape',key:'Escape',bubbles:true}));K.setMode('select');1"); await run(1); await safe('selstate', over); await shot(P + '4select.jpg');
  await safe('play', "K.ui.resetHints&&K.ui.resetHints();K.startPlay('kiln');KG.warp(150,0,0,1.57,0);K.game.mode"); await run(4);
  await safe('ev', "K.emit('hurt',{a:K.game.player,amount:10,at:[K.game.player.p[0]+3,K.game.player.p[1],K.game.player.p[2]]});K.emit('denied',{a:K.game.player,slot:'q',why:'cd'});K.emit('kill',{a:{team:'raider'}});K.emit('boss',{name:'Test',hp:.6});K.game.stats.broken=(K.game.stats.broken||0)+12;K.game.player.hp=20;1"); await run(.3);
  await safe('playstate', over); await shot(P + '5hud.jpg');
  await safe('pause', "K.setMode('pause');1"); await run(.5); await shot(P + '6pause.jpg');
  await safe('map', "K.setMode('map');1"); await run(1); await shot(P + '7map.jpg');
  await safe('dead', "K.setMode('play');K.game.player.hp=0;K.game.player.dead=true;1"); await run(1); await shot(P + '8dead.jpg');
  await safe('perf', "(()=>{const t=performance.now();for(let i=0;i<200;i++)K.ui.update(1/60);return (performance.now()-t)/200})()");
};
