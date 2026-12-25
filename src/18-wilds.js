'use strict';
/* 18-wilds.js - the wild places and roadsides: Bamboo Sea tea house, Elder Cedar lookouts, kiln village, Mount Okibi pilgrim path,
   wayside things along every road, and the fire baskets (K.BEACONS). Prefab names: wild.* kiln.* cedar.* fire.* */
{
  const M = K.M, D = K.defMat, AIR = K.AIR;
  D('kilnbrick', { c: '#8a5236', c2: '#a8673f', pat: 'ashlar', hard: 4, snd: 'stone', mass: 2, to: 'gravel' });
  D('glazeB', { c: '#2a1d16', c2: '#6a3a1e', pat: 'glass', rough: .2, spec: .8, hard: 1, snd: 'glass', mass: 1.6 });
  D('glazeG', { c: '#7d8f6a', c2: '#a9b78e', pat: 'glass', rough: .2, spec: .8, hard: 1, snd: 'glass', mass: 1.6 });
  D('bisque', { c: '#d6b18a', c2: '#e6c8a4', pat: 'plaster', hard: .8, snd: 'stone', mass: 1.4 });
  D('sulphur', { c: '#d4bd36', c2: '#f0e07a', pat: 'sand', hard: .8, snd: 'earth', mass: 1.2 });
  D('obsidian', { c: '#141117', c2: '#3c3550', pat: 'glass', rough: .08, spec: 1, hard: 3, snd: 'glass', mass: 2.4, to: 'gravel' });
  D('logend', { c: '#9b7046', c2: '#c9a06c', pat: 'bark', hard: 2, burn: .8, snd: 'wood', mass: .6 });
  D('jar', { c: '#6e4a2e', c2: '#3a281a', pat: 'glass', rough: .35, spec: .6, hard: 1.6, snd: 'stone', mass: 1.5, to: 'gravel' });
  D('straw', { c: '#c8a860', c2: '#a68846', pat: 'thatch', hard: .4, burn: 1, snd: 'cloth', mass: .2 });
  const W = {}; K.WILDS = W;
  const empty = m => !m || m === AIR;

  /* ---------- shared helpers ---------- */
  // drop every solid cell that does not reach the base through touching cells (safety net; counts what it removed)
  W.dropped = {};
  const settle = (v, name) => {
    const { sx, sy, sz, d } = v, lay = sx * sz, seen = new Uint8Array(d.length), q = new Int32Array(d.length); let h = 0, e = 0;
    const base = Math.max(1, v.ay); for (let i = 0; i < lay * base && i < d.length; i++) if (!empty(d[i])) { seen[i] = 1; q[e++] = i; }
    while (h < e) { const i = q[h++], x = i % sx, z = ((i / sx) | 0) % sz, y = (i / lay) | 0;
      if (x > 0 && !seen[i - 1] && !empty(d[i - 1])) { seen[i - 1] = 1; q[e++] = i - 1; } if (x < sx - 1 && !seen[i + 1] && !empty(d[i + 1])) { seen[i + 1] = 1; q[e++] = i + 1; }
      if (z > 0 && !seen[i - sx] && !empty(d[i - sx])) { seen[i - sx] = 1; q[e++] = i - sx; } if (z < sz - 1 && !seen[i + sx] && !empty(d[i + sx])) { seen[i + sx] = 1; q[e++] = i + sx; }
      if (y > 0 && !seen[i - lay] && !empty(d[i - lay])) { seen[i - lay] = 1; q[e++] = i - lay; } if (y < sy - 1 && !seen[i + lay] && !empty(d[i + lay])) { seen[i + lay] = 1; q[e++] = i + lay; } }
    let n = 0; for (let i = 0; i < d.length; i++) if (!empty(d[i]) && !seen[i]) { d[i] = 0; n++; }
    if (name) W.dropped[name] = (W.dropped[name] || 0) + n; return v;
  };
  const def = (name, fn, o = {}) => K.def(name, (vr, rng) => settle(fn(vr, rng), name + '#' + vr), o);
  // fill straight up from (x,y,z) with m until something solid is met (props, struts, ridge posts)
  const joinUp = (v, x, y, z, m = M.beam, max = 40) => { let k = y; while (k < v.sy && k - y < max && empty(v.get(x, k, z))) k++; if (k < v.sy && k - y < max && !empty(v.get(x, k, z))) for (let q = y; q < k; q++) v.set(x, q, z, m); };
  const joinDown = (v, x, y, z, m = M.beam, max = 60) => { let k = y; while (k >= 0 && y - k < max && empty(v.get(x, k, z))) k--; if (k >= 0 && y - k < max) for (let q = k + 1; q <= y; q++) v.set(x, q, z, m); };
  /* roof over a wall footprint. o: x,z,w,d (walls), top (row of the wall plate), ov, pitch, type, axis, mat, curve, lift, th, wall, ridge */
  const roofOn = (v, o) => {
    const ov = o.ov ?? 4, x = o.x - ov, z = o.z - ov, w = o.w + 2 * ov, d = o.d + 2 * ov, ax = o.axis || (o.w >= o.d ? 'x' : 'z'), Wd = ax === 'x' ? d : w, T = (Wd - 1) / 2;
    const rise = Math.round(T * (o.pitch ?? .62)), c = o.curve ?? .25, th = o.th ?? 2, q = Math.min(1, ov / T), fo = Math.round(rise * ((1 - c) * q + c * q * q)), type = o.type || 'gable';
    const y = o.top + th - fo;
    const H = v.roof({ x, z, w, d, y, rise, type, axis: ax, mat: o.mat || 'kawara', curve: c, lift: o.lift || 0, thick: th, wall: o.wall, wallIn: o.wall && type === 'gable' ? [ov, ov] : undefined, g: o.g, ridge: o.ridge, under: o.under, over: o.over, ridgeH: o.ridgeH ?? (Wd < 24 ? 1 : 2) });
    for (let a = o.x; a < o.x + o.w; a++) for (const c2 of [o.z, o.z + o.d - 1]) joinUp(v, a, o.top + 1, c2, o.prop || M.beam, 30);
    for (let c2 = o.z; c2 < o.z + o.d; c2++) for (const a of [o.x, o.x + o.w - 1]) joinUp(v, a, o.top + 1, c2, o.prop || M.beam, 30);
    // king posts on the centre line hold the ridge
    if (ax === 'x') for (let a = o.x + 2; a < o.x + o.w - 2; a += 6) joinUp(v, a, o.top + 1, o.z + (o.d >> 1), M.beam, 40); else for (let c2 = o.z + 2; c2 < o.z + o.d - 2; c2 += 6) joinUp(v, o.x + (o.w >> 1), o.top + 1, c2, M.beam, 40);
    return H;
  };
  /* a framed Japanese building. o: x,z,w,d footprint (cells), y floor row, h wall height, post, lower, upper, koshi (height of the board skirt),
     base (foundation material), floor, doors [{s:'f'|'b'|'l'|'r', at, w, h, m}], wins [{s, at, w, h, yb, m}], roof {...roofOn}, eaveLamp */
  const hut = (v, o) => {
    const { x, z, w, d, y } = o, h = o.h ?? 11, P = o.post ?? M.beam, top = y + h, lower = o.lower ?? M.cedarV, upper = o.upper ?? M.plaster, kosh = o.koshi ?? 4;
    v.box(x, 0, z, w, y, d, (a, b, c) => a === x || a === x + w - 1 || c === z || c === z + d - 1 ? (o.base ?? M.ishigaki) : b === y - 1 && (a - x) % 3 === 0 ? M.beam : undefined);
    v.box(x, y, z, w, 1, d, o.floor ?? M.floor);
    v.box(x + 1, y + 1, z + 1, w - 2, h - 1, d - 2, AIR);
    v.walls(x, y + 1, z, w, h - 1, d, (a, b, c) => b - y <= kosh ? lower : upper);
    const pts = (a0, n) => { const r = []; for (let a = 0; a < n; a += 6) r.push(a0 + a); if (r[r.length - 1] !== a0 + n - 1) r.push(a0 + n - 1); return r; };
    for (const a of pts(x, w)) for (const c of [z, z + d - 1]) v.box(a, y + 1, c, 1, h, 1, P);
    for (const c of pts(z, d)) for (const a of [x, x + w - 1]) v.box(a, y + 1, c, 1, h, 1, P);
    v.walls(x, top, z, w, 1, d, P); if (h > 9) v.walls(x, y + 9, z, w, 1, d, P);
    const at = (s, a, b, ww, hh, m) => { // opening on a side, a = offset along the wall, b = height above the floor
      if (s === 'f') v.box(x + a, y + b, z + d - 1, ww, hh, 1, m); else if (s === 'b') v.box(x + a, y + b, z, ww, hh, 1, m); else if (s === 'l') v.box(x, y + b, z + a, 1, hh, ww, m); else v.box(x + w - 1, y + b, z + a, 1, hh, ww, m); };
    for (const dr of o.doors || []) { at(dr.s, dr.at, 1, dr.w ?? 5, dr.h ?? 8, dr.m ?? AIR);
      if (y > 1 && dr.step !== false) { const ww = dr.w ?? 5; if (dr.s === 'f') v.box(x + dr.at, 0, z + d, ww, y, 2, M.granite); else if (dr.s === 'b') v.box(x + dr.at, 0, z - 2, ww, y, 2, M.granite); else if (dr.s === 'l') v.box(x - 2, 0, z + dr.at, 2, y, ww, M.granite); else v.box(x + w, 0, z + dr.at, 2, y, ww, M.granite); } }
    for (const wi of o.wins || []) at(wi.s, wi.at, wi.yb ?? 4, wi.w ?? 3, wi.h ?? 3, wi.m ?? M.lattice);
    if (o.roof !== false) roofOn(v, { x, z, w, d, top, ...(o.roof || {}) });
    return top;
  };
  // small furniture
  const pot = (v, x, y, z, m, h = 1) => v.box(x, y, z, 1, h, 1, m);
  const shelf = (v, x, y, z, len, axis, rows, rng, wares) => { // boards against a wall, posts at the ends, pots on top
    for (let r = 0; r < rows; r++) { const yy = y + 2 + r * 3; if (axis === 'x') v.box(x, yy, z, len, 1, 1, M.cedar); else v.box(x, yy, z, 1, 1, len, M.cedar);
      for (let i = 0; i < len; i++) if (rng.chance(.6)) { const m = rng.pick(wares); if (axis === 'x') pot(v, x + i, yy + 1, z, m, rng.chance(.3) ? 2 : 1); else pot(v, x, yy + 1, z + i, m, rng.chance(.3) ? 2 : 1); } }
    const yT = y + 2 + (rows - 1) * 3; if (axis === 'x') { v.box(x, y, z, 1, yT - y + 1, 1, M.beam); v.box(x + len - 1, y, z, 1, yT - y + 1, 1, M.beam); } else { v.box(x, y, z, 1, yT - y + 1, 1, M.beam); v.box(x, y, z + len - 1, 1, yT - y + 1, 1, M.beam); }
  };
  const andon = (v, x, y, z) => { v.set(x, y, z, M.beam); v.set(x, y + 1, z, M.shojiL); v.set(x, y + 2, z, M.beam); };
  const futon = (v, x, y, z, m = M.indigo) => { v.box(x, y, z, 4, 1, 7, M.linen); v.box(x, y, z + 2, 4, 1, 5, m); };
  const irori = (v, x, y, z, s = 3) => { v.box(x - 1, y, z - 1, s + 2, 1, s + 2, M.beam); v.box(x, y - 1, z, s, 2, s, M.ash); v.box(x + (s >> 1), y, z + (s >> 1), 1, 1, 1, M.ember); };
  const stoneLantern = (v, x, y, z, lit = true) => { // ishi-doro, 2 m: base, shaft, fire box, cap
    v.box(x - 1, y, z - 1, 3, 1, 3, M.granite); v.box(x, y + 1, z, 1, 3, 1, M.granite); v.box(x - 1, y + 4, z - 1, 3, 1, 3, M.granite);
    v.box(x - 1, y + 5, z - 1, 3, 2, 3, (a, b, c) => a === x && c === z ? (lit ? M.lanternW : M.granite) : (a === x || c === z) ? (b === y + 5 ? M.granite : AIR) : M.granite);
    v.box(x - 2, y + 7, z - 2, 5, 1, 5, M.graniteD); v.box(x - 1, y + 8, z - 1, 3, 1, 3, M.graniteD); v.set(x, y + 9, z, M.graniteD); };
  const hangLamp = (v, x, y, z, m = M.lanternR) => { v.set(x, y, z, M.iron); v.set(x, y - 1, z, m); v.set(x, y - 2, z, m); };
  const bambooFence = (v, x0, z0, x1, z1, y, h = 6) => { // kenninji-gaki: split bamboo on posts, rope bindings
    const n = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0)), dx = Math.sign(x1 - x0), dz = Math.sign(z1 - z0);
    for (let i = 0; i <= n; i++) { const x = x0 + dx * i, z = z0 + dz * i; v.box(x, y, z, 1, h, 1, i % 8 === 0 ? M.beam : M.bamboo); v.set(x, y + 2, z, M.rope); if (h > 4) v.set(x, y + h - 2, z, M.rope); }
  };

  /* ---------- 6. fire baskets ---------- */
  // straight rod that stays face-connected (no diagonal gaps)
  const rod = (v, a, b, m, t = 0) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * 3) + 1; let p = null;
    for (let i = 0; i <= n; i++) { const q = [0, 1, 2].map(k => Math.round(a[k] + (b[k] - a[k]) * i / n)); if (p) { const c = p.slice(); for (let k = 0; k < 3; k++) while (c[k] !== q[k]) { c[k] += Math.sign(q[k] - c[k]); v.set(c[0], c[1], c[2], m); } } v.set(q[0], q[1], q[2], m); if (t) v.set(q[0], q[1] - 1, q[2], m); p = q; } };
  W.rod = rod;
  // cresset: three poles crossed and lashed at 3.8 m, an open iron basket in the fork, fire 5 m up
  const basket = lit => { const S = 15, c = 7, v = new K.Vox(S, 27, S); v.ax = c; v.az = c; v.ay = 2;
    v.box(c - 1, 0, c - 1, 3, 2, 3, M.graniteD); const X = 17;
    for (let i = 0; i < 3; i++) { const a = Math.PI / 2 + i * 2 * Math.PI / 3, f = [c + Math.cos(a) * 6, 0, c + Math.sin(a) * 6], e = [0, 1, 2].map(k => f[k] + ([c, X, c][k] - f[k]) * 20 / X);
      rod(v, f, e, M.beamL); v.box(Math.round(f[0]) - 1, 0, Math.round(f[2]) - 1, 2, 2, 2, M.graniteD); }
    v.box(c - 1, X - 1, c - 1, 3, 2, 3, M.rope); v.box(c, X + 1, c, 1, 2, 1, M.iron);
    v.cyl(c, X + 3, c, 1.6, 1, M.iron);
    for (let y = X + 4; y <= X + 8; y++) { const r = 1.8 + (y - X - 4) * .45; v.cyl(c, y, c, r + .5, 1, (a2, b2, c2) => { const d = Math.hypot(a2 - c, c2 - c); if (d > r - .5) { const ang = Math.round(Math.atan2(c2 - c, a2 - c) / (Math.PI / 4)); return y === X + 4 || y === X + 8 || y === X + 6 || (ang & 1) === 0 ? M.iron : undefined; }
      return lit ? (y < X + 6 ? M.ember : (K.h3(a2, b2, c2, 1) < .7 ? M.fire : M.ember)) : (y < X + 6 ? M.charcoal : undefined); }); }
    if (lit) { v.box(c - 1, X + 9, c - 1, 3, 1, 3, M.fire); v.box(c, X + 9, c, 1, 2, 1, M.fire); v.set(c + 1, X + 10, c, M.fire); }
    return v; };
  def('fire.basket', () => basket(true)); def('fire.basketOff', () => basket(false));

  /* ---------- 5. roadside things ---------- */
  def('wild.waystone', (vr, rng) => { const v = new K.Vox(9, 14, 7); v.ay = 2; v.ax = 4; v.az = 3;
    v.box(1, 0, 1, 7, 2, 5, M.graniteD); v.box(2, 2, 2, 5, 1, 3, M.granite);
    const hgt = 8 + vr * 2; v.box(3, 3, 3, 3, hgt, 1, vr === 1 ? M.mossrock : M.granite); v.box(3, 3, 2, 3, hgt - 1, 1, M.granite); v.set(4, 3 + hgt, 3, M.granite);
    for (let y = 5; y < 3 + hgt - 1; y += 2) v.set(4, y, 4, M.graniteD);   // carved characters
    if (vr === 2) { v.set(2, 2, 5, M.glazeB); v.set(6, 2, 5, M.glazeB); v.set(2, 3, 5, M.persimmon); }  // offerings
    return v; }, { variants: 3 });
  // stone jizo with straw hats and red bibs: 1-3 figures on a plinth
  const jizo = (v, x, y, z, s = 1) => { v.box(x - 1, y, z - 1, 3, 3, 3, M.granite); v.box(x - 1, y + 3, z - 1, 3, 1, 3, M.crimson); v.box(x - 1, y + 4, z - 1, 3, 2, 3, M.granite);
    v.set(x - 2, y + 6, z, AIR); v.box(x - 2, y + 6, z - 2, 5, 1, 5, M.straw); v.box(x - 1, y + 7, z - 1, 3, 1, 3, M.straw); v.set(x, y + 8, z, M.straw); };
  def('wild.jizo', (vr, rng) => { const n = vr + 1, v = new K.Vox(6 * n + 3, 12, 9); v.ay = 2; v.ax = v.sx >> 1; v.az = 4;
    v.box(0, 0, 1, v.sx, 3, 7, M.graniteD); v.box(1, 3, 2, v.sx - 2, 1, 5, M.mossrock);
    for (let i = 0; i < n; i++) jizo(v, 4 + 6 * i, 4, 4);
    v.set(1, 4, 6, M.glazeB); v.set(v.sx - 2, 4, 6, M.persimmon); return v; }, { variants: 3 });
  // kilometre post: square timber, small gable cap
  def('wild.marker', (vr) => { const v = new K.Vox(5, 18, 5); v.ay = 3; v.ax = 2; v.az = 2;
    v.box(1, 0, 1, 3, 3, 3, M.graniteD); v.box(2, 3, 2, 1, 12, 1, M.cedarD); v.box(2, 6 + vr, 3, 1, 5, 1, M.linen);
    v.box(0, 15, 1, 5, 1, 3, M.shingle); v.box(1, 16, 2, 3, 1, 1, M.shingle); v.set(2, 15, 2, M.cedarD); return v; }, { variants: 3 });
  // two-wheeled hand cart with bales or jars
  def('wild.cart', (vr, rng) => { const v = new K.Vox(10, 12, 20); v.ay = 1; v.ax = 5; v.az = 10;
    for (const x of [0, 9]) { v.cyl(x, 0, 7, 3.5, 1, M.cedarD); for (let y = 0; y < 8; y++) for (let z = 3; z < 12; z++) { const r = Math.hypot(y - 3.5, z - 7); if (r < 4 && (r > 3 || Math.abs(y - 3.5) < .6 || Math.abs(z - 7) < .6)) v.set(x, y, z, M.cedarD); } }
    for (let y = 0; y < 8; y++) for (let z = 3; z < 12; z++) for (const x of [0, 9]) if (Math.hypot(y - 3.5, z - 7) >= 4) v.set(x, y, z, 0);
    v.box(1, 3, 7, 8, 1, 1, M.iron); v.box(1, 4, 1, 8, 1, 15, M.cedar); v.box(2, 4, 16, 1, 1, 4, M.beam); v.box(7, 4, 16, 1, 1, 4, M.beam); v.box(2, 4, 19, 6, 1, 1, M.beam);
    v.box(1, 5, 1, 1, 2, 15, M.cedar); v.box(8, 5, 1, 1, 2, 15, M.cedar);
    if (vr === 0) { v.box(2, 5, 2, 6, 3, 5, M.straw); v.box(2, 5, 8, 6, 3, 5, M.straw); v.box(3, 8, 4, 4, 2, 6, M.straw); }
    else { for (let i = 0; i < 6; i++) pot(v, 2 + (i % 3) * 2, 5, 3 + (i >> 1) * 4 % 12, i % 2 ? M.jar : M.glazeB, 2); v.box(2, 5, 13, 6, 2, 2, M.logend); }
    v.box(2, 0, 17, 1, 4, 1, M.beam); return v; }, { variants: 2 });
  // rustic fence: posts, two rails
  def('wild.fence', (vr) => { const n = 24 + vr * 8, v = new K.Vox(n, 8, 3); v.ay = 2; v.ax = n >> 1; v.az = 1;
    for (let x = 0; x < n; x += 6) v.box(x, 0, 1, 1, 7, 1, M.cedarD); v.box(n - 1, 0, 1, 1, 7, 1, M.cedarD);
    v.box(0, 4, 1, n, 1, 1, M.cedar); v.box(0, 6, 1, n, 1, 1, M.cedar); return v; }, { variants: 2 });
  // view terrace: stone platform with bench, pine rail, lantern
  def('wild.terrace', (vr, rng) => { const v = new K.Vox(26, 16, 20); v.ay = 4; v.ax = 13; v.az = 10;
    v.box(0, 0, 0, 26, 4, 20, (a, b, c) => b < 3 || a === 0 || a === 25 || c === 0 || c === 19 ? M.ishigaki : M.dirt); v.box(1, 3, 1, 24, 1, 18, M.flag);
    v.rail(0, 19, 25, 19, 4, M.cedarD, 4, 5); v.rail(0, 0, 0, 19, 4, M.cedarD, 4, 5); v.rail(25, 0, 25, 19, 4, M.cedarD, 4, 5);
    for (const x of [4, 15]) { v.box(x, 4, 13, 7, 2, 1, M.beam); v.box(x, 6, 12, 7, 1, 4, M.cedar); v.box(x, 7, 12, 7, 1, 4, vr ? M.crimson : M.cedar); }
    stoneLantern(v, 22, 4, 4); return v; }, { variants: 2 });
  // roadside tea stall (chaya): open-front shed, benches with red cloth, kettle hearth, noren, lantern
  def('wild.teastall', (vr, rng) => { const v = new K.Vox(36, 30, 30); v.ay = 2; v.ax = 18; v.az = 15;
    const x = 6, z = 5, w = 24, d = 16, y = 2, h = 11;
    v.box(x, 0, z, w, 2, d, M.graniteD); v.box(x, y, z, w, 1, d, M.mud);
    for (const a of [x, x + 6, x + 12, x + 18, x + w - 1]) { v.box(a, y + 1, z, 1, h, 1, M.beam); v.box(a, y + 1, z + d - 1, 1, h, 1, M.beam); }
    v.box(x, y + 1, z, w, h - 1, 1, (a, b) => b < 7 ? M.cedarV : M.mudwall); v.box(x, y + 1, z, 1, h - 1, d, M.cedarV); v.box(x + w - 1, y + 1, z, 1, h - 1, d - 6, M.cedarV);
    v.walls(x, y + h, z, w, 1, d, M.beam);
    roofOn(v, { x, z, w, d, top: y + h, ov: 5, pitch: .55, type: vr ? 'irimoya' : 'gable', mat: vr ? 'thatch' : 'shingle', th: vr ? 3 : 2, wall: M.cedarV });
    // noren curtain hanging at the front beam
    for (let a = x + 2; a < x + w - 2; a++) if (a % 6 !== 0) v.box(a, y + h - 3, z + d - 1, 1, 3, 1, (a >> 1) % 2 ? M.indigo : M.linen);
    // benches outside and inside, red felt
    for (const [bx, bz] of [[x + 2, z + d + 2], [x + 13, z + d + 2], [x + 3, z + 7]]) { v.box(bx, 0, bz, 1, 4, 1, M.beam); v.box(bx + 8, 0, bz, 1, 4, 1, M.beam); v.box(bx, 4, bz - 1, 9, 1, 3, M.cedar); v.box(bx, 5, bz - 1, 9, 1, 3, M.crimson); }
    // kettle hearth (kamado) at the back
    v.box(x + 15, y + 1, z + 1, 6, 4, 4, M.mudwall); v.box(x + 17, y + 2, z + 4, 2, 2, 1, M.ember); v.box(x + 17, y + 5, z + 2, 2, 2, 2, M.iron);
    shelf(v, x + 2, y + 1, z + 1, 10, 'x', 2, rng, [M.glazeB, M.glazeG, M.bisque, M.jar]);
    // big red umbrella (nodate-gasa) outside
    v.box(x + w + 2, 0, z + d + 3, 1, 12, 1, M.bamboo); v.cyl(x + w + 2, 12, z + d + 3, 4.5, 1, M.crimson); v.cyl(x + w + 2, 13, z + d + 3, 2.5, 1, M.crimson);
    // hanging lantern + sign board
    hangLamp(v, x + 1, y + h - 1, z + d, M.lanternR); v.set(x + 1, y + h - 1, z + d - 1, M.beam);
    v.box(x + w - 1, y + 1, z + d, 1, 9, 1, M.beam); v.box(x + w - 1, y + 3, z + d + 1, 1, 6, 1, M.linen);
    return v; }, { variants: 2 });
  // bridge: timber (variant even) or stone arch (odd), length from the variant: 16,20,24,28,32 m. Runs along z, deck top row = ay-1
  const BRL = [16, 20, 24, 28, 32];
  def('wild.bridge', (vr) => { const stone = vr % 2 === 1, L = BRL[vr >> 1] * 4, wd = stone ? 18 : 16, v = new K.Vox(wd + 4, 40, L); v.ax = (wd + 4) >> 1; v.az = L >> 1; v.ay = 28;
    const deck = 27, arch = z => Math.round(Math.sin(Math.PI * z / (L - 1)) * (stone ? 6 : 4));
    for (let z = 0; z < L; z++) { const y = deck + arch(z);
      if (stone) { v.box(2, y - 3, z, wd, 4, 1, M.granite); v.box(2, y, z, wd, 1, 1, M.flag); v.box(2, y + 1, z, 1, 4, 1, M.granite); v.box(wd + 1, y + 1, z, 1, 4, 1, M.granite); if (z % 8 === 0) { v.box(2, y + 5, z, 1, 1, 1, M.granite); v.box(wd + 1, y + 5, z, 1, 1, 1, M.granite); }
        const ab = z < 16 || z >= L - 16; if (ab) v.box(2, 0, z, wd, y - 3, 1, M.ishigaki); }
      else { v.box(2, y, z, wd, 1, 1, M.floor); v.box(3, y - 2, z, 1, 2, 1, M.beam); v.box(wd, y - 2, z, 1, 2, 1, M.beam); v.box(wd >> 1, y - 2, z, 2, 2, 1, M.beam);
        v.box(2, y + 1, z, 1, 1, 1, M.lacquer); v.box(wd + 1, y + 1, z, 1, 1, 1, M.lacquer); v.box(2, y + 4, z, 1, 1, 1, M.lacquer); v.box(wd + 1, y + 4, z, 1, 1, 1, M.lacquer);
        if (z % 10 === 0 || z === L - 1) { v.box(2, y + 1, z, 1, 5, 1, M.lacquer); v.box(wd + 1, y + 1, z, 1, 5, 1, M.lacquer); }
        if (z % 20 === 10 || z < 3 || z > L - 4) { v.box(3, 0, z, 2, y - 2, 2, M.beam); v.box(wd - 1, 0, z, 2, y - 2, 2, M.beam); v.box(wd >> 1, 0, z, 2, y - 2, 2, M.beam); v.box(3, y - 8, z, wd - 2, 1, 1, M.beam); } } }
    if (!stone) { v.box(2, deck + 6, 0, 1, 1, 1, M.bronze); v.box(wd + 1, deck + 6, L - 1, 1, 1, 1, M.bronze); }   // giboshi caps
    return v; }, { variants: 10 });

  /* ---------- placement helpers ---------- */
  const NB = {}; // name -> placements made by this file (for the report / debugging)
  W.placed = NB;
  const put = (add, n, x, z, o) => { const p = add(n, x, z, o); (NB[n] = NB[n] || []).push(p); return p; };
  const faceTo = (dx, dz) => Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 1 : 3) : (dz > 0 ? 0 : 2);
  const segDist = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, t = K.sat(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)); return Math.hypot(x - ax - dx * t, z - az - dz * t); };
  const nearRoad = (x, z, m) => { for (const R of K.ROADS) { const P = R.pts || R.p; for (let i = 0; i + 1 < P.length; i++) if (segDist(x, z, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1]) < m + R.w / 2) return true; } return false; };
  const lo = {}; const gnd = (x, z) => K.landNoRoad(x, z, lo).h;
  W.gnd = gnd;

  /* ---------- 1. the Bamboo Sea ---------- */
  // sukiya tea house in its own two-part dewy garden (roji). Front gate at +z.
  def('wild.teahouse', (vr, rng) => { const S = 88, v = new K.Vox(S, 40, S); v.ay = 2; v.ax = S >> 1; v.az = S >> 1;
    v.box(0, 0, 0, S, 1, S, M.dirt); v.box(0, 1, 0, S, 1, S, (a, b, c) => K.h2(a >> 2, c >> 2, 31) < .18 ? M.grassD : M.moss);
    // raked gravel court with three standing stones
    v.box(56, 1, 52, 27, 1, 28, M.rake); for (const [x, z, r, h] of [[63, 60, 3, 4], [74, 70, 2.2, 3], [70, 57, 1.6, 2]]) v.ball(x, 1, z, r, h, r * .8, M.mossrock);
    v.ball(78, 1, 58, 3, 1.2, 2.5, M.moss);
    // perimeter fence with the outer gate, inner fence with the middle gate
    bambooFence(v, 0, 0, S - 1, 0, 2, 7); bambooFence(v, 0, 0, 0, S - 1, 2, 7); bambooFence(v, S - 1, 0, S - 1, S - 1, 2, 7);
    bambooFence(v, 0, S - 1, 38, S - 1, 2, 7); bambooFence(v, 49, S - 1, S - 1, S - 1, 2, 7);
    bambooFence(v, 1, 46, 40, 46, 2, 5); bambooFence(v, 47, 46, S - 2, 46, 2, 5);
    for (const x of [39, 48]) v.box(x, 2, 85, 1, 12, 3, M.barkP);
    v.box(37, 13, 84, 14, 1, 4, M.beam); roofOn(v, { x: 39, z: 85, w: 10, d: 3, top: 13, ov: 2, pitch: .7, mat: 'shingle', axis: 'x' });
    for (const x of [40, 47]) v.box(x, 2, 46, 1, 9, 1, M.barkP); v.box(39, 11, 46, 10, 1, 1, M.bamboo);
    for (let a = 0; a < S; a++) for (const [x, z] of [[a, 0], [0, a], [S - 1, a], [a, S - 1]]) if (v.get(x, 8, z) === M.bamboo) { v.set(x, 8, z, M.thatchD); v.set(x, 7, z, M.rope); }
    const maple = (x, z, h, m) => { rod(v, [x, 2, z], [x + 1, h, z - 1], M.bark); rod(v, [x, h - 3, z], [x - 4, h, z + 2], M.bark); rod(v, [x, h - 2, z], [x + 4, h + 1, z + 1], M.bark);
      for (const [dx, dy, dz, r] of [[1, 2, -1, 4], [-4, 1, 2, 3], [4, 2, 1, 3], [0, 4, 0, 3]]) v.ball(x + dx, h + dy, z + dz, r, 2.2, r, (a, b, c) => K.h3(a, b, c, 6) < .7 && empty(v.get(a, b, c)) ? m : undefined); };
    maple(20, 30, 17, M.maple); maple(70, 22, 15, M.mapleO); maple(12, 76, 14, M.maple);
    for (const [x, z, r] of [[26, 40, 3], [56, 40, 2.5], [8, 40, 3], [60, 12, 3], [80, 40, 2.5], [24, 14, 2.5], [52, 70, 2], [6, 6, 3]]) v.ball(x, 2, z, r, 2, r * .8, (a, b, c) => b >= 2 && empty(v.get(a, b, c)) ? (K.h3(a, b, c, 2) < .3 ? M.leafL : M.leafG) : undefined);
    // stepping stones: gate -> middle gate -> basin -> crawl-in door
    const st = [[43, 82], [45, 77], [42, 72], [44, 67], [41, 62], [44, 57], [42, 52], [44, 47], [42, 42], [45, 38], [41, 31], [38, 27], [35, 24]];
    for (const [x, z] of st) v.box(x - 1, 1, z - 1, 3 + (x & 1), 2, 3, M.granite);
    v.box(33, 1, 22, 4, 3, 2, M.granite);                                                 // the tall step stone at the crawl-in door
    // waiting bench (koshikake machiai)
    { const x = 6, z = 56, w = 20, d = 8; v.box(x, 1, z, w, 1, d, M.flag); v.box(x, 2, z, w, 10, 1, (a, b) => b < 4 ? M.cedarV : M.mudwall); v.box(x, 2, z, 1, 10, d, M.mudwall);
      for (const a of [x, x + 9, x + w - 1]) v.box(a, 2, z + d - 1, 1, 10, 1, M.barkP); v.box(x + w - 1, 2, z, 1, 10, 1, M.barkP);
      v.box(x + 1, 2, z + 2, w - 2, 3, 1, M.beam); v.box(x + 1, 5, z + 1, w - 2, 1, 3, M.cedar); v.walls(x, 12, z, w, 1, d, M.beam);
      roofOn(v, { x, z, w, d, top: 12, ov: 3, pitch: .5, mat: 'shingle', axis: 'x' }); v.box(x + 3, 6, z + 1, 2, 1, 1, M.straw); }
    stoneLantern(v, 30, 2, 66); stoneLantern(v, 34, 2, 80, true); stoneLantern(v, 52, 2, 32);
    // stone basin (tsukubai) with a bamboo spout
    v.box(44, 2, 31, 4, 3, 4, M.granite); v.box(45, 4, 32, 2, 1, 2, M.spring); v.box(43, 2, 36, 5, 1, 2, M.granite); v.box(41, 2, 31, 2, 2, 3, M.mossrock); v.box(48, 2, 30, 2, 1, 3, M.mossrock);
    v.box(41, 2, 33, 1, 7, 1, M.bamboo); v.box(41, 8, 33, 5, 1, 1, M.bamboo); v.box(46, 7, 33, 1, 1, 1, M.bamboo);
    // the hut: 4.5-mat tea room + preparation room (mizuya)
    const x = 30, z = 8, w = 22, d = 14, y = 4, h = 10;
    const top = hut(v, { x, z, w, d, y, h, post: M.barkP, lower: M.mudwall, upper: M.mudwall, koshi: 3, base: M.mossrock, floor: M.floor,
      doors: [{ s: 'l', at: 3, w: 4, h: 8 }, { s: 'r', at: 3, w: 5, h: 8 }],
      wins: [{ s: 'f', at: 7, w: 3, h: 3, yb: 5, m: M.lattice }, { s: 'f', at: 11, w: 3, h: 2, yb: 2, m: M.lattice }, { s: 'f', at: 16, w: 4, h: 3, yb: 4, m: M.shojiL }, { s: 'b', at: 17, w: 3, h: 3, yb: 4, m: M.lattice }],
      roof: { ov: 5, pitch: .8, type: 'irimoya', mat: 'thatch', th: 3, axis: 'x', curve: .15 } });
    v.box(x + 3, y + 1, z + d - 1, 3, 3, 1, AIR);                                           // nijiriguchi, the crawl-in door
    v.box(x + 3, y + 4, z + d - 1, 3, 1, 1, M.beam);
    v.box(x + 1, y, z + 1, 13, 1, 12, M.tatami); for (let c = z + 1; c < z + d - 1; c += 4) v.box(x + 1, y, c, 13, 1, 1, M.tatami);
    v.box(x + 14, y + 1, z + 1, 1, h - 1, d - 2, M.mudwall); v.box(x + 14, y + 1, z + 8, 1, 8, 4, AIR); v.box(x + 14, y + 9, z + 1, 1, 1, d - 2, M.beamL); // partition + sadoguchi
    // tokonoma alcove: raised board, natural log post, scroll, vase
    v.box(x + 1, y + 1, z + 1, 7, 1, 3, M.hinoki); v.box(x + 8, y + 1, z + 1, 1, h - 2, 2, M.mudwall); v.box(x + 8, y + 1, z + 3, 1, h - 1, 1, M.barkP); v.box(x + 1, y + 7, z + 3, 7, 1, 1, M.beamL);
    v.box(x + 3, y + 3, z + 1, 2, 4, 1, M.linen); v.set(x + 6, y + 2, z + 2, M.glazeG); v.set(x + 6, y + 3, z + 2, M.maple);
    // sunken hearth (ro) with kettle, paper lantern
    v.box(x + 9, y - 1, z + 7, 2, 2, 2, M.ash); v.box(x + 9, y, z + 7, 2, 1, 2, M.ember); v.box(x + 9, y + 1, z + 7, 1, 1, 1, M.iron);
    andon(v, x + 12, y + 1, z + 2);
    // mizuya: shelves of tea ware, water jar, stone sink
    shelf(v, x + 15, y + 1, z + 1, 6, 'x', 3, rng, [M.glazeB, M.glazeG, M.bisque, M.bamboo]); v.box(x + 18, y + 1, z + 10, 2, 3, 2, M.glazeB); v.box(x + 15, y + 1, z + 10, 3, 2, 2, M.granite); v.set(x + 16, y + 2, z + 10, M.spring);
    // ceiling in the tea room (reed-and-board), skylight strip
    v.box(x + 1, top - 1, z + 1, 13, 1, d - 2, (a, b, c) => (a + c) % 5 === 0 ? M.bamboo : M.hinoki);
    return v; });
  // straight gravel path between low bamboo fences; v0 = 8 m, v1 = 4 m. Runs along z.
  def('wild.fencepath', (vr, rng) => { const L = vr ? 16 : 32, v = new K.Vox(18, 12, L); v.ay = 2; v.ax = 9; v.az = L >> 1;
    v.box(0, 0, 0, 18, 1, L, M.dirt); v.box(0, 1, 0, 18, 1, L, M.moss); v.box(3, 1, 0, 12, 1, L, M.gravel); for (let z = 1; z < L; z += 5) v.box(7, 1, z, 4, 1, 2, M.flag);
    for (const x of [2, 15]) { for (let z = 0; z < L; z++) { v.box(x, 2, z, 1, 6, 1, z % 8 === 0 ? M.beam : M.bamboo); v.set(x, 3, z, M.straw); v.set(x, 6, z, M.straw); } }
    if (!vr) { v.box(1, 2, 12, 1, 8, 1, M.bamboo); v.set(1, 10, 12, M.lanternW); v.set(1, 9, 12, M.bamboo); } return v; }, { variants: 2 });
  // slab bridge over the brook: 6 m along z, deck flush with the ground at both ends
  def('wild.stonebridge', (vr) => { const L = 26, v = new K.Vox(9, 12, L); v.ay = 4; v.ax = 4; v.az = L >> 1;
    for (let z = 0; z < L; z++) { const a = Math.round(2 * Math.sin(Math.PI * z / (L - 1))); v.box(1, 2 + a, z, 7, 2, 1, M.granite); v.box(1, 4 + a, z, 1, 1, 1, M.graniteD); v.box(7, 4 + a, z, 1, 1, 1, M.graniteD); if (z < 6 || z >= L - 6) v.box(0, 0, z, 9, 2 + a, 1, M.ishigaki); }
    if (vr) { v.box(0, 4, 0, 1, 4, 1, M.graniteD); v.box(8, 4, 0, 1, 4, 1, M.graniteD); } return v; }, { variants: 2 });
  // hermit's hut: one 3 m room, veranda, hearth, woodpile, vegetable rows, spout
  def('wild.hermit', (vr, rng) => { const v = new K.Vox(34, 30, 34); v.ay = 2; v.ax = 17; v.az = 17;
    v.box(0, 1, 0, 34, 1, 34, M.moss); v.box(4, 1, 26, 10, 1, 8, M.path);
    const x = 9, z = 6, w = 14, d = 13, y = 4;
    hut(v, { x, z, w, d, y, h: 10, post: M.barkD, lower: M.cedarD, upper: M.mudwall, koshi: 4, base: M.mossrock,
      doors: [{ s: 'f', at: 4, w: 5, h: 8 }], wins: [{ s: 'l', at: 4, w: 4, h: 3, yb: 4 }, { s: 'r', at: 4, w: 4, h: 3, yb: 4, m: M.shojiL }],
      roof: { ov: 5, pitch: .95, type: 'hip', mat: 'thatchD', th: 3, axis: 'x', curve: .1 } });
    v.box(x, y, z + d, w, 1, 4, M.cedar); for (const a of [x, x + w - 1]) v.box(a, 0, z + d + 3, 1, y, 1, M.barkD);   // veranda
    irori(v, x + 5, y, z + 5, 3); futon(v, x + 1, y + 1, z + 1, M.pinecloth); v.box(x + 10, y + 1, z + 1, 3, 3, 1, M.linen); v.box(x + 10, y + 4, z + 1, 3, 1, 1, M.cedar);
    v.box(x + 11, y + 1, z + 9, 2, 2, 2, M.glazeB); andon(v, x + 12, y + 1, z + 6);
    hangLamp(v, x + w - 1, y + 9, z + d, M.lanternW); v.set(x + w - 1, y + 9, z + d - 1, M.barkD);
    // woodpile under the eave, water jar, spout, garden rows
    for (let i = 0; i < 9; i++) v.box(x + w + 1, 2, z + 1 + i, 3, 3 + (i % 3), 1, i % 2 ? M.logend : M.bark);
    v.box(x - 4, 2, z + 9, 2, 3, 2, M.jar); v.box(x - 5, 2, z + 4, 1, 8, 1, M.bamboo); v.box(x - 5, 9, z + 4, 1, 1, 4, M.bamboo); v.set(x - 5, 9, z + 8, M.bamboo);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 7; c++) { v.set(21 + c, 1, 26 + r * 2, M.dirt); if ((c + r) % 2 === 0) v.set(21 + c, 2, 26 + r * 2, M.leafG); }
    return v; });

  // the brook that runs through the Bamboo Sea, crossed by two stone bridges
  const BROOK = [[214, 488], [221, 522], [224, 550], [229, 585], [240, 615], [262, 642], [292, 662]];
  let brookLv = null, brookBusy = false;
  const brookLevels = () => { if (brookLv || brookBusy) return brookLv; brookBusy = true; const o = {}; const l = BROOK.map(([x, z]) => K.landNoRoad(x, z, o).h - .6); for (let i = 1; i < l.length; i++) l[i] = Math.min(l[i], l[i - 1] - .25); brookBusy = false; return brookLv = l; };
  W.brookAt = (x, z) => { let best = 1e9, lv = 0; const L = brookLevels(); if (!L) return null; for (let i = 0; i + 1 < BROOK.length; i++) { const [ax, az] = BROOK[i], [bx, bz] = BROOK[i + 1], dx = bx - ax, dz = bz - az, t = K.sat(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)), d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d < best) { best = d; lv = K.lerp(L[i], L[i + 1], t); } } return { d: best, lv }; };
  K.shape(200, 480, 300, 670, (x, z, o) => { if (brookBusy) return; const b = W.brookAt(x + 1.6 * K.noise2(x / 9, z / 9), z); if (!b || b.d > 7) return;
    const hw = 1.3;
    if (b.d < hw) { o.h = Math.min(o.h, b.lv - .25 - .7 * (1 - (b.d / hw) ** 2)); o.w = b.lv; o.top = M.gravel; }
    else { const bank = b.lv + .35 + (b.d - hw) * .25; o.h = K.lerp(bank, o.h, K.smooth(hw, 7, b.d)); if (b.d < hw + 1.2) o.top = M.mossrock; } });

  /* ---------- 2. the Elder Cedars ---------- */
  // five giant cedars joined by rope bridges at 16-35 m. Platform deck rows are absolute world voxels, so bridges meet them exactly.
  const CED = [
    { x: -372, z: 522, H: 47, R: 8, plats: [101, 110], hut: 110, th: 0.6 },
    { x: -337, z: 522, H: 52, R: 9, plats: [101, 107], th: 2.2 },
    { x: -337, z: 557, H: 58, R: 10, plats: [107, 113], hoist: 107, th: 4.1 },
    { x: -302, z: 557, H: 50, R: 8, plats: [113, 119], th: 1.3 },
    { x: -302, z: 592, H: 55, R: 9, plats: [119, 127], hut: 127, th: 3.0 }];
  const CBR = [[0, 1, 101], [1, 2, 107], [2, 3, 113], [3, 4, 119]], DH = 15;
  W.CEDARS = CED;
  let cedPlan = null;
  const cedarPlan = () => { if (cedPlan) return cedPlan; for (const t of CED) { t.gy = Math.round(gnd(t.x, t.z) * 4) / 4; t.cx = Math.round(t.x * 4); t.cz = Math.round(t.z * 4); t.exits = []; }
    for (const [a, b, L] of CBR) { const A = CED[a], B = CED[b], ax = A.z === B.z ? 'x' : 'z', s = ax === 'x' ? Math.sign(B.x - A.x) : Math.sign(B.z - A.z); A.exits.push({ ax, s, L }); B.exits.push({ ax, s: -s, L }); }
    return cedPlan = CED; };
  def('cedar.giant', (vr, rng) => { const t = cedarPlan()[vr], R = t.R, S = 63, c = 31, ay = 10, HT = t.H * 4, v = new K.Vox(S, ay + HT + 6, S); v.ax = c; v.az = c; v.ay = ay;
    const rows = t.plats.map(L => Math.round(L * 4) - Math.round(t.gy * 4) + ay), rad = y => { const q = (y - ay) / HT; return Math.max(1.2, R * (1 - .72 * q) + R * .45 * Math.exp(-Math.max(0, y - ay) / 10)); };
    const barkAt = (a, b, cc) => K.h3(a, b >> 2, cc, 5) < .12 ? M.barkD : M.barkP;
    // trunk with a slow twist of darker bark, deep roots
    for (let y = 0; y < ay + HT; y++) v.cyl(c, y, c, rad(y), 1, barkAt);
    for (let i = 0; i < 7; i++) { const a = t.th + i * 2 * Math.PI / 7 + rng.range(-.25, .25), L = R + rng.range(9, 16), dx = Math.cos(a), dz = Math.sin(a);
      v.line([c + dx * R * .7, ay + rng.range(8, 16), c + dz * R * .7], [c + dx * L, ay - 1, c + dz * L], 3.2, M.barkP, 1.3); v.line([c + dx * L, ay - 1, c + dz * L], [c + dx * (L + 4), 2, c + dz * (L + 4)], 1.4, M.barkD, 1); }
    // airy crown in layers, kept clear of platforms and bridge lanes
    const clear = (x, y, z) => { for (let k = 0; k < rows.length; k++) { const Y = rows[k]; if (y > Y - 8 && y < Y + 13 && Math.abs(x - c) <= DH + 2 && Math.abs(z - c) <= DH + 2) return true;
      for (const e of t.exits) if (e.L === t.plats[k] && y > Y - 4 && y < Y + 12) { const al = e.ax === 'x' ? (x - c) * e.s : (z - c) * e.s, ac = e.ax === 'x' ? z - c : x - c; if (al > 0 && Math.abs(ac) < 8) return true; } } return false; };
    const y0 = ay + Math.round(HT * (.42 + .1 * (vr % 3) / 2));
    for (let y = y0, n = 0; y < ay + HT - 2; y += 6 + (n % 3) * 2, n++) { const q = (y - y0) / (ay + HT - y0), rr = 26 * Math.pow(1 - q, .9) + 4, k = 3 + Math.round(rr / 5);
      for (let j = 0; j < k; j++) { const a = j * 2 * Math.PI / k + n * 2.4 + rng.range(-.4, .4), dd = rr * rng.range(.45, .85), bx = c + Math.cos(a) * dd, bz = c + Math.sin(a) * dd, by = y + rng.range(-3, 3), cr = rr * rng.range(.26, .42), cy = rng.range(1.8, 3.2);
        if (clear(Math.round(bx), Math.round(by), Math.round(bz))) continue;
        rod(v, [c, y - 4, c], [bx, by, bz], M.barkD);
        v.ball(bx, by + 1, bz, cr, cy, cr, (a2, b2, c2) => empty(v.get(a2, b2, c2)) && K.h3(a2, b2, c2, 9) > .33 && !clear(a2, b2, c2) ? (K.h3(a2 >> 1, b2 >> 1, c2 >> 1, 3) < .25 ? M.leafP : M.leafC) : undefined);
        v.ball(bx, by + cy, bz, cr * .6, cy * .7, cr * .6, (a2, b2, c2) => empty(v.get(a2, b2, c2)) && K.h3(a2, b2, c2, 8) > .4 && !clear(a2, b2, c2) ? M.leafC : undefined); } }
    for (let i = 0; i < 6; i++) { const a = rng.range(0, 6.28), y = ay + rng.range(.18, .4) * HT, L = rng.range(8, 16); if (!clear(c, Math.round(y), c)) rod(v, [c, y, c], [c + Math.cos(a) * (R + L), y + L * .3, c + Math.sin(a) * (R + L)], M.barkD); }
    v.ball(c, ay + HT - 1, c, 3, 5, 3, M.leafC);
    // platforms: deck, joists, knee braces, rope rail with gaps at bridges, hanging lanterns
    rows.forEach((Y, k) => { const L = t.plats[k], gaps = t.exits.filter(e => e.L === L);
      v.box(c - DH, Y, c - DH, 2 * DH + 1, 1, 2 * DH + 1, (a, b, cc) => (a + cc) % 9 === 0 ? M.cedar : M.floor);
      v.box(c - DH, Y - 1, c - DH, 2 * DH + 1, 1, 2 * DH + 1, (a, b, cc) => Math.abs(a - c) === DH || Math.abs(cc - c) === DH || (a - c) % 4 === 0 ? M.beam : undefined);
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r0 = rad(Y - 16) - .5, dx = Math.cos(a), dz = Math.sin(a), f = i % 2 ? DH * 1.3 : DH; v.line([c + dx * r0, Y - 16, c + dz * r0], [c + dx * f * .95, Y - 1, c + dz * f * .95], .7, M.beam); }
      for (let i = -DH; i <= DH; i++) for (const [x, z, side] of [[c + i, c - DH, '-z'], [c + i, c + DH, '+z'], [c - DH, c + i, '-x'], [c + DH, c + i, '+x']]) {
        if (gaps.some(e => (e.s > 0 ? '+' : '-') + e.ax === side) && Math.abs(i) <= 4) continue;
        v.set(x, Y + 4, z, M.rope); if (i % 5 === 0 || Math.abs(i) === DH) v.box(x, Y + 1, z, 1, 4, 1, M.cedarD); }
      for (const [x, z] of [[c - DH, c - DH], [c + DH, c - DH], [c - DH, c + DH], [c + DH, c + DH]]) hangLamp(v, x, Y - 2, z); });
    // lookout hut on a platform: board walls, open window band, shingle hip roof; the trunk runs up through it
    if (t.hut) { const Y = rows[t.plats.indexOf(t.hut)], hw = 11, x = c - hw, z = c - hw, w = 2 * hw + 1;
      v.walls(x, Y + 1, z, w, 10, w, (a, b) => b - Y <= 4 ? M.cedarV : b - Y <= 7 ? AIR : M.cedarV);
      for (let i = 0; i < w; i += 5) for (const [a, b2] of [[x + i, z], [x + i, z + w - 1], [x, z + i], [x + w - 1, z + i]]) v.box(a, Y + 1, b2, 1, 10, 1, M.beam);
      for (const [a, b2] of [[x + w - 1, z], [x + w - 1, z + w - 1], [x, z + w - 1]]) v.box(a, Y + 1, b2, 1, 10, 1, M.beam);
      for (const [a, b2, ww, dd] of [[c - 2, z, 5, 1], [c - 2, z + w - 1, 5, 1], [x, c - 2, 1, 5], [x + w - 1, c - 2, 1, 5]]) v.box(a, Y + 1, b2, ww, 8, dd, AIR);
      v.walls(x, Y + 10, z, w, 1, w, M.beam); roofOn(v, { x, z, w, d: w, top: Y + 10, ov: 3, pitch: .6, type: 'hip', mat: 'shingle', axis: 'x' });
      for (let y = Y + 1; y < Y + 30; y++) v.cyl(c, y, c, rad(y), 1, barkAt);
      v.box(c + 5, Y + 1, c - 9, 4, 2, 2, M.cedar); v.set(c + 6, Y + 3, c - 9, M.lanternW); v.box(c - 9, Y + 1, c + 5, 2, 3, 3, M.cedarD); }
    // hoist: arm out over the free side, pulley, rope down to a hanging basket
    if (t.hoist) { const Y = rows[t.plats.indexOf(t.hoist)], ex = c - DH - 10;
      v.box(c - DH, Y + 1, c, 1, 9, 1, M.beam); v.box(ex, Y + 9, c, DH + 11 - DH + 0 + 1, 1, 1, M.beam); v.box(ex, Y + 9, c, c - DH - ex + 1, 1, 1, M.beam); v.line([c - DH, Y + 2, c], [c - DH - 6, Y + 8, c], .5, M.beam);
      v.set(ex, Y + 8, c, M.iron); v.box(ex, ay + 4, c, 1, Y + 4 - ay, 1, M.rope); v.box(ex - 2, ay + 1, c - 2, 5, 3, 5, (a, b, cc) => b === ay + 1 || Math.abs(a - ex) === 2 || Math.abs(cc - c) === 2 ? M.cedar : undefined); v.box(ex - 1, ay + 2, c - 1, 3, 1, 3, M.logend);
      v.box(c - DH, Y + 1, c - 4, 3, 2, 3, M.rope); }
    // spiral stairs with rope rail: ground -> first deck -> next deck
    const stops = [ay - 1, ...rows]; let th = t.th;
    for (let s = 0; s + 1 < stops.length; s++) { const ya = stops[s], yb = stops[s + 1], Rm = rad((ya + yb) >> 1) + 3, k = Rm / 1.3, tot = (yb - ya) / k, dt = .35 / Rm, post = Math.round(.5 * Rm);
      let pc = 0;
      for (let a = 0; a <= tot; a += dt) { const ang = th + a, y = Math.round(ya + k * a), ri = rad(y) - .6, ro = ri + 5.2, cs = Math.cos(ang), sn = Math.sin(ang);
        for (let r = ri; r <= ro; r += .5) { const x = Math.round(c + cs * r), z = Math.round(c + sn * r); if (r > rad(y) + .4) for (let q = 1; q <= 9 && y + q < yb + 1; q++) { const cur = v.get(x, y + q, z); if (cur !== M.barkP && cur !== M.barkD) v.set(x, y + q, z, 0); }
          v.set(x, y, z, M.cedar); if (empty(v.get(x, y - 1, z))) v.set(x, y - 1, z, M.beam); }
        const x = Math.round(c + cs * (ro + .6)), z = Math.round(c + sn * (ro + .6)); v.set(x, y + 4, z, M.rope); v.set(x, y + 5, z, M.rope); v.set(x, y, z, M.cedar);
        if (++pc % post === 0) v.box(x, y, z, 1, 6, 1, M.cedarD); }
      th += tot; }
    return v; }, { variants: 5 });
  // rope-and-plank bridge between two platforms; variants follow CBR. Model runs along its axis from deck edge to deck edge.
  def('cedar.bridge', (vr) => { cedarPlan(); const [a, b, L] = CBR[vr], A = CED[a], B = CED[b], ax = A.z === B.z ? 'x' : 'z', ca = ax === 'x' ? Math.min(A.cx, B.cx) : Math.min(A.cz, B.cz), cb = ax === 'x' ? Math.max(A.cx, B.cx) : Math.max(A.cz, B.cz);
    const n = (cb - DH) - (ca + DH) + 1, sag = Math.min(6, Math.round(n / 22)), S = sag + 2, wd = 8, v = ax === 'x' ? new K.Vox(n, S + 8, wd) : new K.Vox(wd, S + 8, n); v.ay = S + 1;
    if (ax === 'x') { v.ax = 0; v.az = 3; } else { v.ax = 3; v.az = 0; }
    const P = (i, j, y, m) => ax === 'x' ? v.set(i, y, j, m) : v.set(j, y, i, m);
    for (let i = 0; i < n; i++) { const y = S - Math.round(sag * Math.sin(Math.PI * i / (n - 1))), end = i < 2 || i > n - 3;
      for (let j = 1; j < wd - 1; j++) if (end || i % 5 !== 4) P(i, j, y, (i >> 1) % 3 ? M.cedar : M.floor);
      for (const j of [0, wd - 1]) { P(i, j, y, M.rope); P(i, j, y + 5, M.rope); if (i % 3 === 0) for (let q = 1; q < 5; q++) P(i, j, y + q, M.rope); }
      if (i % 16 === 8) { P(i, 0, y + 4, M.lanternR); P(i, wd - 1, y + 3, M.iron); P(i, wd - 1, y + 4, M.rope); P(i, wd - 1, y + 2, M.lanternR); P(i, wd - 1, y + 1, M.rope); } }
    return v; }, { variants: CBR.length });
  // ranger camp between the roots: hut, lean-to, fire ring, racks, tent, signal drum
  def('cedar.camp', (vr, rng) => { const v = new K.Vox(72, 32, 60); v.ay = 2; v.ax = 36; v.az = 30;
    v.box(0, 1, 0, 72, 1, 60, (a, b, c) => K.h2(a >> 2, c >> 2, 77) < .4 ? M.forest : M.moss);
    hut(v, { x: 6, z: 6, w: 22, d: 16, y: 4, h: 11, post: M.beam, lower: M.cedarD, upper: M.cedarD, koshi: 11,
      doors: [{ s: 'f', at: 8, w: 5, h: 8 }], wins: [{ s: 'f', at: 2, w: 4, h: 3, yb: 4, m: M.shojiL }, { s: 'f', at: 15, w: 4, h: 3, yb: 4 }, { s: 'r', at: 6, w: 4, h: 3, yb: 4 }],
      roof: { ov: 4, pitch: .7, type: 'gable', mat: 'shingle', axis: 'x', wall: M.cedarD } });
    irori(v, 15, 4, 12, 3); futon(v, 7, 5, 7); futon(v, 22, 5, 7, M.pinecloth); shelf(v, 7, 5, 20, 6, 'x', 2, rng, [M.jar, M.rope, M.glazeB]); andon(v, 25, 5, 18);
    for (let i = 0; i < 6; i++) v.box(8 + i * 2, 6, 7 + (i % 2), 1, 2, 1, M.rope);
    hangLamp(v, 13, 14, 22, M.lanternW); v.set(13, 14, 21, M.beam);
    // lean-to woodshed
    { const x = 36, z = 6, w = 18, d = 8; for (const a of [x, x + 8, x + w - 1]) { v.box(a, 2, z, 1, 12, 1, M.beam); v.box(a, 2, z + d - 1, 1, 8, 1, M.beam); }
      for (let c = z; c < z + d + 3; c++) v.box(x - 1, 13 - Math.round((c - z) * .6), c, w + 2, 1, 1, M.shingle);
      for (let a = x + 1; a < x + w - 1; a++) for (let c = z + 1; c < z + d - 2; c++) v.box(a, 2, c, 1, 4 + ((a + c) % 3), 1, (a + c) % 2 ? M.logend : M.bark);
      v.box(x, 2, z, w, 1, 1, M.beam); v.box(x, 13, z, w, 1, 1, M.beam); }
    // fire ring with a hook frame, benches of half logs
    v.cyl(40, 1, 34, 3.5, 2, (a, b, c) => Math.hypot(a - 40, c - 34) > 2.4 ? M.mossrock : b === 1 ? M.ash : M.ember); v.box(40, 3, 34, 1, 1, 1, M.fire);
    v.box(36, 2, 34, 1, 9, 1, M.beam); v.box(44, 2, 34, 1, 9, 1, M.beam); v.box(36, 10, 34, 9, 1, 1, M.beam); v.box(40, 7, 34, 1, 3, 1, M.iron);
    for (const [x, z, ax2] of [[34, 28, 'x'], [34, 40, 'x'], [30, 31, 'z']]) ax2 === 'x' ? v.box(x, 2, z, 12, 2, 2, M.bark) : v.box(x, 2, z, 2, 2, 7, M.bark);
    // drying rack with hides/cloth, tent, signal drum on a stand, axe block
    for (const x of [52, 62]) v.box(x, 2, 30, 1, 12, 1, M.beam); v.box(52, 13, 30, 11, 1, 1, M.beam); for (let x = 53; x < 62; x++) v.box(x, 8 + (x % 2), 30, 1, 5 - (x % 2), 1, x % 3 ? M.linen : M.pinecloth);
    { const x = 50, z = 42; for (let y = 0; y < 9; y++) v.box(x + y, 2 + y, z, 18 - 2 * y, 1, 12, y === 8 ? M.beam : M.pinecloth); v.box(x + 6, 2, z + 11, 6, 6, 1, AIR); for (let y = 2; y < 10; y++) v.set(x + 8, y, z + 11, AIR); }
    v.box(20, 2, 40, 1, 6, 1, M.beam); v.box(24, 2, 40, 1, 6, 1, M.beam); v.cyl(22, 6, 40.5, 2.6, 1, M.cedarD); v.box(20, 7, 39, 5, 4, 3, (a, b, c) => Math.abs(a - 22) === 2 || Math.abs(b - 9) === 2 ? M.cedarD : M.linen);
    v.box(28, 2, 50, 3, 3, 3, M.logend); v.set(29, 5, 50, M.iron);
    stoneLantern(v, 4, 2, 54); return v; });
  // ruined mountain shrine overgrown with moss: broken stone gate, collapsed hall, toppled lanterns, roped stump
  def('cedar.shrine', (vr, rng) => { const v = new K.Vox(52, 34, 64); v.ay = 3; v.ax = 26; v.az = 32;
    v.box(0, 2, 0, 52, 1, 64, (a, b, c) => K.h2(a >> 1, c >> 1, 12) < .5 ? M.moss : M.mossrock);
    for (let z = 34; z < 64; z += 3) v.box(23, 2, z, 6, 1, 2, K.h2(z, 1, 4) < .5 ? M.mossrock : M.granite);
    // stone gate: one pillar standing with the lintel stump, the other fallen
    v.box(18, 3, 56, 2, 16, 2, M.granite); v.box(16, 19, 56, 8, 2, 2, M.granite); v.box(31, 3, 56, 2, 3, 2, M.granite); v.box(33, 3, 52, 2, 2, 12, M.mossrock); v.box(30, 3, 46, 10, 2, 2, M.granite);
    // steps and stone base of the hall
    v.box(12, 0, 6, 28, 6, 24, (a, b, c) => b === 5 ? (K.h2(a, c, 2) < .3 ? M.moss : M.flag) : M.ishigaki); v.box(22, 2, 30, 8, 2, 3, M.granite); v.box(22, 4, 30, 8, 1, 1, M.granite);
    // hall: posts, half the walls, roof slumped on one side
    const x = 16, z = 9, w = 20, d = 16, y = 6;
    for (const a of [x, x + 6, x + 13, x + w - 1]) for (const c of [z, z + d - 1]) v.box(a, y, c, 1, a > x + 10 ? 10 : 12, 1, M.beam);
    v.box(x, y, z, w, 9, 1, (a, b) => K.h2(a, b, 7) < .25 ? AIR : M.cedarD); v.box(x, y, z, 1, 12, d, M.cedarD); v.box(x, y + 12, z, 1, 1, d, M.beam);
    for (let c = z - 3; c < z + d + 3; c++) for (let a = x - 3; a < x + w + 3; a++) { const sag = a > x + 10 ? Math.round((a - x - 10) * .7) : 0, hh = y + 18 - Math.round(Math.abs(c - z - d / 2) * .55) - sag; if (K.h2(a, c, 21) < .1 && a > x + 6) continue; v.set(a, hh, c, K.h2(a >> 1, c >> 1, 22) < .35 ? M.moss : M.shingle); }
    for (let a = x; a < x + w; a++) for (const c of [z, z + d - 1, z + (d >> 1)]) joinUp(v, a, y, c, M.beam, 30);
    for (let c = z; c < z + d; c++) joinUp(v, x + w - 1, y, c, M.cedarD, 30);
    v.box(x + 7, y, z + 3, 6, 4, 4, M.cedarD); v.set(x + 9, y + 4, z + 5, M.bronze); v.box(x + 6, y + 4, z + 2, 8, 1, 1, M.rope);     // offering box, bell rope
    // toppled lanterns, sacred stump with a straw rope
    stoneLantern(v, 8, 3, 40, false); v.box(42, 3, 38, 7, 3, 3, M.granite); v.box(44, 3, 41, 3, 2, 3, M.mossrock);
    v.cyl(43, 3, 16, 5, 6, M.barkP); v.cyl(43, 9, 16, 4.5, 1, M.logend); v.cyl(43, 6, 16, 5.6, 1, (a, b, c) => Math.hypot(a - 43, c - 16) > 4.8 ? M.straw : undefined); v.box(43, 3, 22, 1, 3, 1, M.linen);
    return v; });

  /* ---------- 3. the kiln village on Mount Okibi ---------- */
  const lavaSide = (x, z) => { const sx = x - 690, sz = z + 720, al = -sx * .62 + sz * .78; return { al, side: sx * .78 + sz * .62 + 14 * Math.sin(al / 34) + 6 * K.noise2(al / 18, 3.3) }; };
  const KV = { x0: 556, x1: 666, z0: -550, z1: -438, n: 12 };
  const kvRow = z => Math.floor((-440 - z) / 9), kvLev = n => 112 + 4.25 * n, kvZ = n => -444.5 - 9 * n;
  const KILNS = [{ x: 648, zf: -451, n: 1 }, { x: 572, zf: -487, n: 5 }];
  for (const k of KILNS) { k.y = kvLev(k.n); k.slope = .42; }
  W.KILNS = KILNS; W.kvLev = kvLev; W.kvZ = kvZ;
  K.shape(KV.x0 - 14, KV.z0 - 14, KV.x1 + 14, KV.z1 + 14, (x, z, o) => {
    const ls = lavaSide(x, z); if (ls.al > 40 && ls.al < 270 && Math.abs(ls.side) < 12) return;
    const din = Math.min(x - KV.x0, KV.x1 - x, z - KV.z0, KV.z1 - z), k = K.smooth(-12, 0, din) * K.smooth(8, 14, Math.abs(ls.side));
    const n = K.clamp(kvRow(z), 0, KV.n - 1); let t = kvLev(n);
    for (const kl of KILNS) { const dx = Math.abs(x - kl.x), dz = kl.zf - z; if (dx < 9 && dz > -3 && dz < 34) { const r = kl.y + kl.slope * K.clamp(dz, 0, 32); t = K.lerp(t, r, K.smooth(9, 6, dx)); } }
    o.h = K.lerp(o.h, t, k); if (k > .5 && o.top === M.basalt) o.top = 0; });
  // climbing kiln: firebox + five stepped vaulted chambers + chimney under a long stepped shed. Front (fire mouth) at +z, climbs to -z.
  def('kiln.noborigama', (vr, rng) => { const sx = 46, sz = 134, v = new K.Vox(sx, 110, sz), c = 23, az = sz - 6, ay = 6; v.ax = c; v.az = az; v.ay = ay;
    const gy = z => ay - 1 + Math.round(.42 * (az - z)), hw = 10;
    for (let z = 0; z < sz; z++) v.box(0, Math.max(0, gy(z) - 7), z, sx, Math.min(gy(z) + 1, 8), 1, (a, b) => b === gy(z) ? (Math.abs(a - c) < 15 ? M.clay : M.ash) : M.dirt);
    // chambers
    const ch = []; let zz = az - 9; for (let i = 0; i < 5; i++) { const L = 20 + (i & 1) * 2; ch.push([zz - L + 1, zz]); zz -= L; }
    for (const [za, zb] of ch) { const fy = gy(zb) + 1, hC = 11; v.box(c - hw - 2, gy(za), za, 2 * hw + 5, fy - gy(za), zb - za + 1, M.kilnbrick);
      for (let z = za; z <= zb; z++) { const e = Math.min(z - za, zb - z), hz = hC - (e < 2 ? 2 - e : 0);
        for (let a = c - hw - 2; a <= c + hw + 2; a++) { const q = (a - c) / (hw + 2.5), top = fy + Math.round(hz * Math.sqrt(Math.max(0, 1 - q * q)));
          for (let y = fy; y <= top; y++) { const inner = fy + Math.round((hz - 2) * Math.sqrt(Math.max(0, 1 - ((a - c) / (hw - .5)) ** 2))); v.set(a, y, z, y >= top ? M.clay : y < inner && Math.abs(a - c) < hw && z > za && z < zb ? AIR : M.kilnbrick); } } }
      v.box(c - hw + 1, fy, za + 1, 2 * hw - 1, 1, zb - za - 1, M.sand);
      const mid = (za + zb) >> 1; v.box(c + hw - 1, fy + 1, mid - 2, 5, 7, 4, AIR); v.box(c + hw + 1, fy + 1, mid - 2, 1, 4, 4, M.kilnbrick);    // loading door, half bricked
      for (const a of [c - hw - 2, c - hw - 1]) v.set(a, fy + 4, mid + 3, M.ember); v.set(c + hw + 1, fy + 5, mid + 4, M.ember);              // stoke holes glowing
      for (let i = 0; i < 6; i++) for (const a of [c - 4, c + 2]) pot(v, a + (i % 3), fy + 1, za + 3 + i * 2, i % 2 ? M.bisque : M.jar, 2); }
    // firebox mouth
    { const za = az - 8, fy = gy(az); v.box(c - 8, fy, za, 17, 9, 8, M.kilnbrick); v.box(c - 7, fy + 9, za, 15, 1, 8, M.clay); v.box(c - 3, fy + 1, za + 1, 7, 5, 7, AIR); v.box(c - 3, fy + 1, za + 1, 7, 1, 7, M.ember); v.box(c - 2, fy + 2, za + 2, 5, 2, 4, M.fire); v.box(c - 1, fy + 4, za + 2, 3, 1, 3, M.fire);
      for (let i = 0; i < 4; i++) v.box(c - 12, fy + 1 + i, za + 2 + i, 4, 1, 8 - i, i % 2 ? M.logend : M.bark); }
    // chimney at the top end
    { const z0 = ch[4][0] - 7, fy = gy(z0 + 3) + 1; v.box(c - 5, gy(z0 + 6), z0, 11, fy + 6 - gy(z0 + 6), 7, M.kilnbrick); v.box(c - 3, fy + 6, z0 + 1, 7, 30, 5, (a, b, cc) => a > c - 3 && a < c + 3 && cc > z0 + 1 && cc < z0 + 5 ? AIR : M.kilnbrick); v.box(c - 4, fy + 36, z0, 9, 1, 7, M.kilnbrick); }
    // long stepped shed on posts
    for (let s = 0; s < ch.length; s++) { const [za, zb] = ch[s], z0 = s === 0 ? za : za, z1 = s === 0 ? az : zb, top = gy(zb) + 22;
      for (const a of [2, sx - 3]) for (let z = z0; z <= z1; z += 10) v.box(a, gy(z) + 1, z, 1, top - gy(z), 1, M.beam);
      for (const a of [2, sx - 3]) v.box(a, top, z0, 1, 1, z1 - z0 + 1, M.beam);
      roofOn(v, { x: 2, z: z0, w: sx - 4, d: z1 - z0 + 1, top, ov: 2, pitch: .5, type: 'gable', mat: 'kawaraD', axis: 'z' });
      for (let a = 4; a < sx - 4; a += 6) v.box(a, top, z0, 1, 1, z1 - z0 + 1, M.beam); }
    v.box(c - 10, gy(az) + 1, az + 2, 1, 8, 1, M.beam); hangLamp(v, c - 10, gy(az) + 8, az + 3, M.lanternR); v.set(c - 10, gy(az) + 8, az + 3, M.beam);
    return v; }, { variants: 2 });
  // workshops: kick wheels, wedging bench, shelves of ware, glaze tubs, drying boards
  const wares = [M.bisque, M.bisque, M.glazeB, M.glazeG, M.jar, M.clay];
  def('kiln.workshop', (vr, rng) => { const w = 26 + vr * 4, d = 18, v = new K.Vox(w + 12, 34, d + 12); v.ay = 2; v.ax = v.sx >> 1; v.az = v.sz >> 1;
    const x = 6, z = 6, y = 2;
    hut(v, { x, z, w, d, y, h: 12, post: M.beam, lower: M.yakisugi, upper: vr === 1 ? M.mudwall : M.plaster, koshi: 5, floor: M.mud, base: M.ishiD,
      doors: [{ s: 'f', at: 3, w: 8, h: 9, step: false }, { s: 'r', at: 6, w: 5, h: 8, step: false }],
      wins: [{ s: 'f', at: 14, w: 6, h: 3, yb: 5 }, { s: 'b', at: 4, w: 8, h: 3, yb: 6 }, { s: 'l', at: 6, w: 5, h: 3, yb: 6 }],
      roof: { ov: 5, pitch: .6, type: vr === 2 ? 'irimoya' : 'gable', mat: 'kawaraD', axis: 'x', wall: M.plaster } });
    for (let i = 0; i < 2 + (vr & 1); i++) { const kx = x + 4 + i * 7, kz = z + 7; v.cyl(kx, y + 1, kz, 1.5, 2, M.cedarD); v.cyl(kx, y + 3, kz, 2.2, 1, M.cedarD); v.box(kx, y + 4, kz, 1, 2, 1, M.clay); v.box(kx - 1, y + 1, kz + 3, 3, 2, 2, M.cedar); }
    v.box(x + w - 8, y + 1, z + 2, 6, 3, 3, M.beam); v.box(x + w - 7, y + 4, z + 2, 3, 1, 2, M.clay);
    shelf(v, x + 1, y + 1, z + 1, w - 10, 'x', 3, rng, wares); shelf(v, x + 1, y + 1, z + 2, 1, 'x', 1, rng, wares);
    for (let i = 0; i < 3; i++) { v.box(x + w - 4 - i * 3, y + 1, z + d - 4, 2, 2, 2, M.jar); v.box(x + w - 4 - i * 3, y + 3, z + d - 4, 2, 1, 2, [M.glazeG, M.glazeB, M.bisque][i]); }
    for (let i = 0; i < 4; i++) { v.box(x + 2, y + 2 + i * 2, z + d - 2, 8, 1, 1, M.cedar); for (let a = 0; a < 8; a += 2) v.set(x + 2 + a, y + 3 + i * 2, z + d - 2, M.bisque); }
    v.box(x + 2, y + 1, z + d - 2, 1, 9, 1, M.beam); v.box(x + 9, y + 1, z + d - 2, 1, 9, 1, M.beam);
    andon(v, x + w - 3, y + 1, z + 8); hangLamp(v, x + 2, y + 11, z + d, M.lanternW); v.set(x + 2, y + 11, z + d - 1, M.beam);
    for (let i = 0; i < 6; i++) pot(v, x + 12 + i * 2, 2, z + d + 2, i % 2 ? M.jar : M.glazeB, 2 + (i % 2));
    return v; }, { variants: 3 });
  // homes: dark roofs against the ash, charred-cedar walls, tatami room, hearth, kitchen
  def('kiln.home', (vr, rng) => { const w = 22 + vr * 3, d = 16 + (vr & 1) * 2, v = new K.Vox(w + 12, 34, d + 12); v.ay = 2; v.ax = v.sx >> 1; v.az = v.sz >> 1;
    const x = 6, z = 6, y = 4;
    hut(v, { x, z, w, d, y, h: 11, post: M.beam, lower: M.yakisugi, upper: vr === 1 ? M.mudwall : M.plaster, koshi: 5, base: M.ishiD,
      doors: [{ s: 'f', at: 3, w: 5, h: 8 }], wins: [{ s: 'f', at: 11, w: 6, h: 4, yb: 3, m: M.shojiL }, { s: 'l', at: 5, w: 4, h: 3, yb: 4 }, { s: 'b', at: w - 9, w: 4, h: 3, yb: 4 }],
      roof: { ov: 5, pitch: .62, type: vr === 0 ? 'irimoya' : 'gable', mat: 'kawaraD', axis: 'x', wall: M.plaster, lift: vr === 0 ? 2 : 0 } });
    v.box(x + 1, y, z + 1, 9, 1, d - 2, M.mud);                                            // earthen entry and kitchen (doma)
    v.box(x + 1, y + 1, z + 1, 4, 4, 4, M.mudwall); v.box(x + 2, y + 2, z + 4, 2, 2, 1, M.ember); v.box(x + 2, y + 5, z + 2, 2, 1, 2, M.iron);
    v.box(x + 10, y, z + 1, w - 11, 1, d - 2, M.tatami); v.box(x + 10, y + 1, z + 1, 1, 10, d - 2, M.shoji); v.box(x + 10, y + 1, z + 6, 1, 8, 4, AIR);
    irori(v, x + 14, y, z + 6, 3); futon(v, x + w - 6, y + 1, z + 2); v.box(x + w - 2, y + 1, z + d - 6, 1, 5, 4, M.cedarD); andon(v, x + 12, y + 1, z + d - 3);
    shelf(v, x + 5, y + 1, z + 1, 4, 'x', 2, rng, wares);
    v.box(x + 3, y + 1, z + d - 3, 2, 3, 2, M.jar);
    return v; }, { variants: 3 });
  // glass-blower's hut: beehive furnace with glory holes, annealing box, bench of glass, chimney
  def('kiln.glass', (vr, rng) => { const w = 28, d = 20, v = new K.Vox(w + 12, 52, d + 12); v.ay = 2; v.ax = v.sx >> 1; v.az = v.sz >> 1;
    const x = 6, z = 6, y = 2;
    const top = hut(v, { x, z, w, d, y, h: 13, post: M.beam, lower: M.kilnbrick, upper: M.mudwall, koshi: 4, floor: M.flag, base: M.ishiD,
      doors: [{ s: 'f', at: 4, w: 7, h: 9, step: false }], wins: [{ s: 'f', at: 16, w: 8, h: 3, yb: 5, m: M.amber }, { s: 'l', at: 6, w: 6, h: 4, yb: 6 }, { s: 'r', at: 6, w: 6, h: 4, yb: 6 }],
      roof: { ov: 4, pitch: .6, type: 'gable', mat: 'kawara', axis: 'x', wall: M.mudwall } });
    const fx = x + 18, fz = z + 7;
    v.ball(fx, y + 1, fz, 5, 7, 5, (a, b, c) => b < y + 1 ? undefined : M.kilnbrick); v.ball(fx, y + 1, fz, 3, 5, 3, (a, b, c) => b < y + 1 ? undefined : b < y + 3 ? M.ember : M.fire);
    for (const [a, c] of [[fx, fz + 5], [fx - 5, fz], [fx + 5, fz]]) v.box(a, y + 4, c, 1, 2, 1, M.fire);
    v.box(fx - 1, y + 7, fz - 1, 3, top - y + 16, 3, (a, b, c) => a === fx && c === fz && b < top + 12 ? AIR : M.kilnbrick);
    v.box(x + 2, y + 1, z + 2, 6, 4, 4, M.kilnbrick); v.box(x + 3, y + 3, z + 5, 4, 1, 1, M.ember);                  // annealer
    v.box(x + 2, y + 1, z + d - 5, 10, 3, 3, M.cedar); for (let i = 0; i < 8; i++) v.set(x + 3 + i, y + 4, z + d - 4, i % 3 === 0 ? M.amber : M.glass);
    v.box(x + 9, y + 1, z + 7, 1, 3, 4, M.beam); v.box(x + 9, y + 4, z + 6, 5, 1, 6, M.cedar);                        // blower's bench
    shelf(v, x + 1, y + 1, z + 1, 1, 'x', 1, rng, [M.glass]); for (let i = 0; i < 5; i++) v.box(x + w - 2, y + 2 + i * 2, z + 2, 1, 1, 6, M.cedar);
    for (let i = 0; i < 5; i++) for (let k = 0; k < 6; k += 2) v.set(x + w - 2, y + 3 + i * 2, z + 2 + k, rng.pick([M.glass, M.amber, M.glass, M.glazeG]));
    return v; });
  // fire-proof storehouse (kura): thick plaster, iron door, dark roof
  def('kiln.kura', () => { const w = 18, d = 14, v = new K.Vox(w + 12, 40, d + 12); v.ay = 2; v.ax = v.sx >> 1; v.az = v.sz >> 1; const x = 6, z = 6, y = 3;
    hut(v, { x, z, w, d, y, h: 18, post: M.plaster, lower: M.ishiD, upper: M.plaster, koshi: 4, base: M.ishiD, doors: [{ s: 'f', at: 7, w: 4, h: 8, m: AIR }], wins: [{ s: 'f', at: 7, w: 3, h: 3, yb: 12, m: M.iron }, { s: 'b', at: 7, w: 3, h: 3, yb: 12, m: M.iron }],
      roof: { ov: 3, pitch: .6, type: 'gable', mat: 'kawaraD', axis: 'x', wall: M.plaster } });
    v.box(x + 6, y + 1, z + d, 1, 9, 1, M.iron); v.box(x + 11, y + 1, z + d, 1, 9, 1, M.iron); v.box(x + 1, y + 10, z + 1, w - 2, 1, d - 2, M.floor); v.box(x + 2, y + 10, z + 2, 3, 1, 4, AIR);
    v.stairs(x + 2, y + 1, z + 2, 3, 9, 2, M.cedar, 1, false); return v; });
  // drying racks under a shed roof, rows of unfired ware
  def('kiln.rack', (vr, rng) => { const w = 28, d = 10, v = new K.Vox(w + 8, 22, d + 8); v.ay = 1; v.ax = v.sx >> 1; v.az = v.sz >> 1; const x = 4, z = 4;
    v.box(x, 0, z, w, 1, d, M.mud); for (let a = x; a < x + w; a += 9) for (const c of [z, z + d - 1]) v.box(a, 1, c, 1, 12, 1, M.beam); for (const c of [z, z + d - 1]) v.box(x + w - 1, 1, c, 1, 12, 1, M.beam);
    for (const c of [z, z + d - 1]) v.box(x, 12, c, w, 1, 1, M.beam); for (let a = x; a < x + w; a += 9) v.box(a, 12, z, 1, 1, d, M.beam);
    roofOn(v, { x, z, w, d, top: 12, ov: 3, pitch: .4, mat: vr ? 'shingle' : 'kawaraD', axis: 'x' });
    for (let r = 0; r < 4; r++) for (const c of [z + 2, z + d - 3]) { v.box(x + 1, 2 + r * 3, c, w - 2, 1, 2, M.cedar); for (let a = x + 1; a < x + w - 1; a++) if (K.h2(a, r + c, vr) < .65) v.set(a, 3 + r * 3, c + (a & 1), rng.pick([M.bisque, M.bisque, M.clay, M.glazeG])); }
    for (let a = x + 1; a < x + w - 1; a += 9) v.box(a, 1, z + 2, 1, 11, d - 4, (aa, b, c) => c === z + 2 || c === z + d - 3 ? M.beam : undefined);
    return v; }, { variants: 2 });
  // clay pits: dug pit, settling tanks, spoil heaps, a shovel
  def('kiln.claypit', (vr, rng) => { const v = new K.Vox(40, 14, 32); v.ay = 8; v.ax = 20; v.az = 16;
    v.box(0, 0, 0, 40, 8, 32, M.clay); v.ball(14, 8, 14, 11, 6, 9, AIR); v.ball(14, 2, 14, 9, 2, 7, (a, b, c) => b <= 2 ? M.mud : undefined); v.ball(14, 3, 14, 6, 1, 4, (a, b, c) => b === 3 ? M.water : undefined);
    for (let i = 0; i < 3; i++) { const x = 28 + (i % 2) * 6, z = 4 + i * 8; v.box(x, 8, z, 6, 3, 6, M.cedar); v.box(x + 1, 9, z + 1, 4, 2, 4, i === 2 ? M.clay : M.water); }
    v.ball(8, 8, 28, 5, 3, 3, M.clay); v.ball(30, 8, 28, 4, 2, 3, M.mud); v.box(22, 8, 26, 1, 6, 1, M.beam); v.box(22, 14 - 1, 26, 1, 1, 1, M.iron); return v; }, { variants: 2 });
  // firewood: long stacks of split pine under a little roof
  def('kiln.wood', (vr) => { const L = 24 + vr * 8, v = new K.Vox(L + 4, 16, 10); v.ay = 1; v.ax = v.sx >> 1; v.az = 5;
    v.box(0, 0, 1, L + 4, 1, 8, M.flag); for (let a = 2; a < L + 2; a++) for (let c = 2; c < 8; c++) v.box(a, 1, c, 1, 8 - ((a + c) % 2), 1, c === 2 || c === 7 ? M.logend : M.bark);
    for (const a of [1, L + 2]) v.box(a, 1, 4, 1, 11, 2, M.beam); v.box(0, 11, 0, L + 4, 1, 10, M.shingle); v.box(1, 12, 3, L + 2, 1, 4, M.shingle); return v; }, { variants: 2 });
  // retaining wall of old broken jars set in clay, 9 m, 4.25 m high; front faces downhill (+z)
  def('kiln.jarwall', (vr) => { const L = 36, H = 18, v = new K.Vox(L, H + 2, 6); v.ay = 1; v.ax = L >> 1; v.az = 2;
    v.box(0, 0, 0, L, H + 1, 3, vr ? M.ishiD : M.clay);
    if (vr) { v.box(0, 0, 3, L, H, 1, (a, b) => K.h2(a >> 1, b >> 1, 40 + vr) < .5 ? M.ishigaki : K.h2(a, b, 41) < .06 ? M.jar : M.ishiD); v.box(0, H, 0, L, 1, 4, M.graniteD); for (let a = 2; a < L; a += 11) v.box(a, 1, 4, 2, 2, 1, M.jar); return v; }
    for (let r = 0; r * 3 < H; r++) for (let a = (r & 1) * 2; a < L; a += 4) { const m = K.h2(a, r, vr) < .2 ? M.glazeB : K.h2(a, r, vr + 9) < .2 ? M.bisque : M.jar; v.box(a, 1 + r * 3, 3, 3, 2, 1, m); if (K.h2(a, r, 4) < .7) v.box(a + 1, 1 + r * 3, 4, 1, 2, 1, m); }
    v.box(0, H, 0, L, 1, 4, M.ishiD); return v; }, { variants: 3 });
  // stone stair up through a terrace wall: climbs 18 cells to -z
  def('kiln.steps', () => { const v = new K.Vox(12, 30, 24); v.ay = 1; v.ax = 6; v.az = 22;
    for (let s = 0; s < 18; s++) { const z = 21 - s; v.box(2, 0, z, 8, s + 1, 1, M.ishiD); v.box(2, s + 1, z, 8, 10, 1, AIR); v.box(0, 0, z, 2, s + 3, 1, M.ishigaki); v.box(10, 0, z, 2, s + 3, 1, M.ishigaki); }
    v.box(2, 0, 0, 8, 18, 4, M.ishiD); v.box(2, 18, 0, 8, 10, 4, AIR); return v; });
  // potter's shop by the road: open front, ware on stepped shelves, banner
  def('kiln.stall', (vr, rng) => { const v = new K.Vox(34, 30, 26); v.ay = 2; v.ax = 17; v.az = 13; const x = 5, z = 4, w = 24, d = 14, y = 2;
    hut(v, { x, z, w, d, y, h: 11, lower: M.yakisugi, upper: M.plaster, koshi: 5, base: M.ishiD, floor: M.floor, doors: [{ s: 'f', at: 1, w: 22, h: 9, step: false }], roof: { ov: 5, pitch: .55, type: 'gable', mat: 'kawaraD', axis: 'x', wall: M.plaster } });
    for (let s = 0; s < 3; s++) { v.box(x + 2, y + 1 + s * 2, z + 2 + s * 2, w - 4, 2, 2, M.cedar); for (let a = x + 2; a < x + w - 2; a += 2) pot(v, a, y + 3 + s * 2, z + 2 + s * 2, rng.pick(wares), 1 + (a % 3 === 0 ? 1 : 0)); }
    v.box(x + w + 1, 0, z + d + 1, 1, 14, 1, M.bamboo); v.box(x + w + 1, 5, z + d + 2, 1, 8, 2, M.indigo); hangLamp(v, x + 3, y + 10, z + d, M.lanternR); v.set(x + 3, y + 10, z + d - 1, M.beam); return v; });

  /* ---------- 4. Mount Okibi: pilgrim path, rope posts, summit hut, sulphur vents, black glass ---------- */
  // rope post with its rope running 2.5 m to the next post (towards -z), rising `rise` cells: variant = rise + 12
  def('wild.ropepost', (vr) => { const rise = vr - 12, ay = 9, v = new K.Vox(3, ay + 20, 11); v.ay = ay; v.ax = 1; v.az = 10;
    v.box(1, 0, 10, 1, ay + 6, 1, M.cedarD); v.set(1, ay + 6, 10, M.iron); let py = ay + 5;
    for (let z = 9; z >= 1; z--) { const t = (10 - z) / 10, y = Math.round(ay + 5 + rise * t - 1.2 * Math.sin(Math.PI * t)); for (let q = Math.min(py, y); q <= Math.max(py, y); q++) v.set(1, q, z, M.rope); py = y; }
    if (vr % 5 === 0) v.box(1, ay + 2, 9, 1, 2, 1, M.linen);                                 // paper streamer
    return v; }, { variants: 25 });
  def('wild.summithut', (vr, rng) => { const v = new K.Vox(36, 30, 30); v.ay = 2; v.ax = 18; v.az = 15; const x = 6, z = 5, w = 22, d = 16, y = 3;
    hut(v, { x, z, w, d, y, h: 10, post: M.beam, lower: M.ishiD, upper: M.ishiD, koshi: 10, base: M.basalt, floor: M.floor,
      doors: [{ s: 'f', at: 3, w: 5, h: 8 }], wins: [{ s: 'f', at: 12, w: 5, h: 3, yb: 4, m: M.shojiL }, { s: 'l', at: 6, w: 3, h: 2, yb: 5 }],
      roof: { ov: 3, pitch: .45, type: 'gable', mat: 'shingle', axis: 'x', wall: M.cedarD } });
    for (let a = x - 2; a < x + w + 2; a += 4) for (let c = z - 2; c < z + d + 2; c += 5) { let t = v.sy - 1; while (t > 0 && empty(v.get(a, t, c))) t--; if (t > y + 8) v.set(a, t + 1, c, M.basalt); }   // stones weigh the shingles
    irori(v, x + 9, y, z + 6, 3); v.box(x + 1, y + 1, z + 1, 6, 1, 3, M.cedar); v.box(x + 2, y + 2, z + 1, 4, 4, 2, M.cedarD); v.set(x + 4, y + 6, z + 2, M.gold); v.set(x + 3, y + 2, z + 3, M.lanternR);   // little shrine box
    for (let i = 0; i < 5; i++) v.box(x + w - 3, y + 1, z + 2 + i * 2, 1, 7, 1, M.beamL);                                          // pilgrims' staffs
    futon(v, x + 14, y + 1, z + 2, M.persimmon);
    v.box(x + w + 2, 0, z + d + 2, 1, 14, 1, M.beam); v.box(x + w + 2, 9, z + d + 3, 1, 5, 1, M.linen); hangLamp(v, x + 1, y + 9, z + d, M.lanternW); v.set(x + 1, y + 9, z + d - 1, M.beam);
    return v; });
  def('wild.vent', (vr, rng) => { const v = new K.Vox(24, 14, 24); v.ay = 3; v.ax = 12; v.az = 12;
    v.ball(12, 3, 12, 9 - vr, 4 + vr, 8, (a, b, c) => K.h3(a, b, c, vr) < .25 ? M.scoria : M.sulphur); v.ball(12, 3, 12, 9.5 - vr, 1, 8.5, (a, b) => b <= 3 ? M.ash : undefined);
    v.box(11, 3, 9, 2, 6 + vr, 6, AIR); v.box(11, 2, 10, 2, 1, 4, M.ember); v.ball(12 + 4, 3, 12 - 3, 2, 3, 2, M.sulphur);
    for (let i = 0; i < 6; i++) v.set(rng.int(3, 20), 3, rng.int(3, 20), M.sulphur); return v; }, { variants: 3 });
  def('wild.obsidian', (vr, rng) => { const v = new K.Vox(26, 32, 26); v.ay = 3; v.ax = 13; v.az = 13;
    v.ball(13, 2, 13, 10, 3, 9, M.basalt);
    for (let i = 0; i < 6 + vr * 2; i++) { const a = rng.range(0, 6.28), r = rng.range(0, 6), x = 13 + Math.cos(a) * r, z = 13 + Math.sin(a) * r, h = rng.range(8, 26 - vr * 3); v.line([x, 2, z], [x + rng.range(-4, 4), 2 + h, z + rng.range(-4, 4)], rng.range(1.6, 3), i % 3 ? M.obsidian : M.basalt, .7); }
    return v; }, { variants: 3 });
  // gate at the foot of the pilgrim path: two posts and a heavy straw rope with paper streamers
  def('wild.pilgrimgate', () => { const v = new K.Vox(26, 24, 5); v.ay = 2; v.ax = 13; v.az = 2;
    for (const x of [2, 23]) { v.box(x - 1, 0, 1, 3, 3, 3, M.basalt); v.box(x, 3, 2, 1, 18, 1, M.cedarD); }
    for (let x = 2; x <= 23; x++) { const y = 18 - Math.round(2.5 * Math.sin(Math.PI * (x - 2) / 21)); v.box(x, y, 2, 1, 2, 1, M.straw); if (x % 5 === 0) v.box(x, y - 3, 2, 1, 3, 1, M.linen); }
    return v; });
  // the path: alternating legs east of the lava stream, from the village top to the rim
  const xStream = z => 690 - .795 * (z + 720);
  const PATH = []; { const rows = []; for (let i = 0; i <= 8; i++) { const z = -560 - 12 * i, xa = Math.round(xStream(z) + 32); rows.push([i % 2 ? xa + 28 : xa, z]); }
    PATH.push([rows[0][0], -550], rows[0]); for (let i = 1; i < rows.length; i++) { PATH.push([rows[i - 1][0], rows[i][1]], rows[i]); } }
  W.PATH = PATH;
  let pathS = null, pathBusy = false;
  const pathSamples = () => { if (pathS || pathBusy) return pathS; pathBusy = true; const o = {}, S = [];
    for (let i = 0; i + 1 < PATH.length; i++) { const [ax, az] = PATH[i], [bx, bz] = PATH[i + 1], n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az))); for (let k = 0; k < n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n; S.push({ x, z, h: K.landNoRoad(x, z, o).h, zl: ax === bx }); } }
    const e = PATH[PATH.length - 1]; S.push({ x: e[0], z: e[1], h: K.landNoRoad(e[0], e[1], o).h, zl: false });
    for (let it = 0; it < 6; it++) for (let i = 1; i + 1 < S.length; i++) S[i].hs = (S[i - 1].h + 2 * S[i].h + S[i + 1].h) / 4; for (const s of S) { s.h = s.hs ?? s.h; s.q = s.zl ? Math.floor(s.h * 2) / 2 : s.h; }
    pathBusy = false; return pathS = S; };
  W.pathAt = (x, z) => { const S = pathSamples(); if (!S) return null; let best = 1e9, bs = null; for (let i = 0; i + 1 < PATH.length; i++) { const [ax, az] = PATH[i], [bx, bz] = PATH[i + 1]; const d = segDist(x, z, ax, az, bx, bz); if (d < best) { best = d; } }
    if (best > 6) return { d: best }; for (const s of S) { const d = Math.hypot(s.x - x, s.z - z); if (d < (bs ? bs.dd : 1e9)) bs = { dd: d, s }; } return { d: best, s: bs.s }; };
  K.shape(560, -680, 720, -540, (x, z, o) => { if (pathBusy) return; const p = W.pathAt(x, z); if (!p || p.d > 5) return;
    const k = K.smooth(5, 1.7, p.d); o.h = K.lerp(o.h, p.s.q, k); if (p.d < 1.7) o.top = p.s.zl ? M.cobble : M.path; });
  // the pilgrim path keeps its own list of rope posts
  const pathPosts = add => { const S = pathSamples(); const hAt = (x, z) => { let b = null, bd = 1e9; for (const s of S) { const d = Math.hypot(s.x - x, s.z - z); if (d < bd) { bd = d; b = s; } } return b.q; };
    for (let i = 0; i + 1 < PATH.length; i++) { const [ax, az] = PATH[i], [bx, bz] = PATH[i + 1]; if (ax !== bx) continue;
      for (let z = az; z > bz + 2.4; z -= 2.5) for (const sd of [-1.9, 1.9]) { const h0 = hAt(ax, z), h1 = hAt(ax, z - 2.5), rise = K.clamp(Math.round((h1 - h0) * 4), -12, 12); put(add, 'wild.ropepost', ax + sd, z, { v: rise + 12, y: h0, pad: false }); } } };

  /* ---------- 6b. where the fire baskets stand ---------- */
  const WILD_ZONES = () => [[262, 585, 16], [247, 520, 10], ...CED.map(t => [t.x, t.z, 22]), [-358, 548, 14], [-300, 520, 12]];
  const pickBeacon = (id, S) => { const o = {}, rr = Math.min(S.r, 160); let best = null;
    for (const f of id === 'castle' ? [1.1, 1.2] : [.85, .95, 1.05]) for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12 + .1, x = S.x + Math.cos(a) * rr * f, z = S.z + Math.sin(a) * rr * f;
      K.landNoRoad(x, z, o); const h = o.h; if (o.w > h - .3 || o.riv < 12 || nearRoad(x, z, 9) || K.craterR(x, z) < 300) continue;
      if (segDist(x, z, -352, -170, -440, -410) < 16 || Math.hypot(x + 440, z + 410) < 40 || Math.hypot(x + 110, z + 662) < 45) continue;
      if (WILD_ZONES().some(([zx, zz, zr]) => Math.hypot(x - zx, z - zz) < zr + 8)) continue; if (x > KV.x0 - 10 && x < KV.x1 + 10 && z > KV.z0 - 10 && z < KV.z1 + 10) continue;
      let sl = 0; for (const [dx, dz] of [[3, 0], [-3, 0], [0, 3], [0, -3]]) sl = Math.max(sl, Math.abs(K.landNoRoad(x + dx, z + dz, o).h - h) / 3);
      const sc = h - 12 * sl; if (!best || sc > best.sc) best = { id, x: Math.round(x), z: Math.round(z), y: 0, r: 6, sc }; }
    return best; };
  let beacons = null;
  const initBeacons = () => { if (beacons) return beacons; const L = []; const o = {};
    L.push({ id: 'hiwa', x: 0, y: 67, z: 0, r: 27, tower: true });
    for (const id of ['castle', 'shrine', 'temple', 'thatch', 'yumoto', 'bamboo', 'cedars', 'harbor']) { const b = pickBeacon(id, K.SITES[id]); if (b) { delete b.sc; L.push(b); } }
    L.push({ id: 'volcano', x: 660, z: -665, y: 0, r: 6 });
    for (const b of L) if (!b.tower) b.y = Math.round(K.landNoRoad(b.x, b.z, o).h * 4) / 4;
    return beacons = L; };
  // K.BEACONS: [{id, x, y, z, r}] - y is the levelled ground the basket stands on (the fire burns about 5 m above it). hiwa = the Great Fire Tower (its builder owns the fire).
  Object.defineProperty(K, 'BEACONS', { get: initBeacons, enumerable: true, configurable: true });

  /* ---------- placements ---------- */
  const inSite = (x, z, f = 1) => { for (const k in K.SITES) { const S = K.SITES[k]; if (Math.hypot(x - S.x, z - S.z) < S.r * f) return k; } return null; };
  K.SITEBUILD.push(add => {
    const at = (n, x, z, o = {}) => put(add, n, x, z, o);
    // --- Bamboo Sea ---
    at('wild.teahouse', 262, 585, { r: 3, pad: 2 });
    const R3 = K.ROADS[3]; let xr = 196; { let bd = 1e9; for (const p of R3.pts) { const d = Math.abs(p[1] - 585); if (d < bd && Math.abs(p[0] - 200) < 40) { bd = d; xr = p[0]; } } }
    const br0 = 229 - 3.25, br1 = 229 + 3.25;
    const lay = (x0, x1) => { let x = x0; while (x1 - x >= 8) { at('wild.fencepath', x + 4, 585, { r: 1, v: 0 }); x += 8; } if (x1 - x > .5) at('wild.fencepath', x1 - 2, 585, { r: 1, v: 1 }); };
    lay(xr + R3.w / 2 + 1, br0); lay(br1, 251.5);
    at('wild.stonebridge', 229, 585, { r: 1, v: 1, y: Math.max(gnd(br0 - .5, 585), gnd(br1 + .5, 585)), pad: false });
    at('wild.stonebridge', 221, 522, { r: 1, v: 0, y: Math.max(gnd(217, 522), gnd(225, 522)), pad: false });
    at('wild.hermit', 247, 520, { r: 3, pad: 2 });
    at('wild.waystone', xr + R3.w / 2 + 2, 590, { r: 3, v: 1 }); at('wild.jizo', xr + R3.w / 2 + 2.5, 579, { r: 3, v: 0 });
    // --- Elder Cedars ---
    cedarPlan(); CED.forEach((t, i) => at('cedar.giant', t.x, t.z, { v: i, y: t.gy, pad: false }));
    CBR.forEach(([a, b, L], i) => { const A = CED[a], B = CED[b], Yd = Math.round(L * 4); if (A.z === B.z) at('cedar.bridge', (Math.min(A.cx, B.cx) + DH) / 4, A.cz / 4, { v: i, y: (Yd + 1) / 4, pad: false }); else at('cedar.bridge', A.cx / 4, (Math.min(A.cz, B.cz) + DH) / 4, { v: i, y: (Yd + 1) / 4, pad: false }); });
    at('cedar.camp', -358, 548, { r: 0, pad: 1 }); at('cedar.shrine', -300, 520, { r: 3, pad: 1 });
    // --- kiln village ---
    KILNS.forEach((k, i) => at('kiln.noborigama', k.x, k.zf, { v: i, y: k.y, pad: false }));
    const R1 = K.ROADS[1], roadX = z => { let b = null, bd = 1e9; for (const p of R1.pts) { const d = Math.abs(p[1] - z); if (d < bd) { bd = d; b = p; } } return bd < 8 ? b[0] : null; };
    const kilnZone = (x, z, m) => KILNS.some(k => Math.abs(x - k.x) < 9 + m && z < k.zf + 4 + m && z > k.zf - 36 - m);
    const lavaNear = (x, z, m) => { const l = lavaSide(x, z); return l.al > 30 && l.al < 280 && Math.abs(l.side) < m; };
    const plan = [['kiln.stall', 0], ['kiln.workshop', 0], ['kiln.home', 0], ['kiln.rack', 0], ['kiln.home', 1], ['kiln.workshop', 1], ['kiln.glass', 0], ['kiln.home', 2], ['kiln.wood', 0], ['kiln.kura', 0], ['kiln.workshop', 2], ['kiln.claypit', 0], ['kiln.home', 0],
      ['kiln.rack', 1], ['kiln.home', 1], ['kiln.wood', 1], ['kiln.home', 2], ['kiln.claypit', 1], ['kiln.workshop', 0], ['kiln.home', 1], ['kiln.rack', 0], ['kiln.home', 0], ['kiln.wood', 0], ['kiln.workshop', 1]];
    let pi = 0; const used = [];
    for (let n = 0; n < KV.n && pi < plan.length; n++) for (const x of [571, 588, 624, 641, 657]) { if (pi >= plan.length) break; const z = kvZ(n), rx = roadX(z);
      if (rx !== null && Math.abs(x - rx) < 13) continue; if (kilnZone(x, z, 5) || lavaNear(x, z, 18) || (n + x) % 7 === 3) continue;
      const [nm, vv] = plan[pi++]; at(nm, x, z + .25, { v: vv, y: kvLev(n), pad: false }); used.push([x, n]); }
    for (let n = 1; n < KV.n; n++) { const ze = -440 - 9 * n; for (let x = KV.x0 + 4.5; x < KV.x1; x += 9) { const rx = roadX(ze);
      if (rx !== null && Math.abs(x - rx) < 9) continue; if (kilnZone(x, ze, 1) || lavaNear(x, ze, 14)) continue; at('kiln.jarwall', x, ze - .25, { v: K.h2(Math.round(x), n, 5) < .4 ? 0 : 1 + (n & 1), y: kvLev(n - 1), pad: false }); } }
    // --- Mount Okibi ---
    at('wild.pilgrimgate', PATH[0][0], PATH[0][1] + 2, { r: 0, y: pathSamples()[0].q, pad: false });
    pathPosts(add);
    const e = PATH[PATH.length - 1]; at('wild.summithut', e[0] + 9, e[1] + 4, { r: 0, pad: 1 });
    for (const [x, z, vv] of [[642, -690, 0], [700, -655, 1], [728, -680, 2], [650, -640, 1], [735, -760, 0]]) at('wild.vent', x, z, { v: vv, pad: false });
    for (const [x, z, vv] of [[690, -630, 0], [628, -662, 1], [745, -705, 2], [702, -606, 1], [655, -612, 2], [610, -690, 0]]) if (!lavaNear(x, z, 8)) at('wild.obsidian', x, z, { v: vv, pad: false });
    // --- fire baskets ---
    for (const b of initBeacons()) if (!b.tower) at('fire.basket', b.x, b.z, { y: b.y, pad: 3 });
    // --- roadsides ---
    const R = K.ROADS, cyc = ['wild.jizo', 'wild.waystone', 'wild.teastall', 'wild.cart', 'wild.fence', 'wild.terrace', 'wild.jizo', 'wild.fence', 'wild.teastall', 'wild.waystone'];
    let ci = 0, mk = 0;
    R.forEach((road, ri) => { const P = road.pts; let acc = 0, next = 30, nextMk = 200, side = ri & 1 ? 1 : -1;
      for (let i = 0; i + 1 < P.length; i++) { const [ax, az] = P[i], [bx, bz] = P[i + 1], L = Math.hypot(bx - ax, bz - az); acc += L;
        const isMk = acc >= nextMk; if (acc < next && !isMk) continue; const tx = (bx - ax) / L, tz = (bz - az) / L, nx = -tz * side, nz = tx * side;
        const n = isMk ? 'wild.marker' : cyc[ci % cyc.length], off = road.w / 2 + (n === 'wild.teastall' ? 6.5 : n === 'wild.terrace' ? 5 : 2.6), x = ax + nx * off, z = az + nz * off;
        if (inSite(x, z, 1.02) || K.craterR(x, z) < 300 || K.riverAt(x, z).d < 10 || (x > KV.x0 - 20 && x < KV.x1 + 20 && z > KV.z0 - 20 && z < KV.z1 + 20) || initBeacons().some(b => Math.hypot(b.x - x, b.z - z) < 14)) { next = acc + 12; continue; }
        const r = faceTo(-nx, -nz); let vv = 0; if (n === 'wild.jizo') vv = mk % 3; else if (n === 'wild.marker') vv = mk % 3; else if (n === 'wild.waystone') vv = ci % 3; else vv = ci % 2;
        const fr = n === 'wild.fence' ? (Math.abs(tx) > Math.abs(tz) ? 0 : 1) : r;
        at(n, x, z, { r: fr, v: vv, pad: n === 'wild.terrace' ? 1 : 1 });
        if (isMk) { nextMk = acc + 400; mk++; } else { ci++; next = acc + 55 + 20 * K.h2(i, ri, 3); } side = -side; } });
    // a timber footbridge across the river where the south road runs closest to it, with a spur path
    { const P = R[3].pts; let best = null; for (const p of P) { const rv = K.riverAt(p[0], p[1]); if (!best || rv.d < best.d) best = { d: rv.d, p }; }
      const rx = 10 + (50 - 10) * .78, rz = 320 + (410 - 320) * .78, lev = K.riverAt(rx, rz).lev; W.footbridge = { x: rx, z: rz, lev, from: best.p };
      at('wild.bridge', rx, rz, { r: 1, v: 4, y: lev + 3, pad: false }); }
  });
  K.shape(30, 360, 115, 420, (x, z, o) => { const f = W.footbridge; if (!f) return; const ex = f.x + 12.5, d = segDist(x, z, ex, f.z, f.from[0], f.from[1]); if (d < 2.6) { o.top = M.path; if (d < 6) o.h = K.lerp(o.h, Math.max(o.h, f.lev + 3 - .25), K.smooth(2.6, 1, d)); } });
}
