'use strict';
/* KAGARI engine workers. The whole joined script runs in every worker; this file does the worker side (jobs) and,
   on the page, the pool (K.pool). Jobs:
     gen    {lod,cx,cz,edits}        -> {y0,ny,v (unpadded 32*32*ny, lod<=3), o,c (chunk quads)}
     remesh {p padded 34*34*(ny+2), ny, y0, lod} -> {o,c}
     light  {tx,tz,y0,sy,cols:[{cx,cz,sig,edits}] (3x3 level-2 columns, generated + cached in the worker)} -> {rg} 32 x sy x 32, x fastest then y then z
     far    {x0,y0,z0}               -> {rg} 4 m cells, 128x64x128, sky + lanterns, no occlusion
     body   {sx,sy,sz,d}             -> {o,no,c,nc} object packing
   All buffers are transferred, never copied. */
{
  /* skirts: border faces for solid cells within 3 cells below an exposed top at the four column borders (hides LOD cracks) */
  const DIRS = [[0, 1, 2, 1], [0, 2, 1, -1], [1, 2, 0, 1], [1, 0, 2, -1], [2, 0, 1, 1], [2, 1, 0, -1]];
  let SOL = null, nmS = 0;
  const solidTab = () => { if (nmS !== K.MATS.length) { SOL = new Uint8Array(256); for (let i = 1; i < K.MATS.length; i++) SOL[i] = K.MATS[i].clear || K.MATS[i].liquid ? 0 : 1; SOL[255] = 0; nmS = K.MATS.length; } return SOL; };
  const emit = (out, dir, x, y, z, w, h, m, y0) => {
    const [an, au, av, sg] = DIRS[dir], C = [x, y, z], P = [0, 0, 0]; out.roomO(); const A = out.o; let at = out.no; out.no += 8;
    for (let c = 0; c < 4; c++) { P[an] = C[an] + (sg > 0 ? 1 : 0); P[au] = C[au] + (c === 1 || c === 2 ? w : 0); P[av] = C[av] + (c >= 2 ? h : 0);
      A[at++] = (P[0] | P[2] << 6 | P[1] + y0 << 12 | dir << 24 | c << 27) >>> 0; A[at++] = m | 0xff00; }
  };
  K.skirts = (p, ny, out, y0) => {
    const S = solidTab(), X = 34, P = 34 * 34, idx = (x, y, z) => (x + 1) + X * ((z + 1) + 34 * (y + 1));
    // dir 0 (+x) at x=31, dir 1 (-x) at x=0, dir 4 (+z) at z=31, dir 5 (-z) at z=0
    for (const [dir, fixed, alongX] of [[0, 31, false], [1, 0, false], [4, 31, true], [5, 0, true]]) {
      for (let t = 0; t < 32; t++) {
        const x = alongX ? t : fixed, z = alongX ? fixed : t; let top = -1;
        for (let y = ny - 1; y >= 0; y--) { const i = idx(x, y, z); if (S[p[i]] && !S[p[i + P]]) { top = y; break; } }
        if (top < 0) continue;
        const nx = dir === 0 ? 1 : dir === 1 ? -1 : 0, nz = dir === 4 ? 1 : dir === 5 ? -1 : 0;
        let runM = 0, runY = 0, runH = 0;
        const flush = () => { if (runH) { emit(out, dir, x, runY, z, 1, runH, runM, y0); runH = 0; } };
        for (let y = top; y >= Math.max(0, top - 3); y--) {
          const i = idx(x, y, z), m = p[i], j = i + nx + X * nz;
          if (S[m] && S[p[j]]) { if (runH && runM === m && runY === y + 1) { runY = y; runH++; } else { flush(); runM = m; runY = y; runH = 1; } } else flush();
        }
        flush();
      }
    }
    return out;
  };
  const meshCol = (p, ny, y0) => { const out = new K.MeshOut(1 << 13); K.meshGrid(p, 32, ny, 32, out, y0); K.skirts(p, ny, out, y0); return { o: out.o.slice(0, out.no), c: out.c.slice(0, out.nc) }; };
  K.meshCol = meshCol;
  const unpad = (d, ny) => { const v = new Uint8Array(32 * 32 * ny); for (let y = 0; y < ny; y++) for (let z = 0; z < 32; z++) { const s = 1 + 34 * ((z + 1) + 34 * (y + 1)); v.set(d.subarray(s, s + 32), 32 * (z + 32 * y)); } return v; };

  /* ---------- light flood (1 m cells). Volume L: 56 x sy x 56 cells, tile at offset 12 ---------- */
  const lightTile = (j) => {
    const W = 56, sy = j.sy, A = W * W, n = A * sy, op = new Uint8Array(n), sky = new Uint8Array(n), blk = new Uint8Array(n), M = K.MATS;
    const ox = j.tx * 32 - 12, oz = j.tz * 32 - 12, Y0 = j.y0;   // world metres of cell (0,0,0)
    // opacity: 0 open, 1 solid, 2 lossy (paper/glass/leaf/water)
    for (const c of j.cols) {
      const bx = c.cx * 32 - ox, bz = c.cz * 32 - oz;
      for (let y = 0; y < c.ny; y++) { const ly = c.y0 + y - Y0; if (ly < 0 || ly >= sy) continue;
        for (let z = 0; z < 32; z++) { const lz = bz + z; if (lz < 0 || lz >= W) continue; for (let x = 0; x < 32; x++) { const lx = bx + x; if (lx < 0 || lx >= W) continue;
          const m = c.v[x + 32 * (z + 32 * y)]; if (!m || m === 255) continue; const mt = M[m]; if (!mt) continue; const i = lx + W * (lz + W * ly);
          if (mt.light) { blk[i] = Math.max(blk[i], mt.light); op[i] = 2; continue; }
          op[i] = mt.clear || mt.liquid || mt.snd === 'leaf' || mt.snd === 'cloth' ? 2 : 1; } } }
      // below the column's data: solid
      for (let y = 0; y < Math.min(sy, c.y0 - Y0); y++) for (let z = 0; z < 32; z++) { const lz = bz + z; if (lz < 0 || lz >= W) continue; for (let x = 0; x < 32; x++) { const lx = bx + x; if (lx < 0 || lx >= W) continue; op[lx + W * (lz + W * y)] = 1; } }
    }
    for (const L of j.lights) { const lx = Math.floor(L[0] / 4) - ox, ly = Math.floor(L[1] / 4) - Y0, lz = Math.floor(L[2] / 4) - oz; if (lx < 0 || ly < 0 || lz < 0 || lx >= W || ly >= sy || lz >= W) continue; const i = lx + W * (lz + W * ly); if (op[i] === 1) continue; blk[i] = Math.max(blk[i], L[3]); }
    // sky: straight down open columns at 15
    const q = new Int32Array(n), qs = []; let qn = 0;
    for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) { let lv = 15; for (let y = sy - 1; y >= 0; y--) { const i = x + W * (z + W * y); if (op[i] === 1) break; if (op[i] === 2) lv -= 2; if (lv <= 0) break; sky[i] = lv; q[qn++] = i; } }
    const flood = (L, qn) => { let h = 0; while (h < qn) { const i = q[h++], v = L[i]; if (v <= 1) continue; const x = i % W, r = (i / W) | 0, z = r % W, y = (r / W) | 0;
        for (let k = 0; k < 6; k++) { let j2; if (k === 0) { if (x + 1 >= W) continue; j2 = i + 1; } else if (k === 1) { if (x < 1) continue; j2 = i - 1; } else if (k === 2) { if (z + 1 >= W) continue; j2 = i + W; } else if (k === 3) { if (z < 1) continue; j2 = i - W; } else if (k === 4) { if (y + 1 >= sy) continue; j2 = i + A; } else { if (y < 1) continue; j2 = i - A; }
          const o2 = op[j2]; if (o2 === 1) continue; const nv = v - (o2 === 2 ? 3 : 1); if (nv > L[j2]) { L[j2] = nv; if (qn < n) q[qn++] = j2; } } } };
    flood(sky, qn);
    qn = 0; for (let i = 0; i < n; i++) if (blk[i]) q[qn++] = i; flood(blk, qn);
    // output tile 32x sy x32, solid cells get the average of their lit neighbours
    const out = new Uint8Array(32 * 32 * sy * 2);
    for (let y = 0; y < sy; y++) for (let z = 0; z < 32; z++) for (let x = 0; x < 32; x++) {
      const i = (x + 12) + W * ((z + 12) + W * y); let s = sky[i], b = blk[i];
      if (op[i] === 1) { let ss = 0, bb = 0, c = 0; for (const d of [1, -1, W, -W, A, -A]) { const k = i + d; if (k < 0 || k >= n || op[k] === 1) continue; ss += sky[k]; bb += blk[k]; c++; } if (c) { s = ss / c; b = bb / c; } }
      const o = 2 * (x + 32 * (y + sy * z)); out[o] = Math.min(255, s * 17); out[o + 1] = Math.min(255, b * 17);
    }
    return out;
  };
  /* far light: 4 m cells, no occlusion. sky from height above ground, lanterns as soft balls */
  const farLight = (j) => {
    const SX = 128, SY = 64, out = new Uint8Array(SX * SY * SX * 2), go = {}, T = (x, y, z) => 2 * (((j.x0 + x) & 127) + 128 * (((j.y0 + y) & 63) + 64 * ((j.z0 + z) & 127)));
    for (let z = 0; z < SX; z++) for (let x = 0; x < SX; x++) {
      const wx = (j.x0 + x) * 4 + 2, wz = (j.z0 + z) * 4 + 2; K.ground(wx * 4, wz * 4, go); const g = go.h;
      for (let y = 0; y < SY; y++) { const wy = (j.y0 + y) * 4 + 2, s = K.sat((wy - g + 3) / 6); out[T(x, y, z)] = s * 255; }
    }
    for (const L of j.lights) { const cx = L[0] / 16 - j.x0, cy = L[1] / 16 - j.y0, cz = L[2] / 16 - j.z0, R = L[3] / 4;
      for (let y = Math.max(0, Math.floor(cy - R)); y <= Math.min(SY - 1, Math.ceil(cy + R)); y++) for (let z = Math.max(0, Math.floor(cz - R)); z <= Math.min(SX - 1, Math.ceil(cz + R)); z++) for (let x = Math.max(0, Math.floor(cx - R)); x <= Math.min(SX - 1, Math.ceil(cx + R)); x++) {
        const d = Math.hypot(x + .5 - cx, y + .5 - cy, z + .5 - cz), v = (L[3] - d * 4) * 17; if (v <= 0) continue; const o = T(x, y, z) + 1; if (v > out[o]) out[o] = Math.min(255, v); } }
    return out;
  };
  /* lights of placements (buildings + nature) inside a voxel rectangle: [[vx,vy,vz,level]] */
  K.lightsIn = (x0, z0, x1, z1) => {
    const res = [], seen = new Set(), CELL = 128;
    if (!K.PL) return res;
    if (!K._plIdx) { K._plIdx = new Map(); for (const p of K.PL) { const b = K.boxOf(p); for (let a = Math.floor(b[0] / CELL); a <= Math.floor((b[0] + b[3]) / CELL); a++) for (let c = Math.floor(b[2] / CELL); c <= Math.floor((b[2] + b[5]) / CELL); c++) { const k = a + ',' + c; let l = K._plIdx.get(k); if (!l) K._plIdx.set(k, l = []); l.push(p); } } }
    for (let a = Math.floor(x0 / CELL); a <= Math.floor(x1 / CELL); a++) for (let c = Math.floor(z0 / CELL); c <= Math.floor(z1 / CELL); c++) {
      const lists = [K._plIdx.get(a + ',' + c), K.natureAt ? K.natureAt(a, c) : null];
      for (const l of lists) if (l) for (const p of l) { if (seen.has(p)) continue; seen.add(p); const b = K.boxOf(p); if (b[0] > x1 || b[0] + b[3] < x0 || b[2] > z1 || b[2] + b[5] < z0) continue;
        let ls; try { ls = K.prefab(p.n, p.v).lights(); } catch (e) { continue; } const v = K.prefab(p.n, p.v);
        for (const L of ls) { const x = L[0], z = L[2]; let a2, c2; const r = p.r; if (r === 0) { a2 = x; c2 = z; } else if (r === 1) { a2 = z; c2 = v.sx - 1 - x; } else if (r === 2) { a2 = v.sx - 1 - x; c2 = v.sz - 1 - z; } else { a2 = v.sz - 1 - z; c2 = x; }
          const wx = b[0] + a2, wz = b[2] + c2; if (wx < x0 || wx > x1 || wz < z0 || wz > z1) continue; res.push([wx, b[1] + L[1], wz, L[3]]); } }
    }
    return res;
  };

  /* one job -> [result, transfers]. Runs in a worker, or on the page in slices when workers are refused.
     Start-up: 'keys' lists the prefab variants the plan places, 'dims' builds a share of them and returns their sizes, 'setdims'
     hands every worker the merged table (K.DIMS) so K.initWorld needs no prefab builds; the rest are built lazily where used. */
  let inited = false;
  /* K.initWorld with prefab sizes from K.DIMS: site planners that only read sizes get a stub instead of a full build (same plan) */
  K.planWorld = () => { if (K.PL) return; const op = K.prefab;
    if (K.DIMS) K.prefab = (n, v = 0) => { const d = K.DEFS[n]; if (d) { const w = ((v % d.variants) + d.variants) % d.variants, m = !d.cache[w] && K.DIMS[n + '|' + w]; if (m) return { sx: m[0], sy: m[1], sz: m[2], ay: m[3], ax: m[4], az: m[5], stub: 1 }; } return op(n, v); };
    try { K.initWorld(); } finally { K.prefab = op; } };
  const init = () => { if (!inited) { inited = true; K.planWorld(); } };
  const L2 = new Map();
  const l2 = c => { const k = c.cx + ',' + c.cz + ',' + (c.sig || ''); let r = L2.get(k); if (r) { L2.delete(k); L2.set(k, r); return r; }
    const g = K.genColumn(2, c.cx, c.cz, c.edits && c.edits.length ? c.edits : null); r = { cx: c.cx, cz: c.cz, y0: g.y0, ny: g.ny, v: unpad(g.d, g.ny) }; L2.set(k, r); if (L2.size > 48) L2.delete(L2.keys().next().value); return r; };
  const built = new Set(); const planKeys = () => { const keys = new Set(), ob = K.boxOf, op = K.prefab; K.boxOf = p => { keys.add(p.n + '|' + p.v); return [p.x, p.y, p.z, 1, 1, 1]; };
    K.prefab = (n, v = 0) => { const r = op(n, v), d = K.DEFS[n]; const k = n + '|' + (((v % d.variants) + d.variants) % d.variants); keys.add(k); built.add(k); return r; };
    try { K.PL = null; K.initWorld(); } finally { K.boxOf = ob; K.prefab = op; K.PL = null; } return [...keys]; };
  const dimsOf = keys => { const out = {}; for (const k of keys) { const i = k.lastIndexOf('|'), v = K.prefab(k.slice(0, i), +k.slice(i + 1)); out[k] = [v.sx, v.sy, v.sz, v.ay, v.ax, v.az]; } return out; };
  K.workerJob = j => {
    let r, tr = [];
    if (j.type === 'keys') { if (K.initLand) K.initLand(); return [{ keys: inited ? [] : planKeys(), built: [...built] }, tr]; }
    if (j.type === 'dims') return [{ dims: dimsOf(j.keys) }, tr];
    if (j.type === 'setdims') { if (j.dims) K.DIMS = Object.assign(K.DIMS || {}, j.dims); return [{ ok: 1 }, tr]; }
    init();
    if (j.type === 'gen') {
      const g = K.genColumn(j.lod, j.cx, j.cz, j.edits && j.edits.length ? j.edits : null), m = meshCol(g.d, g.ny, g.y0);
      r = { y0: g.y0, ny: g.ny, o: m.o, c: m.c }; tr = [m.o.buffer, m.c.buffer];
      if (j.lod <= 3 || j.keep) { r.v = unpad(g.d, g.ny); tr.push(r.v.buffer); }
    } else if (j.type === 'remesh') { const m = meshCol(j.p, j.ny, j.y0); r = { o: m.o, c: m.c }; tr = [m.o.buffer, m.c.buffer]; }
    else if (j.type === 'light') { j.cols = j.cols.map(c => l2(c)); j.lights = K.lightsIn((j.tx * 32 - 12) * 4, (j.tz * 32 - 12) * 4, (j.tx * 32 + 44) * 4, (j.tz * 32 + 44) * 4); r = { rg: lightTile(j) }; tr = [r.rg.buffer]; }
    else if (j.type === 'far') { j.lights = K.lightsIn(j.x0 * 16, j.z0 * 16, (j.x0 + 128) * 16, (j.z0 + 128) * 16).filter((L, i) => i % 2 === 0 || L[3] > 9); r = { rg: farLight(j) }; tr = [r.rg.buffer]; }
    else if (j.type === 'body') { const v = new K.Vox(j.sx, j.sy, j.sz); v.d = j.d; const out = K.meshVox(v, new K.MeshOut(1 << 12), { bone: 0, ox: j.ox || 0, oy: j.oy || 0, oz: j.oz || 0 }); r = { o: out.o.slice(0, out.no), no: out.no, c: out.c.slice(0, out.nc), nc: out.nc }; tr = [r.o.buffer, r.c.buffer]; }
    else r = { pong: 1 };
    return [r, tr];
  };
  if (K.IS_WORKER) {
    self.onmessage = e => {
      const j = e.data;
      try { const [r, tr] = K.workerJob(j); r.id = j.id; self.postMessage(r, tr); }
      catch (err) { self.postMessage({ id: j.id, error: String(err && err.stack || err) }); }
    };
  }

  /* ---------- page: the pool ---------- */
  if (K.IS_PAGE) {
    const P = K.pool = { workers: [], queue: [], busy: 0, done: 0, ms: 0 };
    let nextId = 1; const pending = new Map();
    P.t = { start: performance.now() };   // start-up timings (ms since pool start): keys, dims, plan (page K.initWorld), mode
    const sig = src => { let h = 2166136261 >>> 0; for (let i = 0; i < src.length; i += 7) h = Math.imul(h ^ src.charCodeAt(i), 16777619) >>> 0; return 'kagari.dims.' + src.length + '.' + h.toString(36); };
    const direct = (rec, msg) => new Promise((resolve, reject) => { const id = nextId++; pending.set(id, { type: msg.type, t0: performance.now(), resolve, reject, sys: 1 }); rec.n++; P.busy++; rec.w.postMessage(Object.assign(msg, { id })); });
    const planPage = () => { if (!K.PL) { const t0 = performance.now(); K.planWorld(); K.planMs = performance.now() - t0; } P.t.plan = performance.now() - P.t.start; };
    const startUp = async (src) => {
      let key = null, dims = null; try { key = sig(src); const s = localStorage.getItem(key); if (s) dims = JSON.parse(s); } catch (e) { }
      if (!dims) {
        const kr = await direct(P.workers[0], { type: 'keys' }), done = new Set(kr.built); P.t.keys = performance.now() - P.t.start; P.t.nkeys = kr.keys.length;
        const nw = P.workers.length, parts = P.workers.map(() => []); let i = 0;   // worker 0 already holds what it built while planning
        for (const k of kr.keys) if (done.has(k)) parts[0].push(k); else parts[nw > 1 ? 1 + (i++ % (nw - 1)) : 0].push(k);
        const res = await Promise.all(P.workers.map((r, i) => direct(r, { type: 'dims', keys: parts[i] })));
        dims = Object.assign({}, ...res.map(r => r.dims)); P.t.dims = performance.now() - P.t.start;
        try { if (key) { for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i); if (k && k.startsWith('kagari.dims.') && k !== key) localStorage.removeItem(k); } localStorage.setItem(key, JSON.stringify(dims)); } } catch (e) { }
      } else P.t.cached = 1;
      K.DIMS = dims; await Promise.all(P.workers.map(r => direct(r, { type: 'setdims', dims })));
      P.started = true; P.pump(); setTimeout(planPage, 0);
    };
    P.init = () => {
      if (P.workers.length || P.mode) return;
      let src = '', url = null;
      try { src = document.getElementById('code').textContent; url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' })); } catch (e) { }
      const n = K.clamp((navigator.hardwareConcurrency || 4) - 2, 2, 6);
      try {
        if (!url || typeof Worker === 'undefined') throw new Error('no workers');
        for (let i = 0; i < n; i++) {
          const w = new Worker(url), rec = { w, n: 0 };
          w.onmessage = e => { const r = e.data, job = pending.get(r.id); rec.n--; P.busy--; P.done++; if (!job) return; pending.delete(r.id); if (!job.sys) P.ms += performance.now() - job.t0;
            if (r.error) { K.err && K.err('worker ' + job.type, r.error); job.reject && job.reject(new Error(r.error)); } else job.resolve(r); P.pump(); };
          w.onerror = e => { K.err && K.err('worker', e.message || e); if (!P.started && !P.mode) fallBack(); };
          P.workers.push(rec);
        }
        P.mode = 'workers'; startUp(src).catch(e => { K.err && K.err('worker start', String(e)); fallBack(); });
      } catch (e) { fallBack(); }
    };
    /* workers refused or broken: do the jobs on the page, a few milliseconds per slice */
    const fallBack = () => {
      if (P.mode === 'page') return; for (const r of P.workers) try { r.w.terminate(); } catch (e) { }
      for (const job of pending.values()) if (!job.sys) P.queue.push(job); pending.clear(); P.workers = []; P.busy = 0; P.mode = 'page'; P.started = true; P.t.mode = 'page';
      let step = 0; const slice = () => { planPage(); const t0 = performance.now(); P.queue.sort((a, b) => a.pri - b.pri);
        while (P.queue.length && performance.now() - t0 < 6) { const job = P.queue.shift(); if (job.valid && !job.valid()) { job.reject && job.reject(new Error('dropped')); continue; }
          const j = {}; for (const k in job) if (k !== 'resolve' && k !== 'reject' && k !== 'valid' && k !== 'transfer' && k !== 'pri' && typeof job[k] !== 'function') j[k] = job[k];
          try { const [r] = K.workerJob(j); P.done++; job.resolve(r); } catch (err) { K.err && K.err('page job ' + job.type, String(err)); job.reject && job.reject(err); } }
        step++; setTimeout(slice, P.queue.length ? 4 : 30); };
      setTimeout(slice, 0);
    };
    /* job: {type,..., pri (lower first), valid()->bool, transfer:[]} -> Promise */
    P.run = (job) => new Promise((resolve, reject) => { job.resolve = resolve; job.reject = reject; P.queue.push(job); P.pump(); });
    P.pump = () => {
      if (!P.workers.length || !P.started) return;
      let free = 0; for (const r of P.workers) if (r.n < 2) free += 2 - r.n; if (!free || !P.queue.length) return;
      P.queue.sort((a, b) => a.pri - b.pri);
      while (free > 0 && P.queue.length) {
        const job = P.queue.shift(); if (job.valid && !job.valid()) { job.reject && job.reject(new Error('dropped')); continue; }
        let best = null; for (const r of P.workers) if (r.n < 2 && (!best || r.n < best.n)) best = r; if (!best) { P.queue.unshift(job); break; }
        const id = nextId++, msg = {}; for (const k in job) if (k !== 'resolve' && k !== 'reject' && k !== 'valid' && k !== 'transfer' && k !== 'pri' && typeof job[k] !== 'function') msg[k] = job[k];
        msg.id = id; job.t0 = performance.now(); pending.set(id, job); best.n++; P.busy++; free--;
        best.w.postMessage(msg, job.transfer || []);
      }
    };
    P.reprioritise = f => { for (const j of P.queue) if (j.repri) j.pri = j.repri(); };
  }
}
