// Replay the reviewed V4.11 -> V4.20 file changes. No network or third-party dependencies.
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const release = dirname(fileURLToPath(import.meta.url));
const changes = JSON.parse(readFileSync(resolve(release, 'changes.json'), 'utf8'));
const digest = (data, encoding = 'hex') => createHash('sha256').update(data).digest(encoding);
const [input, output] = process.argv.slice(2);
const preview = input === '--preview';
if (!input || (!preview && !output) || (preview && output)) {
  throw Error('Usage: node prepare.mjs <V4.11 folder> <new folder>  OR  npm run build:v420');
}
const src = realpathSync(preview ? 'dist' : input);
const dest = preview ? src : resolve(output);
if (!preview) {
  assert(!existsSync(dest), 'Choose a new output directory');
  assert(!dest.startsWith(src + sep), 'Output must be outside V4.11');
}

const staged = new Map();
for (const [name, change] of Object.entries(changes)) {
  if (preview && !name.startsWith('game/')) continue;
  const path = preview ? name.slice(5) : name;
  const data = readFileSync(resolve(release, name));
  assert.equal(digest(data), change.to, 'Release file changed: ' + name);
  const file = resolve(src, path);
  assert(file.startsWith(src + sep));
  const current = existsSync(file) ? digest(readFileSync(file)) : null;
  // The generated manifests can differ in ordering across build hosts.
  // Validate their actual target assets below before installing either cache.
  if (!preview || !/offline-(manifest\.json|worker\.js)$/.test(path)) {
    assert(current === change.from || current === change.to, 'Incompatible V4.11 input: ' + name);
  }
  staged.set(file, data);
}
const game = preview ? src : resolve(src, 'game');
const read = p => staged.get(p) ?? readFileSync(p);
let count = 0;
for (const folder of [game, resolve(game, 'strategy/client')]) {
  const raw = read(resolve(folder, 'offline-manifest.json')).toString();
  const manifest = JSON.parse(raw);
  const worker = read(resolve(folder, 'offline-worker.js')).toString();
  assert(worker.includes('const OFFLINE_PACKAGE = ' + raw + ';'), 'Stale offline worker');
  for (const [list, size] of [['entries', 'bytes'], ['hdEntries', 'hdBytes']]) {
    if (!manifest[list]) continue;
    let total = 0;
    for (const entry of manifest[list]) {
      const path = resolve(folder, entry.url);
      assert(path.startsWith(game + sep), 'Invalid manifest path');
      const data = read(path);
      assert.equal(data.length, entry.bytes, path);
      assert.equal('sha256-' + digest(data, 'base64'), entry.integrity, path);
      total += data.length;
      count++;
    }
    assert.equal(total, manifest[size], 'Invalid byte count');
  }
}
// Never change a standalone input directory or overwrite source files.
if (!preview) cpSync(src, dest, {recursive:true, errorOnExist:true, force:false});
for (const [file, data] of staged) {
  const target = resolve(dest, file.slice(src.length + 1));
  mkdirSync(dirname(target), {recursive:true});
  writeFileSync(target, data);
}
console.log('Soul of Meal V4.20: ' + staged.size + ' files applied, ' + count + ' offline entries checked.');
