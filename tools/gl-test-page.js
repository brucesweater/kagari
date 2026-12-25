// page side of tools/gl-test.mjs: generates columns synchronously, fakes light volumes, renders, measures.
(async () => {
  const U = new URLSearchParams(location.search), num = s => s.split(',').map(Number);
  const [ax, az] = num(U.get('at') || '0,0'), R = +(U.get('r') || 300); const t0 = performance.now(); const info = window.INFO = {};
  try {
  K.initWorld();
  const G = K.gfx; G.init(document.getElementById('c')); G.quality(+(U.get('q') || 2)); G.env.time = +(U.get('time') || 17.5);
  if (U.get('scale')) { G.autoScale = false; G.setScale(+U.get('scale')); }
  const out = new K.MeshOut(1 << 16); let nq = 0, ncol = 0; const nodes = [];
  // nested rings of columns: level l covers |d| < RL[l], minus the area covered by finer levels
  const RL = [12, 40, 90, 180, 400, 900].map(v => Math.min(v, R * (v / 400) < v ? v : v)); const RX = [16, 48, 112, 224, 480, 1000];
  const ex = []; // finer covered squares in metres [x0,z0,x1,z1]
  for (let l = 0; l <= 5; l++) {
    const cm = 32 * (1 << l) / 4, rr = Math.min(RX[l], R); if (l > 0 && RX[l - 1] >= R) break;
    const c0x = Math.floor((ax - rr) / cm), c1x = Math.floor((ax + rr) / cm), c0z = Math.floor((az - rr) / cm), c1z = Math.floor((az + rr) / cm); const mine = [];
    for (let cz = c0z; cz <= c1z; cz++) for (let cx = c0x; cx <= c1x; cx++) {
      const x0 = cx * cm, z0 = cz * cm, x1 = x0 + cm, z1 = z0 + cm; if (ex.some(e => x0 >= e[0] && x1 <= e[2] && z0 >= e[1] && z1 <= e[3])) continue;
      const col = K.genColumn(l, cx, cz); out.reset(); K.meshGrid(col.d, 32, col.ny, 32, out, col.y0); const s = (1 << l) / 4;
      const node = { lod: l, cx, cz, y0: col.y0, ny: col.ny, min: [x0, col.y0 * s, z0], max: [x1, (col.y0 + col.ny) * s, z1], fade: 1, col };
      K.gfx.uploadColumn(node, { o: out.o.subarray(0, out.no), c: out.c.subarray(0, out.nc), no: out.no >> 3, nc: out.nc >> 3 }); nq += (out.no + out.nc) >> 3; ncol++; nodes.push(node); mine.push([x0, z0, x1, z1]);
    }
    // finer area for the next level = bounding square of this level's columns (aligned to the coarser grid below)
    const cm2 = cm * 2; ex.length = 0; ex.push([Math.ceil((ax - rr) / cm2) * cm2, Math.ceil((az - rr) / cm2) * cm2, Math.floor((ax + rr) / cm2) * cm2, Math.floor((az + rr) / cm2) * cm2]);
  }
  info.cols = ncol; info.quads = nq; info.genMs = Math.round(performance.now() - t0);
  // fake light: sky from ground height, lantern from light materials in level-0/1 columns
  const eye = U.get('eye') ? num(U.get('eye')) : [ax + 30, K.groundY(ax + 30, az + 30) + 14, az + 30]; const look = U.get('look') ? num(U.get('look')) : [ax, K.groundY(ax, az) + 3, az];
  if (!eye[1]) eye[1] = K.groundY(eye[0], eye[2]) + 1.7; if (!look[1]) look[1] = K.groundY(look[0], look[2]) + .5;
  const wx = Math.floor(eye[0]) - 64, wy = Math.floor(eye[1]) - 64, wz = Math.floor(eye[2]) - 64, L = new Uint8Array(128 * 128 * 128 * 2);
  const top = new Float32Array(128 * 128); for (let z = 0; z < 128; z++) for (let x = 0; x < 128; x++) top[x + z * 128] = K.groundY(wx + x + .5, wz + z + .5);
  for (const n of nodes) if (n.lod <= 1) { const c = n.col, s = (1 << n.lod) / 4, d = c.d; for (let y = 0; y < c.ny; y++) for (let k = 0; k < 32; k++) for (let i = 0; i < 32; i++) { const m = d[(i + 1) + 34 * ((k + 1) + 34 * (y + 1))]; if (!m || m === 255) continue; const X = Math.floor((n.cx * 32 + i) * s) - wx, Z = Math.floor((n.cz * 32 + k) * s) - wz; if (X < 0 || Z < 0 || X > 127 || Z > 127) continue; const yy = (c.y0 + y + 1) * s; if (!K.MATS[m].clear && yy > top[X + Z * 128]) top[X + Z * 128] = yy; } }
  const lights = []; for (const n of nodes) if (n.lod === 0) { const c = n.col, d = c.d; for (let y = 0; y < c.ny; y++) for (let k = 0; k < 32; k++) for (let i = 0; i < 32; i++) { const m = d[(i + 1) + 34 * ((k + 1) + 34 * (y + 1))]; if (m && m !== 255 && K.MATS[m] && K.MATS[m].light) lights.push([(n.cx * 32 + i) / 4 - wx, (c.y0 + y) / 4 - wy, (n.cz * 32 + k) / 4 - wz, K.MATS[m].light]); } }
  info.lights = lights.length;
  for (let z = 0; z < 128; z++) for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const h = top[x + z * 128], yy = wy + y, sky = yy >= h ? 255 : Math.max(0, 255 - (h - yy) * 90); const i = ((x + wx & 127) + 128 * ((y + wy & 127) + 128 * (z + wz & 127))) * 2; L[i] = sky; }
  const LG = new Float32Array(128 * 128 * 128); for (const l of lights.slice(0, 4000)) { const r = l[3] * .5; for (let z = Math.max(0, Math.floor(l[2] - r)); z <= Math.min(127, l[2] + r); z++) for (let y = Math.max(0, Math.floor(l[1] - r)); y <= Math.min(127, l[1] + r); y++) for (let x = Math.max(0, Math.floor(l[0] - r)); x <= Math.min(127, l[0] + r); x++) { const d = Math.hypot(x + .5 - l[0], y + .5 - l[1], z + .5 - l[2]); if (d < r) { const i = x + 128 * (y + 128 * z); LG[i] = Math.max(LG[i], 1 - d / r); } } }
  for (let z = 0; z < 128; z++) for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const v = LG[x + 128 * (y + 128 * z)]; if (v) L[((x + wx & 127) + 128 * ((y + wy & 127) + 128 * (z + wz & 127))) * 2 + 1] = v * 255; }
  G.lightWindow(0, wx, wy, wz); G.lightUpload(0, 0, 0, 0, 128, 128, 128, L);
  if (!eye[1]) eye[1] = K.groundY(eye[0], eye[2]) + 1.7; if (!look[1]) look[1] = K.groundY(look[0], look[2]) + .5;
  const dx = look[0] - eye[0], dy = look[1] - eye[1], dz = look[2] - eye[2]; const cam = { p: eye, yaw: Math.atan2(dx, dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), fov: 1.0 };
  if (U.get('fx')) { const g = [look[0], K.groundY(look[0], look[2]), look[2]]; K.fx.puff('smoke', g[0] + 3, g[1] + 1, g[2], { n: 60, spread: 1 }); K.fx.puff('fire', g[0] + 3, g[1] + .5, g[2], { n: 80, spread: .5 }); K.fx.puff('spark', g[0], g[1] + 2, g[2], { n: 80, speed: 6 }); K.fx.puff('dust', g[0] - 3, g[1] + .5, g[2], { n: 40, spread: 1.5 });
    const cs = []; for (let i = 0; i < 300; i++) cs.push({ p: [g[0] + Math.random() * 4 - 2, g[1] + 3 + Math.random() * 3, g[2] + Math.random() * 4 - 2], v: [Math.random() * 4 - 2, Math.random() * 5, Math.random() * 4 - 2], m: K.M.plaster + (i % 3), s: .25 });
    K.fx.cubes(cs); }
  const frames = +(U.get('frames') || 6);
  const step = () => { if (U.get('fx')) { K.fx.update(1 / 60); if (U.get('fx')) { const g = [look[0], K.groundY(look[0], look[2]), look[2]]; G.ribbon([[g[0] - 4, g[1] + 6, g[2], .3], [g[0] - 2, g[1] + 4, g[2] + 1, .3], [g[0], g[1] + 1, g[2], .3]], [.6, .7, 1, 1], { kind: 'electric' }); G.light(g[0] + 3, g[1] + 1.5, g[2], 3, 1.5, .5, 10); G.shape('sphere', new Float32Array([2,0,0,0, 0,2,0,0, 0,0,2,0, g[0]-6,g[1]+2,g[2]+2,1]), [.5,.8,1,.6], { kind: 'shield' }); } } G.render(cam, 1 / 60); };
  for (let i = 0; i < frames; i++) { if (U.get('fx')) for (let j = 0; j < 10; j++) K.fx.update(1 / 60); step(); await new Promise(r => requestAnimationFrame(r)); }
  if (U.get('perf')) { const gl = G.gl; const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const n = 30; const a = performance.now(); let cpu = 0; for (let i = 0; i < n; i++) { const c0 = performance.now(); G.render(cam, 1 / 60); cpu += performance.now() - c0; } gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); info.msPerFrame = +((performance.now() - a) / n).toFixed(2); info.cpuMs = +(cpu / n).toFixed(2);
    for (let i = 0; i < 8; i++) { G.render(cam, 1 / 60); await new Promise(r => requestAnimationFrame(r)); } info.gpuTimer = +G.stats.gpu.toFixed(2); }
  Object.assign(info, { draws: G.stats.draws, scale: G.stats.scale, tris: G.stats.tris, totalMs: Math.round(performance.now() - t0), err: G.gl.getError() });
  } catch (e) { info.error = String(e.stack || e); }
  window.DONE = 1;
})();
