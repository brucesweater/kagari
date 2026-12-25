'use strict';
/* Vox: a small dense voxel volume. Used for buildings, trees, props, body parts and falling pieces.
   Axes: x right, y up, z towards the front. A model FACES +z (its front door is on the high-z side).
   Cell value = material id, 0 = leave the world alone, K.AIR (255) = carve the world empty. */
class Vox {
  constructor(sx, sy, sz) {
    this.sx = sx; this.sy = sy; this.sz = sz; this.d = new Uint8Array(sx * sy * sz);
    this.ax = sx >> 1; this.ay = 0; this.az = sz >> 1;   // anchor cell: lands on the placement point; ay = first cell ABOVE the ground
    this._m = null; this._l = null;
  }
  i(x, y, z) { return x + this.sx * (z + this.sz * y); }
  has(x, y, z) { return x >= 0 && y >= 0 && z >= 0 && x < this.sx && y < this.sy && z < this.sz; }
  get(x, y, z) { return x >= 0 && y >= 0 && z >= 0 && x < this.sx && y < this.sy && z < this.sz ? this.d[x + this.sx * (z + this.sz * y)] : 0; }
  set(x, y, z, m) { if (x >= 0 && y >= 0 && z >= 0 && x < this.sx && y < this.sy && z < this.sz) this.d[x + this.sx * (z + this.sz * y)] = m; return this; }
  /* m may be a material id or a function (x,y,z)=>id. Returning undefined skips the cell. */
  box(x, y, z, w, h, d, m) {
    x = Math.round(x); y = Math.round(y); z = Math.round(z); w = Math.round(w); h = Math.round(h); d = Math.round(d);
    const x1 = Math.min(this.sx, x + w), y1 = Math.min(this.sy, y + h), z1 = Math.min(this.sz, z + d), f = typeof m === 'function';
    for (let b = Math.max(0, y); b < y1; b++) for (let c = Math.max(0, z); c < z1; c++) for (let a = Math.max(0, x); a < x1; a++) {
      if (f) { const v = m(a, b, c); if (v !== undefined) this.d[a + this.sx * (c + this.sz * b)] = v; } else this.d[a + this.sx * (c + this.sz * b)] = m;
    } return this;
  }
  /* four walls only (no floor, no ceiling), t cells thick */
  walls(x, y, z, w, h, d, m, t = 1) { this.box(x, y, z, w, h, t, m); this.box(x, y, z + d - t, w, h, t, m); this.box(x, y, z, t, h, d, m); this.box(x + w - t, y, z, t, h, d, m); return this; }
  carve(x, y, z, w, h, d) { return this.box(x, y, z, w, h, d, K.AIR); }
  /* vertical cylinder (centre may be x.5) */
  cyl(cx, y, cz, r, h, m, r2 = r) {
    const f = typeof m === 'function', R = Math.max(r, r2);
    for (let b = 0; b < h; b++) { const q = r + (r2 - r) * (h > 1 ? b / (h - 1) : 0), q2 = q * q;
      for (let c = Math.floor(cz - R); c <= Math.ceil(cz + R); c++) for (let a = Math.floor(cx - R); a <= Math.ceil(cx + R); a++) if ((a - cx) ** 2 + (c - cz) ** 2 <= q2) { const v = f ? m(a, y + b, c) : m; if (v !== undefined) this.set(a, y + b, c, v); } }
    return this;
  }
  /* hollow vertical tube */
  tube(cx, y, cz, r, h, m, t = 1) { const q = r - t; return this.cyl(cx, y, cz, r, h, (a, b, c) => (a - cx) ** 2 + (c - cz) ** 2 > q * q ? (typeof m === 'function' ? m(a, b, c) : m) : undefined); }
  ball(cx, cy, cz, rx, ry, rz, m) {
    const f = typeof m === 'function';
    for (let b = Math.floor(cy - ry); b <= Math.ceil(cy + ry); b++) for (let c = Math.floor(cz - rz); c <= Math.ceil(cz + rz); c++) for (let a = Math.floor(cx - rx); a <= Math.ceil(cx + rx); a++) {
      if (((a - cx) / rx) ** 2 + ((b - cy) / ry) ** 2 + ((c - cz) / rz) ** 2 <= 1) { const v = f ? m(a, b, c) : m; if (v !== undefined) this.set(a, b, c, v); } }
    return this;
  }
  /* thick line from a to b, radius r tapering to r2 */
  line(a, b, r, m, r2 = r) {
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * 1.5));
    for (let i = 0; i <= n; i++) { const t = i / n, q = r + (r2 - r) * t, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t;
      if (q < .75) this.set(Math.round(x), Math.round(y), Math.round(z), typeof m === 'function' ? m(Math.round(x), Math.round(y), Math.round(z)) : m); else this.ball(x, y, z, q, q, q, m); }
    return this;
  }
  /* replace material a by b (or by function) */
  swap(a, b) { for (let i = 0; i < this.d.length; i++) if (this.d[i] === a) this.d[i] = b; return this; }
  /* copy another Vox in. r = 0..3 quarter turns (see K.turn). Zero cells are skipped. under:true only fills empty cells */
  blit(v, x, y, z, r = 0, under = false) {
    const W = r & 1 ? v.sz : v.sx, D = r & 1 ? v.sx : v.sz, o = [0, 0];
    for (let b = 0; b < v.sy; b++) for (let c = 0; c < D; c++) for (let a = 0; a < W; a++) { K.turn(v, r, a, c, o); let m = v.d[o[0] + v.sx * (o[1] + v.sz * b)]; if (!m) continue; if (r & 1) m = K.ROT90[m]; if (under && this.get(x + a, y + b, z + c)) continue; this.set(x + a, y + b, z + c, m); }
    return this;
  }
  /* straight stair: climbs one cell per `run` cells. dir: 0 climbs towards +x, 1 -x, 2 +z, 3 -z. w = width. fill: solid underneath */
  stairs(x, y, z, w, steps, dir, m, run = 1, fill = true) {
    for (let s = 0; s < steps; s++) for (let q = 0; q < run; q++) { const k = s * run + q, h = fill ? s + 1 : 1, by = fill ? y : y + s;
      if (dir === 0) this.box(x + k, by, z, 1, h, w, m); else if (dir === 1) this.box(x - k, by, z, 1, h, w, m); else if (dir === 2) this.box(x, by, z + k, w, h, 1, m); else this.box(x, by, z - k, w, h, 1, m); }
    return this;
  }
  /* axis-aligned hand rail with posts */
  rail(x0, z0, x1, z1, y, m, h = 4, every = 6, cap = m) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0)), dx = Math.sign(x1 - x0), dz = Math.sign(z1 - z0);
    for (let i = 0; i <= n; i++) { const x = x0 + dx * i, z = z0 + dz * i; this.set(x, y + h - 1, z, cap); if (h > 3) this.set(x, y + (h >> 1) - 0, z, m); if (i % every === 0 || i === n) this.box(x, y, z, 1, h, 1, m); }
    return this;
  }
  /* Japanese roof as a curved height field.
     o: {x,z,w,d  footprint INCLUDING the overhang;  y  lowest tile row at the eave;  rise  eave to ridge in cells;
         type 'gable'|'hip'|'irimoya' (hip skirt + gable top);  axis 'x'|'z'  direction of the ridge;
         mat 'kawara' (a K.defPair base name);  ridge, under, wall  material ids;  curve 0..1 (sag);  lift  corner upturn in cells;
         g  gable inset for irimoya;  over  gable overhang;  thick;  wallIn [inset along ridge, inset across] fills the gable triangle;
         cut  leave the middle open above this distance from the eave (pagoda storeys) }
     returns H(x,z) = y of the top tile cell, or -1 */
  roof(o) {
    const { x, z, w, d, y, rise } = o, type = o.type || 'gable', ax = (o.axis || 'x') === 'x', c = o.curve ?? .35, lift = o.lift ?? 0, th = o.thick ?? 2, M = K.M;
    const base = typeof o.mat === 'string' ? o.mat : 'kawara', mA = M[base], mX = M[base + 'X'] ?? mA, rid = o.ridge ?? M.ridge, und = o.under ?? M.beam;
    const L = ax ? w : d, W = ax ? d : w, T = (W - 1) / 2, g = type === 'irimoya' ? (o.g ?? Math.round(T * .5)) : 0, ov = o.over ?? 2, cut = o.cut ?? 1e9;
    const f = t => { const q = Math.min(1, t / T); return rise * ((1 - c) * q + c * q * q); };
    const up = (a, b) => { if (!lift) return 0; const u = Math.abs(a - (L - 1) / 2) / ((L - 1) / 2), v = Math.abs(b - T) / T; return lift * Math.pow(u, 4) * Math.pow(v, 4); };
    const top = new Int16Array(w * d).fill(-1), P = (a, b) => ax ? [a, b] : [b, a];
    const layer = (fn) => {
      const H = new Float32Array(L * W).fill(-1e6), S = new Uint8Array(L * W);
      for (let b = 0; b < W; b++) for (let a = 0; a < L; a++) { const ta = Math.min(b, W - 1 - b), te = Math.min(a, L - 1 - a), r = fn(ta, te); if (r) { H[a + L * b] = Math.round(f(r[0]) + up(a, b)); S[a + L * b] = r[1]; } }
      for (let b = 0; b < W; b++) for (let a = 0; a < L; a++) { const h = H[a + L * b]; if (h < -1e5) continue; let lo = h; for (const [q, s] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const e = a + q, k = b + s; if (e < 0 || k < 0 || e >= L || k >= W) continue; const n = H[e + L * k]; if (n > -1e5 && n + 1 < lo) lo = n + 1; }
        const [i, k] = P(a, b), alongSlope = S[a + L * b] === 1, m = (ax ? !alongSlope : alongSlope) ? mA : mX;
        for (let q = lo - th + 1; q <= h; q++) this.set(x + i, y + q, z + k, m);
        if (und && (a % 2 === 0 || b % 2 === 0 || th > 1)) { const py = y + lo - th; if (!this.get(x + i, py, z + k)) this.set(x + i, py, z + k, und); }
        if (y + h > top[i + w * k]) top[i + w * k] = y + h; }
    };
    if (type === 'gable') layer((ta, te) => [ta, 0]);
    else if (type === 'hip') layer((ta, te) => Math.min(ta, te) > cut ? null : te < ta ? [te, 1] : [ta, 0]);
    else { layer((ta, te) => te < g ? (te < ta ? [te, 1] : [ta, 0]) : null); layer((ta, te) => te >= g - ov && (te >= g || ta > te + 1) ? [ta, 0] : null); }
    // gable triangles
    const wall = o.wall; if (wall && type !== 'hip') { const ins = type === 'irimoya' ? g : (o.wallIn ? o.wallIn[0] : ov), insW = o.wallIn ? o.wallIn[1] : ov;
      for (const a of [ins, L - 1 - ins]) for (let b = insW; b < W - insW; b++) { const [i, k] = P(a, b), t = y + Math.round(f(Math.min(b, W - 1 - b))) - th; for (let q = y - (o.wallIn && o.wallIn[2] || 0); q < t; q++) if (!this.get(x + i, q, z + k)) this.set(x + i, q, z + k, wall); } }
    // ridges
    if (rid && cut > 1e8) { const hh = o.ridgeH ?? 2, from = type === 'gable' ? 0 : type === 'irimoya' ? g - ov : Math.floor(T), mid = W % 2 ? [T] : [T - .5, T + .5];
      for (let a = from; a <= L - 1 - from; a++) for (const b of mid) { const [i, k] = P(a, b), t = top[i + w * k]; if (t < 0) continue; const end = a === from || a === L - 1 - from; for (let q = 1; q <= hh + (end ? 1 : 0); q++) this.set(x + i, t + q, z + k, rid); } }
    if (rid && type !== 'gable') { const lim = type === 'irimoya' ? g : Math.min(T, cut); for (let t = 0; t < lim; t++) for (const [a, b] of [[t, t], [L - 1 - t, t], [t, W - 1 - t], [L - 1 - t, W - 1 - t]]) { const [i, k] = P(a, b), h = top[i + w * k]; if (h >= 0) this.set(x + i, h + 1, z + k, rid); } }
    return (px, pz) => { const i = px - x, k = pz - z; return i < 0 || k < 0 || i >= w || k >= d ? -1 : top[i + w * k]; };
  }
  /* half-resolution copies for distant drawing. mip(0) = this */
  mip(l) {
    if (l <= 0) return this; this._m = this._m || []; if (this._m[l]) return this._m[l];
    const p = this.mip(l - 1), q = new Vox((p.sx + 1) >> 1, (p.sy + 1) >> 1, (p.sz + 1) >> 1), need = l < 2 ? 2 : l < 3 ? 3 : 4, n = new Uint8Array(256), seen = new Uint8Array(8), MT = K.MATS;
    for (let y = 0; y < q.sy; y++) for (let z = 0; z < q.sz; z++) for (let x = 0; x < q.sx; x++) {
      let solid = 0, air = 0, k = 0;
      for (let b = 1; b >= 0; b--) for (let c = 0; c < 2; c++) for (let a = 0; a < 2; a++) { const X = 2 * x + a, Y = 2 * y + b, Z = 2 * z + c; if (X >= p.sx || Y >= p.sy || Z >= p.sz) continue; const v = p.d[X + p.sx * (Z + p.sz * Y)]; if (!v) continue; if (v === 255) { air++; continue; } solid++; if (!n[v]) seen[k++] = v; n[v] += MT[v].glow > 1 ? 4 : 1; }
      let best = 0, bn = 0; for (let s = 0; s < k; s++) { const v = seen[s]; if (n[v] > bn) { bn = n[v]; best = v; } n[v] = 0; }
      q.d[x + q.sx * (z + q.sz * y)] = solid >= need || bn >= 4 && solid ? best : air >= 4 ? 255 : 0;
    }
    return this._m[l] = q;
  }
  /* light sources inside the model, merged per cubic metre: [x,y,z,level] in cells */
  lights() {
    if (this._l) return this._l; const m = new Map();
    for (let y = 0, i = 0; y < this.sy; y++) for (let z = 0; z < this.sz; z++) for (let x = 0; x < this.sx; x++, i++) { const v = this.d[i]; if (!v || v === 255) continue; const L = K.MATS[v].light; if (!L) continue; const k = (x >> 2) + ',' + (y >> 2) + ',' + (z >> 2), o = m.get(k); if (!o) m.set(k, [x, y, z, L, 1]); else { o[0] += x; o[1] += y; o[2] += z; o[4]++; if (L > o[3]) o[3] = L; } }
    return this._l = [...m.values()].map(o => [o[0] / o[4], o[1] / o[4], o[2] / o[4], o[3]]);
  }
  count() { let n = 0; for (let i = 0; i < this.d.length; i++) if (this.d[i] && this.d[i] !== 255) n++; return n; }
}
K.Vox = Vox;

/* Quarter turns. World-local (a along +x, c along +z) -> model (x,z) written to o.
   r=0 front faces +z (south), r=1 front faces +x (east), r=2 front faces -z (north), r=3 front faces -x (west). */
K.turn = (v, r, a, c, o) => {
  if (r === 0) { o[0] = a; o[1] = c; } else if (r === 1) { o[0] = v.sx - 1 - c; o[1] = a; } else if (r === 2) { o[0] = v.sx - 1 - a; o[1] = v.sz - 1 - c; } else { o[0] = c; o[1] = v.sz - 1 - a; }
  return o;
};
/* where the anchor cell ends up inside the turned model */
K.turnAnchor = (v, r) => r === 0 ? [v.ax, v.az] : r === 1 ? [v.az, v.sx - 1 - v.ax] : r === 2 ? [v.sx - 1 - v.ax, v.sz - 1 - v.az] : [v.sz - 1 - v.az, v.ax];

/* ---------- prefab registry ----------
   K.def('town.teahouse', (v, rng) => Vox, {variants: 3})   built lazily, once per variant; must be deterministic (use rng, never Math.random) */
K.DEFS = {};
K.def = (name, build, o = {}) => { K.DEFS[name] = { name, build, variants: o.variants || 1, tag: o.tag || name.split('.')[0], o, cache: [] }; };
K.prefab = (name, v = 0) => {
  const d = K.DEFS[name]; if (!d) throw new Error('no prefab ' + name); v = ((v % d.variants) + d.variants) % d.variants;
  if (d.cache[v]) return d.cache[v]; let seed = v * 977 + 13; for (let i = 0; i < name.length; i++) seed = Math.imul(seed, 31) + name.charCodeAt(i) | 0;
  return d.cache[v] = d.build(v, K.rng(seed));
};

/* ---------- mesher ----------
   p: padded volume, (nx+2)*(ny+2)*(nz+2), index x + (nx+2)*(z + (nz+2)*y). Emits 4 vertices of 2 uint32 per quad.
   chunk packing : w0 = x6 | z6<<6 | y12<<12 | n3<<24 | corner2<<27      w1 = mat8 | ao8<<8
   object packing: w0 = x10 | y10<<10 | z10<<20                            w1 = mat8 | ao8<<8 | n3<<16 | corner2<<19 | bone5<<21
   n: 0 +x, 1 -x, 2 +y, 3 -y, 4 +z, 5 -z.  ao8 = four 2-bit values (3 = open) for corners (0,0)(1,0)(1,1)(0,1) */
K.MeshOut = class { constructor(n = 1 << 14) { this.o = new Uint32Array(n); this.c = new Uint32Array(1024); this.no = 0; this.nc = 0; }
  reset() { this.no = this.nc = 0; return this; }
  roomO() { if (this.no + 8 > this.o.length) { const t = new Uint32Array(this.o.length * 2); t.set(this.o); this.o = t; } }
  roomC() { if (this.nc + 8 > this.c.length) { const t = new Uint32Array(this.c.length * 2); t.set(this.c); this.c = t; } } };
{
  let mask = new Uint32Array(64 * 64);
  const CLEAR = new Uint8Array(256); let nm = 0;
  K.meshGrid = (p, nx, ny, nz, out, y0 = 0, obj = null) => {
    if (nm !== K.MATS.length) { CLEAR.fill(0); CLEAR[0] = 1; for (let i = 1; i < K.MATS.length; i++) CLEAR[i] = K.MATS[i].clear ? 2 : 0; CLEAR[255] = 1; nm = K.MATS.length; }
    const X = nx + 2, Z = nz + 2, sx = 1, sz = X, sy = X * Z, N = [nx, ny, nz], ST = [sx, sy, sz];
    const ox = obj ? obj.ox : 0, oy = obj ? obj.oy : 0, oz = obj ? obj.oz : 0, bone = obj ? obj.bone << 21 : 0;
    // [normal axis, u axis, v axis, sign]; u x v points outwards
    const DIR = [[0, 1, 2, 1], [0, 2, 1, -1], [1, 2, 0, 1], [1, 0, 2, -1], [2, 0, 1, 1], [2, 1, 0, -1]];
    for (let dir = 0; dir < 6; dir++) {
      const [an, au, av, sg] = DIR[dir], nu = N[au], nv = N[av], nn = N[an], su = ST[au], sv = ST[av], sn = ST[an], step = sg * sn;
      if (mask.length < nu * nv) mask = new Uint32Array(nu * nv);
      for (let s = 0; s < nn; s++) {
        let any = 0; const b0 = (s + 1) * sn + su + sv;
        for (let v = 0, k = 0; v < nv; v++) { let i = b0 + v * sv; for (let u = 0; u < nu; u++, k++, i += su) {
          const m = p[i]; if (m === 0 || m === 255) { mask[k] = 0; continue; }
          const j = i + step, n = p[j], cn = CLEAR[n];
          if (cn === 0 || (CLEAR[m] === 2 && (n === m || cn === 2))) { mask[k] = 0; continue; }
          let key = m | 0x10000;
          if (CLEAR[m] === 0) {
            const a = CLEAR[p[j - su]] ? 0 : 1, b = CLEAR[p[j + su]] ? 0 : 1, c = CLEAR[p[j - sv]] ? 0 : 1, d = CLEAR[p[j + sv]] ? 0 : 1;
            const e = CLEAR[p[j - su - sv]] ? 0 : 1, f = CLEAR[p[j + su - sv]] ? 0 : 1, g = CLEAR[p[j + su + sv]] ? 0 : 1, h = CLEAR[p[j - su + sv]] ? 0 : 1;
            const q0 = a & c ? 0 : 3 - a - c - e, q1 = b & c ? 0 : 3 - b - c - f, q2 = b & d ? 0 : 3 - b - d - g, q3 = a & d ? 0 : 3 - a - d - h;
            key |= (q0 | q1 << 2 | q2 << 4 | q3 << 6) << 8;
          } else key |= 0xff00;
          mask[k] = key; any = 1; } }
        if (!any) continue;
        for (let v = 0, k = 0; v < nv; v++) for (let u = 0; u < nu;) {
          const key = mask[k]; if (!key) { u++; k++; continue; }
          const ao = key >> 8 & 255, q0 = ao & 3, q1 = ao >> 2 & 3, q2 = ao >> 4 & 3, q3 = ao >> 6 & 3;
          let w = 1, h = 1;
          if (q0 === q1 && q3 === q2) while (u + w < nu && mask[k + w] === key) w++;
          if (q0 === q3 && q1 === q2) outer: while (v + h < nv) { const r = k + h * nu; for (let a = 0; a < w; a++) if (mask[r + a] !== key) break outer; h++; }
          for (let b = 0; b < h; b++) mask.fill(0, k + b * nu, k + b * nu + w);
          const m = key & 255, cl = CLEAR[m] === 2; let A, at;
          if (cl) { out.roomC(); A = out.c; at = out.nc; out.nc += 8; } else { out.roomO(); A = out.o; at = out.no; out.no += 8; }
          const P = [0, 0, 0]; P[an] = s + (sg > 0 ? 1 : 0);
          for (let c = 0; c < 4; c++) { P[au] = u + (c === 1 || c === 2 ? w : 0); P[av] = v + (c >= 2 ? h : 0);
            if (obj) { A[at++] = (P[0] + ox | P[1] + oy << 10 | P[2] + oz << 20) >>> 0; A[at++] = (m | ao << 8 | dir << 16 | c << 19 | bone) >>> 0; }
            else { A[at++] = (P[0] | P[2] << 6 | P[1] + y0 << 12 | dir << 24 | c << 27) >>> 0; A[at++] = m | ao << 8; } }
          u += w; k += w;
        }
      }
    }
    return out;
  };
  /* mesh a Vox as an object part. o: {bone, ox, oy, oz} integer offsets added to the cell coordinates (keep results inside 0..1023) */
  K.meshVox = (v, out = new K.MeshOut(), o = { bone: 0, ox: 0, oy: 0, oz: 0 }) => {
    const X = v.sx + 2, Z = v.sz + 2, p = new Uint8Array(X * Z * (v.sy + 2));
    for (let y = 0; y < v.sy; y++) for (let z = 0; z < v.sz; z++) p.set(v.d.subarray(v.sx * (z + v.sz * y), v.sx * (z + v.sz * y) + v.sx), 1 + X * (z + 1 + Z * (y + 1)));
    return K.meshGrid(p, v.sx, v.sy, v.sz, out, 0, o);
  };
}
