'use strict';
/* 15-villages.js : Thatch Hollow (thatch.*) and Yumoto Hot Springs (yumoto.*). Prefabs, terrain shaping and placements.
   K.STEAM : list of [x,y,z,strength] in metres where hot water steams (creek, baths, vents) for the fx code to puff 'steam'. */
{
  const M = K.M, D = K.defMat;
  D('soot', { c: '#2b211b', c2: '#3b2c22', pat: 'beam', hard: 3, burn: .5, snd: 'wood', mass: .65 });
  D('kaki', { c: '#e8661c', c2: '#f7922f', pat: 'leaf', hard: .3, burn: .5, snd: 'leaf', mass: .1 });
  D('kote1', { c: '#3d6a8c', c2: '#e8e0cd', pat: 'plaster', hard: 1.4, snd: 'stone', mass: 1 });
  D('kote2', { c: '#b45f38', c2: '#efe4cc', pat: 'plaster', hard: 1.4, snd: 'stone', mass: 1 });
  D('kote3', { c: '#5d8656', c2: '#e6dcc4', pat: 'plaster', hard: 1.4, snd: 'stone', mass: 1 });
  D('tray', { c: '#a88a56', c2: '#7a6340', pat: 'shoji', hard: .5, burn: 1, snd: 'wood', mass: .2 });
  D('sulfur', { c: '#cdbb63', c2: '#9f9358', pat: 'cliff', hard: 3, snd: 'stone', mass: 2.2, to: 'gravel' });
  const S = K.smooth, h2 = K.h2;
  K.STEAM = K.STEAM || [];

  // ---------- small helpers ----------
  const upTo = (v, x, y, z, m, lim = 40) => { for (let q = y; q < Math.min(v.sy, y + lim); q++) { if (v.get(x, q, z)) return; v.set(x, q, z, m); } };
  // stair that is joined face to face: each tread 2 cells tall. dir 0 +x, 1 -x, 2 +z, 3 -z. first tread top at y
  const stair = (v, x, y, z, w, n, dir, m) => { for (let s = 0; s < n; s++) { const a = dir === 0 ? x + s : dir === 1 ? x - s : x, c = dir === 2 ? z + s : dir === 3 ? z - s : z;
    if (dir < 2) v.box(a, y + s - 1, c, 1, 2, w, m); else v.box(a, y + s - 1, c, w, 2, 1, m); } };
  // weather a thatch roof: old patches and moss, keeping the slope axis
  const weather = (v, seed, pOld, pMoss) => { const d = v.d, sx = v.sx, sz = v.sz, tA = M.thatch, tX = M.thatchX, oA = M.thatchD, oX = M.thatchDX;
    for (let i = 0; i < d.length; i++) { const m = d[i]; if (m !== tA && m !== tX && m !== oA && m !== oX) continue; const x = i % sx, z = ((i / sx) | 0) % sz, y = (i / (sx * sz)) | 0;
      const n = h2(x >> 2, (z >> 2) + y * 7, seed); if (n < pMoss && !d[i + sx * sz]) d[i] = M.moss; else if (n < pMoss + pOld) d[i] = m === tA || m === oA ? oA : oX; } };
  // posts + panel walls around a rectangle. o: {x,z,w,d,y,h,post,low,lowH,up,every}
  const frame = (v, o) => { const { x, z, w, d, y, h } = o, ev = o.every || 7;
    v.walls(x, y, z, w, o.lowH ?? 4, d, o.low); v.walls(x, y + (o.lowH ?? 4), z, w, h - (o.lowH ?? 4), d, o.up);
    for (let a = x; a < x + w; a += ev) { v.box(a, y, z, 1, h, 1, o.post); v.box(a, y, z + d - 1, 1, h, 1, o.post); }
    for (let c = z; c < z + d; c += ev) { v.box(x, y, c, 1, h, 1, o.post); v.box(x + w - 1, y, c, 1, h, 1, o.post); }
    v.box(x + w - 1, y, z, 1, h, 1, o.post); v.box(x + w - 1, y, z + d - 1, 1, h, 1, o.post); v.box(x, y, z + d - 1, 1, h, 1, o.post);
    if (o.band) { v.walls(x, y + h - 2, z, w, 2, d, o.band); v.walls(x, y + (o.lowH ?? 4), z, w, 1, d, o.band); } };
  const lantern = (v, x, y, z, m = M.lanternW) => { v.box(x, y, z, 2, 3, 2, m); v.box(x, y + 3, z, 2, 1, 2, M.soot); };
  const futon = (v, x, y, z, along) => { if (along) { v.box(x, y, z, 7, 1, 4, M.linen); v.box(x + 2, y + 1, z, 5, 1, 4, M.indigo); v.box(x, y + 1, z + 1, 1, 1, 2, M.linen); } else { v.box(x, y, z, 4, 1, 7, M.linen); v.box(x, y + 1, z + 2, 4, 1, 5, M.indigo); v.box(x + 1, y + 1, z, 2, 1, 1, M.linen); } };
  const table = (v, x, y, z, w = 4, d = 3) => { v.box(x, y, z, 1, 1, 1, M.lacquerB); v.box(x + w - 1, y, z, 1, 1, 1, M.lacquerB); v.box(x, y, z + d - 1, 1, 1, 1, M.lacquerB); v.box(x + w - 1, y, z + d - 1, 1, 1, 1, M.lacquerB); v.box(x, y + 1, z, w, 1, d, M.lacquerB); };
  const andon = (v, x, y, z) => { v.set(x, y, z, M.soot); v.box(x, y + 1, z, 1, 2, 1, M.shojiL); };

  // =====================================================================================
  //                                       THATCH HOLLOW
  // =====================================================================================
  // gassho farmhouse: ridge along x, front (door) on +z. 60 degree thatch, three attic floors
  K.def('thatch.gassho', (vr, rng) => {
    const P = [[96, 48, 0], [80, 46, 0], [88, 50, 1], [72, 44, 0]][vr], L = P[0], W = P[1], annex = P[2] ? 22 : 0, ov = 4, th = 3;
    const sx = L + 2 * ov + annex, sz = W + 2 * ov, x0 = ov, z0 = ov, Wt = W + 2 * ov, T = (Wt - 1) / 2, rise = Math.round(1.732 * T);
    const yR = 16 + th - 1 - Math.round(rise * ov / T), sy = yR + rise + 8, v = new K.Vox(sx, sy, sz); v.ay = 2; v.ax = x0 + (L >> 1); v.az = sz >> 1;
    const Ld = Math.round(L * .3), xL = x0 + L - 1, zF = z0 + W - 1, old = vr === 3;
    // ground: gravel drip line under the eaves, stone base, earth floor inside
    v.box(0, 1, 0, L + 2 * ov, 1, sz, (x, y, z) => h2(x, z, 9) < .5 ? M.gravel : M.cobble);
    v.box(x0 - 1, 0, z0 - 1, L + 2, 2, W + 2, M.granite); v.box(x0, 0, z0, L, 2, W, M.dirt); v.box(x0 + 1, 1, z0 + 1, Ld, 1, W - 2, M.clay);
    // ground storey walls y 2..13
    const lowM = old ? M.cedarD : M.cedarV;
    frame(v, { x: x0, z: z0, w: L, d: W, y: 2, h: 12, post: M.beam, low: lowM, lowH: 5, up: M.mudwall, band: M.soot });
    // raised floor y=3 beyond the doma, sleepers below
    v.box(x0 + Ld + 1, 3, z0 + 1, L - Ld - 2, 1, W - 2, M.floor); for (let a = x0 + Ld + 1; a < xL; a += 7) v.box(a, 2, z0 + 1, 1, 1, W - 2, M.beam);
    // front: big door at the doma, shoji windows in the living part
    const dX = x0 + 4 + (vr & 1) * 4; v.carve(dX, 2, zF, 8, 9, 1); v.box(dX - 1, 2, zF, 1, 10, 1, M.beam); v.box(dX + 8, 2, zF, 1, 10, 1, M.beam); v.box(dX - 1, 11, zF, 10, 1, 1, M.soot);
    v.box(dX + 8 + 1, 2, zF - 1, 7, 9, 1, M.cedarD); // the sliding door, pushed open inside
    v.box(dX + 2, 11, zF + 1, 4, 1, 1, M.indigo); v.box(dX + 2, 8, zF + 1, 4, 3, 1, M.indigo); // noren
    lantern(v, dX - 3, 8, zF + 1);
    let lit = 0;
    for (let a = x0 + Ld + 2; a + 5 < xL; a += 7) { const L2 = (lit < 2 && h2(a, vr, 3) < .5) ? (lit++, M.shojiL) : M.shoji; v.box(a, 6, zF, 5, 5, 1, L2); v.box(a, 6, z0, 5, 4, 1, h2(a, 1, vr) < .5 ? M.lattice : M.mudwall); }
    // side door on the back for the barn part
    v.carve(x0 + 3, 2, z0, 6, 9, 1);
    // big interior posts (daikoku) and the irori hearth in the main room
    for (let a = x0 + 14; a < xL - 4; a += 14) v.box(a, 2, z0 + (W >> 1), 2, 12, 2, M.soot);
    const iX = x0 + Ld + 8, iZ = z0 + (W >> 1) - 9; v.box(iX - 1, 3, iZ - 1, 8, 1, 8, M.soot); v.carve(iX, 3, iZ, 6, 1, 6); v.box(iX, 2, iZ, 6, 1, 6, M.ash); v.box(iX + 2, 2, iZ + 2, 2, 1, 2, M.ember); v.box(iX + 1, 2, iZ + 3, 1, 1, 1, M.charcoal); v.set(iX + 3, 3, iZ + 2, M.fire);
    v.box(iX - 1, 13, iZ + 3, 8, 1, 1, M.soot); v.box(iX + 3, 6, iZ + 3, 1, 7, 1, M.iron); v.box(iX + 2, 5, iZ + 2, 3, 2, 3, M.iron); v.box(iX + 3, 12, iZ + 3, 1, 1, 1, M.beam);
    // zabuton cushions round the hearth
    for (const [a, c] of [[iX + 2, iZ - 3], [iX + 2, iZ + 7], [iX - 3, iZ + 2], [iX + 7, iZ + 2]]) v.box(a, 4, c, 2, 1, 2, M.indigo);
    // tatami rooms at the far end with shoji partition
    const tX = x0 + Ld + 22; if (tX < xL - 12) { v.box(tX + 1, 3, z0 + 1, xL - tX - 1, 1, W - 2, M.tatami); v.box(tX, 4, z0 + 1, 1, 10, W - 2, M.shoji); v.carve(tX, 4, z0 + (W >> 1) - 3, 1, 8, 6);
      for (let c = z0 + 1; c < zF; c += 7) v.box(tX, 4, c, 1, 10, 1, M.beam);
      v.box(xL - 5, 4, z0 + 1, 4, 6, 3, M.lacquerB); v.box(xL - 4, 7, z0 + 3, 2, 2, 1, M.gold); futon(v, tX + 4, 4, z0 + 3, true); andon(v, xL - 3, 4, zF - 4); }
    // doma: barn pen, tools, firewood, water jar, straw
    v.rail(x0 + 1, z0 + 12, x0 + 12, z0 + 12, 2, M.beam, 5, 4); v.rail(x0 + 12, z0 + 1, x0 + 12, z0 + 12, 2, M.beam, 5, 4);
    v.box(x0 + 1, 2, z0 + 1, 8, 3, 8, (x, y, z) => y < 4 || h2(x, z, 4) < .6 ? M.thatchD : undefined);
    v.box(x0 + 1, 2, zF - 8, 2, 5, 7, M.bark); v.box(x0 + 1, 7, zF - 8, 1, 1, 7, M.barkD);
    for (let k = 0; k < 4; k++) { const c = z0 + 15 + k * 3; v.box(x0 + 1, 2, c, 1, 8, 1, M.beam); v.box(x0 + 2, 9, c, 1, 1, 1, M.iron); }
    v.cyl(x0 + Ld - 3, 2, zF - 4, 1.6, 4, M.clay); v.set(x0 + Ld - 3, 5, zF - 4, M.water);
    v.box(x0 + Ld - 4, 2, z0 + 3, 3, 3, 3, M.rope); v.box(x0 + Ld - 4, 5, z0 + 3, 3, 2, 3, M.rope);
    // roof
    const H = v.roof({ x: 0, z: 0, w: L + 2 * ov, d: sz, y: yR, rise, type: 'gable', axis: 'x', mat: old ? 'thatchD' : 'thatch', ridge: M.thatchD, ridgeH: 3, under: M.soot, curve: .03, thick: th, wall: M.cedarD, wallIn: [ov, ov, -(14 - yR)] });
    // walls reach up to the roof
    for (let a = x0; a <= xL; a++) { upTo(v, a, 14, z0, M.soot, 8); upTo(v, a, 14, zF, M.soot, 8); }
    // attic floors with slats, joists and silkworm racks
    const AF = [14, 26, 38]; const room = (a, c, y) => !v.get(a, y, c) && H(a, c) - th > y + 1;
    for (const [fi, y] of AF.entries()) {
      for (let a = x0 + 1; a < xL; a++) for (let c = z0 + 1; c < zF; c++) { if (!room(a, c, y)) continue; const joist = (a - x0) % 7 === 0; v.set(a, y, c, joist ? M.soot : (fi < 2 && c % 5 === 0) ? 0 : M.cedarD); if (joist) v.set(a, y - 1, c, M.soot); }
      // gable windows
      const wy = y + 3, wl = fi === 0 && vr !== 1 ? M.shojiL : M.shoji; for (const a of [x0, xL]) { const hw = fi === 2 ? 2 : 4; v.box(a, wy, (sz >> 1) - hw, 1, fi === 2 ? 4 : 5, hw * 2, a === x0 ? wl : M.shoji); v.box(a, wy - 1, (sz >> 1) - hw - 1, 1, 1, hw * 2 + 2, M.soot); }
      if (fi < 2) { // racks of silkworm trays
        for (let c = z0 + 6; c < zF - 6; c += 8) for (let a = x0 + 6 + fi * 3; a + 12 < xL - 6; a += 18) { let ok = true; for (let q = 0; q < 12 && ok; q++) for (const cc of [c, c + 3]) if (!(H(a + q, cc) - th > y + 10) || v.get(a + q, y + 1, cc)) ok = false; if (!ok) continue;
          for (const [pa, pc] of [[a, c], [a + 11, c], [a, c + 3], [a + 11, c + 3]]) v.box(pa, y + 1, pc, 1, 9, 1, M.soot); for (let k = 2; k <= 8; k += 2) v.box(a, y + k, c, 12, 1, 4, M.tray); }
      } else for (let a = x0 + 8; a < xL - 8; a += 9) if (room(a, sz >> 1, y + 4)) v.box(a, y + 1, (sz >> 1) - 2, 5, 3, 4, (b, yy, c) => h2(b, c + yy, 5) < .5 ? M.thatch : M.thatchD);
    }
    // ladder stairs between floors (cut the floor above)
    const st = (x, y, z, n, dir) => { stair(v, x, y, z, 4, n, dir, M.soot); for (let s = 0; s < n; s++) { const a = dir === 0 ? x + s : x - s; for (let k = 1; k < 5; k++) for (let c = z; c < z + 4; c++) if (y + s + k < y + n + 1) { const yy = y + s + k; if (v.get(a, yy, c) === M.cedarD || v.get(a, yy, c) === M.soot) v.set(a, yy, c, 0); } } };
    st(x0 + Ld + 2, 4, zF - 6, 11, 0); st(xL - 14, 15, z0 + (W >> 1) + 2, 12, 1); st(x0 + 18, 27, z0 + (W >> 1) - 1, 12, 0);
    // ridge: cross logs every 10 cells
    for (let a = 4; a < L + 2 * ov - 4; a += 10) { let t = -1; for (let y = sy - 1; y > 0; y--) if (v.get(a, y, sz >> 1)) { t = y; break; } if (t > 0) v.box(a, t + 1, (sz >> 1) - 3, 1, 1, 7, M.soot); }
    // annex: a shingled lean-to for tools on the +x end
    if (annex) { const ax0 = xL + 1, az0 = z0 + 8, aw = annex - 2, ad = W - 16; frame(v, { x: ax0, z: az0, w: aw, d: ad, y: 2, h: 10, post: M.beam, low: M.cedarD, lowH: 10, up: M.cedarD });
      v.carve(ax0 + 1, 2, az0 + ad - 1, aw - 2, 9, 1); v.box(ax0, 0, az0, aw, 2, ad, M.dirt);
      v.roof({ x: ax0 - 1, z: az0 - 3, w: aw + 3, d: ad + 6, y: 11, rise: 7, type: 'gable', axis: 'x', mat: 'shingle', ridge: M.beam, under: M.beam, thick: 1, wall: M.cedarD, wallIn: [1, 3, -1] });
      for (let a = ax0 + 2; a < ax0 + aw - 2; a += 4) v.box(a, 2, az0 + 1, 1, 7, 1, M.beam); v.cyl(ax0 + 7, 2, az0 + 8, 3.2, 1, M.beam); v.box(ax0 + 10, 2, az0 + 4, 3, 4, 4, M.rope); v.box(ax0 + aw - 5, 2, az0 + 2, 3, 6, 10, M.bark); }
    // firewood under the west gable eave
    v.box(1, 2, z0 + 4, 3, 6, W - 8, (x, y, z) => (z + y) % 3 ? M.bark : M.barkD);
    weather(v, 31 + vr, old ? .45 : .18, old ? .12 : .05);
    return v;
  }, { variants: 4 });

  // small thatched hut: 0 home, 1 open work shed, 2 bigger house with irimoya roof
  K.def('thatch.hut', (vr, rng) => {
    const L = [28, 26, 34][vr], W = [20, 18, 24][vr], ov = 4, sx = L + 2 * ov, sz = W + 2 * ov, x0 = ov, z0 = ov, xL = x0 + L - 1, zF = z0 + W - 1, T = (sz - 1) / 2, rise = Math.round(T * (vr === 2 ? 1.1 : 1.25)), yR = 12 + 2 - Math.round(rise * ov / T);
    const v = new K.Vox(sx, yR + rise + 6, sz); v.ay = 2;
    v.box(0, 1, 0, sx, 1, sz, M.gravel); v.box(x0, 0, z0, L, 2, W, M.dirt); v.walls(x0, 0, z0, L, 2, W, M.granite);
    if (vr === 1) { // open shed: posts only, back wall
      for (let a = x0; a <= xL; a += 6) for (const c of [z0, zF]) v.box(Math.min(a, xL), 2, c, 1, 11, 1, M.beam); v.box(xL, 2, zF, 1, 11, 1, M.beam); v.box(x0, 2, z0, L, 11, 1, M.cedarD); v.box(x0, 2, z0, 1, 11, W, M.cedarD); v.walls(x0, 12, z0, L, 1, W, M.beam);
      v.box(x0 + 2, 2, z0 + 2, 10, 4, 6, (x, y, z) => y < 4 || h2(x, y + z, 2) < .7 ? M.thatch : undefined); v.box(xL - 8, 2, z0 + 2, 6, 3, 4, M.rope); v.box(xL - 8, 5, z0 + 3, 6, 1, 2, M.beam);
      for (let k = 0; k < 5; k++) { v.box(x0 + 1, 2, z0 + 9 + k * 2, 1, 9, 1, M.beam); v.set(x0 + 2, 10, z0 + 9 + k * 2, M.iron); }
      v.box(xL - 4, 2, zF - 5, 3, 3, 3, M.graniteD); lantern(v, xL - 2, 8, zF + 1);
    } else {
      frame(v, { x: x0, z: z0, w: L, d: W, y: 2, h: 11, post: M.beam, low: vr === 2 ? M.cedarV : M.cedarD, lowH: 4, up: M.mudwall, band: M.soot });
      const dX = x0 + 4; v.carve(dX, 2, zF, 5, 9, 1); v.box(dX + 5, 2, zF - 1, 5, 9, 1, M.cedarD); v.box(dX, 10, zF + 1, 5, 2, 1, M.indigo);
      v.box(x0 + 13, 6, zF, 6, 4, 1, M.shojiL); v.box(xL, 6, z0 + 6, 1, 4, 6, M.lattice);
      v.box(x0 + 10, 3, z0 + 1, L - 11, 1, W - 2, M.floor); v.box(x0 + 10, 2, z0 + 1, 1, 1, W - 2, M.beam);
      const iX = x0 + 14, iZ = z0 + (W >> 1) - 3; v.carve(iX, 3, iZ, 4, 1, 4); v.box(iX, 2, iZ, 4, 1, 4, M.ash); v.box(iX + 1, 2, iZ + 1, 2, 1, 2, M.ember); v.box(iX + 1, 12, iZ + 2, 3, 1, 1, M.soot); v.box(iX + 2, 6, iZ + 2, 1, 6, 1, M.iron); v.box(iX + 1, 5, iZ + 1, 3, 2, 3, M.iron);
      v.walls(x0 + 1, 12, z0 + 1, L - 2, 1, W - 2, M.soot); for (let a = x0 + 7; a < xL; a += 7) v.box(a, 12, z0 + 1, 1, 1, W - 2, M.soot);
      futon(v, xL - 9, 4, z0 + 2, true); v.box(x0 + 1, 2, z0 + 1, 3, 6, 6, M.bark); v.cyl(x0 + 6, 2, zF - 4, 1.5, 4, M.clay); v.box(x0 + 2, 2, zF - 8, 3, 3, 3, M.rope);
      if (vr === 2) { v.box(xL - 6, 4, zF - 7, 5, 4, 6, M.cedarV); v.box(xL - 6, 8, zF - 7, 5, 1, 6, M.beam); andon(v, x0 + 22, 4, zF - 3); }
    }
    v.roof({ x: 0, z: 0, w: sx, d: sz, y: yR, rise, type: vr === 2 ? 'irimoya' : 'hip', axis: 'x', mat: vr === 1 ? 'thatchD' : 'thatch', ridge: M.thatchD, ridgeH: 2, under: M.soot, curve: .05, thick: 3, wall: M.cedarD, g: 6 });
    for (let a = x0; a <= xL; a++) for (const c of [z0, zF]) upTo(v, a, 13, c, M.soot, 5); for (let c = z0; c <= zF; c++) for (const a of [x0, xL]) upTo(v, a, 13, c, M.soot, 5);
    weather(v, 50 + vr, .25, .07); return v;
  }, { variants: 3 });

  // raised storehouse on posts with rat guards
  K.def('thatch.kura', (vr) => {
    const L = vr ? 20 : 16, W = vr ? 16 : 13, ov = 3, sx = L + 2 * ov, sz = W + 2 * ov + 8, x0 = ov, z0 = ov, up = 6, v = new K.Vox(sx, 44, sz); v.ay = 2;
    v.box(x0, 0, z0, L, 2, W, M.gravel);
    for (const a of [x0, x0 + (L >> 1), x0 + L - 1]) for (const c of [z0, z0 + W - 1]) { v.box(a, 0, c, 1, 2, 1, M.granite); v.box(a, 2, c, 1, up, 1, M.beam); v.box(a - 1, 2 + up - 2, c - 1, 3, 1, 3, M.cedarD); }
    v.box(x0, 2 + up, z0, L, 1, W, M.floor); const y1 = 3 + up;
    frame(v, { x: x0, z: z0, w: L, d: W, y: y1, h: 10, post: M.beam, low: vr ? M.mudwall : M.cedarV, lowH: 10, up: M.cedarV });
    if (vr) v.walls(x0, y1, z0, L, 3, W, M.cedarD);
    v.carve(x0 + 5, y1, z0 + W - 1, 5, 8, 1); v.box(x0 + 5, y1 + 8, z0 + W, 5, 1, 1, M.soot);
    stair(v, x0 + 5, 2, z0 + W + y1 - 3, 5, y1 - 2, 3, M.beam); v.box(x0 + 5, 0, z0 + W + y1 - 3, 5, 2, 1, M.granite);
    for (let k = 0; k < 6; k++) v.box(x0 + 1 + (k % 3) * 4, y1, z0 + 1 + (k > 2 ? 5 : 0), 3, 3, 4, M.rope);
    const T = (sz - 8 - 1) / 2, rise = Math.round(T * 1.3); v.roof({ x: 0, z: 0, w: sx, d: sz - 8, y: y1 + 10 - Math.round(rise * ov / T) + 1, rise, type: 'gable', axis: 'x', mat: 'thatch', ridge: M.thatchD, under: M.soot, thick: 2, wall: M.cedarV, wallIn: [ov, ov, 0] });
    for (let a = x0; a < x0 + L; a++) for (const c of [z0, z0 + W - 1]) upTo(v, a, y1 + 10, c, M.soot, 4);
    weather(v, 70 + vr, .3, .05); return v;
  }, { variants: 2 });

  // water mill: hut on the east bank, wheel on its west side over the creek. ay = 8 (deep stone footing; placed without a pad)
  K.def('thatch.mill', () => {
    const v = new K.Vox(40, 56, 30), x0 = 14, z0 = 4, L = 22, W = 20, g = 8; v.ay = g;
    v.box(x0 - 2, 0, z0 - 1, L + 3, g, W + 2, M.ishigaki); v.box(x0 - 2, 0, z0 - 1, 3, g - 1, W + 2, M.mossrock);
    frame(v, { x: x0, z: z0, w: L, d: W, y: g, h: 11, post: M.beam, low: M.cedarD, lowH: 5, up: M.mudwall, band: M.soot });
    v.carve(x0 + 8, g, z0 + W - 1, 5, 9, 1); v.box(x0 + 14, g + 5, z0 + W - 1, 4, 4, 1, M.shojiL); lantern(v, x0 + 5, g + 6, z0 + W);
    v.box(x0 + 1, g, z0 + 1, L - 2, 1, W - 2, M.floor);
    // mortar and pestle inside, driven by the axle
    v.cyl(x0 + 6, g + 1, z0 + 10, 2, 3, M.graniteD); v.box(x0 + 6, g + 4, z0 + 10, 1, 4, 1, M.beam); v.box(x0 + 1, g + 7, z0 + 10, 9, 1, 1, M.beam);
    v.box(x0 + 13, g + 1, z0 + 2, 6, 3, 4, M.rope); v.box(x0 + 13, g + 4, z0 + 2, 6, 2, 4, M.rope);
    // axle through the west wall, wheel 4.5 m across, 1 m wide
    const cy = g + 2, cz = z0 + 10, R = 9; v.box(1, cy, cz, x0, 1, 1, M.soot);
    for (let x = 3; x < 7; x++) { for (let a = 0; a < 64; a++) { const t = a / 64 * Math.PI * 2; v.set(x, Math.round(cy + Math.sin(t) * R), Math.round(cz + Math.cos(t) * R), M.beam); }
      if (x === 3 || x === 6) for (let s = 0; s < 8; s++) { const t = s / 8 * Math.PI * 2; v.line([x, cy, cz], [x, cy + Math.sin(t) * R, cz + Math.cos(t) * R], 1, M.beamL); } }
    for (let s = 0; s < 16; s++) { const t = s / 16 * Math.PI * 2; v.box(3, Math.round(cy + Math.sin(t) * (R - 1)), Math.round(cz + Math.cos(t) * (R - 1)), 4, 1, 1, M.cedar); }
    v.box(2, cy - 1, cz - 1, 6, 3, 3, M.soot);
    // flume from the north carrying water onto the top of the wheel, on posts
    v.box(2, cy + R + 2, 0, 6, 1, cz + 1, M.cedarD); v.box(2, cy + R + 3, 0, 1, 2, cz + 1, M.cedarD); v.box(7, cy + R + 3, 0, 1, 2, cz + 1, M.cedarD); v.box(3, cy + R + 3, 0, 4, 1, cz, M.water); v.box(3, cy + R + 1, cz - 1, 4, 2, 1, M.fall);
    v.box(2, 0, 1, 1, cy + R + 2, 1, M.beam); v.box(7, 0, 1, 1, cy + R + 2, 1, M.beam); v.box(2, cy + R + 1, 1, 6, 1, 1, M.beam);
    const T = (W + 6 - 1) / 2, rise = Math.round(T * 1.2); v.roof({ x: x0 - 3, z: z0 - 3, w: L + 6, d: W + 6, y: g + 12 - Math.round(rise * 3 / T), rise, type: 'hip', axis: 'x', mat: 'thatch', ridge: M.thatchD, under: M.soot, thick: 3 });
    for (let a = x0; a < x0 + L; a++) for (const c of [z0, z0 + W - 1]) upTo(v, a, g + 11, c, M.soot, 5); for (let c = z0; c < z0 + W; c++) for (const a of [x0, x0 + L - 1]) upTo(v, a, g + 11, c, M.soot, 5);
    weather(v, 88, .3, .08); return v;
  });

  // communal well with a little roof, bucket and pulley
  K.def('thatch.well', () => { const v = new K.Vox(16, 26, 16); v.ay = 2; v.box(0, 1, 0, 16, 1, 16, M.flag);
    v.tube(7.5, 0, 7.5, 4.5, 5, M.granite, 2); v.cyl(7.5, 0, 7.5, 2.6, 4, M.water); v.box(5, 0, 5, 6, 1, 6, M.graniteD);
    for (const [a, c] of [[2, 7], [13, 7]]) v.box(a, 2, c, 1, 14, 1, M.beam); v.box(2, 15, 7, 12, 1, 1, M.beam); v.box(7, 13, 7, 2, 2, 1, M.cedarD); v.box(7, 6, 7, 1, 7, 1, M.rope); v.box(6, 4, 6, 3, 2, 3, M.cedar);
    v.roof({ x: 0, z: 2, w: 16, d: 12, y: 15, rise: 6, type: 'gable', axis: 'x', mat: 'thatch', ridge: M.thatchD, under: M.beam, thick: 2 }); v.box(13, 2, 2, 2, 3, 2, M.cedar); for (const a of [2, 13]) upTo(v, a, 16, 7, M.beam, 10); for (let a = 0; a < 16; a++) upTo(v, a, 16, 7, M.beam, 8); return v; });

  // drying racks (hasa) hung with rice sheaves
  K.def('thatch.rack', (vr) => { const n = vr ? 9 : 6, v = new K.Vox(n * 8 + 2, 22, 6); v.ay = 2; v.az = 3;
    for (let k = 0; k <= n; k++) { const x = k * 8; v.box(x, 0, 2, 1, 18, 1, M.bark); v.line([x, 2, 0], [x, 10, 2], .5, M.bark); v.line([x, 2, 5], [x, 10, 3], .5, M.bark); }
    for (const y of [8, 12, 16]) { v.box(0, y, 2, n * 8 + 1, 1, 1, M.bambooL === undefined ? M.bamboo : M.bamboo); if (vr || y < 16) v.box(1, y - 3, 1, n * 8 - 1, 3, 3, (x, yy, z) => (x % 8) && (z !== 2 || yy === y - 1) && h2(x, yy + z, y) < .93 ? (yy === y - 3 ? M.riceG : M.grassDry) : undefined); }
    return v; }, { variants: 2 });

  // hay stack around a pole
  K.def('thatch.hay', (vr) => { const v = new K.Vox(12, 20, 12); v.ay = 1; v.box(5, 0, 5, 2, 20, 2, M.bark);
    for (let y = 0; y < 15; y++) { const r = y < 9 ? 5 - y * .08 : 5 - (y - 9) * .75; v.cyl(5.5, y, 5.5, Math.max(1, r), 1, (a, b, c) => h2(a, b + c, 7 + vr) < .2 ? M.thatchD : M.thatch); } v.box(5, 15, 5, 2, 2, 2, M.rope); return v; }, { variants: 2 });

  // vegetable plot with fence: radish, leeks, cabbages
  K.def('thatch.plot', (vr) => { const w = vr ? 40 : 30, d = vr ? 24 : 20, v = new K.Vox(w, 8, d); v.ay = 1;
    v.box(0, 0, 0, w, 1, d, M.dirt); for (let c = 2; c < d - 2; c += 3) { v.box(2, 1, c, w - 4, 1, 2, M.mud); for (let a = 3; a < w - 3; a += 2) { const k = (c / 3 | 0) % 3; if (k === 0) { v.set(a, 2, c, M.leafL); v.set(a, 3, c, M.leafL); } else if (k === 1) { v.box(a, 2, c, 1, 1, 2, M.leafG); if (a % 4 === 1) v.set(a, 2, c + 1, M.linen); } else if (a % 4 === 1) v.box(a, 2, c, 2, 2, 2, M.leafP); } }
    v.rail(0, 0, w - 1, 0, 1, M.bamboo, 4, 5); v.rail(0, 0, 0, d - 1, 1, M.bamboo, 4, 5); v.rail(w - 1, 0, w - 1, d - 1, 1, M.bamboo, 4, 5); v.rail(0, d - 1, w - 10, d - 1, 1, M.bamboo, 4, 5);
    if (vr) { v.box(w - 6, 1, d - 6, 2, 9 - 3, 1, M.bark); v.box(w - 8, 5, d - 6, 6, 1, 1, M.bark); v.box(w - 6, 6, d - 6, 2, 1, 1, M.linen); }
    return v; }, { variants: 2 });

  // persimmon tree, late autumn: few leaves, many orange fruits
  K.def('thatch.kaki', (vr, rng) => { const v = new K.Vox(40, 44, 40); v.ay = 2; v.box(18, 0, 18, 4, 2, 4, M.dirt);
    const top = [20, 22 + vr * 2, 20]; v.line([20, 0, 20], top, 1.6, M.barkD, 1.2);
    for (let b = 0; b < 7; b++) { const a = b / 7 * 6.28 + rng() * .6, len = 9 + rng() * 6, s = [20, 12 + rng() * 10, 20]; const e = [20 + Math.cos(a) * len, s[1] + 6 + rng() * 8, 20 + Math.sin(a) * len]; v.line(s, e, 1.3, M.barkD, 1);
      for (let k = 0; k < 9; k++) { const t = .4 + k * .07, p = [s[0] + (e[0] - s[0]) * t, s[1] + (e[1] - s[1]) * t, s[2] + (e[2] - s[2]) * t]; const q = [Math.round(p[0] + rng() * 4 - 2), Math.round(p[1] - 1), Math.round(p[2] + rng() * 4 - 2)];
        v.line(p, q, 1, M.barkD); v.set(q[0], q[1] - 1, q[2], rng() < .75 ? M.kaki : M.mapleO); if (rng() < .5) v.set(q[0] + 1, q[1], q[2], M.mapleO); } }
    return v; }, { variants: 2 });

  // dry stone wall, 12 m long along x
  K.def('thatch.wall', (vr) => { const v = new K.Vox(48, 6, 4); v.ay = 1; v.box(0, 0, 0, 48, 1, 4, M.ishiD); v.box(0, 1, 0, 48, vr ? 3 : 4, 4, (x, y, z) => (h2(x >> 1, y + (z >> 1), 3) < .3 ? M.mossrock : y + (z === 0 || z === 3 ? 1 : 0) > (vr ? 3 : 4) && h2(x, z, 8) < .5 ? undefined : M.ishigaki)); for (let x = 0; x < 48; x++) if (h2(x, 3, 9) < .4) v.set(x, vr ? 4 : 5, 1 + (x & 1), M.moss); return v; }, { variants: 2 });

  // little shrine: stone steps, thatched hokora, stone lanterns, sacred tree rope
  K.def('thatch.shrine', () => { const v = new K.Vox(28, 30, 32); v.ay = 2; v.box(0, 0, 0, 28, 2, 32, M.ishiD);
    v.box(4, 2, 2, 20, 3, 16, M.ishigaki); stair(v, 10, 3, 24, 8, 3, 3, M.granite); v.box(4, 2, 18, 20, 1, 13, M.gravel);
    v.box(9, 5, 5, 10, 1, 9, M.granite); frame(v, { x: 10, z: 6, w: 8, d: 7, y: 6, h: 8, post: M.cedarD, low: M.cedarV, lowH: 8, up: M.cedarV }); v.box(12, 6, 12, 4, 6, 1, M.lattice); v.box(13, 12, 13, 2, 1, 1, M.crimson); v.box(11, 14, 6, 6, 1, 7, M.beam);
    v.roof({ x: 8, z: 3, w: 12, d: 13, y: 14, rise: 6, type: 'gable', axis: 'z', mat: 'thatch', ridge: M.thatchD, under: M.beam, thick: 2 });
    for (const a of [5, 21]) { v.box(a, 2, 24, 3, 1, 3, M.granite); v.box(a + 1, 3, 25, 1, 4, 1, M.granite); v.box(a, 7, 24, 3, 2, 3, M.graniteD); v.set(a + 1, 7, 25, M.lanternW); v.box(a, 9, 24, 3, 1, 3, M.granite); }
    v.box(1, 2, 2, 2, 20, 2, M.barkD); v.box(1, 9, 1, 3, 1, 4, M.rope); v.box(2, 7, 4, 1, 2, 1, M.linen); v.ball(2, 22, 3, 3, 3, 3, M.mapleO); return v; });

  // covered wooden bridge, runs along z (11 m), 2.75 m wide, shingle roof. ay 6: abutments go down
  K.def('thatch.bridge', () => { const v = new K.Vox(15, 34, 48), g = 6; v.ay = g;
    for (const c of [0, 40]) v.box(0, 0, c, 15, g, 8, M.ishigaki); v.box(1, g - 1, 0, 13, 1, 48, M.floor); v.box(2, g - 3, 6, 11, 2, 36, M.beam);
    for (let c = 2; c < 48; c += 6) for (const a of [1, 13]) v.box(a, g, c, 1, 12, 1, M.cedarD); v.box(1, g + 11, 0, 1, 1, 48, M.beam); v.box(13, g + 11, 0, 1, 1, 48, M.beam);
    for (const a of [1, 13]) { v.box(a, g + 3, 0, 1, 1, 48, M.cedarD); v.box(a, g, 0, 1, 3, 48, M.cedarV); }
    v.roof({ x: 0, z: 0, w: 15, d: 48, y: g + 12, rise: 6, type: 'gable', axis: 'z', mat: 'shingle', ridge: M.beam, under: M.beam, thick: 1 });
    v.box(7, g + 9, 22, 1, 2, 1, M.rope); v.box(6, g + 7, 21, 3, 2, 3, M.lanternW); upTo(v, 7, g + 11, 22, M.rope, 10); return v; });

  // the village fire basket on a stone plinth
  K.def('thatch.fire', () => { const v = new K.Vox(10, 28, 10); v.ay = 2; v.box(1, 0, 1, 8, 4, 8, M.ishigaki); v.box(2, 4, 2, 6, 1, 6, M.granite);
    v.box(4, 5, 4, 2, 13, 2, M.iron); v.box(2, 18, 2, 6, 1, 6, M.iron); for (const [a, c] of [[2, 2], [7, 2], [2, 7], [7, 7]]) v.box(a, 19, c, 1, 4, 1, M.iron); v.walls(2, 21, 2, 6, 1, 6, M.iron);
    v.box(3, 19, 3, 4, 2, 4, M.ember); v.box(3, 21, 3, 4, 3, 4, (x, y, z) => y < 23 || h2(x, z, 1) < .5 ? M.fire : undefined); return v; });

  // ---------- Thatch Hollow terrain: rice terraces, creek, pond, footpaths ----------
  const TC = [450, 370];
  const CREEK = [[512, 248], [492, 288], [474, 312], [468, 330], [468, 372], [461, 398], [455, 420]], POND = [452, 429, 8.5];
  const PATHS = [[[430, 262], [436, 300], [444, 330], [452, 352]], [[452, 352], [430, 372], [400, 380], [380, 392]], [[462, 440], [466, 480], [470, 520]], [[476, 380], [520, 385], [560, 392]]];
  const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = K.sat(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)); return [Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t), t]; };
  const lineD = (x, z, P) => { let best = 1e9, px = 0, pz = 0; for (let i = 0; i + 1 < P.length; i++) { const [d, t] = segD(x, z, P[i], P[i + 1]); if (d < best) { best = d; px = P[i][0] + (P[i + 1][0] - P[i][0]) * t; pz = P[i][1] + (P[i + 1][1] - P[i][1]) * t; } } return [best, px, pz]; };
  const hs = (x, z) => { const r = Math.hypot(x - TC[0], z - TC[1]); return 86 + 20 * S(50, 190, r) + .6 * K.fbm2(x / 26, z / 26, 3, 3); };
  const B = k => 86 + k + .12 * Math.sin(k * 2.3);
  const lev = h => { let k = Math.floor(h - 86); if (h < B(k)) k--; else if (h >= B(k + 1)) k++; return k; };
  const CORE = 66, TOUT = 158;
  K.shape(TC[0] - 175, TC[1] - 175, TC[0] + 175, TC[1] + 175, (x, z, o) => {
    const r = Math.hypot(x - TC[0], z - TC[1]); if (r > 172) return;
    const base = hs(x, z); let ground = o.h;
    if (r < CORE + 4) { const flat = 86.2 + .4 * K.fbm2(x / 26, z / 26, 3, 3); ground = r < CORE ? flat : K.lerp(flat, ground, (r - CORE) / 4); o.h = ground; }
    let pathD = 1e9; for (const P of PATHS) pathD = Math.min(pathD, lineD(x, z, P)[0]);
    const [cd, cx, cz] = lineD(x, z, CREEK), pd = Math.hypot(x - POND[0], z - POND[1]) - POND[2];
    if (r >= CORE && r < TOUT && pathD > 1.6 && cd > 2.6) {
      const k = lev(base); let bund = false; for (const [dx, dz] of [[.7, 0], [-.7, 0], [0, .7], [0, -.7]]) if (lev(hs(x + dx, z + dz)) < k) { bund = true; break; }
      const ang = Math.atan2(z - TC[1], x - TC[0]) + Math.PI, fw = 16 + 22 * h2(k, 0, 5), sp = ang * r / fw + 9 * h2(k, 1, 5) + 1.5 * K.noise2(ang * 3, k * .7), s = Math.floor(sp), side = (sp - s) * fw < .5;
      const f = h2(k, s, 77), stoneFace = h2(k, s >> 2, 12) < .25;
      o.sub = stoneFace ? M.ishigaki : M.grass;
      if (bund || side || r > TOUT - 2) { o.h = B(k) + .3; o.top = M.grass; }
      else if (f < .34) { o.h = B(k); o.w = B(k) + .26; o.top = M.mud; o.sub = M.mud; }
      else if (f < .62) { o.h = B(k) + .05; o.top = M.riceG; }
      else if (f < .8) { o.h = B(k) + .05; o.top = M.rice; }
      else { o.h = B(k) + .05; o.top = M.grassDry; }
      if (!bund && !side) o.sub = M.mud;
    } else if (r >= CORE && r < TOUT && pathD <= 1.6) { o.h = base; o.top = M.path; }
    else if (r < CORE && pathD < 1.3) o.top = M.path;
    // creek: water 1.3 m below the local bowl height, stone walls
    if (cd < 2.6 && pd > 0) { const wl = (r < CORE ? 86.2 : hs(cx, cz)) - 1.3; if (cd < 1.75) { o.h = wl - .55; o.w = wl; o.top = M.gravel; o.sub = M.gravel; } else { o.h = Math.max(o.h, wl + 1.2); o.top = M.mossrock; o.sub = M.ishigaki; } }
    { const sd = Math.hypot(x - 513, z - 246) - 3.5; if (sd < 1) { const wl = hs(512, 248) - 1.3; if (sd < 0) { o.h = wl - .6; o.w = wl; o.top = M.gravel; } else { o.h = Math.max(o.h, wl + 1); o.top = M.mossrock; o.sub = M.mossrock; } } }
    if (pd < 1.2) { if (pd < 0) { o.h = 84.2 - Math.min(1, -pd / 3) * .6; o.w = 85.0; o.top = M.mud; } else { o.top = M.mossrock; o.sub = M.ishigaki; } }
  });

  // =====================================================================================
  //                                       YUMOTO HOT SPRINGS
  // =====================================================================================
  const YS = 92, CZ = 140, CW = 2.75;          // street height, creek centre line, creek half width
  const relief = (pat, a, b) => { // original kote-e patterns on a w x h panel
    if (pat === 0) return (Math.abs(Math.sin(a * .7) * 2 + 3 - b) < .8 || ((a - 6) ** 2 + (b - 8) ** 2 < 5)) ? 'kote2' : 'kote1';
    if (pat === 1) return ((a + b) % 6 < 2 && (a - b + 60) % 6 < 2) || ((a - 3) ** 2 + (b - 3) ** 2 < 3) ? 'kote1' : 'kote3';
    return (Math.abs(((a * 3 + b * 2) % 9) - 4) < 1.2) ? 'kote3' : (b % 4 === 0 ? 'kote1' : 'kote2'); };
  // hot-spring inn: front faces +z (the creek). n storeys of 3 m, balconies, bay window, relief panels, rooms, an indoor bath
  K.def('yumoto.inn', (vr, rng) => {
    const n = [3, 4, 3, 4, 3, 4][vr], W = [44, 48, 40, 52, 46, 42][vr], D = [52, 56, 48, 56, 52, 50][vr], sy0 = 2 + 12 * n, x0 = 2, xL = W - 3, z0 = 4, zF = D - 10;
    const T = (D - 1) / 2, rise = Math.round(T * .5), yR = sy0 + 1 - Math.round(rise * (z0) / T) + 1, v = new K.Vox(W, yR + rise + 10, D); v.ay = 2; v.az = zF;
    const side = vr & 1 ? M.cedarD : M.cedar, wallUp = vr % 3 === 2 ? M.plasterO : M.plaster, roofM = ['kawara', 'kawaraD', 'kawara', 'copper', 'kawaraD', 'kawaraR'][vr], pat = vr % 3;
    v.box(x0 - 1, 0, z0 - 1, W - 2, 2, zF - z0 + 2, M.granite);
    for (let s = 0; s < n; s++) { const y = 2 + 12 * s;
      frame(v, { x: x0, z: z0, w: xL - x0 + 1, d: zF - z0 + 1, y, h: 12, post: M.beam, low: s ? wallUp : side, lowH: s ? 1 : 4, up: s ? wallUp : M.plaster, band: M.beam });
      if (s) v.box(x0, y, z0, xL - x0 + 1, 1, zF - z0 + 1, M.floor);
      // front windows: shoji behind glass
      for (let a = x0 + 2; a + 5 < xL; a += 7) { const lit = h2(a, s, vr) < .14; if (s === 0 && a < x0 + 16) continue; v.box(a, y + 3, zF, 5, 6, 1, lit ? M.shojiL : M.shoji); }
      // side windows
      for (let c = z0 + 6; c + 5 < zF; c += 14) for (const a of [x0, xL]) v.box(a, y + 4, c, 1, 5, 4, M.lattice);
    }
    // ground floor: entrance hall, raised floor, indoor bath at the back
    const eX = x0 + 3; v.carve(eX, 2, zF, 9, 9, 1); v.box(eX, 2, zF - 9, 9, 1, 9, M.flag); v.box(x0 + 1, 4, z0 + 1, xL - x0 - 1, 1, zF - z0 - 1, M.floor); v.carve(eX, 4, zF - 9, 9, 1, 9); v.box(eX, 3, zF - 10, 9, 1, 1, M.hinoki);
    v.box(x0 + 1, 2, z0 + 1, xL - x0 - 1, 2, zF - z0 - 1, (x, y, z) => (x - x0) % 7 === 0 ? M.beam : undefined);
    v.box(eX - 1, 2, zF + 1, 1, 9, 1, M.beam); v.box(eX + 9, 2, zF + 1, 1, 9, 1, M.beam); v.box(eX - 1, 11, zF + 1, 11, 1, 1, M.beam); v.box(eX + 1, 8, zF + 1, 7, 3, 1, vr & 1 ? M.indigo : M.persimmon);
    lantern(v, eX - 4, 7, zF + 1, M.lanternW); lantern(v, eX + 11, 7, zF + 1, M.lanternW);
    // relief panels beside the door
    for (const a0 of [eX + 12, eX + 22]) if (a0 + 7 < xL) for (let a = 0; a < 7; a++) for (let b = 0; b < 7; b++) v.set(a0 + a, 3 + b, zF, M[relief(pat, a, b)]);
    // reception counter and shoe shelves
    v.box(eX + 10, 5, zF - 8, 6, 3, 2, M.hinoki); v.box(eX - 1 + 1, 2, zF - 4, 1, 6, 3, M.cedarD);
    // indoor bath: hinoki tub with spring water
    const bx = x0 + 3, bz = z0 + 3; v.box(bx - 1, 4, bz - 1, 18, 1, 14, M.flag); v.carve(bx, 4, bz, 16, 1, 10); v.walls(bx, 2, bz, 16, 4, 10, M.hinoki); v.box(bx + 1, 1, bz + 1, 14, 1, 8, M.granite); v.box(bx + 1, 2, bz + 1, 14, 2, 8, M.spring); v.box(bx + 17, 5, bz, 1, 9, 10, M.shoji); v.box(x0, 7, bz + 2, 1, 4, 6, M.lattice);
    v.box(bx + 6, 6, bz - 1, 3, 2, 1, M.bronze); v.set(bx + 7, 5, bz - 1, M.bronze);
    // stairs on the back right, one flight per storey
    for (let s = 0; s < n - 1; s++) { const y = s ? 3 + 12 * s : 5, steps = s ? 12 : 10, sx_ = xL - 6, sz_ = z0 + 3 + steps; stair(v, sx_, y, sz_, 5, steps, 3, M.hinoki); for (let k = 0; k < steps; k++) for (let q = 1; q < 6; q++) { const yy = y + k + q; if (yy === 2 + 12 * (s + 1)) for (let a = sx_; a < sx_ + 5; a++) v.set(a, yy, sz_ - k, 0); } v.rail(sx_ - 1, sz_ - steps + 1, sx_ - 1, z0 + 2, 2 + 12 * (s + 1) + 1, M.beam, 4, 4); }
    // upper rooms: partition, tatami, futon, low table, andon; balconies
    for (let s = 1; s < n; s++) { const y = 2 + 12 * s, rz = zF - 18;
      v.box(x0 + 1, y, rz + 1, xL - x0 - 1, 1, zF - rz - 1, M.tatami); v.box(x0 + 1, y + 1, rz, xL - x0 - 8, 10, 1, M.shoji); for (let a = x0 + 1; a < xL - 7; a += 7) v.box(a, y + 1, rz, 1, 10, 1, M.beam); v.carve(x0 + 8, y + 1, rz, 4, 8, 1);
      const mid = x0 + ((xL - x0) >> 1); v.box(mid, y + 1, rz + 1, 1, 10, zF - rz - 1, M.shoji); v.box(mid, y + 1, rz + 1, 1, 10, 1, M.beam);
      for (const a of [x0 + 3, mid + 3]) { futon(v, a, y + 1, rz + 3, false); table(v, a + 7, y + 1, zF - 6); v.box(a + 7, y + 1, zF - 9, 2, 1, 2, M.indigo); if (h2(a, s, vr + 9) < .6) andon(v, a + 14 < mid || a > mid ? a + 12 : a + 10, y + 1, rz + 2); }
      v.box(x0 + 1, y + 1, z0 + 1, 6, 4, 3, M.cedarD); v.box(x0 + 1, y + 5, z0 + 1, 6, 1, 3, M.linen);
      // balcony: floor, posts, rail; bay window on the right half of storey 1 or 2
      const bay = (s === 1 && vr % 2 === 0) || (s === 2 && vr % 2 === 1);
      const bx0 = bay ? x0 : x0, bx1 = bay ? mid - 1 : xL;
      v.box(bx0, y, zF + 1, bx1 - bx0 + 1, 1, 3, M.floor); v.rail(bx0, zF + 3, bx1, zF + 3, y + 1, vr % 3 === 1 ? M.lacquer : M.beam, 4, 4); v.box(bx0, y - 1, zF + 1, 1, 1, 3, M.beam);
      if (bay) { v.box(mid + 1, y + 2, zF + 1, xL - mid - 1, 1, 3, M.beam); v.box(mid + 1, y + 10, zF + 1, xL - mid - 1, 1, 3, M.beam); v.box(mid + 1, y + 3, zF + 3, xL - mid - 1, 7, 1, M.glass); for (let a = mid + 1; a <= xL - 1; a += 5) v.box(a, y + 3, zF + 3, 1, 7, 1, M.beam); v.box(mid + 1, y + 3, zF + 1, 1, 7, 3, M.beam); v.box(xL - 1, y + 3, zF + 1, 1, 7, 3, M.beam); v.box(mid + 2, y + 3, zF + 1, xL - mid - 3, 1, 2, M.floor); v.carve(mid + 2, y + 4, zF, xL - mid - 3, 6, 1); v.box(mid + 2, y + 4, zF, xL - mid - 3, 6, 1, M.shoji); v.box(mid + 3, y + 5, zF, 4, 4, 1, M.shojiL); }
    }
    // ground floor pent roof over the entrance (under the first balcony)
    for (let k = 0; k < 7; k++) v.box(x0 - 1, 12 - (k >> 1), zF + 1 + k, xL - x0 + 3, 2, 1, M[roofM]);
    // relief band on the top storey front
    { const y = 2 + 12 * (n - 1) + 1, a0 = x0 + 2; for (let a = 0; a < xL - x0 - 3; a++) for (let b = 0; b < 2; b++) v.set(a0 + a, y + 9 + b, zF, M[relief(pat, a, b + 2)]); }
    // name sign over the entrance
    v.box(eX + 1, 15, zF + 4, 7, 3, 1, M.cedarD); v.box(eX + 2, 16, zF + 5, 5, 1, 1, M.gold);
    // roof: ridge along x, deep eaves over the street
    const H = v.roof({ x: 0, z: 0, w: W, d: D, y: yR, rise, type: vr % 3 === 1 ? 'irimoya' : 'gable', axis: 'x', mat: roofM, under: M.beam, curve: .3, lift: 1, thick: 2, wall: wallUp, wallIn: [x0, 3, 0], g: 6 });
    for (let a = x0; a <= xL; a++) { upTo(v, a, sy0, z0, M.beam, 8); upTo(v, a, sy0, zF, M.beam, 8); } for (let c = z0; c <= zF; c++) { upTo(v, x0, sy0, c, wallUp, 12); upTo(v, xL, sy0, c, wallUp, 12); }
    for (let a = x0; a <= xL; a++) upTo(v, a, sy0 - 1, zF + 3, M.beam, 6);
    for (let a = x0 + 2; a < xL; a += 8) upTo(v, a, sy0 - 1, zF + 3, M.beam, 10);
    // gable relief medallion on both ends
    { const cy = sy0 + 3; for (const a of [x0, xL]) for (let c = -4; c <= 4; c++) for (let b = 0; b < 5; b++) if (v.get(a, cy + b, (D >> 1) + c - 3)) v.set(a, cy + b, (D >> 1) + c - 3, M[relief(pat, c + 4, b)]); }
    return v;
  }, { variants: 6 });

  // public bath house with a lookout turret on the roof (front +z)
  K.def('yumoto.bathhouse', () => {
    const W = 72, Dp = 60, x0 = 3, xL = W - 4, z0 = 4, zF = Dp - 9, n = 3, v = new K.Vox(W, 2 + 12 * n + 52, Dp); v.ay = 2; v.az = zF;
    v.box(x0 - 1, 0, z0 - 1, xL - x0 + 3, 2, zF - z0 + 2, M.granite);
    for (let s = 0; s < n; s++) { const y = 2 + 12 * s; frame(v, { x: x0, z: z0, w: xL - x0 + 1, d: zF - z0 + 1, y, h: 12, post: M.beam, low: s ? M.plaster : M.cedarD, lowH: s ? 1 : 5, up: M.plaster, band: M.beam }); if (s) v.box(x0, y, z0, xL - x0 + 1, 1, zF - z0 + 1, M.floor);
      for (let a = x0 + 2; a + 5 < xL; a += 7) { if (s === 0 && Math.abs(a - W / 2) < 12) continue; v.box(a, y + 3, zF, 5, 6, 1, s && h2(a, s, 4) < .15 ? M.shojiL : M.shoji); } }
    // entrance with a cusped gable porch
    const eX = (W >> 1) - 6; v.carve(eX, 2, zF, 12, 10, 1); v.box(eX - 2, 0, zF + 1, 16, 2, 8, M.granite); for (const a of [eX - 2, eX + 13]) v.box(a, 2, zF + 7, 1, 12, 1, M.lacquer); v.box(eX - 2, 14, zF + 1, 16, 1, 7, M.beam);
    v.roof({ x: eX - 4, z: zF - 2, w: 20, d: 12, y: 15, rise: 6, type: 'gable', axis: 'z', mat: 'kawaraD', under: M.beam, curve: .5, lift: 1, thick: 2, wall: M.kote2 });
    v.box(eX + 1, 10, zF + 1, 10, 3, 1, M.indigo); lantern(v, eX - 1, 9, zF + 6, M.lanternR); lantern(v, eX + 11, 9, zF + 6, M.lanternR);
    // ground floor: two big baths (granite), changing room
    v.box(x0 + 1, 2, z0 + 1, xL - x0 - 1, 2, zF - z0 - 1, M.flag);
    for (const bx of [x0 + 4, xL - 24]) { v.walls(bx, 2, z0 + 4, 21, 3, 18, M.granite); v.box(bx + 1, 1, z0 + 5, 19, 1, 16, M.granite); v.box(bx + 1, 2, z0 + 5, 19, 2, 16, M.spring); v.carve(bx + 1, 0, z0 + 5, 19, 0, 16); v.box(bx + 9, 5, z0 + 4, 3, 3, 1, M.bronze); }
    v.box((W >> 1) - 1, 2, z0 + 1, 1, 11, zF - z0 - 12, M.cedarV);
    for (let a = eX - 6; a < eX + 18; a += 4) v.box(a, 2, zF - 7, 3, 6, 2, M.hinoki);
    // stairs to the upper halls; rest hall with tatami on 2, lookout hall on 3
    for (let s = 0; s < n - 1; s++) { const y = s ? 3 + 12 * s : 4, steps = s ? 12 : 11, sxx = xL - 7, sz_ = z0 + 3 + steps; stair(v, sxx, y, sz_, 5, steps, 3, M.hinoki); for (let k = 0; k < steps; k++) for (let q = 1; q < 6; q++) { const yy = y + k + q; if (yy === 2 + 12 * (s + 1)) for (let a = sxx; a < sxx + 5; a++) v.set(a, yy, sz_ - k, 0); } }
    for (let s = 1; s < n; s++) { const y = 2 + 12 * s; v.box(x0 + 1, y, z0 + 1, xL - x0 - 10, 1, zF - z0 - 1, M.tatami); for (let a = x0 + 6; a < xL - 14; a += 12) { table(v, a, y + 1, zF - 12, 5, 3); v.box(a, y + 1, zF - 8, 2, 1, 2, M.indigo); v.box(a + 3, y + 1, zF - 8, 2, 1, 2, M.indigo); } andon(v, x0 + 3, y + 1, z0 + 3); andon(v, xL - 12, y + 1, zF - 3);
      v.box(x0, y, zF + 1, xL - x0 + 1, 1, 3, M.floor); v.rail(x0, zF + 3, xL, zF + 3, y + 1, M.lacquer, 4, 4); }
    // relief frieze round the second storey
    for (let a = x0; a <= xL; a++) for (let b = 0; b < 2; b++) v.set(a, 24 + b, zF, M[relief(a % 2, a, b + 3)]);
    // main irimoya roof
    const sy0 = 2 + 12 * n, T = (Dp - 1) / 2, rise = Math.round(T * .55), yR = sy0 + 2 - Math.round(rise * 4 / T);
    v.roof({ x: 0, z: 0, w: W, d: Dp, y: yR, rise, type: 'irimoya', axis: 'x', mat: 'kawaraD', under: M.beam, curve: .4, lift: 2, thick: 2, wall: M.plaster, g: 10 });
    for (let a = x0; a <= xL; a++) { upTo(v, a, sy0, z0, M.beam, 8); upTo(v, a, sy0, zF, M.beam, 8); } for (let c = z0; c <= zF; c++) { upTo(v, x0, sy0, c, M.plaster, 12); upTo(v, xL, sy0, c, M.plaster, 12); }
    // turret: 3.5 m square room on posts through the roof, glazed and lit, with a small copper roof and a red lantern
    const tx = (W >> 1) - 7, tz = (Dp >> 1) - 7, ty = sy0; v.box(tx, ty, tz, 14, 1, 14, M.floor); for (const [a, c] of [[tx, tz], [tx + 13, tz], [tx, tz + 13], [tx + 13, tz + 13]]) v.box(a, ty, c, 1, rise + 14, 1, M.beam);
    const t2 = ty + rise + 1; v.box(tx, t2, tz, 14, 1, 14, M.floor); v.walls(tx, t2 + 1, tz, 14, 2, 14, M.beam); v.walls(tx, t2 + 3, tz, 14, 6, 14, M.glass); v.box(tx + 5, t2 + 4, tz, 4, 4, 1, M.amber); v.box(tx + 5, t2 + 4, tz + 13, 4, 4, 1, M.amber); v.walls(tx, t2 + 9, tz, 14, 1, 14, M.beam); for (let k = 3; k < 13; k += 3) for (const [a, c] of [[tx + k, tz], [tx + k, tz + 13], [tx, tz + k], [tx + 13, tz + k]]) v.box(a, t2 + 3, c, 1, 6, 1, M.beam);
    v.box(tx + 6, t2 + 1, tz + 6, 2, 1, 2, M.lacquer);
    v.roof({ x: tx - 3, z: tz - 3, w: 20, d: 20, y: t2 + 10, rise: 7, type: 'hip', axis: 'x', mat: 'copper', under: M.beam, curve: .5, lift: 1, thick: 1 });
    { let t = 0; for (let y = v.sy - 1; y > 0; y--) if (v.get(tx + 7, y, tz + 7)) { t = y; break; } v.box(tx + 7, t + 1, tz + 7, 1, 3, 1, M.bronze); v.box(tx + 6, t + 4, tz + 6, 3, 3, 3, M.lanternR); }
    // inner ladder from the third storey into the turret
    stair(v, tx + 2, ty + 1, tz + 2, 3, rise, 0, M.beam); for (let k = 0; k < rise; k++) if (ty + 1 + k + 2 >= t2) for (let c = tz + 2; c < tz + 5; c++) v.set(tx + 2 + k, t2, c, 0);
    return v;
  });

  // gas-lamp style street lantern
  K.def('yumoto.lamp', (vr) => { const v = new K.Vox(5, 20, 5); v.ay = 2; v.box(1, 0, 1, 3, 3, 3, M.granite); v.box(2, 3, 2, 1, 11, 1, M.iron); v.box(1, 13, 1, 3, 1, 3, M.iron);
    v.box(1, 14, 1, 3, 3, 3, M.amber); v.set(2, 15, 2, M.lanternW); v.box(0, 17, 0, 5, 1, 5, M.iron); v.box(1, 18, 1, 3, 1, 3, M.iron); v.set(2, 19, 2, M.iron); if (vr) v.box(3, 9, 2, 1, 1, 1, M.iron); return v; }, { variants: 2 });

  // red arched bridge over the creek, runs along z. ay 2; abutments on both banks
  K.def('yumoto.bridge', () => { const L = 36, v = new K.Vox(12, 14, L); v.ay = 3; v.az = L >> 1;
    for (const c of [0, L - 6]) v.box(0, 0, c, 12, 3, 6, M.granite);
    for (let c = 0; c < L; c++) { const t = (c - (L - 1) / 2) / ((L - 1) / 2), y = Math.round(3 + 4 * (1 - t * t)); v.box(1, y - 1, c, 10, 1, 1, M.lacquer); v.box(2, y, c, 8, 1, 1, M.floor); for (const a of [1, 10]) { v.box(a, y, c, 1, 2, 1, M.lacquer); v.box(a, y + 3, c, 1, 2, 1, M.lacquer); if (c % 6 === 0 || c === L - 1) v.set(a, y + 2, c, M.lacquer); } }
    for (const c of [0, L - 1]) for (const a of [1, 10]) { let t = 0; for (let y = v.sy - 1; y > 0; y--) if (v.get(a, y, c)) { t = y; break; } v.set(a, t + 1, c, M.bronze); }
    return v; });

  // open-air rock bath on the slope: dug pool, rocks, bamboo screen, small roof over a corner, stone lantern
  K.def('yumoto.rotenburo', (vr, rng) => { const W = vr ? 36 : 30, Dd = vr ? 28 : 24, v = new K.Vox(W, 26, Dd); v.ay = 4;
    v.box(0, 0, 0, W, 4, Dd, M.ishiD); v.box(0, 4, 0, W, 1, Dd, M.flag);
    const cx = W / 2 - 2, cz = Dd / 2, rx = W / 2 - 6, rz = Dd / 2 - 5;
    for (let z = 0; z < Dd; z++) for (let x = 0; x < W; x++) { const e = ((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2 + .15 * K.noise2(x / 3, z / 3 + vr); if (e < 1) { v.box(x, 1, z, 1, 3, 1, M.spring); v.set(x, 4, z, K.AIR); v.set(x, 0, z, M.gravel); } else if (e < 1.6) { v.set(x, 4, z, h2(x, z, 2) < .6 ? M.rock : M.mossrock); if (h2(x >> 1, z >> 1, 6) < .3) v.box(x, 5, z, 1, 1 + (h2(x, z, 7) * 2 | 0), 1, M.rock); } }
    for (let x = 0; x < W; x++) if (x % 3 !== 1) { v.box(x, 5, 0, 1, 10, 1, M.bamboo); } v.box(0, 5, 0, 1, 10, Dd, (x, y, z) => z % 3 !== 1 ? M.bamboo : undefined); v.box(0, 11, 1, W, 1, 1, M.bark); v.box(1, 11, 0, 1, 1, Dd, M.bark);
    v.box(W - 2, 5, 0, 1, 10, Dd >> 1, M.bamboo);
    for (const [a, c] of [[1, 1], [10, 1], [1, 10], [10, 10]]) v.box(a, 5, c, 1, 11, 1, M.cedarD); v.roof({ x: 0, z: 0, w: 13, d: 13, y: 16, rise: 4, type: 'gable', axis: 'x', mat: 'shingle', under: M.beam, thick: 1 });
    v.box(W - 6, 5, Dd - 5, 3, 1, 3, M.granite); v.box(W - 5, 6, Dd - 4, 1, 3, 1, M.granite); v.box(W - 6, 9, Dd - 5, 3, 2, 3, M.graniteD); v.set(W - 5, 9, Dd - 4, M.lanternW); v.box(W - 6, 11, Dd - 5, 3, 1, 3, M.granite);
    v.box(Math.round(cx + rx) - 1, 5, Math.round(cz) - 1, 2, 3, 2, M.rock); v.box(Math.round(cx + rx) - 2, 6, Math.round(cz) - 1, 1, 1, 1, M.bamboo); v.box(Math.round(cx + rx) - 3, 5, Math.round(cz) - 1, 1, 2, 1, M.fall);
    v.box(W - 12, 5, Dd - 3, 5, 2, 2, M.hinoki); return v; }, { variants: 2 });

  // public foot bath along the street: stone trough, benches, roof
  K.def('yumoto.footbath', () => { const v = new K.Vox(26, 20, 14); v.ay = 2; v.box(0, 0, 0, 26, 2, 14, M.flag);
    v.walls(3, 0, 4, 20, 3, 6, M.granite); v.box(4, 0, 5, 18, 2, 4, M.spring); v.box(1, 2, 2, 24, 2, 1, M.hinoki); v.box(1, 2, 11, 24, 2, 1, M.hinoki); v.box(1, 2, 1, 24, 1, 1, M.beam); v.box(1, 2, 12, 24, 1, 1, M.beam);
    for (const a of [1, 12, 24]) for (const c of [0, 13]) v.box(a, 2, c, 1, 11, 1, M.cedarD); v.box(0, 13, 0, 26, 1, 14, M.beam);
    v.roof({ x: 0, z: 0, w: 26, d: 14, y: 14, rise: 4, type: 'gable', axis: 'x', mat: 'kawara', under: M.beam, curve: .4, thick: 1 }); v.box(12, 10, 6, 2, 3, 2, M.lanternW); v.box(12, 12, 6, 1, 1, 1, M.beam); v.box(12, 12, 6, 1, 1, 8, M.beam); return v; });

  // steam vent with a fence, sulfur rocks, and the egg-boiling basin with baskets
  K.def('yumoto.vent', (vr) => { const v = new K.Vox(24, 12, 20); v.ay = 2; v.box(0, 0, 0, 24, 2, 20, M.gravel);
    for (let z = 0; z < 20; z++) for (let x = 0; x < 24; x++) { const d = Math.hypot(x - 8, z - 10); if (d < 6 + K.noise2(x / 3, z / 3) * 1.5) { v.set(x, 1, z, h2(x, z, 1) < .55 ? M.sulfur : M.rock); if (d < 2) v.set(x, 1, z, M.spring); else if (h2(x >> 1, z >> 1, 3) < .25) v.box(x, 2, z, 1, 1 + (h2(x, z, 2) * 2 | 0), 1, M.sulfur); } }
    v.rail(1, 2, 15, 2, 2, M.cedarD, 4, 5); v.rail(1, 2, 1, 18, 2, M.cedarD, 4, 5); v.rail(1, 18, 15, 18, 2, M.cedarD, 4, 5);
    if (!vr) { v.walls(16, 2, 4, 8, 3, 12, M.granite); v.box(17, 2, 5, 6, 2, 10, M.spring); v.box(16, 2, 4, 8, 1, 12, (x, y, z) => x > 16 && x < 23 && z > 4 && z < 15 ? M.granite : M.granite);
      v.box(17, 1, 5, 6, 1, 10, M.granite); for (const c of [6, 9, 12]) { v.box(18, 4, c, 4, 1, 2, M.bamboo); v.box(19, 5, c, 2, 1, 2, M.linen); } v.box(23, 5, 4, 1, 4, 1, M.beam); v.box(16, 8, 4, 8, 1, 1, M.beam); v.box(16, 5, 4, 1, 3, 1, M.beam); }
    return v; }, { variants: 2 });

  // small shrine of the spring: red fence, stone basin, hokora with copper roof
  K.def('yumoto.shrine', () => { const v = new K.Vox(24, 26, 24); v.ay = 2; v.box(0, 0, 0, 24, 2, 24, M.ishiD); v.box(2, 2, 2, 20, 2, 12, M.ishigaki); stair(v, 9, 3, 17, 6, 2, 3, M.granite);
    v.box(7, 4, 4, 10, 1, 8, M.granite); frame(v, { x: 8, z: 5, w: 8, d: 6, y: 5, h: 8, post: M.lacquer, low: M.cedarD, lowH: 8, up: M.cedarD }); v.box(10, 5, 10, 4, 6, 1, M.lattice); v.box(11, 13, 10, 2, 1, 1, M.gold);
    v.roof({ x: 6, z: 2, w: 12, d: 12, y: 13, rise: 5, type: 'gable', axis: 'z', mat: 'copper', under: M.beam, curve: .5, lift: 1, thick: 1 });
    v.box(16, 2, 18, 6, 3, 4, M.granite); v.box(17, 4, 19, 4, 1, 2, M.spring); v.box(18, 5, 20, 1, 4, 1, M.bamboo); v.box(18, 8, 18, 1, 1, 3, M.bamboo);
    for (const a of [2, 19]) { v.box(a, 4, 4, 2, 6, 2, M.lacquer); } v.box(2, 9, 4, 19, 1, 1, M.rope); v.box(9, 8, 4, 1, 1, 1, M.linen); v.box(14, 8, 4, 1, 1, 1, M.linen);
    v.box(3, 2, 18, 3, 1, 3, M.granite); v.box(4, 3, 19, 1, 3, 1, M.granite); v.box(3, 6, 18, 3, 2, 3, M.graniteD); v.set(4, 6, 19, M.lanternW); v.box(3, 8, 18, 3, 1, 3, M.granite); return v; });

  // wood store: lean-to of stacked firewood for the baths
  K.def('yumoto.woodstore', (vr) => { const L = vr ? 32 : 24, v = new K.Vox(L, 18, 12); v.ay = 2; v.box(0, 0, 0, L, 2, 12, M.gravel);
    for (let a = 0; a < L; a += 7) for (const c of [1, 10]) v.box(Math.min(a, L - 1), 2, c, 1, c === 1 ? 13 : 10, 1, M.beam); v.box(L - 1, 2, 1, 1, 13, 1, M.beam); v.box(L - 1, 2, 10, 1, 10, 1, M.beam);
    v.box(1, 2, 2, L - 2, 8, 7, (x, y, z) => (x + y * 3 + z) % 5 === 0 ? M.barkD : (z === 8 && (x + y) % 2) ? M.cedar : M.bark);
    for (let z = 0; z < 12; z++) v.box(0, 14 - Math.round(z * .4), z, L, 2, 1, M.shingle); return v; }, { variants: 2 });

  // waterfall at the west end: a sheet of falling water down an 11 m rock face into a pool (placed without a pad, ay 3)
  K.def('yumoto.fall', () => { const v = new K.Vox(24, 56, 40), g = 3; v.ay = g; v.ax = 18; v.az = 20;
    // rock face on the west (low x), pool in front
    for (let z = 0; z < 40; z++) for (let y = 0; y < (z > 13 && z < 27 ? 48 : 53); y++) { const lip = 10 + Math.round(2 * K.noise2(z / 5, y / 6)); for (let x = 0; x < lip; x++) v.set(x, y, z, h2(x >> 1, (y >> 1) * 3 + (z >> 1), 4) < .25 ? M.mossrock : M.cliff); }
        for (let y = 0; y < 50; y++) for (let z = 16; z < 24; z++) { const lip = 10 + Math.round(2 * K.noise2(z / 5, y / 6)); v.set(lip, y, z, M.fall); if (y >= 48) for (let x = 0; x < lip; x++) v.set(x, y, z, M.water); if (y < g + 8 && h2(z, y, 2) < .3) v.set(lip + 1, y, z, M.fall); }
    for (let z = 2; z < 38; z++) for (let x = 12; x < 24; x++) { const e = ((x - 16) / 9) ** 2 + ((z - 20) / 15) ** 2; if (e < 1) { v.box(x, 0, z, 1, 1, 1, M.gravel); v.box(x, 1, z, 1, g - 1, 1, M.water); } else if (e < 1.4) v.box(x, 0, z, 1, g + (h2(x, z, 3) < .4 ? 1 : 0), 1, M.mossrock); }
    for (const [a, c] of [[17, 10], [20, 27], [14, 30]]) v.ball(a, g - 1, c, 2, 2, 2, M.mossrock);
    return v; });

  // ---------- Yumoto terrain: flat street, stone-walled steaming creek, slopes ----------
  K.shape(-640, 40, -330, 250, (x, z, o) => {
    const dz = Math.abs(z - CZ), east = S(-395, -360, x), inX = x > -576 && x < -370;
    if (x < -620 || x > -340) return;
    let mine;
    if (dz < 24) mine = YS; else mine = YS + (dz - 24) * .62 + .8 * K.fbm2(x / 20, z / 20, 2, 4);
    if (x <= -576) { const up = YS + 11 + (-576 - x) * .5; mine = Math.max(mine, up); o.top = dz < 16 ? M.cliff : 0; o.sub = M.cliff; }
    let h = K.lerp(mine, o.h, S(40, 70, dz)); h = K.lerp(h, o.h, east);
    if (x < -605) h = K.lerp(h, o.h, S(-605, -620, x) * 0);
    o.h = h;
    if (east < .5 && x > -600) {
      if (inX && dz < CW) { o.h = YS - 2.1; o.w = YS - 1.5; o.top = M.gravel; o.sub = M.gravel; }
      else if (x <= -576 && dz < 2.2) { o.h = YS + 10.2; o.w = YS + 10.6; o.top = M.gravel; }
      else if (inX && dz < CW + .5) { o.h = YS; o.top = M.flag; o.sub = M.ishigaki; }
      else if (inX && dz < 7.5) { o.top = M.cobble; }
      else if (inX && dz < 23) { o.top = h2(Math.floor(x), Math.floor(z), 5) < .5 ? M.gravel : M.path; }
      else if (inX && dz < 36) { o.top = K.noise2(x / 9, z / 9) > .2 ? M.moss : M.grassDry; }
    }
  });

  // ---------- placements ----------
  K.SITEBUILD.push(add => {
    // ===== Thatch Hollow =====
    const T = (n, x, z, o = {}) => add(n, x, z, o);
    T('thatch.gassho', 425, 350, { v: 0, r: 0 });
    T('thatch.gassho', 402, 352, { v: 3, r: 1 });
    T('thatch.gassho', 421, 389, { v: 1, r: 1 });
    T('thatch.gassho', 432, 414, { v: 2, r: 2 });
    T('thatch.gassho', 490, 358, { v: 1, r: 3 });
    T('thatch.gassho', 487, 398, { v: 0, r: 2 });
    T('thatch.gassho', 497, 333, { v: 3, r: 0 });
    T('thatch.hut', 430, 318, { v: 0, r: 0 }); T('thatch.hut', 402, 412, { v: 2, r: 1 }); T('thatch.hut', 472, 432, { v: 1, r: 2 }); T('thatch.hut', 505, 418, { v: 0, r: 3 });
    T('thatch.hut', 437, 437, { v: 0, r: 2 }); T('thatch.hut', 452, 312, { v: 1, r: 0 }); T('thatch.hut', 392, 370, { v: 1, r: 1 });
    T('thatch.kura', 446, 389, { v: 0, r: 1 }); T('thatch.kura', 509, 377, { v: 1, r: 3 }); T('thatch.kura', 418, 436, { v: 1, r: 2 });
    T('thatch.mill', 472.5, 342, { r: 0, y: 86.2, pad: false });
    T('thatch.bridge', 468, 362, { r: 1, y: 86.2, pad: false });
    T('thatch.well', 446, 372, { r: 0 }); T('thatch.shrine', 470, 300, { r: 0 }); T('thatch.fire', 452, 360, { r: 0 });
    T('thatch.rack', 425, 330, { v: 1, r: 0 }); T('thatch.rack', 505, 438, { v: 0, r: 0 }); T('thatch.rack', 395, 432, { v: 0, r: 1 });
    T('thatch.hay', 414, 330); T('thatch.hay', 438, 330, { v: 1 }); T('thatch.hay', 515, 395, { v: 1 }); T('thatch.hay', 391, 355);
    T('thatch.plot', 410, 368, { v: 0 }); T('thatch.plot', 436, 402, { v: 1 }); T('thatch.plot', 485, 432, { v: 0, r: 1 });
    T('thatch.kaki', 436, 366, { v: 0, pad: false }); T('thatch.kaki', 478, 412, { v: 1, pad: false }); T('thatch.kaki', 407, 398, { v: 1, pad: false }); T('thatch.kaki', 505, 348, { v: 0, pad: false }); T('thatch.kaki', 448, 452, { v: 0, pad: false });
    T('thatch.wall', 417, 340, { v: 0, pad: false }); T('thatch.wall', 476, 450, { v: 1, pad: false }); T('thatch.wall', 395, 398, { v: 1, r: 1, pad: false });
    // ===== Yumoto =====
    const Y = (n, x, z, o = {}) => add(n, x, z, { y: YS, pad: false, ...o });
    let k = 0; const north = [-558, -545, -532, -519, -505, -491, -477, -464, -450, -436, -422]; const south = [-558, -544, -530, -516, -502, -488, -474, -429];
    for (const x of north) { if (x === -505) { Y('yumoto.shrine', x, 128, { r: 0 }); continue; } Y('yumoto.inn', x, 132, { v: k++ % 6, r: 0 }); }
    for (const x of south) Y('yumoto.inn', x, 148, { v: (k++ + 3) % 6, r: 2 });
    Y('yumoto.bathhouse', -405, 148, { r: 2 });
    for (let x = -565; x < -390; x += 25) Y('yumoto.bridge', x + 6, CZ, { r: 0 });
    for (let x = -571; x < -390; x += 12.5) { Y('yumoto.lamp', x, CZ - CW - 1.6, { v: 0 }); Y('yumoto.lamp', x + 6, CZ + CW + 1.6, { v: 1 }); }
    Y('yumoto.footbath', -459, 148.5, { r: 2 });
    Y('yumoto.vent', -440, 152, { r: 2, v: 0 }); Y('yumoto.vent', -530, 113, { r: 0, v: 1, y: undefined, pad: 1 });
    Y('yumoto.woodstore', -571, 160, { r: 1 }); Y('yumoto.woodstore', -440, 121, { r: 0, v: 1 });
    Y('yumoto.fall', -573.75, CZ, { r: 0, y: YS - 1.25 });
    add('yumoto.rotenburo', -545, 108, { r: 0, v: 0, pad: 1 }); add('yumoto.rotenburo', -470, 106, { r: 0, v: 1, pad: 1 }); add('yumoto.rotenburo', -515, 175, { r: 2, v: 1, pad: 1 }); add('yumoto.rotenburo', -490, 174, { r: 2, v: 0, pad: 1 });
    // steam points: creek every 8 m, baths and vents
    for (let x = -572; x < -385; x += 8) K.STEAM.push([x, YS - 1.4, CZ + (h2(x, 1, 2) - .5) * 3, .6]);
    for (const [x, z] of [[-545, 108], [-470, 106], [-515, 175], [-490, 174], [-448, 154], [-530, 113], [-405, 140]]) K.STEAM.push([x, YS + 1, z, 1]);
  });
}
