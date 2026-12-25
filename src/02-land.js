'use strict';
/* The country. Everything here is in METRES. x east, z south, y up. The crater lake of Hiwa is the origin.
   K.land(x,z,o) fills o with the natural shape of the ground (before building pads):
     o.h ground height, o.w water surface height (-999 = dry), o.top / o.sub surface and under-surface material ids (0 = let K.surface decide),
     o.lava (true = the liquid at o.w is lava), o.road 0..1, o.riv metres to the river edge, o.r metres from the crater centre */
K.LAKE = 64; K.SEA = 40;
K.WORLD = { x0: -1000, x1: 1000, z0: -1000, z1: 1120 };
K.SITES = {
  hiwa:    { x: 0,    z: 0,    r: 300, en: 'Hiwa, the Ring Town',   zh: '火环镇' },
  castle:  { x: 430,  z: -250, r: 125, en: 'Sumi Castle',           zh: '墨城' },
  shrine:  { x: -390, z: -290, r: 140, en: 'Thousand-Gate Shrine',  zh: '千门社' },
  temple:  { x: -110, z: -620, r: 110, en: 'Cloudfall Temple',      zh: '云泷寺' },
  thatch:  { x: 450,  z: 370,  r: 170, en: 'Thatch Hollow',         zh: '茅葺谷' },
  yumoto:  { x: -480, z: 140,  r: 120, en: 'Yumoto Hot Springs',    zh: '汤元' },
  bamboo:  { x: 190,  z: 590,  r: 120, en: 'The Bamboo Sea',        zh: '竹海' },
  cedars:  { x: -330, z: 560,  r: 170, en: 'The Elder Cedars',      zh: '神木林' },
  volcano: { x: 690,  z: -720, r: 400, en: 'Mount Okibi',           zh: '熾火山' },
  harbor:  { x: 0,    z: 870,  r: 140, en: 'Funatsu Harbour',       zh: '舟津港' }
};
// river: [x, z, water level, half width]
K.RIVER = [[-110, -980, 196, 6], [-110, -760, 190, 7], [-110, -668, 188, 7], [-110, -656, 108, 11], [-108, -600, 107, 9], [-80, -500, 104, 7], [-40, -400, 101, 7], [0, -320, 98, 7], [0, -240, 95, 6], [0, -96, 64, 7],
  [0, 96, 64, 8], [0, 240, 63.5, 8], [10, 320, 61, 8], [50, 410, 57, 9], [40, 520, 53, 9], [-30, 640, 48, 10], [-30, 760, 43, 12], [0, 860, 40, 18], [0, 940, 40, 30]];
// roads: lists of [x,z]; smoothed and levelled in K.initLand
K.ROADS = [
  { w: 5, p: [[232, 0], [300, 4], [360, -20], [405, -80], [430, -140]] },
  { w: 4, p: [[430, -140], [520, -170], [565, -300], [590, -420], [610, -500]] },
  { w: 4, p: [[300, 4], [350, 90], [400, 180], [430, 260]] },
  { w: 5, p: [[72, 232], [82, 320], [120, 420], [165, 490], [200, 600], [190, 700], [120, 780], [70, 820]] },
  { w: 5, p: [[-232, 0], [-300, 10], [-360, 60], [-400, 128]] },
  { w: 3.5, p: [[-450, 160], [-480, 230], [-450, 330], [-390, 420], [-340, 470]] },
  { w: 3.5, p: [[-310, 650], [-230, 740], [-130, 800], [-70, 820]] },
  { w: 4, p: [[-300, 10], [-340, -70], [-350, -160]] },
  { w: 3.5, p: [[-64, -232], [-74, -330], [-130, -430], [-156, -530], [-140, -584]] }
];
/* extra terrain shaping by site authors: K.shape(x0,z0,x1,z1, (x,z,o) => { o.h = ...; o.w = ...; o.top = ... }) - runs after the base shape, before roads */
K.MODS = []; K.shape = (x0, z0, x1, z1, f) => K.MODS.push({ x0, z0, x1, z1, f });

{
  const { smooth, lerp, sat, noise2, fbm2, ridge2 } = K;
  const segD = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, t = sat(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)); return [Math.hypot(x - ax - dx * t, z - az - dz * t), t]; };
  // --- spatial hash for polylines ---
  const CELL = 64, key = (x, z) => (Math.floor(x / CELL) + 512) * 1024 + Math.floor(z / CELL) + 512;
  const hashSegs = (segs, pad) => { const m = new Map(); for (const s of segs) { const x0 = Math.min(s.ax, s.bx) - pad, x1 = Math.max(s.ax, s.bx) + pad, z0 = Math.min(s.az, s.bz) - pad, z1 = Math.max(s.az, s.bz) + pad; for (let a = Math.floor(x0 / CELL); a <= Math.floor(x1 / CELL); a++) for (let b = Math.floor(z0 / CELL); b <= Math.floor(z1 / CELL); b++) { const k = (a + 512) * 1024 + b + 512; if (!m.has(k)) m.set(k, []); m.get(k).push(s); } } return m; };
  const rs = []; for (let i = 0; i + 1 < K.RIVER.length; i++) { const a = K.RIVER[i], b = K.RIVER[i + 1]; if (i === 9) continue; rs.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], la: a[2], lb: b[2], wa: a[3], wb: b[3] }); }
  const RH = hashSegs(rs, 70);
  const rv = { d: 1e9, lev: 0, w: 1 };
  K.riverAt = (x, z) => { rv.d = 1e9; const l = RH.get(key(x, z)); if (l) for (const s of l) { const [d, t] = segD(x, z, s.ax, s.az, s.bx, s.bz), w = lerp(s.wa, s.wb, t), e = d - w; if (e < rv.d) { rv.d = e; rv.w = w; rv.lev = lerp(s.la, s.lb, t); } } return rv; };
  const terrace = r => 66 + 5 * Math.max(0, Math.min(6, Math.floor((r - 96) / 20)));
  K.TERRACE = { r0: 96, step: 20, rise: 5, base: 66, n: 7, level: terrace };
  K.craterR = (x, z) => Math.cbrt(Math.abs(x * x * x) + Math.abs(z * z * z));

  const base = (x, z, o) => {
    const big = fbm2(x / 430, z / 430, 4, 1), mid = fbm2(x / 120, z / 120, 3, 2), det = fbm2(x / 26, z / 26, 3, 3);
    let h = 86 + 17 * big + 8 * mid + 1.6 * det;
    // border mountains on three sides
    const e = Math.max(Math.abs(x) / 1000, -z / 960), bm = smooth(.74, 1.2, e); if (bm > 0) h += bm * (46 + 150 * ridge2(x / 330, z / 330, 4, 5));
    o.top = 0; o.sub = 0; o.w = -999; o.lava = false; o.road = 0; o.riv = 1e9;
    // Mount Okibi
    { const dx = x - 690, dz = z + 720, r = Math.hypot(dx, dz) * (1 + .05 * noise2(x / 90, z / 90)); if (r < 420) {
      const t = sat(1 - r / 410), a = Math.atan2(dz, dx), gully = ridge2(a * 5.1, r / 210, 3, 7); let v = 88 + 214 * Math.pow(t, 1.55) - 13 * gully * smooth(0, .25, t) * smooth(1, .7, t);
      if (r < 58) v = lerp(258, v, smooth(34, 58, r)); h = lerp(h, v, smooth(410, 320, r));
      if (r < 52) { o.w = 264; o.lava = true; } o.top = r < 330 + 40 * noise2(x / 40, z / 40) ? (r < 90 ? K.M.scoria : K.h2(Math.floor(x / 3), Math.floor(z / 3), 4) < .1 ? K.M.scoria : noise2(x / 22, z / 22) > .1 ? K.M.basalt : K.M.ash) : 0; o.sub = o.top ? K.M.basalt : 0;
      // one lava stream down the south-west side
      const sx = x - 690, sz = z + 720, along = -sx * .62 + sz * .78, side = sx * .78 + sz * .62 + 14 * Math.sin(along / 34) + 6 * noise2(along / 18, 3.3); if (along > 46 && along < 262) { const hw = 3.4 - along / 130; if (Math.abs(side) < hw + 3) { h -= 2.2 * smooth(hw + 3, hw, Math.abs(side)); if (Math.abs(side) < hw) { o.top = K.M.lava; } else o.top = K.M.basalt; } } } }
    // sea to the south
    { const shore = 905 + 26 * noise2(x / 130, 7.7) + 160 * smooth(380, 900, Math.abs(x)); const k = smooth(shore - 95, shore + 46, z); if (k > 0) { h = lerp(h, 27 + 3 * mid, k); } if (h < K.SEA) o.w = K.SEA; if (h < K.SEA + 2.2 && k > .3) o.top = K.M.sand; }
    // castle hill: outer bailey 108 m, inner bailey 120 m, moat
    { const dx = (x - 430) / 1.15, dz = z + 250, r = Math.pow(dx ** 4 + dz ** 4, .25); if (r < 175) { let v = r < 52 ? 120 : r < 58 ? lerp(120, 108, (r - 52) / 6) : r < 98 ? 108 : r < 106 ? lerp(108, 90, (r - 98) / 8) : r < 120 ? 85.5 : r < 124 ? lerp(85.5, 92, (r - 120) / 4) : 92; h = r < 124 ? v : lerp(92, h, smooth(124, 172, r)); if (r > 101 && r < 123) o.w = 90; } }
    // shrine ridge climbs north-west
    { const [d, t] = segD(x, z, -352, -170, -440, -410); if (d < 130) { const v = lerp(90, 162, Math.pow(t, .85)) - Math.max(0, d - 9) * .52 + 2 * det; h = lerp(v, h, smooth(58, 128, d)); } }
    // Cloudfall cliff: plateau 190 m north of z = -662, pool floor 106 m south of it
    { const dx = Math.abs(x + 110), cl = -662 - 9 * noise2(x / 31, 1.1) - 5 * noise2(x / 9, 4) - smooth(60, 190, dx) * 30, k = smooth(230, 120, dx); if (k > 0 && z < -470) { const up = 190 + 5 * mid + 1.4 * det, low = 108.5 + smooth(22, 90, dx) * 7 + 1.2 * det; const v = z < cl - 5 ? up : z > cl ? lerp(low, h, smooth(-590, -480, z)) : lerp(up, low, (z - cl + 5) / 5); h = lerp(h, v, k); if (z > cl - 8 && z < cl + 1.5) { o.top = K.M.cliff; o.sub = K.M.cliff; } } }
    // Thatch Hollow: a wide bowl
    { const r = Math.hypot(x - 450, z - 370); if (r < 230) { const v = 86 + 20 * smooth(50, 190, r) + 1.1 * det; h = lerp(v, h, smooth(165, 228, r)); } }
    // Yumoto valley runs east-west
    { const t = sat((x + 570) / 190), dx = x < -570 ? -570 - x : x > -380 ? x + 380 : 0, dz = Math.abs(z - 140 - 10 * Math.sin(x / 40)), d = Math.hypot(dx, Math.max(0, dz - 24)); if (d < 90) { const v = 92 - 2 * t + d * .62 + 1.2 * det * smooth(0, 14, d); h = lerp(v, h, smooth(40, 88, d)); } }
    // Bamboo Sea and cedar basin: gentle ground
    { const r = Math.hypot(x - 190, z - 590); if (r < 170) h = lerp(80 + 4 * mid + .8 * det, h, smooth(105, 168, r)); }
    { const r = Math.hypot(x + 330, z - 560); if (r < 240) h = lerp(84 + 5 * mid + 1.1 * det, h, smooth(160, 236, r)); }
    // harbour flat
    { const dx = Math.abs(x), k = smooth(190, 130, dx) * smooth(770, 806, z) * (z < 884 ? 1 : 0); if (k > 0) h = lerp(h, 43, k); if (dx < 150 && z >= 884 && z < 990) { h = Math.min(h, 33); o.w = K.SEA; o.top = 0; } }
    // the crater of Hiwa: lake, seven terraces, rim with five gates
    const cr = K.craterR(x, z); o.r = cr;
    if (cr < 420) {
      const n = 3 * noise2(x / 60, z / 60); let v;
      if (cr < 96) { v = cr < 95 ? 64 - 15 * Math.pow(1 - cr / 95, .6) : 64; const isl = Math.max(Math.abs(x), Math.abs(z)); if (isl < 27) v = 67; else if (isl < 34) v = lerp(67, v, (isl - 27) / 7); if (cr < 95 && isl > 29) o.w = 64; }
      else if (cr < 236) v = terrace(cr);
      else { const q = cr - 236, rim = q < 52 ? lerp(97, 134 + n * 2, Math.pow(q / 52, .8)) : lerp(134 + n * 2, h, smooth(52, 178, q)); let gate = 0; for (const [gx, gz, hw] of K.GATES) { const al = gx ? Math.abs(z - (gx === 1 || gx === -1 ? gz : 0)) : Math.abs(x - hw), ok = gx ? Math.sign(x) === gx : Math.sign(z) === gz; if (ok) gate = Math.max(gate, 1 - smooth(9, 34, al)); } v = lerp(rim, lerp(96, Math.min(h, 97), smooth(30, 150, q)), gate * smooth(190, 130, q)); }
      h = v;
    }
    o.h = h; return o;
  };
  // gates through the rim: [signX, (z offset) or signZ, x offset]: east, west, south road, north road
  K.GATES = [[1, 0, 0], [-1, 0, 0], [0, 1, 72], [0, -1, -64]];

  // --- roads ---
  let RS = null; const ro = { d: 1e9, y: 0, w: 4 };
  K.initLand = () => {
    if (RS) return; const segs = [], o = {}; RS = new Map();
    for (const R of K.ROADS) {
      const P = R.p, pts = [];
      for (let i = 0; i + 1 < P.length; i++) { const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)], n = Math.max(2, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 6)); for (let k = 0; k < n; k++) { const t = k / n, c = a => .5 * (2 * p1[a] + (p2[a] - p0[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t * t + (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * t * t * t); pts.push([c(0), c(1)]); } } pts.push(P[P.length - 1].slice());
      const ys = pts.map(p => { K.landNoRoad(p[0], p[1], o); const r = K.riverAt(p[0], p[1]); return r.d < 14 ? Math.max(o.h, r.lev + 3) : o.h; });
      for (let it = 0; it < 24; it++) for (let i = 1; i + 1 < ys.length; i++) ys[i] = (ys[i - 1] + ys[i] * 2 + ys[i + 1]) / 4;
      R.pts = pts; R.ys = ys; for (let i = 0; i + 1 < pts.length; i++) segs.push({ ax: pts[i][0], az: pts[i][1], bx: pts[i + 1][0], bz: pts[i + 1][1], ya: ys[i], yb: ys[i + 1], w: R.w });
    }
    RS = hashSegs(segs, 16);
  };
  /* nearest road within 16 m: {d metres from the centre line, y road height, w full width}; d = 1e9 when none */
  K.roadAt = (x, z) => { ro.d = 1e9; const l = RS && RS.get(key(x, z)); if (l) for (const s of l) { const [d, t] = segD(x, z, s.ax, s.az, s.bx, s.bz); if (d < ro.d) { ro.d = d; ro.y = lerp(s.ya, s.yb, t); ro.w = s.w; } } return ro; };

  K.landNoRoad = (x, z, o) => {
    base(x, z, o);
    const r = K.riverAt(x, z); o.riv = r.d;
    if (r.d < 46) {
      const inTown = o.r < 240, lev = inTown && z < 0 ? Math.max(64, K.TERRACE.level(o.r) - 1.2) : r.lev; // the stream steps down the terraces as a cascade
      if (inTown) { if (r.d < 0) { o.h = Math.min(o.h, lev - 1.4); o.w = lev; o.top = K.M.cobble; } }
      else { const depth = r.w * .28 + .6, bed = lev - depth * (1 - Math.pow(sat(1 + r.d / r.w), 2)); if (r.d < 0) { o.h = Math.min(o.h, bed); o.w = Math.max(o.w, lev); o.top = K.M.gravel; o.lava = false; } else { const bank = lev + .4 + r.d * .16 + r.d * r.d * .012; if (o.h > bank) o.h = lerp(bank, o.h, smooth(5, 44, r.d)); else if (r.d < 7) o.h = lerp(Math.max(o.h, lev + .45), o.h, smooth(3, 7, r.d)); if (r.d < 2.2) o.top = K.M.gravel; } }
    }
    for (const m of K.MODS) if (x >= m.x0 && x < m.x1 && z >= m.z0 && z < m.z1) m.f(x, z, o);
    return o;
  };
  K.land = (x, z, o) => {
    K.landNoRoad(x, z, o);
    const q = K.roadAt(x, z); if (q.d < q.w / 2 + 7 && !(o.riv < 1)) { const k = smooth(q.w / 2 + 7, q.w / 2 + .6, q.d); o.h = lerp(o.h, q.y, k); if (q.d < q.w / 2 + .3 * noise2(x / 2, z / 2)) { o.road = 1; o.top = K.M.path; o.w = -999; } else o.road = k * .5; }
    return o;
  };
  const tmp = {}; K.landH = (x, z) => K.land(x, z, tmp).h;
}
/* what the ground is made of. o = K.land result, sl = slope (rise per metre), returns surface id; o.sub may be set too.
   The nature file may replace this function. */
K.surface = (x, z, o, sl) => {
  const M = K.M, n = K.noise2(x / 17, z / 17), h = o.h;
  if (h > 205 + 14 * n) return M.snow; if (sl > 1.15) return h > 120 ? M.rock : M.mossrock; if (o.w > h) return M.gravel;
  if (o.r < 240) return M.flag; if (n > .32) return M.moss; return K.noise2(x / 60, z / 60) > .1 ? M.grassD : M.grass;
};
