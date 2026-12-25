// Build and look at YOUR files against the frozen, working copy of everybody else's (base/).
// node tools/try.mjs <tag> <own1.js,own2.js> [any tools/shot.mjs options]   -> builds dist/try-<tag>.html, then runs tools/shot.mjs on it
// example: node tools/try.mjs kiln 35-kiln.js --query "silent=1&auto=kiln&at=150,0&time=18" --wait "window.KG&&KG.ready" --steps tools/my-steps.mjs
import { spawnSync } from 'child_process'; import path from 'path'; import { fileURLToPath } from 'url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), [tag, own, ...rest] = process.argv.slice(2), out = `dist/try-${tag}.html`;
const b = spawnSync(process.execPath, ['build.mjs', '--base', 'base', '--own', own, '--out', out], { cwd: root, encoding: 'utf8' }); console.log((b.stdout + b.stderr).trim().split('\n').slice(0, 8).join('\n'));
if (rest.length) { const r = spawnSync(process.execPath, ['tools/shot.mjs', out, ...(rest.includes('--w') ? [] : ['--w', '1280', '--h', '760']), ...rest], { cwd: root, encoding: 'utf8', maxBuffer: 1e8 }); console.log((r.stdout + r.stderr).split('\n').map(l => l.slice(0, 400)).slice(0, 80).join('\n')); }
