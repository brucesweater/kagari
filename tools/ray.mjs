// Small software ray caster for voxel volumes -> PNG. Good enough to judge shape and colour without a GPU.
import zlib from 'zlib'; import fs from 'fs'; import { K } from './load.mjs';
const crcT = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = b => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]), c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
export const png = (w, h, rgb, file) => { const raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) Buffer.from(rgb.buffer, rgb.byteOffset + y * w * 3, w * 3).copy(raw, y * (w * 3 + 1) + 1); const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2; fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))])); };
/* V: {d, sx, sy, sz} index x+sx*(z+sz*y). cam: {eye, at, fov} in cells. Writes into an rgb buffer region. */
export function render(V, cam, W, H, o = {}) {
  const { d, sx, sy, sz } = V, rgb = new Uint8Array(W * H * 3), M = K.MATS, v3 = K.v3;
  const f = v3.norm(v3.sub(cam.at, cam.eye)), r = v3.norm(v3.cross(f, [0, 1, 0])), u = v3.cross(r, f), th = Math.tan((cam.fov || 35) * Math.PI / 360);
  const sun = v3.norm(o.sun || [.55, .8, .45]), sky = o.sky || [188, 208, 222], night = !!o.night;
  const at = (x, y, z) => x < 0 || y < 0 || z < 0 || x >= sx || y >= sy || z >= sz ? 0 : d[x + sx * (z + sz * y)];
  const op = v => v !== 0 && v !== 255;
  const trace = (px, py, pz, dx, dy, dz, max) => {
    let t0 = 0, t1 = max; const E = [px, py, pz], D = [dx, dy, dz], S = [sx, sy, sz];
    for (let a = 0; a < 3; a++) { if (Math.abs(D[a]) < 1e-9) { if (E[a] < 0 || E[a] >= S[a]) return null; continue; } let A = (0 - E[a]) / D[a], B = (S[a] - E[a]) / D[a]; if (A > B) [A, B] = [B, A]; if (A > t0) t0 = A; if (B < t1) t1 = B; }
    if (t0 > t1) return null; t0 += 1e-4; let x = Math.floor(px + dx * t0), y = Math.floor(py + dy * t0), z = Math.floor(pz + dz * t0);
    const ix = dx > 0 ? 1 : -1, iy = dy > 0 ? 1 : -1, iz = dz > 0 ? 1 : -1, ex = Math.abs(1 / dx), ey = Math.abs(1 / dy), ez = Math.abs(1 / dz);
    let tx = ((dx > 0 ? x + 1 : x) - px) / dx, ty = ((dy > 0 ? y + 1 : y) - py) / dy, tz = ((dz > 0 ? z + 1 : z) - pz) / dz, n = -1, t = t0;
    if (!isFinite(tx)) tx = 1e9; if (!isFinite(ty)) ty = 1e9; if (!isFinite(tz)) tz = 1e9;
    for (let g = 0; g < 4000 && t <= t1; g++) { const v = at(x, y, z); if (op(v)) { if (n < 0) { const e = [Math.abs(px + dx * t - x), Math.abs(py + dy * t - y), Math.abs(pz + dz * t - z)]; n = dx * ix >= dy * iy && dx * ix >= dz * iz ? (ix > 0 ? 1 : 0) : dy * iy >= dz * iz ? (iy > 0 ? 3 : 2) : (iz > 0 ? 5 : 4); } return [v, x, y, z, n, t]; }
      if (tx <= ty && tx <= tz) { x += ix; t = tx; tx += ex; n = ix > 0 ? 1 : 0; } else if (ty <= tz) { y += iy; t = ty; ty += ey; n = iy > 0 ? 3 : 2; } else { z += iz; t = tz; tz += ez; n = iz > 0 ? 5 : 4; } }
    return null; };
  const NV = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const a = (i + .5 - W / 2) / H * 2 * th, b = (H / 2 - j - .5) / H * 2 * th; let dx = f[0] + r[0] * a + u[0] * b, dy = f[1] + r[1] * a + u[1] * b, dz = f[2] + r[2] * a + u[2] * b; const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l;
    const h = trace(cam.eye[0], cam.eye[1], cam.eye[2], dx, dy, dz, 1e5); let c;
    if (!h) { const q = K.sat(dy * 1.5 + .3); c = night ? [14 + 10 * (1 - q), 18 + 12 * (1 - q), 34 + 14 * (1 - q)] : [sky[0] - 60 * q, sky[1] - 40 * q, sky[2] - 8 * q]; }
    else { const [m, x, y, z, n, t] = h, mt = M[m], N = NV[n], hx = cam.eye[0] + dx * t, hy = cam.eye[1] + dy * t, hz = cam.eye[2] + dz * t, v = K.h3(x, y, z), q = v * .6 + .2 * K.h3(x >> 1, y, z >> 1, 3);
      let col = [0, 1, 2].map(k => mt.c[k] + (mt.c2[k] - mt.c[k]) * (q < .55 ? 0 : (q - .55) * 2.2)); const g = .93 + .14 * v; let ao = 0;
      const bx = x + N[0], by = y + N[1], bz = z + N[2]; for (const s of [-1, 1]) { if (N[0] === 0 && op(at(bx + s, by, bz))) ao++; if (N[1] === 0 && op(at(bx, by + s, bz))) ao++; if (N[2] === 0 && op(at(bx, by, bz + s))) ao++; }
      const nl = Math.max(0, N[0] * sun[0] + N[1] * sun[1] + N[2] * sun[2]); let sh = 0; if (nl > 0 && !night) { const s = trace(hx + N[0] * .02, hy + N[1] * .02, hz + N[2] * .02, sun[0], sun[1], sun[2], 1500); sh = s ? 0 : 1; }
      const amb = (night ? .16 : .42 + .16 * N[1]) * (1 - ao * .13), lit = amb + (night ? 0 : .95 * nl * sh), fog = o.fog ? 1 - Math.exp(-t / o.fog) : 0;
      c = col.map((w, k) => { let e = Math.pow(w, 2.2) * g * (lit * (k === 2 ? 1 + .1 * (1 - sh) : 1 + .06 * sh) + Math.min(1.6, mt.glow)); e = 1 - Math.exp(-e * 1.55); return 255 * Math.pow(e, 1 / 2.2); }); if (fog) c = c.map((w, k) => w + ((night ? [16, 20, 36] : sky)[k] - w) * fog); }
    const k = (i + W * j) * 3; rgb[k] = c[0]; rgb[k + 1] = c[1]; rgb[k + 2] = c[2];
  }
  return rgb;
}
export const orbit = (V, az, el, zoom = 1, fov = 32, at = null) => { const c = at || [V.sx / 2, V.sy * .45, V.sz / 2], R = Math.hypot(V.sx, V.sy, V.sz) / 2 / Math.tan(fov * Math.PI / 360) * .92 / zoom, a = az * Math.PI / 180, e = el * Math.PI / 180; return { eye: [c[0] + Math.sin(a) * Math.cos(e) * R, c[1] + Math.sin(e) * R, c[2] + Math.cos(a) * Math.cos(e) * R], at: c, fov }; };
