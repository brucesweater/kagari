'use strict';
/* NATURE: trees, plants, rocks and the ground cover of the whole country. Owner: nature.
   Prefabs (all true size, 1 cell = 0.25 m, ay = first cell above ground, roots/trunks reach below it):
     nature.elder cedar pine maple ginkgo cherry oak willow bamboo sapling bush azalea fern reed lotus boulder log stump deadtree
     grasspatch flowers mushroom
   K.natureCell(cx, cz, add) fills one 32 m cell; K.surface(x, z, o, slope) picks the ground material. */
{
  const M = K.M, D = K.defMat, h2 = K.h2, h3 = K.h3, sat = K.sat, smooth = K.smooth, lerp = K.lerp, noise2 = K.noise2;
  // ---- own materials (10) ----
  D('needle', { c: '#2c4630', c2: '#3b5a3a', pat: 'leaf', hard: .4, burn: .9, snd: 'leaf', mass: .1 });     // cedar foliage
  D('pineN', { c: '#2f4a2c', c2: '#466636', pat: 'leaf', hard: .4, burn: .9, snd: 'leaf', mass: .1 });      // black pine needles
  D('mossbark', { c: '#55603a', c2: '#6f7a45', pat: 'bark', hard: 3, burn: .3, snd: 'wood', mass: .7 });
  D('deadwood', { c: '#77706a', c2: '#5c5550', pat: 'bark', hard: 2.5, burn: .6, snd: 'wood', mass: .5 });
  D('azalea', { c: '#c8406a', c2: '#e2668a', pat: 'leaf', hard: .4, burn: .9, snd: 'leaf', mass: .1 });
  D('flowerW', { c: '#ece6d8', c2: '#fffaf0', pat: 'leaf', hard: .3, burn: .9, snd: 'leaf', mass: .1 });
  D('flowerY', { c: '#e0b832', c2: '#f3d55a', pat: 'leaf', hard: .3, burn: .9, snd: 'leaf', mass: .1 });
  D('flowerP', { c: '#6b55a8', c2: '#8d78c6', pat: 'leaf', hard: .3, burn: .9, snd: 'leaf', mass: .1 });
  D('lotusL', { c: '#4d7a40', c2: '#6a9450', pat: 'leaf', hard: .3, burn: .6, snd: 'leaf', mass: .1 });
  D('leafB', { c: '#8a6232', c2: '#a87d40', pat: 'leaf', hard: .4, burn: .9, snd: 'leaf', mass: .1 });       // brown autumn oak

  // ---------- drawing helpers (cells) ----------
  /* face-connected one-cell path */
  const seg = (v, a, b, m) => {
    let x = Math.round(a[0]), y = Math.round(a[1]), z = Math.round(a[2]); const X = Math.round(b[0]), Y = Math.round(b[1]), Z = Math.round(b[2]);
    const put = () => { if (!v.get(x, y, z) || v.get(x, y, z) !== m && typeof m === 'number') v.set(x, y, z, typeof m === 'function' ? m(x, y, z) : m); };
    put(); const n = Math.max(Math.abs(X - x), Math.abs(Y - y), Math.abs(Z - z)), sx = x, sy = y, sz = z;
    for (let i = 1; i <= n; i++) { const t = i / n, nx = Math.round(sx + (X - sx) * t), ny = Math.round(sy + (Y - sy) * t), nz = Math.round(sz + (Z - sz) * t);
      if (ny !== y) { y = ny; put(); } if (nx !== x) { x = nx; put(); } if (nz !== z) { z = nz; put(); } }
  };
  /* tapering wooden limb; always keeps a face-connected core */
  const limb = (v, a, b, r0, r1, m) => { if (Math.max(r0, r1) >= .75) v.line(a, b, Math.max(r0, .5), m, Math.max(r1, .5)); seg(v, a, b, m); };
  /* leaf cluster: dense core, porous shell, lumpy. mats: [id, ...] picked by hash. lo = squash of the lower half (pine pads) */
  const cluster = (v, cx, cy, cz, rx, ry, rz, mats, seed, o = {}) => {
    const core = o.core ?? .45, por = o.por ?? .55, lo = o.lo ?? 1, nm = mats.length, wood = o.keep;
    for (let y = Math.floor(cy - ry * lo); y <= Math.ceil(cy + ry); y++) { const dy = y < cy ? (y - cy) / (ry * lo) : (y - cy) / ry;
      for (let z = Math.floor(cz - rz); z <= Math.ceil(cz + rz); z++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const d = ((x - cx) / rx) ** 2 + dy * dy + ((z - cz) / rz) ** 2; if (d > 1) continue;
        const lump = K.noise3(x * .33 + seed, y * .33, z * .33) * .45;
        if (d > core + lump * .5) { if (h3(x, y, z, seed) < por * (d - core) / (1 - core) + lump * .4) continue; }
        if (v.get(x, y, z) && !wood) continue;
        v.set(x, y, z, nm === 1 ? mats[0] : mats[Math.floor(h3(x, y, z, seed + 7) * nm)]);
      } }
  };
  /* remove cells that do not reach the ground (y < max(1, ay)) through faces */
  const prune = v => {
    const { sx, sy, sz, d } = v, lay = sx * sz, seen = new Uint8Array(d.length), q = new Int32Array(d.length); let h = 0, e = 0; const base = Math.max(1, v.ay);
    for (let i = 0; i < lay * base && i < d.length; i++) if (d[i] && d[i] !== 255) { seen[i] = 1; q[e++] = i; }
    while (h < e) { const i = q[h++], x = i % sx, z = ((i / sx) | 0) % sz, y = (i / lay) | 0;
      if (x > 0 && !seen[i - 1] && d[i - 1]) { seen[i - 1] = 1; q[e++] = i - 1; } if (x < sx - 1 && !seen[i + 1] && d[i + 1]) { seen[i + 1] = 1; q[e++] = i + 1; }
      if (z > 0 && !seen[i - sx] && d[i - sx]) { seen[i - sx] = 1; q[e++] = i - sx; } if (z < sz - 1 && !seen[i + sx] && d[i + sx]) { seen[i + sx] = 1; q[e++] = i + sx; }
      if (y > 0 && !seen[i - lay] && d[i - lay]) { seen[i - lay] = 1; q[e++] = i - lay; } if (y < sy - 1 && !seen[i + lay] && d[i + lay]) { seen[i + lay] = 1; q[e++] = i + lay; } }
    for (let i = 0; i < d.length; i++) if (d[i] && d[i] !== 255 && !seen[i]) d[i] = 0;
    return v;
  };
  /* shrink the box to the solid cells, keep the anchor on the same cell */
  const crop = v => {
    let x0 = 1e9, x1 = -1, y1 = -1, z0 = 1e9, z1 = -1; const { sx, sy, sz, d } = v;
    for (let y = 0, i = 0; y < sy; y++) for (let z = 0; z < sz; z++) for (let x = 0; x < sx; x++, i++) if (d[i]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; y1 = y; }
    if (x1 < 0) return v; x0 = Math.min(x0, v.ax); x1 = Math.max(x1, v.ax); z0 = Math.min(z0, v.az); z1 = Math.max(z1, v.az);
    const w = new K.Vox(x1 - x0 + 1, Math.max(y1 + 1, v.ay + 1), z1 - z0 + 1);
    for (let y = 0; y < w.sy; y++) for (let z = 0; z < w.sz; z++) { const s = x0 + sx * (z + z0 + sz * y); w.d.set(d.subarray(s, s + w.sx), w.sx * (z + w.sz * y)); }
    w.ax = v.ax - x0; w.az = v.az - z0; w.ay = v.ay; return w;
  };
  const finish = v => crop(prune(v));
  const dirOf = (yaw, pitch) => [Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch), Math.sin(yaw) * Math.cos(pitch)];
  const add3 = (a, d, s) => [a[0] + d[0] * s, a[1] + d[1] * s, a[2] + d[2] * s];
  /* bark with moss on the north (-z) side and low down */
  const barkFn = (base, cx, cz, seed, mossy = .3) => (x, y, z) => { const n = K.noise3(x * .2 + seed, y * .12, z * .2) + (cz - z) * .04 - y * .004; return n > 1 - mossy * 1.6 ? M.mossbark : base; };
  /* recursive broadleaf branching. o: {spread, up, shrink, leaf:[mats], cr:[rx,ry], seed, mid, wood} */
  const grow = (v, rng, p, yaw, pitch, len, r, depth, o) => {
    const e = add3(p, dirOf(yaw, pitch), len); limb(v, p, e, r, r * .68, o.wood);
    if (depth <= 0) { const s = rng.range(.8, 1.2); cluster(v, e[0], e[1] + 1, e[2], o.cr[0] * s, o.cr[1] * s, o.cr[0] * s, o.leaf, o.seed + rng.int(0, 999), o.cl); return; }
    if (o.mid && depth === 1 && rng.chance(o.mid)) { const m = add3(p, dirOf(yaw, pitch), len * .6), s = rng.range(.6, .85); cluster(v, m[0], m[1] + 1, m[2], o.cr[0] * s, o.cr[1] * s, o.cr[0] * s, o.leaf, o.seed + rng.int(0, 999), o.cl); }
    const n = rng.int(o.kids?.[0] ?? 2, o.kids?.[1] ?? 3);
    for (let i = 0; i < n; i++) grow(v, rng, e, yaw + rng.range(-o.spread, o.spread), K.clamp(pitch + rng.range(-.25, .25) + (o.up || 0), -.35, 1.45), len * rng.range(o.shrink[0], o.shrink[1]), r * .68, depth - 1, o);
  };
  /* tree trunk: straight-ish column with flare at the foot, from y=0 to y=top (cells) */
  const trunk = (v, cx, cz, top, r0, r1, m, lean = [0, 0], flare = 1.5, shell = 0) => {
    for (let y = 0; y <= top; y++) { const t = y / top, r = lerp(r0, r1, t) + Math.max(0, flare * (1 - y / 10)) * (y < 10 ? 1 : 0), ox = lean[0] * t * t, oz = lean[1] * t * t; v.cyl(cx + ox, y, cz + oz, Math.max(r, .5), 1, m); if (shell && y > 6 && r > shell + 1.5) v.cyl(cx + ox, y, cz + oz, r - shell, 1, 0); }
    return [cx + lean[0], top, cz + lean[1]];
  };
  const roots = (v, rng, cx, cz, ay, r, n, len, m) => { for (let i = 0; i < n; i++) { const a = i / n * 6.283 + rng.range(-.3, .3), L = len * rng.range(.7, 1.2); limb(v, [cx + Math.cos(a) * r * .5, ay + r * .9, cz + Math.sin(a) * r * .5], [cx + Math.cos(a) * (r + L), ay - 2, cz + Math.sin(a) * (r + L)], r * .55, .6, m); } };

  // ---------- trees ----------
  /* sugi: straight trunk, conical crown of layered sprays */
  const sugi = (v, rng, cx, cz, ay, H, r0, CR, seed, o = {}) => {
    const bark = o.bark || barkFn(M.bark, cx, cz, seed, o.moss ?? .25), mats = o.leaf || [M.needle, M.needle, M.leafC];
    const lean = [rng.range(-2, 2), rng.range(-2, 2)], top = trunk(v, cx, cz, ay + H, r0, .6, bark, lean, o.flare ?? 1.8, o.shell || 0);
    roots(v, rng, cx, cz, ay, r0, o.nroots ?? 5, r0 * 1.6 + 2, bark);
    const start = ay + Math.round(H * (o.bare ?? rng.range(.38, .5))), step = o.step ?? 5;
    for (let y = ay + 8; y < start; y += rng.int(5, 9)) { const a = rng.range(0, 6.28), L = rng.range(3, 6); const t = (y - ay) / H; limb(v, [cx + lean[0] * t * t, y, cz + lean[1] * t * t], [cx + lean[0] * t * t + Math.cos(a) * L, y - 1, cz + lean[1] * t * t + Math.sin(a) * L], .5, .5, M.barkD); }
    let a0 = rng.range(0, 6.28);
    for (let y = start; y < ay + H - 2; y += step + rng.int(-1, 1)) {
      const t = (y - start) / (ay + H - start), tt = (y - ay) / H, px = cx + lean[0] * tt * tt, pz = cz + lean[1] * tt * tt, n = rng.int(o.whorl?.[0] ?? 3, o.whorl?.[1] ?? 4), reach = CR * Math.pow(1 - t, .85) * rng.range(.85, 1.05) + 2;
      for (let i = 0; i < n; i++) { const a = a0 + i / n * 6.283 + rng.range(-.5, .5), L = reach * rng.range(.7, 1), yy = y + rng.int(-2, 2), lift = lerp(-.05, .35, t) + rng.range(-.08, .08), e = [px + Math.cos(a) * L, yy + L * lift, pz + Math.sin(a) * L];
        limb(v, [px, yy, pz], e, o.br ?? .9, .5, M.barkD);
        const rx = Math.max(2.2, L * (o.spray ?? .5)) * rng.range(.85, 1.15), ry = (o.sprayH ?? 2.4) * rng.range(.85, 1.3);
        cluster(v, px + Math.cos(a) * L * .7, yy + L * lift * .7 + 1, pz + Math.sin(a) * L * .7, rx, ry, rx * rng.range(.7, 1), mats, seed + y * 13 + i, { lo: .75, por: .62, core: .38 });
        if (L > 8 && rng.chance(.6)) { const b = a + rng.range(-.7, .7), m = [px + Math.cos(a) * L * .45, yy + L * lift * .45, pz + Math.sin(a) * L * .45]; cluster(v, m[0] + Math.cos(b) * 2, m[1] + 1, m[2] + Math.sin(b) * 2, rx * .6, ry * .8, rx * .6, mats, seed + y * 17 + i, { lo: .75, por: .62 }); } }
      a0 += 2.4;
    }
    cluster(v, top[0], top[1] - 2, top[2], 2.6, 5, 2.6, mats, seed + 3, { core: .5 });
    return top;
  };
  K.def('nature.cedar', (vr, rng) => {
    const H = [100, 84, 112, 76][vr], CR = Math.round(H * .15), r0 = 1.2 + (H - 72) / 50, S = 2 * CR + 12, v = new K.Vox(S, H + 16, S); v.ay = 4; v.ax = v.az = S >> 1;
    sugi(v, rng, v.ax, v.az, v.ay, H, r0, CR, vr * 101 + 5, { leaf: vr === 3 ? [M.needle, M.leafC, M.leafC, M.leafP] : undefined }); return finish(v);
  }, { variants: 4 });
  K.def('nature.elder', (vr, rng) => {
    const H = [210, 236, 186][vr], CR = [46, 50, 42][vr], r0 = [8.5, 10, 7][vr], S = 2 * CR + 14, v = new K.Vox(S, H + 14, S); v.ay = 8; v.ax = v.az = S >> 1;
    const cx = v.ax, cz = v.az, seed = vr * 313 + 11, bark = barkFn(M.bark, cx, cz, seed, .55);
    sugi(v, rng, cx, cz, v.ay, H, r0, CR, seed, { bark, flare: 5, nroots: 0, bare: .42, step: 8, whorl: [3, 4], br: 2, spray: .4, sprayH: 4.2, moss: .5, shell: 3 });
    // buttress roots that run down the ground
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + rng.range(-.25, .25), L = rng.range(10, 17); limb(v, [cx + Math.cos(a) * r0 * .6, v.ay + 14, cz + Math.sin(a) * r0 * .6], [cx + Math.cos(a) * (r0 + L), v.ay - 3, cz + Math.sin(a) * (r0 + L)], 3.4, 1, bark); }
    // fluted foot: ridges that run up from the buttresses
    for (let y = 0; y < v.ay + 40; y++) { const k = 1 - y / (v.ay + 40); for (let z = Math.floor(cz - r0 - 6); z <= cz + r0 + 6; z++) for (let x = Math.floor(cx - r0 - 6); x <= cx + r0 + 6; x++) { const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz), a = Math.atan2(dz, dx), kk = k * k, rr = lerp(r0, .6, y / (v.ay + H)) + .8 + kk * (1.5 + 4.5 * Math.max(0, Math.sin(a * 4.5 + y * .03 + vr)) ** 2 + 1.2 * K.noise2(a * 3, y * .1)); if (d <= rr && d > rr - 3.5) v.set(x, y, z, bark(x, y, z)); } }
    // two or three great limbs that carry their own crowns
    for (let i = 0; i < 2 + (vr & 1); i++) { const a = i * 2.3 + rng.range(-.4, .4), y0 = v.ay + Math.round(H * rng.range(.5, .62)), L = rng.range(22, 30), e = add3([cx, y0, cz], dirOf(a, rng.range(.75, 1)), L); limb(v, [cx, y0, cz], e, 3, 1.6, bark);
      for (let k = 0; k < 5; k++) { const t = k / 5, p = add3(e, [0, 1, 0], k * 7), reach = (16 - k * 3) * rng.range(.8, 1.1); for (let q = 0; q < 3; q++) { const b = rng.range(0, 6.28), f = [p[0] + Math.cos(b) * reach, p[1] + 2, p[2] + Math.sin(b) * reach]; limb(v, p, f, 1, .5, M.barkD); cluster(v, (p[0] + f[0]) / 2 + Math.cos(b) * 2, p[1] + 2, (p[2] + f[2]) / 2 + Math.sin(b) * 2, Math.max(3, reach * .55), 3, Math.max(3, reach * .5), [M.needle, M.needle, M.leafC], vr * 99 + i * 31 + k * 7 + q, { lo: .75, por: .6 }); }
        limb(v, e, p, 1.6, 1.2, bark); } }
    // a few heavy limbs low on the trunk, some broken
    for (let i = 0; i < 3; i++) { const a = rng.range(0, 6.28), y = v.ay + rng.int(50, 85), L = rng.range(10, 20); limb(v, [cx, y, cz], [cx + Math.cos(a) * L, y + L * .35, cz + Math.sin(a) * L], 2.2, 1.2, bark); if (rng.chance(.5)) cluster(v, cx + Math.cos(a) * L, y + L * .35 + 2, cz + Math.sin(a) * L, 5, 3, 5, [M.needle, M.leafC], seed + i, { lo: .6 }); }
    if (vr !== 1) { // hollow you can step into: the opening faces the front (+z)
      const hr = r0 - 2.5; v.cyl(cx, v.ay, cz, hr, 22, K.AIR); v.box(Math.round(cx - 3), v.ay, Math.round(cz), 6, 14, Math.ceil(r0 + 4), K.AIR); v.cyl(cx, v.ay - 1, cz, hr, 1, M.forest);
      for (let y = v.ay + 14; y < v.ay + 18; y++) v.box(Math.round(cx - 3 + (y - v.ay - 14)), y, Math.round(cz + hr - 1), Math.max(1, 6 - 2 * (y - v.ay - 14)), 1, 6, K.AIR);
    } else { // sacred rope with paper streamers round the trunk
      const y = v.ay + 22, rr = r0 + .9; for (let a = 0; a < 6.283; a += .04) { v.set(Math.round(cx + Math.cos(a) * rr), y, Math.round(cz + Math.sin(a) * rr), M.rope); v.set(Math.round(cx + Math.cos(a) * rr), y + 1, Math.round(cz + Math.sin(a) * rr), M.rope); }
      for (let k = 0; k < 5; k++) { const a = Math.PI / 2 + (k - 2) * .35, x = Math.round(cx + Math.cos(a) * (rr + 1)), z = Math.round(cz + Math.sin(a) * (rr + 1)); v.set(x, y, z, M.rope); v.box(x, y - 4, z, 1, 4, 1, M.linen); }
    }
    return finish(v);
  }, { variants: 3 });
  /* kuromatsu: leaning, twisting trunk, near-flat branches, cloud pads */
  K.def('nature.pine', (vr, rng) => {
    const H = [50, 40, 58, 30][vr], S = 110, v = new K.Vox(S, H + 16, S); v.ay = 3; v.ax = v.az = S >> 1;
    const ang = rng.range(0, 6.28), lean = [.18, .38, .12, .5][vr] * H, seed = vr * 71 + 3, pts = [[v.ax, 0, v.az]];
    for (let i = 1; i <= 6; i++) { const t = i / 6, w = Math.sin(t * 5 + vr) * 2.5; pts.push([v.ax + Math.cos(ang) * lean * Math.pow(t, 1.3) + Math.cos(ang + 1.57) * w, v.ay + H * t, v.az + Math.sin(ang) * lean * Math.pow(t, 1.3) + Math.sin(ang + 1.57) * w]); }
    const r0 = H / 26 + .8; for (let i = 0; i < 6; i++) limb(v, pts[i], pts[i + 1], lerp(r0, .8, i / 6) + (i ? 0 : .6), lerp(r0, .8, (i + 1) / 6), M.barkD);
    roots(v, rng, v.ax, v.az, v.ay, r0, 4, 3, M.barkD);
    const mats = [M.pineN, M.pineN, M.leafC], pad = (x, y, z, rx, ry) => cluster(v, x, y, z, rx, ry, rx * rng.range(.75, 1), mats, seed + Math.round(x * 7 + y * 3 + z), { lo: .35, core: .5, por: .5 });
    const nb = [7, 6, 8, 4][vr];
    for (let i = 0; i < nb; i++) { const t = .42 + .5 * i / nb, k = Math.min(5, Math.floor(t * 6)), f = t * 6 - k, p = [lerp(pts[k][0], pts[k + 1][0], f), lerp(pts[k][1], pts[k + 1][1], f), lerp(pts[k][2], pts[k + 1][2], f)];
      const a = ang + rng.range(-2.6, 2.6) + (i % 2 ? 3.14 : 0), L = rng.range(7, 18) * (1.15 - t * .5), dip = rng.range(-.15, .12), e = add3(p, dirOf(a, dip), L);
      limb(v, p, e, 1.1, .6, M.barkD); const m = add3(p, dirOf(a + rng.range(-.6, .6), dip + .2), L * .55); seg(v, add3(p, dirOf(a, dip), L * .4), m, M.barkD);
      pad(e[0], e[1] + 1.5, e[2], rng.range(4.5, 7), rng.range(2, 2.8)); if (L > 10) pad(m[0], m[1] + 1.5, m[2], rng.range(3.5, 5), 2); }
    const tp = pts[6]; pad(tp[0], tp[1] + 1, tp[2], rng.range(5, 7), 2.8); pad(tp[0] + rng.range(-3, 3), tp[1] + 4, tp[2] + rng.range(-3, 3), 3.5, 2);
    return finish(v);
  }, { variants: 4 });
  const MAPLE = () => [[M.maple, M.maple, M.mapleO], [M.mapleO, M.mapleO, M.maple, M.ginkgo], [M.leafG, M.mapleO, M.leafL, M.maple], [M.maple, M.maple, M.maple, M.leafB]];
  K.def('nature.maple', (vr, rng) => {
    const S = 96, H = [40, 34, 44, 30][vr], v = new K.Vox(S, H + 24, S); v.ay = 3; v.ax = v.az = S >> 1;
    const fork = v.ay + rng.int(8, 13), bark = barkFn(M.barkD, v.ax, v.az, vr, .15); trunk(v, v.ax, v.az, fork, 1.7, 1.3, bark, [0, 0], 1.2); roots(v, rng, v.ax, v.az, v.ay, 1.6, 4, 3, M.barkD);
    const n = rng.int(4, 5), o = { spread: .85, up: -.08, shrink: [.62, .76], leaf: MAPLE()[vr], cr: [3.2, 2.1], seed: vr * 50, mid: .9, wood: M.barkD, kids: [2, 3], cl: { por: .6, core: .4, lo: .7 } }, a0 = rng.range(0, 6.28);
    for (let i = 0; i < n; i++) grow(v, rng, [v.ax, fork, v.az], a0 + i / n * 6.283 + rng.range(-.3, .3), rng.range(.55, .9), (H - fork + v.ay) * rng.range(.36, .42), 1.3, 3, o);
    return finish(v);
  }, { variants: 4 });
  K.def('nature.oak', (vr, rng) => {
    const S = 120, H = [60, 52, 66][vr], v = new K.Vox(S, H + 24, S); v.ay = 3; v.ax = v.az = S >> 1;
    const fork = v.ay + Math.round(H * rng.range(.3, .38)), bark = barkFn(M.barkD, v.ax, v.az, vr + 9, .3); trunk(v, v.ax, v.az, fork, 2.4, 1.9, bark, [rng.range(-1, 1), rng.range(-1, 1)], 1.5); roots(v, rng, v.ax, v.az, v.ay, 2.2, 5, 4, M.barkD);
    const leaf = [[M.leafG, M.leafG, M.leafL, M.leafB], [M.leafB, M.leafB, M.mapleO, M.leafG], [M.leafG, M.leafC, M.leafL]][vr];
    const n = rng.int(4, 5), o = { spread: .75, up: -.04, shrink: [.62, .76], leaf, cr: [3.8, 2.4], seed: vr * 77, mid: .7, wood: M.barkD, kids: [2, 3], cl: { por: .58, core: .42, lo: .7 } }, a0 = rng.range(0, 6.28);
    for (let i = 0; i < n; i++) grow(v, rng, [v.ax, fork, v.az], a0 + i / n * 6.283, rng.range(.4, .75), (H - fork + v.ay) * .36, 1.9, 3, o);
    grow(v, rng, [v.ax, fork, v.az], 0, 1.4, (H - fork + v.ay) * .4, 1.7, 2, o);
    return finish(v);
  }, { variants: 3 });
  K.def('nature.ginkgo', (vr, rng) => {
    const S = 70, H = [64, 72, 54][vr], v = new K.Vox(S, H + 12, S); v.ay = 3; v.ax = v.az = S >> 1;
    const seed = vr * 19 + 4, top = trunk(v, v.ax, v.az, v.ay + H, 2.1, .7, barkFn(M.bark, v.ax, v.az, seed, .1), [0, 0], 1.4); roots(v, rng, v.ax, v.az, v.ay, 2, 4, 3, M.bark);
    const mats = vr === 2 ? [M.ginkgo, M.ginkgo, M.leafL] : [M.ginkgo, M.ginkgo, M.flowerY];
    for (let y = v.ay + Math.round(H * .25), i = 0; y < v.ay + H - 4; y += rng.int(4, 6), i++) {
      const t = (y - v.ay) / H, reach = 18 * Math.pow(Math.sin(Math.PI * Math.min(1, (t - .15) / .9)), .7) + 3;
      for (let k = 0; k < 2; k++) { const a = i * 2.4 + k * 3.14 + rng.range(-.5, .5), up = rng.range(.55, .85), L = reach / Math.cos(up) * rng.range(.75, 1); const e = add3([v.ax, y, v.az], dirOf(a, up), L * .8);
        limb(v, [v.ax, y, v.az], e, 1, .5, M.bark); const sz = 1 + reach / 40; cluster(v, e[0], e[1], e[2], rng.range(3.4, 4.4) * sz, rng.range(2.6, 3.2), rng.range(3.4, 4.4) * sz, mats, seed + y * 5 + k, { por: .72, core: .3 });
        if (L > 8) { const m = add3([v.ax, y, v.az], dirOf(a + rng.range(-.5, .5), up - .3), L * .5); seg(v, add3([v.ax, y, v.az], dirOf(a, up), L * .3), m, M.bark); cluster(v, m[0], m[1], m[2], 2.8, 2.2, 2.8, mats, seed + y * 9 + k, { por: .7, core: .3 }); } }
    }
    cluster(v, top[0], top[1], top[2], 3, 4, 3, mats, seed);
    return finish(v);
  }, { variants: 3 });
  K.def('nature.cherry', (vr, rng) => {
    const S = 100, H = [30, 34, 28][vr], v = new K.Vox(S, H + 22, S); v.ay = 3; v.ax = v.az = S >> 1;
    const fork = v.ay + rng.int(6, 9); trunk(v, v.ax, v.az, fork, 2, 1.6, M.barkP, [rng.range(-1.5, 1.5), rng.range(-1.5, 1.5)], 1); roots(v, rng, v.ax, v.az, v.ay, 1.8, 4, 3, M.barkP);
    const leaf = [[M.mapleO, M.maple, M.leafB, M.mapleO], [M.leafB, M.mapleO, M.leafL], [M.sakura, M.sakura, M.sakura, M.flowerW]][vr];
    const o = { spread: .8, up: -.12, shrink: [.65, .8], leaf, cr: [3.3, 2.2], seed: vr * 31, mid: .9, wood: M.barkP, kids: [2, 3], cl: { por: vr === 2 ? .45 : .66, core: .35, lo: .7 } }, n = rng.int(3, 4), a0 = rng.range(0, 6.28);
    for (let i = 0; i < n; i++) grow(v, rng, [v.ax, fork, v.az], a0 + i / n * 6.283, rng.range(.3, .6), 11, 1.4, 3, o);
    return finish(v);
  }, { variants: 3 });
  K.def('nature.willow', (vr, rng) => {
    const S = 70, H = [34, 40][vr], v = new K.Vox(S, H + 12, S); v.ay = 3; v.ax = v.az = S >> 1;
    const fork = v.ay + Math.round(H * .38), lean = [rng.range(-3, 3), rng.range(-3, 3)]; trunk(v, v.ax, v.az, fork, 2, 1.5, barkFn(M.barkD, v.ax, v.az, 7, .4), lean, 1.2); roots(v, rng, v.ax, v.az, v.ay, 1.8, 4, 3, M.barkD);
    const base = [v.ax + lean[0], fork, v.az + lean[1]], tips = [];
    for (let i = 0; i < 5; i++) { const a = i * 1.26 + rng.range(-.3, .3), e = add3(base, dirOf(a, rng.range(.7, 1.1)), rng.range(12, 18)); limb(v, base, e, 1.2, .6, M.barkD); tips.push(e);
      for (let k = 0; k < 2; k++) { const f = add3(e, dirOf(a + rng.range(-1, 1), rng.range(-.3, .2)), rng.range(5, 9)); seg(v, e, f, M.barkD); tips.push(f); } }
    for (const t of tips) { cluster(v, t[0], t[1], t[2], 3, 2, 3, [M.leafL, M.leafG], 5 + Math.round(t[0] * 3), { por: .5 });
      for (let k = 0; k < 10; k++) { const x = Math.round(t[0] + rng.range(-6, 6)), z = Math.round(t[2] + rng.range(-6, 6)), y = Math.round(t[1] + rng.range(-1, 2)); const L = Math.round(rng.range(5, 24) * rng.range(.6, 1)), m = rng.chance(.6) ? M.leafL : M.leafG; seg(v, t, [x, y, z], M.barkD); for (let q = 0; q < L && y - q > v.ay + 2; q++) v.set(x, y - q, z, m); } }
    return finish(v);
  }, { variants: 2 });

  /* bamboo clump: canes stepped face-to-face, leaf sprays in the upper half */
  K.def('nature.bamboo', (vr, rng) => {
    const S = 64, v = new K.Vox(S, 72, S); v.ay = 2; v.ax = v.az = S >> 1; const n = [14, 10, 16, 12][vr], seed = vr * 41;
    for (let c = 0; c < n; c++) {
      const a = rng.range(0, 6.28), rr = Math.sqrt(rng()) * 8, bx = v.ax + Math.cos(a) * rr, bz = v.az + Math.sin(a) * rr, h = rng.int(48, 64), la = a + rng.range(-.6, .6), lean = rng.range(3, 10);
      const mat = rng.chance(.06) ? M.riceG : M.bamboo; let px = Math.round(bx), pz = Math.round(bz);
      for (let y = 0; y < v.ay + h; y++) { const t = y / (v.ay + h), x = Math.round(bx + Math.cos(la) * lean * t * t), z = Math.round(bz + Math.sin(la) * lean * t * t);
        if (x !== px) { v.set(x, y - 1, pz, mat); px = x; } if (z !== pz) { v.set(px, y - 1, z, mat); pz = z; } v.set(px, y, pz, mat);
        if (t > .45 && y % 3 === c % 3 && rng.chance(.6)) { const sa = rng.range(0, 6.28), L = rng.int(2, 4), e = [px + Math.cos(sa) * L, y + 1, pz + Math.sin(sa) * L]; seg(v, [px, y, pz], e, mat);
          cluster(v, e[0] + Math.cos(sa) * 1.5, e[1], e[2] + Math.sin(sa) * 1.5, rng.range(2, 3.2), 1.2, rng.range(2, 3.2), [M.bambooL, M.bambooL, M.leafL, M.leafG], seed + y * 7 + c, { lo: .7, por: .62, core: .28 }); } }
      cluster(v, px, v.ay + h, pz, 2.4, 2.2, 2.4, [M.bambooL], seed + c, { por: .5 });
    }
    // dry fallen leaves and shoots at the foot
    for (let i = 0; i < 30; i++) { const x = Math.round(v.ax + rng.range(-10, 10)), z = Math.round(v.az + rng.range(-10, 10)); if (!v.get(x, 1, z)) v.set(x, 1, z, M.grassDry); }
    return finish(v);
  }, { variants: 4 });

  // ---------- small plants ----------
  K.def('nature.sapling', (vr, rng) => {
    const v = new K.Vox(24, 24, 24); v.ay = 1; v.ax = v.az = 12; const H = rng.int(10, 16), leaf = [[M.needle, M.leafC], [M.maple, M.mapleO], [M.leafG, M.leafL]][vr];
    seg(v, [12, 0, 12], [12 + rng.range(-1.5, 1.5), H, 12 + rng.range(-1.5, 1.5)], M.barkD);
    for (let i = 0; i < 3; i++) { const y = H - i * 4, a = rng.range(0, 6.28), r = vr === 0 ? 1.5 + i * 1.3 : 2.4; seg(v, [12, y - 1, 12], [12 + Math.cos(a) * r, y, 12 + Math.sin(a) * r], M.barkD); cluster(v, 12 + Math.cos(a) * r * .6, y, 12 + Math.sin(a) * r * .6, r + .6, 1.5, r + .6, leaf, vr * 9 + i, { por: .5 }); }
    return finish(v);
  }, { variants: 3 });
  K.def('nature.bush', (vr, rng) => {
    const v = new K.Vox(14, 10, 14); v.ay = 1; v.ax = v.az = 7; const leaf = [[M.leafG, M.leafC], [M.leafP, M.leafC], [M.maple, M.mapleO, M.leafB], [M.leafL, M.ginkgo, M.leafG]][vr];
    const rx = rng.range(3, 4.5), ry = rng.range(2, 3.2); v.box(7, 0, 7, 1, 2, 1, M.barkD);
    cluster(v, 7, ry * .75, 7, rx, ry, rx * rng.range(.8, 1), leaf, vr * 5 + 1, { por: .45, core: .5 }); if (rng.chance(.7)) cluster(v, 7 + rng.range(-2, 2), ry * .6, 7 + rng.range(-2, 2), rx * .6, ry * .7, rx * .6, leaf, vr * 5 + 2, { por: .5 });
    return finish(v);
  }, { variants: 4 });
  K.def('nature.azalea', (vr, rng) => {
    const v = new K.Vox(22, 10, 22); v.ay = 1; v.ax = v.az = 11; const leaf = [[M.leafP, M.leafP, M.leafC, M.maple], [M.leafP, M.leafC], [M.azalea, M.azalea, M.leafP, M.flowerW]][vr];
    const n = rng.int(1, 3); for (let i = 0; i < n; i++) { const rx = rng.range(4, 7); cluster(v, 11 + (i - (n - 1) / 2) * 5, 2.2, 11 + rng.range(-2, 2), rx, rng.range(3, 4), rx * .8, leaf, vr * 13 + i, { por: .2, core: .7 }); }
    return finish(v);
  }, { variants: 3 });
  K.def('nature.fern', (vr, rng) => {
    const v = new K.Vox(13, 6, 13); v.ay = 1; v.ax = v.az = 6; const m = [M.leafG, M.leafL, M.leafB][vr], m2 = vr === 2 ? M.mapleO : M.leafG; v.set(6, 0, 6, m); v.set(6, 1, 6, m);
    const n = rng.int(6, 9); for (let i = 0; i < n; i++) { const a = i / n * 6.28 + rng.range(-.3, .3), L = rng.range(3.5, 5.5), mid = [6 + Math.cos(a) * L * .5, 3, 6 + Math.sin(a) * L * .5], e = [6 + Math.cos(a) * L, rng.int(1, 2), 6 + Math.sin(a) * L];
      seg(v, [6, 1, 6], mid, m); seg(v, mid, e, m); const px = Math.round(mid[0] - Math.sin(a)), pz = Math.round(mid[2] + Math.cos(a)); if (v.get(px, 3, pz) === 0) v.set(px, 3, pz, m2); }
    return finish(v);
  }, { variants: 3 });
  /* forest floor: fallen leaves flush with the ground, a few lying on top, twigs and a surfacing root. v0 maple/ginkgo, v1 cedar duff, v2 root + moss */
  K.def('nature.litter', (vr, rng) => {
    const S = 18, v = new K.Vox(S, 3, S); v.ay = 1; v.ax = v.az = S >> 1; const sd = rng.int(0, 999);
    const mats = [[M.maple, M.mapleO, M.leafB, M.ginkgo, M.leafB], [M.leafB, M.barkP, M.forest, M.leafB], [M.moss, M.leafB, M.forest, M.mapleO]][vr];
    for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) { const d = Math.hypot(x - S / 2 + .5, z - S / 2 + .5) / (S / 2), n = K.noise2(x * .35 + sd, z * .35) * .45;
      if (d + n > .85 || h2(x, z, sd) < .18) continue; v.set(x, 0, z, mats[Math.floor(h2(x, z, sd + 3) * mats.length)]);
      if (h2(x, z, sd + 5) < .16) v.set(x, 1, z, mats[Math.floor(h2(z, x, sd + 9) * mats.length)]); }
    const tw = vr === 1 ? 3 : 1; for (let i = 0; i < tw; i++) { const a = rng.range(0, 6.28), L = rng.range(3, 6), c = [S / 2 + rng.range(-3, 3), 1, S / 2 + rng.range(-3, 3)]; seg(v, c, [c[0] + Math.cos(a) * L, 1, c[2] + Math.sin(a) * L], M.barkD); for (let x = 0; x < S; x++) for (let z = 0; z < S; z++) if (v.get(x, 1, z) === M.barkD && !v.get(x, 0, z)) v.set(x, 0, z, M.forest); }
    if (vr === 2) { const a = rng.range(0, 6.28), L = 7, p0 = [S / 2 - Math.cos(a) * L, 0, S / 2 - Math.sin(a) * L], p1 = [S / 2, 1, S / 2], p2 = [S / 2 + Math.cos(a) * L, 0, S / 2 + Math.sin(a) * L]; limb(v, p0, p1, .9, .9, M.bark); limb(v, p1, p2, .9, .6, M.bark); }
    return finish(v);
  }, { variants: 3 });
  K.def('nature.reed', (vr, rng) => {
    const v = new K.Vox(16, 14, 16); v.ay = 1; v.ax = v.az = 8; const stem = vr === 1 ? M.grassDry : M.riceG, plume = [M.rope, M.linen, M.rope][vr], n = rng.int(12, 24);
    for (let i = 0; i < n; i++) { const a = rng.range(0, 6.28), r = Math.sqrt(rng()) * 4, x = 8 + Math.cos(a) * r, z = 8 + Math.sin(a) * r, h = rng.int(6, 10), lx = Math.cos(a) * rng.range(0, 2), lz = Math.sin(a) * rng.range(0, 2);
      seg(v, [x, 0, z], [x + lx, h, z + lz], stem); v.set(Math.round(x + lx), h + 1, Math.round(z + lz), plume); if (rng.chance(.5)) v.set(Math.round(x + lx), h + 2, Math.round(z + lz), plume); }
    return finish(v);
  }, { variants: 3 });
  K.def('nature.lotus', (vr, rng) => {
    const v = new K.Vox(18, 10, 18); v.ay = 4; v.ax = v.az = 9; const n = rng.int(4, 7), wl = v.ay - 1;
    for (let i = 0; i < n; i++) { const a = rng.range(0, 6.28), r = rng.range(1, 6), x = Math.round(9 + Math.cos(a) * r), z = Math.round(9 + Math.sin(a) * r), up = rng.chance(.35) ? rng.int(1, 3) : 0, y = wl + up, pr = rng.range(1.3, 2.6), m = rng.chance(.35 + vr * .25) ? M.leafB : M.lotusL;
      v.box(x, 0, z, 1, y + 1, 1, M.lotusL); v.cyl(x, y, z, pr, 1, (X, Y, Z) => (X - x) * (X - x) + (Z - z) * (Z - z) < .6 && up ? M.lotusL : m); }
    for (let i = 0; i < 2 - vr; i++) { const x = 9 + rng.int(-3, 3), z = 9 + rng.int(-3, 3), y = wl + 4; v.box(x, 0, z, 1, y, 1, M.lotusL); v.set(x, y, z, vr === 0 ? M.sakura : M.leafB); v.set(x + 1, y, z, M.sakura); v.set(x - 1, y, z, M.sakura); v.set(x, y + 1, z, vr ? M.leafB : M.flowerY); }
    return finish(v);
  }, { variants: 2 });
  K.def('nature.grasspatch', (vr, rng) => {
    const v = new K.Vox(14, 9, 14); v.ay = 1; v.ax = v.az = 7; const mats = [[M.grass, M.grassD, M.leafL], [M.grassDry, M.grassDry, M.riceG], [M.grassD, M.grassDry, M.grass], [M.grassDry, M.riceG]][vr], n = rng.int(18, 34);
    for (let i = 0; i < n; i++) { const x = rng.int(1, 12), z = rng.int(1, 12), h = vr === 3 ? rng.int(3, 6) : rng.int(1, 3), m = rng.pick(mats); v.box(x, 0, z, 1, h + 1, 1, m); if (vr === 3 && rng.chance(.5)) v.set(x, h + 1, z, M.linen); }
    return finish(v);
  }, { variants: 4 });
  K.def('nature.flowers', (vr, rng) => {
    const v = new K.Vox(12, 6, 12); v.ay = 1; v.ax = v.az = 6; const fl = [[M.crimson], [M.flowerW, M.flowerY], [M.flowerP, M.flowerP, M.flowerW], [M.crimson, M.flowerY, M.flowerW, M.flowerP]][vr], n = rng.int(6, 14);
    for (let i = 0; i < n; i++) { const x = rng.int(1, 10), z = rng.int(1, 10), h = rng.int(1, 3); v.box(x, 0, z, 1, h + 1, 1, vr === 0 ? M.leafL : M.leafG); const m = rng.pick(fl); v.set(x, h + 1, z, m);
      if (vr === 0) { v.set(x + 1, h + 1, z, m); v.set(x, h + 1, z + 1, m); } else if (rng.chance(.3)) v.set(x + 1, h, z, M.leafG); }
    return finish(v);
  }, { variants: 4 });
  K.def('nature.mushroom', (vr, rng) => {
    const v = new K.Vox(8, 5, 8); v.ay = 1; v.ax = v.az = 4; const cap = [M.crimson, M.cedarD, M.flowerW][vr], n = rng.int(2, 4);
    for (let i = 0; i < n; i++) { const x = rng.int(2, 5), z = rng.int(2, 5), h = rng.int(1, 2); v.box(x, 0, z, 1, h + 1, 1, M.linen); v.set(x, h + 1, z, cap); if (rng.chance(.5)) { v.set(x + 1, h + 1, z, cap); v.set(x, h + 1, z + 1, cap); } }
    return finish(v);
  }, { variants: 3 });

  // ---------- rocks and wood on the ground ----------
  K.def('nature.boulder', (vr, rng) => {
    const R = [[2.2, 1.6, 2], [4.4, 3.2, 3.8], [6.5, 4.6, 5.5], [10, 6.5, 8.5], [5, 4.5, 4.2], [4, 3, 3.5]][vr], S = Math.ceil(R[0] * 2.6) + 2, H = Math.ceil(R[1] * 2.4) + 2, v = new K.Vox(S, H, Math.ceil(R[2] * 2.6) + 2);
    const sink = Math.round(R[1] * .55), cx = S / 2, cz = v.sz / 2, cy = R[1], seed = vr * 97 + 1, volc = vr === 5; v.ay = sink; v.ax = Math.floor(cx); v.az = Math.floor(cz);
    const strat = vr === 3;
    for (let y = 0; y < H; y++) for (let z = 0; z < v.sz; z++) for (let x = 0; x < S; x++) {
      const dx = (x + .5 - cx) / R[0], dy = (y + .5 - cy) / R[1], dz = (z + .5 - cz) / R[2], d = Math.sqrt(dx * dx + dy * dy + dz * dz), n = K.noise3(x * .28 + seed, y * .28, z * .28) * .22 + K.noise3(x * .7, y * .7 + seed, z * .7) * .07;
      if (d > .95 + n || (dy > .55 && Math.abs(dx) + Math.abs(dz) > 1.1 - dy * .4)) continue;
      if (vr === 4 && Math.abs(x + .5 - cx - (y - cy) * .25) < .8 && y > cy - 2) continue;   // split boulder
      let m = volc ? (K.noise3(x * .4, y * .4, z * .4) > .25 ? M.scoria : M.basalt) : strat ? ((y + Math.round(n * 6)) % 5 < 2 ? M.cliff : M.rock) : (n > .08 ? M.graniteD : M.rock);
      v.d[v.i(x, y, z)] = m;
    }
    if (!volc) for (let z = 0; z < v.sz; z++) for (let x = 0; x < S; x++) { let top = -1; for (let y = H - 1; y >= 0; y--) if (v.get(x, y, z)) { top = y; break; } if (top < sink) continue;
      const n = K.noise2(x * .3 + seed, z * .3); if (n > -.15) { v.set(x, top, z, n > .25 ? M.moss : M.mossrock); if (n > .4 && top > 0 && v.get(x, top - 1, z)) v.set(x, top - 1, z, M.mossrock); } }
    return finish(v);
  }, { variants: 6 });
  K.def('nature.log', (vr, rng) => {
    const L = [24, 32, 18][vr], r = [1.8, 2.3, 1.5][vr], v = new K.Vox(L + 6, 8, 12); v.ay = 1; v.ax = (L + 6) >> 1; v.az = 6; const cy = r - .3, seed = vr * 3;
    for (let x = 2; x < L + 2; x++) { const rr = r * (1 - .25 * (x - 2) / L); v.ball(x, cy, 6, .6, rr, rr, (X, Y, Z) => { if (X < 3 || X >= L + 1) return M.beamL; return Y >= cy + rr * .4 && K.noise2(X * .4 + seed, Z * .5) > -.2 ? M.mossbark : M.barkD; }); }
    if (vr === 1) v.box(1, Math.round(cy - 1), 5, L - 4, 2, 2, K.AIR); // hollow end
    for (let x = L + 1; x < L + 4; x++) if (rng.chance(.6)) v.set(x, Math.round(cy + rng.int(-1, 1)), 6 + rng.int(-1, 1), M.barkD); // splintered end
    for (let i = 0; i < 3; i++) { const x = rng.int(4, L), y = Math.round(cy + r * .6); v.set(x, y + 1, 6, M.leafB); }
    v.box(2, 0, 5, L, 1, 2, M.barkD); for (let i = 0; i < 4; i++) { const x = rng.int(4, L); v.set(x, Math.round(cy), Math.round(6 + r + .5), M.flowerW); }
    return finish(v);
  }, { variants: 3 });
  K.def('nature.stump', (vr, rng) => {
    const r = [2.2, 3.2, 2.6][vr], h = [3, 4, 6][vr], v = new K.Vox(20, 10, 20); v.ay = 2; v.ax = v.az = 10;
    v.cyl(10, 0, 10, r, v.ay + h, (x, y, z) => y === v.ay + h - 1 && vr !== 2 ? M.beamL : K.noise3(x * .4, y * .4, z * .4) > .3 ? M.mossbark : M.barkD);
    if (vr === 2) for (let a = 0; a < 6.28; a += .5) { const x = Math.round(10 + Math.cos(a) * (r - .5)), z = Math.round(10 + Math.sin(a) * (r - .5)); v.box(x, v.ay + h, z, 1, rng.int(0, 4), 1, M.barkD); }
    else { v.cyl(10, v.ay + h - 1, 10, r - 1.2, 1, M.cedar); v.set(10, v.ay + h - 1, 10, M.beamL); }
    roots(v, rng, 10, 10, v.ay, r, 4, 3, M.barkD); return finish(v);
  }, { variants: 3 });
  K.def('nature.deadtree', (vr, rng) => {
    const S = 60, H = [44, 32, 24][vr], v = new K.Vox(S, H + 16, S); v.ay = 3; v.ax = v.az = S >> 1; const burnt = vr !== 1, wood = burnt ? (x, y, z) => K.noise3(x * .3, y * .2, z * .3) > -.1 || y < 14 ? M.charcoal : M.deadwood : M.deadwood;
    const top = trunk(v, v.ax, v.az, v.ay + H, 1.8, .9, wood, [rng.range(-3, 3), rng.range(-3, 3)], 1); roots(v, rng, v.ax, v.az, v.ay, 1.7, 4, 3, wood);
    for (let y = top[1]; y > top[1] - 3; y--) for (let k = 0; k < 3; k++) v.set(Math.round(top[0] + rng.int(-1, 1)), y, Math.round(top[2] + rng.int(-1, 1)), K.AIR);
    const n = [5, 6, 2][vr]; for (let i = 0; i < n; i++) { const t = rng.range(.4, .85), y = v.ay + H * t, a = rng.range(0, 6.28), L = rng.range(5, 12), b = [v.ax + top[0] * 0 + (top[0] - v.ax) * t * t, y, v.az + (top[2] - v.az) * t * t], e = add3(b, dirOf(a, rng.range(.1, .7)), L);
      limb(v, b, e, .9, .5, wood); if (rng.chance(.6)) seg(v, e, add3(e, dirOf(a + rng.range(-.8, .8), rng.range(.2, .9)), L * .5), wood); }
    for (let x = 0; x < S; x++) for (let z = 0; z < S; z++) for (let y = 0; y < v.sy; y++) if (v.get(x, y, z) === K.AIR) v.set(x, y, z, 0);
    return finish(v);
  }, { variants: 3 });

  // ---------- far copies that keep their trunks ----------
  /* Vox.mip drops thin trunks (a cell survives only when enough of its 2x2x2 block is filled), so far crowns float.
     Here each tree prepares v._m[1..4] itself: the normal copy, plus any trunk cell (bark near the anchor column) that the copy lost. */
  const isWood = id => id && id !== 255 && (K.MATS[id].pat === K.PAT.bark || K.MATS[id].pat === K.PAT.bamboo || id === M.charcoal);
  const keepTrunk = v => {
    if (!v || !v.mip) return v;
    // trunk reach at level 0: widest bark ring near the foot + lean
    let rad = 2; const y0 = Math.min(v.sy - 1, v.ay + 12);
    for (let z = 0; z < v.sz; z++) for (let x = 0; x < v.sx; x++) if (isWood(v.d[x + v.sx * (z + v.sz * y0)])) rad = Math.max(rad, Math.hypot(x - v.ax, z - v.az));
    rad = Math.min(rad + 3, 14);
    for (let l = 1; l <= 4; l++) {
      const p = l === 1 ? v : v._m[l - 1], q = v.mip(l), s = 1 << l, cx = v.ax / s, cz = v.az / s, R = Math.max(1, rad / s + .5);
      for (let y = 0; y < q.sy; y++) for (let z = 0; z < q.sz; z++) for (let x = 0; x < q.sx; x++) {
        const qi = x + q.sx * (z + q.sz * y); if (q.d[qi] && q.d[qi] !== 255) continue;
        if (Math.hypot(x + .5 - cx, z + .5 - cz) > R) continue;
        let w = 0;
        for (let b = 0; b < 2 && !w; b++) for (let c = 0; c < 2 && !w; c++) for (let a = 0; a < 2 && !w; a++) { const X = 2 * x + a, Y = 2 * y + b, Z = 2 * z + c; if (X >= p.sx || Y >= p.sy || Z >= p.sz) continue; const id = p.d[X + p.sx * (Z + p.sz * Y)]; if (isWood(id)) w = id; }
        if (w) q.d[qi] = w;
      }
    }
    return v;
  };
  for (const n of ['cedar', 'pine', 'maple', 'oak', 'ginkgo', 'cherry', 'willow', 'sapling', 'deadtree', 'bamboo']) {
    const d = K.DEFS['nature.' + n]; if (!d || d._kt) continue; const b = d.build; d.build = (vr, rng) => keepTrunk(b(vr, rng)); d._kt = 1;
  }

  // ---------- where things grow ----------
  const forestD = (x, z) => sat(.5 + 1.5 * K.fbm2(x / 170, z / 170, 3, 21) + .3 * noise2(x / 41, z / 41));
  K.forestD = forestD;
  const S = K.SITES, dS = (x, z, s) => Math.hypot(x - s.x, z - s.z);
  const segD = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, t = sat(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)); return Math.hypot(x - ax - dx * t, z - az - dz * t); };
  const G = {}, NP = 64, PX = new Float32Array(NP), PZ = new Float32Array(NP), PH = new Float32Array(NP), PW = new Float32Array(NP), PT = new Uint8Array(NP), PR = new Float32Array(NP), PK = new Float32Array(NP), PV = new Float32Array(NP), PL = new Uint8Array(NP);
  const OK_TOP = new Uint8Array(256); OK_TOP[M.ash] = OK_TOP[M.basalt] = OK_TOP[M.scoria] = 1;
  K.natureCell = (cx, cz, add) => {
    const x0 = cx * 32, z0 = cz * 32, W = K.WORLD; if (x0 + 32 < W.x0 || x0 > W.x1 || z0 + 32 < W.z0 || z0 > W.z1) return;
    if (Math.max(K.craterR(x0, z0), K.craterR(x0 + 32, z0), K.craterR(x0, z0 + 32), K.craterR(x0 + 32, z0 + 32)) < 236) return;
    const mx = x0 + 16, mz = z0 + 16, dCed = dS(mx, mz, S.cedars), dBam = dS(mx, mz, S.bamboo), dTem = dS(mx, mz, S.temple), dShr = Math.min(dS(mx, mz, S.shrine), segD(mx, mz, -352, -170, -440, -410)), dVol = dS(mx, mz, S.volcano), dTha = dS(mx, mz, S.thatch), dYum = dS(mx, mz, S.yumoto), dKiln = Math.hypot(mx - 610, mz + 500);
    const rng = K.rng(cx * 7919 + cz * 104729 + 17); let n = 0;
    const put = (name, x, z, v, y) => { if (n >= 45) return false; add(name, x, z, { v, r: rng.int(0, 3), pad: false, y }); n++; return true; };
    // sample a jittered 8x8 grid (4 m)
    for (let j = 0, i = 0; j < 8; j++) for (let k = 0; k < 8; k++, i++) {
      const x = x0 + 4 * k + 2 + (h2(cx * 8 + k, cz * 8 + j, 3) - .5) * 3.2, z = z0 + 4 * j + 2 + (h2(cx * 8 + k, cz * 8 + j, 4) - .5) * 3.2;
      K.ground(x * 4, z * 4, G); PX[i] = x; PZ[i] = z; PH[i] = G.h; PW[i] = G.w > G.h ? G.w : -999; PT[i] = G.top; PR[i] = G.riv; PK[i] = G.padk || 0; PL[i] = G.lava ? 1 : 0; PV[i] = G.road;
    }
    const slope = i => { const k = i & 7, j = i >> 3, a = k < 7 ? i + 1 : i - 1, b = j < 7 ? i + 8 : i - 8; return Math.max(Math.abs(PH[a] - PH[i]) / Math.max(1, Math.abs(PX[a] - PX[i])), Math.abs(PH[b] - PH[i]) / Math.max(1, Math.abs(PZ[b] - PZ[i]))); };
    const used = new Uint8Array(NP), trees = [];
    const room = (x, z, r) => { for (const t of trees) if ((t[0] - x) ** 2 + (t[1] - z) ** 2 < (r + t[2]) * (r + t[2]) * .36) return false; return true; };
    const tree = (name, x, z, v, r, y) => { if (!room(x, z, r) || !K.free(x, z, r * .7)) return false; if (put(name, x, z, v, y)) { trees.push([x, z, r]); return true; } return false; };
    const volcano = dVol < 420, inVol = dVol < 330;
    // 1) Elder Cedars: one giant per cell, at the driest flat point
    if (dCed < 160 && rng.chance(.75)) { const i = rng.int(18, 45), x = PX[i], z = PZ[i]; if (!PT[i] && PW[i] < 0 && slope(i) < .5 && K.free(x, z, 14) && PK[i] < .1) { if (put('nature.elder', x, z, rng.int(0, 2))) { trees.push([x, z, 11]); used[i] = 1; } } }
    // 2) avenue cedars along the pilgrim roads, other roads get a few pines and cherries
    for (let i = 0; i < NP; i++) {
      const x = PX[i], z = PZ[i], rd = K.roadAt(x, z); if (rd.d > rd.w / 2 + 9) continue; used[i] = 2;
      const pilgrim = (x < 0 && z < -200) || dCed < 260 || (x < -280 && z < 20 && z > -180);
      if (!pilgrim && !rng.chance(.12)) continue;
      const gx = K.roadAt(x + 1, z).d - K.roadAt(x - 1, z).d, gz = K.roadAt(x, z + 1).d - K.roadAt(x, z - 1).d, gl = Math.hypot(gx, gz) || 1, want = rd.w / 2 + 3.2, ax = x + gx / gl * (want - rd.d), az = z + gz / gl * (want - rd.d);
      if (Math.floor(ax / 32) !== cx || Math.floor(az / 32) !== cz) continue; K.ground(ax * 4, az * 4, G); if (G.top || G.w > G.h || (G.padk || 0) > .2 || G.r < 250) continue;
      const rr = K.roadAt(ax, az); if (rr.d < rr.w / 2 + 2) continue;
      if (pilgrim) tree('nature.cedar', ax, az, rng.int(0, 3), 5, G.h); else tree(rng.chance(.5) ? 'nature.pine' : 'nature.cherry', ax, az, rng.int(0, 1), 5, G.h);
    }
    // 3) trees
    const T = noise2(mx / 300 + 17, mz / 300), coast = mz > 700;
    const ord = []; for (let i = 0; i < NP; i++) ord.push(i); for (let i = NP - 1; i > 0; i--) { const j = rng.int(0, i); const t = ord[i]; ord[i] = ord[j]; ord[j] = t; }
    let big = 0;
    for (const i of ord) {
      if (used[i] || big >= 24) continue; const x = PX[i], z = PZ[i], h = PH[i], sl = slope(i), top = PT[i];
      if (PW[i] > 0 || PK[i] > .3 || sl > 1.2) continue;
      if (top && !(volcano && OK_TOP[top])) continue;
      const cr = K.craterR(x, z); if (cr < 250) continue;
      let dens = forestD(x, z) * smooth(232, 190, h) * (sl > .9 ? .5 : 1);
      const rv = PR[i];
      if (inVol) { if (dKiln > 45 && rng.chance(.02)) { tree('nature.deadtree', x, z, rng.int(0, 2), 3, h); used[i] = 1; big++; } continue; }
      if (dTha < 150) { if (dTha > 115 && !top && rng.chance(.08)) { tree(rng.chance(.5) ? 'nature.oak' : 'nature.cherry', x, z, rng.int(0, 1), 6); used[i] = 1; big++; } continue; }
      if (rv > 2.5 && rv < 9 && h < 115 && rng.chance(.12)) { if (tree('nature.willow', x, z, rng.int(0, 1), 5, h)) { used[i] = 1; big++; } continue; }
      let name, v, r = 4;
      const bam = dBam + 15 * noise2(x / 25, z / 25);
      if (bam < 125) { if (!rng.chance(.42)) continue; name = 'nature.bamboo'; v = rng.int(0, 3); r = 3; }
      else if (dCed < 175) { if (!rng.chance(.16)) continue; name = rng.chance(.85) ? 'nature.cedar' : 'nature.maple'; v = name === 'nature.cedar' ? rng.pick([0, 2, 0, 3]) : rng.int(0, 3); r = 4; }
      else if (dTem < 190 || dShr < 90 || dYum < 140) { if (!rng.chance(.25 + dens * .3)) continue; const q = rng(); name = q < .55 ? 'nature.maple' : q < .85 ? 'nature.cedar' : q < .93 ? 'nature.ginkgo' : 'nature.pine'; v = name === 'nature.maple' ? rng.pick([0, 0, 1, 3, 2]) : rng.int(0, 3); r = name === 'nature.maple' ? 4.5 : 4; }
      else if (coast && h < 52) { if (!rng.chance(.12 + dens * .2)) continue; name = 'nature.pine'; v = rng.int(0, 3); r = 4; }
      else if (volcano) { if (!rng.chance(.05 + dens * .12)) continue; name = rng.chance(.6) ? 'nature.pine' : rng.chance(.5) ? 'nature.deadtree' : 'nature.oak'; v = rng.int(0, 3); }
      else {
        const p = dens < .12 ? .015 : dens * .5; if (!rng.chance(p)) continue; const q = rng();
        if (h > 175 || (sl > .55 && h > 120)) { name = q < .65 ? 'nature.pine' : q < .9 ? 'nature.cedar' : 'nature.oak'; }
        else if (T > .2) { name = q < .82 ? 'nature.cedar' : q < .92 ? 'nature.maple' : 'nature.oak'; }
        else if (T < -.25) { name = q < .6 ? 'nature.pine' : q < .8 ? 'nature.oak' : q < .92 ? 'nature.cedar' : 'nature.cherry'; }
        else { name = q < .35 ? 'nature.oak' : q < .63 ? 'nature.maple' : q < .78 ? 'nature.cedar' : q < .86 ? 'nature.pine' : q < .93 ? 'nature.cherry' : q < .97 ? 'nature.ginkgo' : 'nature.sapling'; }
        v = name === 'nature.maple' ? rng.pick([2, 2, 0, 1, 3]) : name === 'nature.cherry' ? rng.int(0, 1) : rng.int(0, 3); if (name === 'nature.oak' || name === 'nature.maple') r = 5; if (dens < .12) r = 6;
      }
      if (tree(name, x, z, v, r, h)) { used[i] = 1; big++; }
    }
    // 4) undergrowth, water plants, rocks
    for (const i of ord) {
      if (n >= 45) break; if (used[i] === 1) continue; const x = PX[i], z = PZ[i], h = PH[i], sl = slope(i), top = PT[i], rv = PR[i];
      if (PW[i] > 0) { if (!PL[i] && PW[i] !== K.SEA && rv > 0 && PW[i] - h < 1.6 && rng.chance(.45) && K.free(x, z, 2)) put('nature.lotus', x, z, rng.int(0, 1), PW[i]); continue; }
      if (PK[i] > .5 || K.craterR(x, z) < 246) continue;
      if (used[i] === 2) { const rd = K.roadAt(x, z); if (rd.d < rd.w / 2 + 1.5) continue; }
      if (top && !(volcano && OK_TOP[top])) { if (top === M.gravel && rv > 0 && rv < 3 && rng.chance(.3)) put('nature.reed', x, z, rng.int(0, 2), h); continue; }
      if (!K.free(x, z, 1.5)) continue;
      if (inVol) { const q = rng(); if (q < .04) put('nature.boulder', x, z, 5, h); else if (q < .06 && dVol > 150) put('nature.grasspatch', x, z, 1, h); continue; }
      if (rv < 6) { if (rng.chance(.5)) put('nature.reed', x, z, rng.int(0, 2), h); continue; }
      if (sl > 1.2) { if (rng.chance(.06)) put('nature.boulder', x, z, rng.int(1, 3), h); continue; }
      const dens = forestD(x, z), q = rng(), elder = dCed < 175, bam = dBam < 130, shrine = dTem < 190 || dShr < 90 || dYum < 140;
      if (dTha < 150) { if (q < .05) put('nature.grasspatch', x, z, rng.int(0, 3), h); else if (q < .08) put('nature.flowers', x, z, 0, h); continue; }
      if (elder) { if (q < .35) put('nature.fern', x, z, rng.int(0, 2), h); else if (q < .45) put('nature.boulder', x, z, rng.int(0, 2), h); else if (q < .52) put('nature.log', x, z, rng.int(0, 2), h); else if (q < .57) put('nature.stump', x, z, rng.int(0, 2), h); else if (q < .62) put('nature.mushroom', x, z, rng.int(0, 2), h); else if (q < .8) sl < .22 && put('nature.litter', x, z, rng.chance(.5) ? 2 : 1, h); continue; }
      if (bam) { if (q < .12) put('nature.grasspatch', x, z, 1, h); else if (q < .16) put('nature.fern', x, z, 0, h); continue; }
      if (sl > .6 && q < .1) { put('nature.boulder', x, z, rng.int(0, 4), h); continue; }
      if (dens > .4) { if (q < .16) put('nature.fern', x, z, rng.int(0, 2), h); else if (q < .24) put('nature.bush', x, z, rng.int(0, 3), h); else if (q < .28) put('nature.sapling', x, z, rng.int(0, 2), h); else if (q < .3) put('nature.log', x, z, rng.int(0, 2), h); else if (q < .32) put('nature.stump', x, z, rng.int(0, 2), h); else if (q < .35) put('nature.mushroom', x, z, rng.int(0, 2), h); else if (q < .38) put('nature.boulder', x, z, rng.int(0, 2), h); else if (q < .52) sl < .22 && put('nature.litter', x, z, T > .2 ? 1 : rng.pick([0, 0, 1, 2]), h); }
      else { if (q < .16) put('nature.grasspatch', x, z, rng.int(0, 3), h); else if (q < .22) put('nature.flowers', x, z, rng.int(0, 3), h); else if (q < .27) put('nature.bush', x, z, rng.int(0, 3), h); else if (q < .3) put('nature.boulder', x, z, rng.int(0, 3), h); else if (shrine && q < .38) put('nature.azalea', x, z, rng.int(0, 2), h); }
    }
  };

  // ---------- ground materials ----------
  K.surface = (x, z, o, sl) => {
    const h = o.h, n1 = noise2(x / 23, z / 23), n2 = noise2(x / 5.3 + 7, z / 5.3), n = n1 * .72 + n2 * .28;
    if (o.r < 240) { // inside the crater the town keeps its paving; natural slopes stay rock
      if (sl > 1.15) { o.sub = M.rock; return M.mossrock; } return M.flag; }
    // under water
    if (o.w > h) { if (o.w === K.SEA) { o.sub = M.sand; return h < o.w - 3 && n > .2 ? M.gravel : M.sand; } o.sub = M.mud; return n > .15 ? M.gravel : n < -.3 ? M.sand : M.mud; }
    // snow only high up, thinner on steep ground
    const snowLine = 205 + 14 * n1 + 4 * n2 + sl * 10; if (h > snowLine) { o.sub = M.rock; return sl > 1.4 ? M.rock : M.snow; }
    // cliffs and rock with strata
    if (sl > 1.25) { o.sub = M.rock; const band = Math.floor(h / 1.6 + n2 * .8); if (h < 120 && n1 > .15) return M.mossrock; return band % 3 === 0 ? M.cliff : M.rock; }
    // scree at the foot of steep ground
    if (sl > .95) { o.sub = M.rock; return n2 > .35 ? M.rock : n > .15 ? M.gravel : n > -.25 ? M.mossrock : M.grassDry; }
    // the sea shore
    if (h < K.SEA + 3.2 + 1.5 * n2 && z > 760) { o.sub = M.sand; return M.sand; }
    if (h < K.SEA + 5 && z > 760) { o.sub = M.sand; return n > .15 ? M.sand : M.grassDry; }
    // the volcano's outer apron: ash patches fading into grass
    const dv = Math.hypot(x - 690, z + 720); if (dv < 440) { const k = smooth(440, 360, dv) + n * .35; if (k > .5) { o.sub = M.basalt; return n2 > .45 ? M.scoria : M.ash; } if (k > .3) return M.grassDry; }
    // worn earth beside roads
    if (o.road > 0) { const k = o.road + n2 * .18; if (k > .38) { o.sub = M.dirt; return M.path; } if (k > .24) { o.sub = M.dirt; return M.dirt; } if (k > .14) return M.grassDry; }
    // river banks: gravel, then damp mud and moss
    if (o.riv < 9) { if (o.riv < 3.2 + n2) { o.sub = M.gravel; return n > .3 ? M.sand : M.gravel; } if (o.riv < 6 + 2 * n) return n2 > .2 ? M.mud : M.moss; }
    // woods: forest floor, moss where damp, needles under cedars
    const f = forestD(x, z) + n2 * .12;
    if (Math.hypot(x - 190, z - 590) < 135 + 12 * n1) { o.sub = M.dirt; return n2 > .45 ? M.grassDry : n2 > .2 ? M.forest : n1 > 0 ? M.moss : M.grassD; }
    if (Math.hypot(x + 330, z - 560) < 180 + 15 * n1) { o.sub = M.dirt; return n > -.15 ? M.moss : n2 > .3 ? M.mossrock : n2 > -.1 ? M.grassD : M.forest; }
    const tha = Math.hypot(x - 450, z - 370) < 150 + 10 * n1;
    if (f > .58 && !tha) { o.sub = M.dirt; return n1 > .3 && h < 150 ? M.moss : n2 > .25 ? M.forest : M.grassD; }
    if (f > .48 && !tha) return n2 > .35 ? M.forest : M.grassD;
    // open ground: green in hollows, dry grass on sunny raised slopes, bare patches
    if (h > 175) { if (n2 > .5) { o.sub = M.rock; return M.rock; } return n > 0 ? M.grassDry : M.grassD; }
    if (sl > .45 && n1 > -.2) return M.grassDry;
    if (n2 > .62 && n1 < 0) return M.dirt;
    const m = noise2(x / 60, z / 60) + n2 * .2; return m > .35 ? M.grassDry : m > -.05 ? M.grass : n > .3 ? M.moss : M.grassD;
  };
}
