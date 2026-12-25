'use strict';
/* KAGARI core: constants, maths, noise, events, materials.
   Runs unchanged in the page, in the worker and in Node (tools/). No DOM here. */
var K = globalThis.K = globalThis.K || {};
K.VPM = 4;            // voxels per metre
K.VS = 0.25;          // voxel size in metres
K.CS = 32;            // chunk edge in cells
K.SEED = 7719;
K.IS_PAGE = typeof document !== 'undefined';
K.IS_WORKER = !K.IS_PAGE && typeof WorkerGlobalScope !== 'undefined';

// ---------- scalar helpers ----------
K.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
K.sat = v => v < 0 ? 0 : v > 1 ? 1 : v;
K.lerp = (a, b, t) => a + (b - a) * t;
K.smooth = (a, b, x) => { const t = K.sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
K.damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
K.angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

// ---------- hashes and random ----------
K.h2 = (x, z, s = 0) => {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(z | 0, 0x165667b1) ^ Math.imul((s | 0) + 1, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
K.h3 = (x, y, z, s = 0) => {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x5bd1e995) ^ Math.imul(z | 0, 0x165667b1) ^ Math.imul((s | 0) + 1, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
K.rng = seed => {
  let a = (Math.imul((seed | 0) + 0x51ed27, 0x9e3779b1)) >>> 0;
  const f = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.int = (lo, hi) => lo + Math.floor(f() * (hi - lo + 1));      // inclusive
  f.range = (lo, hi) => lo + (hi - lo) * f();
  f.pick = arr => arr[Math.floor(f() * arr.length)];
  f.chance = p => f() < p;
  return f;
};

// ---------- gradient noise ----------
{
  const r = K.rng(90210), P = new Uint8Array(512), GX = new Float32Array(256), GZ = new Float32Array(256);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) P[i] = p[i & 255];
  for (let i = 0; i < 256; i++) { const a = i / 256 * Math.PI * 2; GX[i] = Math.cos(a); GZ[i] = Math.sin(a); }
  K.noise2 = (x, z) => {                       // about -1..1
    const xi = Math.floor(x), zi = Math.floor(z), fx = x - xi, fz = z - zi, X = xi & 255, Z = zi & 255;
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
    const a = P[X] + Z, b = P[X + 1] + Z, g0 = P[a], g1 = P[b], g2 = P[a + 1], g3 = P[b + 1];
    const n0 = GX[g0] * fx + GZ[g0] * fz, n1 = GX[g1] * (fx - 1) + GZ[g1] * fz;
    const n2 = GX[g2] * fx + GZ[g2] * (fz - 1), n3 = GX[g3] * (fx - 1) + GZ[g3] * (fz - 1);
    const t0 = n0 + (n1 - n0) * u, t1 = n2 + (n3 - n2) * u;
    return (t0 + (t1 - t0) * v) * 1.5;
  };
  const E = [1,1,0,-1,1,0,1,-1,0,-1,-1,0,1,0,1,-1,0,1,1,0,-1,-1,0,-1,0,1,1,0,-1,1,0,1,-1,0,-1,-1,1,1,0,-1,1,0,0,-1,1,0,-1,-1];
  const g = (h, x, y, z) => { const i = (h & 15) * 3; return E[i] * x + E[i + 1] * y + E[i + 2] * z; };
  K.noise3 = (x, y, z) => {                    // about -1..1
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), fx = x - xi, fy = y - yi, fz = z - zi;
    const X = xi & 255, Y = yi & 255, Z = zi & 255;
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10), w = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
    const A = P[X] + Y, AA = P[A] + Z, AB = P[A + 1] + Z, B = P[X + 1] + Y, BA = P[B] + Z, BB = P[B + 1] + Z;
    const L = (a, b, t) => a + (b - a) * t;
    return L(L(L(g(P[AA], fx, fy, fz), g(P[BA], fx - 1, fy, fz), u), L(g(P[AB], fx, fy - 1, fz), g(P[BB], fx - 1, fy - 1, fz), u), v),
             L(L(g(P[AA + 1], fx, fy, fz - 1), g(P[BA + 1], fx - 1, fy, fz - 1), u), L(g(P[AB + 1], fx, fy - 1, fz - 1), g(P[BB + 1], fx - 1, fy - 1, fz - 1), u), v), w);
  };
  K.fbm2 = (x, z, oct = 4, s = 0) => { let a = 0.5, f = 0; x += s * 37.17; z -= s * 19.73; for (let i = 0; i < oct; i++) { f += a * K.noise2(x, z); x = x * 2.03 + 11.3; z = z * 2.03 - 7.9; a *= 0.5; } return f; };
  K.ridge2 = (x, z, oct = 4, s = 0) => { let a = 0.5, f = 0; x += s * 37.17; z -= s * 19.73; for (let i = 0; i < oct; i++) { const n = 1 - Math.abs(K.noise2(x, z)); f += a * n * n; x = x * 2.07 + 5.1; z = z * 2.07 - 3.3; a *= 0.5; } return f; };
}

// ---------- vectors, matrices (column-major), quaternions [x,y,z,w] ----------
K.v3 = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s], mad: (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len: a => Math.hypot(a[0], a[1], a[2]),
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  dist: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
};
K.m4 = {
  ident: (o = new Float32Array(16)) => { o.fill(0); o[0] = o[5] = o[10] = o[15] = 1; return o; },
  mul: (a, b, o = new Float32Array(16)) => {
    for (let c = 0; c < 4; c++) { const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
      for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b0 + a[4 + r] * b1 + a[8 + r] * b2 + a[12 + r] * b3; } return o; },
  persp: (fovY, asp, n, f, o = new Float32Array(16)) => { const t = 1 / Math.tan(fovY / 2); o.fill(0); o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o; },
  ortho: (l, r, b, t, n, f, o = new Float32Array(16)) => { o.fill(0); o[0] = 2 / (r - l); o[5] = 2 / (t - b); o[10] = -2 / (f - n); o[12] = -(r + l) / (r - l); o[13] = -(t + b) / (t - b); o[14] = -(f + n) / (f - n); o[15] = 1; return o; },
  look: (e, c, up = [0, 1, 0], o = new Float32Array(16)) => {
    const z = K.v3.norm(K.v3.sub(e, c)), x = K.v3.norm(K.v3.cross(up, z)), y = K.v3.cross(z, x);
    o[0] = x[0]; o[1] = y[0]; o[2] = z[0]; o[3] = 0; o[4] = x[1]; o[5] = y[1]; o[6] = z[1]; o[7] = 0; o[8] = x[2]; o[9] = y[2]; o[10] = z[2]; o[11] = 0;
    o[12] = -K.v3.dot(x, e); o[13] = -K.v3.dot(y, e); o[14] = -K.v3.dot(z, e); o[15] = 1; return o; },
  inv: (m, o = new Float32Array(16)) => {
    const [a00,a01,a02,a03,a10,a11,a12,a13,a20,a21,a22,a23,a30,a31,a32,a33] = m;
    const b00=a00*a11-a01*a10,b01=a00*a12-a02*a10,b02=a00*a13-a03*a10,b03=a01*a12-a02*a11,b04=a01*a13-a03*a11,b05=a02*a13-a03*a12;
    const b06=a20*a31-a21*a30,b07=a20*a32-a22*a30,b08=a20*a33-a23*a30,b09=a21*a32-a22*a31,b10=a21*a33-a23*a31,b11=a22*a33-a23*a32;
    let d=b00*b11-b01*b10+b02*b09+b03*b08-b04*b07+b05*b06; d = d ? 1 / d : 0;
    o[0]=(a11*b11-a12*b10+a13*b09)*d;o[1]=(a02*b10-a01*b11-a03*b09)*d;o[2]=(a31*b05-a32*b04+a33*b03)*d;o[3]=(a22*b04-a21*b05-a23*b03)*d;
    o[4]=(a12*b08-a10*b11-a13*b07)*d;o[5]=(a00*b11-a02*b08+a03*b07)*d;o[6]=(a32*b02-a30*b05-a33*b01)*d;o[7]=(a20*b05-a22*b02+a23*b01)*d;
    o[8]=(a10*b10-a11*b08+a13*b06)*d;o[9]=(a01*b08-a00*b10-a03*b06)*d;o[10]=(a30*b04-a31*b02+a33*b00)*d;o[11]=(a21*b02-a20*b04-a23*b00)*d;
    o[12]=(a11*b07-a10*b09-a12*b06)*d;o[13]=(a00*b09-a01*b07+a02*b06)*d;o[14]=(a31*b01-a30*b03-a32*b00)*d;o[15]=(a20*b03-a21*b01+a22*b00)*d; return o; },
  /* translation t, quaternion q, uniform scale s */
  trs: (t, q, s = 1, o = new Float32Array(16)) => {
    const [x, y, z, w] = q, x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2;
    o[0] = (1 - yy - zz) * s; o[1] = (xy + wz) * s; o[2] = (xz - wy) * s; o[3] = 0; o[4] = (xy - wz) * s; o[5] = (1 - xx - zz) * s; o[6] = (yz + wx) * s; o[7] = 0;
    o[8] = (xz + wy) * s; o[9] = (yz - wx) * s; o[10] = (1 - xx - yy) * s; o[11] = 0; o[12] = t[0]; o[13] = t[1]; o[14] = t[2]; o[15] = 1; return o; },
  point: (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]],
  dir: (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2], m[1] * p[0] + m[5] * p[1] + m[9] * p[2], m[2] * p[0] + m[6] * p[1] + m[10] * p[2]]
};
K.q4 = {
  ident: () => [0, 0, 0, 1],
  axis: (a, r) => { const s = Math.sin(r / 2), l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l * s, a[1] / l * s, a[2] / l * s, Math.cos(r / 2)]; },
  mul: (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]],
  norm: q => { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; },
  conj: q => [-q[0], -q[1], -q[2], q[3]],
  rot: (q, v) => { const [x, y, z, w] = q, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]); return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]; },
  euler: (x, y, z) => K.q4.mul(K.q4.mul(K.q4.axis([0, 1, 0], y), K.q4.axis([1, 0, 0], x)), K.q4.axis([0, 0, 1], z)),   // yaw(y) then pitch(x) then roll(z)
  slerp: (a, b, t) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = 1; if (d < 0) { d = -d; s = -1; } let k0 = 1 - t, k1 = t * s; if (d < 0.9995) { const o = Math.acos(d), so = Math.sin(o); k0 = Math.sin((1 - t) * o) / so; k1 = Math.sin(t * o) / so * s; } return K.q4.norm([a[0] * k0 + b[0] * k1, a[1] * k0 + b[1] * k1, a[2] * k0 + b[2] * k1, a[3] * k0 + b[3] * k1]); }
};

// ---------- events ----------
{ const L = {};
  K.on = (n, f) => { (L[n] = L[n] || []).push(f); return () => { L[n] = L[n].filter(g => g !== f); }; };
  K.emit = (n, d) => { const a = L[n]; if (a) for (const f of a.slice()) { try { f(d); } catch (e) { K.err && K.err(n, e); } } };
}

// ---------- materials ----------
/* pattern numbers are shared with the fragment shader (22-render.js) */
K.PAT = { plain: 0, plankH: 1, plankV: 2, beam: 3, plaster: 4, ishigaki: 5, ashlar: 6, tile: 7, thatch: 8, grass: 9, dirt: 10, sand: 11, leaf: 12, shoji: 13, cloth: 14, metal: 15, gold: 16, lacquer: 17, lava: 18, ice: 19, cliff: 20, tatami: 21, bark: 22, bamboo: 23, glass: 24, snow: 25, cobble: 26, ember: 27, flame: 28, water: 29, skin: 30, hair: 31, rake: 32, shingle: 33, fall: 34, crop: 35 };
K.MATS = [null];                 // index = material id (Uint8). 0 = empty.
K.M = {};                        // name -> id
K.ROT90 = new Uint8Array(256); for (let i = 0; i < 256; i++) K.ROT90[i] = i;
K.AIR = 255;                     // inside a prefab: "force this cell empty" (0 = leave the world as it is)
const _hex = h => { h = h.replace('#', ''); return [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255]; };
/* K.defMat('name', {c:'#main', c2:'#second colour mixed in by the pattern', pat:'plankH', rough:0..1, spec:0..1, glow:0..4 (self light),
     light:0..15 (lights its surroundings), hard:0.5..10 (power needed to break it), burn:0..1, snd:'wood|stone|glass|earth|leaf|water|metal|cloth',
     mass: tonnes per m3, clear:true (see-through), liquid:true, to:'material it turns to when it lands as rubble', axis:0|1}) */
K.defMat = (name, o) => {
  if (K.M[name] !== undefined) return K.M[name];
  const id = K.MATS.length; if (id >= 250) throw new Error('too many materials at ' + name);
  const c = _hex(o.c || '#888888'), c2 = _hex(o.c2 || o.c || '#888888');
  K.MATS.push({ id, name, c, c2, pat: K.PAT[o.pat || 'plain'] || 0, rough: o.rough ?? 0.85, spec: o.spec ?? 0.2, glow: o.glow || 0, light: o.light || 0, hard: o.hard ?? 2, burn: o.burn || 0, snd: o.snd || 'stone', mass: o.mass ?? 1.5, clear: !!o.clear, liquid: !!o.liquid, to: o.to || null, axis: o.axis || 0 });
  K.M[name] = id; return id;
};
/* a pair that swaps when a prefab is turned by 90 degrees: name (slope runs along z) and nameX (slope runs along x) */
K.defPair = (name, o) => { const a = K.defMat(name, { ...o, axis: 0 }), b = K.defMat(name + 'X', { ...o, axis: 1 }); K.ROT90[a] = b; K.ROT90[b] = a; return a; };
{ const D = K.defMat, P = K.defPair;
  // earth
  D('grass', { c: '#5d7d38', c2: '#7f9a48', pat: 'grass', hard: .8, snd: 'earth', mass: 1.4, to: 'dirt' });
  D('grassD', { c: '#45663a', c2: '#5f7f45', pat: 'grass', hard: .8, snd: 'earth', mass: 1.4, to: 'dirt' });
  D('grassDry', { c: '#9a8f4e', c2: '#b5a763', pat: 'grass', hard: .8, snd: 'earth', mass: 1.4, to: 'dirt' });
  D('moss', { c: '#4f6b2c', c2: '#6f8a38', pat: 'grass', hard: .8, snd: 'earth', mass: 1.3, to: 'dirt' });
  D('forest', { c: '#5a4a32', c2: '#6d6a3a', pat: 'dirt', hard: .8, snd: 'earth', mass: 1.4 });
  D('dirt', { c: '#6b4f36', c2: '#7f6145', pat: 'dirt', hard: 1, snd: 'earth', mass: 1.6 });
  D('path', { c: '#a08862', c2: '#b59c74', pat: 'dirt', hard: 1.2, snd: 'earth', mass: 1.7 });
  D('mud', { c: '#4b3a2b', c2: '#5c4936', pat: 'dirt', rough: .45, spec: .4, hard: .8, snd: 'earth', mass: 1.7 });
  D('clay', { c: '#a9613d', c2: '#bd7650', pat: 'dirt', hard: 1.2, snd: 'earth', mass: 1.8 });
  D('sand', { c: '#d9c596', c2: '#e6d6ad', pat: 'sand', hard: .6, snd: 'earth', mass: 1.6 });
  D('gravel', { c: '#8f8a80', c2: '#a9a398', pat: 'cobble', hard: .9, snd: 'stone', mass: 1.8 });
  D('rake', { c: '#dcd8cc', c2: '#c9c4b5', pat: 'rake', hard: .7, snd: 'stone', mass: 1.7 });
  D('rock', { c: '#7d7a73', c2: '#948f85', pat: 'cliff', hard: 4, snd: 'stone', mass: 2.6, to: 'gravel' });
  D('basalt', { c: '#3d3a3c', c2: '#54504f', pat: 'cliff', hard: 5, snd: 'stone', mass: 2.9, to: 'gravel' });
  D('cliff', { c: '#8b8276', c2: '#a39a8c', pat: 'cliff', hard: 4, snd: 'stone', mass: 2.6, to: 'gravel' });
  D('mossrock', { c: '#6d7558', c2: '#8a8f72', pat: 'cliff', hard: 4, snd: 'stone', mass: 2.5, to: 'gravel' });
  D('ash', { c: '#4a4645', c2: '#5e5957', pat: 'sand', hard: .7, snd: 'earth', mass: 1.1 });
  D('scoria', { c: '#6b3a2e', c2: '#82493a', pat: 'cliff', hard: 2, snd: 'stone', mass: 1.4, to: 'ash' });
  D('snow', { c: '#eef3f7', c2: '#dfe9f2', pat: 'snow', hard: .4, snd: 'earth', mass: .4 });
  // masonry
  D('ishigaki', { c: '#86827a', c2: '#a7a196', pat: 'ishigaki', hard: 5, snd: 'stone', mass: 2.6, to: 'gravel' });
  D('ishiD', { c: '#5f5d5a', c2: '#7c7973', pat: 'ishigaki', hard: 5, snd: 'stone', mass: 2.6, to: 'gravel' });
  D('granite', { c: '#b3aea4', c2: '#c6c1b6', pat: 'ashlar', hard: 5, snd: 'stone', mass: 2.6, to: 'gravel' });
  D('graniteD', { c: '#77746e', c2: '#8d8981', pat: 'ashlar', hard: 5, snd: 'stone', mass: 2.6, to: 'gravel' });
  D('cobble', { c: '#8d877c', c2: '#a49d90', pat: 'cobble', hard: 4, snd: 'stone', mass: 2.4, to: 'gravel' });
  D('flag', { c: '#9b968b', c2: '#b0aa9e', pat: 'ashlar', hard: 4, snd: 'stone', mass: 2.4, to: 'gravel' });
  // timber
  D('cedar', { c: '#8a5a38', c2: '#a06d47', pat: 'plankH', hard: 2, burn: .7, snd: 'wood', mass: .5 });
  D('cedarV', { c: '#845537', c2: '#9a6844', pat: 'plankV', hard: 2, burn: .7, snd: 'wood', mass: .5 });
  D('cedarD', { c: '#4e3424', c2: '#61432f', pat: 'plankV', hard: 2, burn: .7, snd: 'wood', mass: .55 });
  D('yakisugi', { c: '#26221f', c2: '#35302b', pat: 'plankV', rough: .6, hard: 2, burn: .4, snd: 'wood', mass: .5 });
  D('beam', { c: '#553a27', c2: '#694a33', pat: 'beam', hard: 3, burn: .55, snd: 'wood', mass: .65 });
  D('beamL', { c: '#a9794c', c2: '#bd8d5e', pat: 'beam', hard: 3, burn: .55, snd: 'wood', mass: .6 });
  D('hinoki', { c: '#cfa46d', c2: '#dcb783', pat: 'plankH', hard: 2, burn: .7, snd: 'wood', mass: .45 });
  D('floor', { c: '#a67b4e', c2: '#b88d5e', pat: 'plankH', rough: .45, spec: .4, hard: 2, burn: .7, snd: 'wood', mass: .5 });
  D('lacquer', { c: '#b8321f', c2: '#cf4329', pat: 'lacquer', rough: .35, spec: .5, hard: 2.4, burn: .6, snd: 'wood', mass: .55 });
  D('lacquerB', { c: '#1b1816', c2: '#2a2522', pat: 'lacquer', rough: .25, spec: .6, hard: 2.4, burn: .6, snd: 'wood', mass: .55 });
  D('lattice', { c: '#5b3d28', c2: '#2b1c12', pat: 'shoji', hard: 1, burn: .8, snd: 'wood', mass: .3 });
  D('bark', { c: '#6a4a35', c2: '#4d3526', pat: 'bark', hard: 3, burn: .4, snd: 'wood', mass: .7 });
  D('barkD', { c: '#4a382c', c2: '#33261e', pat: 'bark', hard: 3, burn: .4, snd: 'wood', mass: .7 });
  D('barkP', { c: '#8a5b43', c2: '#6a4130', pat: 'bark', hard: 3, burn: .4, snd: 'wood', mass: .7 });
  // roofs
  P('kawara', { c: '#4d5358', c2: '#6a7177', pat: 'tile', rough: .5, spec: .4, hard: 2, snd: 'stone', mass: 1.2 });
  P('kawaraD', { c: '#2c2f34', c2: '#43474d', pat: 'tile', rough: .45, spec: .45, hard: 2, snd: 'stone', mass: 1.2 });
  P('kawaraR', { c: '#8f3f2a', c2: '#a9543a', pat: 'tile', rough: .5, spec: .4, hard: 2, snd: 'stone', mass: 1.2 });
  P('copper', { c: '#5f9484', c2: '#7bb09d', pat: 'tile', rough: .5, spec: .4, hard: 3, snd: 'metal', mass: 2 });
  P('shingle', { c: '#6d5746', c2: '#806a57', pat: 'shingle', hard: 1.6, burn: .8, snd: 'wood', mass: .5 });
  P('thatch', { c: '#a98d55', c2: '#8a7040', pat: 'thatch', hard: 1, burn: 1, snd: 'cloth', mass: .3 });
  P('thatchD', { c: '#776447', c2: '#5f4f37', pat: 'thatch', hard: 1, burn: 1, snd: 'cloth', mass: .3 });
  D('ridge', { c: '#3d4247', c2: '#565c62', pat: 'plain', rough: .5, spec: .4, hard: 2.4, snd: 'stone', mass: 1.4 });
  // walls and rooms
  D('plaster', { c: '#ece5d6', c2: '#dfd6c3', pat: 'plaster', hard: 1.4, snd: 'stone', mass: 1 });
  D('plasterO', { c: '#c79a5d', c2: '#b88a4e', pat: 'plaster', hard: 1.4, snd: 'stone', mass: 1 });
  D('mudwall', { c: '#b59a75', c2: '#a48a66', pat: 'plaster', hard: 1.2, snd: 'earth', mass: 1.1 });
  D('shoji', { c: '#f3ead6', c2: '#6b4a30', pat: 'shoji', hard: .4, burn: 1, snd: 'cloth', mass: .1 });
  D('shojiL', { c: '#ffe3ad', c2: '#6b4a30', pat: 'shoji', glow: 1.1, light: 7, hard: .4, burn: 1, snd: 'cloth', mass: .1 });
  D('glass', { c: '#bfe6df', c2: '#e8fff9', pat: 'glass', rough: .05, spec: 1, hard: .5, snd: 'glass', mass: 1.2, clear: true });
  D('amber', { c: '#ffab4a', c2: '#ffd791', pat: 'glass', rough: .05, spec: 1, glow: .7, light: 6, hard: .6, snd: 'glass', mass: 1.2, clear: true });
  D('tatami', { c: '#b9b06e', c2: '#a59c5c', pat: 'tatami', hard: .8, burn: .9, snd: 'cloth', mass: .3 });
  D('charcoal', { c: '#1f1c1b', c2: '#302b29', pat: 'ember', hard: 1, snd: 'wood', mass: .4 });
  D('ember', { c: '#3a1d14', c2: '#ff6a1f', pat: 'ember', glow: 1.6, light: 9, hard: 1, snd: 'wood', mass: .4, to: 'charcoal' });
  // cloth
  D('indigo', { c: '#2b3f66', c2: '#3a5180', pat: 'cloth', hard: .3, burn: 1, snd: 'cloth', mass: .1 });
  D('crimson', { c: '#a12a2a', c2: '#b93b35', pat: 'cloth', hard: .3, burn: 1, snd: 'cloth', mass: .1 });
  D('linen', { c: '#e9e1cf', c2: '#d9cfb9', pat: 'cloth', hard: .3, burn: 1, snd: 'cloth', mass: .1 });
  D('persimmon', { c: '#d9722b', c2: '#e5873d', pat: 'cloth', hard: .3, burn: 1, snd: 'cloth', mass: .1 });
  D('pinecloth', { c: '#3e6b50', c2: '#4e7f60', pat: 'cloth', hard: .3, burn: 1, snd: 'cloth', mass: .1 });
  D('rope', { c: '#c9ac74', c2: '#b09259', pat: 'cloth', hard: .6, burn: 1, snd: 'cloth', mass: .2 });
  // metal
  D('iron', { c: '#4b4d50', c2: '#5d6064', pat: 'metal', rough: .4, spec: .7, hard: 7, snd: 'metal', mass: 7 });
  D('rust', { c: '#7a4a33', c2: '#93593b', pat: 'metal', rough: .8, hard: 6, snd: 'metal', mass: 7 });
  D('bronze', { c: '#7d6a3c', c2: '#5f8a74', pat: 'metal', rough: .35, spec: .8, hard: 7, snd: 'metal', mass: 8 });
  D('gold', { c: '#e2b13c', c2: '#ffdc7a', pat: 'gold', rough: .2, spec: 1, hard: 5, snd: 'metal', mass: 10 });
  D('goldseam', { c: '#ffc94d', c2: '#fff0b0', pat: 'gold', rough: .15, spec: 1, glow: .9, light: 3, hard: 4, snd: 'metal', mass: 2 });
  // light
  D('lanternW', { c: '#ffe9bd', c2: '#ffd08a', pat: 'flame', glow: 2.2, light: 12, hard: .3, burn: 1, snd: 'cloth', mass: .1 });
  D('lanternR', { c: '#ff6a3c', c2: '#ffb25e', pat: 'flame', glow: 2, light: 10, hard: .3, burn: 1, snd: 'cloth', mass: .1 });
  D('fire', { c: '#ff9a2e', c2: '#ffe27a', pat: 'flame', glow: 4, light: 15, hard: .2, snd: 'cloth', mass: 0, clear: false });
  D('lava', { c: '#3a0f08', c2: '#ff5a14', pat: 'lava', glow: 3, light: 14, hard: 9, snd: 'earth', mass: 2.6, liquid: true });
  // plants
  D('leafC', { c: '#3c5a35', c2: '#4f7041', pat: 'leaf', hard: .4, burn: .9, snd: 'leaf', mass: .1 });
  D('leafG', { c: '#55782f', c2: '#76983f', pat: 'leaf', hard: .4, burn: .9, snd: 'leaf', mass: .1 });
  D('leafL', { c: '#86a33f', c2: '#a8bf57', pat: 'leaf', hard: .4, burn: .9, snd: 'leaf', mass: .1 });
  D('leafP', { c: '#3a5f43', c2: '#527a54', pat: 'leaf', hard: .4, burn: .9, snd: 'leaf', mass: .1 });
  D('maple', { c: '#b23a22', c2: '#d75a2c', pat: 'leaf', hard: .4, burn: .9, snd: 'leaf', mass: .1 });
  D('mapleO', { c: '#d6752a', c2: '#eb9a3a', pat: 'leaf', hard: .4, burn: .9, snd: 'leaf', mass: .1 });
  D('ginkgo', { c: '#dcae2c', c2: '#f2cc4e', pat: 'leaf', hard: .4, burn: .9, snd: 'leaf', mass: .1 });
  D('sakura', { c: '#eeb5c4', c2: '#fbdde4', pat: 'leaf', hard: .4, burn: .9, snd: 'leaf', mass: .1 });
  D('bamboo', { c: '#7e9a45', c2: '#5f7c33', pat: 'bamboo', rough: .45, spec: .4, hard: 1.6, burn: .6, snd: 'wood', mass: .4 });
  D('bambooL', { c: '#8fae4f', c2: '#a9c468', pat: 'leaf', hard: .4, burn: .9, snd: 'leaf', mass: .1 });
  D('rice', { c: '#7fae3d', c2: '#a2c956', pat: 'grass', hard: .3, burn: .6, snd: 'leaf', mass: .1 });
  D('riceG', { c: '#cfae49', c2: '#e4c765', pat: 'grass', hard: .3, burn: .9, snd: 'leaf', mass: .1 });
  // liquids and ice
  D('water', { c: '#2f6f78', c2: '#8fd0cf', pat: 'water', rough: .05, spec: 1, hard: 99, snd: 'water', mass: 1, clear: true, liquid: true });
  D('spring', { c: '#79bdb6', c2: '#d3f1e6', pat: 'water', rough: .05, spec: 1, hard: 99, snd: 'water', mass: 1, clear: true, liquid: true });
  D('fall', { c: '#cfe9ec', c2: '#ffffff', pat: 'fall', rough: .2, spec: .8, hard: 99, snd: 'water', mass: 1, liquid: true });
  D('ice', { c: '#a9d8ea', c2: '#e3f7ff', pat: 'ice', rough: .08, spec: 1, hard: 1.2, snd: 'glass', mass: .9, clear: false });
}
