'use strict';
/* World assembly: placements, pads, and the column generator used at every level of detail. DOM-free.
   Units here are VOXELS unless a name ends in m. Level l has cells of 2^l voxels; a column is 32x32 cells. */
K.SITEBUILD = [];                       // site authors push (add) => {...}; see K.place below
K.natureCell = null;                    // nature file: (cx, cz, add) => {} fills one 32 m cell with trees, rocks, plants
K.PL = null;                            // all building placements after K.initWorld()
{
  const CELL = 128, ck = (a, b) => (a + 4096) * 8192 + b + 4096;       // 32 m index cells
  let IDX, PADS, NAT; const NAMES = []; const NI = {};
  const nameIdx = n => NI[n] ?? (NI[n] = NAMES.push(n) - 1);
  /* voxel-space box of a placement: [x0,y0,z0,w,h,d] */
  K.boxOf = p => { if (p.b) return p.b; const dm = K.DIMS && K.DIMS[p.n + '|' + p.v], v = dm ? { sx: dm[0], sy: dm[1], sz: dm[2], ay: dm[3], ax: dm[4], az: dm[5] } : K.prefab(p.n, p.v), a = K.turnAnchor(v, p.r), W = p.r & 1 ? v.sz : v.sx, D = p.r & 1 ? v.sx : v.sz; return p.b = [p.x - a[0], p.y - v.ay, p.z - a[1], W, v.sy, D]; };
  /* add(name, xm, zm, o): put a prefab down. xm, zm in metres (snapped to voxels).
     o: r 0..3 quarter turns (front faces +z,+x,-z,-x), v variant, y ground height in metres (default: terrain at the point),
        pad metres of level ground kept around the footprint (default 1; false = leave the terrain alone), dy extra height in metres, tag */
  const adder = list => (n, xm, zm, o = {}) => {
    if (!K.DEFS[n]) throw new Error('placing unknown prefab ' + n);
    const y = o.y ?? K.landH(xm, zm), p = { n, v: (o.v || 0) % K.DEFS[n].variants, r: (o.r || 0) & 3, x: Math.round(xm * 4), y: Math.round((y + (o.dy || 0)) * 4), z: Math.round(zm * 4), pad: o.pad === undefined ? 1 : o.pad, g: Math.round(y * 4), tag: o.tag || K.DEFS[n].tag, b: null }; list.push(p); return p;
  };
  K.initWorld = () => {
    if (K.PL) return; K.initLand(); const L = []; const add = adder(L); for (const f of K.SITEBUILD) f(add); K.PL = L; IDX = new Map(); PADS = new Map(); NAT = new Map();
    const into = (m, p, x0, z0, x1, z1) => { for (let a = Math.floor(x0 / CELL); a <= Math.floor(x1 / CELL); a++) for (let b = Math.floor(z0 / CELL); b <= Math.floor(z1 / CELL); b++) { const k = ck(a, b); let l = m.get(k); if (!l) m.set(k, l = []); l.push(p); } };
    L.forEach((p, i) => { p.i = i; const b = K.boxOf(p); into(IDX, p, b[0], b[2], b[0] + b[3], b[2] + b[5]); if (p.pad !== false) { const m = p.pad * 4 + 16; into(PADS, p, b[0] - m, b[2] - m, b[0] + b[3] + m, b[2] + b[5] + m); } });
  };
  /* building boxes near a point in metres: true when nothing is within `m` metres */
  K.free = (xm, zm, m = 1) => { const x = xm * 4, z = zm * 4, q = m * 4; for (let a = Math.floor((x - q) / CELL); a <= Math.floor((x + q) / CELL); a++) for (let b = Math.floor((z - q) / CELL); b <= Math.floor((z + q) / CELL); b++) { const l = IDX.get(ck(a, b)); if (l) for (const p of l) { const o = K.boxOf(p); if (x > o[0] - q && x < o[0] + o[3] + q && z > o[2] - q && z < o[2] + o[5] + q) return false; } } return true; };
  const natOf = (a, b) => { const k = ck(a, b); let l = NAT.get(k); if (!l) { l = []; if (K.natureCell) { const add = adder(l); K.natureCell(a, b, add); } NAT.set(k, l); } return l; };
  K.natureAt = natOf;
  /* final ground: terrain + building pads. xv, zv voxel coordinates (may be fractional). Result in o (metres). */
  K.ground = (xv, zv, o) => {
    K.land(xv / 4, zv / 4, o); const l = PADS && PADS.get(ck(Math.floor(xv / CELL), Math.floor(zv / CELL)));
    if (l) { let best = 0, gy = 0; for (const p of l) { const b = K.boxOf(p), m = p.pad * 4, dx = Math.max(b[0] - m - xv, xv - (b[0] + b[3] + m), 0), dz = Math.max(b[2] - m - zv, zv - (b[2] + b[5] + m), 0), d = Math.max(dx, dz); if (d < 16) { const k = 1 - d / 16; if (k > best) { best = k; gy = p.g / 4; } } } if (best > 0) { const k = best * best * (3 - 2 * best); o.h = K.lerp(o.h, gy, k); if (best > .99 && o.w > o.h) o.w = -999; o.padk = best; } else o.padk = 0; } else o.padk = 0;
    return o;
  };
  const go = {}; K.groundY = (xm, zm) => Math.round(K.ground(xm * 4, zm * 4, go).h * 4) / 4;    // metres: top of the ground at a point

  /* Column generator. Returns {lod,cx,cz,y0,ny,d} with d padded: (34)*(34)*(ny+2), index x+34*(z+34*y); cell (0,0,0) sits at index (1,1,1).
     World voxel of cell (i,j,k) = ((cx*32+i)<<lod, (y0+j)<<lod, (cz*32+k)<<lod). edits: [{cx,cz,l,y0,ny,n,d}] damaged level-0 columns already reduced to level l */
  const HB = new Int32Array(34 * 34), WB = new Int32Array(34 * 34), TB = new Uint8Array(34 * 34), SB = new Uint8Array(34 * 34), LB = new Uint8Array(34 * 34), HF = new Float32Array(36 * 36), oo = {}; const O = [0, 0];
  K.genColumn = (lod, cx, cz, edits = null) => {
    const s = 1 << lod, half = s / 2, X0 = cx * 32 - 1, Z0 = cz * 32 - 1, M = K.M; let lo = 1e9, hi = -1e9;
    for (let k = 0; k < 34; k++) for (let i = 0; i < 34; i++) {
      const xv = (X0 + i) * s + half, zv = (Z0 + k) * s + half, q = i + 34 * k; K.ground(xv, zv, oo);
      // slope from two extra samples on a coarse step, cheap enough because most columns reuse neighbours
      const h = oo.h; HF[q] = h; const H = Math.round(h * 4 / s); HB[q] = H; WB[q] = oo.w > h ? Math.round(oo.w * 4 / s) : -99999; LB[q] = oo.lava ? 1 : 0;
      TB[q] = oo.top; SB[q] = oo.sub; if (!oo.top) { const i2 = i > 0 ? q - 1 : -1, k2 = k > 0 ? q - 34 : -1; let sl = 0; if (i2 >= 0) sl = Math.abs(h - HF[i2]); if (k2 >= 0) sl = Math.max(sl, Math.abs(h - HF[k2])); oo.sub = 0; TB[q] = K.surface(xv / 4, zv / 4, oo, sl / (s / 4)); SB[q] = oo.sub; }
      if (H < lo) lo = H; const t = Math.max(H, WB[q]); if (t > hi) hi = t;
    }
    // placements touching this column
    const bx0 = X0 * s, bz0 = Z0 * s, bx1 = bx0 + 34 * s, bz1 = bz0 + 34 * s, list = [], seen = new Set();
    for (let pass = 0; pass < 2; pass++) { if (pass === 0 && lod > 4) continue; for (let a = Math.floor((bx0 - (pass ? 0 : 64)) / CELL); a <= Math.floor((bx1 + (pass ? 0 : 64)) / CELL); a++) for (let b = Math.floor((bz0 - (pass ? 0 : 64)) / CELL); b <= Math.floor((bz1 + (pass ? 0 : 64)) / CELL); b++) { const l = pass ? IDX.get(ck(a, b)) : natOf(a, b); if (l) for (const p of l) { if (seen.has(p)) continue; const o = K.boxOf(p); if (o[0] >= bx1 || o[0] + o[3] <= bx0 || o[2] >= bz1 || o[2] + o[5] <= bz0) continue; seen.add(p); list.push(p); const t = Math.ceil((o[1] + o[4]) / s); if (t > hi) hi = t; const u = Math.floor(o[1] / s); if (u < lo) lo = u; } } }
    if (edits) for (const e of edits) { if (e.y0 < lo + 2) lo = e.y0 + 2; if (e.y0 + e.ny > hi) hi = e.y0 + e.ny; }
    const y0 = Math.max(0, lo - 3), ny = Math.max(4, hi - y0 + 1), d = new Uint8Array(34 * 34 * (ny + 2)), P = 34 * 34;
    const ex = (x, y, z) => d[x + 34 * (z + 34 * y)];
    for (let q = 0; q < P; q++) {
      const H = HB[q], w = WB[q], top = TB[q], sub = SB[q] || (top === M.snow || top === M.rock || top === M.cliff || top === M.mossrock ? M.rock : top === M.basalt || top === M.ash || top === M.scoria || top === M.lava ? M.basalt : top === M.sand ? M.sand : M.dirt), deep = sub === M.basalt ? M.basalt : M.rock;
      const n = Math.min(ny + 2, H - y0 + 1), t1 = n - 1, t2 = n - 1 - Math.max(1, 6 >> lod); let i = q; for (let y = 0; y < n; y++, i += P) d[i] = y >= t1 ? top : y >= t2 ? sub : deep;
      if (w > H) { const liq = LB[q] ? M.lava : M.water, e = Math.min(ny + 2, w - y0 + 1); for (let y = Math.max(0, n); y < e; y++) d[q + P * y] = liq; }
    }
    for (const p of list) {
      const v0 = K.prefab(p.n, p.v), o = K.boxOf(p), v = v0.mip(lod), odd = p.r & 1, full = v0;
      const i0 = Math.max(0, Math.ceil((o[0] - half + .01) / s) - X0), i1 = Math.min(34, Math.ceil((o[0] + o[3] - half + .01) / s) - X0), k0 = Math.max(0, Math.ceil((o[2] - half + .01) / s) - Z0), k1 = Math.min(34, Math.ceil((o[2] + o[5] - half + .01) / s) - Z0), j0 = Math.max(0, Math.ceil((o[1] - half + .01) / s) - y0 + 1), j1 = Math.min(ny + 2, Math.ceil((o[1] + o[4] - half + .01) / s) - y0 + 1);
      for (let k = k0; k < k1; k++) for (let i = i0; i < i1; i++) {
        const a = Math.floor((X0 + i) * s + half - o[0]), c = Math.floor((Z0 + k) * s + half - o[2]); if (a < 0 || c < 0 || a >= o[3] || c >= o[5]) continue; K.turn(full, p.r, a, c, O); const mx = O[0] >> lod, mz = O[1] >> lod, col = mx + v.sx * mz, lay = v.sx * v.sz; let q = i + 34 * (k + 34 * j0);
        for (let j = j0; j < j1; j++, q += P) { const my = Math.floor((y0 + j - 1) * s + half - o[1]) >> lod; if (my < 0 || my >= v.sy) continue; let m = v.d[col + lay * my]; if (!m) continue; if (m === 255) { const cur = d[q]; if (cur !== M.water) d[q] = 0; continue; } if (odd) m = K.ROT90[m]; d[q] = m; }
      }
    }
    if (edits) for (const e of edits) { const n = e.n, ex0 = e.cx * n - cx * 32, ez0 = e.cz * n - cz * 32; for (let k = -1; k <= n; k++) for (let i = -1; i <= n; i++) { if (i < 0 || k < 0 || i >= n || k >= n) continue; const X = ex0 + i + 1, Z = ez0 + k + 1; if (X < 0 || Z < 0 || X > 33 || Z > 33) continue; for (let y = 0; y < ny + 2; y++) { const yy = y0 + y - 1 - e.y0; if (yy < 0) continue; d[X + 34 * (Z + 34 * y)] = yy < e.ny ? e.d[i + n * (k + n * yy)] : 0; } } }
    return { lod, cx, cz, y0, ny, d };
  };
}
