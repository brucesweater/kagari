'use strict';
/* 13-castle.js - Sumi Castle (castle.*) and the Thousand-Gate Shrine (shrine.*).
   Castle: keep + two linked small towers on curved stone bases, corner turrets, white walls, box gate, bridge, palace, yard buildings.
   Shrine: zig-zag stone steps under rows of red gates up the ridge, clearings with lanterns and sub-shrines, main precinct on top. */
{
  const M = K.M, A = K.AIR;
  K.defPair('hiwada', { c: '#5b3a28', c2: '#71503a', pat: 'shingle', hard: 1.6, burn: .8, snd: 'wood', mass: .5 });
  K.defMat('sumi', { c: '#1c1a1d', c2: '#29262a', pat: 'cloth', hard: .3, burn: 1, snd: 'cloth', mass: .1 });
  K.defMat('stoneL', { c: '#a19d92', c2: '#8b887e', pat: 'ashlar', hard: 4, snd: 'stone', mass: 2.4, to: 'gravel' });
  K.defMat('shide', { c: '#f7f5ef', c2: '#ffffff', pat: 'cloth', hard: .2, burn: 1, snd: 'cloth', mass: .05 });
  K.defMat('lacquerF', { c: '#a8462c', c2: '#bb5a3a', pat: 'lacquer', rough: .6, spec: .25, hard: 2.2, burn: .6, snd: 'wood', mass: .55 });
  K.defMat('hay', { c: '#c2a75e', c2: '#a88c48', pat: 'thatch', hard: .5, burn: 1, snd: 'cloth', mass: .2 });

  // ---------- small helpers ----------
  const topAt = (v, x, z) => { for (let y = v.sy - 1; y >= 0; y--) { const m = v.get(x, y, z); if (m && m !== A) return y; } return -1; };
  /* steep stair that holds together face to face: climbs one cell per cell. dir 0 +x, 1 -x, 2 +z, 3 -z */
  const stair = (v, x, y, z, w, steps, dir, m = M.beamL) => {
    for (let s = 0; s < steps; s++) { const b = s === 0 ? 1 : 2, yy = y + s - b + 1;
      if (dir === 0) v.box(x + s, yy, z, 1, b, w, m); else if (dir === 1) v.box(x - s, yy, z, 1, b, w, m); else if (dir === 2) v.box(x, yy, z + s, w, b, 1, m); else v.box(x, yy, z - s, w, b, 1, m); }
  };
  /* floor lamp (andon) standing on the floor surface y */
  const lamp = (v, x, y, z, m = M.lanternW) => { v.set(x, y, z, M.beam); v.set(x, y + 1, z, m); v.set(x, y + 2, z, M.beam); };
  /* gold flame finial (own design): ridge end ornament, base at y, along axis 'x' or 'z' */
  const finial = (v, x, y, z) => {
    const rows = [[0], [-1, 0, 1], [0], [-1, 0, 1], [-2, -1, 0, 1, 2], [-2, 0, 2], [-2, 0, 2], [0]];
    rows.forEach((r, j) => r.forEach(dx => { v.set(x + dx, y + j, z, j >= 5 ? M.goldseam : M.gold); }));
    v.set(x, y + 3, z - 1, M.gold); v.set(x, y + 3, z + 1, M.gold);
  };
  /* curved karahafu gable: hump of tiles projecting from a wall at zf towards s (+1/-1), half width hw, depth dp, hump height hh */
  const karahafu = (v, cx, y, zf, s, hw, dp, hh) => {
    for (let i = -hw; i <= hw; i++) { const u = Math.abs(i) / hw, hy = Math.round(hh * Math.pow(Math.cos(Math.min(1, u) * Math.PI / 2), .8)) - (u > .85 ? 1 : 0);
      for (let e = 0; e < dp; e++) { const zz = zf + s * e, yy = y + hy - (e >> 2); v.set(cx + i, yy, zz, M.kawaraD); v.set(cx + i, yy - 1, zz, e === dp - 1 ? M.lacquerB : M.kawaraD);
        if (e === dp - 2) for (let q = y - 3; q < yy - 1; q++) if (Math.abs(i) < hw - 1) v.set(cx + i, q, zz, q === yy - 2 ? M.beam : M.plaster); } }
    for (let e = 0; e < dp - 2; e++) v.box(cx - hw + 1, y - 4, zf + s * e, 1, 3, 1, M.beam), v.box(cx + hw - 1, y - 4, zf + s * e, 1, 3, 1, M.beam);
    const zt = zf + s * (dp - 3); v.set(cx, y + hh + 1 - 2, zt, M.gold); v.set(cx, y + hh + 2 - 2, zt, M.goldseam); v.set(cx, y + hh - 4, zf + s * (dp - 1), M.gold);
  };
  /* spear rack against a wall: along x (ax 'x') at z, spears lean on two rails */
  const rack = (v, x, y, z, len, dz) => {
    v.box(x, y + 3, z, len, 1, 1, M.beam); v.box(x, y + 7, z, len, 1, 1, M.beam); v.box(x, y, z, 1, 8, 1, M.beam); v.box(x + len - 1, y, z, 1, 8, 1, M.beam);
    for (let i = 1; i < len - 1; i += 2) { v.box(x + i, y, z + dz, 1, 9, 1, M.cedarD); v.set(x + i, y + 9, z + dz, M.iron); v.set(x + i, y + 10, z + dz, M.iron); }
  };
  const chest = (v, x, y, z, rng) => { const w = rng.int(2, 3), d = 2, h = rng.int(2, 3); v.box(x, y, z, w, h, d, M.cedarD); v.box(x, y + h - 1, z, w, 1, 1, M.iron); };
  const bale = (v, x, y, z) => { v.box(x, y, z, 3, 2, 2, M.hay); v.box(x + 1, y, z, 1, 2, 2, M.rope); };
  const barrel = (v, x, y, z) => { v.cyl(x + .5, y, z + .5, 1.2, 3, M.cedar); v.box(x, y + 1, z, 2, 1, 2, M.rope); };

  /* one cell of a timber wall. st style, i index along the side, j row, len, H rows, bay */
  const wallCell = (st, i, j, len, H, bay, o) => {
    const post = o.post ?? M.beam, edge = i === 0 || i === len - 1;
    if (st === 'none') return undefined;
    if (edge || i % bay === 0) return post;
    if (j === H - 1) return o.tie ?? M.beam;
    if (j === 0) return st === 'open' ? undefined : M.beam;
    const k = i % bay;
    switch (st) {
      case 'open': return undefined;
      case 'board': return j === (H >> 1) ? M.beam : (o.board ?? M.cedarV);
      case 'shoji': return j < 3 ? M.cedarV : j < H - 4 ? ((k === 1 || k === bay - 1) ? M.cedarD : (o.lit && (i * 7 + j) % 5 === 0 ? M.shojiL : M.shoji)) : j === H - 4 ? M.beam : M.plaster;
      case 'lattice': return j < 2 ? M.lacquer : j < H - 3 ? M.lattice : M.plaster;
      case 'gold': { if (j < 2) return M.lacquerB; if (j >= H - 4) return j === H - 4 ? M.lacquerB : M.plaster; if (k === 0 || k === bay - 1) return M.lacquerB;
        // painted screen: drifting gold-seam cloud bands over a low pine bough, framed in black lacquer
        const cl = (j === H - 6 || j === H - 7) && ((i + (j & 1) * 3) % 11) < 6, pine = j >= 3 && j <= 5 && ((i * 5 + j * 3) % 13) < 4 && (i % 24) < 14; return cl ? M.goldseam : pine ? M.leafC : M.gold; }
      case 'white': { const w = j >= (H * .55 | 0) && j < (H * .55 | 0) + 3 && k >= 2 && k <= bay - 2; return w ? M.lattice : (j === 1 ? M.cedarD : M.plaster); }
      case 'black': default: {
        const band = Math.round(H * (o.band ?? .45)), wy = band + Math.max(2, (H - band) >> 1) - 1, w = j >= wy && j < wy + 2 && k >= 2 && k <= bay - 3;
        if (w && o.win !== false) return M.lattice;
        if (j < band) { if (o.loop && j === 4 && k === (bay >> 1)) return 0; return M.yakisugi; }
        return j === band ? M.beam : M.plaster;
      }
    }
  };
  /* perimeter wall of a box, t thick */
  const ring = (v, x, y, z, w, d, H, sides, o = {}) => {
    const t = o.t || 1, bay = o.bay || 7;
    for (let s = 0; s < 4; s++) { const len = s & 1 ? d : w, st = typeof sides === 'string' ? sides : sides[s];
      for (let i = 0; i < len; i++) for (let q = 0; q < t; q++) {
        const [px, pz] = s === 0 ? [x + i, z + d - 1 - q] : s === 1 ? [x + w - 1 - q, z + d - 1 - i] : s === 2 ? [x + w - 1 - i, z + q] : [x + q, z + i];
        for (let j = 0; j < H; j++) { const m = wallCell(st, i, j, len, H, bay, o); if (m !== undefined) v.set(px, y + j, pz, q > 0 && m === 0 ? 0 : m); } } }
  };
  /* door through side s of a box at index c along the side (centre), width wd, height ht */
  const door = (v, x, y, z, w, d, s, c, wd, ht, t = 2, frame = M.beam) => {
    const h0 = Math.floor(wd / 2);
    for (let i = c - h0; i < c - h0 + wd; i++) for (let q = 0; q < t; q++) { const [px, pz] = s === 0 ? [x + i, z + d - 1 - q] : s === 1 ? [x + w - 1 - q, z + d - 1 - i] : s === 2 ? [x + w - 1 - i, z + q] : [x + q, z + i]; v.box(px, y, pz, 1, ht, 1, A); v.set(px, y + ht, pz, frame); }
  };
  /* roof over a box (x,z,w,d) whose walls end below row top. r {type,mat,rise,ov,axis,lift,curve,wall,g} */
  const roofOn = (v, x, z, w, d, top, r) => {
    const ov = r.ov ?? 5, ax = (r.axis || 'x') === 'x', across = ax ? d + 2 * ov : w + 2 * ov, T = (across - 1) / 2, c = r.curve ?? .3, q = ov / T, f = r.rise * ((1 - c) * q + c * q * q);
    const ry = top - Math.round(f), wall = r.wall === undefined ? M.plaster : r.wall, H = v.roof({ x: x - ov, z: z - ov, w: w + 2 * ov, d: d + 2 * ov, y: ry, rise: r.rise, type: r.type || 'irimoya', axis: r.axis || 'x', mat: r.mat || 'kawara', lift: r.lift ?? 1, curve: c, wall, g: r.g, ridgeH: r.ridgeH, thick: r.thick, cut: r.cut });
    // the gable triangle of a hip-and-gable roof belongs above the rooms: clear what reached down inside
    if ((r.type || 'irimoya') === 'irimoya' && wall) for (let yy = ry - 3; yy < top + 2; yy++) for (let zz = z + 2; zz < z + d - 2; zz++) for (let xx = x + 2; xx < x + w - 2; xx++) if (v.get(xx, yy, zz) === wall) v.set(xx, yy, zz, 0);
    return H;
  };
  /* a whole timber building. o {x,z,w,d,y,base,plinth,fl,h,bay,sides,doors:[[side,c,wd,ht]],roof,lit,post} -> {fy, top} */
  const hall = (v, o) => {
    const { x, z, w, d } = o, y = o.y || 0, base = o.base ?? 3, H = o.h ?? 12, fy = y + base, top = fy + H;
    if (base > 0) { if (base > 1) v.box(x, y, z, w, base - 1, d, o.plinth ?? M.granite); v.box(x, fy - 1, z, w, 1, d, o.fl ?? M.floor); }
    ring(v, x, fy, z, w, d, H, o.sides || 'shoji', o);
    for (const dr of o.doors || []) door(v, x, fy, z, w, d, dr[0], dr[1], dr[2], dr[3] ?? Math.min(H - 2, 9), 1);
    if (o.roof) roofOn(v, x, z, w, d, top, o.roof);
    return { fy, top };
  };

  /* ---------- castle towers on curved stone bases ----------
     T {cx,cz, ay, base (cells), floors [[w,d,h,skirt]], style, ov, top {rise, axis}, interior, t (wall thickness), rng, mat (roof), fill} */
  const tower = (v, T) => {
    const t = T.t || 2, fl = T.floors, ov = T.ov || 7, mat = T.mat || 'kawaraD', info = { y: [], box: [] };
    let y = T.ay;
    if (T.base > 0) {
      const bw = fl[0][0] + 4, bd = fl[0][1] + 4, cv = Math.round(T.base / 4);
      for (let j = 0; j < T.ay + T.base; j++) {
        const u = Math.max(0, j - T.ay) / T.base, off = Math.round(cv * (1 - u) ** 2), x0 = T.cx - (bw >> 1) - off, z0 = T.cz - (bd >> 1) - off, W = bw + 2 * off, D = bd + 2 * off, L = (j >> 1) & 1 ? 5 : 2, L2 = (j >> 1) & 1 ? 2 : 5;
        v.box(x0, j, z0, W, 1, D, (a, b, c) => {
          const ex = Math.min(a - x0, x0 + W - 1 - a), ez = Math.min(c - z0, z0 + D - 1 - c);
          if (Math.min(ex, ez) >= 3) return T.fill === false ? undefined : M.dirt;
          if (ex < L && ez < L2) return M.granite;
          const h = K.h3(a >> 2, (b + ((a >> 2) & 1)) >> 1, c >> 2, 31); return h < .22 ? M.ishiD : h > .97 ? M.mossrock : M.ishigaki;
        });
      }
      y = T.ay + T.base;
    }
    fl.forEach((F, k) => {
      const [w, d, h] = F, x0 = T.cx - (w >> 1), z0 = T.cz - (d >> 1); info.y.push(y); info.box.push([x0, z0, w, d, h]);
      v.box(x0, y - 1, z0, w, 1, d, M.floor);
      const st = k === fl.length - 1 && T.lookout ? 'black' : T.style || 'black';
      ring(v, x0, y, z0, w, d, h, st, { t, bay: 7, loop: k < 2, band: k === fl.length - 1 && T.lookout ? .2 : T.style === 'white' ? .1 : .42, win: true });
      if (k === fl.length - 1 && T.lookout) { // open lookout windows with a sill rail
        for (let s = 0; s < 4; s++) { const len = s & 1 ? d : w; for (let i = 2; i < len - 2; i++) { if (i % 7 === 0) continue; for (let q = 0; q < t; q++) { const [px, pz] = s === 0 ? [x0 + i, z0 + d - 1 - q] : s === 1 ? [x0 + w - 1 - q, z0 + d - 1 - i] : s === 2 ? [x0 + w - 1 - i, z0 + q] : [x0 + q, z0 + i]; for (let j = 5; j < h - 4; j++) v.set(px, y + j, pz, A); v.set(px, y + 4, pz, M.lacquerB); } } }
      }
      y += h;
    });
    info.yTop = y;
    // skirt roofs
    fl.forEach((F, k) => {
      if (!F[3] || k === fl.length - 1) return; const [w, d, h] = F, nx = fl[k + 1], ix = (w - nx[0]) >> 1, iz = (d - nx[1]) >> 1, x0 = T.cx - (w >> 1), z0 = T.cz - (d >> 1);
      const cut = ov + Math.min(ix, iz) + 1, W = Math.min(w, d) + 2 * ov, Th = (W - 1) / 2, rise = Math.round(Th * .62), c = .3, q = ov / Th, f = rise * ((1 - c) * q + c * q * q);
      v.roof({ x: x0 - ov, z: z0 - ov, w: w + 2 * ov, d: d + 2 * ov, y: info.y[k] + h - 1 - Math.round(f), rise, type: 'hip', cut, mat, curve: c, lift: 3 });
    });
    // top roof
    { const k = fl.length - 1, [w, d] = fl[k], x0 = T.cx - (w >> 1), z0 = T.cz - (d >> 1), tr = T.top || {}, o2 = ov + 1;
      roofOn(v, x0, z0, w, d, info.yTop, { ov: o2, rise: tr.rise || Math.round((Math.min(w, d) + 2 * o2) * .36), type: tr.type || 'irimoya', axis: tr.axis || (w >= d ? 'x' : 'z'), mat, lift: 3, curve: .32, wall: M.plaster, ridgeH: 2 });
      // finials at the ridge ends
      const ax = (tr.axis || (w >= d ? 'x' : 'z')) === 'x'; let best = -1, lo = 1e9, hi = -1;
      const n = ax ? v.sx : v.sz; for (let a = 0; a < n; a++) { const y2 = ax ? topAt(v, a, T.cz) : topAt(v, T.cx, a); if (y2 > best) { best = y2; lo = a; hi = a; } else if (y2 === best) hi = a; }
      if (best > 0 && best + 9 < v.sy) for (const a of [lo, hi]) finial(v, ax ? a : T.cx, best + 1, ax ? T.cz : a);
      info.ridge = best;
    }
    // interior
    if (T.interior !== false) fl.forEach((F, k) => {
      const [w, d, h] = F, x0 = T.cx - (w >> 1), z0 = T.cz - (d >> 1), yk = info.y[k], rng = T.rng;
      // pillars
      for (let a = x0 + 7; a < x0 + w - 3; a += 14) for (let c = z0 + 7; c < z0 + d - 3; c += 14) { if (Math.abs(c - T.cz) < 12 && Math.abs(a - T.cx) < 14) continue; v.box(a, yk, c, 1, h - 1, 1, M.beam); }
      // stairs to the next floor
      if (k < fl.length - 1) { const odd = k & 1, sx = odd ? T.cx + (h >> 1) : T.cx - (h >> 1), sz = odd ? T.cz + 5 : T.cz - 8, steps = h;
        stair(v, sx, yk, sz, 3, steps, odd ? 1 : 0);
        for (let s = Math.max(0, h - 11); s < h - 1; s++) for (let q = 0; q < 3; q++) { const px = odd ? sx - s : sx + s; v.set(px, yk + h - 1, sz + q, 0); for (let e = 1; e < 10 && yk + s + e < yk + h - 1; e++) v.set(px, yk + s + e, sz + q, 0); }
        // a rail around the stair hole on the floor above
        const hx0 = odd ? sx - (h - 2) : sx + Math.max(0, h - 11), hx1 = odd ? sx - Math.max(0, h - 11) : sx + h - 2; v.box(hx0, yk + h, sz - 1, hx1 - hx0 + 1, 3, 1, (a, b, c) => b === yk + h + 2 || (a - hx0) % 4 === 0 ? M.beam : undefined); v.box(hx0, yk + h, sz + 3, hx1 - hx0 + 1, 3, 1, (a, b, c) => b === yk + h + 2 || (a - hx0) % 4 === 0 ? M.beam : undefined);
      }
      // furniture by floor
      const inX0 = x0 + t, inZ0 = z0 + t, inW = w - 2 * t, inD = d - 2 * t;
      if (T.racks !== false && k < 2) { rack(v, inX0 + 2, yk, inZ0, Math.min(20, inW - 4), 1); rack(v, inX0 + inW - 22, yk, inZ0 + inD - 1, Math.min(20, inW - 4), -1); }
      if (k === 1 || k === 2) { // store rooms in two corners: board partitions with a doorway
        for (const [sx2, sz2] of [[inX0, inZ0 + inD - 12], [inX0 + inW - 12, inZ0]]) { ring(v, sx2, yk, sz2, 12, 12, h - 2, 'board', { bay: 6 }); door(v, sx2, yk, sz2, 12, 12, sz2 === inZ0 ? 0 : 2, 6, 4, 8, 1);
          for (let i = 0; i < 4; i++) { if (rng.chance(.5)) bale(v, sx2 + 1 + (i & 1) * 5, yk, sz2 + 1 + (i >> 1) * 6); else chest(v, sx2 + 1 + (i & 1) * 5, yk, sz2 + 1 + (i >> 1) * 6, rng); }
          if (rng.chance(.6)) bale(v, sx2 + 1, yk + 2, sz2 + 1); }
      }
      if (k >= 2 && k < fl.length - 1) for (let i = 0; i < 3; i++) { const bx = inX0 + 2 + i * 4, bz = inZ0 + inD - 3; if (k === 3) barrel(v, bx, yk, bz); else chest(v, bx, yk, bz, rng); }
      if (k === fl.length - 1 && T.lookout) { v.box(T.cx - 6, yk, T.cz - 4, 12, 1, 8, M.tatami); }
      // light: lamps and a lantern hung from a wall
      if (k < fl.length - 1 || !T.lookout) { lamp(v, inX0 + 1, yk, T.cz + 2); lamp(v, inX0 + inW - 2, yk, T.cz - 2); }
      v.set(T.cx, yk + h - 3, inZ0, M.lanternR);
    });
    // two great centre pillars through every floor
    if (T.base > 0 && T.interior !== false) for (const dx of [-4, 3]) v.box(T.cx + dx, T.ay + T.base, T.cz - 1, 1, info.yTop - T.ay - T.base - 1, 2, M.beam);
    return info;
  };
  /* tunnel into a stone base: door at the front face (high z), a straight stair climbing to the first floor */
  const tunnel = (v, T, w = 5) => {
    const x0 = T.cx - (w >> 1), front = T.cz + ((T.floors[0][1] + 4) >> 1) + Math.round(T.base / 4) - 1, steps = T.base;
    for (let z = front; z > front - 5; z--) { v.box(x0, T.ay, z, w, 10, 1, A); v.box(x0, T.ay - 1, z, w, 1, 1, M.granite); }
    for (let s = 0; s < steps; s++) { const z = front - 5 - s; v.box(x0, T.ay + s - 1, z, w, 2, 1, M.granite); v.box(x0, T.ay + s + 1, z, w, 10, 1, A); }
    // gate frame and open iron-studded leaves
    v.box(x0 - 1, T.ay, front, 1, 11, 1, M.beam); v.box(x0 + w, T.ay, front, 1, 11, 1, M.beam); v.box(x0 - 1, T.ay + 10, front, w + 2, 1, 1, M.beam);
    for (let z = front - 1; z > front - 4; z--) { for (const xx of [x0, x0 + w - 1]) for (let j = 0; j < 9; j++) v.set(xx, T.ay + j, z, (j + z) % 3 === 0 ? M.iron : M.cedarD); }
    v.set(x0 - 2, T.ay + 8, front, M.lanternR); v.set(x0 + w + 1, T.ay + 8, front, M.lanternR); v.box(x0 - 2, T.ay, front, 1, 8, 1, M.beam); v.box(x0 + w + 1, T.ay, front, 1, 8, 1, M.beam);
  };

  // ---------- the keep ----------
  K.def('castle.keep', (vr, rng) => {
    const SX = 118, SZ = 100, ay = 4, base = 48, v = new Vox(SX, ay + base + 104 + 40, SZ); v.ay = ay;
    const T = { cx: SX >> 1, cz: SZ >> 1, ay, base, rng, floors: [[88, 72, 20, 1], [80, 64, 18, 1], [72, 56, 18, 0], [72, 56, 16, 1], [60, 48, 16, 1], [44, 36, 16, 0]], ov: 7, lookout: true, t: 2, top: { axis: 'x' } };
    const info = tower(v, T); tunnel(v, T);
    const [x0, z0, w, d, h] = info.box[0];
    // stone-drop bays at the four corners of the first floor
    for (const [sx, sz, ex, ez] of [[x0 - 3, z0 + 2, -1, 0], [x0 + w, z0 + d - 10, 1, 0], [x0 + 2, z0 - 3, 0, -1], [x0 + w - 10, z0 + d, 0, 1]]) {
      const yb = info.y[0] + 7, wx = ex ? 3 : 8, wz = ez ? 3 : 8; v.box(sx, yb, sz, wx, h - 9, wz, (a, b, c) => { const outer = ex ? (ex < 0 ? a === sx : a === sx + 2) : (ez < 0 ? c === sz : c === sz + 2); const side = ex ? (c === sz || c === sz + 7) : (a === sx || a === sx + 7); return b === yb ? (outer ? M.beam : undefined) : outer || side ? (b === yb + 3 && (ex ? c - sz : a - sx) % 3 === 1 ? M.lattice : M.plaster) : undefined; });
      v.box(sx, yb + h - 9, sz, wx, 1, wz, M.kawaraD);
    }
    // weapon openings: carve doors on east and west of the first floor for the linking corridors
    for (const s of [1, 3]) door(v, x0, info.y[0], z0, w, d, s, d >> 1, 6, 10, 2);
    // chidori gables on the second floor roof (south and north) and curved karahafu on the fifth floor roof
    { const [x1, z1, w1, d1] = info.box[1], yb = info.y[1] + 1; for (const [zz, s] of [[z1 + d1 - 3, 1], [z1 - 13, -1]]) { v.roof({ x: T.cx - 14, z: zz, w: 28, d: 16, y: yb + 2, rise: 11, type: 'gable', axis: 'z', mat: 'kawaraD', curve: .2, wall: M.plaster, wallIn: [2, 2, 3] }); finial(v, T.cx, topAt(v, T.cx, s > 0 ? zz + 13 : zz + 2) + 1, s > 0 ? zz + 13 : zz + 2); } }
    // curved karahafu gables against the fifth floor (south and north), chidori gables east and west on the third roof
    { const [x5, z5, w5, d5] = info.box[4], yb = info.y[4] + 4; karahafu(v, T.cx, yb, z5 + d5 - 1, 1, 12, 11, 6); karahafu(v, T.cx, yb, z5, -1, 12, 11, 6); }
    { const [x3, z3, w3, d3] = info.box[2], yb = info.y[2] + 1; for (const s of [1, -1]) { const xx = s > 0 ? x3 + w3 - 3 : x3 - 13; v.roof({ x: xx, z: T.cz - 12, w: 16, d: 24, y: yb + 2, rise: 10, type: 'gable', axis: 'x', mat: 'kawaraD', curve: .2, wall: M.plaster, wallIn: [2, 2, 3] }); } }
    // entrance porch over the tunnel door
    { const fz = T.cz + ((T.floors[0][1] + 4) >> 1) + Math.round(T.base / 4) - 1; v.roof({ x: T.cx - 6, z: fz - 3, w: 13, d: 5, y: ay + 11, rise: 2, type: 'gable', axis: 'x', mat: 'kawaraD', curve: .2 }); }
    // banner poles on the lookout corners? no: gold caps on the hip corners of the first roof
    return v;
  });

  // small linked towers and corridor
  K.def('castle.ktower', (vr, rng) => {
    const SX = 64, SZ = 58, ay = 4, base = 48, v = new Vox(SX, ay + base + 60 + 26, SZ); v.ay = ay;
    const T = { cx: SX >> 1, cz: SZ >> 1, ay, base, rng, floors: vr ? [[36, 32, 16, 1], [30, 26, 14, 1], [22, 18, 14, 0]] : [[40, 32, 16, 1], [32, 26, 14, 1], [26, 20, 14, 0]], ov: 6, t: 2, style: vr ? 'white' : 'black', top: { axis: vr ? 'z' : 'x' } };
    const info = tower(v, T); const [x0, z0, w, d] = info.box[0];
    door(v, x0, info.y[0], z0, w, d, vr ? 3 : 1, d >> 1, 6, 10, 2);
    return v;
  }, { variants: 2 });
  K.def('castle.watari', (vr, rng) => {
    const SX = 48, SZ = 36, ay = 4, base = 48, v = new Vox(SX, ay + base + 32, SZ); v.ay = ay;
    const T = { cx: SX >> 1, cz: SZ >> 1, ay, base, rng, floors: [[44, 22, 15, 0]], ov: 5, t: 2, racks: false, top: { axis: 'x', rise: 10 } };
    const info = tower(v, T); const [x0, z0, w, d] = info.box[0];
    for (const s of [1, 3]) door(v, x0, info.y[0], z0, w, d, s, d >> 1, 6, 10, 2);
    return v;
  });
  // corner turret: two storeys on a low plinth, door on the inner side (low z)
  K.def('castle.yagura', (vr, rng) => {
    const SX = 48, SZ = 44, ay = 3, v = new Vox(SX, ay + 4 + 28 + 20, SZ); v.ay = ay;
    v.box(4, 0, 4, 40, ay + 3, 36, (a, b, c) => K.h3(a >> 2, b >> 1, c >> 2, 5) < .25 ? M.ishiD : M.ishigaki);
    const T = { cx: SX >> 1, cz: SZ >> 1, ay: ay + 3, base: 0, rng, floors: [[34, 30, 15, 1], [26, 22, 13, 0]], ov: 6, t: 2, style: vr ? 'white' : 'black', racks: true, top: { axis: vr ? 'z' : 'x' } };
    const info = tower(v, T); const [x0, z0, w, d] = info.box[0];
    door(v, x0, info.y[0], z0, w, d, 2, w >> 1, 5, 9, 2);
    stair(v, (SX >> 1) - 2, ay, z0 - 3, 5, 3, 2, M.granite);
    return v;
  }, { variants: 2 });

  // white earthen wall with loopholes and a tiled cap. v0 16 m, v1 8 m. front (+z) = outside
  K.def('castle.wall', (vr, rng) => {
    const L = vr ? 32 : 64, ay = 4, v = new Vox(L, ay + 16, 8); v.ay = ay;
    v.box(0, 0, 2, L, ay + 2, 4, (a, b, c) => K.h3(a >> 1, b, c, 9) < .3 ? M.ishiD : M.ishigaki);
    for (let x = 0; x < L; x++) for (let j = 0; j < 11; j++) for (const z of [3, 4]) {
      let m = j < 3 ? M.yakisugi : j === 3 ? M.beam : M.plaster;
      const k = x % 8; if ((k === 3 && j === 7) || (k === 7 && j === 5 && (x >> 3) % 2 === 0)) m = 0;
      if (m) v.set(x, ay + 2 + j, z, m);
    }
    for (let x = 4; x < L; x += 16) v.box(x, ay + 2, 5, 1, 7, 1, M.beam); // inner buttress posts
    v.roof({ x: 0, z: 0, w: L, d: 8, y: ay + 12, rise: 2, type: 'gable', axis: 'x', mat: 'kawaraD', curve: 0, ridgeH: 1 });
    return v;
  }, { variants: 2 });

  // great gate (yagura-mon): stone sides, iron-studded leaves standing open, room above. passage runs along z
  K.def('castle.gate', (vr, rng) => {
    const SX = 52, SZ = 30, ay = 3, v = new Vox(SX, ay + 22 + 16 + 14, SZ); v.ay = ay;
    const st = (a, b, c) => K.h3(a >> 2, b >> 1, c >> 2, 7) < .25 ? M.ishiD : (a < 3 || a > SX - 4) && ((b >> 1) & 1) ? M.granite : M.ishigaki;
    v.box(0, 0, 0, 15, ay + 22, SZ, st); v.box(SX - 15, 0, 0, 15, ay + 22, SZ, st);
    v.box(15, 0, 0, SX - 30, ay, SZ, M.granite);
    // pillars, beam, studded leaves
    for (const x of [15, SX - 18]) for (const z of [4, SZ - 7]) v.box(x, ay, z, 3, 20, 3, M.cedarD);
    v.box(15, ay + 19, 0, SX - 30, 3, SZ, M.beam);
    for (const [x, s] of [[18, 1], [SX - 19, -1]]) for (let z = 7; z < 16; z++) for (let j = 0; j < 18; j++) v.set(x, ay + j, z, (j % 3 === 1 && z % 3 === 1) ? M.iron : j === 2 || j === 15 ? M.rust : M.cedarD);
    // upper room
    const y2 = ay + 22; v.box(2, y2 - 1, 2, SX - 4, 1, SZ - 4, M.floor);
    ring(v, 2, y2, 2, SX - 4, SZ - 4, 13, 'black', { t: 2, bay: 8, loop: true, band: .45 });
    for (let x = 22; x < SX - 22; x++) v.set(x, y2 - 1, SZ - 3, 0); // stone-drop slot over the gate
    roofOn(v, 2, 2, SX - 4, SZ - 4, y2 + 13, { ov: 6, rise: 14, type: 'irimoya', axis: 'x', mat: 'kawaraD', lift: 2, wall: M.plaster });
    { const r = topAt(v, 8, SZ >> 1); finial(v, 9, r + 1, SZ >> 1); finial(v, SX - 10, r + 1, SZ >> 1); }
    // stair up through the right stone block from the inside (low z)
    for (let s = 0; s < 21; s++) { v.box(SX - 11, ay + s - 1, s + 1, 5, 2, 1, M.granite); v.box(SX - 11, ay + s + 1, s + 1, 5, 10, 1, A); }
    lamp(v, 10, y2, 14); lamp(v, SX - 12, y2, SZ - 8); rack(v, 6, y2, 4, 16, 1);
    v.set(14, ay + 12, SZ - 1, M.lanternR); v.set(SX - 15, ay + 12, SZ - 1, M.lanternR);
    return v;
  });

  // box gate: small outer gate in the south wall, turn, great gate in the west side
  K.def('castle.masugata', (vr, rng) => {
    const SX = 104, SZ = 72, ay = 4, v = new Vox(SX, ay + 60, SZ); v.ay = ay; const g = K.prefab('castle.gate');
    v.box(0, 0, 0, SX, ay, SZ, M.granite); v.box(14, ay - 1, 2, SX - 16, 1, SZ - 4, M.gravel);
    const W = K.prefab('castle.wall', 1);
    for (let x = 14; x < SX; x += 32) { v.blit(W, Math.min(x, SX - 32), -0, SZ - 8, 0); v.blit(W, Math.min(x, SX - 32), 0, 0, 2); }
    for (let z = 0; z < SZ; z += 32) v.blit(W, SX - 8, 0, Math.min(z, SZ - 32), 1);
    v.blit(W, 10, 0, 0, 3); v.blit(W, 10, 0, SZ - 32, 3);
    // outer gate opening in the south wall
    const c = SX >> 1; v.box(c - 10, ay - 1, SZ - 9, 20, 20, 9, (a, b) => b < ay ? M.granite : A);
    for (const x of [c - 11, c + 9]) { v.box(x, ay, SZ - 6, 2, 18, 2, M.cedarD); v.box(x + (x < c ? -1 : 1), ay, SZ - 8, 2, 13, 2, M.cedarD); }
    v.box(c - 13, ay + 17, SZ - 6, 26, 8, 2, (a, b) => b <= ay + 18 || (a - c + 13) % 4 === 1 ? M.beam : undefined); v.roof({ x: c - 15, z: SZ - 10, w: 30, d: 10, y: ay + 19, rise: 4, type: 'gable', axis: 'x', mat: 'kawaraD', curve: .3 });
    for (const [x, s] of [[c - 9, 1], [c + 8, -1]]) for (let z = SZ - 15; z < SZ - 6; z++) for (let j = 0; j < 16; j++) v.set(x, ay + j, z, (j % 3 === 1 && z % 3 === 0) ? M.iron : M.cedarD);
    v.blit(g, 0, ay - 3, (SZ - g.sx) >> 1, 3);
    return v;
  });

  // bridge across the moat: deck at ground level (ay), trestle piers to the moat floor
  K.def('castle.bridge', (vr, rng) => {
    const L = 124, Wd = 24, ay = 96, v = new Vox(Wd, ay + 8, L); v.ay = ay;
    v.box(2, ay - 2, 0, Wd - 4, 1, L, M.beam); v.box(3, ay - 1, 0, Wd - 6, 1, L, M.floor);
    for (let z = 0; z < L; z += 2) v.set(2, ay - 1, z, M.beam), v.set(Wd - 3, ay - 1, z, M.beam);
    v.rail(2, 0, 2, L - 1, ay, M.lacquerB, 4, 8); v.rail(Wd - 3, 0, Wd - 3, L - 1, ay, M.lacquerB, 4, 8);
    for (let z = 12; z < L - 6; z += 16) { for (const x of [3, 8, Wd - 9, Wd - 4]) v.box(x, 0, z, 2, ay - 2, 2, M.cedarD); for (let y = 8; y < ay - 6; y += 22) v.box(3, y, z, Wd - 6, 1, 2, M.beam); v.box(1, ay - 3, z, Wd - 2, 1, 2, M.beam); }
    for (const z of [0, L - 1]) for (const x of [2, Wd - 3]) { v.box(x, ay, z, 1, 6, 1, M.lacquerB); v.set(x, ay + 6, z, M.bronze); }
    return v;
  });

  // lord's palace: a row of tatami halls with gold screens, veranda, big irimoya roof
  K.def('castle.palace', (vr, rng) => {
    const w = 152, d = 60, ov = 9, ay = 2, v = new Vox(w + 2 * ov, ay + 5 + 15 + 32, d + 2 * ov); v.ay = ay; const x = ov, z = ov;
    v.box(x - 2, 0, z - 2, w + 4, ay + 1, d + 4, M.granite);
    const { fy, top } = hall(v, { x, z, w, d: d - 8, y: ay - 1, base: 4, h: 15, bay: 8, sides: ['shoji', 'plaster', 'board', 'plaster'], fl: M.floor, roof: null });
    // sliding doors stand open onto the veranda, one per room, and one at each end
    { const rw0 = Math.floor((w - 2) / 5); for (let r = 0; r < 5; r++) door(v, x, fy, z, w, d - 8, 0, 1 + r * rw0 + (rw0 >> 1), 6, 10, 1, M.beam); for (const s2 of [1, 3]) door(v, x, fy, z, w, d - 8, s2, (d - 8) >> 1, 5, 10, 1, M.beam); }
    // veranda (engawa) along the front with posts
    v.box(x, fy - 1, z + d - 8, w, 1, 8, M.floor); for (let i = 0; i < w; i += 8) v.box(x + i, fy, z + d - 1, 1, 15, 1, M.beam); v.box(x, fy + 14, z + d - 1, w, 1, 1, M.beam);
    roofOn(v, x, z, w, d, top, { ov, rise: 30, type: 'irimoya', axis: 'x', mat: 'kawara', lift: 2, wall: M.plaster });
    // rooms: tatami floors, gold screen partitions every 30 cells, a raised dais in the last room
    const rooms = 5, rw = Math.floor((w - 2) / rooms);
    for (let r = 0; r < rooms; r++) { const rx = x + 1 + r * rw; v.box(rx, fy - 1, z + 1, rw, 1, d - 10, M.tatami);
      if (r > 0) { ring(v, rx, fy, z + 1, 1, d - 10, 14, 'none'); for (let c = z + 1; c < z + d - 9; c++) for (let j = 0; j < 14; j++) v.set(rx, fy + j, c, wallCell('gold', c - z, j, d - 10, 14, 8, {})); door(v, rx, fy, z + 1, 1, d - 10, 1, (d - 10) >> 1, 6, 10, 1, M.lacquerB); }
      lamp(v, rx + 4, fy, z + 4);
      for (let c = z + 3; c < z + d - 12; c += 8) v.box(rx + 2, fy, c, 1, 1, 4, M.lacquerB); // armrests / low tables
    }
    { const rx = x + 1 + (rooms - 1) * rw; v.box(rx + 4, fy, z + 1, rw - 6, 1, 16, M.tatami); v.box(rx + 8, fy, z + 1, 14, 12, 3, (a, b, c) => b === fy + 11 ? M.beam : M.gold); v.box(rx + 12, fy + 1, z + 4, 6, 1, 3, M.lacquerB); }
    for (let i = 0; i < w; i += 32) v.set(x + i + 16, fy + 12, z + d - 9, M.lanternW);
    return v;
  });
  // stables: open stalls, hay, troughs
  K.def('castle.stable', (vr, rng) => {
    const w = 84, d = 28, ov = 5, v = new Vox(w + 2 * ov, 2 + 14 + 16, d + 2 * ov); v.ay = 2;
    const { fy, top } = hall(v, { x: ov, z: ov, w, d, y: 1, base: 1, h: 13, bay: 12, sides: ['open', 'board', 'board', 'board'], roof: { ov, rise: 13, type: 'gable', axis: 'x', mat: 'kawara', wall: M.cedarV } });
    v.box(ov + 1, fy - 1, ov + 1, w - 2, 1, d - 2, M.dirt);
    for (let i = 12; i < w; i += 12) v.box(ov + i, fy, ov + 1, 1, 6, d - 6, M.cedarV);
    for (let i = 0; i < w - 12; i += 12) { v.box(ov + i + 2, fy, ov + 1, 8, 2, 2, M.cedarD); bale(v, ov + i + 3, fy, ov + 6); if (rng.chance(.5)) bale(v, ov + i + 6, fy, ov + 9); v.box(ov + i + 1, fy + 9, ov + d - 1, 1, 1, 1, M.rope); }
    v.set(ov + 1, fy + 10, ov + d - 2, M.lanternW); v.set(ov + w - 2, fy + 10, ov + d - 2, M.lanternW);
    return v;
  });
  // barracks row house (nagaya): white walls with black base boards, barred windows, doors every few bays, tiled gable roof
  K.def('castle.nagaya', (vr, rng) => {
    const w = 112 + vr * 16, d = 26, ov = 5, v = new Vox(w + 2 * ov, 2 + 3 + 13 + 14, d + 2 * ov); v.ay = 2;
    const doors = []; for (let i = 14; i < w - 8; i += 28) doors.push([0, i, 5, 9]);
    const { fy, top } = hall(v, { x: ov, z: ov, w, d, y: 0, base: 3, h: 13, bay: 7, sides: ['black', 'white', 'black', 'white'], band: .3, doors, roof: { ov, rise: 12, type: 'gable', axis: 'x', mat: 'kawaraD', wall: M.plaster } });
    for (let i = 28; i < w; i += 28) ring(v, ov + i, fy, ov + 1, 1, d - 2, 12, 'board');
    for (let i = 0; i + 28 <= w; i += 28) { const rx = ov + i + 2; v.box(rx, fy - 1, ov + 2, 24, 1, 12, M.tatami); v.box(rx, fy - 1, ov + 14, 24, 1, d - 16, M.dirt); v.box(rx + 1, fy, ov + 2, 4, 2, 3, M.clay); v.set(rx + 2, fy + 1, ov + 3, M.ember); bale(v, rx + 18, fy, ov + 2); if (rng.chance(.6)) chest(v, rx + 12, fy, ov + 2, rng); }
    return v;
  }, { variants: 2 });
  // armoury: a plastered storehouse (kura) with racks and armour stands
  K.def('castle.armoury', (vr, rng) => {
    const w = 44, d = 32, ov = 5, v = new Vox(w + 2 * ov, 2 + 4 + 26 + 16, d + 2 * ov); v.ay = 2;
    const { fy, top } = hall(v, { x: ov, z: ov, w, d, y: 0, base: 4, h: 24, bay: 11, sides: 'white', t: 2, roof: { ov, rise: 14, type: 'gable', axis: 'x', mat: 'kawaraD', wall: M.plaster } });
    ring(v, ov + 1, fy, ov + 1, w - 2, d - 2, 24, 'white', { bay: 11 });
    door(v, ov, fy, ov, w, d, 0, w >> 1, 6, 10, 2); for (let j = 0; j < 10; j++) { v.set(ov + (w >> 1) - 4, fy + j, ov + d, M.iron); v.set(ov + (w >> 1) + 3, fy + j, ov + d, M.iron); }
    v.box(ov + 2, fy + 11, ov + 2, w - 4, 1, d - 4, M.floor); v.box(ov + 4, fy + 11, ov + 4, 6, 1, 3, 0); stair(v, ov + 4, fy, ov + 4, 3, 12, 0);
    rack(v, ov + 14, fy, ov + 2, 24, 1); rack(v, ov + 6, fy + 12, ov + 2, 30, 1);
    for (let i = 0; i < 4; i++) { const ax = ov + 6 + i * 9, az = ov + d - 7; v.box(ax, fy, az, 1, 4, 1, M.beam); v.box(ax - 1, fy + 4, az, 3, 3, 2, M.lacquerB); v.set(ax, fy + 7, az, M.iron); v.box(ax - 1, fy + 5, az - 1, 3, 1, 1, M.crimson); }
    for (let i = 0; i < 5; i++) barrel(v, ov + 4 + i * 4, fy + 12, ov + d - 6);
    lamp(v, ov + 3, fy, ov + d - 4); lamp(v, ov + w - 4, fy + 12, ov + d - 4);
    return v;
  });
  // well house: stone well, pulley frame, small roof
  K.def('castle.well', (vr, rng) => {
    const v = new Vox(28, 3 + 20 + 10, 28); v.ay = 3;
    v.tube(13.5, 0, 13.5, 5, 7, M.granite, 2); v.cyl(13.5, 0, 13.5, 3, 2, M.water);
    for (const [x, z] of [[5, 5], [21, 5], [5, 21], [21, 21]]) v.box(x, 0, z, 2, 20, 2, M.cedarD);
    v.box(5, 18, 13, 18, 1, 2, M.beam); v.box(5, 18, 5, 2, 1, 18, M.beam); v.box(21, 18, 5, 2, 1, 18, M.beam); v.set(13, 17, 13, M.cedarD); v.set(13, 16, 13, M.rope); v.box(13, 12, 13, 1, 4, 1, M.rope); v.box(12, 10, 12, 2, 2, 2, M.cedar);
    v.roof({ x: 1, z: 1, w: 26, d: 26, y: 18, rise: 7, type: 'gable', axis: 'x', mat: 'kawara', curve: .3 });
    return v;
  });
  // kitchen: earth floor, a row of clay hearths with fire, pots, shelves, smoke vent in the ridge
  K.def('castle.kitchen', (vr, rng) => {
    const w = 56, d = 32, ov = 5, v = new Vox(w + 2 * ov, 2 + 16 + 22, d + 2 * ov); v.ay = 2;
    const { fy, top } = hall(v, { x: ov, z: ov, w, d, y: 1, base: 1, h: 15, bay: 8, sides: ['board', 'board', 'board', 'shoji'], doors: [[0, w >> 1, 6, 10], [3, d >> 1, 5, 9]], roof: { ov, rise: 18, type: 'irimoya', axis: 'x', mat: 'kawara', wall: M.cedarV } });
    v.box(ov + 1, fy - 1, ov + 1, w - 2, 1, d - 2, M.dirt);
    for (let i = 0; i < 4; i++) { const hx = ov + 6 + i * 11; v.box(hx, fy, ov + 2, 8, 4, 6, M.clay); v.box(hx + 2, fy + 1, ov + 3, 4, 2, 3, i === 3 ? M.charcoal : M.ember); v.cyl(hx + 3.5, fy + 4, ov + 4.5, 2.2, 2, M.iron); }
    v.box(ov + 1, fy + 8, ov + 1, w - 2, 1, 2, M.cedar); for (let i = 0; i < w - 4; i += 3) v.box(ov + 2 + i, fy + 9, ov + 1, 2, 1 + (i % 2), 1, i % 6 ? M.clay : M.iron);
    v.box(ov + 4, fy, ov + d - 8, 18, 3, 4, M.cedarD); for (let i = 0; i < 5; i++) barrel(v, ov + 30 + i * 4, fy, ov + d - 5);
    for (let x = ov + 8; x < ov + w - 8; x++) v.set(x, top + 9, ov + d / 2 | 0, 0);
    v.set(ov + 1, fy + 11, ov + d >> 1, M.lanternW);
    return v;
  });
  // banner (nobori) with the house crest: a fire basket on three crossed poles with a flame
  K.def('castle.banner', (vr, rng) => {
    const v = new Vox(12, 2 + 28, 4); v.ay = 2;
    v.box(5, 0, 1, 2, 3, 2, M.granite); v.box(5, 2, 1, 1, 27, 1, M.beam); v.box(5, 27, 1, 7, 1, 1, M.beam);
    const crest = ['..f.f..', '...f...', '..fff..', '.#####.', '.#.#.#.', '..###..', '.#.#.#.', '#..#..#'];
    for (let j = 0; j < 22; j++) for (let i = 0; i < 6; i++) { const r = 26 - j, row = crest[j - 3], ch = row ? row[i] : '.'; let m = vr ? M.indigo : M.linen; if (ch === '#') m = vr ? M.linen : M.sumi; else if (ch === 'f') m = M.persimmon; if (j > 12 && (i === 0 || i === 5) && j % 4 === 0) m = M.sumi; v.set(6 + i - 1 + (i ? 1 : 1), r, 1, m); }
    return v;
  }, { variants: 2 });
  // brazier: iron basket of fire on three legs
  K.def('castle.brazier', (vr, rng) => {
    const v = new Vox(7, 2 + 12, 7); v.ay = 2;
    v.box(1, 0, 1, 5, 2, 5, M.granite); v.line([1, 2, 1], [3, 8, 3], 1, M.iron); v.line([5, 2, 1], [3, 8, 3], 1, M.iron); v.line([3, 2, 5], [3, 8, 3], 1, M.iron);
    v.box(1, 8, 1, 5, 1, 5, M.iron); v.box(2, 8, 2, 3, 1, 3, M.ember); v.tube(3, 9, 3, 2.6, 2, M.iron); v.box(2, 9, 2, 3, 2, 3, M.fire); v.set(3, 11, 3, M.fire);
    v.box(3, 2, 3, 1, 6, 1, M.iron);
    return v;
  });
  // pruned pine: leaning trunk with flat cloud pads
  K.def('castle.pine', (vr, rng) => {
    const H = 32 + vr * 8, v = new Vox(40, 3 + H + 8, 40); v.ay = 3; let x = 20, z = 20, y = 0; const lean = [rng.range(-.35, .35), rng.range(-.35, .35)];
    v.box(18, 0, 18, 4, 4, 4, M.barkD);
    for (let j = 0; j < H; j++) { x += lean[0] + .25 * Math.sin(j / 5 + vr); z += lean[1]; v.box(Math.round(x) - 1, j + 3, Math.round(z) - 1, 2 + (j < 6 ? 1 : 0), 1, 2 + (j < 6 ? 1 : 0), M.barkD); }
    for (let p = 0; p < 6; p++) { const j = Math.round(H * (.35 + p * .12)), px = 20 + (x - 20) * j / H, pz = 20 + (z - 20) * j / H, dx = rng.range(-9, 9), dz = rng.range(-9, 9), ex = px + dx, ez = pz + dz;
      v.line([px, j + 3, pz], [ex, j + 5, ez], 1, M.barkD); v.ball(ex, j + 6, ez, rng.range(5, 8), 1.8, rng.range(4, 7), M.leafP); }
    v.ball(x, H + 4, z, 6, 2.2, 6, M.leafP);
    return v;
  }, { variants: 3 });
  // stone lantern (shared by castle garden and shrine)
  K.def('shrine.lantern', (vr, rng) => {
    const s = vr === 1 ? 1.4 : 1, v = new Vox(10, 2 + 16, 10); v.ay = 2; const m = vr === 2 ? M.mossrock : M.stoneL;
    v.box(1, 0, 1, 8, 4, 8, m); v.box(2, 4, 2, 6, 1, 6, m); v.cyl(4.5, 5, 4.5, 1.5, 5, m); v.box(2, 10, 2, 6, 1, 6, m);
    v.box(3, 11, 3, 4, 3, 4, (a, b, c) => (a === 3 || a === 6) && (c === 3 || c === 6) ? m : M.lanternW);
    v.box(1, 14, 1, 8, 1, 8, m); v.box(2, 15, 2, 6, 1, 6, m); v.box(4, 16, 4, 2, 1, 2, m); v.set(4, 17, 4, m);
    return v;
  }, { variants: 3 });

  // ---------- shrine ----------
  // red gate (torii). v0 small, v1 medium, v2 large with plaque. front faces +z, path runs along z
  K.def('shrine.torii', (vr, rng) => {
    const old = vr === 3; if (old) vr = 0; const P = [12, 14, 22][vr], H = [14, 17, 28][vr], pw = vr === 2 ? 3 : 2, ov = vr === 2 ? 5 : 3, ay = 3, sx = P + pw + 2 * ov, sz = pw + 2, v = new Vox(sx, ay + H + 4, sz); v.ay = ay;
    const xL = ov, xR = ov + P, z0 = 1, RED = old ? M.lacquerF : M.lacquer;
    for (const x of [xL, xR]) { v.box(x, 0, z0, pw, ay + H, pw, RED); v.box(x, 0, z0, pw, ay + 3, pw, M.lacquerB); if (vr === 2) v.box(x - 1, ay - 1, z0 - 1, pw + 2, 3, pw + 2, M.lacquerB); }
    const ny = ay + H - (vr === 2 ? 7 : 5); v.box(xL - 2, ny, z0, P + pw + 4, vr === 2 ? 2 : 1, pw, RED);
    v.box(1, ay + H, z0, sx - 2, 1, pw, RED);                       // shimaki
    for (let x = 0; x < sx; x++) { const e = Math.min(x, sx - 1 - x), up = e < 2 ? 1 : 0; v.box(x, ay + H + 1 + up, 0, 1, 1 + (vr === 2 ? 1 : 0), sz, M.lacquerB); if (up) v.box(x, ay + H + 1, 0, 1, 1, sz, M.lacquerB); }
    if (vr) { const cx = (sx >> 1) - 1; v.box(cx, ny + 1, z0, 2, ay + H - ny - 1, pw, vr === 2 ? M.lacquerB : RED); if (vr === 2) { v.box(cx - 1, ny + 2, z0 + pw, 4, 4, 1, M.lacquerB); v.box(cx, ny + 3, z0 + pw, 2, 2, 1, M.gold); } }
    return v;
  }, { variants: 4 });
  // stone crane guardian on a pedestal
  K.def('shrine.crane', (vr, rng) => {
    const v = new Vox(12, 2 + 24, 14); v.ay = 2; const m = vr ? M.stoneL : M.granite;
    v.box(1, 0, 2, 10, 5, 10, M.graniteD); v.box(2, 5, 3, 8, 1, 8, M.graniteD);
    v.box(5, 6, 6, 1, 5, 1, m); v.box(7, 6, 6, 1, 3, 1, m); v.ball(6, 13, 7, 3, 2.6, 4.2, m); v.box(6, 12, 2, 1, 2, 3, m);           // legs, body, tail
    v.line([6, 14, 9], [6, 20, 10], .8, m); v.line([6, 20, 10], [6, 21, 12], .7, m); v.set(6, 21, 13, M.graniteD); v.set(6, 22, 11, M.graniteD);  // neck, head, beak, crown
    v.ball(4, 13, 7, 1, 2, 3, m); v.ball(8, 13, 7, 1, 2, 3, m);
    return v;
  }, { variants: 2 });
  // small sub-shrine on a plinth with offering box
  K.def('shrine.subshrine', (vr, rng) => {
    const w = 12 + 2 * vr, d = 10, v = new Vox(w + 8, 2 + 3 + 9 + 10, d + 10); v.ay = 2; const x = 4, z = 4;
    v.box(x - 2, 0, z - 2, w + 4, 3, d + 6, M.stoneL);
    const { fy, top } = hall(v, { x, z, w, d, y: 2, base: 2, h: 8, bay: 6, sides: ['lattice', 'board', 'board', 'board'], post: M.lacquer, board: M.cedarD, roof: { ov: 3, rise: 6, type: 'gable', axis: 'x', mat: vr ? 'copper' : 'hiwada', wall: M.cedarD } });
    v.box(x + (w >> 1) - 2, 3, z + d, 4, 2, 2, M.cedarD); v.set(x + 1, fy + 6, z + d, M.lanternR); v.set(x + w - 2, fy + 6, z + d, M.lanternR);
    v.box(x + 2, fy, z + 2, w - 4, 2, 3, M.lacquerB); v.set(x + (w >> 1), fy + 2, z + 3, M.goldseam);
    return v;
  }, { variants: 2 });
  // main hall: raised floor, red posts, white walls, lattice doors, big bark roof with a long front slope
  K.def('shrine.honden', (vr, rng) => {
    const w = 52, d = 40, ov = 8, front = 16, v = new Vox(w + 2 * ov, 2 + 6 + 16 + 28, d + ov + front + 4); v.ay = 2; const x = ov, z = ov;
    v.box(x - 3, 0, z - 3, w + 6, 4, d + 6, M.granite);
    const { fy, top } = hall(v, { x, z, w, d, y: 3, base: 4, h: 16, bay: 8, sides: ['lattice', 'plaster', 'plaster', 'plaster'], post: M.lacquer, tie: M.lacquer });
    v.roof({ x: x - ov, z: z - ov, w: w + 2 * ov, d: d + 2 * ov, y: top - 3, rise: 24, type: 'gable', axis: 'x', mat: 'hiwada', curve: .45, wall: M.plaster, ridgeH: 3 });
    // long front slope (nagare) over the steps
    for (let e = 0; e < front + 2; e++) { const zz = z + d + ov - 2 + e, yy = top - 3 - Math.round(e * .45); for (let xx = x - ov + 2; xx < x + w + ov - 2; xx++) { v.set(xx, yy, zz, M.hiwada); v.set(xx, yy - 1, zz, (xx & 1) ? M.hiwada : M.beam); } }
    for (const xx of [x + 2, x + w - 3, x + (w >> 1) - 10, x + (w >> 1) + 9]) v.box(xx, 0, z + d + front - 2, 2, top - Math.round((front - 2) * .45) - 4, 2, M.lacquer);
    stair(v, x + (w >> 1) - 8, 1, z + d + 8, 16, 6, 3, M.cedar);
    v.box(x + 6, fy, z + 3, w - 12, 4, 6, M.lacquerB); v.ball(x + (w >> 1), fy + 7, z + 5, 2.5, 2.5, 1, M.goldseam); v.box(x + (w >> 1) - 1, fy + 4, z + 5, 2, 1, 1, M.gold);
    lamp(v, x + 4, fy, z + d - 5); lamp(v, x + w - 5, fy, z + d - 5);
    for (const xx of [x, x + w - 1]) v.set(xx, fy + 10, z + d, M.lanternR);
    const r = topAt(v, x, z + (d >> 1)); v.box(x - ov + 3, r + 1, z + (d >> 1) - 1, 2, 3, 3, M.gold); v.box(x + w + ov - 5, r + 1, z + (d >> 1) - 1, 2, 3, 3, M.gold);
    return v;
  });
  // offering hall: open front, offering box, bell rope
  K.def('shrine.haiden', (vr, rng) => {
    const w = 60, d = 30, ov = 8, v = new Vox(w + 2 * ov, 2 + 5 + 15 + 24, d + 2 * ov + 6); v.ay = 2; const x = ov, z = ov;
    v.box(x - 2, 0, z - 2, w + 4, 3, d + 4, M.granite);
    const { fy, top } = hall(v, { x, z, w, d, y: 2, base: 3, h: 15, bay: 10, sides: ['open', 'lattice', 'open', 'lattice'], post: M.lacquer, tie: M.lacquer, fl: M.floor, roof: { ov, rise: 20, type: 'irimoya', axis: 'x', mat: 'hiwada', lift: 3, wall: M.plaster } });
    stair(v, x + 14, 1, z + d + 3, w - 28, 4, 3, M.stoneL);
    v.box(x + (w >> 1) - 5, fy, z + d - 4, 10, 4, 4, M.cedarD); for (let i = 0; i < 10; i += 2) v.set(x + (w >> 1) - 5 + i, fy + 3, z + d - 3, M.lattice);
    v.box(x + (w >> 1), fy, z + d - 1, 1, 13, 1, M.rope); v.box(x + (w >> 1), fy + 13, z + d - 1, 1, 1, 1, M.beam); v.ball(x + (w >> 1), fy + 12, z + d - 2, 1, 1, 1, M.bronze);
    for (const xx of [x + 4, x + w - 5]) { v.set(xx, fy + 11, z + d - 1, M.lanternW); v.set(xx, fy + 12, z + d - 1, M.beam); }
    lamp(v, x + 8, fy, z + 6); lamp(v, x + w - 9, fy, z + 6);
    v.box(x + 2, fy + 12, z + d - 1, w - 4, 1, 1, M.rope); for (let i = 4; i < w - 4; i += 5) { v.set(x + i, fy + 11, z + d - 1, M.shide); v.set(x + i, fy + 10, z + d - 1, M.shide); }
    return v;
  });
  // dance stage: raised platform on red posts, open sides, painted pine on the back wall
  K.def('shrine.stage', (vr, rng) => {
    const w = 36, d = 32, ov = 6, v = new Vox(w + 2 * ov, 2 + 8 + 14 + 18, d + 2 * ov); v.ay = 2; const x = ov, z = ov;
    for (let a = 0; a < w; a += 7) for (let c = 0; c < d; c += 7) v.box(x + Math.min(a, w - 2), 0, z + Math.min(c, d - 2), 2, 9, 2, M.lacquer);
    v.box(x, 9, z, w, 1, d, M.hinoki);
    const { fy, top } = hall(v, { x, z, w, d, y: 10, base: 0, h: 14, bay: 7, sides: ['open', 'open', 'board', 'open'], post: M.lacquer, tie: M.lacquer, board: M.plaster, roof: { ov, rise: 16, type: 'irimoya', axis: 'x', mat: 'hiwada', lift: 3, wall: M.plaster } });
    for (let i = 2; i < w - 2; i++) for (let j = 2; j < 12; j++) { const t = Math.sin(i * .5) * 2 + 6; if (Math.abs(j - t) < 1.2 || (i % 9 === 4 && j < t)) v.set(x + i, fy + j, z + 1, Math.abs(j - t) < 1.2 ? M.leafP : M.barkD); }
    v.rail(x, z + d - 1, x + w - 1, z + d - 1, fy, M.lacquer, 3, 7); v.rail(x, z, x, z + d - 1, fy, M.lacquer, 3, 7); v.rail(x + w - 1, z, x + w - 1, z + d - 1, fy, M.lacquer, 3, 7);
    stair(v, x + 12, 0, z - 1, 10, 10, 3, M.cedar);
    v.set(x, fy + 10, z + d, M.lanternR); v.set(x + w - 1, fy + 10, z + d, M.lanternR);
    return v;
  });
  // purification basin under a small roof
  K.def('shrine.chozuya', (vr, rng) => {
    const v = new Vox(26, 2 + 18 + 8, 20); v.ay = 2;
    v.box(0, 0, 0, 26, 2, 20, M.flag);
    for (const [x, z] of [[3, 3], [21, 3], [3, 15], [21, 15]]) v.box(x, 2, z, 2, 14, 2, M.lacquer);
    v.box(7, 2, 7, 12, 4, 6, M.granite); v.box(8, 5, 8, 10, 1, 4, M.water); v.box(8, 6, 9, 10, 1, 1, M.bamboo); v.box(12, 6, 7, 1, 3, 1, M.bamboo); v.line([12, 8, 7], [12, 8, 4], .4, M.bamboo);
    v.box(3, 15, 3, 20, 1, 14, M.beam);
    v.roof({ x: 0, z: 0, w: 26, d: 20, y: 15, rise: 6, type: 'gable', axis: 'x', mat: 'copper', curve: .3 });
    return v;
  });
  // sacred tree with straw rope and paper strips, stone fence
  K.def('shrine.tree', (vr, rng) => {
    const v = new Vox(60, 2 + 84, 60); v.ay = 2; const c = 29.5;
    v.box(14, 0, 14, 32, 2, 32, M.moss);
    for (let i = 14; i < 46; i++) for (const [a, b] of [[i, 14], [i, 45], [14, i], [45, i]]) { v.box(a, 2, b, 1, 2, 1, M.stoneL); if (i % 4 === 0) v.box(a, 4, b, 1, 1, 1, M.stoneL); }
    v.cyl(c, 0, c, 6.5, 8, M.bark, 4.5); v.cyl(c, 8, c, 4.5, 40, M.bark, 3);
    for (let k = 0; k < 6; k++) { const a = k * 1.05 + rng.range(0, .5), y0 = 30 + k * 6, L = rng.range(12, 20); const ex = c + Math.cos(a) * L, ez = c + Math.sin(a) * L; v.line([c, y0, c], [ex, y0 + 10, ez], 1.6, M.bark, .8); v.ball(ex, y0 + 13, ez, rng.range(8, 11), 6, rng.range(8, 11), M.leafC); }
    v.ball(c, 58, c, 14, 10, 14, M.leafC); v.ball(c + 4, 66, c - 3, 9, 7, 9, M.leafG);
    for (let j = 0; j < 2; j++) v.tube(c, 12 + j, c, 5.4, 1, M.rope);
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, px = Math.round(c + Math.cos(a) * 4.7), pz = Math.round(c + Math.sin(a) * 4.7); v.set(px, 11, pz, M.shide); v.set(px, 10, pz, M.shide); v.set(px, 9, pz, M.shide); }
    return v;
  });
  // plaque hall: open shed with rows of wooden prayer plaques
  K.def('shrine.ema', (vr, rng) => {
    const w = 34, d = 10, v = new Vox(w + 6, 2 + 12 + 8, d + 6); v.ay = 2; const x = 3, z = 3;
    v.box(x, 0, z, w, 1, d, M.flag);
    for (const xx of [x, x + w - 2, x + (w >> 1)]) v.box(xx, 1, z, 2, 11, 2, M.lacquer);
    v.box(x, 1, z + d - 2, w, 1, 2, M.flag);
    for (let r = 0; r < 3; r++) { const yy = 3 + r * 3; v.box(x, yy + 2, z + 1, w, 1, 1, M.beam); for (let i = 2; i < w - 2; i++) if (rng.chance(.7)) v.box(x + i, yy, z + 1, 1, 2, 1, rng.chance(.2) ? M.cedar : M.hinoki); }
    v.box(x, 12, z, w, 1, 2, M.beam);
    v.roof({ x: 0, z: 0, w: w + 6, d: d + 4, y: 11, rise: 4, type: 'gable', axis: 'x', mat: 'copper', curve: .2 });
    return v;
  });
  // summit fire basket: stone ring platform, three crossed poles, iron basket of fire
  K.def('shrine.pyre', (vr, rng) => {
    const v = new Vox(28, 3 + 26, 28); v.ay = 3; const c = 13.5;
    v.cyl(c, 0, c, 13, 4, M.granite); v.cyl(c, 4, c, 11, 1, M.flag);
    for (const a of [0, 2.1, 4.2]) v.line([c + Math.cos(a) * 9, 5, c + Math.sin(a) * 9], [c - Math.cos(a) * 2, 24, c - Math.sin(a) * 2], .9, M.beam);
    v.cyl(c, 16, c, 4, 1, M.iron); v.tube(c, 17, c, 4.5, 3, M.iron); v.cyl(c, 17, c, 3.5, 2, M.ember); v.cyl(c, 19, c, 3, 3, M.fire, 1); v.set(13, 22, 13, M.fire);
    for (const a of [0, 2.1, 4.2]) v.box(Math.round(c + Math.cos(a + 1) * 9), 5, Math.round(c + Math.sin(a + 1) * 9), 1, 3, 1, M.rope);
    return v;
  });

  // ---------- terrain: castle hill as squared baileys, curved stone scarps, moat, ramps; shrine steps ----------
  const CX = 430, CZ = -250, smax = (a, b, k = 3) => { const m = Math.max(a, b); return m + k * Math.log(Math.exp((a - m) / k) + Math.exp((b - m) / k)); };
  const sOf = (x, z) => smax(Math.abs(x - CX) - 56, Math.abs(z - CZ) - 48);
  // the old road ended in the moat: end it on the bridge landing and take the kiln road round the moat (workaround, see report)
  if (K.ROADS[0] && K.ROADS[0].p.length) { const p = K.ROADS[0].p; p[p.length - 1] = [430, -96]; p.push([430, -124]); }
  if (K.ROADS[1]) K.ROADS[1].p = [[430, -124], [470, -112], [545, -110], [582, -150], [588, -250], [590, -360], [600, -440], [610, -500]];
  K.shape(CX - 220, CZ - 200, CX + 220, CZ + 200, (x, z, o) => {
    const s = sOf(x, z), dx = x - CX, dz = z - CZ, seg = Math.floor((Math.abs(dx) + Math.abs(dz)) / 16) & 1, edge = Math.min(Math.abs(Math.abs(dx) - 56 - Math.max(0, s)), Math.abs(Math.abs(dz) - 48 - Math.max(0, s)));
    if (s > 100) return; const corner = Math.abs(Math.abs(dx) - 56 - s) < 3 && Math.abs(Math.abs(dz) - 48 - s) < 3;
    const stone = () => { o.top = corner ? M.granite : seg ? M.ishiD : M.ishigaki; o.sub = M.ishigaki; };
    let h, w = -999;
    if (s < 0) { h = 120; o.top = M.gravel; o.sub = M.dirt; }
    else if (s < 6) { const u = s / 6; h = 108 + 12 * (1 - u) ** 2; stone(); }
    else if (s < 46) { h = 108; const n = K.noise2(x / 9, z / 9); o.top = n > .55 ? M.grassDry : (Math.abs(x - CX) < 3 && z > CZ + 46) ? M.path : K.noise2(x / 3.3, z / 3.3) > .2 ? M.grassD : M.grass; }
    else if (s < 54) { const u = (s - 46) / 8; h = 87 + 21 * (1 - u) ** 2; stone(); }
    else if (s < 72) { h = s < 56 ? K.lerp(87, 85.5, (s - 54) / 2) : 85.5; w = 90; o.top = M.mud; }
    else if (s < 76) { h = K.lerp(85.5, 92, (s - 72) / 4); stone(); if (h < 90) w = 90; }
    else { const tgt = o.h; h = K.lerp(92, tgt, K.smooth(76, 100, s)); }
    // ramp from the outer bailey up to the inner gate (south), stepped granite
    if (Math.abs(dx) < 4 && dz > 46 && dz < 73) { h = 120 - Math.min(48, Math.max(0, Math.floor((dz - 48) * 2))) * .25; o.top = M.granite; o.sub = M.ishigaki; }
    // bridge landing and slope down to the road (south of the moat)
    if (dz > 119 && dz < 175 && Math.abs(dx) < 16) { const t = dz < 128 ? 108 : K.lerp(108, 92, K.smooth(128, 170, dz)), k = K.smooth(16, 9, Math.abs(dx)); const nat = s >= 76 ? h : 92; h = K.lerp(Math.max(nat, h), t, k); if (k > .5) { w = -999; o.top = dz < 128 ? M.gravel : 0; if (dz >= 128) { h = Math.round(h * 2) / 2; o.top = Math.abs(dx) < 4.5 ? M.cobble : M.granite; o.sub = M.ishigaki; } } }
    // pond in the palace garden
    { const px = (x - 466) / 9, pz = (z + 222) / 5.5, r = px * px + pz * pz; if (r < 1) { h = 118.6 - (1 - r) * .8; w = 119.4; o.top = M.gravel; } else if (r < 1.6 && s < 0) o.top = M.rake; }
    o.h = h; o.w = w;
  });
  // shrine path: axis-aligned zig-zag, gates follow it
  const SP = [[-352, -168], [-352, -206], [-370, -206], [-370, -246], [-388, -246], [-388, -290], [-406, -290], [-406, -332], [-424, -332], [-424, -364], [-440, -364], [-440, -398]];
  const CLR = [[-352, -206], [-370, -246], [-388, -290], [-406, -332], [-424, -364]];
  const PRE = { x0: -466, x1: -414, z0: -446, z1: -398, y: 0 };
  const segDist = (x, z) => { let best = 1e9, t = 0, bi = 0; for (let i = 0; i + 1 < SP.length; i++) { const [ax, az] = SP[i], [bx, bz] = SP[i + 1]; const qx = Math.max(Math.min(ax, bx), Math.min(Math.max(ax, bx), x)), qz = Math.max(Math.min(az, bz), Math.min(Math.max(az, bz), z)), d = Math.max(Math.abs(x - qx), Math.abs(z - qz)); if (d < best) { best = d; bi = i; } } return best; };
  let busy = false; const rawC = new Map();
  const raw = (x, z) => { const k = x + ',' + z; if (rawC.has(k)) return rawC.get(k); busy = true; const q = {}; K.landNoRoad(x, z, q); busy = false; const h = Math.round(q.h * 2) / 2; rawC.set(k, h); return h; };
  K.shrineRaw = raw;
  K.shape(-480, -460, -330, -150, (x, z, o) => {
    if (busy) return; const preY = PRE.y || (PRE.y = raw(-440, -398) + .5);
    // precinct on the summit
    const ex = Math.max(PRE.x0 - x, x - PRE.x1, 0), ez = Math.max(PRE.z0 - z, z - PRE.z1, 0), e = Math.max(ex, ez);
    if (e < 14) { const k = K.smooth(14, 2, e); o.h = K.lerp(o.h, preY, k); if (e < 1) o.top = (Math.abs(x + 440) < 3 || (Math.abs(z + 405) < 2 && Math.abs(x + 440) < 20)) ? M.flag : M.gravel; }
    // clearings
    for (const [cx, cz] of CLR) { const d = Math.max(Math.abs(x - cx), Math.abs(z - cz)); if (d < 9) { const cy = raw(cx, cz); o.h = K.lerp(o.h, cy, K.smooth(9, 5, d)); if (d < 5.5) o.top = M.gravel; } }
    const d = segDist(x, z); if (d < 2.6 && e > 0) { o.h = Math.floor(o.h * 2) / 2; o.top = d < 1.7 ? M.flag : M.stoneL; o.sub = M.granite; }
    else if (d < 5 && e > 0) { const q = Math.floor(o.h * 2) / 2; o.h = K.lerp(q, o.h, K.smooth(2.6, 5, d)); }
  });

  // ---------- placements ----------
  K.SITEBUILD.push(add => {
    const Y = 120, Y2 = 108;
    // keep complex
    add('castle.keep', CX, CZ - 12, { y: Y, pad: false });
    add('castle.watari', CX - 16.5, CZ - 12, { y: Y, pad: false }); add('castle.ktower', CX - 27, CZ - 12, { y: Y, pad: false, v: 0 });
    add('castle.watari', CX + 16.5, CZ - 12, { y: Y, pad: false }); add('castle.ktower', CX + 27, CZ - 12, { y: Y, pad: false, v: 1 });
    // inner walls (s = -1.5) and corner turrets
    const wallRun = (y, x0, z0, x1, z1, r, skip) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 8); for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; if (skip && skip(x, z)) continue; add('castle.wall', x, z, { y, pad: false, r, v: 1 }); } };
    const IX = 54.5, IZ = 46.5;
    wallRun(Y, CX - IX + 6, CZ + IZ, CX + IX - 6, CZ + IZ, 0, (x) => Math.abs(x - CX) < 9);
    wallRun(Y, CX - IX + 6, CZ - IZ, CX + IX - 6, CZ - IZ, 2);
    wallRun(Y, CX + IX, CZ - IZ + 6, CX + IX, CZ + IZ - 6, 1);
    wallRun(Y, CX - IX, CZ - IZ + 6, CX - IX, CZ + IZ - 6, 3);
    add('castle.yagura', CX - IX + 4, CZ + IZ - 4, { y: Y, pad: false, r: 0, v: 0 }); add('castle.yagura', CX + IX - 4, CZ + IZ - 4, { y: Y, pad: false, r: 0, v: 1 });
    add('castle.yagura', CX - IX + 4, CZ - IZ + 4, { y: Y, pad: false, r: 2, v: 1 }); add('castle.yagura', CX + IX - 4, CZ - IZ + 4, { y: Y, pad: false, r: 2, v: 0 });
    add('castle.gate', CX, CZ + IZ - 2.5, { y: Y, pad: false, r: 0 });
    // outer walls (s = 44.5) with turrets at the corners and the box gate in the south
    const OX = 100.5, OZ = 92.5;
    wallRun(Y2, CX - OX + 6, CZ + OZ, CX + OX - 6, CZ + OZ, 0, (x) => Math.abs(x - CX) < 18);
    wallRun(Y2, CX - OX + 6, CZ - OZ, CX + OX - 6, CZ - OZ, 2);
    wallRun(Y2, CX + OX, CZ - OZ + 6, CX + OX, CZ + OZ - 6, 1);
    wallRun(Y2, CX - OX, CZ - OZ + 6, CX - OX, CZ + OZ - 6, 3);
    add('castle.yagura', CX - OX + 4, CZ + OZ - 4, { y: Y2, pad: false, r: 0, v: 1 }); add('castle.yagura', CX + OX - 4, CZ + OZ - 4, { y: Y2, pad: false, r: 0, v: 0 });
    add('castle.yagura', CX - OX + 4, CZ - OZ + 4, { y: Y2, pad: false, r: 2, v: 0 }); add('castle.yagura', CX + OX - 4, CZ - OZ + 4, { y: Y2, pad: false, r: 2, v: 1 });
    add('castle.yagura', CX + OX - 4, CZ, { y: Y2, pad: false, r: 3, v: 0 }); add('castle.yagura', CX - OX + 4, CZ, { y: Y2, pad: false, r: 1, v: 1 });
    add('castle.masugata', CX, CZ + 94 - 8.75, { y: Y2, pad: false });
    add('castle.bridge', CX, CZ + 94 + 14.5, { y: Y2, pad: false });
    // inner bailey: palace, garden, kitchen, well
    add('castle.palace', CX - 8, CZ + 26, { y: Y, pad: false });
    add('castle.kitchen', CX + 36, CZ - 34, { y: Y, pad: false, r: 0 });
    add('castle.well', CX + 20, CZ - 36, { y: Y, pad: false });
    add('shrine.lantern', 476, -228, { y: Y, pad: false, v: 1 }); add('shrine.lantern', 458, -216, { y: Y, pad: false, v: 2 });
    add('castle.pine', 478, -214, { y: Y, pad: false, v: 0 }); add('castle.pine', 454, -230, { y: Y, pad: false, v: 1 }); add('castle.pine', 392, -280, { y: Y, pad: false, v: 2 });
    add('castle.brazier', CX - 8, CZ + 40, { y: Y, pad: false }); add('castle.brazier', CX + 8, CZ + 40, { y: Y, pad: false });
    // outer bailey
    add('castle.stable', CX - 70, CZ + 30, { y: Y2, pad: false, r: 1 }); add('castle.stable', CX - 70, CZ - 20, { y: Y2, pad: false, r: 1 });
    add('castle.armoury', CX + 74, CZ + 40, { y: Y2, pad: false, r: 3 }); add('castle.armoury', CX + 74, CZ - 10, { y: Y2, pad: false, r: 3 });
    add('castle.kitchen', CX - 62, CZ - 70, { y: Y2, pad: false, r: 0 }); add('castle.well', CX + 20, CZ - 64, { y: Y2, pad: false }); add('castle.well', CX - 30, CZ + 70, { y: Y2, pad: false });
    for (const [x, z, v] of [[-80, 70, 0], [64, 80, 1], [86, -70, 2], [-70, -84, 1], [40, 74, 0], [-60, -60, 2], [64, -40, 0]]) add('castle.pine', CX + x, CZ + z, { y: Y2, pad: false, v });
    for (const dx of [-6, 6]) for (const dz of [56, 64, 72]) add('castle.banner', CX + dx, CZ + dz, { y: Y2 + (dz < 72 ? 0 : 0), pad: false, r: dx < 0 ? 1 : 3, v: dz === 64 ? 1 : 0 });
    add('castle.brazier', CX - 5, CZ + 75, { y: Y2, pad: false }); add('castle.brazier', CX + 5, CZ + 75, { y: Y2, pad: false });
    add('castle.brazier', CX - 5, CZ + 124, { y: 108, pad: false }); add('castle.brazier', CX + 5, CZ + 124, { y: 108, pad: false });
    for (const dz of [136, 150, 164]) for (const sx of [-6.5, 6.5]) add('shrine.lantern', CX + sx, CZ + dz, { pad: false, v: dz === 150 ? 2 : 1 });
    add('castle.banner', CX - 10, CZ + 124, { y: 108, pad: false, r: 1 }); add('castle.banner', CX + 10, CZ + 124, { y: 108, pad: false, r: 3, v: 1 });

    for (const [x, z] of [[-40, 60], [40, 60], [-90, 0], [90, 20], [0, -80], [-30, -84], [30, -84]]) add('shrine.lantern', CX + x, CZ + z, { y: Y2, pad: false, v: 1 });
    for (const [x, z] of [[-24, 30], [-24, 12], [24, 30], [8, 14], [-44, -40], [44, -10], [-46, 10]]) add('shrine.lantern', CX + x, CZ + z, { y: Y, pad: false, v: (x > 0) ? 1 : 0 });
    add('castle.brazier', CX - 4, CZ + 2, { y: Y, pad: false }); add('castle.brazier', CX + 4, CZ + 2, { y: Y, pad: false });
    for (const dx of [-9, 9]) add('castle.banner', CX + dx, CZ + 40, { y: Y, pad: false, r: dx < 0 ? 1 : 3, v: 0 });
    for (const [x, z, v] of [[-30, -40, 0], [-36, 40, 2], [46, 20, 1], [-48, -10, 2]]) add('castle.pine', CX + x, CZ + z, { y: Y, pad: false, v });
    add('castle.nagaya', CX - 20, CZ - 76, { y: Y2, pad: false, r: 0, v: 1 }); add('castle.nagaya', CX + 50, CZ - 78, { y: Y2, pad: false, r: 0 });
    add('castle.nagaya', CX + 82, CZ + 70, { y: Y2, pad: false, r: 3 }); add('castle.nagaya', CX - 86, CZ - 64, { y: Y2, pad: false, r: 1, v: 1 });
    add('castle.armoury', CX - 40, CZ - 4, { y: Y, pad: false, r: 1 });
    // ---- shrine ----
    let n = 0;
    for (let i = 0; i + 1 < SP.length; i++) {
      const [ax, az] = SP[i], [bx, bz] = SP[i + 1], L = Math.hypot(bx - ax, bz - az), alongZ = ax === bx, r = alongZ ? 0 : 1;
      for (let s = 0; s <= L; s += 1.1) {
        const x = ax + (bx - ax) * s / L, z = az + (bz - az) * s / L; let near = false;
        for (const [cx, cz] of CLR) if (Math.max(Math.abs(x - cx), Math.abs(z - cz)) < 6.5) near = true;
        if (near || z < PRE.z1 + 2) continue;
        const k = K.h2(Math.round(x * 4), Math.round(z * 4), 77), v = s < 2 ? 2 : k < .22 ? 1 : k > .72 ? 3 : 0;
        add('shrine.torii', x, z, { r, v, pad: false }); n++;
      }
    }
    // stone lanterns stand outside the gate tunnel, alternating sides every 8 m; a maple between some of them
    { let side = 1, acc = 4;
      for (let i = 0; i + 1 < SP.length; i++) { const [ax, az] = SP[i], [bx, bz] = SP[i + 1], L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L;
        for (let s = acc; s < L; s += 8) { const x = ax + ux * s, z = az + uz * s; let near = false; for (const [cx, cz] of CLR) if (Math.max(Math.abs(x - cx), Math.abs(z - cz)) < 9) near = true;
          if (!near && z > PRE.z1 + 4) { const px = x - uz * 3.4 * side, pz = z + ux * 3.4 * side; add('shrine.lantern', px, pz, { pad: false, v: (i + (s | 0)) % 3 === 0 ? 2 : 0 }); }
          side = -side; acc = s + 8 - L; } } }
    // entrance gate at the foot and the summit gate
    add('shrine.torii', -352, -164, { v: 2, pad: false });
    // clearings: lanterns, sub-shrines, cranes
    CLR.forEach(([cx, cz], i) => {
      const y = raw(cx, cz);
      add('shrine.lantern', cx - 4.5, cz + 4.5, { y, pad: false, v: i % 3 }); add('shrine.lantern', cx + 4.5, cz - 4.5, { y, pad: false, v: (i + 1) % 3 });
      add('shrine.subshrine', cx + (i & 1 ? -4.5 : 4.5), cz + 4.5, { y, pad: false, r: i & 1 ? 1 : 3, v: i & 1 });
      if (i % 2 === 0) add('shrine.crane', cx - 4.5, cz - 4.5, { y, pad: false, r: 1, v: 1 });
    });
    // summit precinct
    const y = PRE.y || (PRE.y = raw(-440, -398) + .5);
    add('shrine.torii', -440, -401, { y, v: 2, pad: false });
    add('shrine.crane', -444.5, -404, { y, pad: false, r: 1 }); add('shrine.crane', -435.5, -404, { y, pad: false, r: 3 });
    add('shrine.chozuya', -452, -408, { y, pad: false, r: 1 });
    add('shrine.haiden', -440, -418, { y, pad: false });
    add('shrine.honden', -440, -436, { y, pad: false });
    add('shrine.stage', -425, -418, { y, pad: false, r: 3 });
    add('shrine.ema', -457, -424, { y, pad: false, r: 1 });
    add('shrine.tree', -456, -438, { y, pad: false });
    add('shrine.pyre', -424, -438, { y, pad: false });
    for (const [x, z] of [[-446, -412], [-434, -412], [-446, -428], [-434, -428], [-418, -404], [-462, -404]]) add('shrine.lantern', x, z, { y, pad: false, v: 1 });
  });
}
