'use strict';
/* 12-hiwa.js - Hiwa 火环镇, the capital in the crater: Great Fire Tower, terraces, walls, stairs, bridges, gates, quays, props and the town plan.
   Prefabs: hiwa.*  Layout: K.SITEBUILD (reads town.* houses from 11-town.js when they exist, else uses hiwa.house). */
{
  const Vox = K.Vox, M = K.M;
  K.defMat('hiwaCoal', { c: '#2a140c', c2: '#ff7a26', pat: 'ember', glow: 1.5, light: 0, hard: 1, burn: 0, snd: 'wood', mass: .4 });
  K.defMat('hiwaFlame', { c: '#ff8a24', c2: '#ffe07a', pat: 'flame', glow: 3.6, light: 0, hard: .2, snd: 'cloth', mass: 0 });
  const stone = (a, b, c) => { const k = K.h2(Math.floor((a + c + ((b >> 1) & 1) * 2) / 3), b >> 1, 41); return k < .18 ? M.ishiD : k > .93 ? M.mossrock : M.ishigaki; };
  const H = K.h3;

  /* ---------------- the Great Fire Tower ---------------- */
  K.def('hiwa.tower', () => {
    const S = 88, c = 44, v = new Vox(S, 262, S); v.ax = c; v.az = c; v.ay = 4;
    // plinth: 2.5 m stone platform, battered, with stairs on all four sides
    const P0 = 32, top = 14;
    for (let y = 0; y < top; y++) { const hw = P0 + 1 - Math.max(0, y - 3) * .12 | 0; v.box(c - hw, y, c - hw, 2 * hw, 1, 2 * hw, y >= top - 1 ? M.granite : (y > 4 && hw < P0 - 2 ? undefined : stone)); v.walls(c - hw, y, c - hw, 2 * hw, 1, 2 * hw, y === top - 1 ? M.granite : stone, 3); if (y < 4) v.box(c - hw + 3, y, c - hw + 3, 2 * hw - 6, 1, 2 * hw - 6, M.ishiD); }
    v.box(c - P0 + 2, top - 1, c - P0 + 2, 2 * P0 - 4, 1, 2 * P0 - 4, M.flag);
    for (let s = 0; s < 4; s++) for (let k = 0; k < 10; k++) { const h = top - 1 - k, d = P0 + k; if (h < 4) break; // steps down on four sides
      const w = 18; if (s === 0) v.box(c - w / 2, 4, c + d, w, h - 3, 1, M.granite); if (s === 1) v.box(c - w / 2, 4, c - d - 1, w, h - 3, 1, M.granite); if (s === 2) v.box(c + d, 4, c - w / 2, 1, h - 3, w, M.granite); if (s === 3) v.box(c - d - 1, 4, c - w / 2, 1, h - 3, w, M.granite); }
    // six storeys
    const HW = [26, 24, 22, 19, 17, 15], SH = 30, Y = k => top + SH * k;
    for (let k = 0; k < 6; k++) {
      const hw = HW[k], yb = Y(k), x0 = c - hw, x1 = c + hw - 2;
      // floor (with balcony past the posts) and stair hole
      const bw = hw + 3; v.box(c - bw, yb, c - bw, 2 * bw, 1, 2 * bw, M.floor); v.box(c - bw, yb - 1, c - bw, 2 * bw, 1, 2 * bw, (a, b, z) => (a + z) % 3 === 0 ? M.beam : undefined);
      v.walls(c - bw, yb - 1, c - bw, 2 * bw, 2, 2 * bw, M.beamL);
      // posts: corners 2x2 red lacquer, between every ~7 cells
      const n = Math.max(2, Math.round(2 * hw / 7)); for (let i = 0; i <= n; i++) { const p = Math.round(x0 + (x1 - x0) * i / n); for (const [px, pz] of [[p, x0], [p, x1], [x0, p], [x1, p]]) v.box(px, yb + 1, pz, 2, SH - 1, 2, M.lacquer); }
      // ring beams at the top and a tie beam at door height, dark
      v.walls(x0, yb + SH - 3, x0, 2 * hw, 2, 2 * hw, M.beam, 2); v.walls(x0, yb + 11, x0, 2 * hw, 1, 2 * hw, M.lacquerB, 1);
      // railings on the balcony edge (open storeys)
      if (k > 0) { v.walls(c - bw, yb + 4, c - bw, 2 * bw, 1, 2 * bw, M.lacquer); for (let i = 0; i < 2 * bw; i += 4) for (const [px, pz] of [[c - bw + i, c - bw], [c - bw + i, c + bw - 1], [c - bw, c - bw + i], [c + bw - 1, c - bw + i]]) v.box(px, yb + 1, pz, 1, 3, 1, M.lacquerB); }
      // pent roof skirt around the storey
      const e = hw + 7; v.roof({ x: c - e, z: c - e, w: 2 * e, d: 2 * e, y: yb + SH - 10, rise: 9, type: 'hip', mat: k % 2 ? 'kawaraD' : 'kawara', curve: .45, lift: 3, cut: 7, thick: 2 });
      // lanterns under the corners of the skirt
      for (const [px, pz] of [[c - hw - 1, c - hw - 1], [c + hw, c - hw - 1], [c - hw - 1, c + hw], [c + hw, c + hw]]) { v.set(px, yb + SH - 4, pz, M.rope); v.box(px, yb + SH - 7, pz, 1, 3, 1, M.lanternR); }
      // banners hang from the balcony on the four faces (storeys 1-4)
      if (k >= 1 && k <= 4) for (const s of [-1, 1]) { const m = k % 2 ? M.crimson : M.indigo, L = 22; v.box(c - 3, yb - 1 - L, c + s * (bw), 6, L, 1, (a, b) => b === yb - 1 - L ? M.gold : m); v.box(c + s * bw, yb - 1 - L, c - 3, 1, L, 6, (a, b) => b === yb - 1 - L ? M.gold : m); }
    }
    { const bw = HW[5] + 3, yb = Y(6); v.box(c - bw, yb, c - bw, 2 * bw, 1, 2 * bw, M.floor); v.walls(c - bw, yb - 1, c - bw, 2 * bw, 1, 2 * bw, M.beamL); }
    // central pillar and the helical stair (climbs one cell per step all the way to the deck)
    const topY = Y(6); v.box(c - 3, top, c - 3, 6, topY - top + 14, 6, (a, b, z) => b % 30 === 0 ? M.beam : M.hinoki);
    for (let z = c - 10; z < c + 10; z++) for (let x = c - 10; x < c + 10; x++) { const ch = Math.max(Math.abs(x + .5 - c), Math.abs(z + .5 - c)); if (ch < 3.5 || ch > 9.5) continue;
      const u = (Math.atan2(z + .5 - c, x + .5 - c) + Math.PI) / (2 * Math.PI) * 48; for (let n = 0; n < 5; n++) { const y = Math.floor(top + u + 48 * n); if (y >= topY) continue; v.set(x, y, z, ch > 8.5 ? M.lacquerB : M.floor); v.set(x, y - 1, z, M.beam); v.set(x, y - 2, z, M.beam); }
      for (let k = 1; k <= 6; k++) { const yb = Y(k); v.set(x, yb, z, K.AIR); v.set(x, yb - 1, z, K.AIR); } }
    // re-lay treads that crossed floor holes
    for (let z = c - 10; z < c + 10; z++) for (let x = c - 10; x < c + 10; x++) { const ch = Math.max(Math.abs(x + .5 - c), Math.abs(z + .5 - c)); if (ch < 3.5 || ch > 9.5) continue; const u = (Math.atan2(z + .5 - c, x + .5 - c) + Math.PI) / (2 * Math.PI) * 48; for (let n = 0; n < 5; n++) { const y = Math.floor(top + u + 48 * n); if (y >= topY) continue; v.set(x, y, z, M.floor); v.set(x, y - 1, z, M.beam); } }
    // the deck under the basket (floor of storey 6) with a heavy rail
    { const bw = HW[5] + 3, yb = topY; v.walls(c - bw, yb + 1, c - bw, 2 * bw, 4, 2 * bw, (a, b, z) => b === yb + 4 ? M.lacquerB : (a + z) % 3 ? M.lacquer : undefined); }
    // bells hang from the top ring beam of storey 5 inside, with ropes
    { const yb = Y(5), hw = HW[5]; for (const [bx, bz] of [[c - hw + 5, c - hw + 5], [c + hw - 6, c - hw + 5], [c - hw + 5, c + hw - 6], [c + hw - 6, c + hw - 6]]) {
      v.box(Math.min(bx, c) , yb + SH - 4, bz, Math.abs(bx - c) + 1, 1, 1, M.beam); v.box(bx, yb + SH - 6, bz, 1, 2, 1, M.iron); v.cyl(bx, yb + SH - 13, bz, 3, 7, M.bronze, 2); v.box(bx, yb + SH - 18, bz, 1, 5, 1, M.rope); } }
    // basket stand: four iron legs and the column
    const yB = topY + 15;
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) v.line([c + sx * 11, topY + 1, c + sz * 11], [c + sx * 7, yB + 5, c + sz * 7], 1.2, M.iron);
    v.box(c - 3, topY, c - 3, 6, 16, 6, M.iron);
    // the fire basket: iron ribs and rings like a cresset, 10 m wide
    const rAt = h => 8 + 12 * Math.pow(h / 24, .8);
    v.cyl(c, yB, c, 8.5, 1, M.iron);
    for (let h = 0; h <= 24; h++) { const r = rAt(h), y = yB + h;
      for (let z = c - 22; z < c + 22; z++) for (let x = c - 22; x < c + 22; x++) { const dx = x + .5 - c, dz = z + .5 - c, d = Math.hypot(dx, dz), a = Math.atan2(dz, dx);
        const rib = Math.abs(((a / (2 * Math.PI) * 18) % 1 + 1) % 1 - .5) > .38, ring = h % 8 === 0 || h === 24 || h === 4;
        if (Math.abs(d - r) < .75 && (rib || ring)) v.set(x, y, z, ring ? M.rust : M.iron);
        else if (h === 5 && d < r - .4) v.set(x, y, z, (x % 3 === 0 || z % 3 === 0) ? M.iron : M.hiwaCoal);   // open grate: glows from below
        else if (d < r - .4 && h > 5 && h <= 20) { const k = H(x, y, z, 7); v.set(x, y, z, h < 9 ? (k < .12 ? M.charcoal : M.hiwaCoal) : h < 14 ? (k < .55 ? M.hiwaCoal : M.hiwaFlame) : (k < .2 ? M.hiwaCoal : M.hiwaFlame)); } } }
    // curled tips on the ribs
    for (let i = 0; i < 18; i++) { const a = (i + .5) / 18 * 2 * Math.PI, r = rAt(24); v.line([c + Math.cos(a) * r, yB + 24, c + Math.sin(a) * r], [c + Math.cos(a) * (r + 2), yB + 28, c + Math.sin(a) * (r + 2)], 1, M.iron); }
    // flames: tongues of fire rising from the bed, real fire at a few points
    for (let z = c - 19; z < c + 19; z++) for (let x = c - 19; x < c + 19; x++) { const dx = x + .5 - c, dz = z + .5 - c, d = Math.hypot(dx, dz); if (d > 18) continue;
      const n = K.noise2(x / 4.3, z / 4.3) * .5 + .5, hh = Math.min(31, Math.round((1 - d / 19) * 20 + n * 13 - 2)); for (let y = 0; y < hh; y++) v.set(x, yB + 21 + y, z, y < 2 ? M.hiwaCoal : M.hiwaFlame); }
    for (let z = c - 16; z <= c + 16; z += 8) for (let x = c - 16; x <= c + 16; x += 8) if (Math.hypot(x - c, z - c) < 15) v.box(x, (yB + 22) & ~3, z, 2, 2, 2, M.fire);
    return v;
  }, { tag: 'hiwa' });

  /* ---------------- terrace pieces ---------------- */
  // retaining wall segment: variant = len*3 + style. len 0: 4 m, 1: 2 m, 2: 1 m. style 0 stone parapet, 1 timber rail, 2 none (stairs land here)
  // face at local z 8 (top) .. 10 (foot), front faces the lower terrace; ay = foot below the lower ground; top cell flush with the upper terrace
  const WL = [16, 8, 4];
  K.def('hiwa.wall', (vr) => {
    const w = WL[Math.floor(vr / 3) % 3], st = vr % 3, ay = 6, up = ay + 19, v = new Vox(w, ay + 25, 12); v.ax = 0; v.az = 0; v.ay = ay;
    for (let y = 0; y <= up; y++) { const zf = 10 - Math.round(2 * y / up); v.box(0, y, 0, w, 1, zf + 1, (a, b, z) => z === zf ? stone(a, b, z) : b < up - 1 ? M.rock : M.dirt); if (y >= ay) v.box(0, y, zf + 1, w, 1, 11 - zf, K.AIR); }
    v.box(0, up, 5, w, 1, 5, M.granite); v.box(0, up - 1, 9, w, 1, 1, M.granite);
    if (st === 0) { v.box(0, up + 1, 7, w, 3, 2, (a, b) => b === up + 3 ? M.graniteD : M.granite); }
    if (st === 1) { for (let x = 0; x < w; x += 4) v.box(x, up + 1, 7, 1, 4, 1, M.beam); v.box(0, up + 4, 7, w, 1, 1, M.cedarD); v.box(0, up + 2, 7, w, 1, 1, M.cedarD); }
    return v;
  }, { variants: 9, tag: 'hiwa' });
  // stair-street (v0, 6 m wide, gentle) and alley (v1, 1.5 m, steep); climbs towards -z by 5 m, foot at the front
  K.def('hiwa.stair', (vr) => {
    const wide = vr === 0, tw = wide ? 24 : 6, sw = wide ? 3 : 1, W = tw + 2 * sw, run = wide ? 2 : 1, L = 20 * run, ay = 4, v = new Vox(W, ay + 20 + 16, L); v.ay = ay;
    v.box(0, 0, 0, W, ay, L, M.ishiD);
    v.stairs(sw, ay, L - 1, tw, 20, 3, (a, b, z) => b === ay + Math.floor((L - 1 - z) / run) ? M.flag : M.granite, run, true);
    v.box(sw, ay + 1, 0, tw, 36, L, (a, b, z) => b > ay + Math.floor((L - 1 - z) / run) ? K.AIR : undefined);
    for (const x0 of [0, W - sw]) for (let z = 0; z < L; z++) { const hs = ay + Math.floor((L - 1 - z) / run) + 1; v.box(x0, ay, z, sw, hs + 3 - ay, 1, (a, b) => b >= hs + 2 ? M.granite : stone(a, b, z)); }
    if (wide) for (const x0 of [1, W - 2]) { v.box(x0, ay + 4, L - 2, 1, 4, 1, M.granite); v.box(x0, ay + 8, L - 2, 1, 2, 1, M.lanternW); v.box(x0, ay + 10, L - 2, 1, 1, 1, M.graniteD); }
    return v;
  }, { variants: 2, tag: 'hiwa' });

  /* ---------------- bridges ---------------- */
  // arched stone bridge over the south gorge; variant = terrace (deck at 66+5v m); placed with y = 62.5 (gorge bed)
  K.def('hiwa.arch', (vr) => {
    const deck = Math.round((66 + 5 * vr - 62.5) * 4), L = 96, Wd = 18, v = new Vox(L, deck + 8, Wd); v.ay = 0; const hs = 34, mid = (L - 1) / 2, hi = vr === 2 || vr === 5;
    for (let x = 0; x < L; x++) { const dx = Math.abs(x - mid), arch = dx < hs ? Math.sqrt(1 - (dx / hs) ** 2) * (deck - 6) : -1;
      for (let y = 0; y < deck; y++) { if (y < arch) continue; const ringC = y < arch + 3; v.box(x, y, 1, 1, 1, Wd - 2, (a, b, z) => ringC && (z === 1 || z === Wd - 2) ? M.granite : z === 1 || z === Wd - 2 ? stone(a, b, z) : M.ishiD); }
      v.box(x, deck - 1, 2, 1, 1, Wd - 4, M.flag);
      // parapet with posts
      for (const z of [1, Wd - 2]) { v.box(x, deck, z, 1, 3, 1, x % 8 === 0 ? M.graniteD : (hi ? M.lacquer : M.granite)); if (x % 8 === 0) v.set(x, deck + 3, z, hi ? M.bronze : M.graniteD); } }
    if (hi) for (const x of [10, L - 11]) for (const z of [1, Wd - 2]) { v.box(x, deck + 3, z, 1, 2, 1, M.beam); v.box(x, deck + 5, z, 1, 2, 1, M.lanternR); }
    v.box(0, deck, 2, L, 8, Wd - 4, K.AIR);
    return v;
  }, { variants: 7, tag: 'hiwa' });
  // small timber bridge over the north stream (stream is 14 m wide inside the town): 18 m long, 3 m wide
  K.def('hiwa.footbr', () => {
    const L = 72, W = 12, v = new Vox(L, 22, W); v.ay = 8; const mid = (L - 1) / 2;
    for (let x = 0; x < L; x++) { const k = 1 - ((x - mid) / mid) ** 2, y = v.ay - 1 + Math.round(k * 4); v.box(x, y, 1, 1, 1, W - 2, M.floor); v.box(x, y - 1, 2, 1, 1, W - 4, (a, b, z) => z % 3 === 0 ? M.beam : undefined); v.set(x, y - 1, 1, M.beamL); v.set(x, y - 1, W - 2, M.beamL);
      for (const z of [1, W - 2]) { v.set(x, y + 4, z, M.lacquer); if (x % 6 === 0) v.box(x, y + 1, z, 1, 3, 1, M.lacquer); if (x % 6 === 3) v.box(x, y + 1, z, 1, 3, 1, M.lacquerB); } }
    for (const x of [16, 28, 43, 55]) for (const z of [2, W - 3]) v.box(x, 0, z, 2, v.ay - 1 + Math.round((1 - ((x - mid) / mid) ** 2) * 4) - 1, 1, M.cedarD);
    for (const x of [0, L - 1]) for (const z of [1, W - 2]) v.box(x, v.ay, z, 1, 7, 1, M.lacquer);
    for (const x of [0, L - 1]) v.set(x, v.ay + 7, 1, M.lacquerB), v.box(x, v.ay + 5, W - 2, 1, 2, 1, M.lanternW);
    return v;
  }, { tag: 'hiwa' });
  // causeway piece across the lake: 8 m long (x), 5 m wide; deck top flush with y; v0 plain, v1 with lantern posts, v2 island end (ramp up 1 m)
  K.def('hiwa.causeway', (vr) => {
    const L = 32, W = 20, ay = 48, v = new Vox(L, ay + 14, W); v.ay = ay; v.ax = 0; v.az = W >> 1;
    for (let x = 0; x < L; x++) { const ramp = vr === 2 ? Math.max(0, Math.min(4, Math.round((8 - x) / 2))) : 0; v.box(x, ay - 1, 1, 1, 1 + ramp, W - 2, M.floor); v.box(x, ay - 2, 1, 1, 1, W - 2, (a, b, z) => z % 4 === 1 ? M.beam : undefined);
      for (const z of [1, W - 2]) { v.box(x, ay + 3, z, 1, ramp + 1, 1, M.cedarD); if (x % 8 === 0) v.box(x, ay, z, 1, 3 + ramp, 1, M.beam); } }
    for (const x of [0, 16]) for (const z of [2, 9, W - 3]) v.box(x, 0, z, 2, ay - 2, 2, (a, b) => b < 8 ? M.granite : M.cedarD);
    for (const x of [0, 16]) v.box(x, ay - 14, 2, 2, 2, W - 4, M.beam);
    if (vr === 1) for (const z of [1, W - 2]) { v.box(16, ay, z, 1, 6, 1, M.beam); v.box(16, ay + 6, z, 1, 2, 1, M.lanternW); v.set(16, ay + 8, z, M.kawaraD); }
    return v;
  }, { variants: 3, tag: 'hiwa' });
  // timber quay / boat landing: 6 m out, 3 m wide, deck flush with y, posts 6 m down
  K.def('hiwa.quay', () => {
    const v = new Vox(12, 34, 24), ay = 24; v.ay = ay;
    v.box(0, ay - 1, 0, 12, 1, 24, M.floor); v.box(0, ay - 2, 0, 12, 1, 24, (a, b, z) => a % 4 === 0 ? M.beam : undefined);
    for (const x of [0, 10]) for (const z of [0, 7, 14, 22]) v.box(x, 0, z, 2, ay - 1, 2, M.cedarD);
    for (const x of [0, 11]) v.box(x, ay, 21, 1, 3, 1, M.beam);
    v.box(11, ay, 10, 1, 2, 1, M.rope); v.box(0, ay, 10, 1, 4, 1, M.beam); v.box(0, ay + 4, 10, 1, 2, 1, M.lanternR);
    return v;
  }, { tag: 'hiwa' });
  // rowing boat, 4.5 m; placed at water level (y 64)
  K.def('hiwa.boat', (vr) => {
    const L = 18, v = new Vox(7, 6, L); v.ay = 2;
    for (let z = 0; z < L; z++) { const t = Math.abs(z - (L - 1) / 2) / ((L - 1) / 2), hw = 3 - Math.round(t * t * 2.4); for (let y = 0; y < 4; y++) { const w = Math.max(0, hw - (y === 0 ? 1 : 0)); for (let x = 3 - w; x <= 3 + w; x++) { const edge = x === 3 - w || x === 3 + w || y === 0; if (edge) v.set(x, y, z, y === 3 ? M.beamL : vr ? M.cedarD : M.cedar); } } }
    v.box(1, 2, 8, 5, 1, 1, M.beam); v.box(1, 2, 13, 5, 1, 1, M.beam); v.box(3, 1, 1, 1, 4, 1, M.beam); if (vr === 1) v.box(2, 1, 10, 3, 1, 2, M.linen);
    return v;
  }, { variants: 2, tag: 'hiwa' });
  // floating lantern on the lake (anchored by a rope)
  K.def('hiwa.flantern', () => { const v = new Vox(3, 14, 3); v.ay = 10; v.box(1, 0, 1, 1, 10, 1, M.rope); v.box(0, 10, 0, 3, 1, 3, M.cedarD); v.box(1, 11, 1, 1, 2, 1, M.lanternR); return v; }, { tag: 'hiwa' });

  /* ---------------- gatehouse in the rim ---------------- */
  // yaguramon: 16 m wide, 8 m deep, passage 5 m in the middle, guard rooms either side, upper hall with roof; faces +z (town side)
  K.def('hiwa.gate', () => {
    const W = 64, D = 32, v = new Vox(W + 12, 72, D + 12), ox = 6, oz = 6, ay = 4; v.ay = ay; const pw = 20, p0 = ox + (W - pw) / 2;
    v.box(ox - 2, 0, oz - 2, W + 4, ay, D + 4, M.ishiD);
    // stone bases of the guard rooms
    for (const x of [ox, p0 + pw]) { const w = (W - pw) / 2; for (let y = ay; y < ay + 6; y++) v.walls(x, y, oz, w, 1, D, stone, 2); v.box(x + 2, ay + 5, oz + 2, w - 4, 1, D - 4, M.floor);
      // guard room walls: posts + plaster, door to the passage, window to the outside
      for (let y = ay + 6; y < ay + 26; y++) v.walls(x, y, oz, w, 1, D, (a, b, z) => ((a - x) % 7 === 0 || (z - oz) % 7 === 0 || b === ay + 25) ? M.beam : b > ay + 21 || b < ay + 9 ? M.cedarD : M.plaster, 1);
      const dx = x === ox ? x + w - 1 : x; v.box(dx, ay + 6, oz + 12, 1, 9, 6, K.AIR); v.box(x + 6, ay + 14, oz, w - 12, 4, 1, M.lattice); v.box(x + 6, ay + 14, oz + D - 1, w - 12, 4, 1, M.lattice);
      v.box(x + 2, ay + 6, oz + 3, 4, 1, 8, M.tatami); v.box(x + w - 6, ay + 6, oz + 22, 3, 3, 3, M.cedarD); v.box(x + w - 6, ay + 9, oz + 23, 1, 1, 1, M.lanternW);
      v.box(x, ay + 26, oz, w, 1, D, M.floor); }
    // passage: big posts, open doors folded back, beams over
    for (const x of [p0 - 3, p0 + pw + 1]) for (const z of [oz + 2, oz + D - 4]) v.box(x, ay, z, 2, 26, 2, M.beamL);
    v.box(p0 - 3, ay + 24, oz, pw + 6, 3, D, (a, b, z) => (z - oz) % 4 < 2 || z === oz + D - 1 || b === ay + 26 ? M.beam : undefined);
    v.box(p0, ay, oz, pw, 1, D, M.cobble);
    v.box(p0, ay + 1, oz + 4, 1, 20, 9, M.cedarD); v.box(p0 + pw - 1, ay + 1, oz + 4, 1, 20, 9, M.cedarD);
    for (const z of [oz + 5, oz + 8, oz + 11]) { v.box(p0 + 1, ay + 6, z, 1, 1, 1, M.iron); v.box(p0 + pw - 2, ay + 6, z, 1, 1, 1, M.iron); }
    // upper hall (yagura) across the whole gate
    const yu = ay + 27; v.box(ox, yu - 1, oz, W, 1, D, M.floor);
    for (let y = yu; y < yu + 16; y++) v.walls(ox, y, oz, W, 1, D, (a, b, z) => ((a - ox) % 7 === 0 || (z - oz) % 7 === 0) ? M.beam : b > yu + 6 && b < yu + 11 && ((a - ox) % 7 > 1 && (a - ox) % 7 < 6 || (z - oz) % 7 > 1 && (z - oz) % 7 < 6) ? M.lattice : b < yu + 3 ? M.cedarD : M.plaster, 1);
    v.box(ox, yu + 16, oz, W, 1, D, M.beam);
    v.roof({ x: ox - 6, z: oz - 6, w: W + 12, d: D + 12, y: yu + 15, rise: 18, type: 'irimoya', axis: 'x', mat: 'kawaraD', curve: .4, lift: 3, wall: M.plaster });
    // gate lanterns and a board sign
    for (const x of [p0 - 5, p0 + pw + 3]) { v.box(x, ay + 18, oz + D, 2, 3, 2, M.lanternR); v.box(x, ay + 21, oz + D, 2, 1, 2, M.beam); v.box(x, ay + 21, oz + D - 1, 2, 1, 1, M.beam); }
    v.box(p0 + 6, ay + 21, oz + D - 1, 8, 3, 1, M.lacquerB); v.box(p0 + 7, ay + 22, oz + D, 6, 1, 1, M.gold);
    return v;
  }, { tag: 'hiwa' });

  /* ---------------- buildings of the island and props ---------------- */
  // offering hall: 14 x 10 m, irimoya roof, open front with bell rope and offering box
  K.def('hiwa.hall', () => {
    const W = 56, D = 40, v = new Vox(W + 12, 60, D + 12), ox = 6, oz = 6, ay = 6; v.ay = ay;
    for (let y = 0; y < ay; y++) v.box(ox - 1, y, oz - 1, W + 2, 1, D + 2, y === ay - 1 ? M.granite : stone);
    v.stairs(ox + 18, 0, oz + D + 5, 20, ay, 3, M.granite, 1);
    v.box(ox, ay, oz, W, 1, D, M.floor);
    for (let x = ox; x < ox + W; x += 7) for (let z = oz; z < oz + D; z += 7) { const edge = x === ox || z === oz || x + 7 >= ox + W || z + 7 >= oz + D; if (edge) v.box(Math.min(x, ox + W - 2), ay + 1, Math.min(z, oz + D - 2), 2, 24, 2, M.lacquer); }
    for (let y = ay + 1; y < ay + 25; y++) { v.box(ox, y, oz, W, 1, 1, y > ay + 20 ? M.beam : M.plaster); v.box(ox, y, oz, 1, 1, D, y > ay + 20 ? M.beam : (y > ay + 10 && y < ay + 15 ? M.lattice : M.plaster)); v.box(ox + W - 1, y, oz, 1, 1, D, y > ay + 20 ? M.beam : (y > ay + 10 && y < ay + 15 ? M.lattice : M.plaster)); }
    v.box(ox, ay + 22, oz + D - 2, W, 3, 2, M.beam); v.box(ox + 2, ay + 21, oz + D - 1, W - 4, 1, 1, M.shojiL);
    v.box(ox + 2, ay + 1, oz + 2, W - 4, 2, 4, M.lacquerB); v.box(ox + 20, ay + 3, oz + 2, 16, 6, 3, M.gold); v.box(ox + 24, ay + 9, oz + 3, 8, 2, 1, M.fire);
    v.box(ox + 22, ay + 1, oz + D - 8, 12, 4, 5, M.cedarD); v.box(ox + 23, ay + 5, oz + D - 7, 10, 1, 3, M.lattice);
    v.box(ox + 27, ay + 12, oz + D - 3, 1, 10, 1, M.rope); v.cyl(ox + 27, ay + 21, oz + D - 3, 1.5, 2, M.bronze);
    v.roof({ x: ox - 6, z: oz - 6, w: W + 12, d: D + 12, y: ay + 24, rise: 22, type: 'irimoya', axis: 'x', mat: 'copper', curve: .5, lift: 4, wall: M.lattice });
    return v;
  }, { tag: 'hiwa' });
  // stone lantern (tōrō), 2.2 m; v1 = tall 3.2 m
  K.def('hiwa.toro', (vr) => { const tall = vr === 1, v = new Vox(7, tall ? 15 : 11, 7); v.ay = 1; const t = tall ? 4 : 0;
    v.box(0, 0, 0, 7, 2, 7, M.granite); v.box(2, 2, 2, 3, 3 + t, 3, M.granite); v.box(1, 5 + t, 1, 5, 1, 5, M.graniteD); v.box(2, 6 + t, 2, 3, 2, 3, M.lanternW); for (const [a, b] of [[2, 2], [4, 2], [2, 4], [4, 4]]) v.set(a, 6 + t, b, M.granite);
    v.box(0, 8 + t, 0, 7, 1, 7, M.graniteD); v.box(1, 9 + t, 1, 5, 1, 5, M.granite); v.set(3, 10 + t, 3, M.graniteD); return v; }, { variants: 2, tag: 'hiwa' });
  // street lantern on a post (andon), 2.5 m
  K.def('hiwa.slamp', (vr) => { const v = new Vox(3, 13, 3); v.ay = 1; v.box(0, 0, 0, 3, 1, 3, M.granite); v.box(1, 1, 1, 1, 7, 1, M.beam); v.box(0, 8, 0, 3, 3, 3, vr ? M.lanternR : M.lanternW); v.box(0, 11, 0, 3, 1, 3, M.kawaraD); v.set(1, 12, 1, M.kawaraD); return v; }, { variants: 2, tag: 'hiwa' });
  // string of paper lanterns across a street: two poles 5.5 m apart (along z), rope with lanterns
  K.def('hiwa.lstring', (vr) => { const L = 22, v = new Vox(1, 20, L); v.ay = 1; v.ax = 0; v.az = 0;
    for (const z of [0, L - 1]) v.box(0, 0, z, 1, 19, 1, M.beam);
    for (let z = 0; z < L; z++) { const s = Math.round(2 * Math.sin(Math.PI * z / (L - 1))); v.set(0, 18 - s, z, M.rope); if (z % 3 === 1) v.set(0, 17 - s, z, vr ? M.lanternR : M.lanternW); if (z % 3 === 1) v.set(0, 16 - s, z, vr ? M.lanternW : M.lanternR); }
    for (let z = 1; z < L; z++) { const s = Math.round(2 * Math.sin(Math.PI * z / (L - 1))), s0 = Math.round(2 * Math.sin(Math.PI * (z - 1) / (L - 1))); if (s !== s0) v.set(0, 18 - s0, z, M.rope); } return v; }, { variants: 2, tag: 'hiwa' });
  // market stall: 2.5 x 1.75 m, awning, goods
  K.def('hiwa.stall', (vr) => { const v = new Vox(10, 11, 7); v.ay = 1; const aw = [M.indigo, M.linen, M.persimmon, M.crimson][vr % 4];
    for (const [a, b] of [[0, 0], [9, 0], [0, 6], [9, 6]]) v.box(a, 0, b, 1, 9, 1, M.beam); v.box(0, 3, 1, 10, 1, 5, M.cedar); v.box(0, 9, 0, 10, 1, 7, aw); v.box(0, 8, 6, 10, 1, 1, aw);
    for (let x = 1; x < 9; x += 2) v.set(x, 4, 2 + (x % 4 ? 1 : 2), [M.persimmon, M.leafG, M.ginkgo, M.linen, M.clay][(x + vr) % 5]); v.box(4, 4, 4, 2, 2, 1, M.clay); if (vr % 2) v.set(5, 7, 6, M.lanternR); return v; }, { variants: 4, tag: 'hiwa' });
  K.def('hiwa.well', () => { const v = new Vox(8, 14, 8); v.ay = 1; v.box(0, 0, 0, 8, 1, 8, M.granite); v.walls(1, 1, 1, 6, 3, 6, M.cedarD); v.box(2, 1, 2, 4, 1, 4, M.water); v.box(1, 4, 3, 1, 7, 1, M.beam); v.box(6, 4, 3, 1, 7, 1, M.beam); v.box(1, 11, 3, 6, 1, 1, M.beam); v.set(4, 10, 3, M.iron); v.box(4, 6, 3, 1, 4, 1, M.rope); v.roof({ x: 0, z: 1, w: 8, d: 6, y: 11, rise: 2, mat: 'shingle', axis: 'x' }); return v; }, { tag: 'hiwa' });
  K.def('hiwa.bench', () => { const v = new Vox(7, 3, 3); v.ay = 1; v.box(0, 0, 0, 1, 2, 3, M.cedarD); v.box(6, 0, 0, 1, 2, 3, M.cedarD); v.box(0, 2, 0, 7, 1, 3, M.linen); v.set(3, 2, 1, M.crimson); return v; }, { tag: 'hiwa' });
  K.def('hiwa.cart', (vr) => { const v = new Vox(6, 6, 11); v.ay = 1; v.box(0, 2, 0, 6, 1, 8, M.cedar); v.walls(0, 3, 0, 6, 1, 8, M.cedarD); for (const x of [0, 5]) v.ball(x, 2, 4, 0, 2, 2, M.beamL); v.box(1, 2, 8, 1, 1, 3, M.beam); v.box(4, 2, 8, 1, 1, 3, M.beam); v.box(1, 3, 1, 4, 2, 6, vr ? M.rice : M.clay); for (const x of [0, 5]) v.box(x, 0, 4, 1, 2, 1, M.iron); return v; }, { variants: 2, tag: 'hiwa' });
  K.def('hiwa.planter', (vr) => { const v = new Vox(5, 12, 5); v.ay = 1; v.walls(0, 0, 0, 5, 3, 5, M.cedarD); v.box(1, 0, 1, 3, 3, 3, M.dirt); v.box(2, 3, 2, 1, 3, 1, M.bark); v.ball(2, 8, 2, 2.4, 3, 2.4, [M.maple, M.leafC, M.mapleO][vr % 3]); return v; }, { variants: 3, tag: 'hiwa' });
  K.def('hiwa.laundry', (vr) => { const v = new Vox(1, 10, 14); v.ay = 1; v.box(0, 0, 0, 1, 9, 1, M.bamboo); v.box(0, 0, 13, 1, 9, 1, M.bamboo); v.box(0, 8, 0, 1, 1, 14, M.bamboo); for (let z = 2; z < 12; z += 3) v.box(0, 5 + (z % 2), z, 1, 8 - 5 - (z % 2), 2, [M.indigo, M.linen, M.persimmon, M.indigo][(z + vr) % 4]); return v; }, { variants: 2, tag: 'hiwa' });
  // small wayside shrine (hokora) with a little red gate
  K.def('hiwa.hokora', () => { const v = new Vox(12, 18, 14); v.ay = 2; v.box(0, 0, 0, 12, 2, 14, M.granite); v.box(3, 2, 1, 6, 3, 5, M.granite); v.box(4, 5, 2, 4, 4, 3, M.hinoki); v.set(6, 6, 5, M.gold); v.roof({ x: 2, z: 0, w: 8, d: 7, y: 8, rise: 3, mat: 'copper', axis: 'z' });
    for (const x of [2, 9]) v.box(x, 2, 11, 1, 9, 1, M.lacquer); v.box(1, 11, 11, 10, 1, 1, M.lacquerB); v.box(2, 9, 11, 8, 1, 1, M.lacquer); v.box(5, 2, 7, 2, 1, 2, M.toro || M.granite); v.box(1, 2, 8, 1, 3, 1, M.granite); v.set(1, 5, 8, M.lanternW); return v; }, { tag: 'hiwa' });
  // pine: leaning trunk, flat cloud-like tiers (niwaki)
  K.def('hiwa.pine', (vr, rng) => { const Hh = 34 + vr * 10, v = new Vox(32, Hh + 6, 32); v.ay = 1; const c = 16; let x = c, z = c; const lx = rng.range(-.35, .35), lz = rng.range(-.35, .35);
    const pts = []; for (let y = 0; y < Hh; y++) { x += lx + Math.sin(y / 6 + vr) * .25; z += lz; v.cyl(x, y, z, y < 4 ? 2.2 : 1.4 - y / Hh * .6, 1, y % 5 ? M.barkD : M.bark); if (y > Hh * .35 && y % 7 === 3) pts.push([x, y, z]); }
    for (const [px, py, pz] of pts) { const a = rng.range(0, 6.28), r = rng.range(4, 9); const ex = px + Math.cos(a) * r, ez = pz + Math.sin(a) * r; v.line([px, py, pz], [ex, py + 1, ez], 1, M.barkD); v.ball(ex, py + 2, ez, 4.5, 1.8, 4.5, M.leafP); }
    v.ball(x, Hh, z, 5, 2.2, 5, M.leafP); return v; }, { variants: 3, tag: 'hiwa' });
  // waterwheel with frame (wheel plane along z, axle along x); stands in the stream
  K.def('hiwa.wheel', () => { const v = new Vox(8, 22, 20); v.ay = 4; const cy = 10, cz = 10;
    for (let y = 0; y < 21; y++) for (let z = 0; z < 20; z++) { const d = Math.hypot(y - cy, z - cz + .5); for (const x of [2, 5]) { if (d > 8.2 && d < 9.4) v.set(x, y, z, M.cedarD); } if (d > 8.2 && d < 9.3 && Math.abs(Math.atan2(y - cy, z - cz + .5) * 8 / Math.PI % 1) < .15) v.box(3, y, z, 2, 1, 1, M.cedar); }
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; for (const x of [2, 5]) v.line([x, cy, cz - .5], [x, cy + Math.sin(a) * 8.6, cz - .5 + Math.cos(a) * 8.6], 1, M.beam); }
    v.box(0, cy, cz - 1, 8, 1, 1, M.iron); for (const x of [0, 7]) { v.box(x, 0, cz - 1, 1, cy, 1, M.beamL); v.box(x, 0, cz - 4, 1, 1, 7, M.beamL); }
    return v; }, { tag: 'hiwa' });
  // stone curb for the stream banks (4 m)
  K.def('hiwa.curb', () => { const v = new Vox(2, 9, 16); v.ay = 6; v.box(0, 0, 0, 2, 7, 16, stone); v.box(0, 6, 0, 2, 1, 16, M.granite); v.box(0, 7, 0, 2, 1, 16, (a, b, z) => z % 8 === 0 ? M.granite : undefined); return v; }, { tag: 'hiwa' });

  // fallback town house (machiya), used when 11-town.js has nothing that fits. v: width/depth/roof/colour mix
  K.def('hiwa.house', (vr, rng) => {
    const W = [28, 32, 36, 24, 40, 30][vr % 6], D = [36, 40, 44, 32, 44, 38][vr % 6], two = vr % 3 !== 2, ay = 3, fh = 12, Hh = two ? 25 : 13, v = new Vox(W + 6, ay + Hh + 16, D + 6), ox = 3, oz = 3;
    v.ay = ay; v.ax = ox + (W >> 1); v.az = oz + (D >> 1);
    v.box(ox, 0, oz, W, ay, D, M.granite); v.box(ox + 1, ay - 1, oz + 1, W - 2, 1, D - 2, M.floor);
    const wallM = [M.plaster, M.plasterO, M.yakisugi, M.plaster, M.mudwall, M.cedar][vr % 6];
    for (let y = ay; y < ay + Hh; y++) v.walls(ox, y, oz, W, 1, D, (a, b, z) => (a - ox) % 7 === 0 || (z - oz) % 7 === 0 || a === ox + W - 1 || z === oz + D - 1 || b === ay + fh || b === ay + Hh - 1 ? M.beam : b < ay + 3 ? M.cedarD : wallM);
    // front: lattice (koshi) and a door
    const fz = oz + D - 1, dx = ox + (W >> 1) - 3; v.box(ox + 1, ay + 1, fz, W - 2, 8, 1, (a) => (a - ox) % 7 === 0 ? M.beam : M.lattice); v.box(dx, ay, fz, 6, 9, 1, K.AIR); v.box(dx, ay, fz - 1, 6, 1, 1, M.floor);
    if (two) { v.box(ox + 1, ay + fh, oz + 1, W - 2, 1, D - 2, M.floor); v.box(ox + 2, ay + fh, oz + 3, 4, 1, 12, K.AIR); v.stairs(ox + 2, ay, oz + 15, 4, 12, 3, M.cedar, 1, true); v.box(ox + 3, ay + fh + 4, fz, W - 6, 4, 1, (a) => (a - ox) % 3 === 0 ? M.beam : M.shojiL); v.box(ox + W - 10, ay + fh + 1, oz + 4, 6, 1, 8, M.linen); }
    v.box(ox + 1, ay, oz + 1, W - 2, 1, D - 2, M.tatami); v.box(ox + 1, ay, oz + D - 10, W - 2, 1, 9, M.cobble);
    v.box(ox + 4, ay + 1, oz + 4, 3, 4, 8, M.cedarD); v.box(ox + W - 9, ay + 1, oz + 14, 4, 1, 4, M.charcoal); v.box(ox + W - 8, ay + 2, oz + 15, 2, 1, 2, M.ember); v.box(ox + W - 6, ay + 1, oz + 2, 4, 6, 2, M.cedarD);
    v.box(ox + 8, ay + 4, oz + D - 2, 1, 1, 1, M.lanternW);
    // eave over the front door (hisashi) and the main roof, ridge along the street
    if (two) v.roof({ x: ox - 2, z: oz + D - 3, w: W + 4, d: 8, y: ay + fh - 1, rise: 3, type: 'gable', axis: 'x', mat: 'kawara', curve: .2 });
    const rm = ['kawara', 'kawaraD', 'kawara', 'shingle', 'kawaraR', 'kawaraD'][vr % 6]; v.roof({ x: ox - 3, z: oz - 3, w: W + 6, d: D + 6, y: ay + Hh - 1, rise: Math.round(D * .32), type: 'gable', axis: 'x', mat: rm, curve: .35, wall: wallM, wallIn: [3, 3] });
    v.box(ox + W - 6, ay + Hh - 6, fz + 1, 4, 3, 1, M.lacquerB); v.set(ox + W - 5, ay + Hh - 5, fz + 2, M.gold);
    return v;
  }, { variants: 6, tag: 'town' });
  // kura storehouse: white plaster, black base, heavy roof
  K.def('hiwa.kura', (vr) => { const W = 24 + 4 * vr, D = 32, ay = 3, v = new Vox(W + 6, 50, D + 6), ox = 3, oz = 3; v.ay = ay;
    v.box(ox, 0, oz, W, ay, D, M.granite); for (let y = ay; y < ay + 24; y++) v.walls(ox, y, oz, W, 1, D, (a, b, z) => b < ay + 6 ? M.yakisugi : (b - ay) % 12 === 11 ? M.beam : M.plaster, 2);
    v.box(ox + 1, ay, oz + 1, W - 2, 1, D - 2, M.floor); v.box(ox + 1, ay + 12, oz + 2, W - 2, 1, D - 4, M.floor); v.box(ox + (W >> 1) - 3, ay + 1, oz + D - 2, 6, 9, 2, K.AIR); v.box(ox + (W >> 1) - 4, ay + 10, oz + D - 1, 8, 1, 2, M.plasterO);
    v.box(ox + 3, ay + 1, oz + 3, 4, 6, 4, M.cedarD); v.box(ox + 9, ay + 1, oz + 3, 3, 3, 3, M.clay); v.box(ox + 3, ay + 13, oz + 3, 3, 3, 3, M.clay); v.box(ox + 8, ay + 16, oz + D - 1, 4, 3, 1, M.iron);
    v.roof({ x: ox - 3, z: oz - 3, w: W + 6, d: D + 6, y: ay + 23, rise: 12, type: 'gable', axis: 'z', mat: 'kawaraD', curve: .25, wall: M.plaster, wallIn: [3, 3] }); return v; }, { variants: 3, tag: 'town' });
}

/* ---------------- the town plan ---------------- */
K.SITEBUILD.push(add => {
  const rng = K.rng(9071), CB = 16, occ = new Map(), RECT = []; let houses = 0;
  const cells = (b, f) => { for (let a = Math.floor(b[0] / CB); a <= Math.floor((b[2] - 1) / CB); a++) for (let c = Math.floor(b[1] / CB); c <= Math.floor((b[3] - 1) / CB); c++) if (f(a * 4096 + c)) return true; return false; };
  const hit = b => cells(b, k => { const l = occ.get(k); if (l) for (const o of l) if (b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]) return true; return false; });
  const mark = b => { RECT.push(b); cells(b, k => { let l = occ.get(k); if (!l) occ.set(k, l = []); l.push(b); return false; }); };
  // put a prefab so its footprint's min corner is at voxel (x0,z0); y in metres
  const put = (n, v, r, x0, z0, y, o = {}) => { if (!K.DEFS[n]) return null; const pv = K.prefab(n, v), a = K.turnAnchor(pv, r), W = r & 1 ? pv.sz : pv.sx, D = r & 1 ? pv.sx : pv.sz, b = [x0, z0, x0 + W, z0 + D];
    if (o.check !== false && hit(b)) return null; if (o.mark !== false) mark(b); return add(n, (x0 + a[0]) / 4, (z0 + a[1]) / 4, { r, v, y, pad: o.pad ?? false, tag: o.tag }); };
  // sides: t runs along the side, s outwards (voxels). prefab front faces the lake.
  const SIDES = [{ k: 'N', r: 0 }, { k: 'S', r: 2 }, { k: 'E', r: 3 }, { k: 'W', r: 1 }];
  const toW = (sd, t0, s0, wt, ds) => sd.k === 'N' ? [t0, -(s0 + ds)] : sd.k === 'S' ? [t0, s0] : sd.k === 'E' ? [s0, t0] : [-(s0 + ds), t0];
  const putS = (sd, n, v, t0, s0, y, o) => { if (!K.DEFS[n]) return null; const pv = K.prefab(n, v); const [x0, z0] = toW(sd, t0, s0, pv.sx, pv.sz); return put(n, v, sd.r, x0, z0, y, o); };
  const sOut = (R, t) => Math.cbrt(Math.max(0, R * R * R - Math.abs(t) ** 3));   // voxels
  const LV = i => 66 + 5 * i, RV = i => (96 + 20 * i) * 4;     // terrace i: level (m), inner radius (voxels)
  const stream = (sd, t, pad = 0) => (sd.k === 'N' && Math.abs(t) < 36 + pad) || (sd.k === 'S' && Math.abs(t) < 40 + pad);
  const STAIRT = { N: -64, S: 64, E: 0, W: 0 }, ALLEYS = [-220, -120, 120, 220];
  const gateCut = (sd, i, t0, t1) => i === 6 && ((sd.k === 'S' && t1 > 260 && t0 < 316) || (sd.k === 'N' && t1 > -284 && t0 < -228));

  // ---- island: tower, hall, lanterns, pines, quays ----
  put('hiwa.tower', 0, 0, -44, -44, 67, { pad: false });
  put('hiwa.hall', 0, 0, -34, -104, 67);
  for (const [x, z] of [[-20, -20], [12, -20], [-20, 12], [12, 12]]) put('hiwa.toro', 1, 0, x * 4, z * 4, 67);
  for (let i = -3; i <= 3; i++) if (i) { put('hiwa.toro', 0, 0, i * 28 - 3, 84, 67); put('hiwa.toro', 0, 0, 84, i * 28 - 3, 67); put('hiwa.toro', 0, 0, -91, i * 28 - 3, 67); }
  for (const [x, z, v] of [[-21, -21, 2], [21, -21, 1], [-21, 21, 0], [21, 21, 2], [-21, -10, 0], [21, 10, 1]]) put('hiwa.pine', v, 0, x * 4 - 16, z * 4 - 16, 67);
  for (const [x, z, n, v] of [[-16, 20, 'hiwa.stall', 0], [-12, 20, 'hiwa.stall', 2], [12, 20, 'hiwa.stall', 1], [16, 21, 'hiwa.bench', 0], [-16, -14, 'hiwa.bench', 0], [14, -16, 'hiwa.well', 0], [-24, 4, 'hiwa.planter', 0], [24, -4, 'hiwa.planter', 1]]) put(n, v, 0, x * 4, z * 4, 67);
  for (const x of [-60, -30, 18, 48]) { put('hiwa.quay', 0, 0, x, 104, 67); put('hiwa.boat', x & 1, 0, x + 13, 112, 64, { check: false }); }
  // causeways east and west
  for (let k = 0; k < 9; k++) { const v = k === 0 ? 2 : k % 2; put('hiwa.causeway', v, 2, -108 - 32 * (k + 1), -10, 66, { check: false }); put('hiwa.causeway', v, 0, 108 + 32 * k, -10, 66, { check: false }); }
  // floating lanterns
  for (let i = 0; i < 70; i++) { const a = rng.range(0, 6.283), rr = rng.range(40, 88); const x = Math.cos(a) * rr, z = Math.sin(a) * rr; if (Math.abs(z) < 7 || Math.max(Math.abs(x), Math.abs(z)) < 36) continue; add('hiwa.flantern', x, z, { y: 64, pad: false }); }

  // ---- terrace walls, stairs, alleys ----
  const stairAt = (sd, i, t) => Math.abs(t - STAIRT[sd.k]) < 18 || (i < 6 && ALLEYS.some(a => Math.abs(t - a) < 8));
  for (let i = -1; i < 6; i++) { // wall between terrace i and i+1 (i=-1: the lake edge)
    const R = RV(i + 1), yLow = i < 0 ? 61 : LV(i), d = R / Math.cbrt(2);
    for (const sd of SIDES) for (let t = -Math.floor(d); t < d;) {
      const sl = (t * t) / (sOut(R, t) ** 2 + 1), L = sl * 16 < 2.5 ? 16 : sl * 8 < 3 ? 8 : 4, li = L === 16 ? 0 : L === 8 ? 1 : 2;
      if (stream(sd, t + L / 2, 4) || (i < 0 && (sd.k === 'E' || sd.k === 'W') && Math.abs(t + L / 2) < 20)) { t += L; continue; }
      const s = Math.round(sOut(R, t + L / 2)), st = i >= 0 && stairAt(sd, i, t + L / 2) ? 2 : i >= 3 ? 1 : 0;
      putS(sd, 'hiwa.wall', li * 3 + st, t, s - 3, yLow, { check: false, mark: false }); t += L;
    }
    if (i < 0) continue;
    for (const sd of SIDES) {
      const t = STAIRT[sd.k], s = Math.round(sOut(R, t)); putS(sd, 'hiwa.stair', 0, t - 15, s - 40, LV(i));
      for (const a of ALLEYS) { const s2 = Math.round(sOut(R, a + 4)); if (!stream(sd, a, 8)) putS(sd, 'hiwa.stair', 1, a - 4 + (a < 0 ? 0 : 0), s2 - 20, LV(i)); }
    }
  }
  // ---- stream (north) and gorge (south) crossings, waterwheels, curbs ----
  for (let i = 0; i < 7; i++) { const sN = RV(i) + 10; const sd = SIDES[0];
    putS(sd, 'hiwa.footbr', 0, -36, sN, LV(i), { check: false });
    for (let s = RV(i) + 26; s < RV(i) + 76; s += 16) { putS(sd, 'hiwa.curb', 0, -30, s, LV(i) - 1.5, { mark: false }); putS(sd, 'hiwa.curb', 0, 28, s, LV(i) - 1.5, { mark: false }); }
    if (i % 2 === 1) putS(sd, 'hiwa.wheel', 0, 22, RV(i) + 50, LV(i) - 1.2, { check: false });
    putS(SIDES[1], 'hiwa.arch', i, -48, RV(i) + 6, 62.5, { check: false });
  }
  // ---- rim gates ----
  put('hiwa.gate', 0, 3, 920 - 22, -38, K.landH(232, 0), { pad: 1.5 });
  put('hiwa.gate', 0, 1, -920 - 22, -38, K.landH(-232, 0), { pad: 1.5 });
  put('hiwa.gate', 0, 2, 288 - 38, 920 - 22, K.landH(72, 232), { pad: 1.5 });
  put('hiwa.gate', 0, 0, -256 - 38, -920 - 22, K.landH(-64, -232), { pad: 1.5 });

  // ---- houses along the terraces ----
  const pool = { all: [], market: [], inn: [], craft: [], quiet: [], kura: [], brew: [] };
  for (const n in K.DEFS) { if (!n.startsWith('town.')) continue; for (let v = 0; v < K.DEFS[n].variants; v++) { let pv; try { pv = K.prefab(n, v); } catch (e) { continue; } if (pv.sx < 16 || pv.sz < 16 || pv.sz > 56 || pv.sx > 110) continue;
    const e = { n, v, w: pv.sx, d: pv.sz }; pool.all.push(e); for (const [k, re] of [['market', /shop|store|market|merchant|stall|ya$/], ['inn', /inn|ryokan|theat|tea|bath|restaur|izaka/], ['craft', /craft|smith|work|potter|dye|carp|weav|kiln/], ['quiet', /house|villa|resid|machiya|samurai|garden/], ['kura', /kura|store|ware/], ['brew', /brew|sake|mill/]]) if (re.test(n)) pool[k].push(e); } }
  for (let v = 0; v < 6; v++) { const pv = K.prefab('hiwa.house', v), e = { n: 'hiwa.house', v, w: pv.sx, d: pv.sz }; if (pool.all.length < 4) pool.all.push(e); pool.quiet.push(e); }
  for (let v = 0; v < 3; v++) { const pv = K.prefab('hiwa.kura', v); pool.kura.push({ n: 'hiwa.kura', v, w: pv.sx, d: pv.sz }); }
  const district = (sd, i, t) => sd.k === 'E' && i === 2 ? 'market' : sd.k === 'W' && (i === 2 || i === 3) ? 'craft' : i <= 1 ? 'inn' : i >= 5 ? 'quiet' : sd.k === 'N' && i <= 2 && Math.abs(t) < 140 ? 'brew' : 'all';
  const pick = (dist) => { const l = pool[dist] && pool[dist].length && rng() < .75 ? pool[dist] : pool.all; return l[Math.floor(rng() * l.length)]; };
  // corners first: a small square with a shrine or kura, a pine and a well
  for (let i = 0; i < 7; i++) for (const sd of [SIDES[0], SIDES[1]]) { const Ri = RV(i), yb = LV(i), dg = Math.round((Ri + 40) / Math.cbrt(2) * .98);
    for (const sg of [-1, 1]) { const cx = sg * dg, cz = (sd.k === 'N' ? -1 : 1) * dg;
      if (i % 2) put('hiwa.hokora', 0, sd.r, cx - 6, cz - 7, yb); else { const k = pool.kura[i % pool.kura.length]; if (put(k.n, k.v, sd.r, cx - 15, cz - 19, yb)) houses++; }
      put('hiwa.pine', i % 3, 0, cx - 16 + sg * 30, cz - 16, yb); put('hiwa.toro', 1, 0, cx - 3 - sg * 22, cz - 3, yb); put('hiwa.well', 0, 0, cx + 16 * sg, cz + 18 * (sd.k === 'N' ? 1 : -1), yb); } }
  const small = pool.all.slice().sort((a, b) => a.d - b.d || a.w - b.w).slice(0, 8);
  for (let i = 0; i < 7; i++) for (const sd of SIDES) {
    const Ri = RV(i), Ro = RV(i + 1), tmax = Math.floor((Ri + 40) / Math.cbrt(2)), yb = LV(i); let t = -tmax, run = 0;
    while (t < tmax) {
      const dist = district(sd, i, t); let e = pick(dist), placed = false;
      for (let tries = 0; tries < 4 + small.length && !placed; tries++) {
        if (tries >= 4) e = small[tries - 4]; else if (tries) e = pick(tries > 2 ? 'all' : dist); const t1 = t + e.w;
        if (t1 > tmax || stream(sd, t, 14) || stream(sd, t1, 14) || (t < 0 && t1 > 0 && stream(sd, 0, 14)) || gateCut(sd, i, t, t1)) continue;
        const back = Math.floor(Math.min(sOut(Ro, t), sOut(Ro, t1))) - 4, front = Math.ceil(Math.max(sOut(Ri, t), sOut(Ri, t1))) + 26;
        if (back - front < e.d) continue; const s0 = back - e.d;
        if (putS(sd, e.n, e.v, t, s0, yb)) { placed = true; houses++; t = t1 + 1 + Math.floor(rng() * 4); if (++run >= 5 + Math.floor(rng() * 3)) { t += 12; run = 0; } }
      }
      if (!placed) t += 4;
    }
    // street lanterns and props along the street
    for (let tt = -tmax; tt < tmax; tt += 12) { const sIn = Math.ceil(sOut(Ri, tt)) + 3, k = Math.round((tt + tmax) / 12) % 8;
      if (stream(sd, tt, 6) || Math.abs(tt - STAIRT[sd.k]) < 22) continue;
      if (k === 0 || k === 4) putS(sd, 'hiwa.slamp', (i + k) & 1, tt, sIn, yb);
      else if (k === 2) putS(sd, 'hiwa.lstring', (i + tt) & 1, tt, sIn, yb);
      else if (dist2(sd, i) === 'market' && k !== 6) putS(sd, 'hiwa.stall', (tt >> 2) & 3, tt, sIn, yb);
      else if (k === 6) putS(sd, ['hiwa.bench', 'hiwa.planter', 'hiwa.cart', 'hiwa.well', 'hiwa.laundry'][(i * 3 + tt / 12 & 7) % 5 | 0], (tt >> 3) & 1, tt, sIn, yb);
    }
  }
  function dist2(sd, i) { return sd.k === 'E' && i === 2 ? 'market' : ''; }
  // quays with boats on the lake shore of terrace 0
  for (const sd of SIDES) for (const t of [-200, -110, 110, 200]) { const s = Math.round(sOut(RV(0), t)); if (putS(sd, 'hiwa.quay', 0, t, s - 26, 66)) putS(sd, 'hiwa.boat', t & 1, t + 13, s - 22, 64, { check: false }); }
  K.HIWA = { houses, rects: RECT.length };
});
