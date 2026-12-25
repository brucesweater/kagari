'use strict';
/* KAGARI town houses (prefabs town.*). Edo/Meiji merchant town architecture at true scale (1 cell = 0.25 m).
   Every prefab faces +z (street side = high z). ay = 2: cells y 0..1 are foundation / doma below street level.
   Levels: doma (earth floor) cell y=1, people stand at y=2; raised rooms floor cells y=2..3, stand at y=4;
   ground storey ceiling slab y=15; upper rooms stand at y=16. */
{
  const Vox = K.Vox, D = K.defMat;
  // own materials (10)
  D('twNamako', { c: '#2a2c30', c2: '#ece6d8', pat: 'shoji', rough: .5, spec: .4, hard: 2.5, snd: 'stone', mass: 1.4 });
  D('twKuro', { c: '#252527', c2: '#323234', pat: 'plaster', rough: .35, spec: .5, hard: 1.6, snd: 'stone', mass: 1 });
  D('twTile', { c: '#6fa3ad', c2: '#e4eeec', pat: 'ashlar', rough: .2, spec: .8, hard: 3, snd: 'stone', mass: 2 });
  D('twBrick', { c: '#7a3b2c', c2: '#8f4c39', pat: 'ashlar', hard: 4, snd: 'stone', mass: 2 });
  D('twYellow', { c: '#d6ae35', c2: '#e6c457', pat: 'cloth', hard: .3, burn: 1, snd: 'cloth', mass: .1 });
  D('twViolet', { c: '#5b3a6b', c2: '#6c4a7c', pat: 'cloth', hard: .3, burn: 1, snd: 'cloth', mass: .1 });
  D('twBooks', { c: '#5a3a2a', c2: '#c8b48a', pat: 'plankV', hard: .8, burn: 1, snd: 'cloth', mass: .4 });
  D('twPot', { c: '#d6d0c0', c2: '#46668a', pat: 'glass', rough: .3, spec: .7, hard: .8, snd: 'glass', mass: 1.2 });
  D('twFish', { c: '#8d9ca5', c2: '#c9d3d8', pat: 'metal', rough: .3, spec: .8, hard: .3, snd: 'earth', mass: .8 });
  D('twSweet', { c: '#f0d6de', c2: '#9ccf8f', pat: 'cobble', rough: .6, hard: .3, snd: 'earth', mass: .5 });

  const AIR = 255;
  let M = K.M;
  const def = (n, f, variants, use) => K.def('town.' + n, (vr, rng) => { M = K.M; return f(vr, rng); }, { variants, use });
  const mk = (sx, sy, sz) => { const v = new Vox(sx, sy, sz); v.ay = 2; return v; };
  const solid = (v, x, y, z) => { const c = v.get(x, y, z); return c && c !== AIR; };
  const topAt = (v, x, z) => { for (let b = v.sy - 1; b >= 0; b--) if (solid(v, x, b, z)) return b; return -1; };
  // fill m upwards from y until something solid is met (posts up to a roof, ropes up to a ceiling)
  const upTo = (v, x, y, z, m) => { for (let b = y; b < v.sy && !solid(v, x, b, z); b++) v.set(x, b, z, m); };
  // 6-connected line (every step shares a face with the last) so braces never float
  const line6 = (v, p, q, m) => { const c = p.slice(), D = [q[0] - p[0], q[1] - p[1], q[2] - p[2]]; v.set(c[0], c[1], c[2], m);
    while (c[0] !== q[0] || c[1] !== q[1] || c[2] !== q[2]) { let bi = -1, bf = 2; for (let i = 0; i < 3; i++) if (c[i] !== q[i]) { const f = (c[i] - p[i]) / D[i]; if (f < bf) { bf = f; bi = i; } } c[bi] += Math.sign(D[bi]); v.set(c[0], c[1], c[2], m); } };

  /* ------------------------------------------------------------ small furniture ------------------------------------------------------------ */
  const F = {
    // tansu chest; f = side its drawers face: 'z+','z-','x+','x-'
    chest(v, x, y, z, w, h, d, f = 'z+', m = M.cedarD) { v.box(x, y, z, w, h, d, m); const fz = f === 'z+' ? z + d - 1 : f === 'z-' ? z : -1, fx = f === 'x+' ? x + w - 1 : f === 'x-' ? x : -1;
      for (let b = y; b < y + h; b += 2) { if (fz >= 0) v.set(x + (w >> 1), b, fz, M.iron); else v.set(fx, b, z + (d >> 1), M.iron); } },
    futon(v, x, y, z, w = 4, l = 7, along = 'z', m = M.indigo) { if (along === 'z') { v.box(x, y, z, w, 1, l, m); v.box(x, y, z, w, 1, 2, M.linen); } else { v.box(x, y, z, l, 1, w, m); v.box(x, y, z, 2, 1, w, M.linen); } },
    table(v, x, y, z, w, d, m = M.lacquerB) { v.box(x, y, z, 1, 1, 1, m); v.box(x + w - 1, y, z, 1, 1, 1, m); v.box(x, y, z + d - 1, 1, 1, 1, m); v.box(x + w - 1, y, z + d - 1, 1, 1, 1, m); v.box(x, y + 1, z, w, 1, d, m); },
    cushion(v, x, y, z, m = M.crimson) { v.box(x, y, z, 2, 1, 2, m); },
    // sunken hearth; y = floor cell row (top of floor), ceil = slab row above
    irori(v, x, y, z, ceil) { v.box(x, y, z, 5, 1, 5, M.beam); v.box(x + 1, y, z + 1, 3, 1, 3, M.ash); v.set(x + 2, y, z + 2, M.ember); if (ceil) { for (let b = y + 3; b < ceil; b++) v.set(x + 2, b, z + 2, M.rope); v.box(x + 2, y + 2, z + 2, 1, 1, 1, M.iron); v.set(x + 1, y + 2, z + 2, M.iron); } },
    // kamado stove; stands on the floor at y
    kamado(v, x, y, z, n = 2) { v.box(x, y, z, 4 * n + 1, 3, 4, M.clay); for (let i = 0; i < n; i++) { v.set(x + 2 + 4 * i, y, z + 3, M.ember); v.set(x + 2 + 4 * i, y + 3, z + 1, M.iron); v.set(x + 2 + 4 * i, y + 3, z + 2, M.iron); v.set(x + 1 + 4 * i, y + 3, z + 2, M.lacquerB); } },
    andon(v, x, y, z) { v.set(x, y, z, M.beam); v.set(x, y + 1, z, M.lanternW); },
    pot(v, x, y, z, m = M.twPot) { v.set(x, y, z, m); },
    // wall shelf against a wall plane; along 'x' (runs along x, wall on side zw) or 'z'
    shelf(v, x, y, z, len, along, rng, goods = [M.twPot, M.clay, M.iron, M.lacquerB], levels = [3, 6, 9]) {
      for (const h of levels) for (let i = 0; i < len; i++) { const X = along === 'x' ? x + i : x, Z = along === 'x' ? z : z + i; v.set(X, y + h, Z, M.beamL); if (rng.chance(.55)) v.set(X, y + h + 1, Z, rng.pick(goods)); }
      for (let i = 0; i < len; i += Math.max(2, len - 1)) { const X = along === 'x' ? x + i : x, Z = along === 'x' ? z : z + i; v.box(X, y, Z, 1, levels[levels.length - 1], 1, M.beamL); } },
    // hanging lantern under something solid at yTop (rope from yTop down)
    hang(v, x, yTop, z, len, m = M.lanternR) { for (let b = yTop - len + 2; b <= yTop; b++) v.set(x, b, z, M.rope); v.box(x, yTop - len, z, 1, 2, 1, m); },
    // lantern hung from whatever is above (ceiling, roof underside): lantern bottom at y
    hangUp(v, x, y, z, m = M.lanternW) { v.box(x, y, z, 1, 2, 1, m); upTo(v, x, y + 2, z, M.rope); },
    barrel(v, x, y, z, r = 1.5, h = 4, m = M.cedar) { v.cyl(x, y, z, r, h, (a, b) => b === y + 1 || b === y + h - 2 ? M.rope : m); },
    // vertical banner (nobori) on a pole; cloth hangs on +x side of the pole
    nobori(v, x, y, z, h, cloth, mark) { v.box(x, y, z, 1, h, 1, M.bamboo); v.box(x + 1, y + h - 14, z, 3, 13, 1, cloth); v.box(x + 1, y + h - 1, z, 4, 1, 1, M.bamboo); if (mark) { v.set(x + 2, y + h - 5, z, mark); v.set(x + 2, y + h - 9, z, mark); } },
  };

  /* ------------------------------------------------------------ structure ------------------------------------------------------------ */
  // walls of one storey band y0..y1 around rectangle x0..x1, z0..z1 (inclusive). posts every ken (7). low = wainscot height
  function walls(v, x0, x1, z0, z1, y0, y1, wall, low = 4, lowM = M.cedarV) {
    const cell = (x, y, z, post) => v.set(x, y, z, post || y === y1 ? M.beam : y - y0 < low ? lowM : wall);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) { const p = (x - x0) % 7 === 0 || x === x1; cell(x, y, z0, p); cell(x, y, z1, p); }
    for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) { const p = (z - z0) % 7 === 0 || z === z1; cell(x0, y, z, p); cell(x1, y, z, p); }
  }
  /* a building block: foundation, raised floor, ground storey, optional upper storey, roof.
     b: {x0,x1,z0,z1, up: upper wall height (0 = one storey), h1: ground storey wall top (default 15), wall, roof: {mat,type,fov,bov,sov,rise,axis,lift,curve}, floor: tatami|floor} */
  function block(v, b) {
    const { x0, x1, z0, z1 } = b, w = x1 - x0 + 1, d = z1 - z0 + 1, h1 = b.h1 || 15, wall = b.wall || M.plaster;
    v.carve(x0, 2, z0, w, h1 + (b.up || 0) - 1, d);
    v.box(x0, 0, z0, w, 1, d, M.ishiD); v.box(x0, 1, z0, w, 1, d, M.path); v.walls(x0, 1, z0, w, 1, d, M.graniteD);
    if (b.raised !== false) v.box(x0 + 1, 2, z0 + 1, w - 2, 2, d - 2, (x, y) => y === 2 ? M.floor : (b.floor || M.tatami));
    walls(v, x0, x1, z0, z1, 2, h1, wall, b.low ?? 5, b.lowM || M.cedarV);
    let yt = h1;
    if (b.up) { v.box(x0, h1, z0, w, 1, d, M.floor); walls(v, x0, x1, z0, z1, h1 + 1, h1 + b.up, b.wall2 || wall, 2, M.beam); yt = h1 + b.up; v.box(x0, yt, z0, w, 1, d, (x, y, z) => x === x0 || x === x1 || z === z0 || z === z1 || (x - x0) % 7 === 0 ? M.beam : undefined); }
    else v.box(x0, yt, z0, w, 1, d, (x, y, z) => x === x0 || x === x1 || z === z0 || z === z1 || (x - x0) % 7 === 0 ? M.beam : undefined);
    const r = b.roof || {}, fov = r.fov ?? 4, bov = r.bov ?? 4, sov = r.sov ?? 1, ax = r.axis || 'x';
    const rx = Math.max(0, x0 - sov), rz = Math.max(0, z0 - bov), rw = Math.min(v.sx, x1 + sov + 1) - rx, rd = Math.min(v.sz, z1 + fov + 1) - rz;
    const span = ax === 'x' ? rd : rw, rise = r.rise ?? Math.round(span * (r.pitch ?? .32));
    const H = v.roof({ x: rx, z: rz, w: rw, d: rd, y: yt - 1, rise, type: r.type || 'gable', axis: ax, mat: r.mat || 'kawara', curve: r.curve ?? .3, lift: r.lift ?? 0, wall: b.gable || wall, over: sov, wallIn: r.type && r.type !== 'gable' ? undefined : (ax === 'x' ? [sov, Math.min(fov, bov)] : [Math.min(fov, bov), sov]), g: r.g });
    if ((r.mat || 'kawara') === 'shingle') for (let z = rz + 2; z < rz + rd - 1; z += 5) for (let x = rx + 1 + ((z * 7) % 3); x < rx + rw - 1; x += 2 + Math.floor(K.h2(x, z, 11) * 3)) { const h = H(x, z); if (h > 0 && K.h2(z, x, 12) < .8) v.set(x, h + 1, z, K.h2(x, z, 13) < .5 ? M.mossrock : M.granite); }
    return { yt, H, h1 };
  }
  // pent roof (hisashi) along the front at height y, depth n, from x0..x1, wall plane z
  function hisashi(v, x0, x1, z, y, n = 5, mat = 'kawara') {
    const m = M[mat] ?? M.kawara;
    for (let k = 1; k <= n; k++) { const yy = y - Math.floor((k - 1) / 2); v.box(x0, yy, z + k, x1 - x0 + 1, 1, 1, m); if (k < n) v.box(x0, yy - 1, z + k, x1 - x0 + 1, 1, 1, (x) => (x - x0) % 3 === 0 ? M.beam : undefined); }
    v.box(x0, y + 1, z + 1, x1 - x0 + 1, 1, 1, M.ridge);
  }
  // lattice (koshi) between x0..x1 in plane z, y0..y1
  function koshi(v, x0, x1, z, y0, y1, slat = M.cedarD, step = 2) {
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) v.set(x, y, z, y === y0 || y === y1 || (x - x0) % step === 0 ? slat : AIR);
  }
  // insect-cage window (mushiko) in a wall plane z
  function mushiko(v, x0, x1, z, y0, y1, m = M.plaster) { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) v.set(x, y, z, (x - x0) % 2 === 0 || y === y0 || y === y1 ? m : AIR); }
  // paper window / panel in a wall plane, lit or dark
  function pane(v, x0, x1, z, y0, y1, lit, along = 'x') { const m = lit ? M.shojiL : M.shoji; for (let i = x0; i <= x1; i++) for (let y = y0; y <= y1; y++) along === 'x' ? v.set(i, y, z, m) : v.set(z, y, i, m); }
  // partition wall (fusuma / shoji / plaster) with a door gap. along 'x' at plane z, or 'z' at plane x
  function part(v, a0, a1, p, y0, y1, along, m, gap0 = -1, gapW = 5) {
    for (let i = a0; i <= a1; i++) for (let y = y0; y <= y1; y++) { const inGap = i >= gap0 && i < gap0 + gapW && y < y0 + 8; const mm = y === y1 || y === y0 + 8 || i === a0 || i === a1 ? M.beam : inGap ? AIR : m; along === 'x' ? v.set(i, y, p, mm) : v.set(p, y, i, mm); }
  }
  const door = (v, x0, w, z, y0, h = 9) => { v.carve(x0, y0, z, w, h, 1); v.box(x0 - 1, y0, z, 1, h + 1, 1, M.beam); v.box(x0 + w, y0, z, 1, h + 1, 1, M.beam); v.box(x0 - 1, y0 + h, z, w + 2, 1, 1, M.beam); };
  const noren = (v, x0, w, z, yTop, m, mark) => { for (let x = x0; x < x0 + w; x++) if ((x - x0) % 3 !== 2 || w < 4) v.box(x, yTop - 3, z, 1, 4, 1, m); if (mark) v.set(x0 + (w >> 1), yTop - 2, z, mark); };
  // signboard on the face of the wall (plane z = front+1), colour board with a simple mark
  function sign(v, x0, w, y0, h, z, bg, mark, shape) {
    v.box(x0, y0, z, w, h, 1, M.cedarD); v.box(x0 + 1, y0 + 1, z, w - 2, h - 2, 1, bg);
    const cx = x0 + (w >> 1), cy = y0 + (h >> 1);
    if (shape === 'disc') v.box(cx - 1, cy - 1, z, 3, 3, 1, (x, y) => (x === cx - 1 || x === cx + 1) && (y === cy - 1 || y === cy + 1) ? undefined : mark);
    else if (shape === 'bar') v.box(cx - 1, y0 + 1, z, 3, h - 2, 1, (x) => x === cx ? mark : undefined);
    else if (shape === 'diam') { v.set(cx, cy + 1, z, mark); v.set(cx - 1, cy, z, mark); v.set(cx + 1, cy, z, mark); v.set(cx, cy - 1, z, mark); }
    else if (shape === 'steps') { for (let i = 0; i < w - 2; i++) v.set(x0 + 1 + i, y0 + 1 + Math.min(h - 3, i >> 1), z, mark); }
    else v.box(cx - 1, cy, z, 3, 1, 1, mark);
  }
  // standing board sign on a pent roof (yane-kanban): two posts from roof cells
  function roofSign(v, x0, w, z, yBase, h, bg, mark, shape) { sign(v, x0, w, yBase + 1, h, z, bg, mark, shape); v.box(x0, yBase - 1, z, 1, 2, 1, M.cedarD); v.box(x0 + w - 1, yBase - 1, z, 1, 2, 1, M.cedarD); }

  /* ------------------------------------------------------------ machiya core ------------------------------------------------------------
     o: {W body width, Df front block depth, gap garden depth, Db back block depth, up (upper wall height), side 0 left/1 right passage,
         wall, roof mat, front 'koshi'|'open'|'house', lit: 0..1, wear} -> {v, info} */
  function machiya(rng, o) {
    const W = o.W, ov = 4, Df = o.Df, gap = o.gap || 0, Db = o.Db || 0, up = o.up ?? 8;
    const sx = W + 2, sz = ov + Db + gap + Df + ov, sy = 16 + up + Math.round((Df + 8) * .34) + 6;
    const v = mk(sx, sy, sz), x0 = 1, x1 = W, zf = sz - 1 - ov, zb0 = ov, zb1 = ov + Db - 1, zfa = zf - Df + 1;
    const wall = o.wall || M.plaster, rm = o.roof || 'kawara', lit = o.lit ?? .5;
    const side = o.side ?? 0, pw = 6, px0 = side ? x1 - pw : x0 + 1, px1 = px0 + pw - 1; // passage interior cells
    const rx0 = side ? x0 + 1 : px1 + 2, rx1 = side ? px0 - 2 : x1 - 1;                 // room interior cells
    // garden / back yard
    if (Db || gap) { v.box(x0, 0, zb0, W, 1, sz - 2 * ov, M.ishiD); v.box(x0, 1, zb0, W, 1, sz - 2 * ov, M.path); }
    const fb = block(v, { x0, x1, z0: zfa, z1: zf, up, wall, roof: { mat: rm, fov: ov, bov: gap ? 2 : ov, lift: o.lift || 0 }, wall2: o.wall2 });
    // passage: doma floor (no raised floor), open to the roof behind the front rooms (fukinuke)
    v.box(px0, 2, zfa + 1, pw, 2, Df - 2, AIR);
    part(v, zfa + 1, zf - 1, side ? px0 - 1 : px1 + 1, 2, 14, 'z', M.shoji, zfa + 3, 5);
    for (let y = 2; y < 4; y++) for (let z = zfa + 1; z < zf; z++) v.set(side ? px0 - 1 : px1 + 1, y, z, M.cedarD);
    const keep = Math.min(10, Df - 8);
    v.carve(px0, 15, zfa + 1, pw, 1, Df - 2 - keep); for (let z = zfa + 2; z < zf - keep; z += 5) v.box(px0, 15, z, pw, 1, 1, M.beam);
    F.kamado(v, px0 + 1, 2, zfa + 1, 1); v.set(px0 + 5, 2, zfa + 2, M.twPot); v.set(px0 + 5, 3, zfa + 2, M.twPot); v.box(px0 + pw - 1, 2, zfa + 7, 1, 4, 1, M.cedar); v.set(px0 + pw - 1, 6, zfa + 7, M.twPot);
    // front room (mise) and back room (daidokoro / living)
    const zm = zf - 8;
    part(v, rx0, rx1, zm, 4, 14, 'x', M.shoji, rx0 + 2, 5);
    // stair chest climbing toward the back (-z) in the back room, along the passage wall
    const sxs = side ? rx1 - 2 : rx0; v.stairs(sxs, 4, zm - 1, 3, 11, 3, M.cedarD, 1, true); v.carve(sxs, 15, zm - 11, 3, 1, 10);
    // back room: hearth, chests, shelf
    if (zm - zfa > 11) F.irori(v, Math.round((rx0 + rx1) / 2) - (side ? 4 : -1), 3, zm - 9, 15);
    F.chest(v, side ? rx0 : rx1 - 1, 4, zfa + 1, 2, 6, 4, side ? 'x+' : 'x-');
    F.shelf(v, side ? rx0 : rx1, 4, zfa + 6, 4, 'z', rng);
    F.andon(v, side ? rx0 + 1 : rx1 - 1, 4, zm - 2);
    // upper floor: rooms with futons; front low wall gets mushiko windows
    F.futon(v, side ? rx0 + 1 : rx1 - 4, 16, zf - 9, 4, 7); F.futon(v, side ? rx0 + 6 : rx1 - 9, 16, zf - 9, 4, 7, 'z', M.crimson);
    F.chest(v, side ? rx0 : rx1 - 1, 16, zfa + 1, 2, 5, 3, side ? 'x+' : 'x-'); F.cushion(v, Math.round((rx0 + rx1) / 2), 16, zfa + 4);
    part(v, x0 + 1, x1 - 1, zm, 16, 15 + up - 1, 'x', M.shoji, side ? x1 - 9 : x0 + 3, 5);
    const lu = rng.chance(lit);
    for (let x = x0 + 2; x + 5 < x1; x += 7) { mushiko(v, x, x + 4, zf, 17, 15 + up - 2, o.cage || M.plaster); if (lu && x < x0 + 10) pane(v, x, x + 4, zf - 1, 17, 15 + up - 2, true); }
    if (rng.chance(.6)) pane(v, x0 + 3, x0 + 6, zfa, 18, 15 + up - 2, rng.chance(lit));
    hisashi(v, x0, x1, zf, 15, 5, o.hisashi || (rm === 'shingle' ? 'shingle' : rm === 'copper' ? 'copper' : 'kawara'));
    // front at street level: drip-line stones under the eave
    v.box(x0, 1, zf + 1, W, 1, ov, M.flag);
    const dx = side ? px0 : px0; door(v, dx, 5, zf, 2, 9);
    if (o.front !== 'open') {
      const a = side ? x0 + 1 : px1 + 2, b = side ? px0 - 2 : x1 - 1;
      koshi(v, a, b, zf, 4, 13, o.slat || M.cedarD, o.fine ? 1 + (o.fine & 1) : 2);
      if (rng.chance(lit)) pane(v, a, b, zf - 2, 6, 12, true);
      noren(v, dx, 5, zf + 1, 11, o.noren || M.indigo, o.mark);
    }
    // inner garden: stones, lantern, maple, washbasin; back block with engawa
    if (gap) {
      const gz0 = zb1 + 1, gz1 = zfa - 1;
      v.walls(x0, 1, gz0, W, 1, gz1 - gz0 + 1, M.graniteD); v.box(x0, 2, gz0, 1, 12, gz1 - gz0 + 1, M.mudwall); v.box(x1, 2, gz0, 1, 12, gz1 - gz0 + 1, M.mudwall);
      v.box(x0 + 2, 1, gz0 + 1, W - 4, 1, gz1 - gz0 - 1, M.moss);
      for (let z = gz0 + 1; z < gz1; z += 2) v.set(px0 + 2 + (z & 1), 1, z, M.flag);
      const gx = side ? x0 + 4 : x1 - 5; v.box(gx, 2, gz0 + 2, 2, 1, 2, M.granite); v.box(gx, 3, gz0 + 2, 1, 2, 1, M.granite); v.box(gx - 1, 5, gz0 + 1, 3, 1, 3, M.granite); v.set(gx, 6, gz0 + 2, M.granite);
      v.set(gx, 4, gz0 + 3, M.granite); v.set(gx + 3, 2, gz1 - 2, M.mossrock); v.set(gx + 3, 3, gz1 - 2, M.water);
      const tx = side ? x0 + 9 : x1 - 9; v.box(tx, 2, gz0 + 3, 1, 8, 1, M.bark); v.ball(tx, 11, gz0 + 3, 3, 2.2, 2, (a, b, c) => K.h3(a, b, c, 4) < .5 ? M.maple : M.mapleO); v.box(tx, 10, gz0 + 3, 1, 1, 1, M.bark);
      if (Db) {
        const bb = block(v, { x0, x1, z0: zb0, z1: zb1, up: o.upBack || 0, wall, roof: { mat: o.roofBack || rm, fov: 2, bov: ov } });
        // engawa veranda facing the garden, sliding shoji front
        for (let x = x0 + 1; x < x1; x++) for (let y = 4; y < 14; y++) v.set(x, y, zb1, (x - x0) % 7 === 0 ? M.beam : y > 12 ? M.beam : (x > px1 + 2 && x < px1 + 9) || (side && x > rx0 && x < rx0 + 7) ? AIR : M.shoji);
        v.box(x0 + 1, 3, zb1 + 1, W - 2, 1, 2, M.floor); v.box(x0 + 1, 2, zb1 + 2, 1, 1, 1, M.beam);
        // tokonoma alcove with scroll + flowers, low table, cushions
        const tk = side ? x1 - 9 : x0 + 2; v.box(tk, 4, zb0 + 1, 7, 1, 3, M.lacquerB); v.box(tk + 3, 6, zb0 + 1, 2, 6, 1, M.linen); v.set(tk + 3, 8, zb0 + 1, M.indigo); v.set(tk + 1, 5, zb0 + 2, M.twPot); v.set(tk + 1, 6, zb0 + 2, M.mapleO);
        F.table(v, Math.round(W / 2) - 2, 4, zb0 + 4, 5, 3); F.cushion(v, Math.round(W / 2) - 1, 4, zb0 + 8);
        if (Db > 10) F.futon(v, side ? x0 + 2 : x1 - 6, 4, zb0 + 1, 4, 7, 'z', M.pinecloth);
        F.andon(v, side ? x0 + 2 : x1 - 2, 4, zb1 - 2);
        if (o.upBack) { F.futon(v, x0 + 3, 16, zb0 + 2, 4, 7); v.stairs(side ? x0 + 1 : x1 - 3, 4, zb1 - 2, 2, 11, 3, M.cedarD, 1, true); v.carve(side ? x0 + 1 : x1 - 3, 15, zb1 - 12, 2, 1, 10); if (rng.chance(lit)) pane(v, x0 + 3, x0 + 7, zb1, 17, 15 + o.upBack - 2, true); }
        // roofed corridor along the passage side wall
        const cx = side ? x1 - 1 : x0 + 1; v.box(cx, 2, gz0, 1, 2, gz1 - gz0 + 1, M.floor);
      } else {
        v.box(x0, 1, zb0, W, 1, 1, M.graniteD); v.box(x0, 2, zb0, W, 12, 1, M.mudwall); v.box(x0, 14, zb0, W, 1, 1, M.kawaraD);
      }
    }
    // wear: soot and a few missing tiles / patched plaster
    if (o.wear) for (let i = 0; i < 10 + o.wear * 20; i++) { const x = rng.int(x0, x1), y = rng.int(4, 14 + up), z = rng.pick([zf, zfa]); const c = v.get(x, y, z); if (c === wall) v.set(x, y, z, rng.chance(.5) ? M.mudwall : M.plasterO); }
    return { v, x0, x1, zf, zfa, zm, px0, px1, rx0, rx1, side, up, sx, sz };
  }

  /* ------------------------------------------------------------ town.machiya ------------------------------------------------------------ */
  const MACH = [
    { W: 26, Df: 22, gap: 6, Db: 10, up: 8, side: 0, wall: 'plaster', roof: 'kawara', noren: 'indigo', fine: 1 },
    { W: 22, Df: 22, gap: 6, Db: 10, up: 8, side: 1, wall: 'mudwall', roof: 'shingle', noren: 'persimmon', cage: 'twKuro' },
    { W: 32, Df: 22, gap: 7, Db: 11, up: 11, side: 0, wall: 'twKuro', wall2: 'plaster', roof: 'kawaraD', noren: 'twViolet', upBack: 9 },
    { W: 20, Df: 24, gap: 6, Db: 9, up: 8, side: 1, wall: 'plaster', roof: 'kawara', noren: 'pinecloth', fine: 2 },
    { W: 28, Df: 22, gap: 7, Db: 11, up: 9, side: 0, wall: 'plasterO', roof: 'copper', noren: 'indigo', cage: 'plasterO' },
    { W: 24, Df: 22, gap: 7, Db: 10, up: 8, side: 1, wall: 'yakisugi', wall2: 'plaster', roof: 'kawaraD', noren: 'crimson', wear: 1 },
  ];
  def('machiya', (vr, rng) => { const p = MACH[vr], o = { ...p, wall: M[p.wall], wall2: p.wall2 && M[p.wall2], noren: M[p.noren], cage: p.cage && M[p.cage], lit: .6 };
    const r = machiya(rng, o); if (vr % 2 === 0) { const fz = r.zf + 1; F.hang(r.v, r.px0 - 1, 14, fz, 4, M.lanternW); } if (vr === 3) { r.v.box(r.x1 - 4, 2, r.zf + 1, 3, 2, 2, M.cedar); r.v.set(r.x1 - 3, 4, r.zf + 1, M.leafG); } return r.v; }, 6, 'house');

  /* ------------------------------------------------------------ town.shop ------------------------------------------------------------
     open front: shutters folded up, mise-dai display board, goods of the trade inside and out */
  const TRADES = ['noodle', 'tea', 'dyer', 'lantern', 'sweets', 'potter', 'umbrella', 'fish', 'books', 'tools'];
  const SHOPP = {
    noodle: { W: 26, noren: 'indigo', sign: 'linen', mark: 'indigo', shape: 'disc', roof: 'kawara' },
    tea: { W: 24, noren: 'pinecloth', sign: 'pinecloth', mark: 'linen', shape: 'diam', roof: 'kawaraD' },
    dyer: { W: 30, noren: 'twViolet', sign: 'indigo', mark: 'linen', shape: 'bar', roof: 'shingle' },
    lantern: { W: 22, noren: 'crimson', sign: 'crimson', mark: 'linen', shape: 'disc', roof: 'kawara' },
    sweets: { W: 20, noren: 'linen', sign: 'twSweet', mark: 'crimson', shape: 'diam', roof: 'copper' },
    potter: { W: 28, noren: 'persimmon', sign: 'clay', mark: 'twPot', shape: 'disc', roof: 'shingle' },
    umbrella: { W: 24, noren: 'twYellow', sign: 'crimson', mark: 'twYellow', shape: 'steps', roof: 'kawara' },
    fish: { W: 22, noren: 'indigo', sign: 'linen', mark: 'twFish', shape: 'bar', roof: 'kawaraD' },
    books: { W: 24, noren: 'pinecloth', sign: 'lacquerB', mark: 'gold', shape: 'steps', roof: 'kawara' },
    tools: { W: 28, noren: 'cedarD', sign: 'iron', mark: 'linen', shape: 'bar', roof: 'shingle' },
  };
  function shop(vr, rng) {
    const t = TRADES[vr], p = SHOPP[t], wall = [M.plaster, M.mudwall, M.twKuro, M.plaster][vr % 4];
    const r = machiya(rng, { W: p.W, Df: 22, gap: 6, Db: vr % 3 === 0 ? 0 : 10, up: 8 + (vr % 2), side: vr % 2, wall, roof: p.roof, front: 'open', lit: .6, wear: vr % 3 === 2 ? 1 : 0 });
    const { v, x0, x1, zf, zm } = r, side = r.side, a = side ? x0 + 1 : r.px1 + 2, b = side ? r.px0 - 2 : x1 - 1;
    // open front: shop floor reaches the street; folding shutters hang above, display board below
    v.carve(a, 4, zf, b - a + 1, 10, 1); v.box(a, 13, zf, b - a + 1, 1, 1, M.cedarD); v.box(a, 2, zf, b - a + 1, 2, 1, M.cedarD);
    v.box(a, 3, zf + 1, b - a + 1, 1, 2, M.floor); v.box(a, 2, zf + 2, 1, 1, 1, M.beam); v.box(b, 2, zf + 2, 1, 1, 1, M.beam);
    noren(v, r.px0, 5, zf + 1, 11, M[p.noren]);
    // big sign under the eaves and a roof sign on the pent roof
    roofSign(v, Math.round((x0 + x1) / 2) - 5, 11, zf + 3, 14, 7, M[p.sign], M[p.mark], p.shape);
    const cx = Math.round((a + b) / 2), fz = zf - 1, iz = zm + 1;    // shop room: z from iz..fz
    const G = TRADE_GOODS[t]; G(v, rng, { a, b, cx, fz, iz, zf, x0, x1, px0: r.px0, px1: r.px1, side, zm });
    return v;
  }
  const TRADE_GOODS = {
    noodle(v, rng, s) { // benches and tables in the shop room, boiling cauldrons, stacked bowls
      for (let x = s.a + 1; x + 4 < s.b; x += 7) { F.table(v, x, 4, s.iz + 3, 4, 3, M.cedar); v.box(x, 4, s.iz + 1, 4, 1, 1, M.cedarD); v.box(x, 4, s.iz + 7, 4, 1, 1, M.cedarD); for (let i = 0; i < 3; i++) v.set(x + i + 1, 6, s.iz + 4, i & 1 ? M.lacquerB : M.crimson); }
      F.kamado(v, s.px0 + 1, 2, s.zf - 6, 1); v.cyl(s.px0 + 3, 5, s.zf - 4, 1.2, 1, M.iron); v.set(s.px0 + 3, 6, s.zf - 4, M.spring);
      for (let i = 0; i < 4; i++) v.set(s.b, 4 + i, s.iz, i & 1 ? M.crimson : M.lacquerB);
      F.hang(v, s.a + 2, 14, s.zf + 1, 4, M.lanternR); F.hang(v, s.b - 2, 14, s.zf + 1, 4, M.lanternR);
    },
    tea(v, rng, s) { // big tea jars, boxes on shelves, scale
      for (let x = s.a + 1; x + 2 < s.b; x += 4) { v.cyl(x + 1, 4, s.iz + 2, 1.5, 4, M.twPot, 1); v.cyl(x + 1, 8, s.iz + 2, .8, 1, M.lacquerB); }
      F.shelf(v, s.a, 4, s.iz + 5, 3, 'z', rng, [M.pinecloth, M.cedarD, M.twPot], [3, 6, 9]); F.shelf(v, s.b, 4, s.iz + 5, 3, 'z', rng, [M.pinecloth, M.leafG, M.twPot], [3, 6, 9]);
      for (let x = s.a + 2; x < s.b - 1; x += 3) { v.set(x, 4, s.zf + 1, M.cedar); v.set(x, 5, s.zf + 1, M.leafG); }
      F.table(v, s.cx - 2, 4, s.fz - 3, 5, 3); v.set(s.cx, 6, s.fz - 2, M.bronze);
      F.hang(v, s.cx, 14, s.zf + 1, 3, M.lanternW);
    },
    dyer(v, rng, s) { // indigo vats in the doma, long cloths drying on poles in front and on the roof frame
      for (let z = s.iz - 10; z < s.zf - 2; z += 5) { v.tube(s.px0 + 3, 2, z, 2, 4, M.cedar); v.box(s.px0 + 2, 4, z - 1, 3, 1, 3, M.indigo); }
      const cl = [M.indigo, M.twViolet, M.persimmon, M.indigo, M.twYellow, M.linen];
      for (let x = s.a; x <= s.b; x += 4) { v.box(x, 4, s.iz + 1, 1, 10, 1, M.bamboo); }
      for (let x = s.a + 1; x < s.b; x++) v.set(x, 13, s.iz + 1, M.bamboo);
      for (let x = s.a + 1; x < s.b; x += 2) v.box(x, 6, s.iz + 1, 1, 7, 1, cl[(x >> 1) % cl.length]);
      // drying frame (monohoshi) on the roof ridge: posts and rails with cloth
      const H = (x) => v.sy - 1; let top = 0; for (let y = v.sy - 1; y > 0; y--) if (v.get(s.x0 + 2, y, s.zf - 10)) { top = y; break; }
      for (let x = s.x0 + 2; x <= s.x1 - 2; x += 6) { const y0 = topAt(v, x, s.zf - 10); if (y0 < v.sy - 3) v.box(x, y0 + 1, s.zf - 10, 1, Math.max(1, v.sy - 2 - y0), 1, M.beam); }
      v.box(s.x0 + 2, v.sy - 2, s.zf - 10, s.x1 - s.x0 - 3, 1, 1, M.bamboo);
      for (let x = s.x0 + 3; x < s.x1 - 2; x += 2) { const c = cl[x % cl.length]; for (let y = v.sy - 3; y > v.sy - 9; y--) { if (solid(v, x, y, s.zf - 10)) break; v.set(x, y, s.zf - 10, c); } }
      void H; void top;
    },
    lantern(v, rng, s) { // paper lanterns hanging in rows, frames in progress on the table
      for (let x = s.a + 1; x < s.b; x += 3) for (const z of [s.iz + 2, s.iz + 6]) { const lit = (x + z) % 4 === 0; for (let y = 12; y < 15; y++) v.set(x, y, z, M.rope); v.box(x, 10, z, 1, 2, 1, lit ? M.lanternR : rng.chance(.5) ? M.linen : M.crimson); }
      F.table(v, s.cx - 3, 4, s.fz - 3, 6, 3, M.cedar); for (let i = 0; i < 3; i++) v.set(s.cx - 2 + 2 * i, 6, s.fz - 2, i === 1 ? M.bamboo : M.linen);
      F.hang(v, s.a + 1, 14, s.zf + 1, 5, M.lanternR); F.hang(v, s.b - 1, 14, s.zf + 1, 5, M.lanternR); F.hang(v, s.cx, 14, s.zf + 1, 4, M.lanternW);
    },
    sweets(v, rng, s) { // glass-fronted display boxes of sweets, red bench outside, parasol
      for (let x = s.a + 1; x + 3 < s.b; x += 5) { v.box(x, 4, s.fz - 2, 4, 3, 3, M.cedarD); v.box(x, 7, s.fz - 2, 4, 1, 3, M.twSweet); v.box(x, 8, s.fz - 2, 4, 1, 3, M.glass); }
      F.shelf(v, s.b, 4, s.iz + 1, 5, 'z', rng, [M.twSweet, M.lacquerB, M.crimson]);
      v.box(s.a + 1, 2, s.zf + 3, 8, 2, 3, (x, y) => y === 3 ? M.crimson : x === s.a + 1 || x === s.a + 8 ? M.cedarD : undefined);
      v.box(s.a + 10, 2, s.zf + 4, 1, 12, 1, M.bamboo); v.cyl(s.a + 10, 14, s.zf + 4, 5, 1, M.crimson, 4); v.cyl(s.a + 10, 15, s.zf + 4, 3, 1, M.crimson);
    },
    potter(v, rng, s) { // shelves of pots, wheel, small kiln in the doma, stacks of pots outside
      F.shelf(v, s.a, 4, s.iz + 1, 7, 'z', rng, [M.twPot, M.clay, M.twPot, M.lacquerB]); F.shelf(v, s.b, 4, s.iz + 1, 7, 'z', rng, [M.twPot, M.clay]);
      v.cyl(s.cx, 4, s.iz + 4, 2, 2, M.cedarD); v.set(s.cx, 6, s.iz + 4, M.clay); v.set(s.cx, 7, s.iz + 4, M.clay); F.cushion(v, s.cx - 1, 4, s.iz + 7, M.indigo);
      v.box(s.px0 + 1, 2, s.zf - 12, 5, 5, 5, M.twBrick); v.carve(s.px0 + 2, 2, s.zf - 8, 3, 3, 1); v.set(s.px0 + 3, 2, s.zf - 9, M.ember); v.box(s.px0 + 3, 7, s.zf - 10, 1, 8, 1, M.twBrick);
      for (let x = s.a; x < s.b; x += 3) { const h = 1 + (x % 3); for (let y = 0; y < h; y++) v.set(x, 2 + y, s.zf + 2, y === h - 1 ? M.twPot : M.clay); }
    },
    umbrella(v, rng, s) { // open umbrellas drying in front and inside, handles and frames
      const cs = [M.crimson, M.indigo, M.twYellow, M.linen, M.twViolet];
      for (let i = 0; i < 3; i++) { const x = s.a + 3 + i * 6, z = s.zf + 4; v.box(x, 2, z, 1, 5, 1, M.bamboo); v.cyl(x, 7, z, 3, 1, cs[(i + 1) % 5], 1.5); }
      for (let x = s.a + 2; x + 2 < s.b; x += 5) { v.box(x, 4, s.iz + 4, 1, 4, 1, M.bamboo); v.cyl(x, 8, s.iz + 4, 2.5, 1, cs[x % 5], 1); }
      for (let x = s.a + 1; x < s.b; x += 2) { for (let y = 9; y < 15; y++) v.set(x, y, s.fz, M.bamboo); v.box(x, 10, s.fz, 1, 3, 1, cs[(x >> 1) % 5]); }
    },
    fish(v, rng, s) { // sloped display slab with fish on ice, tubs and buckets, knife board
      for (let i = 0; i < 4; i++) v.box(s.a, 4 + i, s.zf - 4 + i, s.b - s.a + 1, 1, 1, (x) => x % 2 ? M.twFish : M.ice);
      v.box(s.a, 4, s.zf - 4, s.b - s.a + 1, 3, 3, M.cedarD);
      for (let x = s.a + 2; x < s.b - 1; x += 5) { v.tube(x, 2, s.zf + 3, 1.5, 3, M.cedar); v.set(x, 3, s.zf + 3, M.water); v.set(x, 4, s.zf + 3, M.twFish); }
      F.table(v, s.cx - 2, 4, s.iz + 2, 5, 3, M.hinoki); v.set(s.cx, 6, s.iz + 3, M.iron);
      for (let x = s.a + 1; x < s.b; x += 3) F.hang(v, x, 14, s.iz + 6, 3, M.twFish);
    },
    books(v, rng, s) { // shelves of books, prints hung on strings, reading desk
      F.shelf(v, s.a, 4, s.iz + 1, 7, 'z', rng, [M.twBooks], [2, 4, 6, 8, 10]); F.shelf(v, s.b, 4, s.iz + 1, 7, 'z', rng, [M.twBooks], [2, 4, 6, 8, 10]);
      for (let x = s.a + 1; x < s.b; x++) v.set(x, 13, s.fz, M.rope);
      const pr = [M.indigo, M.persimmon, M.twYellow, M.pinecloth, M.crimson, M.twViolet];
      for (let x = s.a + 2; x + 1 < s.b; x += 3) { v.box(x, 10, s.fz, 2, 3, 1, M.linen); v.set(x + (x & 1), 11, s.fz, pr[x % pr.length]); }
      F.table(v, s.cx - 2, 4, s.iz + 4, 5, 3); v.set(s.cx - 1, 6, s.iz + 5, M.twBooks); v.set(s.cx + 1, 6, s.iz + 5, M.linen); F.cushion(v, s.cx - 1, 4, s.iz + 1, M.indigo);
      for (let x = s.a + 1; x < s.b; x += 2) v.set(x, 4, s.zf + 1, M.twBooks);
    },
    tools(v, rng, s) { // tools hanging on the walls, barrels of nails, racks of hoes and saws
      for (let x = s.a + 1; x < s.b; x += 2) { const k = x % 4; if (!solid(v, x, 10, s.iz - 1)) continue; if (k === 1) { v.box(x, 9, s.iz, 1, 5, 1, M.beamL); v.box(x, 8, s.iz, 1, 1, 1, M.iron); } else { v.box(x, 7, s.iz, 1, 3, 1, k === 3 ? M.rust : M.iron); v.set(x, 10, s.iz, M.beamL); } }
      for (let z = s.iz + 2; z < s.fz - 2; z += 2) if (solid(v, s.a - 1, 9, z)) { v.box(s.a, 6, z, 1, 3, 1, M.iron); v.set(s.a, 9, z, M.beamL); }
      F.barrel(v, s.a + 3, 4, s.fz - 2, 1.5, 3); v.set(s.a + 3, 7, s.fz - 2, M.iron); F.barrel(v, s.a + 7, 4, s.fz - 2, 1.5, 3); v.set(s.a + 7, 7, s.fz - 2, M.rust);
      v.box(s.b - 6, 2, s.zf + 2, 6, 1, 1, M.beam); for (let x = s.b - 6; x < s.b; x += 2) { v.box(x, 3, s.zf + 2, 1, 8, 1, M.beamL); v.box(x, 11, s.zf + 2, 1, 1, 2, M.iron); }
      F.hang(v, s.cx, 14, s.zf + 1, 3, M.lanternW);
    },
  };
  def('shop', shop, 10, 'shop');

  /* ------------------------------------------------------------ town.inn (3 storeys, balconies) ------------------------------------------------------------ */
  def('inn', (vr, rng) => {
    const W = [38, 34, 40][vr], Dd = 32, ov = 4, sx = W + 2, sz = Dd + ov * 2, v = mk(sx, 62, sz), x0 = 1, x1 = W, z0 = ov, z1 = ov + Dd - 1;
    const wall = [M.plaster, M.mudwall, M.plaster][vr], rm = ['kawara', 'kawaraD', 'copper'][vr];
    v.carve(x0, 2, z0, W, 39, Dd); v.box(x0, 0, z0, W, 1, Dd, M.ishiD); v.box(x0, 1, z0, W, 1, Dd, M.path); v.walls(x0, 1, z0, W, 1, Dd, M.graniteD);
    v.box(x0 + 1, 2, z0 + 1, W - 2, 2, Dd - 12, (x, y) => y === 2 ? M.floor : M.floor);
    const lv = [2, 16, 29], top = 41;
    walls(v, x0, x1, z0, z1, 2, 15, wall, 5); v.box(x0, 15, z0, W, 1, Dd, M.floor); walls(v, x0, x1, z0, z1, 16, 28, wall, 3, M.cedarV); v.box(x0, 28, z0, W, 1, Dd, M.floor); walls(v, x0, x1, z0, z1, 29, top, wall, 3, M.cedarV);
    v.box(x0, top, z0, W, 1, Dd, (x, y, z) => x === x0 || x === x1 || z === z0 || z === z1 || (x - x0) % 7 === 0 ? M.beam : undefined);
    v.roof({ x: 0, z: 0, w: sx, d: sz, y: top - 1, rise: 14, type: 'irimoya', axis: 'x', mat: rm, curve: .35, lift: 2, wall, g: 8 });
    // ground floor: big earth-floor entrance hall with raised step at the back, reception desk, shoe shelves, hearth
    const hz = z1 - 10; v.box(x0 + 1, 2, hz, W - 2, 2, 10, AIR); v.box(x0 + 1, 2, hz, W - 2, 1, 1, M.hinoki); v.box(x0 + 1, 3, hz - 1, W - 2, 1, 1, M.floor);
    door(v, Math.round(W / 2) - 3, 7, z1, 2, 10); noren(v, Math.round(W / 2) - 3, 7, z1 + 1, 12, [M.indigo, M.crimson, M.twViolet][vr], M.linen);
    F.chest(v, x0 + 1, 2, hz + 1, 2, 8, 8, 'x+', M.cedar); F.table(v, x1 - 8, 4, hz - 6, 6, 3, M.lacquerB); F.irori(v, x1 - 10, 3, z0 + 6, 15); F.kamado(v, x0 + 2, 4, z0 + 1, 2);
    for (let x = x0 + 2; x < x1 - 1; x += 7) koshi(v, x, x + 4, z1, 4, 13, M.cedarD); door(v, Math.round(W / 2) - 3, 7, z1, 2, 10);
    // stairs: one flight per storey along the west wall, each with a landing hole
    v.stairs(x0 + 1, 4, z0 + 15, 3, 12, 3, M.cedarD, 1, true); v.carve(x0 + 1, 15, z0 + 4, 3, 1, 11);
    v.stairs(x0 + 1, 16, z0 + 4, 3, 13, 2, M.cedarD, 1, false); v.carve(x0 + 1, 28, z0 + 4, 3, 1, 13); for (let k = 0; k < 13; k++) v.box(x0 + 1, 16, z0 + 4 + k, 1, k + 1, 1, M.cedarD);
    // guest rooms on storeys 2 and 3: corridor at the back, rooms facing the street
    for (const fy of [16, 29]) {
      part(v, x0 + 5, x1 - 1, z0 + 8, fy, fy + 11, 'x', M.shoji, x0 + 8, 5);
      for (let x = x0 + 5, i = 0; x + 8 < x1; x += 10, i++) {
        part(v, z0 + 9, z1 - 1, x, fy, fy + 11, 'z', i % 2 ? M.shoji : M.plaster); for (let z = z0 + 8; z <= z0 + 8; z++) for (let y = fy; y < fy + 8; y++) v.set(x + 3, y, z, AIR), v.set(x + 4, y, z, AIR), v.set(x + 5, y, z, AIR), v.set(x + 6, y, z, AIR);
        v.box(x + 1, fy - 1, z0 + 9, 9, 1, Dd - 10, M.tatami); F.futon(v, x + 2, fy, z0 + 11, 4, 7, 'z', (i + fy) % 3 ? M.indigo : M.crimson); F.table(v, x + 5, fy, z1 - 7, 3, 3); F.cushion(v, x + 6, fy, z1 - 3);
        F.chest(v, x + 7, fy, z0 + 10, 2, 5, 2, 'z+'); if ((i + fy) % 2) F.andon(v, x + 8, fy, z1 - 2);
        // street window: lit or dark shoji behind the railing
        pane(v, x + 2, x + 7, z1, fy + 3, fy + 9, rng.chance(.45));
      }
      // balcony with railing
      v.box(x0, fy - 1, z1 + 1, W, 1, 3, M.floor); for (let x = x0; x <= x1; x += 7) v.box(x, fy - 2, z1 + 3, 1, 1, 1, M.beam);
      v.rail(x0, z1 + 3, x1, z1 + 3, fy, M.cedarD, 4, 2, M.beam); v.rail(x0, z1 + 1, x0, z1 + 3, fy, M.cedarD, 4, 2, M.beam); v.rail(x1, z1 + 1, x1, z1 + 3, fy, M.cedarD, 4, 2, M.beam);
      F.hang(v, x0 + 3, fy - 2, z1 + 3, 3, M.lanternR); F.hang(v, x1 - 3, fy - 2, z1 + 3, 3, M.lanternR);
    }
    hisashi(v, x0, x1, z1, 15, 4, rm === 'copper' ? 'copper' : 'kawara');
    // big standing sign by the door and the inn's tall lantern sign
    sign(v, x0 + 3, 4, 3, 10, z1 + 1, M.linen, M.lacquerB, 'bar'); v.box(x1 - 4, 0, z1 + 3, 1, 2, 1, M.granite); v.box(x1 - 4, 2, z1 + 3, 1, 4, 1, M.beam); v.box(x1 - 5, 6, z1 + 3, 3, 4, 1, M.lanternW); v.set(x1 - 4, 10, z1 + 3, M.beam);
    return v;
  }, 3, 'big');

  /* ------------------------------------------------------------ town.bathhouse ------------------------------------------------------------ */
  def('bathhouse', (vr, rng) => {
    const W = 40, Dd = 32, ov = 4, sx = W + 2, sz = Dd + ov + 8, v = mk(sx, 76, sz), x0 = 1, x1 = W, z0 = ov, z1 = ov + Dd - 1;
    const b = block(v, { x0, x1, z0, z1, h1: 22, wall: M.plaster, low: 7, roof: { mat: 'kawara', type: 'irimoya', fov: 4, bov: 4, sov: 1, lift: 2, rise: 15 } });
    // karahafu porch: posts, cusped curved gable rising in the middle and flipping up at the ends
    const pw = 18, pa = Math.round(W / 2) - pw / 2, pz0 = z1 + 1, pz1 = z1 + 7;
    v.box(pa, 0, pz0, pw, 2, 8, M.granite); for (const x of [pa, pa + pw - 1]) v.box(x, 2, pz1, 1, 16, 1, M.beam);
    v.box(pa, 17, pz0, pw, 1, 7, M.beam); v.box(pa, 16, pz1, pw, 1, 1, M.beam);
    const Y = []; for (let i = -1; i <= pw; i++) { const t = (i + .5) / pw * 2 - 1, u = Math.abs(t); Y.push(Math.round(18 + 6 * Math.cos(Math.min(1, u) * Math.PI / 2) ** 1.5 + (u > .78 ? (u - .78) * 9 : 0))); }
    for (let i = -1; i <= pw; i++) { const y = Y[i + 1], lo = Math.min(y, Y[i] ?? y, Y[i + 2] ?? y);
      for (let z = pz0; z <= pz1 + 1; z++) { for (let q = lo - 1; q <= y; q++) v.set(pa + i, q, z, z === pz1 + 1 && q < y ? M.lacquerB : M.copper); v.set(pa + i, lo - 2, z, M.beam); }
      for (let q = 18; q < lo - 2; q++) v.set(pa + i, q, pz1, (i & 1) ? M.hinoki : M.beamL); }
    for (let z = pz0; z <= pz1 + 1; z++) v.set(pa + (pw >> 1), Y[(pw >> 1) + 1] + 1, z, M.ridge);
    // entrance (men left / women right), noren in indigo and crimson
    door(v, pa + 2, 5, z1, 2, 10); door(v, pa + pw - 7, 5, z1, 2, 10); noren(v, pa + 2, 5, z1 + 1, 12, M.indigo, M.linen); noren(v, pa + pw - 7, 5, z1 + 1, 12, M.crimson, M.linen);
    F.hang(v, pa + 9, 15, pz1, 3, M.lanternW);
    // inside: changing room (front), wash floor and tiled bath (back), partition down the middle with a raised attendant seat
    const zc = z1 - 11; v.box(x0 + 1, 3, zc, W - 2, 1, 11, M.floor);
    part(v, x0 + 1, x1 - 1, zc - 1, 4, 21, 'x', M.glass, Math.round(W / 4) - 2, 5); part(v, Math.round(W / 2) + 4, x1 - 1, zc - 1, 4, 21, 'x', M.glass, Math.round(3 * W / 4) - 2, 5);
    part(v, z0 + 1, z1 - 1, Math.round(W / 2), 4, 12, 'z', M.cedarV); v.box(Math.round(W / 2) - 1, 4, z1 - 3, 3, 6, 2, M.cedarD);
    for (const xs of [x0 + 1, x1 - 6]) { for (let y = 4; y < 13; y += 3) v.box(xs, y, zc + 1, 5, 1, 9, (x, yy, z) => (z - zc) % 3 === 1 ? M.cedarD : M.beamL); for (let z = zc + 1; z < zc + 10; z += 4) v.box(xs + 2, 4, z, 1, 9, 1, M.cedarD); }
    v.box(x0 + 1, 2, z0 + 1, W - 2, 2, zc - z0 - 2, M.twTile);
    for (const [bx, bw] of [[x0 + 2, 17], [Math.round(W / 2) + 2, 17]]) { v.walls(bx, 4, z0 + 1, bw, 3, 9, M.twTile, 1); v.box(bx + 1, 4, z0 + 2, bw - 2, 2, 7, M.spring); v.box(bx, 3, z0 + 1, bw, 1, 9, M.twTile); for (let x = bx + 1; x < bx + bw - 1; x += 4) { v.set(x, 4, zc - 3, M.cedar); v.set(x, 4, zc - 4, M.cedarD); } }
    // mural on the back wall: original pale peak, cloud bands, pines
    for (let x = x0 + 1; x < x1; x++) for (let y = 7; y < 21; y++) { const t = Math.abs(x - W / 2) / (W / 2), m = y < 8 + 12 * (1 - t) ? (y > 16 - 6 * t ? M.snow : M.indigo) : (y % 5 === 0 ? M.linen : M.twTile); v.set(x, y, z0 + 1, m); }
    // high clerestory windows for steam, lit at night
    for (let x = x0 + 4; x < x1 - 4; x += 8) pane(v, x, x + 3, z0, 16, 19, (x >> 3) % 2 === 0);
    // boiler room and tall brick chimney at the back corner
    v.box(x1 - 7, 1, 0, 7, 10, 4, M.twBrick); v.carve(x1 - 5, 2, 0, 3, 3, 1); v.set(x1 - 4, 2, 1, M.ember); v.set(x1 - 3, 2, 1, M.fire);
    v.cyl(x1 - 3.5, 11, 1.5, 2, 62, M.twBrick); v.cyl(x1 - 3.5, 70, 1.5, 2.5, 2, M.graniteD); v.cyl(x1 - 3.5, 72, 1.5, 1.2, 2, AIR);
    v.box(x0, 1, 0, x1 - 8 - x0, 1, 3, M.flag); for (let x = x0 + 1; x < x1 - 8; x += 4) v.box(x, 2, 1, 2, 3, 2, M.cedar);
    sign(v, pa + 6, 6, 18, 4, pz1 + 1, M.indigo, M.linen, 'disc');
    void b; return v;
  }, 1, 'big');

  /* ------------------------------------------------------------ town.smithy ------------------------------------------------------------ */
  def('smithy', (vr, rng) => {
    const W = [28, 24][vr], Dd = 26, ov = 4, sx = W + 2, sz = Dd + 8, v = mk(sx, 40, sz), x0 = 1, x1 = W, z0 = ov, z1 = ov + Dd - 1;
    block(v, { x0, x1, z0, z1, h1: 17, wall: vr ? M.yakisugi : M.mudwall, low: 6, raised: false, roof: { mat: vr ? 'shingle' : 'kawaraD', fov: 4, bov: 4 } });
    v.box(x0 + 1, 1, z0 + 1, W - 2, 1, Dd - 2, M.ash);
    // open front: remove the front wall between posts
    for (let x = x0 + 1; x < x1; x++) if ((x - x0) % 7) v.carve(x, 2, z1, 1, 14, 1);
    // forge: brick hearth with glowing coals, hood and chimney through the roof, box bellows
    const fx = x0 + 3, fz = z0 + 2; v.box(fx, 2, fz, 8, 4, 6, M.twBrick); v.box(fx + 2, 6, fz + 1, 4, 1, 4, M.charcoal); v.box(fx + 3, 6, fz + 2, 2, 1, 2, M.ember); v.set(fx + 3, 7, fz + 2, M.fire);
    v.box(fx, 11, fz, 8, 3, 6, M.plaster); v.carve(fx + 1, 11, fz + 1, 6, 2, 4); v.box(fx + 2, 14, fz + 1, 4, 30, 3, (x, y, z) => v.get(x, y, z) && y > 20 && v.get(x, y, z) !== AIR && v.get(x, y, z) !== M.twBrick ? undefined : x === fx + 2 || x === fx + 5 || z === fz + 1 || z === fz + 3 ? M.twBrick : AIR);
    v.box(fx, 6, fz, 1, 5, 1, M.twBrick); v.box(fx + 7, 6, fz, 1, 5, 1, M.twBrick); v.box(fx, 6, fz + 5, 1, 5, 1, M.twBrick); v.box(fx + 7, 6, fz + 5, 1, 5, 1, M.twBrick);
    v.box(fx + 8, 2, fz + 1, 4, 4, 4, M.cedarD); v.box(fx + 12, 4, fz + 2, 2, 1, 1, M.beamL);
    // anvil on a stump, quench trough, grinding wheel, hanging tools, stock of iron
    const ax = Math.round(W / 2) + 2, az = z0 + 11; v.cyl(ax, 2, az, 1.5, 3, M.bark); v.box(ax - 2, 5, az, 5, 1, 2, M.iron); v.box(ax - 1, 6, az, 3, 1, 2, M.iron); v.set(ax + 2, 6, az, M.iron);
    v.box(fx, 2, z0 + 10, 3, 3, 7, M.cedar); v.box(fx + 1, 3, z0 + 11, 1, 2, 5, M.water);
    for (let x = x0 + 2; x < x1 - 1; x += 2) { const k = (x >> 1) % 3; v.box(x, 8, z0 + 1, 1, 1, 1, M.beamL); v.box(x, 5 + k, z0 + 1, 1, 3 - k, 1, k === 1 ? M.rust : M.iron); }
    for (let z = z0 + 2; z < z1 - 3; z += 2) { v.box(x1 - 1, 7, z, 1, 4, 1, M.iron); v.set(x1 - 1, 11, z, M.beamL); }
    for (let i = 0; i < 4; i++) v.box(x1 - 6, 2 + i, z1 - 6, 4, 1, 2, i & 1 ? M.rust : M.iron);
    v.cyl(x1 - 9, 2, z1 - 3, 1, 1, M.charcoal); v.box(x1 - 10, 2, z1 - 4, 3, 2, 3, M.charcoal);
    // sign: iron shape on a board under the eave
    sign(v, Math.round(W / 2) - 3, 7, 12, 4, z1 + 1, M.iron, M.ember, 'diam');
    return v;
  }, 2, 'shop');

  /* ------------------------------------------------------------ town.dojo ------------------------------------------------------------ */
  def('dojo', (vr, rng) => {
    const W = [48, 40][vr], Dd = 36, ov = 4, sx = W + 4, sz = Dd + 8, v = mk(sx, 52, sz), x0 = 2, x1 = W + 1, z0 = ov, z1 = ov + Dd - 1;
    block(v, { x0, x1, z0, z1, h1: 20, wall: M.plaster, low: 8, floor: M.floor, roof: { mat: vr ? 'copper' : 'kawaraD', type: 'irimoya', fov: 4, bov: 4, sov: 2, lift: 2, rise: 16 } });
    // stone steps and porch, raised genkan
    v.box(Math.round(sx / 2) - 5, 1, z1 + 1, 10, 1, 3, M.granite); v.box(Math.round(sx / 2) - 5, 2, z1 + 1, 10, 1, 2, M.granite);
    door(v, Math.round(sx / 2) - 4, 8, z1, 4, 10);
    for (let x = x0 + 2; x < x1 - 1; x += 7) if (Math.abs(x + 2 - sx / 2) > 6) { koshi(v, x + 1, x + 5, z1, 10, 16, M.cedarD); }
        for (const z of [z0 + 4, z0 + 12, z0 + 20, z0 + 28]) for (const wx of [x0, x1]) for (let zz = z; zz <= z + 4; zz++) for (let y = 10; y <= 16; y++) v.set(wx, y, zz, y === 10 || y === 16 || (zz - z) % 2 === 0 ? M.cedarD : AIR);
    // shrine shelf on the back wall, drum on its stand, weapon racks with wooden swords and staves
    const cx = Math.round(sx / 2); v.box(cx - 4, 14, z0 + 1, 9, 1, 2, M.hinoki); v.box(cx - 2, 15, z0 + 1, 5, 3, 1, M.hinoki); v.set(cx, 18, z0 + 1, M.ridge); v.set(cx - 3, 15, z0 + 2, M.lanternW); v.set(cx + 3, 15, z0 + 2, M.lanternW);
    v.box(cx - 3, 4, z0 + 2, 1, 5, 1, M.beam); v.box(cx + 3, 4, z0 + 2, 1, 5, 1, M.beam); v.ball(cx, 8, z0 + 2.5, 2.5, 2.5, 1.5, (a, b, c) => Math.abs(c - (z0 + 2.5)) > 1 ? M.linen : M.lacquer);
    for (const wx of [x0 + 1, x1 - 1]) for (let z = z0 + 6; z < z1 - 6; z += 2) { v.box(wx, 4, z, 1, 10, 1, (x, y) => y === 4 ? M.beam : (z >> 1) % 3 ? M.beamL : M.hinoki); v.set(wx, 13, z, M.beam); }
    for (const wx of [x0 + 1, x1 - 1]) v.box(wx, 13, z0 + 6, 1, 1, Dd - 12, M.beam);
    // name plaques along the back wall
    for (let x = x0 + 3; x < cx - 6; x += 2) v.box(x, 10, z0 + 1, 1, 3, 1, M.hinoki); for (let x = cx + 6; x < x1 - 2; x += 2) v.box(x, 10, z0 + 1, 1, 3, 1, M.hinoki);
    for (const x of [x0 + 6, x1 - 6]) F.hangUp(v, x, 15, z1 - 6, M.lanternW);
    sign(v, Math.round(sx / 2) + 6, 3, 2, 14, z1 + 1, M.hinoki, M.lacquerB, 'bar');
    return v;
  }, 2, 'big');

  /* ------------------------------------------------------------ town.kura ------------------------------------------------------------ */
  def('kura', (vr, rng) => {
    const W = [20, 24, 18][vr], Dd = [26, 28, 22][vr], ov = 3, sx = W + 4, sz = Dd + 6, v = mk(sx, 46, sz), x0 = 2, x1 = W + 1, z0 = ov, z1 = ov + Dd - 1, wall = vr === 1 ? M.twKuro : M.plaster;
    v.carve(x0, 2, z0, W, 28, Dd); v.box(x0 - 1, 0, z0 - 1, W + 2, 2, Dd + 2, M.granite); v.box(x0 + 2, 2, z0 + 2, W - 4, 2, Dd - 4, M.floor);
    // thick walls (2 cells), namako tiles on the base, beam bands hidden in plaster
    for (let y = 2; y < 30; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const e = Math.min(x - x0, x1 - x, z - z0, z1 - z); if (e > 1) continue; const u = x === x0 || x === x1 ? z : x; v.set(x, y, z, y < 9 && e === 0 ? ((u + y) % 4 === 0 || (u - y + 400) % 4 === 0 || y === 8 ? M.plaster : M.twNamako) : y === 29 || y === 16 ? (e === 0 ? M.plaster : M.beam) : e === 1 ? M.beam : wall); }
    v.box(x0 + 2, 16, z0 + 2, W - 4, 1, Dd - 4, M.floor); v.carve(x0 + 2, 16, z0 + 3, 3, 1, 12);
    v.stairs(x0 + 2, 4, z0 + 15, 3, 12, 3, M.cedarD, 1, true);
    // heavy door: thick stepped frame, black doors swung open, inner lattice door
    const dx = Math.round(sx / 2) - 3; v.carve(dx, 4, z1 - 1, 6, 9, 2); v.box(dx - 2, 2, z1 + 1, 10, 2, 2, M.granite); v.box(dx - 1, 4, z1 + 1, 1, 11, 1, wall); v.box(dx + 6, 4, z1 + 1, 1, 11, 1, wall); v.box(dx - 1, 13, z1 + 1, 8, 2, 1, wall);
    v.box(dx - 4, 4, z1 + 1, 3, 9, 1, M.twKuro); v.box(dx + 7, 4, z1 + 1, 3, 9, 1, M.twKuro); for (let x = dx; x < dx + 6; x++) for (let y = 4; y < 13; y++) v.set(x, y, z1 - 1, x % 2 || y === 4 || y === 12 ? M.lattice : AIR);
    v.box(dx - 2, 15, z1 + 1, 10, 1, 2, M.kawara);
    // small shuttered windows high up
    for (const x of [x0 + 4, x1 - 6]) { v.carve(x, 20, z1 - 1, 3, 4, 2); v.box(x - 1, 19, z1 + 1, 5, 1, 1, wall); v.box(x + 3, 20, z1 + 1, 2, 4, 1, wall); for (let y = 20; y < 24; y++) v.set(x + 1, y, z1 - 1, M.iron); }
    // goods: chests, rice bales, barrels, pots, upstairs boxes
    for (let x = x0 + 3; x < x1 - 4; x += 4) { v.box(x, 4, z0 + 2, 3, 3, 4, M.rope); v.box(x, 7, z0 + 2, 3, 2, 4, M.rope); }
    F.chest(v, x1 - 4, 4, z0 + 8, 2, 7, 4, 'x-'); F.barrel(v, x1 - 4, 4, z1 - 5); F.barrel(v, x1 - 7, 4, z1 - 5);
    for (let x = x0 + 6; x < x1 - 2; x += 4) { F.chest(v, x, 17, z0 + 2, 3, 4, 3, 'z+', M.lacquerB); v.set(x + 1, 17, z1 - 4, M.twPot); v.set(x + 1, 18, z1 - 4, M.twPot); }
    v.roof({ x: 0, z: 0, w: sx, d: sz, y: 29, rise: 10, type: 'gable', axis: 'x', mat: vr === 2 ? 'kawaraD' : 'kawara', curve: .35, wall, over: 2, wallIn: [2, 3] });
    // crest disc in the gable
    v.box(x0 - 1, 31, Math.round(sz / 2) - 1, 1, 3, 3, vr === 1 ? M.plaster : M.twKuro); v.box(x1 + 1, 31, Math.round(sz / 2) - 1, 1, 3, 3, vr === 1 ? M.plaster : M.twKuro);
    return v;
  }, 3, 'small');

  /* ------------------------------------------------------------ town.firewatch (hinomi-yagura, 14 m) ------------------------------------------------------------ */
  def('firewatch', (vr, rng) => {
    const S = 16, v = mk(S + 4, 66, S + 4), a = 2, b = S + 1;
    v.box(a - 1, 0, a - 1, S + 2, 2, S + 2, M.granite);
    // four splayed legs (stepped inward), cross braces every 3 m
    for (let y = 2; y < 52; y++) { const k = Math.floor((y - 2) / 17); for (const [x, z] of [[a + k, a + k], [b - 1 - k, a + k], [a + k, b - 1 - k], [b - 1 - k, b - 1 - k]]) v.box(x, y, z, 2, 1, 2, M.beam); }
    for (const y0 of [2, 14, 26, 38]) { const k = Math.floor((y0 - 2) / 17), A = a + k, B = b - 1 - k;
      for (const [p, q] of [[[A, y0, A], [B, y0 + 11, A]], [[B, y0, A], [A, y0 + 11, A]], [[A, y0, B], [B, y0 + 11, B]], [[B, y0, B], [A, y0 + 11, B]], [[A, y0, A], [A, y0 + 11, B]], [[A, y0, B], [A, y0 + 11, A]], [[B, y0, A], [B, y0 + 11, B]], [[B, y0, B], [B, y0 + 11, A]]]) line6(v, p, q, M.beamL);
      v.box(A, y0 + 11, A, B - A + 2, 1, 2, M.beam); v.box(A, y0 + 11, B, B - A + 2, 1, 2, M.beam); v.box(A, y0 + 11, A, 2, 1, B - A + 2, M.beam); v.box(B, y0 + 11, A, 2, 1, B - A + 2, M.beam); }
    // ladder up the front face (rungs every 2 cells between two rails)
    const lx = Math.round((S + 4) / 2) - 2; for (let y = 2; y < 52; y++) { const k = Math.floor((y - 2) / 17); const z = b - k + 0; v.set(lx, y, z, M.beamL); v.set(lx + 3, y, z, M.beamL); if (y % 2 === 0) v.box(lx + 1, y, z, 2, 1, 1, M.beamL); }
    for (let y = 2; y < 52; y++) { const k = Math.floor((y - 2) / 17); v.box(lx, y, b - k - 1, 4, 1, 1, (x, yy) => yy % 9 === 0 ? M.beam : undefined); }
    // platform at 12.5 m with railing, bell under a small hip roof
    const py = 52, A = a + 2, B = b - 3; v.box(A - 2, py, A - 2, B - A + 6, 1, B - A + 6, M.floor); v.carve(lx + 1, py, b - 3, 2, 1, 1);
    v.rail(A - 2, A - 2, B + 3, A - 2, py + 1, M.cedarD, 4, 3, M.beam); v.rail(A - 2, B + 3, B + 3, B + 3, py + 1, M.cedarD, 4, 3, M.beam); v.rail(A - 2, A - 2, A - 2, B + 3, py + 1, M.cedarD, 4, 3, M.beam); v.rail(B + 3, A - 2, B + 3, B + 3, py + 1, M.cedarD, 4, 3, M.beam);
    for (const [x, z] of [[A, A], [B + 1, A], [A, B + 1], [B + 1, B + 1]]) v.box(x, py + 1, z, 1, 8, 1, M.beam);
    v.roof({ x: A - 3, z: A - 3, w: B - A + 8, d: B - A + 8, y: py + 9, rise: 5, type: 'hip', axis: 'x', mat: vr ? 'copper' : 'shingle', curve: .3 });
    const c = Math.round((A + B + 1) / 2); v.cyl(c, py + 3, c, 1.6, 3, M.bronze, 1.1); v.set(c, py + 2, c, M.bronze); upTo(v, c, py + 6, c, M.rope);
    v.box(A, py + 4, A, 1, 1, 1, M.beamL); v.set(A + 1, py + 4, A, M.iron);
    F.hangUp(v, B + 1, py + 5, B + 1, M.lanternR);
    return v;
  }, 2, 'small');

  /* ------------------------------------------------------------ town.theatre (Edo playhouse) ------------------------------------------------------------ */
  def('theatre', (vr, rng) => {
    const W = 68, Dd = 40, ov = 3, sx = W + 4, sz = Dd + 8, v = mk(sx, 72, sz), x0 = 2, x1 = W + 1, z0 = ov, z1 = ov + Dd - 1;
    block(v, { x0, x1, z0, z1, h1: 15, up: 16, wall: M.plaster, wall2: M.cedarV, low: 4, raised: false, roof: { mat: 'kawara', type: 'gable', fov: 5, bov: 3, sov: 2, rise: 14 } });
    v.carve(x0 + 1, 2, z0 + 1, W - 2, 30, Dd - 2); v.box(x0 + 1, 1, z0 + 1, W - 2, 1, Dd - 2, M.path);
    for (let x = x0 + 7; x < x1; x += 14) v.box(x, 31, z0, 1, 1, Dd, M.beam);
    for (let z = z0 + 7; z < z1; z += 14) for (let x = x0 + 7; x < x1; x += 14) { /* roof ties */ }
    // stage at the back with a pine painted on the back wall, curtain rail, hanamichi walkway to the front left
    const sz0 = z0 + 1, sz1 = z0 + 11; v.box(x0 + 9, 2, sz0, W - 18, 5, sz1 - sz0 + 1, (x, y, z) => y === 6 ? M.hinoki : z === sz1 ? M.cedarD : x === x0 + 9 || x === x1 - 9 ? M.cedarD : undefined);
    for (let z = sz0; z < sz1; z += 4) v.box(x0 + 10, 2, z, W - 20, 4, 1, M.beam);
    for (let x = x0 + 10; x < x1 - 9; x++) for (let y = 7; y < 26; y++) { const t = x - x0 - 10, trunk = Math.abs(t - 22 - Math.sin(y * .3) * 2) < 2 && y < 20, leaf = y > 15 && K.h2(x >> 1, y >> 1, 5) < .55 && Math.abs(t - 24) < 16 - (y - 16); v.set(x, y, z0 + 1, trunk ? M.barkD : leaf ? M.leafP : y < 9 ? M.hinoki : M.twYellow); }
    v.box(x0 + 8, 6, sz1 + 1, 1, 22, 1, M.beam); v.box(x1 - 8, 6, sz1 + 1, 1, 22, 1, M.beam); v.box(x0 + 8, 27, sz1 + 1, W - 15, 1, 1, M.beam);
    for (let x = x0 + 9; x < x1 - 8; x++) v.box(x, 24, sz1 + 1, 1, 3, 1, [M.lacquerB, M.persimmon, M.pinecloth][Math.floor((x - x0) / 3) % 3]);
    const hx = x0 + 6; v.box(hx, 2, sz1 - 2, 4, 5, z1 - sz1 - 2, (x, y, z) => y === 6 ? M.hinoki : y === 2 || z % 4 === 0 ? M.cedarD : undefined); v.box(hx, 2, sz1 - 2, 4, 5, 1, M.cedarD);
    // pit: masu boxes of low timber dividers, mats
    for (let z = sz1 + 2; z < z1 - 4; z++) for (let x = hx + 5; x < x1 - 4; x++) { const bx = (x - hx - 5) % 7 === 0, bz = (z - sz1 - 2) % 6 === 0; v.set(x, 2, z, bx || bz ? M.beam : M.tatami); }
    for (let x = hx + 6; x < x1 - 12; x += 7) for (let z = sz1 + 3; z < z1 - 5; z += 6) if (K.h2(x, z, 9) < .4) F.cushion(v, x + 2, 3, z + 2, M.indigo);
    // galleries (sajiki) on both sides, two tiers, with rails and lanterns
    for (const [ga, gb] of [[x0 + 1, x0 + 5], [x1 - 5, x1 - 1]]) for (const gy of [10, 20]) { v.box(ga, gy, sz1 + 1, gb - ga + 1, 1, z1 - sz1 - 1, M.floor); for (let z = sz1 + 1; z < z1; z += 7) v.box(ga === x0 + 1 ? gb : ga, 2, z, 1, gy - 2, 1, M.beam);
      v.rail(ga === x0 + 1 ? gb : ga, sz1 + 1, ga === x0 + 1 ? gb : ga, z1 - 1, gy + 1, M.lacquer, 3, 7, M.lacquer); for (let z = sz1 + 4; z < z1; z += 7) F.hang(v, ga === x0 + 1 ? gb : ga, gy + 6, z, 2, gy === 10 ? M.lanternR : M.lanternW); }
    v.stairs(x0 + 1, 2, z1 - 8, 4, 8, 3, M.cedarD, 1, true); v.stairs(x1 - 4, 2, z1 - 8, 4, 8, 3, M.cedarD, 1, true);
    // front: wide entry, painted billboards above, row of lanterns, drum tower (yagura) on the roof front, banners on poles
    door(v, Math.round(sx / 2) - 4, 8, z1, 2, 10); door(v, x0 + 10, 5, z1, 2, 9); door(v, x1 - 15, 5, z1, 2, 9);
    const bb = [M.persimmon, M.indigo, M.twYellow, M.crimson, M.pinecloth];
    for (let i = 0; i < 8; i++) { const x = x0 + 3 + i * 8; v.box(x, 17, z1 + 1, 7, 10, 1, M.cedarD); v.box(x + 1, 18, z1 + 1, 5, 8, 1, bb[i % 5]); v.box(x + 2, 20 + (i & 1) * 2, z1 + 1, 3, 3, 1, bb[(i + 2) % 5]); v.set(x + 3, 19, z1 + 1, M.linen); }
    hisashi(v, x0, x1, z1, 15, 5, 'kawara');
    for (let x = x0 + 2; x < x1 - 1; x += 4) F.hang(v, x, 14, z1 + 1, 3, (x >> 2) % 2 ? M.lanternR : M.lanternW);
    // yagura: box on the front roof slope wrapped in cloth, with spears on top
    const yx = Math.round(sx / 2) - 6, ry = topAt(v, yx, z1 - 2);
    const yb = ry - 2; v.box(yx, yb, z1 - 6, 12, 13, 8, (x, y, z) => x === yx || x === yx + 11 || z === z1 - 6 || z === z1 + 1 ? (y > yb + 9 ? M.lacquerB : M.indigo) : y === yb ? M.beam : AIR);
    v.box(yx + 2, yb + 2, z1 + 1, 8, 7, 1, M.linen); for (let i = 0; i < 4; i++) v.box(yx + 6 - i, yb + 3 + i, z1 + 1, 2 * i + 1 - (i > 2 ? 2 : 0), 1, 1, i < 3 ? M.persimmon : M.crimson);
    for (let x = yx; x < yx + 12; x += 2) v.box(x, yb + 14, z1 - 6, 1, 3, 1, M.iron);
    v.box(yx - 1, yb + 13, z1 - 7, 14, 1, 10, M.kawara);
    for (let i = 0; i < 7; i++) F.nobori(v, x0 + 1 + i * 10, 2, sz - 1, 24, bb[i % 5], M.linen);
    return v;
  }, 1, 'big');

  /* ------------------------------------------------------------ town.brewery ------------------------------------------------------------ */
  def('brewery', (vr, rng) => {
    const W = 56, Dd = 38, ov = 4, sx = W + 2, sz = Dd + 8, v = mk(sx, 60, sz), x0 = 1, x1 = W, z0 = ov, z1 = ov + Dd - 1;
    block(v, { x0, x1, z0, z1, h1: 30, wall: M.plaster, low: 12, lowM: M.yakisugi, raised: false, roof: { mat: 'kawara', fov: 4, bov: 4, rise: 15 } });
    v.box(x0 + 1, 1, z0 + 1, W - 2, 1, Dd - 2, M.flag);
    // big vats in two rows with a walkway at the rim height, stair up
    for (let i = 0; i < 4; i++) for (const zc of [z0 + 8, z0 + 21]) { const xc = x0 + 8 + i * 12; v.tube(xc, 2, zc, 5, 15, (a, b) => b % 5 === 3 ? M.rope : M.cedar); v.cyl(xc, 2, zc, 4, 1, M.cedarD); v.cyl(xc, 15, zc, 3.5, 1, i % 2 ? M.linen : M.twPot); }
    v.box(x0 + 1, 17, z0 + 13, W - 6, 1, 4, M.floor); v.box(x0 + 1, 17, z0 + 1, W - 6, 1, 2, M.floor);
    for (let x = x0 + 2; x < x1 - 5; x += 6) { v.box(x, 2, z0 + 14, 1, 15, 1, M.beam); v.box(x, 2, z0 + 1, 1, 15, 1, M.beam); }
    v.rail(x0 + 2, z0 + 16, x1 - 6, z0 + 16, 18, M.cedarD, 4, 6, M.beam);
    v.stairs(x1 - 5, 2, z0 + 28, 4, 16, 3, M.cedarD, 1, true);
    for (let x = x1 - 5; x < x1; x++) v.box(x, 17, z0 + 1, 1, 1, 12, M.floor);
    // rice steaming cauldron with fire, pressing box, barrels and rice sacks by the front
    F.kamado(v, x0 + 2, 2, z1 - 6, 2); v.cyl(x0 + 4, 5, z1 - 4, 2, 4, M.cedar); v.box(x0 + 3, 9, z1 - 5, 3, 1, 3, M.linen);
    v.box(x0 + 14, 2, z1 - 9, 8, 6, 5, M.cedarD); v.box(x0 + 13, 8, z1 - 8, 10, 2, 3, M.beam); v.box(x0 + 13, 2, z1 - 8, 1, 6, 1, M.beam); v.box(x0 + 22, 2, z1 - 8, 1, 6, 1, M.beam);
    for (let x = x0 + 26; x < x1 - 8; x += 4) { F.barrel(v, x, 2, z1 - 4); F.barrel(v, x + 2, 6, z1 - 4, 1.4, 3, M.cedar); }
    for (let x = x1 - 7; x < x1 - 1; x += 3) v.box(x, 2, z1 - 5, 3, 3, 4, M.rope);
    // front: lattice and plaster, sugidama cedar ball hung under the eave, sign boards, shop lanterns
    door(v, Math.round(sx / 2) - 3, 7, z1, 2, 11); noren(v, Math.round(sx / 2) - 3, 7, z1 + 1, 13, M.indigo, M.linen);
    for (let x = x0 + 2; x < x1 - 1; x += 7) if (Math.abs(x + 2 - sx / 2) > 7) koshi(v, x + 1, x + 5, z1, 4, 11, M.cedarD);
    const bx = Math.round(sx / 2) + 8; for (let y = 22; y < 30; y++) v.set(bx, y, z1 + 3, M.rope); v.box(bx, 29, z1 + 1, 1, 1, 3, M.beam); v.ball(bx, 19, z1 + 3, 3, 3, 3, vr ? M.leafC : M.grassDry);
    sign(v, x0 + 6, 12, 18, 6, z1 + 1, M.lacquerB, M.gold, 'steps');
    for (const x of [Math.round(sx / 2) - 6, Math.round(sx / 2) + 5]) F.hang(v, x, 14, z1 + 1, 4, M.lanternW);
    hisashi(v, x0, x1, z1, 15, 4, 'kawara');
    for (let x = x0 + 4; x < x1 - 4; x += 9) pane(v, x, x + 3, z0, 22, 25, (x / 9 | 0) % 3 === 0);
    return v;
  }, 2, 'big');

  /* ------------------------------------------------------------ town.teahouse (roadside chaya) ------------------------------------------------------------ */
  def('teahouse', (vr, rng) => {
    const W = [24, 20, 28][vr], Dd = 20, ov = 4, sx = W + 2, sz = Dd + 12, v = mk(sx, 34, sz), x0 = 1, x1 = W, z0 = ov, z1 = ov + Dd - 1;
    block(v, { x0, x1, z0, z1, h1: 14, wall: vr === 1 ? M.mudwall : M.plaster, low: 5, roof: { mat: vr === 1 ? 'thatch' : vr ? 'shingle' : 'kawara', fov: 8, bov: 3, rise: 11, curve: .25 } });
    // open front with posts; earth floor with benches under the deep eave
    v.box(x0, 1, z1 + 1, W, 1, sz - z1 - 1, M.path);
    for (let x = x0 + 1; x < x1; x++) if ((x - x0) % 7) v.carve(x, 2, z1, 1, 11, 1);
    v.box(x0 + 1, 2, z0 + 9, W - 2, 2, Dd - 10, AIR); v.box(x0 + 1, 3, z0 + 8, W - 2, 1, 1, M.floor);
    for (const [x, z] of [[x0 + 2, z1 - 5], [x0 + 12, z1 - 5], [x0 + 2, z1 + 3], [x0 + 12, z1 + 3]]) if (x + 8 < x1) v.box(x, 2, z, 8, 2, 3, (a, y) => y === 3 ? M.crimson : a === x || a === x + 7 ? M.cedarD : undefined);
    for (let z = z1 + 1; z < z1 + 8; z += 6) for (const x of [x0, x1]) v.box(x, 2, z, 1, 12, 1, M.beam);
    // kitchen counter with kettle on embers, jars, cups, umbrella and lanterns
    F.kamado(v, x1 - 10, 4, z0 + 1, 2); v.box(x0 + 2, 4, z0 + 4, 6, 3, 3, M.cedarD); for (let x = x0 + 2; x < x0 + 8; x += 2) v.set(x, 7, z0 + 5, M.twPot);
    F.shelf(v, x0 + 1, 4, z0 + 1, 2, 'x', rng); F.cushion(v, Math.round(W / 2), 4, z0 + 5, M.crimson);
    const ux = x1 - 4, uz = z1 + 5; v.box(ux, 2, uz, 1, 13, 1, M.bamboo); v.cyl(ux, 14, uz, 6, 1, M.crimson, 5); v.cyl(ux, 15, uz, 4, 1, M.crimson, 2); v.set(ux, 16, uz, M.crimson);
    F.hang(v, x0 + 3, 13, z1 + 1, 3, M.lanternR); F.hang(v, x1 - 7, 13, z1 + 1, 3, M.lanternR);
    v.box(x0 + 1, 2, z1 + 6, 3, 1, 2, M.cedar); v.box(x0 + 1, 3, z1 + 6, 1, 6, 1, M.beam); sign(v, x0 + 1, 3, 9, 5, z1 + 7, M.linen, M.crimson, 'disc');
    pane(v, x0 + 3, x0 + 7, z0, 6, 11, true);
    return v;
  }, 3, 'shop');

  /* ------------------------------------------------------------ town.clinic (machiya with herb drawers) ------------------------------------------------------------ */
  def('clinic', (vr, rng) => {
    const r = machiya(rng, { W: 28, Df: 22, gap: 7, Db: 10, up: 9, side: vr, wall: M.plaster, roof: 'kawaraD', noren: M.linen, mark: M.pinecloth, lit: .7 });
    const { v, x0, x1, zf, zm } = r, a = r.side ? x0 + 1 : r.px1 + 2, b = r.side ? r.px0 - 2 : x1 - 1;
    // herb drawer wall: grid of small drawers with iron pulls
    for (let x = a; x <= b; x++) for (let y = 4; y < 14; y++) v.set(x, y, zm + 1, (x + y) % 2 ? M.hinoki : y % 2 ? M.iron : M.hinoki);
    for (let y = 4; y < 14; y++) { v.set(a + 2, y, zm + 1, M.hinoki); v.set(a + 3, y, zm + 1, M.hinoki); v.set(a + 4, y, zm + 1, M.hinoki); v.set(a + 5, y, zm + 1, M.hinoki); v.set(a + 6, y, zm + 1, M.hinoki); }
    for (let y = 4; y < 12; y++) for (let x = a + 3; x < a + 6; x++) v.set(x, y, zm + 1, AIR);
    // patients' futons, mortar and grinder, jars of herbs
    F.futon(v, a + 1, 4, zf - 9, 4, 7, 'z', M.linen); F.table(v, b - 5, 4, zf - 6, 4, 3); v.set(b - 4, 6, zf - 5, M.bronze); v.set(b - 3, 6, zf - 5, M.twPot);
    v.box(b - 2, 4, zm + 3, 3, 1, 1, M.iron); for (let x = a; x < b; x += 2) v.set(x, 4, zf - 1, M.twPot);
    // gourd-shaped sign hung by the door
    const gx = r.px0 - 1, gz = zf + 2; v.box(gx, 12, zf + 1, 1, 1, 2, M.beam); for (let y = 10; y < 12; y++) v.set(gx, y, gz, M.rope); v.ball(gx, 8, gz, 1.5, 1.5, 1, M.twYellow); v.ball(gx, 5, gz, 2, 2, 1.2, M.twYellow); v.set(gx, 10, gz, M.crimson);
    return v;
  }, 2, 'shop');

  /* ------------------------------------------------------------ town.school (terakoya) ------------------------------------------------------------ */
  def('school', (vr, rng) => {
    const W = 40, Dd = 28, ov = 4, sx = W + 2, sz = Dd + 10, v = mk(sx, 38, sz), x0 = 1, x1 = W, z0 = ov, z1 = ov + Dd - 1;
    block(v, { x0, x1, z0, z1, h1: 15, wall: M.mudwall, low: 5, roof: { mat: vr ? 'kawara' : 'shingle', type: 'irimoya', fov: 6, bov: 4, sov: 1, rise: 12 } });
    // veranda and shoji front, entrance
    v.box(x0, 3, z1 + 1, W, 1, 4, M.floor); for (let x = x0; x <= x1; x += 7) v.box(x, 2, z1 + 4, 1, 1, 1, M.beam); v.box(Math.round(W / 2) - 2, 2, z1 + 5, 5, 1, 2, M.granite);
    for (let x = x0 + 1; x < x1; x++) for (let y = 4; y < 14; y++) if ((x - x0) % 7) v.set(x, y, z1, y > 12 ? M.beam : (x > W / 2 - 3 && x < W / 2 + 4) ? AIR : M.shoji);
    // rows of small desks with cushions, teacher's desk, shelves of books, writing practice sheets on the walls
    for (let z = z0 + 8; z < z1 - 3; z += 5) for (let x = x0 + 3; x < x1 - 4; x += 6) { F.table(v, x, 4, z, 4, 2, M.lacquerB); F.cushion(v, x + 1, 4, z + 2, z % 2 ? M.indigo : M.persimmon); v.set(x + 1, 6, z, M.linen); }
    F.table(v, Math.round(W / 2) - 3, 4, z0 + 3, 6, 3, M.cedarD); F.cushion(v, Math.round(W / 2) - 1, 4, z0 + 1, M.crimson);
    F.shelf(v, x0 + 1, 4, z0 + 1, 7, 'x', rng, [M.twBooks], [2, 4, 6, 8]); F.shelf(v, x1 - 8, 4, z0 + 1, 7, 'x', rng, [M.twBooks], [2, 4, 6, 8]);
    for (const wx of [x0 + 1, x1 - 1]) for (let z = z0 + 4; z < z1 - 3; z += 3) { v.box(wx, 8, z, 1, 3, 2, M.linen); v.set(wx, 9, z + (z & 1), M.lacquerB); }
    for (const x of [x0 + 8, x1 - 8]) F.hangUp(v, x, 12, Math.round((z0 + z1) / 2), M.lanternW);
    v.box(x1 - 4, 2, z1 + 5, 1, 8, 1, M.beam); sign(v, x1 - 5, 3, 7, 6, z1 + 6, M.hinoki, M.lacquerB, 'bar');
    return v;
  }, 2, 'big');

  /* ------------------------------------------------------------ town.tenement (nagaya) ------------------------------------------------------------ */
  def('tenement', (vr, rng) => {
    const n = [4, 3, 5][vr], U = 11, W = n * U + 1, Dd = 18, ov = 4, sx = W + 2, sz = Dd + 8, v = mk(sx, 30, sz), x0 = 1, x1 = W, z0 = ov, z1 = ov + Dd - 1;
    block(v, { x0, x1, z0, z1, h1: 13, wall: M.mudwall, low: 5, lowM: M.cedarV, roof: { mat: vr === 1 ? 'kawara' : 'shingle', fov: 4, bov: 4, rise: 8 } });
    v.box(x0, 1, z1 + 1, W, 1, 3, M.path);
    for (let i = 0; i < n; i++) {
      const ux = x0 + i * U; if (i) part(v, z0 + 1, z1 - 1, ux, 2, 12, 'z', M.mudwall);
      // doma at the front with stove and water jar; one room of tatami behind with futon, chest, hearth or brazier
      v.box(ux + 1, 2, z1 - 7, U - 1, 2, 7, AIR); v.box(ux + 1, 2, z1 - 8, U - 1, 2, 1, M.floor);
      door(v, ux + 2, 5, z1, 2, 9); for (let x = ux + 7; x < ux + U; x++) for (let y = 5; y < 10; y++) v.set(x, y, z1, (x + i) % 2 ? M.cedarD : AIR);
      F.kamado(v, ux + 7, 2, z1 - 6, 0); v.box(ux + 7, 2, z1 - 4, 3, 3, 3, M.clay); v.set(ux + 8, 4, z1 - 3, M.ember); v.tube(ux + 9, 2, z1 - 1 - 1, 1, 3, M.twPot);
      F.futon(v, ux + 1, 4, z0 + 1, 4, 7, 'z', [M.indigo, M.persimmon, M.pinecloth, M.crimson][(i + vr) % 4]); F.chest(v, ux + 7, 4, z0 + 1, 3, 5, 2, 'z+');
      v.box(ux + 6, 4, z0 + 6, 2, 2, 2, M.clay); v.set(ux + 6, 5, z0 + 6, M.ember);
      if ((i + vr) % 2) pane(v, ux + 4, ux + 7, z0, 6, 10, (i + vr) % 3 === 0);
      // potted plants and a bucket by each door
      v.set(ux + 7, 2, z1 + 1, M.clay); v.set(ux + 7, 3, z1 + 1, (i & 1) ? M.leafG : M.mapleO); if (i % 2 === 0) v.tube(ux + 9, 2, z1 + 2, 1, 2, M.cedar);
    }
    return v;
  }, 3, 'house');

  /* ------------------------------------------------------------ town.shed ------------------------------------------------------------ */
  def('shed', (vr, rng) => {
    const W = [14, 18][vr], Dd = 14, v = mk(W + 2, 22, Dd + 6), x0 = 1, x1 = W, z0 = 3, z1 = 3 + Dd - 1;
    block(v, { x0, x1, z0, z1, h1: 11, wall: M.cedarV, low: 0, raised: false, roof: { mat: 'shingle', fov: 3, bov: 3, rise: 5 } });
    door(v, x0 + 2, 5, z1, 2, 8);
    for (let x = x0 + 1; x < x1 - 1; x += 1) for (let y = 2; y < 2 + 3 + (x & 1); y++) v.set(x, y, z0 + 1, M.bark);
    v.box(x1 - 3, 2, z0 + 4, 2, 6, 1, M.rope); v.box(x1 - 1, 4, z1 - 5, 1, 6, 1, M.iron); v.set(x1 - 1, 10, z1 - 5, M.beamL); F.barrel(v, x0 + 9, 2, z1 - 3);
    return v;
  }, 2, 'small');

  /* ------------------------------------------------------------ props ------------------------------------------------------------ */
  def('stall', (vr, rng) => {
    const v = mk(16, 18, 12); v.box(1, 0, 1, 14, 2, 10, M.path); // ground pad under the stall
    const post = (x, z, h) => v.box(x, 2, z, 1, h, 1, M.beamL);
    const kind = vr % 5;
    if (kind === 0) { // noodle cart stall with its own little roof, red lantern, bench
      v.box(2, 2, 3, 10, 5, 6, M.cedar); v.box(2, 7, 3, 10, 1, 6, M.cedarD); v.box(8, 7, 4, 3, 1, 3, M.iron); v.set(9, 8, 5, M.spring); v.set(3, 3, 9, M.ember);
      for (const [x, z] of [[2, 3], [11, 3], [2, 8], [11, 8]]) v.box(x, 8, z, 1, 5, 1, M.beamL);
      v.roof({ x: 1, z: 2, w: 12, d: 8, y: 13, rise: 2, mat: 'shingle', axis: 'x', curve: 0 }); F.hang(v, 11, 12, 9, 3, M.lanternR); noren(v, 2, 10, 9, 12, M.indigo);
      v.box(3, 2, 10, 8, 2, 1, (x, y) => y === 3 ? M.cedarD : x === 3 || x === 10 ? M.cedarD : undefined);
    } else {
      for (const [x, z] of [[1, 2], [13, 2], [1, 9], [13, 9]]) post(x, z, 9);
      v.box(1, 5, 2, 13, 1, 8, M.cedar); v.box(1, 11, 2, 13, 1, 8, M.beamL);
      const cloth = [0, M.linen, M.indigo, M.persimmon, M.pinecloth][kind]; v.box(0, 12, 1, 15, 1, 10, cloth); v.box(0, 10, 10, 15, 2, 1, cloth);
      if (kind === 1) for (let x = 2; x < 13; x += 3) { v.box(x, 6, 3, 2, 1, 2, M.rope); v.box(x, 7, 3, 2, 1, 2, rng.pick([M.persimmon, M.mapleO, M.twYellow])); v.box(x, 6, 6, 2, 1, 2, M.rope); v.box(x, 7, 6, 2, 1, 2, rng.pick([M.leafG, M.clay, M.persimmon])); }
      if (kind === 2) for (let x = 2; x < 13; x += 2) { v.box(x, 6, 4, 1, 2, 1, M.cedar); v.box(x, 8, 4, 1, 2, 1, rng.pick([M.sakura, M.mapleO, M.ginkgo, M.leafL])); v.set(x, 6, 7, M.twPot); v.set(x, 7, 7, M.maple); }
      if (kind === 3) for (let x = 2; x < 13; x += 2) { v.box(x, 6, 5, 1, 4, 1, M.bamboo); v.box(x - (x % 4 ? 0 : 1), 9, 5, 2, 1, 1, rng.pick([M.crimson, M.twYellow, M.indigo, M.persimmon])); v.set(x, 6, 8, rng.pick([M.lacquer, M.twSweet, M.twYellow])); }
      if (kind === 4) { v.box(3, 6, 4, 8, 1, 3, M.charcoal); v.box(5, 6, 5, 4, 1, 1, M.ember); for (let x = 3; x < 11; x += 2) v.box(x, 7, 4, 1, 1, 3, M.bamboo); for (let x = 3; x < 11; x += 2) v.set(x, 8, 5, M.clay); }
    }
    return v;
  }, 5, 'prop');

  def('cart', (vr, rng) => { // two-wheel handcart: wheels in the y-z plane, axle along x
    const v = mk(14, 10, 20), wz = 8; v.ay = 0;
    for (const x of [1, 12]) { for (let a = 0; a < 360; a += 8) { const r = a * Math.PI / 180; v.set(x, Math.round(4 + 3.6 * Math.sin(r)), Math.round(wz + 3.6 * Math.cos(r)), M.beam); } v.line([x, 1, wz], [x, 7, wz], .4, M.beamL); v.line([x, 4, wz - 3], [x, 4, wz + 3], .4, M.beamL); }
    v.box(1, 4, wz, 12, 1, 1, M.iron); v.box(2, 5, 2, 10, 1, 14, M.cedar); v.box(2, 6, 2, 1, 2, 14, M.cedarD); v.box(11, 6, 2, 1, 2, 14, M.cedarD);
    v.box(3, 5, 16, 1, 1, 4, M.beamL); v.box(10, 5, 16, 1, 1, 4, M.beamL); v.box(3, 5, 19, 8, 1, 1, M.beamL); v.box(6, 0, 2, 2, 5, 1, M.beamL);
    if (vr === 1) { v.box(3, 6, 3, 8, 3, 6, M.rope); v.box(4, 9, 4, 6, 1, 4, M.rope); } else if (vr === 2) { F.barrel(v, 5, 6, 6, 1.5, 3); F.barrel(v, 9, 6, 6, 1.5, 3); F.barrel(v, 7, 6, 11, 1.5, 3); } else { v.box(3, 6, 3, 8, 2, 4, M.bark); v.box(3, 6, 9, 3, 2, 3, M.persimmon); }
    return v;
  }, 3, 'prop');

  def('barrels', (vr, rng) => {
    const v = mk(14, 14, 10); v.box(0, 0, 0, 14, 2, 10, M.path);
    const n = 3 + vr; for (let i = 0; i < n && i < 4; i++) F.barrel(v, 2 + i * 3.3, 2, 3, 1.5, 5, i % 2 ? M.cedar : M.hinoki);
    for (let i = 0; i < 3; i++) F.barrel(v, 3.5 + i * 3.3, 7, 3, 1.5, 5); v.box(2, 2, 6, 10, 1, 3, M.beam);
    for (let i = 0; i < 3; i++) { v.cyl(3 + i * 4, 3, 7.5, 1.4, 3, M.rope); v.set(3 + i * 4, 6, 7, vr ? M.crimson : M.linen); }
    return v;
  }, 2, 'prop');

  def('bench', (vr, rng) => { const v = mk(10, 6, 5); v.box(0, 0, 0, 10, 2, 5, M.path); v.box(0, 2, 1, 1, 2, 3, M.cedarD); v.box(9, 2, 1, 1, 2, 3, M.cedarD); v.box(0, 4, 1, 10, 1, 3, vr ? M.cedar : M.crimson); v.box(4, 2, 2, 2, 1, 1, M.cedarD); v.box(1, 2, 2, 8, 1, 1, M.beam); return v; }, 2, 'prop');

  def('well', (vr, rng) => {
    const v = mk(13, 22, 13), c = 6; v.box(0, 0, 0, 13, 2, 13, M.flag); v.cyl(c, 0, c, 2.6, 2, AIR); v.cyl(c, -0, c, 2, 1, M.water);
    v.tube(c, 2, c, 4, 4, M.granite, 1.5); v.cyl(c, 2, c, 2.6, 4, AIR); v.box(c - 5, 2, c, 1, 16, 1, M.beam); v.box(c + 5, 2, c, 1, 16, 1, M.beam); v.box(c - 5, 17, c, 11, 1, 1, M.beam);
    v.roof({ x: 0, z: c - 4, w: 13, d: 9, y: 18, rise: 3, mat: vr ? 'shingle' : 'kawara', axis: 'x', curve: .2 });
    upTo(v, c - 5, 18, c, M.beam); upTo(v, c + 5, 18, c, M.beam); upTo(v, c, 16, c, M.cedarD); for (let y = 9; y < 16; y++) v.set(c, y, c, M.rope); v.box(c, 8, c, 1, 1, 1, M.cedar); v.box(c - 3, 6, c - 3, 2, 2, 2, M.cedar);
    v.tube(c + 3, 2, c - 4, 1, 3, M.cedar); return v;
  }, 2, 'prop');

  def('woodpile', (vr, rng) => { const W = [14, 20][vr], v = mk(W + 2, 14, 8); v.box(0, 0, 0, W + 2, 2, 8, M.path);
    for (let x = 1; x <= W; x++) for (let y = 2; y < 9 + (x % 3 === 0 ? 1 : 0); y++) v.box(x, y, 2, 1, 1, 4, (a, b, c) => (a + b + c) % 3 ? M.bark : M.beamL);
    v.box(0, 2, 2, 1, 11, 4, M.beam); v.box(W + 1, 2, 2, 1, 11, 4, M.beam); v.box(0, 12, 1, W + 2, 1, 6, M.shingle); v.box(1, 9, 3, W, 3, 1, M.beam); return v; }, 2, 'prop');

  def('laundry', (vr, rng) => { const v = mk(22, 14, 4), cs = [M.indigo, M.linen, M.persimmon, M.pinecloth, M.twYellow, M.crimson]; v.box(0, 0, 0, 22, 2, 4, M.path);
    for (const x of [1, 20]) v.box(x, 2, 1, 1, 11, 1, M.bamboo); v.box(1, 12, 1, 20, 1, 1, M.bamboo);
    for (let x = 3; x < 19; x += 3) { const l = 4 + ((x * 7 + vr) % 4); v.box(x, 12 - l, 1, 2, l, 1, cs[(x + vr) % 6]); } return v; }, 2, 'prop');

  def('signpost', (vr, rng) => { const v = mk(6, 14, 6); v.box(1, 0, 1, 4, 2, 4, M.granite); v.box(2, 2, 2, 2, 11, 2, M.hinoki); v.box(1, 12, 1, 4, 1, 4, vr ? M.copper : M.shingle);
    v.box(4, 9, 2, 2, 2, 1, M.cedar); v.box(0, 7, 3, 2, 2, 1, M.cedar); for (let y = 4; y < 11; y += 2) v.set(3, y, 4, M.lacquerB); return v; }, 2, 'prop');

  def('lanternpost', (vr, rng) => { const v = mk(5, 16, 5); v.box(0, 0, 0, 5, 2, 5, M.granite); v.box(2, 2, 2, 1, 9, 1, M.beam);
    if (vr) { v.box(1, 11, 1, 3, 3, 3, M.lanternW); v.box(1, 14, 1, 3, 1, 3, M.lacquerB); v.set(2, 15, 2, M.lacquerB); } else { v.box(1, 11, 1, 3, 1, 3, M.lacquerB); v.box(1, 12, 1, 3, 3, 3, (x, y, z) => x === 2 || z === 2 ? M.lanternW : M.beam); v.box(0, 15, 0, 5, 1, 5, M.shingle); }
    v.set(2, 10, 3, M.beam); return v; }, 2, 'prop');

  def('planter', (vr, rng) => { const v = mk(10, 8, 4); v.box(0, 0, 0, 10, 2, 4, M.path); v.box(0, 2, 0, 10, 2, 4, M.cedar); v.box(1, 3, 1, 8, 1, 2, M.dirt);
    for (let x = 1; x < 9; x++) { const h = 1 + ((x * 5 + vr) % 3); v.box(x, 4, 1 + (x & 1), 1, h, 1, [M.leafG, M.mapleO, M.ginkgo, M.leafL][(x + vr) % 4]); } return v; }, 2, 'prop');

  def('firebucket', (vr, rng) => { const v = mk(10, 12, 6); v.box(0, 0, 0, 10, 2, 6, M.path); v.box(0, 2, 0, 10, 4, 6, M.cedar); v.box(1, 5, 1, 8, 1, 4, M.water);
    // pyramid of buckets on the lid board
    v.box(0, 6, 0, 10, 1, 6, M.cedarD); for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) v.box(1 + i * 2 + r, 7 + r * 2, 2, 2, 2, 2, r === 1 ? M.lacquerB : M.lacquer);
    return v; }, 1, 'prop');
}
