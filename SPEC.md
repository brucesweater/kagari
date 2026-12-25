# KAGARI 篝之国 - build spec (read this first)

A third-person voxel action sandbox in the browser (one HTML file, WebGL2, no libraries). You run, climb and fly through a whole
country at REAL LIFE SCALE (1 cell = 0.25 m), play one of six ninja who hide as craftsmen, and can break, burn, flood, lift, throw
and repair every building.

## 0. Rules for everyone
- ORIGINAL WORK. Own names, people, crests, powers and look. Never copy or hint at characters, symbols, places or designs from any
  anime, manga, film or game (no leaf/cloud/eye crests, no headbands with metal plates, no faces carved in a cliff, no masks of
  animals, no hand-sign chakra vocabulary, no pickaxe/creeper/hotbar look). Take buildings from REAL historical Japanese and Chinese
  architecture and use their true sizes.
- Plain modern JavaScript, no modules, no packages. All files in src/ are joined in name order into ONE script, and the same text also
  runs inside the Web Worker. So: wrap your file's body in `{ ... }` or an IIFE, put public things on `K`, no other globals.
  Files numbered 00-19 are shared: no DOM, no Math.random, no Date. Deterministic: use the rng you are given, K.h2, K.h3, K.noise2.
- Files numbered 20 and up are page-only: wrap them in `if (K.IS_PAGE) { ... }` (20-worker.js excepted). build.mjs skips a file that fails `node --check`.
- Edit ONLY the files you own (section 5). If something in another file is wrong, work around it and say so in your final report.
- Save working code to disk early and often; never leave your file in a state that does not load (`node --check src/yourfile.js`).
- Other agents are working in this folder at the same time. Do not run git, do not delete things you did not make, do not start
  long-running servers. Never play sound (tools/shot.mjs is muted). Write pictures only to shots/, with your file's name as prefix.
- Look at your work: make a picture, Read it, fix what is wrong, repeat a few times. Do not stop at "it loads".
- Final report: at most 120 words. What exists, names other files need, what is unfinished or unverified. No code.

## 1. The country
Kagari (篝, "fire basket") keeps one great fire burning. Every place has its own fire basket. Positions are metres from the centre of
the crater lake; x east, z south, y up. Full table: K.SITES in src/02-land.js.
- hiwa (0,0) 火环镇: capital inside an old volcano crater. Lake surface y=64, square island (|x|,|z|<27, ground 67) with the Great Fire
  Tower. Seven terraces, each 20 m deep and 5 m higher (66,71,...,96), between crater radius 96 and 236 (K.craterR(x,z) is a rounded
  square, so streets run mostly along x and z). The stream falls down the north terraces (x within +-7, z<0) and leaves by a gorge in
  the south (x within +-8, z>0). Gates in the rim: east (232,0), west (-232,0), south road (72,232), north road (-64,-232).
- castle (430,-250) 墨城: black keep on a hill. Inner bailey flat 120 m for |r|<52, outer bailey 108 m to r 98, moat water 90 at r 103-121.
- shrine (-390,-290) 千门社: gates climb a ridge from (-352,-170) y 90 to (-440,-410) y 162.
- temple (-110,-620) 云泷寺: 80 m waterfall off a cliff at z about -662 (top 188, pool 108), pagoda beside the pool.
- thatch (450,370) 茅葺谷: farm village with steep thatched roofs in a bowl, rice terraces.
- yumoto (-480,140) 汤元: wooden hot-spring inns along a steaming creek, valley floor y about 92, runs east-west x -570..-380.
- bamboo (190,590) 竹海, cedars (-330,560) 神木林 (giant trees 45-60 m), volcano (690,-720) 熾火山 (crater lava 264 m), kiln village at its
  foot (610,-500), harbor (0,870) 舟津港 flat ground y 43, sea y 40 from z 884.
Mood: late autumn evening, mist, warm lantern light. Time of day moves.

## 2. Units
1 cell = 0.25 m (K.VPM = 4 cells per metre). Person 7 cells tall, 2-3 wide. The player is 0.6 m wide, 1.75 m tall, steps up 2 cells.
Doors at least 4 wide x 8 high (better 5-7 x 8-9). Rooms 10-12 cells high inside. Bay (ken) = 7 cells. Tatami 7x4. Streets 12-24 cells.
Posts 1-2 cells, walls 1, big timbers 2, castle stone walls many. Roof overhang 3-6. Stairs rise 1 cell per 1 cell (steep) or 2 cells.
World voxel = floor(metres*4). Placements snap to whole voxels and quarter turns only.

## 3. Shared code you can use (src/00-core.js .. 03-gen.js; read the header comments there when unsure)
- K.clamp lerp smooth(a,b,x) sat damp, K.h2(x,z,seed) K.h3 -> 0..1, K.rng(seed) -> f(), f.int(a,b) f.range f.pick f.chance,
  K.noise2 noise3 (-1..1), K.fbm2, K.ridge2, K.v3 K.m4 K.q4, K.on(name,fn) K.emit(name,data).
- Materials: ids in K.M.<name>: grass grassD grassDry moss forest dirt path mud clay sand gravel rake rock basalt cliff mossrock ash scoria
  snow | ishigaki ishiD granite graniteD cobble flag | cedar cedarV cedarD yakisugi beam beamL hinoki floor lacquer(red) lacquerB lattice bark
  barkD barkP | kawara kawaraD kawaraR copper shingle thatch thatchD (roof PAIRS: also <name>X, whose slope runs along x; roof() picks) ridge |
  plaster plasterO mudwall shoji shojiL(lit paper) glass amber tatami charcoal ember | indigo crimson linen persimmon pinecloth rope | iron
  rust bronze gold goldseam | lanternW lanternR fire lava | leafC leafG leafL leafP maple mapleO ginkgo sakura bamboo bambooL rice riceG |
  water spring fall(white falling water) ice. New ones: K.defMat(name, {...}) in your own file, at most 10 each (cap 250 in all).
- `new Vox(sx,sy,sz)`: x right, y up, z to the FRONT (front door at high z). v.ax, v.ay, v.az = anchor cell; ay = first cell above ground,
  so give buildings ay >= 2 with foundation below it. Methods: set get box(x,y,z,w,h,d,m) walls carve cyl tube ball line blit(other,x,y,z,
  turns) stairs rail roof(o) swap. m may be a function (x,y,z)=>id. K.AIR (255) carves the world empty (use it for rooms dug into a slope).
  roof(o): {x,z,w,d (incl. overhang), y, rise, type 'gable'|'hip'|'irimoya', axis, mat, curve, lift, g, wall, wallIn, thick, cut} - see its comment.
- K.def('group.name', (variant, rng) => Vox, {variants, use}) registers a prefab. Built lazily and cached; keep builds under 60 ms, landmarks under
  400 ms. K.prefab(name, variant) returns it.
- K.SITEBUILD.push(add => { add('group.name', xm, zm, {r, v, y, pad, dy}) }) places things (metres). r: 0 front faces south(+z), 1 east(+x),
  2 north, 3 west. y = ground height (default terrain). pad = metres of ground levelled around it (false = leave terrain alone).
- K.shape(x0,z0,x1,z1,(x,z,o)=>{o.h o.w o.top o.sub}) reshapes terrain inside your site. K.landH(x,z) = ground height there.
- K.natureCell, K.surface: owned by nature. K.free(x,z,m) = no building within m metres. K.roadAt, K.riverAt, K.craterR.

## 4. Building rules
- True proportions and construction: stone base, posts on a grid, beams, boards, plaster panels, lattice, paper windows, deep curved roofs with
  ridge tiles and end ornaments, rafters under the eaves. Vary the variants (width, colour, sign, roof, wear), not just the seed.
- Interiors are real: floors, stairs you can climb, rooms with furniture, shelves, hearths, futons, pots, and light. People walk in through the door.
- Lights: lanternW lanternR shojiL fire ember glow at night and light the surroundings. Warm, not everywhere: about 3-15 light clusters a building.
- Physics is real: any solid cell that does not touch the ground through other solid cells FALLS as soon as something near it breaks. So everything
  must be joined face to face (also lanterns, signs, upper floors). `node tools/check.mjs group.` must print "all good".
- Break-up looks better when a building is made of many thin parts (floors, walls, posts) and not solid blocks. Never fill the inside.
- Tools: `node tools/preview.mjs <prefab> --v 0 --sheet --out shots/x.png` (add --cuty N to look inside, --night), `node tools/preview.mjs --list town.`,
  `node tools/site.mjs <site or x,z> --size 160 --lod 1 --az 30 --el 30 --zoom 2 --out shots/y.png`, or `--eye x,y,z --look x,y,z --fov 60` from the street.

## 5. Files and owners
00-03 core (lead) | 10-nature.js nature | 11-town.js town houses | 12-hiwa.js town plan + Great Fire Tower | 13-castle.js castle + shrine |
14-places.js temple + harbour | 15-villages.js thatch + yumoto |
18-wilds.js bamboo tea house, cedar lookouts, kiln village, road bridges, wayside things, the fire baskets | 16-rig.js 17-fighters.js fighters |
20-worker.js 21-world.js 33-player.js 50-main.js build.mjs index.html engine | 22-render.js 24-fx.js renderer | 30-break.js destruction |
34-powers-a.js 35-powers-b.js powers | 36-life.js villagers, raiders, boss, quest | 40-audio.js 41-ui.js style.css sound and interface.

## 6. Engine contract (21-world.js, page only). Metres unless it says voxel
Levels of detail: column = 32x32 cells of 2^l voxels (K.genColumn(l,cx,cz,edits)), quadtree split while distance(player, node square) < split * node
size (split 2.5 low, 3.5 medium, 5 high). l 0..5.
- K.world.init() -> Promise; update(camPos, dt); ready (true when the first ring around the camera is loaded); progress 0..1.
- K.world.leaves: nodes to draw now: {lod,cx,cz,y0,ny,min:[x,y,z],max:[x,y,z],fade 0..1,gpu}. Engine calls K.gfx.uploadColumn(node,{o,c}) (Uint32Arrays, opaque and
  clear quads, chunk packing from 01-vox.js) and K.gfx.freeColumn(node).
- get(vx,vy,vz) material id from the finest loaded data (terrain estimate when nothing is loaded). set(vx,vy,vz,m) -> old id; edits are kept for ever, remeshing is
  batched and atomic per frame. col(cx,cz) -> level-0 {cx,cz,y0,ny,d 32*32*ny, o: untouched copy made at the first edit} or null. need(vx0,vz0,vx1,vz1) -> Promise when that
  voxel rectangle has level-0 data, at any distance from the player.
- ray(o,d,max,{liquid}) -> null or {t,p,n,vx,vy,vz,m}. sweep(body,dt): body {p feet centre, v, r .3, h 1.75, step .55} moves with collision, sets body.ground, wall (normal|null),
  water (depth m), ceil. groundAt(x,z,fromY).
- light: engine worker floods sky and lantern light on a 1 m grid (near, 128x128x128 m around the camera) and 4 m grid (far, 128x64x128 cells) and calls
  K.gfx.lightUpload(level, x,y,z, sx,sy,sz, rgBytes): wrapped texel position (world cell & 127 etc.). r = sky, g = lantern light. lightAt(x,y,z) -> [sky,block] 0..1.
- K.remesh job and K.world.bodyMesh(vox) -> Promise<{o,no,c,nc}> (object packing) use the workers.

## 7. Renderer contract (22-render.js, 24-fx.js, page only)
- K.gfx.init(canvas), render(cam, dt) with cam {p,yaw,pitch,fov}, resize, quality(0..3), stats {fps,ms,draws,quads,scale}, env {time hours, wind:[x,z], fog, flash}.
- mesh({o,no,c,nc}) -> handle, freeMesh(h). body(h, mat4, opt) and rig(h, Float32Array(16*bones), opt) queue ONE frame; matrices map the packed integer cell coordinates
  straight to world metres. opt {tint:[r,g,b], glow, flash, dissolve 0..1, alpha, ghost}.
- light(x,y,z,r,g,b,radius): dynamic light for this frame (32 nearest used). shake(strength, seconds).
- ribbon(points [[x,y,z,width]...], [r,g,b,a], {kind:'smooth|electric|water|gold|wind|fire', add}); shape(kind 'sphere|ring|cone|tube|disc', mat4, [r,g,b,a], {kind:'shock|shield|heat|water|gold|
  wind', t}) : one-frame effects.
- K.fx.puff(kind, x,y,z, {n,spread,vel,speed,size,life,color,up}) kinds dust smoke fire spark ember steam splash mist leaf petal glass gold ash bubble; K.fx.cubes([{p,v,m,s}]) bouncing
  voxel debris (GPU instanced, simple CPU physics against K.world.get, up to 6000); K.fx.def(kind, o); K.fx.update(dt).

## 8. Fighters and rig contract (16-rig.js, 17-fighters.js, DOM-free)
- Body parts are Vox models with one shared cell size per figure (0.05 m; a 1.72 m person is about 34 cells). K.Rig = class(def): .mesh() -> merged {o,no,c,nc} in object packing
  (positions are cell coordinates + 512 so limbs can extend both ways, bone index per vertex), .bones Float32Array(16*n) mapping those packed coordinates to world metres,
  .update(dt, m) with m {p:[x,y,z] feet, yaw, speed m/s, vy, ground, wall, water, fly, aimPitch, scale}, .play(action,{dur,hold,speed}), .stop(), .sock(name) -> [x,y,z] world ('handR',
  'handL','tool','head','chest','back','footR','footL').
- Locomotion: idle walk run sprint jump fall land roll wallrun climb glide swim. Actions: hit1 hit2 hit3 thrust raise slam throw channel spin kick hurt down rise cheer sit ride bow.
- Run style is a natural athletic sprint with pumping arms.
- K.FIGHTERS = {id: {id,en,zh,title:{en,zh},line:{en,zh},color,color2,hp,speed,jump,weight, moves:{lmb,q,e,r,f:{en,zh,desc:{en,zh},cd,cost}}, rig(): Rig}}. Ids: kiln stone kite tide bell mend.

## 9. Game state and interface contract
- K.game = {mode:'title|select|play|pause|map', time, timeRate, player, actors:[], bodies:[], lang:'en'|'zh', stats:{broken,mended,felled}, quest}. K.T(en,zh) picks the language.
- player/actor: {id,fighter,team,p,v,yaw,pitch,hp,hpMax,ki,kiMax,cd:{q,e,r,f} seconds left,cdMax,ground,rig,dead}.
- Events: 'hurt'{a,amount,at} 'kill'{a} 'break'{at,n,snd} 'collapse'{at,n} 'cast'{a,slot} 'toast'{en,zh} 'mode'{to} 'place'{id} (entering a K.SITES circle) 'quest'{...}.
- K.audio.init() after a click, play(name,{at,vol,rate}), loop(id,name,{at,vol}), stopLoop(id), music(mood), setOn(bool); ?silent=1 forces off.
- K.ui.init(), update(dt), toast(en,zh). The page runs in a sandboxed frame: no alert/confirm/prompt, no downloads, pointer lock and fullscreen may be refused (then hold-drag to look),
  localStorage may throw. Must also work with touch.
- URL flags for tests: ?silent=1 &auto=<fighter id> (skip menus) &at=x,y,z &yaw= &pitch= (radians) &time=18.5 &q=0..3 &free=1 (camera stays there). window.KG = {ready, K, step(seconds), warp(x,y,z,yaw,pitch), time(h)}.

## 10. Destruction contract (30-break.js, page only, but its logic must also run in Node against a mock world for tests)
Positions in metres. `power` is compared with material `hard` (0.4 paper .. 2 wood .. 5 stone .. 7 iron; 99 = never). o.by = the actor who did it.
- K.brk.sphere(x,y,z,r,power,o) -> n cells removed. Power fades towards the rim, ragged edge. o {by, push:[x,y,z], speed, fire 0..1, debris 0..1 (share thrown as cubes), only:(id)=>bool, quiet}.
- K.brk.capsule(p0,p1,r,power,o): beam or tunnel. K.brk.slash(p,dir,up,length,height,power,o): a thin flat cut (about 1-2 cells) for blades and jets.
- K.brk.material(x,y,z,r,test(id)=>bool,o): removes every matching cell in the radius (Resonance).
- K.brk.lift(x,y,z,{max}) -> body|null: tears loose the whole structure that contains the aimed cell (everything joined to it that is not natural ground) as ONE body, held by the caller (body.held = {p,q}) until K.brk.throw(body, v, spin). chunk(x,y,z,r) -> body: rips out a ball of material.
- K.brk.place([[vx,vy,vz,m]...], {grow: seconds, life: seconds, by}): builds new cells over time (walls, glass, ice, bamboo); with life they crumble afterwards.
- K.brk.mend(x,y,z,r,{time}) -> n: cells that were destroyed inside the radius fly back (reverse debris) and lock in, some along the old break lines as goldseam; also pulls fallen bodies and rubble of that structure back.
- K.brk.ignite(x,y,z,r), douse(x,y,z,r): fire spreads by material `burn`, turns wood to charcoal and eats it away, lights the night, makes structures fail.
- K.brk.hush(x,y,z,r,seconds): falling bodies and debris inside hang still, then go on. K.brk.impulse(x,y,z,r,v): pushes loose bodies and cubes.
- K.brk.bodies: falling pieces {p,q,v,w,mass,vox,handle,held,asleep}. Collapse is structural: pieces that lost their connection to the ground fall as rigid voxel bodies; towers whose remaining legs are too weak lean and topple
  towards the weak side; bodies hit the world and other buildings, dent them, break into smaller bodies, and finally settle as rubble cells in the world or crumble.
- K.hurt(x,y,z,r,amount,{by,push,kind,team}) damages actors (defined by 36-life.js; always guard: K.hurt && K.hurt(...)).

## 11. Powers contract (34-powers-a.js kiln stone kite, 35-powers-b.js tide bell mend)
- K.powers.def(fighterId, slot, {down(p), hold(p,dt), up(p), aimRange}) and K.powers.cast(player, slot, phase) with cooldowns and energy from K.FIGHTERS[id].moves; K.powers.update(dt) runs live effects (K.powers.add({t:0, update(dt)->false when done})).
  The shared part lives at the top of 34-powers-a.js. p.aim = {o,d,hit} is the ray from the screen centre. Every power must change the world visibly, look spectacular, feel heavy (wind-up, hit-stop, camera shake, light, sound) and be readable.
- Life contract (36-life.js): K.life.update(dt); townsfolk who live, flee and take cover; Moth Clan raiders; the boss Namazu (the giant earthquake catfish of folklore, swims through the ground); the quest of the nine fire baskets (K.BEACONS).

## 12. Second round: how to work now
The whole game runs. src/ = live files (each has one owner), base/ = a frozen working copy of all of them (never edit base/).
- Look at your changes with `node tools/try.mjs <tag> <your files, comma separated> --query "silent=1&auto=kiln&at=150,0&time=18" --wait "window.KG&&KG.ready" --steps tools/<your-steps>.mjs`. It builds your files from src/ and everybody
  else's from base/, so nobody can break your test. tools/moves.mjs and tools/smoke.mjs are examples of step files ({ev, shot, sleep, log, key, mouse}). KG.step(s) advances the game; let the workers answer with `await sleep(20)` between steps of 0.25 s.
- At most 4 test browsers run at once on this Mac, others wait in line: do several things in ONE run, take 4-8 pictures, put them on one sheet with tools/sheet.mjs and Read that one sheet. Width 1280 is enough.
- Good filming spots: town street `at=150,0` (yaw 1.57 looks east, -1.57 to the lake), lake front `at=0,104`, castle `at=430,-200`, pagoda `at=-60,-600`, harbour `at=30,870`, hot springs `at=-440,140`, farm village `at=430,330`. KG.warp(x,y,z,yaw,pitch).
- Time box: 18 minutes of wall-clock from your first command (run `date` first). At the end your file must load (`node --check`) and be better than before. Do the most visible faults first. Do not run git.
- Powers are one file per fighter: 35-kiln.js 35-stone.js 35-kite.js 35-tide.js 35-bell.js 35-mend.js.
- Final report: at most 90 words: what is better, what is still wrong, what you did not check.
