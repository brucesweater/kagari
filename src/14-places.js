'use strict';
/* 14-places.js - Cloudfall Temple (temple.*) and Funatsu Harbour (harbor.*). DOM-free, deterministic.
   Temple: waterfall off the cliff at z -662, five-storey pagoda, main hall, two-storey gate, bell tower, sutra store,
   monks' quarters, drum bridge, moss garden, cliff stair gallery, lookout hall on posts beside the top of the fall.
   Harbour: quays, piers, storehouses, fish market, boat houses, ship yard, nets, lantern tower, office, taverns,
   houses, cranes, kitamae cargo ships, fishing boats, rowing boats, long bridge over the river. */
{
  const M = K.M;
  K.defMat('fish', { c: '#8d97a0', c2: '#c9d2d8', pat: 'metal', rough: .3, spec: .8, hard: .5, snd: 'cloth', mass: .5 });
  K.defMat('basket', { c: '#a5844f', c2: '#7c5f35', pat: 'thatch', hard: .6, burn: 1, snd: 'wood', mass: .2 });
  K.defMat('net', { c: '#5e5a4c', c2: '#2f2c25', pat: 'shoji', hard: .3, burn: 1, snd: 'cloth', mass: .1 });
  K.defMat('sail', { c: '#e9e1cc', c2: '#cfc5aa', pat: 'cloth', hard: .4, burn: 1, snd: 'cloth', mass: .1 });
  K.defMat('foam', { c: '#e8f4f4', c2: '#ffffff', pat: 'water', rough: .3, spec: .6, hard: 99, snd: 'water', mass: 1, liquid: true });
  K.defMat('hullB', { c: '#2b2420', c2: '#3a302a', pat: 'plankH', rough: .5, hard: 2, burn: .5, snd: 'wood', mass: .55 });

  /* remove anything that does not reach the ground through touching cells (last safety net; v._pruned counts them) */
  const prune = v => { if (globalThis.KAGARI_NOPRUNE) return v; const { sx, sy, sz, d } = v, lay = sx * sz, seen = new Uint8Array(d.length), q = new Int32Array(d.length), ok = m => m && m !== 255; let h = 0, e = 0;
    for (let i = 0; i < lay * Math.max(1, v.ay); i++) if (ok(d[i])) { seen[i] = 1; q[e++] = i; }
    while (h < e) { const i = q[h++], x = i % sx, z = ((i / sx) | 0) % sz, y = (i / lay) | 0; if (x > 0 && !seen[i - 1] && ok(d[i - 1])) { seen[i - 1] = 1; q[e++] = i - 1; } if (x < sx - 1 && !seen[i + 1] && ok(d[i + 1])) { seen[i + 1] = 1; q[e++] = i + 1; } if (z > 0 && !seen[i - sx] && ok(d[i - sx])) { seen[i - sx] = 1; q[e++] = i - sx; } if (z < sz - 1 && !seen[i + sx] && ok(d[i + sx])) { seen[i + sx] = 1; q[e++] = i + sx; } if (y > 0 && !seen[i - lay] && ok(d[i - lay])) { seen[i - lay] = 1; q[e++] = i - lay; } if (y < sy - 1 && !seen[i + lay] && ok(d[i + lay])) { seen[i + lay] = 1; q[e++] = i + lay; } }
    let n = 0; for (let i = 0; i < d.length; i++) if (ok(d[i]) && !seen[i]) { d[i] = 0; n++; } v._pruned = n; return v; };
  const def = (name, fn, o) => K.def(name, (vr, R) => prune(fn(vr, R)), o);
  const mk = (w, h, d, ay = 3) => { const v = new K.Vox(w, h, d); v.ay = ay; return v; };
  const AIR = K.AIR;
  /* one timber storey: perimeter posts on a bay grid, lower boards, plaster above, window bands, beam on top */
  const storey = (v, o) => {
    const { x, y, z, w, d, h } = o, bay = o.bay || 7, P = o.post ?? M.cedarD, W = o.wall ?? M.plaster, L = o.low ?? M.cedar, lowH = o.lowH ?? 3, win = o.win ?? M.shoji, wy = o.winY ?? 4, wh = o.winH ?? 3, B = o.beam ?? M.beam;
    if (o.air !== false) v.carve(x + 1, y, z + 1, w - 2, h, d - 2);
    if (o.floor) v.box(x, y - 1, z, w, 1, d, o.floor);
    const cell = (a, c, along, len, side) => {
      const post = along % bay === 0 || along === len - 1, bi = Math.floor(along / bay), wb = o.winBay ? o.winBay(side, bi) : bi % 2 === 1;
      for (let b = 0; b < h; b++) { let m;
        if (post) m = P; else if (b === h - 1) m = B; else if (b < lowH) m = L; else if (wb && b >= wy && b < wy + wh && along % bay !== 1 && along % bay !== bay - 1) m = side === 's' && o.winS ? o.winS : win; else m = W;
        if (m !== undefined) v.set(a, y + b, c, m); }
    };
    for (let a = 0; a < w; a++) { cell(x + a, z, a, w, 'n'); cell(x + a, z + d - 1, a, w, 's'); }
    for (let c = 1; c < d - 1; c++) { cell(x, z + c, c, d, 'w'); cell(x + w - 1, z + c, c, d, 'e'); }
    for (const dr of o.doors || []) door(v, dr.side, x, y, z, w, d, dr.at, dr.w || 6, dr.h || 9, dr.m);
  };
  /* door opening; side 's' = front (high z). at = offset along the side (centre when undefined) */
  const door = (v, side, x, y, z, w, d, at, dw, dh, m) => {
    const len = side === 's' || side === 'n' ? w : d; at = at ?? Math.floor((len - dw) / 2);
    for (let i = 0; i < dw; i++) for (let b = 0; b < dh; b++) { const [a, c] = side === 's' ? [x + at + i, z + d - 1] : side === 'n' ? [x + at + i, z] : side === 'w' ? [x, z + at + i] : [x + w - 1, z + at + i]; v.set(a, y + b, c, m ?? AIR); }
    for (let i = -1; i <= dw; i++) { const [a, c] = side === 's' ? [x + at + i, z + d - 1] : side === 'n' ? [x + at + i, z] : side === 'w' ? [x, z + at + i] : [x + w - 1, z + at + i]; v.set(a, y + dh, c, M.beam); }
  };
  /* stone base platform: rows 0..top-1, edge course, optional front steps */
  const plinth = (v, x, z, w, d, top, m = M.granite, cap = M.graniteD) => { v.box(x, 0, z, w, top, d, m); v.box(x, top - 1, z, w, 1, 1, cap); v.box(x, top - 1, z + d - 1, w, 1, 1, cap); v.box(x, top - 1, z, 1, 1, d, cap); v.box(x + w - 1, top - 1, z, 1, 1, d, cap); };
  const steps = (v, x, y0, z, w, n, m = M.granite) => { for (let s = 0; s < n; s++) v.box(x, y0, z + s, w, n - s, 1, m); };   // climbs towards -z, from z (front) to z+n-1
  const lamp = (v, x, y, z, m = M.lanternW) => { const e = b => !v.get(x, b, z) || v.get(x, b, z) === AIR; let t = y; while (t < y + 14 && t < v.sy && e(t)) t++; if (t >= y + 14 || t >= v.sy) return; v.box(x, y - 2, z, 1, 2, 1, m); for (let b = y; b < t; b++) v.set(x, b, z, M.rope); };   // hanging lantern, rope up to the first solid cell (skipped when nothing is above)   // hanging lantern, rope up to the first solid cell
  /* fill the gap between a wall-top rectangle and the roof above it (frieze boards) */
  const fillUp = (v, x, y, z, w, d, m = M.plaster, max = 30) => { const col = (a, c) => { let t = -1; for (let b = y; b < y + max; b++) if (v.get(a, b, c) && v.get(a, b, c) !== AIR) { t = b; break; } if (t > y) for (let b = y; b < t; b++) v.set(a, b, c, m); }; for (let a = x; a < x + w; a++) { col(a, z); col(a, z + d - 1); } for (let c = z + 1; c < z + d - 1; c++) { col(x, c); col(x + w - 1, c); } };
  const stoneLantern = (v, x, y, z) => { v.box(x - 1, y, z - 1, 3, 1, 3, M.granite); v.box(x, y + 1, z, 1, 3, 1, M.granite); v.box(x - 1, y + 4, z - 1, 3, 1, 3, M.granite); v.set(x, y + 5, z, M.lanternW); v.box(x - 1, y + 6, z - 1, 3, 1, 3, M.graniteD); v.set(x, y + 7, z, M.granite); };
  const pot = (v, x, y, z, m = M.clay) => { v.box(x, y, z, 2, 2, 2, m); };
  const futon = (v, x, y, z, m = M.indigo) => { v.box(x, y, z, 3, 1, 7, M.linen); v.box(x, y + 1, z + 2, 3, 1, 5, m); };
  /* a gilded seated keeper holding a flame bowl. s = scale (1 = about 1.6 m seated incl. pedestal) */
  const keeper = (v, cx, y, cz, s = 1) => {
    const G = M.gold, r = n => Math.max(1, Math.round(n * s));
    v.box(cx - r(4), y, cz - r(3), 2 * r(4) + 1, r(2), 2 * r(3) + 1, M.lacquerB);                 // pedestal
    v.box(cx - r(4) + 1, y + r(2), cz - r(3) + 1, 2 * r(4) - 1, 1, 2 * r(3) - 1, M.gold);
    const y0 = y + r(2) + 1;
    v.ball(cx, y0 + r(1), cz, r(4), r(1.6), r(3), G);                                               // crossed legs and robe skirt
    v.ball(cx, y0 + r(4), cz, r(2.6), r(3.4), r(2), G);                                             // body
    v.ball(cx, y0 + r(8.3), cz, r(1.5), r(1.8), r(1.5), G);                                         // head
    v.ball(cx, y0 + r(10.2), cz, r(.8), r(.8), r(.8), G);                                           // top knot
    v.line([cx - r(2.6), y0 + r(6), cz], [cx - r(1), y0 + r(4), cz + r(2.2)], Math.max(.5, .9 * s), G);   // arms to the bowl
    v.line([cx + r(2.6), y0 + r(6), cz], [cx + r(1), y0 + r(4), cz + r(2.2)], Math.max(.5, .9 * s), G);
    v.box(cx - r(1.5), y0 + r(4), cz + r(2), 2 * r(1.5) + 1, r(1), r(1.5) + 1, M.bronze);           // flame bowl
    v.box(cx - r(.7), y0 + r(4) + r(1), cz + r(2), 2 * r(.7) + 1, r(1.4), r(1.2) + 1, M.fire);
    // flame-shaped halo behind
    for (let a = -r(5); a <= r(5); a++) for (let b = 0; b <= r(12); b++) { const t = b / r(12), hw = Math.max(1, r(5) * Math.sin(Math.PI * Math.min(1, .15 + t)) * (1 - .3 * t)); const e = Math.abs(a); if (e <= hw) v.set(cx + a, y0 + b, cz - r(3) - 1, e > hw - 1.2 ? M.bronze : M.gold); }
  };

  /* ================================================================ TEMPLE ================================================================ */
  // the cliff face below the lip carries no hanging river water: the fall prefab draws it
  K.shape(-140, -671, -80, -650, (x, z, o) => { if (o.w > o.h && o.w > 108.2 && o.w < 187.5) o.w = o.h < 108 ? 108 : -999; });
  // a rock spur under the lookout hall, so its posts reach stone
  K.shape(-146, -676, -116, -650, (x, z, o) => {
    const kx = K.smooth(-146, -140, x) * K.smooth(-116, -121, x); if (kx <= 0) return;
    const sp = 189.5 - Math.max(0, z + 670.5) * (4.2 + .8 * K.noise2(x / 5, z / 5)); if (sp > o.h) { o.h = K.lerp(o.h, sp, kx); if (kx > .3) { o.top = M.mossrock; o.sub = M.cliff; o.w = -999; } }
  });

  /* ---------------- the waterfall ---------------- */
  const FX = -110, FZ = -662, FY = 108;              // placement (metres)
  def('temple.falls', () => {
    K.initLand();
    const SX = 120, SY = 360, SZ = 128, v = mk(SX, SY, SZ, 20); v.ax = 60; v.az = 64;
    const wx = a => FX + (a - v.ax) / 4, wz = c => FZ + (c - v.az) / 4, wy = b => FY + (b - v.ay) / 4, cy = ym => Math.round((ym - FY) * 4) + v.ay;
    const G = new Float32Array(SX * SZ); for (let c = 0; c < SZ; c++) for (let a = 0; a < SX; a++) G[a + SX * c] = K.landH(wx(a) + .125, wz(c) + .125);
    let lipZ = 0; for (let c = SZ - 1; c >= 0; c--) if (G[60 + SX * c] > 150) { lipZ = c + 1; break; }
    const face = (a, ym) => { for (let c = SZ - 1; c >= 0; c--) if (G[a + SX * c] >= ym) return c; return lipZ - 1; };
    // hidden backbone of cliff stone just inside the face: ledges and lip stones hold on to it
    for (let b = cy(108); b <= cy(189); b++) { const ym = wy(b); for (let a = 0; a < SX; a++) { if (Math.abs(wx(a) - FX) > 14) continue; const fc = face(a, ym); for (let c = Math.max(0, fc - 6); c <= fc; c++) if (G[a + SX * c] >= ym + .25) v.set(a, b, c, M.cliff); } }
    const ledges = [168, 147, 129];                  // heights (m) where the fall hits a rock step
    const ledgeFront = []; let prev = lipZ;
    // ledges: mossrock shelves, each a little further out
    for (const [i, ly] of ledges.entries()) {
      const b = cy(ly); let front = 0;
      for (let a = 0; a < SX; a++) { const xm = wx(a) - FX; const hw = 9.5 + 2 * K.noise2(i * 3.1, a / 9); if (Math.abs(xm) > hw) continue;
        const fc = face(a, wy(b)), out = Math.round(9 + 4 * K.noise2(a / 7, i * 5.3) + (hw - Math.abs(xm)) * .6);
        const thick = Math.round(5 + 3 * K.noise2(a / 5, i));
        for (let c = Math.max(0, fc - 6); c <= Math.min(SZ - 1, Math.max(fc, prev) + out); c++) for (let k = 0; k < thick; k++) { const edge = c - Math.max(fc, prev) - out; if (edge > -2 && k < 2) continue; v.set(a, b - k, c, K.h3(a, b - k, c, 7) < .25 ? M.rock : M.mossrock); }
        if (Math.abs(xm) < 6) front = Math.max(front, Math.max(fc, prev) + out); }
      ledgeFront.push(front); prev = front - 3;
    }
    // the falling sheet, section by section
    for (let b = cy(108.5); b <= cy(188.6); b++) {
      const ym = wy(b), sec = ledges.findIndex(l => ym > l), base = sec <= 0 ? lipZ : ledgeFront[sec - 1] - 2;
      const drop = (sec <= 0 ? 188.6 : ledges[sec - 1]) - ym, hw = 5.2 + .9 * K.noise2(ym / 7, 2.2) + (ym < 120 ? (120 - ym) * .18 : 0) + (ym > 184 ? -.6 : 0);
      for (let a = 0; a < SX; a++) { const xm = wx(a) - FX; if (Math.abs(xm) > hw) continue;
        const edge = hw - Math.abs(xm), fc = face(a, ym), z0 = Math.max(fc + 1, base + Math.round(Math.sqrt(Math.max(0, drop)) * 1.1)), th = 2 + (edge > 1.5 ? 2 : 0) + (K.h3(a, b, 0, 3) < .3 ? 1 : 0);
        for (let k = 0; k < th; k++) v.set(a, b, z0 + k, k === th - 1 && K.h3(a, b, k, 5) < .35 ? M.foam : M.fall);
        if (fc + 1 < z0) for (let c = fc + 1; c < z0 && c < fc + 3; c++) v.set(a, b, c, M.mossrock);   // wet rock behind keeps the sheet joined
      }
    }
    // splash and foam on each ledge
    ledges.forEach((ly, i) => { const b = cy(ly) + 1, f = ledgeFront[i]; for (let a = 0; a < SX; a++) { const xm = wx(a) - FX; if (Math.abs(xm) > 8) continue; for (let c = f - 12; c <= f; c++) { const n = K.h3(a, 0, c, 11 + i); if (n < .55 && v.get(a, b - 1, c)) { v.set(a, b, c, M.foam); if (n < .22) v.set(a, b + 1, c, M.foam); } } } });
    // the lip: wet boulders either side of the outflow
    for (const [xm, r] of [[-8.5, 2.6], [7.8, 2.2], [-6.5, 1.4], [6, 1.5]]) { const a = Math.round(xm * 4) + v.ax, c = lipZ - 6, b = cy(188.3); v.ball(a, b, c, r * 4, r * 3, r * 4, (x, y, z) => K.h3(x, y, z, 2) < .3 ? M.moss : M.mossrock); for (let e = -2; e <= 2; e++) for (let f = -2; f <= 2; f++) for (let y = Math.round(b - r * 3) - 1; y > 0 && !v.get(a + e, y, c + f); y--) v.set(a + e, y, c + f, M.cliff); }
    // plunge pool: foam rings and wet boulders
    const pc = face(60, 109) + 22;
    for (let c = 0; c < SZ; c++) for (let a = 0; a < SX; a++) { const dx = (a - 60) / 4, dz = (c - pc) / 4, r = Math.hypot(dx, dz * 1.3); if (r > 14) continue; if (G[a + SX * c] > 108.2) continue;
      const n = K.noise2(a / 6, c / 6) * .5 + .5, k = 1 - r / 14; if (n < k * 1.15) { v.set(a, cy(108), c, M.foam); if (n < k * .6) v.set(a, cy(108) + 1, c, M.foam); } }
    const R = K.rng(4401);
    for (let i = 0; i < 16; i++) { const ang = R.range(-Math.PI, Math.PI), d = R.range(8, 20), a = Math.round(60 + Math.cos(ang) * d * 4), c = Math.round(pc + Math.sin(ang) * d * 3), rr = R.range(1, 2.6) * 4; if (c < 0 || c >= SZ || a < 0 || a >= SX) continue;
      const gy = cy(Math.min(G[a + SX * c], 108)) ; v.ball(a, gy + rr * .3, c, rr, rr * .7, rr * .9, (x, y, z) => y > gy + rr * .55 && K.h3(x, y, z, 6) < .5 ? M.moss : K.h3(x, 0, z, 8) < .4 ? M.basalt : M.mossrock); v.box(a - 2, 0, c - 2, 4, gy, 4, M.rock); }
    // everything low stands on the pool bed: fill each column under its lowest cell (water above the bed, stone below)
    const top = cy(111);
    for (let c = 0; c < SZ; c++) for (let a = 0; a < SX; a++) { let b0 = -1; for (let b = 0; b < top; b++) if (v.get(a, b, c)) { b0 = b; break; } if (b0 <= 0) continue; const g = G[a + SX * c];
      for (let b = 0; b < b0; b++) { const ym = wy(b); v.set(a, b, c, ym < g - .25 ? M.rock : ym < 108 ? M.water : M.fall); } }
    return v;
  }, { use: 'landmark' });

  /* ---------------- five-storey pagoda ---------------- */
  def('temple.pagoda', () => {
    const S = 63, v = mk(S, 175, S, 3), C = 31;
    // two-tier stone podium with steps on four sides
    plinth(v, 1, 1, S - 2, S - 2, 5, M.granite); plinth(v, 5, 5, S - 10, S - 10, 8, M.granite);
    for (const r of [0, 1, 2, 3]) { const st = new K.Vox(9, 8, 8); for (let s = 0; s < 5; s++) st.box(0, 3, s + 3, 9, 5 - s, 1, M.graniteD); for (let s = 0; s < 3; s++) st.box(0, 0, s, 9, 3 - s + 0, 1, M.granite); v.blit(st, C - 4, 0, 0, 0); }
    // steps: front and back
    for (let s = 0; s < 5; s++) { v.box(C - 4, 0, S - 1 - s, 9, 5 + 3 - s, 1, M.graniteD); v.box(C - 4, 0, s, 9, 5 + 3 - s, 1, M.graniteD); v.box(s, 0, C - 4, 1, 5 + 3 - s, 9, M.graniteD); v.box(S - 1 - s, 0, C - 4, 1, 5 + 3 - s, 9, M.graniteD); }
    const BW = [27, 23, 21, 19, 15], BH = [15, 11, 10, 10, 10], OV = [15, 13, 12, 11, 10];
    let y = 8;
    v.box(C - 1, 0, C - 1, 3, 1, 3, M.granite);
    for (let i = 0; i < 5; i++) {
      const w = BW[i], x0 = C - (w - 1) / 2, h = BH[i], pp = [0, Math.round((w - 1) / 3), Math.round(2 * (w - 1) / 3), w - 1];
      // floor
      v.box(x0, y - 1, x0, w, 1, w, M.floor);
      // walls: red posts, white plaster, green-brown lattice windows, central doors
      for (let b = 0; b < h; b++) for (let k = 0; k < w; k++) for (const [a, c, side] of [[x0 + k, x0, 0], [x0 + k, x0 + w - 1, 0], [x0, x0 + k, 1], [x0 + w - 1, x0 + k, 1]]) {
        const post = pp.includes(k), mid = k > pp[1] && k < pp[2], sideBay = !post && !mid;
        let m = post ? M.lacquer : b === h - 1 || b === 0 ? M.lacquer : mid ? (i === 0 ? (b < h - 3 && k > pp[1] + 1 && k < pp[2] - 1 ? AIR : M.lacquer) : (b > 2 && b < h - 3 && k > pp[1] + 1 && k < pp[2] - 1 ? M.lattice : M.lacquer)) : (b > h - 4 ? M.plaster : (i === 0 && b > 3 && b < 9 && k % 2 ? M.lattice : M.plaster));
        if (b === h - 3 && sideBay) m = M.lacquer;
        v.set(a, y + b, c, m);
      }
      // white bracket wall and stepped bracket sets under the eave
      const yt = y + h;
      for (let k = 0; k < w; k++) for (let b = 0; b < 4; b++) { v.set(x0 + k, yt + b, x0, M.plaster); v.set(x0 + k, yt + b, x0 + w - 1, M.plaster); v.set(x0, yt + b, x0 + k, M.plaster); v.set(x0 + w - 1, yt + b, x0 + k, M.plaster); }
      for (let b = 0; b < 4; b++) { const out = 2 + b * 3; for (const k of pp) for (const [ox, oz, ex, ez] of [[x0 + k, x0, 0, -1], [x0 + k, x0 + w - 1, 0, 1], [x0, x0 + k, -1, 0], [x0 + w - 1, x0 + k, 1, 0]]) for (let t = 1; t <= out; t++) { const m = t === out ? M.beamL : b === 3 ? M.beam : M.lacquer; v.set(ox + ex * t, yt + b, oz + ez * t, m); }
        // diagonal corner arms
        for (const [cx, cz, sx, sz] of [[x0, x0, -1, -1], [x0 + w - 1, x0, 1, -1], [x0, x0 + w - 1, -1, 1], [x0 + w - 1, x0 + w - 1, 1, 1]]) for (let t = 1; t <= out; t++) { v.set(cx + sx * t, yt + b, cz + sz * (t - 1), M.lacquer); v.set(cx + sx * t, yt + b, cz + sz * t, t === out ? M.beamL : M.lacquer); } }
      // roof ring
      const ov = OV[i], rw = w + 2 * ov, rx = C - (rw - 1) / 2, last = i === 4, wn = last ? 0 : BW[i + 1], cut = last ? 1e9 : ov + (w - wn) / 2 + 1;
      const H = v.roof({ x: rx, z: rx, w: rw, d: rw, y: yt + 4, rise: last ? 26 : Math.round(rw * .26), type: 'hip', axis: 'x', mat: 'kawara', curve: .45, lift: 4, thick: 2, cut, under: M.beamL });
      // ceiling with a ladder hole, central pillar continues
      if (!last) {
        const xn = C - (wn - 1) / 2; let yn = 0; for (let k = 0; k < wn; k++) yn = Math.max(yn, H(xn - 1, C), H(xn + k, xn - 1));
        yn = Math.max(yn + 1, yt + 6);
        v.box(x0 + 1, yn - 1, x0 + 1, w - 2, 1, w - 2, M.floor); v.carve(x0 + 2, yn - 1, x0 + 2, 3, 1, 3);
        for (let b = y; b < yn; b += 2) v.set(x0 + 3, b, x0 + 1, M.beamL);        // ladder rungs on the north wall
        v.box(x0 + 2, y, x0 + 1, 1, yn - y, 1, M.beam); v.box(x0 + 4, y, x0 + 1, 1, yn - y, 1, M.beam);
        // walls fill up to the next floor so the inside stays closed
        for (let b = yt + 4; b < yn; b++) for (let k = 0; k < w; k++) { for (const [a, c] of [[x0 + k, x0], [x0 + k, x0 + w - 1], [x0, x0 + k], [x0 + w - 1, x0 + k]]) if (!v.get(a, b, c)) v.set(a, b, c, M.plaster); }
        // balcony with red rail around the next storey
        if (i < 4) { const xb = xn - 3, wb = wn + 6; for (let a = xb; a < xb + wb; a++) for (let c = xb; c < xb + wb; c++) { const inside = a >= xn && a < xn + wn && c >= xn && c < xn + wn; if (inside) continue; v.set(a, yn - 1, c, M.floor); const ring = a === xb || c === xb || a === xb + wb - 1 || c === xb + wb - 1; if (ring) { v.set(a, yn + 2, c, M.lacquer); if ((a - xb) % 3 === 0 || (c - xb) % 3 === 0 && (a === xb || a === xb + wb - 1)) { v.set(a, yn, c, M.lacquer); v.set(a, yn + 1, c, M.lacquer); } } } }
        y = yn;
      } else {
        // finial: base, bowl, nine rings, water flame, jewel
        let t = 0; for (let k = 0; k < 40; k++) if (H(C, C) >= 0) { t = H(C, C); break; }
        let fy = t + 1; v.box(C - 3, fy, C - 3, 7, 3, 7, M.bronze); v.box(C - 2, fy + 3, C - 2, 5, 1, 5, M.bronze); fy += 4;
        v.ball(C, fy, C, 3, 2, 3, M.bronze); fy += 2;
        v.box(C, fy, C, 1, 30, 1, M.bronze);
        for (let r = 0; r < 9; r++) v.tube(C, fy + 1 + r * 2, C, 3.2 - r * .12, 1, M.bronze, 1.2);
        for (let r = 0; r < 9; r++) for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let q = 1; q <= 3; q++) v.set(C + a * q, fy + 1 + r * 2, C + c * q, M.bronze);
        fy += 20;
        for (let b = 0; b < 6; b++) { const hw = Math.round(3 * Math.sin(Math.PI * (b + 1) / 7)); for (let a = -hw; a <= hw; a++) { const m = Math.abs(a) === hw || (a + b) % 3 === 0 ? M.goldseam : M.gold; v.set(C + a, fy + b, C, m); v.set(C, fy + b, C + a, m); } }
        fy += 6; v.ball(C, fy + 1, C, 1.5, 1.5, 1.5, M.gold); v.box(C, fy + 3, C, 1, 3, 1, M.gold);
      }
      // centre pillar through the storey
      v.box(C - 1, y - (i ? 0 : y), C - 1, 2, 0, 2, M.cedarD);
    }
    v.box(C, 1, C, 2, y - 1, 2, M.cedarD);
    // ground floor shrine: four small gilded figures around the pillar, lanterns
    keeper(v, C, 8, C + 5, .5); lamp(v, C - 6, 20, C - 6, M.lanternR);
    for (const [a, c] of [[C - 9, C + 9], [C + 9, C + 9], [C - 9, C - 9], [C + 9, C - 9]]) lamp(v, a, 21, c, M.lanternW);
    // stone lanterns at the podium corners
    for (const a of [3, S - 4]) for (const c of [3, S - 4]) stoneLantern(v, a, 5, c);
    return v;
  }, { use: 'landmark' });

  /* ---------------- main hall ---------------- */
  def('temple.hall', () => {
    const w = 77, d = 57, ver = 9, eav = 16, SX = w + 2 * (ver + eav), SZ = d + 2 * (ver + eav) + 10, v = mk(SX, 110, SZ, 3);
    const x0 = ver + eav, z0 = ver + eav, fy = 3 + 6;           // floor level (raised 1.5 m on a stone base)
    plinth(v, x0 - ver - 3, z0 - ver - 3, w + 2 * ver + 6, d + 2 * ver + 6, 4, M.granite);
    // verandah on short posts
    v.box(x0 - ver, fy - 1, z0 - ver, w + 2 * ver, 1, d + 2 * ver, M.floor);
    for (let a = x0 - ver; a < x0 + w + ver; a += 7) for (const c of [z0 - ver, z0 + d + ver - 1]) v.box(a, 4, c, 1, fy - 5, 1, M.beam);
    for (let c = z0 - ver; c < z0 + d + ver; c += 7) for (const a of [x0 - ver, x0 + w + ver - 1]) v.box(a, 4, c, 1, fy - 5, 1, M.beam);
    // rail around the verandah (gap at the front steps)
    const ry = fy, rx0 = x0 - ver, rx1 = x0 + w + ver - 1, rz0 = z0 - ver, rz1 = z0 + d + ver - 1;
    v.rail(rx0, rz0, rx1, rz0, ry, M.lacquerB, 4, 7, M.beamL); v.rail(rx0, rz0, rx0, rz1, ry, M.lacquerB, 4, 7, M.beamL); v.rail(rx1, rz0, rx1, rz1, ry, M.lacquerB, 4, 7, M.beamL);
    v.rail(rx0, rz1, x0 + 20, rz1, ry, M.lacquerB, 4, 7, M.beamL); v.rail(x0 + w - 21, rz1, rx1, rz1, ry, M.lacquerB, 4, 7, M.beamL);
    // wide front steps
    for (let s = 0; s < 9; s++) v.box(x0 + 21, 0, rz1 + 1 + s, w - 42, fy - 1 - s, 1, s < 5 ? M.floor : M.granite);
    // walls: 11 bays front, front bays all lattice doors, sides plaster + windows
    const H = 22;
    storey(v, { x: x0, y: fy, z: z0, w, d, h: H, bay: 7, post: M.lacquer, wall: M.plaster, low: M.cedarV, lowH: 4, win: M.lattice, winY: 6, winH: 9, beam: M.lacquer,
      winBay: (s, bi) => s === 's' ? true : s === 'n' ? bi === 5 : bi % 2 === 1 });
    for (const at of [22, 29, 36, 43, 50]) door(v, 's', x0, fy, z0, w, d, at + 1, 6, 15);
    // inner posts and ceiling
    for (let a = x0 + 14; a < x0 + w - 7; a += 14) for (const c of [z0 + 14, z0 + d - 15]) v.box(a, fy, c, 2, H, 2, M.lacquer);
    v.box(x0 + 1, fy + H - 1, z0 + 1, w - 2, 1, d - 2, M.hinoki);
    for (let a = x0 + 1; a < x0 + w - 1; a += 4) v.box(a, fy + H - 2, z0 + 1, 1, 1, d - 2, M.beamL);
    // floor: boards, tatami in the outer worship room
    v.box(x0 + 1, fy - 1, z0 + 1, w - 2, 1, d - 2, M.floor); v.box(x0 + 8, fy - 1, z0 + d - 20, w - 16, 1, 16, M.tatami);
    // altar dais with the gilded keeper, offerings, candles and hanging lanterns
    const ac = x0 + (w >> 1);
    v.box(ac - 18, fy, z0 + 3, 37, 4, 18, M.lacquerB); v.box(ac - 18, fy + 4, z0 + 3, 37, 1, 18, M.gold); v.box(ac - 16, fy, z0 + 21, 33, 2, 2, M.lacquerB);
    keeper(v, ac, fy + 5, z0 + 12, 1.15);
    for (const s of [-1, 1]) { v.box(ac + s * 13, fy + 5, z0 + 16, 1, 4, 1, M.bronze); v.set(ac + s * 13, fy + 9, z0 + 16, M.fire); v.box(ac + s * 9, fy + 5, z0 + 19, 2, 1, 2, M.bronze); v.set(ac + s * 9, fy + 6, z0 + 19, M.persimmon); }
    for (const a of [ac - 21, ac + 21, ac - 7, ac + 7]) lamp(v, a, fy + H - 3, z0 + d - 18, M.lanternW);
    for (const a of [x0 - ver + 1, x0 + w + ver - 2]) lamp(v, a, fy + H - 2, z0 + d + ver - 1, M.lanternR);
    // big hip-and-gable roof
    const rH = v.roof({ x: 1, z: 1, w: SX - 2, d: SZ - 12, y: fy + H + 1, rise: 36, type: 'irimoya', axis: 'x', mat: 'kawara', curve: .55, lift: 5, thick: 2, wall: M.plaster, g: 22, under: M.beam });
    // eave posts carry the roof edge at the verandah
    for (let a = x0 - ver; a <= x0 + w + ver - 1; a += 14) for (const c of [z0 - ver, z0 + d + ver - 1]) { let b = fy; while (b < fy + H + 14 && !v.get(a, b, c)) v.set(a, b++, c, M.lacquer); }
    for (let c = z0 - ver; c <= z0 + d + ver - 1; c += 14) for (const a of [x0 - ver, x0 + w + ver - 1]) { let b = fy; while (b < fy + H + 14 && !v.get(a, b, c)) v.set(a, b++, c, M.lacquer); }
    // gilded crest discs on the gable
    for (const a of [x0 - ver + 9, x0 + w + ver - 10]) { const t = rH(a, SZ >> 1); if (t > 0) v.box(a + (a < SX / 2 ? -1 : 1), t - 14, (SZ >> 1) - 6 - 1, 1, 3, 3, M.gold); }
    void rH; return v;
  }, { use: 'landmark' });

  /* ---------------- two-storey gate ---------------- */
  def('temple.gate', () => {
    const w = 47, d = 23, SX = w + 30, SZ = d + 30, v = mk(SX, 90, SZ, 3), x0 = 15, z0 = 15, y = 5;
    plinth(v, x0 - 4, z0 - 4, w + 8, d + 8, y, M.granite);
    for (let s = 0; s < 4; s++) { v.box(x0 + 14, 0, z0 + d + 4 + s, 19, y - 1 - s, 1, M.granite); v.box(x0 + 14, 0, z0 - 5 - s, 19, y - 1 - s, 1, M.granite); }
    // posts: 4 x 3 grid of red pillars
    const px = [0, 15, 31, 46], pz = [0, 11, 22];
    for (const a of px) for (const c of pz) v.box(x0 + a, y, z0 + c, 2, 24, 2, M.lacquer);
    // side bays: guardian niches with lattice front; wall on the sides
    for (const a of [0, 31]) { v.box(x0 + a + 1, y + 1, z0 + 11, 15, 20, 1, M.plaster); v.box(x0 + a + 1, y, z0 + 11, 15, 1, 1, M.lacquer); for (const c of [z0, z0 + d - 1]) for (let k = 1; k < 15; k++) for (let b = 0; b < 21; b++) v.set(x0 + a + k, y + b, c, b < 3 ? M.lacquer : b > 17 ? M.plaster : k % 2 ? M.lattice : M.lacquer); }
    for (const a of [x0, x0 + w]) for (let c = 1; c < d; c++) v.box(a, y, z0 + c, 1, 21, 1, c === 11 ? M.lacquer : M.plaster);
    // guardian figures (simple standing keepers in the niches)
    for (const a of [x0 + 8, x0 + 39]) { v.box(a - 2, y, z0 + 4, 5, 2, 5, M.rock); v.box(a - 1, y + 2, z0 + 5, 3, 7, 3, M.crimson); v.ball(a, y + 10, z0 + 6, 1.4, 1.6, 1.4, M.bronze); v.box(a - 3, y + 6, z0 + 6, 7, 2, 1, M.crimson); }
    // tie beams and first roof (skirt)
    v.box(x0, y + 21, z0, w + 2, 3, 2, M.lacquer); v.box(x0, y + 21, z0 + d - 1, w + 2, 3, 2, M.lacquer); v.box(x0, y + 21, z0, 2, 3, d + 1, M.lacquer); v.box(x0 + w, y + 21, z0, 2, 3, d + 1, M.lacquer);
    for (let b = 0; b < 3; b++) for (let a = 0; a <= w + 1; a += 3) for (const [c, e] of [[z0 - 1, -1], [z0 + d + 1, 1]]) for (let t = 0; t <= b * 2 + 1; t++) v.set(x0 + a, y + 21 + b, c + e * t, b === 2 ? M.beamL : M.lacquer);
    v.roof({ x: x0 - 11, z: z0 - 11, w: w + 24, d: d + 24, y: y + 24, rise: 18, type: 'hip', axis: 'x', mat: 'kawara', curve: .4, lift: 3, cut: 13, under: M.beamL });
    // upper storey: floor, balcony with rail, lattice front
    const y2 = y + 32, w2 = w - 8, x2 = x0 + 4;
    v.box(x0 - 2, y + 24, z0 - 2, w + 6, 1, d + 5, M.floor); v.carve(x0 + 2, y + 24, z0 + 2, 5, 1, 5);
    for (let a = x0 - 2; a < x0 + w + 4; a++) for (const c of [z0 - 2, z0 + d + 2]) { v.set(a, y + 27, c, M.lacquer); if ((a - x0) % 4 === 0) v.box(a, y + 25, c, 1, 2, 1, M.lacquer); }
    for (let c = z0 - 2; c < z0 + d + 3; c++) for (const a of [x0 - 2, x0 + w + 3]) { v.set(a, y + 27, c, M.lacquer); if ((c - z0) % 4 === 0) v.box(a, y + 25, c, 1, 2, 1, M.lacquer); }
    storey(v, { x: x2, y: y + 25, z: z0 + 2, w: w2, d: d - 3, h: 15, bay: 13, post: M.lacquer, wall: M.plaster, low: M.lacquer, lowH: 2, win: M.lattice, winY: 3, winH: 8, beam: M.lacquer, winBay: () => true, doors: [{ side: 's', w: 5, h: 10 }] });
    keeper(v, x2 + (w2 >> 1), y + 25, z0 + 9, .7);
    lamp(v, x2 + 6, y + 37, z0 + 10); lamp(v, x2 + w2 - 7, y + 37, z0 + 10);
    // stair inside the east side bay up to the hole
    v.carve(x0 + 2, y + 24, z0 + 12, 4, 1, 3); for (const a of [x0 + 2, x0 + 5]) v.box(a, y, z0 + 12, 1, 24, 1, M.beam); for (let b = y + 1; b < y + 24; b += 2) v.box(x0 + 3, b, z0 + 12, 2, 1, 1, M.beamL);
    // top brackets and roof
    const yt = y + 40; for (let b = 0; b < 3; b++) for (let a = 0; a < w2; a += 3) for (const [c, e] of [[z0 + 2, -1], [z0 + d - 2, 1]]) for (let t = 0; t <= b * 2 + 1; t++) v.set(x2 + a, yt + b, c + e * t, b === 2 ? M.beamL : M.lacquer);
    v.roof({ x: x2 - 12, z: z0 - 10, w: w2 + 24, d: d + 18, y: yt + 3, rise: 22, type: 'irimoya', axis: 'x', mat: 'kawara', curve: .45, lift: 4, wall: M.lacquer, g: 12, under: M.beamL });
    // lanterns at the passage
    lamp(v, x0 + 23, y + 20, z0 + 3, M.lanternR); lamp(v, x0 + 23, y + 20, z0 + d - 3, M.lanternR);
    return v;
  }, { use: 'landmark' });

  /* ---------------- bell tower ---------------- */
  def('temple.belltower', (vr) => {
    const v = mk(45, 70, 45, 3), C = 22, y = 3;
    // stone base with flared timber skirt
    v.box(8, 0, 8, 29, y + 6, 29, M.ishigaki); v.box(8, y + 5, 8, 29, 1, 29, M.graniteD);
    for (let s = 0; s < 6; s++) v.box(C - 3, 0, 37 + s, 7, y + 5 - s, 1, M.granite);
    const top = y + 6;
    v.box(10, top, 10, 25, 1, 25, M.floor);
    for (const a of [12, 31]) for (const c of [12, 31]) v.box(a, top, c, 2, 22, 2, M.cedarD);
    for (const [a, c] of [[12, 12], [31, 12], [12, 31], [31, 31]]) v.box(a, top, c, 2, 2, 2, M.granite);
    // tie beams
    for (const b of [top + 8, top + 20]) { v.box(12, b, 12, 21, 2, 1, M.beam); v.box(12, b, 32, 21, 2, 1, M.beam); v.box(12, b, 12, 1, 2, 21, M.beam); v.box(32, b, 12, 1, 2, 21, M.beam); }
    v.box(12, top + 20, C, 21, 2, 1, M.beamL);
    v.rail(10, 10, 34, 10, top, M.cedarD, 3, 6); v.rail(10, 34, 34, 34, top, M.cedarD, 3, 6); v.rail(10, 10, 10, 34, top, M.cedarD, 3, 6); v.rail(34, 10, 34, 34, top, M.cedarD, 3, 6);
    v.carve(C - 2, top, 34, 5, 3, 1); for (let s = 0; s < 3; s++) v.set(C + s - 1, top + 2, 34, AIR);
    // the great bell: 2 m tall, bronze, lugs on top, striking boss, iron hanger
    const by = top + 19; v.box(C, by - 1, C, 1, 2, 1, M.iron); v.box(C - 1, by - 2, C, 3, 1, 1, M.bronze);
    for (let b = 0; b < 9; b++) { const r = 2.8 + (b < 2 ? b * .4 : 0) + (b > 6 ? (b - 6) * .25 : 0); v.tube(C, by - 3 - b, C, r, 1, b === 0 || b === 4 || b === 8 ? M.rust : M.bronze, 1.3); }
    v.cyl(C, by - 3, C, 2.6, 1, M.bronze);
    for (let s = -1; s <= 1; s++) v.set(C + s, by - 9, C + 3, M.rust);
    // striking log on ropes
    v.box(C + 4, by - 8, C + 6, 1, 1, 1, M.rope); v.line([C + 4, by - 9, C + 6], [C + 13, by - 9, C + 6], .5, M.cedar); for (const a of [C + 5, C + 11]) v.box(a, by - 8, C + 6, 1, 10, 1, M.rope);
    v.box(C + 5, by + 1, C + 6, 7, 1, 1, M.beam); v.box(C + 11, by + 1, C, 1, 1, 7, M.beam);
    // roof
    v.roof({ x: 2, z: 2, w: 41, d: 41, y: top + 22, rise: 22, type: 'irimoya', axis: 'x', mat: vr ? 'copper' : 'kawara', curve: .5, lift: 4, wall: M.plaster, g: 10, under: M.beamL });
    lamp(v, 14, top + 19, 11, M.lanternR);
    return v;
  }, { variants: 1 });

  /* ---------------- sutra store (raised log storehouse) ---------------- */
  def('temple.sutra', () => {
    const v = mk(46, 60, 40, 3), x0 = 9, z0 = 8, w = 28, d = 22, y = 3;
    plinth(v, x0 - 2, z0 - 2, w + 4, d + 4, y, M.granite);
    for (let a = 0; a < w; a += 9) for (let c = 0; c < d; c += 7) v.box(x0 + Math.min(a, w - 2), y, z0 + Math.min(c, d - 2), 2, 9, 2, M.cedarD);
    for (const [a, c] of [[0, 0], [w - 2, 0], [0, d - 2], [w - 2, d - 2]]) v.box(x0 + a, y, z0 + c, 2, 9, 2, M.cedarD);
    const fy = y + 10; v.box(x0 - 1, fy - 1, z0 - 1, w + 2, 1, d + 2, M.floor);
    // log walls: alternating stacked timbers
    for (let b = 0; b < 16; b++) for (let k = 0; k < w; k++) for (const c of [z0, z0 + d - 1]) v.set(x0 + k, fy + b, c, b % 2 ? M.cedarD : M.barkD);
    for (let b = 0; b < 16; b++) for (let k = 0; k < d; k++) for (const a of [x0, x0 + w - 1]) v.set(a, fy + b, z0 + k, b % 2 ? M.barkD : M.cedarD);
    v.carve(x0 + 1, fy, z0 + 1, w - 2, 15, d - 2); v.box(x0 + 1, fy + 15, z0 + 1, w - 2, 1, d - 2, M.cedar);
    door(v, 's', x0, fy, z0, w, d, undefined, 5, 9);
    // shelves of scroll boxes
    for (let b = 0; b < 3; b++) for (const c of [z0 + 1, z0 + d - 4]) { v.box(x0 + 2, fy + 1 + b * 4, c, w - 4, 1, 3, M.cedar); for (let a = x0 + 2; a < x0 + w - 2; a += 2) if (K.h2(a, b * 7 + c) < .7) v.box(a, fy + 2 + b * 4, c, 1, 2, 2, K.h2(a, c, b) < .5 ? M.lacquerB : M.indigo); }
    for (let b = 0; b < 3; b++) for (const c of [z0 + 1]) v.box(x0 + 2, fy + b * 4, c, 1, 4, 3, M.cedar);
    v.box(x0 + (w >> 1), fy + 13, z0 + 10, 1, 1, 1, M.lanternW);
    v.box(x0 + (w >> 1), fy + 14, z0 + 10, 1, 1, 1, M.rope);
    // stair to the door
    v.stairs(x0 + 11, y, z0 + d + 10, 6, 10, 3, M.cedar, 1, true);
    v.roof({ x: x0 - 7, z: z0 - 7, w: w + 14, d: d + 14, y: fy + 16, rise: 15, type: 'hip', axis: 'x', mat: 'kawaraD', curve: .45, lift: 2, under: M.beam });
    fillUp(v, x0, fy + 16, z0, w, d, M.cedarD);
    return v;
  });

  /* ---------------- monks' quarters with kitchen ---------------- */
  def('temple.quarters', () => {
    const w = 84, d = 44, v = mk(w + 16, 72, d + 18, 3), x0 = 8, z0 = 8, y = 6;
    plinth(v, x0 - 2, z0 - 2, w + 4, d + 4, y - 1, M.granite);
    // kitchen with earthen floor at the east end (x0+56..), raised rooms to the west
    storey(v, { x: x0, y, z: z0, w, d, h: 14, bay: 7, post: M.cedarD, wall: M.plaster, low: M.cedarD, lowH: 4, win: M.shoji, winY: 5, winH: 5,
      doors: [{ side: 's', at: 63, w: 7, h: 10 }, { side: 's', at: 14, w: 6, h: 9 }] });
    v.box(x0 + 1, y - 1, z0 + 1, 56, 1, d - 2, M.floor); v.box(x0 + 57, y - 1, z0 + 1, w - 58, 1, d - 2, M.dirt);
    // rooms: tatami, sliding walls (shoji), futons, low desks
    for (const [a, c] of [[1, 1], [15, 1], [29, 1], [1, 22], [29, 22], [43, 1]]) { v.box(x0 + a, y - 1, z0 + c, 14, 1, 21, M.tatami); }
    for (const a of [14, 28, 42]) for (let c = 1; c < d - 1; c++) for (let b = 0; b < 13; b++) if (!(c > 20 && c < 26 && b < 9)) v.set(x0 + a, y + b, z0 + c, b > 9 ? M.plaster : M.shoji);
    v.box(x0 + 1, y, z0 + 21, 56, 13, 1, M.shoji); for (const a of [6, 20, 34, 48]) v.carve(x0 + a, y, z0 + 21, 4, 9, 1);
    v.box(x0 + 56, y, z0 + 1, 1, 13, d - 2, M.cedarV); v.carve(x0 + 56, y, z0 + 26, 1, 9, 5);
    futon(v, x0 + 3, y, z0 + 3); futon(v, x0 + 8, y, z0 + 3, M.crimson); futon(v, x0 + 17, y, z0 + 3); futon(v, x0 + 31, y, z0 + 4, M.persimmon);
    v.box(x0 + 5, y, z0 + 30, 5, 2, 3, M.lacquerB); v.box(x0 + 33, y, z0 + 30, 5, 2, 3, M.lacquerB); v.box(x0 + 46, y, z0 + 2, 8, 8, 3, M.cedar);
    for (const [a, c] of [[7, 10], [21, 10], [35, 10], [7, 32], [35, 32], [49, 10]]) lamp(v, x0 + a, y + 12, z0 + c, M.lanternW);
    // kitchen: clay stoves with fire, iron pots, water jars, shelves, sink
    const kx = x0 + 60; v.box(kx, y, z0 + 2, 18, 4, 5, M.clay); for (const a of [2, 8, 14]) { v.carve(kx + a, y + 1, z0 + 6, 3, 2, 1); v.box(kx + a, y + 1, z0 + 4, 3, 1, 2, M.ember); v.set(kx + a + 1, y + 2, z0 + 4, M.fire); v.box(kx + a, y + 4, z0 + 3, 3, 2, 3, M.iron); }
    v.box(kx + 6, y + 4, z0 + 2, 1, 9, 1, M.clay);
    pot(v, kx + 2, y, z0 + 30, M.clay); pot(v, kx + 6, y, z0 + 30, M.clay); pot(v, kx + 2, y, z0 + 34, M.rust);
    v.box(kx + 14, y, z0 + 26, 6, 3, 10, M.cedar); v.box(kx + 15, y + 3, z0 + 27, 4, 1, 3, M.water);
    for (let b = 0; b < 2; b++) v.box(kx + 21, y + 5 + b * 3, z0 + 10, 2, 1, 14, M.cedar);
    lamp(v, kx + 10, y + 12, z0 + 20, M.lanternW);
    // roof: big gable, smoke outlet over the kitchen
    v.box(x0, y + 14, z0, w, 1, d, M.beam);
    v.roof({ x: x0 - 5, z: z0 - 6, w: w + 10, d: d + 12, y: y + 15, rise: 22, type: 'irimoya', axis: 'x', mat: 'kawara', curve: .4, lift: 2, wall: M.plaster, g: 10, under: M.beam });
    v.box(kx + 6, y + 15, z0 + d / 2 - 2, 1, 28, 1, M.clay);
    // front lanterns
    lamp(v, x0 + 66, y + 13, z0 + d, M.lanternR);
    return v;
  });

  /* ---------------- drum bridge ---------------- */
  def('temple.bridge', () => {
    const L = 148, Wd = 12, v = mk(L, 52, Wd + 4, 20), z0 = 2, rise = 22, half = (L - 1) / 2;
    const dy = a => Math.round(rise * (1 - ((a - half) / half) ** 2));
    for (let a = 0; a < L; a++) { const y = v.ay + dy(a); v.box(a, y - 1, z0, 1, 1, Wd, M.lacquer); v.box(a, y - 2, z0, 1, 1, Wd, M.beam);
      if (a % 4 === 0) v.box(a, y - 1, z0, 1, 1, Wd, M.cedar);
      const yn = v.ay + dy(Math.min(L - 1, a + 1)), lo = Math.min(y, yn), hi = Math.max(y, yn); for (const c of [z0 - 1, z0 + Wd]) { v.box(a, lo - 1, c, 1, hi - lo + 1, 1, M.lacquer); v.box(a, lo + 3, c, 1, hi - lo + 1, 1, M.lacquer); if (a % 6 === 0) v.box(a, y, c, 1, 3, 1, M.lacquer); } }
    for (const a of [0, 6, L - 7, L - 1]) for (const c of [z0 - 1, z0 + Wd]) { const y = v.ay + dy(a); v.box(a, y, c, 1, 5, 1, M.lacquer); v.set(a, y + 5, c, M.bronze); v.set(a, y + 6, c, M.goldseam); }
    // pier bents in the river down to the bottom of the model
    for (const a of [26, 50, 74, 98, 122]) { const y = v.ay + dy(a) - 2; for (const c of [z0, z0 + 4, z0 + 7, z0 + Wd - 1]) v.box(a, 0, c, 2, y, 1, M.lacquer); v.box(a, y - 3, z0 - 1, 2, 1, Wd + 2, M.beam); v.box(a, 6, z0 - 1, 2, 1, Wd + 2, M.beam); }
    // stone abutments
    v.box(0, 0, z0 - 1, 8, v.ay, Wd + 2, M.ishigaki); v.box(L - 8, 0, z0 - 1, 8, v.ay, Wd + 2, M.ishigaki);
    return v;
  });

  /* ---------------- moss garden: raked gravel, moss islands, stepping stones ---------------- */
  def('temple.garden', (vr, R) => {
    const W = 88, D = 60, v = mk(W, 20, D, 2);
    v.box(0, 0, 0, W, 2, D, M.dirt);
    for (let c = 0; c < D; c++) for (let a = 0; a < W; a++) { const n = K.noise2(a / 14 + vr, c / 14), moss = n > .15 || a < 4 || c < 4 || a >= W - 4 || c >= D - 4; v.set(a, 1, c, moss ? M.moss : M.rake); }
    // moss mounds and rock groups (three-stone settings)
    for (let i = 0; i < 6; i++) { const a = R.int(10, W - 10), c = R.int(8, D - 8); v.ball(a, 1, c, R.range(5, 9), R.range(1.5, 3), R.range(4, 7), M.moss); }
    for (let i = 0; i < 4; i++) { const a = R.int(12, W - 12), c = R.int(10, D - 10); for (const [da, dc, r, h] of [[0, 0, 3, 6], [4, 2, 2, 3.5], [-3, 3, 1.6, 2.5]]) { v.ball(a + da, 2, c + dc, r, h, r * .9, (x, y, z) => K.h3(x, y, z, i) < .25 ? M.moss : M.mossrock); v.box(a + da, 1, c + dc, 1, 1, 1, M.mossrock); } }
    // stepping stones on a winding line
    for (let t = 0; t < 26; t++) { const a = Math.round(6 + t * (W - 12) / 25), c = Math.round(D / 2 + 10 * Math.sin(t * .55 + vr)); v.box(a - 1, 1, c - 1, 3, 2, 3, M.granite); v.set(a + 1, 2, c + 1, 0); }
    // stone lanterns and a water basin
    stoneLantern(v, 8, 2, 8); stoneLantern(v, W - 10, 2, D - 9);
    v.box(W - 22, 2, 8, 4, 3, 4, M.granite); v.box(W - 21, 4, 9, 2, 1, 2, M.water); v.line([W - 24, 6, 10], [W - 20, 5, 10], .5, M.bamboo); v.box(W - 25, 2, 10, 1, 5, 1, M.bamboo);
    // low bamboo fence
    for (let a = 0; a < W; a++) for (const c of [0, D - 1]) { v.set(a, 2, c, M.bamboo); if (a % 4 === 0) v.set(a, 3, c, M.bamboo); v.set(a, 4, c, M.bamboo); }
    for (let c = 0; c < D; c++) for (const a of [0, W - 1]) { v.set(a, 2, c, M.bamboo); if (c % 4 === 0) v.set(a, 3, c, M.bamboo); v.set(a, 4, c, M.bamboo); }
    v.carve(W / 2 - 3, 2, D - 1, 6, 3, 1); v.carve(W / 2 - 3, 2, 0, 6, 3, 1);
    return v;
  }, { variants: 2 });

  /* ---------------- cliff stairs with a covered gallery (switchbacks on posts) ---------------- */
  const ST = { run: 64, land: 12, lane: 11, flights: 5 };
  def('temple.stair', () => {
    const { run, land, lane, flights } = ST, LX = run + 2 * land, rise = run, SY = flights * rise + 26, back = 64, SZ = 2 * lane + back + 2, v = mk(LX, SY, SZ, 2);
    const zA = back, zB = back + lane;             // lane A (north, odd flights going +x) and lane B (south, even flights going -x)
    const roofOver = (x0, z0, len, yAt, wz = lane) => {     // copper gallery roof following the stairs; yAt(i) = floor y at i
      for (let i = -1; i <= len; i++) { const yb = yAt(Math.max(0, Math.min(len - 1, i))) + 10; for (let k = -1; k <= wz; k++) { const t = Math.min(k + 1, wz - k), hgt = Math.min(3, t >> 1); v.set(x0 + i, yb + hgt, z0 + k, (k + 1) % 4 === 0 && t > 2 ? M.ridge : M.copperX); v.set(x0 + i, yb + hgt - 1, z0 + k, M.beam); } }
    };
    let y = v.ay;
    for (let f = 0; f < flights; f++) {
      const z0 = f % 2 ? zB : zA, dir = f % 2 ? -1 : 1, xs = dir > 0 ? land : LX - land - 1;
      // flight floor, side rails and gallery posts
      for (let k = 0; k < run; k++) { const a = xs + dir * k, fy = y + k + 1; v.box(a, fy - 1, z0, 1, 1, lane, M.cedar); v.set(a, fy - 2, z0, M.beam); v.set(a, fy - 2, z0 + lane - 1, M.beam);
        v.carve(a, fy, z0, 1, 9, lane);
        for (const c of [z0, z0 + lane - 1]) { if (k % 7 === 0) v.box(a, fy, c, 1, 10, 1, M.lacquer); else v.box(a, fy + 3, c, 1, 2, 1, M.lacquer); }
        // kakezukuri posts below, down to whatever is under them
        if (k % 7 === 0) for (const c of [z0, z0 + lane - 1]) { let b = fy - 3; while (b >= 0 && !v.get(a, b, c)) { v.set(a, b, c, M.cedarD); b--; } }
      }
      roofOver(Math.min(xs, xs + dir * (run - 1)), z0, run, i => dir > 0 ? y + i + 1 : y + run - i);
      // landings at both ends of the lane pair
      const yl = y + run; const la = dir > 0 ? LX - land : 0;
      v.box(la, yl, zA, land, 1, 2 * lane, M.floor);
      for (let a = la; a < la + land; a += 5) for (const c of [zA, zA + 2 * lane - 1]) { let b = yl - 1; while (b >= 0 && !v.get(a, b, c)) { v.set(a, b, c, M.cedarD); b--; } }
      for (let a = la; a < la + land; a++) { v.set(a, yl + 4, zA + 2 * lane - 1, M.lacquer); if ((a - la) % 4 === 0) v.box(a, yl + 1, zA + 2 * lane - 1, 1, 3, 1, M.lacquer); }
      for (let a = la - 1; a <= la + land; a++) for (let c = zA - 1; c <= zA + 2 * lane; c++) { const t = Math.min(a - la + 1, la + land - a, c - zA + 1, zA + 2 * lane - c), hy = yl + 11 + Math.min(4, t >> 1); v.set(a, hy, c, M.copper); v.set(a, hy - 1, c, M.copper); }
      for (const a of [la, la + land - 1]) for (const c of [zA, zA + 2 * lane - 1]) v.box(a, yl + 1, c, 1, 10, 1, M.lacquer);
      lamp(v, la + (land >> 1), yl + 10, zA + lane, M.lanternW);
      // horizontal ties every 4 m through the post lattice
      y = yl;
    }
    v.box(0, v.ay - 1, zA, land, 1, 2 * lane, M.granite);
    // bottom landing steps out to the ground in front
    v.stairs(2, 0, zB + lane, 8, 2, 2, M.granite, 2, true);
    for (let b = 16; b < SY - 20; b += 16) for (const c of [zA, zA + lane - 1, zB, zB + lane - 1]) for (let a = 0; a + 7 < LX; a++) if (v.get(a, b, c) === M.cedarD && v.get(a + 7, b, c) === M.cedarD) for (let k = 1; k < 7; k++) if (!v.get(a + k, b, c)) v.set(a + k, b, c, M.beam);
    // covered bridge from the top landing back to the cliff top (north, -z)
    const top = y, bx = LX - land; for (let c = 0; c < zA; c++) { v.box(bx, top, c, land, 1, 1, M.floor); for (const a of [bx, bx + land - 1]) { v.set(a, top + 4, c, M.lacquer); if (c % 7 === 0) v.box(a, top + 1, c, 1, 11, 1, M.lacquer); } for (let a = bx - 1; a <= bx + land; a++) { const t = Math.min(a - bx + 1, bx + land - a), hy = top + 11 + Math.min(3, t >> 1); v.set(a, hy, c, M.copperX); v.set(a, hy - 1, c, M.copperX); } }
    for (let c = 0; c < zA; c += 14) for (const a of [bx, bx + land - 1]) { let b = top - 1; while (b >= 0 && !v.get(a, b, c)) { v.set(a, b, c, M.cedarD); b--; } }
    return v;
  }, { use: 'landmark' });

  /* ---------------- lookout hall on a post lattice beside the top of the fall ---------------- */
  const LK = { x: -128, z: -673, y: 189.75 };
  def('temple.lookout', () => {
    K.initLand();
    const SX = 76, SZ = 70, below = 132, v = mk(SX, below + 60, SZ, below); v.ax = 38; v.az = 30;
    const fy = v.ay, wx = a => LK.x + (a - v.ax) / 4, wz = c => LK.z + (c - v.az) / 4, cyw = ym => Math.round((ym - LK.y) * 4) + v.ay;
    const x0 = 14, z0 = 4, w = 48, d = 30;                 // hall
    // platform: hall floor plus a stage reaching out over the cliff (towards +z)
    const sz0 = z0, sz1 = SZ - 4;
    v.box(4, fy - 1, sz0, SX - 8, 1, sz1 - sz0, M.hinoki);
    // post lattice under the platform, each post down to the rock
    for (let a = 4; a < SX - 4; a += 7) for (let c = sz0; c < sz1; c += 7) { const g = cyw(K.landH(wx(a), wz(c))); for (let b = Math.max(0, g - 3); b < fy - 1; b++) v.box(a, b, c, 2, 1, 2, M.cedarD);
      for (let b = fy - 14; b > Math.max(0, g); b -= 14) { v.box(a, b, c, 7, 1, 1, M.beam); v.box(a, b, c, 1, 1, 7, M.beam); } }
    v.box(4, fy - 2, sz0, SX - 8, 1, sz1 - sz0, M.beam);
    // trim tie beams that hang in the air beyond the last post
    for (let b = 0; b < fy - 2; b++) for (let c = 0; c < SZ; c++) for (let a = 0; a < SX; a++) { if (v.get(a, b, c) !== M.beam) continue; if (a >= SX - 4 || c >= sz1) v.set(a, b, c, 0); }
    // rail around the stage
    for (let a = 4; a < SX - 4; a++) { v.set(a, fy + 3, sz1 - 1, M.lacquer); if (a % 4 === 0) v.box(a, fy, sz1 - 1, 1, 3, 1, M.lacquer); }
    for (let c = z0 + d; c < sz1; c++) for (const a of [4, SX - 5]) { v.set(a, fy + 3, c, M.lacquer); if (c % 4 === 0) v.box(a, fy, c, 1, 3, 1, M.lacquer); }
    v.carve(4, fy, z0 + d + 4, 1, 4, 10);
    // hall: open front of lattice doors, back wall plaster
    storey(v, { x: x0, y: fy, z: z0, w, d, h: 14, bay: 8, post: M.cedarD, wall: M.plaster, low: M.cedarV, lowH: 3, win: M.lattice, winY: 4, winH: 6, winBay: (s) => s !== 'n', doors: [{ side: 's', w: 14, h: 10 }, { side: 'w', w: 6, h: 9 }] });
    v.box(x0 + 1, fy + 13, z0 + 1, w - 2, 1, d - 2, M.hinoki);
    keeper(v, x0 + (w >> 1), fy, z0 + 7, .6);
    lamp(v, x0 + 10, fy + 12, z0 + 15, M.lanternW); lamp(v, x0 + w - 11, fy + 12, z0 + 15, M.lanternW); lamp(v, x0 + (w >> 1), fy + 10, sz1 - 2, M.lanternR); v.box(x0 + (w >> 1), fy + 11, sz1 - 2, 1, 1, 1, M.rope);
    v.box(x0 + (w >> 1), fy, sz1 - 2, 1, 11, 1, M.cedarD); v.box(x0 + (w >> 1), fy + 11, sz1 - 2, 1, 1, 1, M.beam);
    v.roof({ x: x0 - 8, z: z0 - 8, w: w + 16, d: d + 16, y: fy + 14, rise: 22, type: 'irimoya', axis: 'x', mat: 'shingle', curve: .45, lift: 4, wall: M.plaster, g: 10, under: M.beam });
    // walkway west to the stair top
    v.box(0, fy - 1, z0 + 6, 6, 1, 12, M.floor); for (let a = 0; a < 6; a++) v.box(a, fy - 3, z0 + 6, 1, 2, 1, M.beam);
    return v;
  }, { use: 'landmark' });

  K.SITEBUILD.push(add => {
    add('temple.falls', FX, FZ, { y: FY, pad: false });
    add('temple.pagoda', -84, -643, { r: 3, pad: 2 });
    add('temple.hall', -168, -630, { r: 0, pad: 2 });
    add('temple.gate', -168, -586, { r: 0, pad: 2 });
    add('temple.belltower', -197, -598, { r: 1, pad: 1 });
    add('temple.sutra', -139, -603, { r: 3, pad: 1 });
    add('temple.quarters', -210, -636, { r: 1, pad: 1 });
    add('temple.garden', -137, -644, { v: 0, pad: false, y: K.landH(-137, -644) });
    add('temple.bridge', -110, -620, { y: 108.5, pad: false });
    add('temple.stair', -149, -667, { y: 109.5, pad: 1 });
    add('temple.lookout', LK.x, LK.z, { y: LK.y, pad: false });
  });

  /* ================================================================ HARBOUR ================================================================ */
  /* a wooden hull along x: stern at x0, bow at x0+L-1, keel bottom at y0, centre line z = cz. o: {B beam, H depth, deck, plank, dark} */
  const hull = (v, x0, y0, cz, L, B, H, o = {}) => {
    const P = o.plank ?? M.cedarD, Dk = o.dark ?? M.hullB, info = [];
    for (let i = 0; i < L; i++) {
      const t = i / (L - 1), wf = t < .5 ? .78 + .22 * Math.sin(Math.PI * t) : Math.pow(Math.max(0, Math.cos((t - .5) / .5 * Math.PI / 2)), .8),
        bot = y0 + Math.round(t > .72 ? Math.pow((t - .72) / .28, 2) * H * .9 : t < .08 ? (.08 - t) / .08 * H * .25 : 0),
        sheer = y0 + H + Math.round(t > .75 ? Math.pow((t - .75) / .25, 2) * H * .55 : t < .15 ? (.15 - t) / .15 * H * .6 : 0), hw0 = B / 2 * wf;
      info.push([bot, sheer, hw0]);
      for (let y = bot; y <= sheer; y++) { const k = (y - bot) / Math.max(1, sheer - bot), hw = Math.max(.5, hw0 * (.72 + .28 * Math.sqrt(k)));
        for (let dz = -Math.ceil(hw); dz <= Math.ceil(hw); dz++) { const e = Math.abs(dz); if (e > hw + .2) continue; const shell = e > hw - 1.3 || y === bot || i === 0;
          if (shell) v.set(x0 + i, y, cz + dz, y === sheer ? M.beam : y < y0 + 3 ? Dk : P); }
      }
    }
    if (o.deck) for (let i = 2; i < L - 2; i++) { const [bot, sheer, hw0] = info[i], dy = Math.min(sheer - 1, y0 + H - 1); if (dy <= bot) continue; const hw = hw0 * .95; for (let dz = -Math.floor(hw) + 1; dz <= Math.floor(hw) - 1; dz++) v.set(x0 + i, dy, cz + dz, i % 6 === 0 ? M.beam : M.floor); }
    // stem post at the bow
    const [bb, bs] = info[L - 1]; v.box(x0 + L - 1, bb, cz, 1, bs - bb + 3, 1, M.beam); v.box(x0 + L - 2, bs, cz, 3, 1, 1, M.beam);
    return info;
  };
  const keelPosts = (v, x0, L, cz, info) => { for (const t of [.2, .45, .7]) { const i = Math.round(t * (L - 1)), b = info[i][0]; v.box(x0 + i, 0, cz - 1, 2, b, 2, M.barkD); } };

  // the river banks must not run on as sand bars into the harbour basin
  K.shape(-150, 884, 150, 1000, (x, z, o) => { if (o.h > 33) { o.h = 33; o.w = K.SEA; o.top = 0; } });

  /* ---------------- stone quay with steps and bollards ---------------- */
  def('harbor.quay', (vr) => {
    const L = 160, v = mk(L, 46, 16, 40), top = 40;
    for (let b = 0; b < top; b++) { const zf = 15 - Math.floor(b / 13); v.box(0, b, 0, L, 1, zf + 1, b === top - 1 ? M.granite : (b < 26 ? M.ishiD : M.ishigaki)); }
    v.box(0, top - 1, 0, L, 1, 14, M.granite);
    // steps down to the water, cut into the quay along the face
    v.carve(54, 27, 9, 15, 13, 7); v.stairs(67, 27, 9, 4, 13, 1, M.granite, 1, true);
    for (let a = 54; a <= 68; a++) v.set(a, 27, 13, M.granite);
    // bollards and iron rings
    for (let a = 8; a < L; a += 36) { if (a > 48 && a < 72) continue; v.box(a, top, 9, 3, 3, 3, M.graniteD); v.box(a, top + 3, 9, 3, 1, 3, M.granite); v.set(a + 1, top - 6, 13, M.iron); }
    if (vr === 1) stoneLantern(v, 30, top, 5);
    return v;
  }, { variants: 2 });

  /* ---------------- timber pier ---------------- */
  def('harbor.pier', (vr) => {
    const W = 24, Ln = 128, v = mk(W, 52, Ln, 40), y = 40; v.az = 8;
    for (let c = 0; c < Ln; c++) { v.box(0, y, c, W, 1, 1, c % 9 === 0 ? M.cedarD : M.cedar); v.set(0, y + 1, c, M.beam); v.set(W - 1, y + 1, c, M.beam); }
    for (let c = 10; c < Ln; c += 12) { for (const a of [0, 7, 16, W - 1]) v.box(a, 0, c, 1, y, 1, M.barkD); v.box(0, y - 1, c, W, 1, 1, M.beam); v.box(0, 22, c, W, 1, 1, M.beam);
      v.line([0, 24, c], [7, y - 2, c], .6, M.beam); v.line([W - 1, 24, c], [16, y - 2, c], .6, M.beam); }
    for (const a of [0, W - 1]) for (let c = 6; c < Ln; c += 24) v.box(a, y + 1, c, 1, 3, 1, M.barkD);
    for (let c = 0; c < Ln; c++) for (const a of [1, W - 2]) v.set(a, y - 1, c, M.beam);
    // ladder at the end and a lantern post
    for (let b = 24; b < y; b += 2) v.box(9, b, Ln - 1, 4, 1, 1, M.beamL); v.box(8, 22, Ln - 1, 1, y - 22, 1, M.beam); v.box(13, 22, Ln - 1, 1, y - 22, 1, M.beam);
    v.box(W - 3, y + 1, Ln - 3, 1, 10, 1, M.beam); v.box(W - 5, y + 10, Ln - 3, 2, 1, 1, M.beam); lamp(v, W - 5, y + 9, Ln - 3, vr ? M.lanternR : M.lanternW);
    // a few crates and a coil of rope
    v.box(3, y + 1, 30, 4, 4, 4, M.cedar); v.box(4, y + 5, 31, 3, 3, 3, M.cedarV); v.cyl(18, y + 1, 60, 2, 1, M.rope);
    return v;
  }, { variants: 2 });

  /* ---------------- stone mole with the harbour lantern tower (about 16 m) ---------------- */
  def('harbor.light', () => {
    const W = 44, Ln = 132, v = mk(W, 40 + 74, Ln, 40), y = 40; v.az = 6;
    for (let b = 0; b < y; b++) { const inset = Math.floor((y - b) / 12); v.box(inset, b, 0, W - 2 * inset, 1, Ln - inset, b === y - 1 ? M.granite : b < 26 ? M.ishiD : M.ishigaki); }
    for (let c = 4; c < Ln - 8; c += 20) for (const a of [1, W - 2]) { v.box(a, y, c, 2, 3, 2, M.graniteD); }
    // tower: tapered stone shaft on a square base, timber lantern room, hipped roof
    const C = W >> 1, tz = Ln - 22, base = 26;
    v.box(C - base / 2, y, tz - base / 2, base, 3, base, M.granite);
    for (let b = 0; b < 40; b++) { const r = Math.round(10 - b * .1); v.box(C - r, y + 3 + b, tz - r, 2 * r + 1, 1, 2 * r + 1, b % 6 === 5 ? M.graniteD : M.granite); }
    v.carve(C - 2, y + 3, tz + 6, 5, 9, 5); v.box(C - 2, y + 11, tz + 6, 5, 1, 5, M.graniteD);
    for (let b = 0; b < 36; b++) v.box(C - 1, y + 3 + b, tz - 1, 3, 1, 3, AIR);
    for (let b = 3; b < 40; b += 2) v.set(C, y + 3 + b, tz - 2, M.beamL);
    const ly = y + 43; v.box(C - 9, ly, tz - 9, 19, 1, 19, M.granite); v.box(C - 9, ly + 1, tz - 9, 19, 1, 19, M.graniteD);
    v.carve(C - 1, ly, tz - 1, 3, 2, 3);
    for (let a = -7; a <= 7; a++) for (const c of [-7, 7]) for (let b = 2; b < 13; b++) { const edge = Math.abs(a) === 7, m = edge || b === 2 || b === 12 ? M.cedarD : b < 4 ? M.cedar : M.shojiL; v.set(C + a, ly + b, tz + c, m); v.set(C + c, ly + b, tz + a, m); }
    v.box(C - 2, ly + 2, tz - 2, 5, 4, 5, M.cedar); v.box(C - 1, ly + 6, tz - 1, 3, 3, 3, M.fire);
    v.box(C - 7, ly + 13, tz - 7, 15, 1, 15, M.beam);
    v.roof({ x: C - 12, z: tz - 12, w: 25, d: 25, y: ly + 14, rise: 12, type: 'hip', axis: 'x', mat: 'copper', curve: .4, lift: 2, under: M.beam }); for (let r = 7; r >= 0; r--) fillUp(v, C - r, ly + 14, tz - r, 2 * r + 1, 2 * r + 1, M.beam, 12);
    v.box(C, ly + 26, tz, 1, 5, 1, M.bronze); v.ball(C, ly + 31, tz, 1, 1, 1, M.gold);
    for (let a = -9; a <= 9; a++) for (const c of [-9, 9]) { v.set(C + a, ly + 3, tz + c, M.iron); v.set(C + c, ly + 3, tz + a, M.iron); if (a % 3 === 0) { v.box(C + a, ly + 2, tz + c, 1, 1, 1, M.iron); v.box(C + c, ly + 2, tz + a, 1, 1, 1, M.iron); } }
    return v;
  }, { use: 'landmark' });

  /* ---------------- storehouse (kura): white plaster or black boards ---------------- */
  def('harbor.kura', (vr) => {
    const w = 36 + (vr === 2 ? 8 : 0), d = 26, v = mk(w + 10, 64, d + 12, 3), x0 = 5, z0 = 5, y = 4;
    plinth(v, x0 - 1, z0 - 1, w + 2, d + 2, y, M.granite);
    const low = vr === 1 ? M.yakisugi : M.plaster;
    for (let b = 0; b < 26; b++) for (let k = 0; k < w; k++) for (const [a, c] of [[x0 + k, z0], [x0 + k, z0 + d - 1], [x0, z0 + Math.min(k, d - 1)], [x0 + w - 1, z0 + Math.min(k, d - 1)]]) {
      let m = b < 9 ? (vr === 2 ? ((a + c + b) % 4 < 2 ? M.kawaraD : M.plaster) : low) : M.plaster; if (b === 9 || b === 25) m = vr === 1 ? M.beam : M.plasterO; v.set(a, y + b, c, m); }
    for (let b = 0; b < 26; b++) for (let k = 1; k < w - 1; k++) v.set(x0 + k, y + b, z0 + 1, M.plaster);
    v.carve(x0 + 1, y, z0 + 2, w - 2, 25, d - 3);
    v.box(x0 + 1, y - 1, z0 + 1, w - 2, 1, d - 2, M.floor); v.box(x0 + 1, y + 12, z0 + 2, w - 2, 1, d - 3, M.floor); v.carve(x0 + 3, y + 12, z0 + 3, 4, 1, 12);
    v.stairs(x0 + 3, y, z0 + 15, 4, 12, 3, M.cedar, 1, true);
    // heavy door with a plaster frame and a small canopy
    const dx = x0 + (w >> 1) - 3; v.box(dx - 2, y, z0 + d - 1, 10, 12, 2, M.plaster); v.carve(dx, y, z0 + d - 2, 6, 9, 3); v.box(dx - 1, y + 9, z0 + d, 8, 1, 2, M.beam);
    v.roof({ x: dx - 3, z: z0 + d, w: 12, d: 4, y: y + 11, rise: 2, type: 'gable', axis: 'x', mat: 'kawaraD', curve: 0, under: M.beam });
    // small barred windows upstairs
    for (const a of [x0 + 6, x0 + w - 10]) { v.carve(a, y + 16, z0 + d - 1, 4, 4, 1); for (let k = 0; k < 4; k += 2) v.box(a + k, y + 16, z0 + d - 1, 1, 4, 1, M.iron); v.box(a - 1, y + 15, z0 + d, 6, 1, 1, M.plaster); }
    // goods: barrels, rice bales, crates
    for (let i = 0; i < 6; i++) { const a = x0 + 10 + (i % 3) * 6, c = z0 + 4 + Math.floor(i / 3) * 6; v.cyl(a, y, c, 2.2, 5, M.cedar); v.cyl(a, y + 5, c, 2.2, 1, M.beam); }
    for (let i = 0; i < 5; i++) v.box(x0 + w - 12, y + 13, z0 + 3 + i * 4, 8, 3 + (i % 2) * 3, 3, M.thatch);
    lamp(v, x0 + (w >> 1), y + 10, z0 + 12, M.lanternW);
    // thick tiled roof on a plaster ridge
    v.box(x0, y + 26, z0, w, 1, d, M.plaster);
    v.roof({ x: x0 - 4, z: z0 - 4, w: w + 8, d: d + 8, y: y + 27, rise: 14, type: 'gable', axis: 'x', mat: 'kawaraD', curve: .15, wall: M.plaster, wallIn: [4, 4, 1], under: M.beam, ridgeH: 3 });
    fillUp(v, x0, y + 27, z0, w, d, M.plaster);
    // crest on the gable (an original flame-in-ring mark)
    for (const a of [x0 - 1, x0 + w]) { const cc = z0 + (d >> 1), cy0 = y + 33; for (let b = -3; b <= 3; b++) for (let c = -3; c <= 3; c++) { const r = Math.hypot(b, c); if (r > 2.2 && r < 3.4 || (Math.abs(c) < 1 && b > -2 && b < 2) || (b === -1 && Math.abs(c) === 1)) v.set(a, cy0 + b, cc + c, M.lacquerB); } }
    return v;
  }, { variants: 3 });

  /* ---------------- fish market hall ---------------- */
  def('harbor.market', () => {
    const w = 112, d = 56, v = mk(w + 20, 70, d + 22, 3), x0 = 10, z0 = 10, y = 4;
    plinth(v, x0 - 2, z0 - 2, w + 4, d + 4, y, M.flag);
    for (let a = 0; a < w; a += 14) for (const c of [0, 28, d - 2]) v.box(x0 + Math.min(a, w - 2), y, z0 + c, 2, 18, 2, M.cedarD);
    for (const c of [0, 28, d - 2]) v.box(x0 + w - 2, y, z0 + c, 2, 18, 2, M.cedarD);
    for (const c of [0, 28, d - 2]) v.box(x0, y + 18, z0 + c, w, 2, 2, M.beam);
    for (let a = 0; a < w; a += 14) v.box(x0 + Math.min(a, w - 2), y + 18, z0, 2, 2, d, M.beam);
    v.box(x0 + w - 2, y + 18, z0, 2, 2, d, M.beam);
    // back wall boards, half height, so the hall stays open to the quay
    for (let a = 0; a < w; a++) v.box(x0 + a, y, z0, 1, 8, 1, M.cedarV);
    v.roof({ x: x0 - 8, z: z0 - 10, w: w + 16, d: d + 20, y: y + 20, rise: 26, type: 'irimoya', axis: 'x', mat: 'kawara', curve: .35, lift: 2, wall: M.cedarV, g: 12, under: M.beam });
    fillUp(v, x0, y + 20, z0, w, d, M.beam, 6);
    // stalls: tables with baskets of fish, tubs, crates
    const R = K.rng(77);
    for (let r = 0; r < 2; r++) for (let s = 0; s < 6; s++) { const a = x0 + 6 + s * 17, c = z0 + 8 + r * 26;
      v.box(a, y, c, 12, 1, 6, M.cedar); for (const [e, f] of [[0, 0], [11, 0], [0, 5], [11, 5]]) v.box(a + e, y, c + f, 1, 4, 1, M.beam); v.box(a, y + 4, c, 12, 1, 6, M.cedar);
      for (let k = 0; k < 3; k++) { v.box(a + 1 + k * 4, y + 5, c + 1, 3, 2, 4, M.basket); v.box(a + 2 + k * 4, y + 6, c + 2, 1, 1, 2, R.chance(.7) ? M.fish : M.crimson); }
      v.cyl(a + 5, y, c + 9, 2, 3, M.cedar); v.cyl(a + 5, y + 2, c + 9, 1.4, 1, M.water); if (R.chance(.6)) v.box(a + 9, y, c + 8, 3, 3, 3, M.basket); }
    for (let s = 0; s < 4; s++) lamp(v, x0 + 14 + s * 28, y + 17, z0 + 28 + 1, s % 2 ? M.lanternR : M.lanternW);
    // sign board under the gable
    v.box(x0 + (w >> 1) - 8, y + 16, z0 + d - 1, 16, 4, 1, M.cedarD); v.box(x0 + (w >> 1) - 6, y + 17, z0 + d, 12, 2, 1, M.linen);
    return v;
  }, { use: 'landmark' });

  /* ---------------- boat house with living rooms above the water (funaya) ---------------- */
  def('harbor.funaya', (vr) => {
    const w = 30, d = 52, v = mk(w + 8, 40 + 44, d + 6, 40), x0 = 4, z0 = 2, y = 40, up = 13;
    const wall = vr === 1 ? M.yakisugi : M.cedarV;
    // posts to the sea bed, sloping slipway floor, side walls
    for (let c = 0; c < d; c += 8) for (const a of [0, w - 1]) v.box(x0 + a, 0, z0 + Math.min(c, d - 1), 2, y + up + 14, 2, M.cedarD);
    for (const a of [0, w - 1]) v.box(x0 + a, 0, z0 + d - 1, 2, y + up + 14, 1, M.cedarD);
    for (let c = 0; c < d; c++) { const fy = y - 1 - Math.round(Math.max(0, c - 20) * .4); v.box(x0 + 2, fy, z0 + c, w - 4, 1, 1, M.cedar); v.box(x0 + 2, Math.min(fy - 1, 26), z0 + c, 1, 1, 1, M.beam); }
    for (let c = 0; c < d; c += 8) v.box(x0, 26, z0 + c, w, 1, 1, M.beam);
    for (let c = 0; c < d; c++) for (const a of [x0, x0 + w - 1]) for (let b = y; b < y + up; b++) v.set(a, b, z0 + c, (c % 8) && b > y + 2 ? wall : M.cedarD);
    for (let k = 0; k < w; k++) for (let b = y; b < y + up; b++) v.set(x0 + k, b, z0, wall);
    // upper floor: tatami room facing the sea
    v.box(x0, y + up, z0, w, 1, d, M.beam); v.box(x0 + 1, y + up, z0 + 1, w - 2, 1, d - 2, M.floor); v.box(x0 + 2, y + up, z0 + 24, w - 4, 1, 20, M.tatami);
    storey(v, { x: x0, y: y + up + 1, z: z0, w, d, h: 12, bay: 8, post: M.cedarD, wall: vr === 2 ? M.plaster : wall, low: wall, lowH: 3, win: M.shoji, winS: M.shojiL, winY: 3, winH: 6, winBay: (s, bi) => s === 's' || bi % 2 === 0, air: true });
    // balcony over the water
    v.box(x0, y + up, z0 + d, w, 1, 3, M.cedar); v.rail(x0, z0 + d + 2, x0 + w - 1, z0 + d + 2, y + up + 1, M.cedarD, 3, 5);
    door(v, 's', x0, y + up + 1, z0, w, d, 11, 8, 9);
    // inside: stair from the boat bay, hearth, futon, chest, lantern
    v.stairs(x0 + 3, y, z0 + 2, 4, up, 2, M.cedar, 1, true); v.carve(x0 + 3, y + up, z0 + 2, 4, 1, up);
    v.box(x0 + 12, y + up + 1, z0 + 30, 6, 1, 6, M.dirt); v.box(x0 + 14, y + up + 1, z0 + 32, 2, 1, 2, M.ember); v.box(x0 + 15, y + up + 2, z0 + 33, 1, 8, 1, M.rope); v.box(x0 + 14, y + up + 2, z0 + 32, 2, 1, 2, M.iron);
    v.box(x0 + 15, y + up + 10, z0 + 33, 1, 3, 1, M.rope);
    futon(v, x0 + 22, y + up + 1, z0 + 26, vr ? M.crimson : M.indigo); v.box(x0 + 2, y + up + 1, z0 + 14, 6, 6, 3, M.lacquerB);
    v.box(x0 + 1, y + up + 12, z0 + 1, w - 2, 1, d - 2, M.cedar);
    lamp(v, x0 + 10, y + up + 11, z0 + 20, M.lanternW);
    // gable roof facing the sea
    v.roof({ x: x0 - 3, z: z0 - 2, w: w + 6, d: d + 6, y: y + up + 13, rise: 15, type: 'gable', axis: 'z', mat: vr === 1 ? 'kawara' : 'shingle', curve: .1, wall: vr === 2 ? M.plaster : wall, under: M.beam });
    // a rowing boat in the bay
    const info = hull(v, x0 + 6, 33, z0 + 40, 18, 6, 3, {}); void info;
    v.box(x0 + 15, 31, z0 + 39, 1, 2, 1, M.barkD);
    return v;
  }, { variants: 3 });

  /* ---------------- ship yard: a hull on stocks, scaffolds, shed, timber ---------------- */
  def('harbor.yard', () => {
    const v = mk(124, 80, 84, 3), y = 3;
    v.box(0, 0, 0, 124, y, 84, M.dirt); for (let a = 0; a < 124; a++) for (let c = 0; c < 84; c++) if (K.h2(a, c, 5) < .25) v.set(a, y - 1, c, M.sand);
    // keel blocks and the half-built hull (frames standing, planking on the lower half)
    const L = 76, B = 20, H = 12, x0 = 20, cz = 50, ky = y + 6;
    for (let a = x0 + 4; a < x0 + L - 6; a += 8) v.box(a, y, cz - 2, 3, 6, 5, M.cedarD);
    const info = hull(v, x0, ky, cz, L, B, H, { plank: M.hinoki, dark: M.hinoki });
    for (let i = 0; i < L; i++) { const [bot, sheer] = info[i], cut = bot + Math.round((sheer - bot) * (.45 + .35 * (i / L))); for (let b = cut; b <= sheer + 1; b++) for (let c = cz - 14; c <= cz + 14; c++) { const m = v.get(x0 + i, b, c); if ((m === M.hinoki || m === M.beam) && i % 6 !== 0) v.set(x0 + i, b, c, 0); } }
    for (let i = 0; i < L; i += 6) { const [bot, sheer, hw] = info[i]; for (const s of [-1, 1]) for (let b = bot; b <= sheer; b++) { const k = (b - bot) / Math.max(1, sheer - bot), z = cz + s * Math.round(hw * (.72 + .28 * Math.sqrt(k))); v.set(x0 + i, b, z, M.beamL); } }
    // props and scaffold
    for (let a = x0 + 6; a < x0 + L - 8; a += 12) for (const s of [-1, 1]) { v.line([a, y, cz + s * 17], [a, ky + 8, cz + s * 10], .8, M.barkP); v.box(a, y, cz + s * 13, 1, 22, 1, M.bamboo); v.box(a - 6, y + 14, cz + s * 13, 13, 1, 1, M.bamboo); }
    for (let a = x0; a < x0 + L; a++) for (const s of [-1, 1]) if (v.get(a, y + 14, cz + s * 13) || (a - x0) % 12 < 13) v.set(a, y + 14, cz + s * 13, M.cedar);
    // open shed on the north side with tools, saw horses, timber stacks
    for (let a = 4; a < 120; a += 14) for (const c of [4, 22]) v.box(a, y, c, 2, 16, 2, M.cedarD);
    v.roof({ x: 0, z: 0, w: 124, d: 28, y: y + 16, rise: 9, type: 'gable', axis: 'x', mat: 'shingle', curve: .1, under: M.beam });
    fillUp(v, 4, y + 16, 4, 116, 20, M.beam, 6);
    for (let i = 0; i < 4; i++) v.box(8 + i * 24, y, 8, 18, 2 + (i % 2), 10, M.beamL);
    for (const a of [30, 70]) { v.box(a, y, 15, 1, 4, 1, M.beam); v.box(a + 6, y, 15, 1, 4, 1, M.beam); v.box(a, y + 4, 15, 7, 1, 1, M.beam); v.box(a - 2, y + 5, 15, 12, 1, 2, M.cedar); }
    v.box(100, y, 8, 6, 6, 6, M.cedar); v.cyl(110, y, 12, 2, 4, M.cedar); lamp(v, 60, y + 15, 12, M.lanternW); lamp(v, 20, y + 15, 12, M.lanternW);
    return v;
  }, { use: 'landmark' });

  /* ---------------- net-drying racks ---------------- */
  def('harbor.nets', (vr) => {
    const W = 64, v = mk(W, 20, 16, 2);
    for (let a = 0; a < W; a += 12) for (const c of [4, 11]) v.box(Math.min(a, W - 1), 0, c, 1, 14, 1, M.bamboo);
    for (const c of [4, 11]) v.box(0, 14, c, W, 1, 1, M.bamboo);
    for (let a = 0; a < W; a += 12) v.box(Math.min(a, W - 1), 14, 4, 1, 1, 8, M.bamboo);
    for (let a = 1; a < W - 1; a++) { if (a % 12 === 0) continue; const sag = Math.round(2 * Math.sin(Math.PI * (a % 12) / 12)); for (let b = 4 + sag; b < 14; b++) if (vr === 0 || b > 9) v.set(a, b, 4, M.net); if (vr === 1 && a % 3 === 0) v.box(a, 9 + sag, 11, 1, 5 - sag, 1, M.fish); else if (vr === 1) v.set(a, 13, 11, M.rope); }
    for (let i = 0; i < 4; i++) v.box(6 + i * 14, 0, 13, 3, 2, 3, M.basket);
    return v;
  }, { variants: 2 });

  /* ---------------- wooden derrick crane ---------------- */
  def('harbor.crane', () => {
    const v = mk(28, 56, 44, 2), C = 13, cz = 12;
    v.box(4, 0, 4, 20, 2, 18, M.granite); v.box(C - 1, 2, cz - 1, 3, 44, 3, M.cedarD);
    for (const [a, c] of [[5, 5], [21, 5], [5, 19], [21, 19]]) v.line([a, 2, c], [C, 30, cz], .8, M.beam);
    // boom out over the water (+z), rope and a hanging bundle
    v.line([C, 10, cz + 1], [C, 40, cz + 30], 1, M.beam); v.box(C - 1, 40, cz + 29, 3, 2, 3, M.beam);
    v.line([C, 46, cz], [C, 41, cz + 29], .8, M.rope);
    v.box(C, 24, cz + 30, 1, 16, 1, M.rope); v.box(C - 2, 20, cz + 28, 5, 4, 5, M.net); v.box(C - 1, 21, cz + 29, 3, 2, 3, M.cedar);
    // capstan with bars
    v.cyl(C, 2, cz - 7, 2, 4, M.cedar); v.box(C - 5, 5, cz - 7, 11, 1, 1, M.beam); v.box(C, 5, cz - 12, 1, 1, 11, M.beam); v.line([C, 5, cz - 7], [C, 30, cz], .8, M.rope);
    return v;
  });

  /* ---------------- harbour office ---------------- */
  def('harbor.office', () => {
    const w = 44, d = 32, v = mk(w + 14, 80, d + 16, 3), x0 = 7, z0 = 7, y = 4;
    plinth(v, x0 - 1, z0 - 1, w + 2, d + 2, y, M.granite);
    storey(v, { x: x0, y, z: z0, w, d, h: 13, bay: 7, post: M.cedarD, wall: M.plaster, low: M.cedarD, win: M.shoji, doors: [{ side: 's', w: 7, h: 9 }] });
    v.box(x0 + 1, y - 1, z0 + 1, w - 2, 1, d - 2, M.floor); v.box(x0, y + 13, z0, w, 1, d, M.floor);
    v.roof({ x: x0 - 4, z: z0 - 5, w: w + 8, d: d + 10, y: y + 12, rise: 6, type: 'hip', axis: 'x', mat: 'kawara', curve: .3, cut: 6, under: M.beam });
    storey(v, { x: x0 + 3, y: y + 14, z: z0 + 2, w: w - 6, d: d - 4, h: 12, bay: 8, post: M.cedarD, wall: M.plaster, low: M.cedarD, win: M.shoji, winS: M.shojiL, winBay: (s, bi) => s !== 's' || bi % 2 === 1 });
    v.carve(x0 + 4, y + 13, z0 + 4, 4, 1, 12); v.stairs(x0 + 4, y, z0 + 16, 4, 13, 3, M.cedar, 1, true);
    v.box(x0 + 10, y, z0 + 6, 20, 4, 4, M.cedar); v.box(x0 + 10, y + 4, z0 + 6, 20, 1, 4, M.lacquerB); v.box(x0 + 34, y, z0 + 3, 8, 10, 3, M.cedarV);
    lamp(v, x0 + 20, y + 12, z0 + 16, M.lanternW); lamp(v, x0 + 20, y + 24, z0 + 14, M.lanternW);
    const t = y + 26; v.box(x0 + 3, t, z0 + 2, w - 6, 1, d - 4, M.beam);
    v.roof({ x: x0, z: z0 - 1, w, d: d + 2, y: t + 1, rise: 13, type: 'irimoya', axis: 'x', mat: 'kawara', curve: .4, lift: 2, wall: M.plaster, g: 8, under: M.beam });
    // sign board, watch platform with a flag pole
    v.box(x0 + 14, y + 10, z0 + d, 16, 3, 1, M.cedarD); v.box(x0 + 15, y + 11, z0 + d + 1, 14, 1, 1, M.linen);
    v.box(x0 + w, y, z0 + 2, 2, 50, 2, M.cedarD); v.box(x0 + w + 2, y + 40, z0 + 2, 1, 9, 6, M.crimson); v.box(x0 + w + 2, y + 42, z0 + 4, 1, 5, 2, M.linen);
    lamp(v, x0 + 10, y + 11, z0 + d + 1, M.lanternR); lamp(v, x0 + w - 11, y + 11, z0 + d + 1, M.lanternR);
    return v;
  });

  /* ---------------- tavern ---------------- */
  def('harbor.tavern', (vr) => {
    const w = 36 + vr * 6, d = 40, v = mk(w + 12, 66, d + 14, 3), x0 = 6, z0 = 6, y = 4;
    plinth(v, x0 - 1, z0 - 1, w + 2, d + 2, y, M.granite);
    storey(v, { x: x0, y, z: z0, w, d, h: 13, bay: 7, post: M.cedarD, wall: vr ? M.cedarV : M.mudwall, low: M.cedarD, win: M.shoji, winS: M.shojiL, doors: [{ side: 's', at: 4, w: 12, h: 9 }] });
    v.box(x0 + 1, y - 1, z0 + 1, w - 2, 1, d - 2, M.dirt); v.box(x0 + 1, y - 1, z0 + 1, w - 2, 1, 14, M.tatami);
    v.box(x0, y + 13, z0, w, 1, d, M.floor);
    // counter, benches, barrels, hearth
    v.box(x0 + 4, y, z0 + 18, w - 8, 4, 2, M.cedar); v.box(x0 + 4, y + 4, z0 + 18, w - 8, 1, 3, M.hinoki);
    for (let a = x0 + 4; a < x0 + w - 6; a += 9) { v.box(a, y, z0 + 26, 6, 2, 2, M.cedar); v.box(a, y, z0 + 31, 6, 2, 2, M.cedar); v.box(a, y + 2, z0 + 28, 6, 1, 2, M.cedarD); v.box(a + 2, y, z0 + 28, 2, 2, 2, M.cedarD); }
    for (let i = 0; i < 4; i++) { v.cyl(x0 + 4 + i * 5, y, z0 + 3, 2, 4, M.cedar); v.cyl(x0 + 4 + i * 5, y + 4, z0 + 3, 2, 1, M.beam); }
    v.box(x0 + w - 10, y, z0 + 4, 6, 3, 6, M.clay); v.box(x0 + w - 8, y + 3, z0 + 6, 2, 1, 2, M.ember); v.box(x0 + w - 8, y + 4, z0 + 6, 2, 2, 2, M.iron);
    lamp(v, x0 + 10, y + 12, z0 + 24, M.lanternW); lamp(v, x0 + w - 12, y + 12, z0 + 24, M.lanternW);
    // upstairs rooms
    storey(v, { x: x0, y: y + 14, z: z0 + 2, w, d: d - 2, h: 11, bay: 7, post: M.cedarD, wall: M.plaster, low: M.cedarD, lowH: 2, win: M.shoji, winS: M.shojiL, winBay: (s, bi) => s === 's' && bi % 2 === 1 });
    v.carve(x0 + 2, y + 13, z0 + 2, 4, 1, 14); v.stairs(x0 + 2, y, z0 + 16, 4, 13, 3, M.cedar, 1, true);
    futon(v, x0 + 10, y + 14, z0 + 6); futon(v, x0 + 16, y + 14, z0 + 6, M.persimmon);
    lamp(v, x0 + 20, y + 23, z0 + 20, M.lanternW);
    // eave roof over the front, red lanterns, cloth curtains at the door
    v.roof({ x: x0 - 2, z: z0 + d - 2, w: w + 4, d: 7, y: y + 12, rise: 3, type: 'gable', axis: 'x', mat: 'kawara', curve: 0, under: M.beam });
    const ry = v.roof({ x: x0 - 3, z: z0 - 2, w: w + 6, d: d + 4, y: y + 25, rise: 14, type: 'gable', axis: 'x', mat: vr ? 'kawaraD' : 'kawara', curve: .2, wall: M.plaster, under: M.beam }); void ry;
    for (let a = x0 + 4; a < x0 + 16; a++) for (let b = y + 6; b < y + 10; b++) if (a % 3 !== 0 || b > y + 8) v.set(a, b, z0 + d, M.indigo);
    for (const a of [x0 + 2, x0 + 18]) lamp(v, a, y + 11, z0 + d + 2, M.lanternR);
    v.box(x0 + 20, y + 9, z0 + d, 10, 3, 1, M.cedarD);
    return v;
  }, { variants: 2 });

  /* ---------------- sailors' houses ---------------- */
  def('harbor.house', (vr) => {
    const w = [28, 32, 24][vr], d = 30, v = mk(w + 10, 50, d + 10, 3), x0 = 5, z0 = 5, y = 4;
    plinth(v, x0 - 1, z0 - 1, w + 2, d + 2, y, M.cobble);
    storey(v, { x: x0, y, z: z0, w, d, h: 12, bay: 7, post: M.cedarD, wall: [M.cedarV, M.yakisugi, M.mudwall][vr], low: M.cedarD, win: M.shoji, doors: [{ side: 's', at: 3, w: 6, h: 9 }] });
    v.box(x0 + 1, y - 1, z0 + 1, w - 2, 1, d - 2, M.floor); v.box(x0 + 1, y - 1, z0 + d - 9, 10, 1, 8, M.dirt);
    v.box(x0 + 12, y - 1, z0 + 4, 12, 1, 14, M.tatami);
    v.box(x0 + 15, y, z0 + 9, 4, 1, 4, M.sand); v.box(x0 + 16, y + 1, z0 + 10, 2, 1, 2, M.ember); v.box(x0 + 16, y + 2, z0 + 10, 2, 2, 2, M.iron); v.box(x0 + 16, y + 4, z0 + 11, 1, 7, 1, M.rope);
    futon(v, x0 + 3, y, z0 + 3, vr === 1 ? M.crimson : M.indigo); v.box(x0 + w - 5, y, z0 + 2, 4, 6, 3, M.cedar);
    v.box(x0, y + 11, z0, w, 1, d, M.beam); v.box(x0 + 1, y + 11, z0 + 1, w - 2, 1, d - 2, M.cedar);
    lamp(v, x0 + 8, y + 10, z0 + 16, M.lanternW);
    v.roof({ x: x0 - 3, z: z0 - 3, w: w + 6, d: d + 6, y: y + 12, rise: 12, type: vr === 2 ? 'hip' : 'gable', axis: 'x', mat: vr === 0 ? 'shingle' : 'kawara', curve: .15, wall: M.cedarV, under: M.beam });
    // nets and a float on the wall, a rain barrel
    v.box(x0 + w, y + 3, z0 + 6, 1, 6, 8, M.net); v.cyl(x0 - 2, y, z0 + d - 3, 1.6, 4, M.cedar);
    return v;
  }, { variants: 3 });

  /* ---------------- kitamae cargo ship (about 24 m, one big square sail) ---------------- */
  // street lamp: granite foot, cedar post, paper lantern box under a little tiled cap (v1 red tavern lamp, v2 tall quay lamp)
  def('harbor.lamp', (vr) => {
    const P = vr === 2 ? 14 : 9, v = mk(5, P + 10, 5, 1);
    v.box(0, 0, 0, 5, 1, 5, M.cobble); v.box(1, 1, 1, 3, 2, 3, M.granite); v.box(2, 3, 2, 1, P, 1, M.cedarD);
    const y = 3 + P; v.box(1, y, 1, 3, 1, 3, M.cedarD); v.box(1, y + 1, 1, 3, 3, 3, vr === 1 ? M.lanternR : M.lanternW);
    for (const [a, c] of [[1, 1], [3, 1], [1, 3], [3, 3]]) v.box(a, y + 1, c, 1, 3, 1, M.cedarD);
    v.box(0, y + 4, 0, 5, 1, 5, M.kawaraD); v.box(1, y + 5, 1, 3, 1, 3, M.kawaraD); v.set(2, y + 6, 2, M.iron);
    return v;
  }, { variants: 3 });

  const SH = { y: 33, wl: 40 };
  def('harbor.kitamae', (vr) => {
    const L = 96, B = 28, H = 13, v = mk(L + 14, 128, 64, 1), cz = 32, x0 = 4, ky = Math.round((SH.wl - 1.6 - SH.y) * 4);
    const info = hull(v, x0, ky, cz, L, B, H, { deck: true });
    keelPosts(v, x0, L, cz, info);
    // gunwale planks raised amidships (the movable wash boards)
    for (let i = 10; i < L - 16; i++) { const [, sheer, hw] = info[i]; for (const s of [-1, 1]) v.box(x0 + i, sheer + 1, cz + s * Math.round(hw), 1, 2, 1, i % 8 === 0 ? M.beam : M.cedarV); }
    // stern cabin with a low roof and a lantern
    const dy = ky + H; v.box(x0 + 4, dy, cz - 8, 14, 9, 17, M.cedarV); v.carve(x0 + 5, dy, cz - 7, 12, 8, 15); v.carve(x0 + 17, dy, cz - 2, 1, 7, 5);
    v.roof({ x: x0 + 2, z: cz - 10, w: 18, d: 21, y: dy + 9, rise: 4, type: 'gable', axis: 'x', mat: 'shingle', curve: 0, under: M.beam }); lamp(v, x0 + 10, dy + 8, cz, M.lanternW);
    // huge rudder through the open stern
    v.box(x0 - 3, ky - 4, cz, 4, H + 10, 1, M.cedarD); v.box(x0 - 1, ky + H + 6, cz - 4, 1, 1, 9, M.beam);
    // mast, yard and sail (cotton strips stitched side by side)
    const mx = x0 + Math.round(L * .56), my = dy, mh = 84; v.box(mx, ky + 1, cz - 1, 2, mh + (dy - ky), 2, M.cedarD);
    const yardY = vr === 0 ? my + mh - 4 : my + 14;
    v.box(mx - 1, yardY, cz - 30, 1, 2, 61, M.beam);
    if (vr === 0) { const bg = (b, c) => Math.round(3 * Math.sin(Math.PI * Math.max(0, b) / 56) * Math.cos(Math.PI * c / 60)); for (let b = 0; b < 56; b++) for (let c = -28; c <= 28; c++) { const q = [bg(b, c), bg(b - 1, c), bg(b, c - 1)], lo = Math.min(...q), hi = Math.max(...q); for (let e = lo; e <= hi; e++) v.set(mx - 2 - e, yardY - b, cz + c, (c + 28) % 5 === 0 ? M.linen : M.sail); } for (let c = -28; c <= 28; c += 14) v.line([mx - 2, yardY - 56, cz + c], [x0 + L - 18, dy + 2, cz + Math.sign(c) * 8], .6, M.rope); }
    else { v.box(mx - 3, yardY - 2, cz - 28, 2, 3, 57, M.sail); for (let c = -28; c <= 28; c += 7) v.box(mx - 3, yardY - 4, cz + c, 2, 1, 1, M.rope); }
    // stays to bow and stern
    v.line([mx, my + mh - 2, cz], [x0 + L - 1, info[L - 1][1] + 2, cz], .7, M.rope); v.line([mx, my + mh - 2, cz], [x0 + 6, dy + 9, cz], .7, M.rope);
    // cargo: rice bales and barrels under straw mats
    for (let i = 0; i < 8; i++) { const a = x0 + 24 + (i % 4) * 7, c = cz - 8 + Math.floor(i / 4) * 9; v.box(a, dy, c, 6, 3, 7, M.thatch); }
    for (let i = 0; i < 3; i++) v.cyl(x0 + L - 26 + i * 5, dy, cz + 6, 2, 4, M.cedar);
    // anchor rope down to the sea bed
    v.line([x0 + L - 4, info[L - 4][1], cz + 5], [x0 + L + 8, 0, cz + 8], 1, M.rope);
    return v;
  }, { variants: 2 });

  /* ---------------- fishing boat (about 9 m) ---------------- */
  def('harbor.fishboat', (vr) => {
    const L = 36, B = 10, H = 5, v = mk(L + 6, 60, 20, 1), cz = 10, x0 = 3, ky = Math.round((SH.wl - .6 - SH.y) * 4);
    const info = hull(v, x0, ky, cz, L, B, H, { deck: true, plank: vr === 1 ? M.hullB : M.cedarD }); keelPosts(v, x0, L, cz, info);
    const dy = ky + H;
    if (vr === 0) { v.box(x0 + 20, dy, cz, 1, 30, 1, M.cedarD); v.box(x0 + 19, dy + 26, cz - 7, 1, 1, 15, M.beam); v.box(x0 + 18, dy + 24, cz - 6, 1, 3, 13, M.sail); v.box(x0 + 2, dy, cz - 3, 7, 5, 7, M.cedarV); v.box(x0 + 1, dy + 5, cz - 4, 9, 1, 9, M.thatch); }
    if (vr === 1) { for (const a of [x0 + 6, x0 + 28]) v.box(a, dy, cz, 1, 14, 1, M.bamboo); v.box(x0 + 6, dy + 14, cz, 23, 1, 1, M.rope); for (let a = x0 + 8; a < x0 + 28; a += 4) v.box(a, dy + 12, cz, 1, 2, 1, M.lanternW); }
    if (vr === 2) { v.box(x0 + 8, dy, cz - 3, 12, 2, 7, M.net); for (let i = 0; i < 3; i++) v.box(x0 + 22 + i * 3, dy, cz - 2, 2, 2, 2, M.basket); v.box(x0 + 4, dy, cz, 1, 8, 1, M.cedarD); v.box(x0 + 4, dy + 8, cz - 2, 1, 1, 5, M.crimson); }
    v.box(x0 + 1, dy - 2, cz - 1, 1, 6, 1, M.cedarD);
    return v;
  }, { variants: 3 });

  /* ---------------- rowing boat (about 4.5 m); variant 1 sits on chocks ashore ---------------- */
  def('harbor.rowboat', (vr) => {
    const L = 18, B = 6, H = 3, land = vr === 1, v = mk(L + 6, 30, 12, land ? 2 : 1), cz = 6, x0 = 3, ky = land ? 4 : Math.round((SH.wl - .4 - SH.y) * 4);
    const info = hull(v, x0, ky, cz, L, B, H, {});
    if (land) { for (const i of [4, 12]) v.box(x0 + i, 0, cz - 2, 2, info[i][0], 5, M.cedarD); } else keelPosts(v, x0, L, cz, info);
    v.box(x0 + 8, ky + 2, cz - 2, 2, 1, 5, M.cedar); v.line([x0 + 9, ky + 3, cz - 3], [x0 + 16, ky + 2, cz - 6], .6, M.beamL); v.box(x0 - 2, ky + 2, cz, 4, 1, 1, M.beamL);
    return v;
  }, { variants: 2 });

  /* ---------------- long wooden bridge over the river (x -70..70 at z about 812) ---------------- */
  const BR = { x: 0, z: 812, y: 43, rc: -14 };   // rc: river centre x under the bridge
  def('harbor.bridge', () => {
    const L = 564, W = 20, ay = 44, v = mk(L, ay + 26, W + 2, ay); const half = L >> 1;
    const deck = a => { const xm = BR.x + (a - half) / 4, t = 1 - K.smooth(10, 34, Math.abs(xm - BR.rc)); return ay + Math.round(9 * t); };
    for (let a = 0; a < L; a++) { const y = deck(a), yn = deck(Math.min(L - 1, a + 1)); v.box(a, y - 1, 1, 1, 1, W, a % 7 === 0 ? M.cedarD : M.cedar); v.box(a, y - 2, 1, 1, 1, 1, M.beam); v.box(a, y - 2, W, 1, 1, 1, M.beam); v.box(a, y - 2, 10, 1, 1, 1, M.beam);
      const lo = Math.min(y, yn), hi = Math.max(y, yn); for (const c of [0, W + 1]) { v.box(a, lo - 1, c, 1, hi - lo + 1, 1, M.beam); v.box(a, lo + 3, c, 1, hi - lo + 1, 1, M.cedarD); if (a % 10 === 0) v.box(a, y, c, 1, 4, 1, M.cedarD); } }
    for (let a = 8; a < L - 8; a += 20) { const y = deck(a) - 2; for (const c of [1, 7, 14, W]) v.box(a, 0, c, 2, y, 1, M.barkD); v.box(a, y - 1, 1, 2, 1, W, M.beam); if (y > ay + 2) { v.box(a, ay - 6, 1, 2, 1, W, M.beam); v.line([a, ay - 5, 1], [a, y - 2, 7], .7, M.beam); v.line([a, ay - 5, W], [a, y - 2, 14], .7, M.beam); } }
    // end posts with bronze caps and lanterns
    for (const a of [0, L - 1]) for (const c of [0, W + 1]) { const y = deck(a); v.box(a, 0, c, 1, y + 6, 1, M.cedarD); v.set(a, y + 6, c, M.bronze); }
    for (const a of [2, L - 3]) for (const c of [0, W + 1]) { const y = deck(a); v.box(a, 0, c, 1, y + 8, 1, M.cedarD); v.set(a, y + 8, c, M.lanternW); v.set(a, y + 9, c, M.cedarD); }
    return v;
  }, { use: 'landmark' });

  K.SITEBUILD.push(add => {
    const g = 43, W = { y: SH.y, pad: false };
    // quays along the sea edge (face at z 884)
    for (const x of [-110, -70, 40, 80]) add('harbor.quay', x, 882, { y: g, pad: false, v: x === -70 || x === 80 ? 1 : 0 });
    add('harbor.pier', -90, 899, { y: g, pad: false, v: 0 }); add('harbor.pier', 64, 899, { y: g, pad: false, v: 1 });
    add('harbor.light', 30, 899, { y: g, pad: false });
    // west: houses and taverns, storehouse row, yard, nets, crane
    [['harbor.house', -126, 0], ['harbor.house', -114, 1], ['harbor.house', -102, 2], ['harbor.tavern', -88, 0], ['harbor.tavern', -73, 1]].forEach(([n, x, v]) => add(n, x, 824, { y: g, v }));
    [-124, -112, -100, -88, -76].forEach((x, i) => add('harbor.kura', x, 848, { y: g, v: i % 3 }));
    add('harbor.yard', -106, 870, { y: g });
    add('harbor.nets', -78, 866, { y: g, v: 0 }); add('harbor.nets', -78, 875, { y: g, v: 1 }); add('harbor.nets', -62, 860, { y: g, v: 0, r: 1 });
    add('harbor.crane', -56, 880, { y: g, pad: false });
    // east: taverns and houses, office, fish market, boat houses, crane
    [['harbor.tavern', 34, 1], ['harbor.tavern', 49, 0], ['harbor.house', 63, 0], ['harbor.house', 75, 1], ['harbor.house', 87, 2], ['harbor.house', 99, 0], ['harbor.house', 111, 1], ['harbor.house', 123, 2]].forEach(([n, x, v]) => add(n, x, 824, { y: g, v }));
    add('harbor.office', 32, 848, { y: g });
    add('harbor.market', 70, 862, { y: g });
    [100, 108.5, 117, 125.5].forEach((x, i) => add('harbor.funaya', x, 882, { y: g, pad: false, v: i % 3 }));
    add('harbor.crane', 50, 880, { y: g, pad: false });
    // ships: two kitamae cargo ships, six fishing boats, rowing boats
    add('harbor.kitamae', -60, 930, { ...W, v: 0 }); add('harbor.kitamae', 95, 940, { ...W, v: 1, r: 2 });
    [[-118, 897, 0], [-104, 903, 1], [-42, 898, 2], [8, 900, 1], [48, 912, 0], [112, 900, 2]].forEach(([x, z, v]) => add('harbor.fishboat', x, z, { ...W, v }));
    [[-78, 893], [56, 893], [-6, 875], [80, 895]].forEach(([x, z]) => add('harbor.rowboat', x, z, { ...W, v: 0, r: 1 }));
    add('harbor.rowboat', -92, 878, { y: g, v: 1, pad: false }); add('harbor.rowboat', 20, 868, { y: g, v: 1, pad: false });
    // street lamps: house side of the harbour street (red at the taverns), and tall lamps on the quay edge
    for (let x = -128; x <= 126; x += 12) { if (x > -66 && x < 30) continue; const tav = (x > -94 && x < -66) || (x > 28 && x < 56); add('harbor.lamp', x + 6, 830.6, { y: g, v: tav ? 1 : 0, pad: false }); }
    for (const x of [-122, -100, -80, 24, 68, 92]) add('harbor.lamp', x, 881.6, { y: g, v: 2, pad: false });
    // the long bridge on the coast road
    add('harbor.bridge', BR.x, BR.z, { y: BR.y, pad: false });
  });
}
