// Loads the shared source files into Node (no DOM). import {K, files} from './load.mjs'
import fs from 'fs'; import vm from 'vm'; import path from 'path'; import { fileURLToPath } from 'url';
export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const files = fs.readdirSync(root + '/src').filter(f => /^[01]\d-.*\.js$/.test(f)).sort();   // 00..19 = DOM-free shared code
for (const f of files) { try { vm.runInThisContext(fs.readFileSync(root + '/src/' + f, 'utf8'), { filename: f }); } catch (e) { console.error('skipped ' + f + ': ' + e.message); } }   // a half-written file never blocks the others
export const K = globalThis.K;
