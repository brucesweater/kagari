'use strict';
/* KAGARI world streaming, edits, collision and light (page only). Contract: SPEC section 6.
   Voxel units unless a name ends in m. Level l column = 32x32 cells of 2^l voxels = (8 << l) metres. */
if (K.IS_PAGE) {
  const W = K.world = { leaves: [], ready: false, progress: 0, split: 3.5, stats: {}, nodes: null, cols: null };
  const VS = 0.25, M = () => K.MATS;
  const key = (cx, cz) => (cx + 32768) * 65536 + (cz + 32768);
  const nkey = (l, cx, cz) => l * 4294967296 + key(cx, cz);
  const nodes = new Map(); W.nodes = nodes;
  const data = [new Map(), new Map(), new Map(), new Map()]; // level -> key -> {cx,cz,y0,ny,d}; level 0 entries are "cols"
  const cols = data[0]; W.cols = cols;
  const edited = new Set();                                   // keys of edited level-0 columns
  const dirty = new Set();                                    // level-0 cols needing a remesh
  const staleCols = new Set();                                // edited level-0 keys whose coarse ancestors need regen
  const pendingSet = [];                                      // edits into not-yet-loaded columns
  let now = 0, lastEdit = -9, cam = [0, 80, 0], batch = null, rootsAt = null;
  const isSolidTab = new Uint8Array(256); let nmT = 0;
  const tabs = () => { if (nmT !== K.MATS.length) { nmT = K.MATS.length; for (let i = 1; i < 256; i++) { const t = K.MATS[i]; isSolidTab[i] = t && !t.liquid ? 1 : 0; } isSolidTab[255] = 0; } };

  /* ---------- level reduction of edited columns (same majority rule as Vox.mip) ---------- */
  const reduce = (col, l) => {
    if (l === 0) return { y0: col.y0, ny: col.ny, d: col.d };
    col.red = col.red || []; const c = col.red[l]; if (c && c.ver === col.ver) return c;
    const p = reduce(col, l - 1), pn = 32 >> (l - 1), n = 32 >> l, need = l < 2 ? 2 : l < 3 ? 3 : 4, MT = K.MATS;
    const y0 = p.y0 >> 1, top = (p.y0 + p.ny + 1) >> 1, ny = Math.max(1, top - y0), d = new Uint8Array(n * n * ny), cnt = new Uint8Array(256), seen = new Uint8Array(8), pd = p.d;
    for (let y = 0; y < ny; y++) for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
      let solid = 0, k = 0;
      for (let b = 1; b >= 0; b--) { let Y = 2 * (y0 + y) + b - p.y0; if (Y >= p.ny) continue; if (Y < 0) Y = 0;   // below the data: ground continues
        for (let c2 = 0; c2 < 2; c2++) for (let a = 0; a < 2; a++) { const v = pd[(2 * x + a) + pn * ((2 * z + c2) + pn * Y)]; if (!v) continue; solid++; if (!cnt[v]) seen[k++] = v; cnt[v] += MT[v].glow > 1 ? 4 : 1; } }
      let best = 0, bn = 0; for (let s = 0; s < k; s++) { const v = seen[s]; if (cnt[v] > bn) { bn = cnt[v]; best = v; } cnt[v] = 0; }
      d[x + n * (z + n * y)] = solid >= need || (bn >= 4 && solid) ? best : 0;
    }
    return col.red[l] = { ver: col.ver, y0, ny, d };
  };
  W.reduce = reduce;
  /* edited level-0 columns touching a level-l column (with its one-cell padding), reduced to level l */
  const editsFor = (l, cx, cz) => {
    if (!edited.size) return null; const s = 1 << l, out = [];
    if (edited.size < (s + 2) * (s + 2)) { for (const k of edited) { const c = cols.get(k); if (!c) continue; if (c.cx >= cx * s - 1 && c.cx <= (cx + 1) * s && c.cz >= cz * s - 1 && c.cz <= (cz + 1) * s) { const r = reduce(c, l); out.push({ cx: c.cx, cz: c.cz, l, y0: r.y0, ny: r.ny, n: 32 >> l, d: r.d }); } } }
    else for (let a = cx * s - 1; a <= (cx + 1) * s; a++) for (let b = cz * s - 1; b <= (cz + 1) * s; b++) { const k = key(a, b); if (!edited.has(k)) continue; const c = cols.get(k), r = reduce(c, l); out.push({ cx: a, cz: b, l, y0: r.y0, ny: r.ny, n: 32 >> l, d: r.d }); }
    return out.length ? out : null;
  };
  const editSig = (l, cx, cz) => { if (!edited.size) return ''; const s = 1 << l; let sig = ''; for (const k of edited) { const c = cols.get(k); if (c && c.cx >= cx * s - 1 && c.cx <= (cx + 1) * s && c.cz >= cz * s - 1 && c.cz <= (cz + 1) * s) sig += k + ':' + c.ver + ';'; } return sig; };

  /* ---------- quadtree ---------- */
  const mkNode = (l, cx, cz, parent) => { const s = 8 << l, n = { lod: l, cx, cz, k: nkey(l, cx, cz), parent, kids: null, state: 0, y0: 0, ny: 0, min: [cx * s, 0, cz * s], max: [cx * s + s, 0, cz * s + s], fade: 0, gpu: null, alive: true, drawn: false, out: 0, stale: false, ver: 0, d: 0 }; nodes.set(n.k, n); return n; };
  const distTo = (n, p) => { const s = 8 << n.lod, x0 = n.cx * s, z0 = n.cz * s, dx = Math.max(x0 - p[0], 0, p[0] - x0 - s), dz = Math.max(z0 - p[2], 0, p[2] - z0 - s); let dy = 0; if (n.state === 2) dy = Math.max(n.min[1] - p[1], 0, p[1] - n.max[1]); return Math.hypot(dx, dz, dy * .7); };
  const freeNode = n => {
    if (n.kids) { for (const c of n.kids) freeNode(c); n.kids = null; }
    n.alive = false; nodes.delete(n.k); if (n.gpu !== null || n.uploaded) { try { K.gfx && K.gfx.freeColumn && K.gfx.freeColumn(n); } catch (e) { K.err && K.err('freeColumn', e); } n.uploaded = false; }
    if (n.lod <= 3) { const k = key(n.cx, n.cz), e = data[n.lod].get(k); if (e && e.node === n) { e.node = null; if (n.lod > 0 || (!e.o && !(e.pin > now))) data[n.lod].delete(k); } }
  };
  const upload = (n, o, c) => { n.quads = (o.length + c.length) >> 3; if (!K.gfx || !K.gfx.uploadColumn) { n.uploaded = true; return; } try { K.gfx.uploadColumn(n, { o, c }); n.uploaded = true; } catch (e) { K.err && K.err('uploadColumn', e); } };
  let genInFlight = 0;
  const requestGen = (n, pri) => {
    n.state = n.state === 2 ? 2 : 1; n.busy = true; const ver = W.editVer, sent = now;
    const ed = editsFor(n.lod, n.cx, n.cz);
    genInFlight++;
    K.pool.run({ type: 'gen', lod: n.lod, cx: n.cx, cz: n.cz, edits: ed, pri, valid: () => n.alive, repri: () => n.alive ? priOf(n) : 1e9 })
      .then(r => { genInFlight--; n.busy = false; if (!n.alive) return; onGen(n, r, ver); })
      .catch(e => { genInFlight--; n.busy = false; if (n.alive && n.state !== 2) n.state = 0; });
  };
  const priOf = n => { const d = distTo(n, cam), s = 8 << n.lod; return d / s - n.lod * 0.6 + (n.state === 2 ? 4 : 0); };
  const onGen = (n, r, ver) => {
    const s = 1 << n.lod; n.y0 = r.y0; n.ny = r.ny; n.min[1] = r.y0 * s * VS; n.max[1] = (r.y0 + r.ny) * s * VS;
    if (n.lod <= 3) {
      const k = key(n.cx, n.cz); let e = data[n.lod].get(k);
      if (n.lod === 0 && e && (e.o || e.pinned)) { e.node = n; n.col = e; if (e.ver !== ver || e.o) { n.y0 = e.y0; n.ny = e.ny; n.min[1] = e.y0 * VS; n.max[1] = (e.y0 + e.ny) * VS; } }
      else { e = { cx: n.cx, cz: n.cz, lod: n.lod, y0: r.y0, ny: r.ny, d: r.v, node: n, ver: 0, o: null }; data[n.lod].set(k, e); if (n.lod === 0) { n.col = e; applyPending(e); } }
    }
    upload(n, r.o, r.c); n.state = 2; n.stale = false;
    if (n.lod === 0 && n.col && n.col.ver !== n.col.meshVer && n.col.o) dirty.add(n.col);
    if (n.lod === 0 && n.col) n.col.meshVer = n.col.ver;
  };
  const visit = (n, p) => {
    const d = distTo(n, p), s = 8 << n.lod; n.d = d;
    if (n.state === 0) requestGen(n, priOf(n));
    const want = n.want = n.lod > 0 && d < W.split * s * (n.kids ? 1.15 : 1) && n.state === 2;
    if (want) { if (!n.kids) { const a = n.cx * 2, b = n.cz * 2; n.kids = [mkNode(n.lod - 1, a, b, n), mkNode(n.lod - 1, a + 1, b, n), mkNode(n.lod - 1, a, b + 1, n), mkNode(n.lod - 1, a + 1, b + 1, n)]; } for (const c of n.kids) visit(c, p); }
    else if (n.kids && n.state === 2) { let drawnBelow = false; const chk = c => { if (c.drawn || c.out > 0) drawnBelow = true; if (c.kids) c.kids.forEach(chk); }; n.kids.forEach(chk); if (!drawnBelow) { for (const c of n.kids) freeNode(c); n.kids = null; } }
  };
  const ready = n => n.state === 2;
  const collect = (n, out) => { const kr = n.kids && n.kids.every(ready); if (kr && (n.want || n.state !== 2)) { for (const c of n.kids) collect(c, out); } else if (n.state === 2) out.push(n); };
  let prevLeaves = new Set(), outgoing = [];
  const R = 1700;
  const updateRoots = p => {
    const s = 256, x0 = Math.floor((p[0] - R) / s), x1 = Math.floor((p[0] + R) / s), z0 = Math.floor((p[2] - R) / s), z1 = Math.floor((p[2] + R) / s), keep = new Set();
    for (let a = x0; a <= x1; a++) for (let b = z0; b <= z1; b++) { const dx = Math.max(a * s - p[0], 0, p[0] - a * s - s), dz = Math.max(b * s - p[2], 0, p[2] - b * s - s); if (Math.hypot(dx, dz) > R) continue; const k = nkey(5, a, b); keep.add(k); if (!nodes.has(k)) mkNode(5, a, b, null); }
    W.roots = []; for (const n of nodes.values()) if (n.lod === 5) { if (!keep.has(n.k) && Math.hypot(n.cx * s + 128 - p[0], n.cz * s + 128 - p[2]) > R + 400) freeNode(n); else W.roots.push(n); }
    rootsAt = p.slice();
  };

  /* ---------- page-side voxel access ---------- */
  let lastK = -1, lastC = null;
  const colAt = (cx, cz) => { const k = key(cx, cz); if (k === lastK) return lastC; lastK = k; return lastC = cols.get(k) || null; };
  const est = new Map(), eo = {};
  const groundEst = (vx, vz) => { const k = key(vx >> 2, vz >> 2); let h = est.get(k); if (h === undefined) { if (est.size > 60000) est.clear(); (K.PL ? K.ground((vx & ~3) + 2, (vz & ~3) + 2, eo) : K.land(((vx >> 2) + .5), ((vz >> 2) + .5), eo)); h = [Math.round(eo.h * 4), eo.w > eo.h ? Math.round(eo.w * 4) : -1e9, eo.lava ? 1 : 0]; est.set(k, h); } return h; };
  W.get = (vx, vy, vz) => {
    vx |= 0; vy |= 0; vz |= 0;
    const c = colAt(vx >> 5, vz >> 5);
    if (c) { const y = vy - c.y0; if (y < 0) return K.M.rock; if (y >= c.ny) return 0; return c.d[(vx & 31) + 32 * ((vz & 31) + 32 * y)]; }
    for (let l = 1; l <= 3; l++) { const X = vx >> l, Z = vz >> l, e = data[l].get(key(X >> 5, Z >> 5)); if (!e) continue; const y = (vy >> l) - e.y0; if (y < 0) return K.M.rock; if (y >= e.ny) return 0; return e.d[(X & 31) + 32 * ((Z & 31) + 32 * y)]; }
    const g = groundEst(vx, vz); return vy < g[0] ? K.M.dirt : vy < g[1] ? (g[2] ? K.M.lava : K.M.water) : 0;
  };
  /* finest level of data available at a voxel: 0..3, 9 = estimate */
  W.levelAt = (vx, vz) => { if (colAt(vx >> 5, vz >> 5)) return 0; for (let l = 1; l <= 3; l++) if (data[l].get(key((vx >> l) >> 5, (vz >> l) >> 5))) return l; return 9; };
  W.col = (cx, cz) => cols.get(key(cx, cz)) || null;
  const extend = (c, lo, hi) => {
    const ny = hi - lo, d = new Uint8Array(32 * 32 * ny), off = c.y0 - lo, MT = K.MATS;
    d.set(c.d, off * 1024);
    for (let y = 0; y < off; y++) for (let i = 0; i < 1024; i++) { const b = c.d[i], t = MT[b]; const deep = t && (t.snd === 'stone' || t.name === 'basalt') ? b : (off - y > 6 ? (t && t.name === 'ash' ? K.M.basalt : K.M.rock) : (b || K.M.rock)); d[i + 1024 * y] = deep; }
    c.d = d; c.y0 = lo; c.ny = ny; c.red = null;
  };
  W.set = (vx, vy, vz, m) => {
    vx |= 0; vy |= 0; vz |= 0; m |= 0;
    const cx = vx >> 5, cz = vz >> 5, c = colAt(cx, cz);
    if (!c) { pendingSet.push([vx, vy, vz, m]); return 0; }
    let y = vy - c.y0;
    if (y < 0 || y >= c.ny) { if (y >= c.ny && !m) return 0; markEdited(c); extend(c, Math.min(c.y0, vy - 8), Math.max(c.y0 + c.ny, vy + 9)); y = vy - c.y0; }
    const lx = vx & 31, lz = vz & 31, i = lx + 32 * (lz + 32 * y), old = c.d[i];
    if (old === m) return old;
    if (!c.o) markEdited(c);
    c.d[i] = m; c.ver++; W.editVer++; lastEdit = now;
    if (!dirty.has(c)) { dirty.add(c); staleCols.add(c); }
    if (lx === 0 || lx === 31 || lz === 0 || lz === 31) { const nb = (a, b) => { const n = cols.get(key(a, b)); if (n && !dirty.has(n)) dirty.add(n); }; if (lx === 0) nb(cx - 1, cz); if (lx === 31) nb(cx + 1, cz); if (lz === 0) nb(cx, cz - 1); if (lz === 31) nb(cx, cz + 1); }
    touchLight(vx, vz);
    return old;
  };
  W.editVer = 0;
  const markEdited = c => { if (c.o) return; c.o = c.d.slice(); c.oy0 = c.y0; c.ony = c.ny; edited.add(key(c.cx, c.cz)); c.edited = true; };
  const applyPending = c => { if (!pendingSet.length) return; const rest = []; for (const e of pendingSet) { if (e[0] >> 5 === c.cx && e[2] >> 5 === c.cz) { lastK = -1; W.set(e[0], e[1], e[2], e[3]); } else rest.push(e); } pendingSet.length = 0; pendingSet.push(...rest); };
  /* need: level-0 data for a voxel rectangle at any distance */
  W.need = (vx0, vz0, vx1, vz1) => {
    const ps = [];
    for (let a = Math.floor(Math.min(vx0, vx1) / 32); a <= Math.floor(Math.max(vx0, vx1) / 32); a++) for (let b = Math.floor(Math.min(vz0, vz1) / 32); b <= Math.floor(Math.max(vz0, vz1) / 32); b++) {
      const k = key(a, b), c = cols.get(k); if (c) { c.pin = Math.max(c.pin || 0, now + 60); continue; }
      let w = needWait.get(k);
      if (!w) { w = K.pool.run({ type: 'gen', lod: 0, cx: a, cz: b, edits: editsFor(0, a, b), keep: 1, pri: -5 }).then(r => { needWait.delete(k); if (!cols.get(k)) { const e = { cx: a, cz: b, lod: 0, y0: r.y0, ny: r.ny, d: r.v, node: null, ver: 0, o: null, pin: now + 60, pinned: true }; cols.set(k, e); lastK = -1; applyPending(e); } }); needWait.set(k, w); }
      ps.push(w);
    }
    return Promise.all(ps).then(() => true);
  };
  const needWait = new Map();
  const solidAt = (vx, vy, vz) => isSolidTab[W.get(vx, vy, vz)] === 1;
  W.solid = (x, y, z) => { tabs(); return solidAt(Math.floor(x * 4), Math.floor(y * 4), Math.floor(z * 4)); };

  /* ---------- remesh of edited level-0 columns: batched, atomic per frame ---------- */
  const assemble = c => {
    const ny = c.ny, X = 34, P = 34 * 34, p = new Uint8Array(P * (ny + 2)), bx = c.cx * 32, bz = c.cz * 32;
    for (let y = 0; y < ny; y++) for (let z = 0; z < 32; z++) { const s = 32 * (z + 32 * y); p.set(c.d.subarray(s, s + 32), 1 + X * ((z + 1) + 34 * (y + 1))); }
    for (let z = 0; z < 32; z++) { p.set(c.d.subarray(32 * z, 32 * z + 32), 1 + X * (z + 1)); }   // below: ground continues
    lastK = -1;
    for (let j = 0; j < ny + 2; j++) { const wy = c.y0 + j - 1;
      for (let t = 0; t < 34; t++) { const wv = t - 1;
        p[0 + X * t + P * j] = W.get(bx - 1, wy, bz + wv); p[33 + X * t + P * j] = W.get(bx + 32, wy, bz + wv);
        p[t + 0 + P * j] = W.get(bx + wv, wy, bz - 1); p[t + X * 33 + P * j] = W.get(bx + wv, wy, bz + 32); } }
    lastK = -1; return p;
  };
  const runBatch = () => {
    if (batch || !dirty.size) return;
    const list = []; for (const c of dirty) if (c.node && c.node.alive && c.node.state === 2) list.push(c); dirty.clear(); if (!list.length) return;
    batch = { left: list.length, res: [] }; const b = batch;
    for (const c of list) { const p = assemble(c), v = c.ver; K.pool.run({ type: 'remesh', p, ny: c.ny, y0: c.y0, lod: 0, pri: -10, transfer: [p.buffer] }).then(r => { b.res.push([c, r, v, c.y0, c.ny]); }).catch(e => K.err && K.err('remesh', e)).finally(() => { if (--b.left === 0) { b.ready = true; } }); }
  };
  const finishBatch = () => {
    if (!batch || !batch.ready) return; const b = batch; batch = null;
    for (const [c, r, v, y0, ny] of b.res) { const n = c.node; if (!n || !n.alive) continue; n.y0 = y0; n.ny = ny; n.min[1] = y0 * VS; n.max[1] = (y0 + ny) * VS; upload(n, r.o, r.c); c.meshVer = v; }
    W.stats.batches = (W.stats.batches || 0) + 1;
  };

  /* coarse ancestors of edited columns: regenerate half a second after the edits settle */
  const regenStale = () => {
    if (!staleCols.size || now - lastEdit < 0.5) return;
    for (const c of staleCols) for (let l = 1; l <= 5; l++) { const n = nodes.get(nkey(l, c.cx >> l, c.cz >> l)); if (n && n.state === 2 && !n.busy) n.stale = true; }
    staleCols.clear();
    for (const n of nodes.values()) if (n.stale && !n.busy) { n.stale = false; requestGen(n, priOf(n) + 2); }
  };

  /* ---------- ray (DDA over voxels) ---------- */
  W.ray = (o, d, max = 100, opt = {}) => {
    tabs(); const liq = !!opt.liquid, MT = K.MATS;
    let x = Math.floor(o[0] * 4), y = Math.floor(o[1] * 4), z = Math.floor(o[2] * 4);
    const L = Math.hypot(d[0], d[1], d[2]) || 1, dx = d[0] / L, dy = d[1] / L, dz = d[2] / L;
    const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
    const tdx = Math.abs(.25 / (dx || 1e-9)), tdy = Math.abs(.25 / (dy || 1e-9)), tdz = Math.abs(.25 / (dz || 1e-9));
    let tx = ((sx > 0 ? (x + 1) * .25 - o[0] : o[0] - x * .25)) / Math.abs(dx || 1e-9), ty = ((sy > 0 ? (y + 1) * .25 - o[1] : o[1] - y * .25)) / Math.abs(dy || 1e-9), tz = ((sz > 0 ? (z + 1) * .25 - o[2] : o[2] - z * .25)) / Math.abs(dz || 1e-9);
    let t = 0, n = [0, 0, 0];
    for (let i = 0; i < 4 * max * 3 + 8; i++) {
      const m = W.get(x, y, z);
      if (m && m !== 255 && (liq || !MT[m].liquid)) return { t, p: [o[0] + dx * t, o[1] + dy * t, o[2] + dz * t], n, vx: x, vy: y, vz: z, m };
      if (tx < ty && tx < tz) { t = tx; tx += tdx; x += sx; n = [-sx, 0, 0]; } else if (ty < tz) { t = ty; ty += tdy; y += sy; n = [0, -sy, 0]; } else { t = tz; tz += tdz; z += sz; n = [0, 0, -sz]; }
      if (t > max) return null;
    }
    return null;
  };
  /* top of the ground below (x, fromY, z) in metres */
  W.groundAt = (x, z, fromY = 400) => { tabs(); const vx = Math.floor(x * 4), vz = Math.floor(z * 4); let vy = Math.floor(fromY * 4); for (let i = 0; i < 2400 && vy > -40; i++, vy--) if (solidAt(vx, vy, vz)) return (vy + 1) * VS; return 0; };

  /* standing height for a body near (x,z): natural ground first (not roofs), searched upwards, then a small spiral */
  W.spawnAt = (x, z, r = .3, h = 1.75) => {
    tabs(); for (let ring = 0; ring < 6; ring++) for (let k = 0; k < (ring ? 8 : 1); k++) {
      const a = k / 8 * Math.PI * 2, X = x + Math.cos(a) * ring * 1.5, Z = z + Math.sin(a) * ring * 1.5, g = groundEst(Math.floor(X * 4), Math.floor(Z * 4))[0] * VS;
      for (let y = g - 6; y < g + 30; y += .25) if (!boxHit(X, y, Z, r, h) && boxHit(X, y - .25, Z, r, .25)) return [X, y, Z];
    }
    return [x, W.groundAt(x, z, 400), z];
  };
  /* ---------- character sweep ---------- */
  const boxHit = (x, y, z, r, h) => {   // any solid voxel inside the box (feet centre x,y,z)
    const x0 = Math.floor((x - r) * 4), x1 = Math.floor((x + r - 1e-4) * 4), z0 = Math.floor((z - r) * 4), z1 = Math.floor((z + r - 1e-4) * 4), y0 = Math.floor((y + 1e-4) * 4), y1 = Math.floor((y + h - 1e-4) * 4);
    for (let vy = y0; vy <= y1; vy++) for (let vz = z0; vz <= z1; vz++) for (let vx = x0; vx <= x1; vx++) if (solidAt(vx, vy, vz)) return true;
    return false;
  };
  /* highest solid cell top within the footprint between y and y+up (metres) or -1e9 */
  const topIn = (x, y, z, r, up) => {
    const x0 = Math.floor((x - r) * 4), x1 = Math.floor((x + r - 1e-4) * 4), z0 = Math.floor((z - r) * 4), z1 = Math.floor((z + r - 1e-4) * 4);
    for (let vy = Math.floor((y + up) * 4); vy >= Math.floor(y * 4); vy--) for (let vz = z0; vz <= z1; vz++) for (let vx = x0; vx <= x1; vx++) if (solidAt(vx, vy, vz)) return (vy + 1) * VS;
    return -1e9;
  };
  W.boxHit = (x, y, z, r, h) => { tabs(); return boxHit(x, y, z, r, h); };
  W.sweep = (b, dt) => {
    tabs(); const p = b.p, v = b.v, r = b.r || .3, h = b.h || 1.75, step = b.step ?? .55;
    b.wall = null; b.ceil = false; const wasGround = b.ground; b.ground = false; b.stepped = 0;
    // unloaded ground: hold still vertically until data exists below
    const lvl = W.levelAt(Math.floor(p[0] * 4), Math.floor(p[2] * 4)); b.unloaded = lvl > 1;
    // pushed out when voxels appear inside the body
    if (boxHit(p[0], p[1], p[2], r * .9, h * .95)) {
      let ok = false; for (let up = .25; up <= h + .3; up += .25) if (!boxHit(p[0], p[1] + up, p[2], r, h)) { p[1] += up; b.stepped += up; ok = true; break; }
      if (!ok) for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1], [.7, .7], [-.7, .7], [.7, -.7], [-.7, -.7]]) { let done = false; for (let k = .25; k <= 1.5; k += .25) if (!boxHit(p[0] + ax * k, p[1], p[2] + az * k, r, h)) { p[0] += ax * k; p[2] += az * k; done = true; break; } if (done) break; }
    }
    // horizontal, in sub steps of at most 0.12 m
    const hx = v[0] * dt, hz = v[2] * dt, nsub = Math.max(1, Math.ceil(Math.hypot(hx, hz) / .12));
    for (let s = 0; s < nsub; s++) for (let ax = 0; ax < 3; ax += 2) {
      const dd = (ax === 0 ? hx : hz) / nsub; if (!dd) continue;
      const nx = ax === 0 ? p[0] + dd : p[0], nz = ax === 2 ? p[2] + dd : p[2];
      if (!boxHit(nx, p[1], nz, r, h)) { p[0] = nx; p[2] = nz; continue; }
      // step up (only near the ground)
      if (step > 0 && (wasGround || b.ground || v[1] <= .5)) { const t = topIn(nx, p[1], nz, r, step); if (t > -1e8 && t - p[1] <= step + 1e-3 && !boxHit(nx, t, nz, r, h)) { b.stepped += t - p[1]; p[1] = t; p[0] = nx; p[2] = nz; b.ground = true; continue; } }
      // wall: slide to the face
      if (ax === 0) { p[0] = dd > 0 ? Math.floor((nx + r) * 4) / 4 - r - 1e-3 : Math.ceil((nx - r) * 4) / 4 + r + 1e-3; if (boxHit(p[0], p[1], p[2], r, h)) p[0] -= dd; b.wall = [dd > 0 ? -1 : 1, 0, 0]; v[0] = 0; }
      else { p[2] = dd > 0 ? Math.floor((nz + r) * 4) / 4 - r - 1e-3 : Math.ceil((nz - r) * 4) / 4 + r + 1e-3; if (boxHit(p[0], p[1], p[2], r, h)) p[2] -= dd; b.wall = [0, 0, dd > 0 ? -1 : 1]; v[2] = 0; }
    }
    // vertical
    let dy = v[1] * dt; if (b.unloaded && dy < 0) { const gy = W.groundAt(p[0], p[2], p[1] + 2); if (p[1] + dy < gy) { p[1] = gy; v[1] = 0; b.ground = true; dy = 0; } }
    const nsv = Math.max(1, Math.ceil(Math.abs(dy) / .2));
    for (let s = 0; s < nsv && dy; s++) {
      const ny = p[1] + dy / nsv;
      if (!boxHit(p[0], ny, p[2], r, h)) { p[1] = ny; continue; }
      if (dy < 0) { const t = topIn(p[0], ny, p[2], r, p[1] - ny + .01); p[1] = t > -1e8 ? t : p[1]; b.ground = true; } else { p[1] = Math.floor((ny + h) * 4) / 4 - h - 1e-3; b.ceil = true; }
      v[1] = 0; break;
    }
    // stay glued to the ground when walking down small steps
    if (!b.ground && wasGround && v[1] <= 0 && step > 0) { const t = topIn(p[0], p[1] - step, p[2], r, step - .01); if (t > -1e8 && !boxHit(p[0], t, p[2], r, h)) { b.stepped += t - p[1]; p[1] = t; b.ground = true; } }
    if (!b.ground && v[1] <= 0 && boxHit(p[0], p[1] - .02, p[2], r, .02)) b.ground = true;
    // water depth above the feet
    let wd = 0; const vx = Math.floor(p[0] * 4), vz = Math.floor(p[2] * 4), fy = Math.floor(p[1] * 4);
    for (let k = 0; k < 10; k++) { const m = W.get(vx, fy + k, vz); if (m && K.MATS[m] && K.MATS[m].liquid) wd = (k + 1) * VS; else if (k > 0) break; }
    if (!wd) { /* look one cell below too (standing in shallow water) */ }
    b.water = wd;
    return b;
  };

  /* ---------- light volumes ---------- */
  const NEAR = new Uint8Array(128 * 128 * 128 * 2); let nearY = -1e9, nearAt = null;
  const tiles = new Map(); const lightDirty = new Set(); let lightEditT = -9, farAt = null, farY = 0;
  const touchLight = (vx, vz) => { lightDirty.add(key(vx >> 7, vz >> 7)); lightEditT = now; };
  const lightTileJob = (tx, tz, Y0, force) => {
    const k = key(tx, tz), t = tiles.get(k); if (t && t.Y0 === Y0 && !force && (t.busy || t.done)) return; if (t && t.busy) { t.again = true; return; }
    const rec = t || { tx, tz }; rec.Y0 = Y0; rec.busy = true; tiles.set(k, rec);
    const cs = []; for (let a = tx - 1; a <= tx + 1; a++) for (let b = tz - 1; b <= tz + 1; b++) cs.push({ cx: a, cz: b, sig: editSig(2, a, b), edits: editsFor(2, a, b) });
    K.pool.run({ type: 'light', tx, tz, y0: Y0, sy: 128, cols: cs, pri: 6 + Math.hypot(tx * 32 + 16 - cam[0], tz * 32 + 16 - cam[2]) / 32, valid: () => Math.abs(tx * 32 + 16 - cam[0]) < 90 && Math.abs(tz * 32 + 16 - cam[2]) < 90 })
      .then(r => { rec.busy = false; rec.done = true; if (rec.Y0 !== nearY) { rec.done = false; return; } putTile(tx, tz, Y0, r.rg); if (rec.again) { rec.again = false; lightTileJob(tx, tz, nearY, true); } })
      .catch(() => { rec.busy = false; rec.done = false; });
  };
  const putTile = (tx, tz, Y0, rg) => {
    // rg: x fastest, then y, then z, 32 x 128 x 32
    const bx = (tx * 32) & 127, bz = (tz * 32) & 127;
    for (let z = 0; z < 32; z++) for (let y = 0; y < 128; y++) { const wy = (Y0 + y) & 127, s = 2 * 32 * (y + 128 * z), d = 2 * (bx + 128 * (wy + 128 * (bz + z))); NEAR.set(rg.subarray(s, s + 64), d); }
    if (K.gfx && K.gfx.lightUpload) try {
      // four aligned 32-high slabs so no upload wraps
      for (let q = 0; q < 4; q++) { const y0 = Y0 + q * 32, slab = new Uint8Array(32 * 32 * 32 * 2); for (let z = 0; z < 32; z++) for (let y = 0; y < 32; y++) { const s = 2 * 32 * ((q * 32 + y) + 128 * z); slab.set(rg.subarray(s, s + 64), 2 * 32 * (y + 32 * z)); } K.gfx.lightUpload(0, bx, y0 & 127, bz, 32, 32, 32, slab); }
    } catch (e) { K.err && K.err('lightUpload', e); }
  };
  const updateLight = () => {
    if (!W.ready) return;
    const Y0 = Math.floor(cam[1] / 32) * 32 - 64;
    if (Y0 !== nearY && (nearY < -1e8 || Math.abs(cam[1] - (nearY + 64)) > 40)) { nearY = Y0; for (const t of tiles.values()) t.done = false; }
    const tx0 = Math.floor((cam[0] - 64) / 32), tz0 = Math.floor((cam[2] - 64) / 32);
    let all = true; for (let a = tx0; a < tx0 + 4; a++) for (let b = tz0; b < tz0 + 4; b++) { lightTileJob(a, b, nearY, false); const t = tiles.get(key(a, b)); if (!t || !t.done) all = false; }
    if (all && (!nearAt || nearAt[0] !== tx0 || nearAt[1] !== nearY || nearAt[2] !== tz0)) { nearAt = [tx0, nearY, tz0]; try { K.gfx && K.gfx.lightWindow && K.gfx.lightWindow(0, tx0 * 32, nearY, tz0 * 32); } catch (e) {} }
    if (lightDirty.size && now - lightEditT > .5) { for (const k of lightDirty) { const t = tiles.get(k); if (t) { if (t.busy) t.again = true; else lightTileJob(t.tx, t.tz, nearY, true); } } lightDirty.clear(); }
    for (const [k, t] of tiles) if (Math.abs(t.tx * 32 + 16 - cam[0]) > 100 || Math.abs(t.tz * 32 + 16 - cam[2]) > 100) tiles.delete(k);
    // far volume
    if (!farAt || Math.hypot(cam[0] - farAt[0], cam[2] - farAt[2]) > 64 || Math.abs(cam[1] - farAt[1]) > 48) {
      if (!W._farBusy) { W._farBusy = true; const at = cam.slice(), x0 = Math.floor(at[0] / 4) - 64, z0 = Math.floor(at[2] / 4) - 64, y0 = Math.floor(at[1] / 4) - 32;
        K.pool.run({ type: 'far', x0, y0, z0, pri: 8 }).then(r => { W._farBusy = false; farAt = at; farY = y0; if (K.gfx && K.gfx.lightUpload) try { K.gfx.lightUpload(1, 0, 0, 0, 128, 64, 128, r.rg); K.gfx.lightWindow && K.gfx.lightWindow(1, x0 * 4, y0 * 4, z0 * 4); } catch (e) { K.err && K.err('lightUpload', e); } }).catch(() => { W._farBusy = false; }); }
    }
  };
  /* [sky, block] 0..1 at a point in metres */
  W.lightAt = (x, y, z) => {
    const cx = Math.floor(x), cy = Math.floor(y), cz = Math.floor(z);
    const t = tiles.get(key(cx >> 5, cz >> 5));
    if (t && t.done && cy >= nearY && cy < nearY + 128) { const i = 2 * ((cx & 127) + 128 * ((cy & 127) + 128 * (cz & 127))); return [NEAR[i] / 255, NEAR[i + 1] / 255]; }
    const g = groundEst(Math.floor(x * 4), Math.floor(z * 4)); return [K.sat((y * 4 - g[0]) / 8 + .6), 0];
  };

  /* ---------- body meshes ---------- */
  W.bodyMesh = (v, o = {}) => { const d = v.d.slice(); return K.pool.run({ type: 'body', sx: v.sx, sy: v.sy, sz: v.sz, d, ox: o.ox || 0, oy: o.oy || 0, oz: o.oz || 0, pri: -20, transfer: [d.buffer] }).then(r => ({ o: r.o, no: r.no, c: r.c, nc: r.nc })); };
  W.remesh = c => { if (c && !dirty.has(c)) dirty.add(c); };

  /* ---------- main entry points ---------- */
  W.init = () => { K.pool.init(); if (K.initLand) K.initLand(); return Promise.resolve(true); };
  W.update = (camPos, dt) => {
    now += dt; cam = [camPos[0], camPos[1], camPos[2]]; tabs();
    const t0 = performance.now();
    if (!rootsAt || Math.hypot(cam[0] - rootsAt[0], cam[2] - rootsAt[2]) > 64) updateRoots(cam);
    for (const n of W.roots) visit(n, cam);
    const leaves = []; for (const n of W.roots) collect(n, leaves);
    const set = new Set(leaves);
    for (const n of leaves) { if (!prevLeaves.has(n)) { n.fade = n.out > 0 ? n.fade : 0; } n.drawn = true; n.out = 0; n.fade = Math.min(1, n.fade + dt / .3); }
    for (const n of prevLeaves) if (!set.has(n) && n.alive) { n.drawn = false; if (n.state === 2) { n.out = 1; outgoing.push(n); } }
    outgoing = outgoing.filter(n => { if (!n.alive || set.has(n)) return false; n.out -= dt / .3; n.fade = Math.max(0, n.out); return n.out > 0; });
    W.leaves = leaves.concat(outgoing); prevLeaves = set;
    // progress / ready
    let tot = 0, rd = 0; for (const n of nodes.values()) { tot++; if (n.state === 2) rd++; }
    W.progress = tot ? rd / tot : 0;
    if (!W.ready) { const cx = Math.floor(cam[0] / 8), cz = Math.floor(cam[2] / 8); let ok = W.roots.length > 0 && W.roots.every(ready); for (let a = -1; a <= 1 && ok; a++) for (let b = -1; b <= 1 && ok; b++) if (!cols.get(key(cx + a, cz + b))) ok = false; if (ok) { W.ready = true; W.readyAt = now; } }
    runBatch(); finishBatch(); regenStale(); updateLight();
    K.pool.reprioritise(); K.pool.pump();
    // forget unedited level-0 data that nobody needs
    if ((W._gc = (W._gc || 0) + dt) > 5) { W._gc = 0; for (const [k, c] of cols) if (!c.node && !c.o && !(c.pin > now)) cols.delete(k); lastK = -1; }
    W.stats = { nodes: tot, ready: rd, leaves: leaves.length, cols: cols.size, edited: edited.size, queue: K.pool.queue.length, busy: K.pool.busy, gen: genInFlight, ms: performance.now() - t0, batches: W.stats.batches || 0 };
  };
  W.quality = q => { W.split = [2.5, 3.5, 3.5, 5][K.clamp(q | 0, 0, 3)]; };
  W.memory = () => { let b = 0, q = 0; for (const l of data) for (const e of l.values()) b += e.d.length + (e.o ? e.o.length : 0); for (const n of nodes.values()) q += n.quads || 0; return { voxelMB: b / 1048576, quads: q, gpuMB: q * 32 / 1048576 }; };
}
