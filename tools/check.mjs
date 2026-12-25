// node tools/check.mjs <prefab name or prefix>   rules every building must pass
import { K } from './load.mjs';
const pre = process.argv[2] || ''; let bad = 0;
for (const n in K.DEFS) { if (!n.startsWith(pre)) continue; for (let vr = 0; vr < K.DEFS[n].variants; vr++) {
  const t = performance.now(), v = K.prefab(n, vr), ms = performance.now() - t, { sx, sy, sz, d } = v, msg = [], lay = sx * sz, solid = m => m && m !== 255;
  // every solid cell must reach the ground (the cells at or below ay-1, or the lowest layer) through touching cells, else it will drop when anything near it breaks
  const seen = new Uint8Array(d.length), q = new Int32Array(d.length); let h = 0, e = 0, base = Math.max(1, v.ay); for (let i = 0; i < lay * base; i++) if (solid(d[i])) { seen[i] = 1; q[e++] = i; }
  while (h < e) { const i = q[h++], x = i % sx, z = ((i / sx) | 0) % sz, y = (i / lay) | 0; const t = (j, ok) => { if (ok && !seen[j] && solid(d[j])) { seen[j] = 1; q[e++] = j; } }; t(i - 1, x > 0); t(i + 1, x < sx - 1); t(i - sx, z > 0); t(i + sx, z < sz - 1); t(i - lay, y > 0); t(i + lay, y < sy - 1); }
  let tot = 0, fl = 0, first = null, light = 0; const mats = new Set(); for (let i = 0; i < d.length; i++) if (solid(d[i])) { tot++; mats.add(d[i]); if (!K.MATS[d[i]]) { msg.push('bad material id ' + d[i]); break; } if (!seen[i]) { fl++; first ||= [i % sx, (i / lay) | 0, ((i / sx) | 0) % sz]; } }
  if (fl) msg.push(`${fl} floating cells (first at ${first})`); light = v.lights().length; if (light > 60) msg.push('many light clusters: ' + light); if (ms > 450) msg.push('slow build ' + ms.toFixed(0) + ' ms'); if (!tot) msg.push('empty');
  if (msg.length) bad++; console.log((msg.length ? 'FIX  ' : 'ok   ') + `${n}#${vr}`.padEnd(30), `${sx}x${sy}x${sz}`.padEnd(13), 'solid', String(tot).padEnd(8), 'lights', String(light).padEnd(4), 'mats', String(mats.size).padEnd(3), ms.toFixed(0) + 'ms', msg.join('; ')); } }
console.log(bad ? bad + ' need fixing' : 'all good');
