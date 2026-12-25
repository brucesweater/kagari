// Real-renderer look at the rigs (16-rig.js / 17-fighters.js). env SET = list of "name|state:t|who|camDist|az|camH|lookH" separated by ';'
// who = 'fighters' (six in a row) | 'folk' (8 townsfolk + 3 raiders) | a fighter id (single, for close-ups)
const DEF = [
  'front-idle|idle:1|fighters|6.2|0|1.1|.95', 'back-idle|idle:1|fighters|6.2|180|1.1|.95', 'side-idle|idle:1|fighters|6.2|90|1.1|.95',
  'run|run:.3|fighters|6.2|60|1.1|.95', 'sprint|sprint:.25|fighters|6.2|90|1.1|.95', 'jump|jump:.2|fighters|6.2|40|1.1|1.1',
  'hit1|hit1:.18|fighters|6.2|40|1.1|.95', 'hit3|hit3:.35|fighters|6.2|40|1.1|.95', 'throw|throw:.3|fighters|6.2|40|1.1|.95', 'glide|glide:1|fighters|6.2|60|1.3|1.0',
  'folk|idle:1|folk|7.5|20|1.1|.95', 'faces|idle:1|fighters|2.4|0|1.62|1.55'];
export default async ({ ev, shot, sleep, log }) => {
  await ev('KG.step(1.5)'); await sleep(300);
  const setup = await ev(`(()=>{try{
    const p=K.game.player; K.game.free=true; const base=[p.p[0],p.p[1]+(p.ys||0),p.p[2]];
    window.LU={base,list:[],make(who){for(const e of this.list){try{K.gfx.freeMesh&&K.gfx.freeMesh(e.h)}catch(_){}} this.list=[];
      const ids=who==='fighters'?['kiln','stone','kite','tide','bell','mend']:who==='folk'?['folk:a:1','folk:a:2','folk:a:3','folk:a:4','folk:a:5','folk:a:6','folk:a:7','folk:a:8','moth:1','moth:2','moth:3']:[who];
      const sp=who==='folk'?.95:1.25;
      ids.forEach((id,i)=>{let r; if(id.startsWith('folk:')) r=K.makeFolk(+id.split(':')[2]*7,K.FOLK_KINDS?K.FOLK_KINDS[i%K.FOLK_KINDS.length]:undefined); else if(id.startsWith('moth:')) r=K.makeFolk(+id.split(':')[1]*13,'moth'); else r=K.FIGHTERS[id].rig();
        this.list.push({id,r,h:K.gfx.mesh(r.mesh()),x:(i-(ids.length-1)/2)*sp});});},
      pose(state,t,yaw){const LO={idle:{speed:0},walk:{speed:1.5},run:{speed:4.6},sprint:{speed:8},jump:{ground:false,vy:5},fall:{ground:false,vy:-7},glide:{ground:false,fly:true,speed:8,vy:-1,mode:'glide'},swim:{water:1.5,speed:1.6}};
        for(const e of this.list){const lo=LO[state],m={p:[this.base[0]+e.x,this.base[1]+(state==='jump'||state==='glide'||state==='fall'?.5:0),this.base[2]],yaw,speed:0,vy:0,ground:true,aimPitch:0,scale:1,...(lo||{})},dt=1/60;
          if(!lo){for(let i=0;i<20;i++)e.r.update(dt,{...m,speed:0});e.r.play(state);} const n=Math.max(1,Math.round(t/dt)); for(let i=0;i<n;i++)e.r.update(dt,m);}}};
    K.player.draw=()=>{for(const e of LU.list)K.gfx.rig(e.h,e.r.bones,{tint:null});};

    return [base.map(v=>+v.toFixed(2)), Object.keys(K).filter(k=>/FOLK|folk/i.test(k))];}catch(e){return 'ERR '+e.stack}})()`);
  log('setup', JSON.stringify(setup));
  const set = process.env.SET ? process.env.SET.split(';') : DEF; let lastWho = '';
  for (const s of set) {
    const [name, st, who, dist, az, ch, lh, fy] = s.split('|'), [state, t] = st.split(':');
    if (who !== lastWho) { const r = await ev(`(()=>{try{LU.make('${who}');return LU.list.length}catch(e){return 'ERR '+e.stack}})()`); log('make', who, r); lastWho = who; }
    // figures face +z (yaw 0); camera on a circle at azimuth az around the row centre
    const r = await ev(`(()=>{try{LU.pose('${st.split(':')[0]}',${+t || 0},${(+fy || 0) * Math.PI / 180});const b=LU.base,a=${+az}*Math.PI/180,d=${+dist};
      const c=[b[0]+Math.sin(a)*d,b[1]+${+ch},b[2]+Math.cos(a)*d],L=[b[0],b[1]+${+lh},b[2]];const dx=L[0]-c[0],dy=L[1]-c[1],dz=L[2]-c[2];
      K.cam.p=c;K.cam.yaw=Math.atan2(dx,dz);K.cam.pitch=Math.atan2(dy,Math.hypot(dx,dz));K.cam.fov=${who === 'fighters' && +dist < 3 ? 1.25 : .9};
      return [K.cam.yaw.toFixed(2),K.cam.pitch.toFixed(2)]}catch(e){return 'ERR '+e.stack}})()`);
    await ev('KG.step(1/60)'); await sleep(60); await ev('KG.step(1/60)');
    log(name, JSON.stringify(r)); await shot(`shots/16-real-${name}.jpg`);
  }
};
