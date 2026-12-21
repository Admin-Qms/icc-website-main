'use strict';
// Private single-job checkpoints for callbacks on the same Cloud workspace.
// The caller must verify the remote Blog lease before every operation.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const MAX_BYTES = 24 * 1024 * 1024;
const names = new Set(['draft.json', 'brief.md', 'body.md', 'native-review.json']);
const imageNames = new Set(['hero.webp', 'hero.json', 'inline-1.webp', 'inline-1.json', 'inline-2.webp', 'inline-2.json']);
const hash = x => crypto.createHash('sha256').update(x).digest('hex');
function secureDirectory(dir) {
  const st = fs.lstatSync(dir);
  if (!st.isDirectory() || st.isSymbolicLink() || (st.mode & 0o077) || (process.getuid && st.uid !== process.getuid())) throw new Error('Private checkpoint directory is unsafe');
}
function jobIdentity(root, job, slot, allowMissing = false) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(slot) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(path.basename(job))) throw new Error('Invalid private job identity');
  if (fs.realpathSync(root) !== path.resolve(root) || path.dirname(path.resolve(job)) !== path.resolve(root)) throw new Error('Private job must be directly under managed root');
  if (!fs.existsSync(job) && allowMissing) return path.basename(job);
  const st = fs.lstatSync(job); if (!st.isDirectory() || st.isSymbolicLink() || fs.realpathSync(job) !== path.resolve(job)) throw new Error('Unsafe private job directory');
  return path.basename(job);
}
function filesIn(job, requireAssignment = true) {
  const out = [];
  for (const name of fs.readdirSync(job)) {
    if (name === 'images') {
      const dir = path.join(job, name), st = fs.lstatSync(dir);
      if (!st.isDirectory() || st.isSymbolicLink()) throw new Error('Unsafe image directory');
      for (const image of fs.readdirSync(dir)) { if (!imageNames.has(image)) throw new Error('Unexpected private image'); out.push(`images/${image}`); }
    } else { if (!names.has(name)) throw new Error('Unexpected private job file'); out.push(name); }
  }
  if (requireAssignment && (!out.includes('draft.json') || !out.includes('brief.md'))) throw new Error('Incomplete managed assignment');
  return out.sort();
}
function regular(file) { const st = fs.lstatSync(file); if (!st.isFile() || st.isSymbolicLink()) throw new Error('Unsafe private job file'); return fs.readFileSync(file); }
function capture({ root, job, privateDir, slot }) {
  secureDirectory(privateDir); const name = jobIdentity(root, job, slot); const items = [];
  let size = 0;
  for (const rel of filesIn(job)) { const b = regular(path.join(job, rel)); size += b.length; if (size > MAX_BYTES) throw new Error('Private checkpoint too large'); items.push({ path: rel, sha256: hash(b), data: b.toString('base64') }); }
  const draft = JSON.parse(regular(path.join(job, 'draft.json'))); if (draft.slotDate !== slot) throw new Error('Private checkpoint slot changed');
  const state = { version: 1, slot, job: name, files: items }; const bytes = Buffer.from(JSON.stringify(state));
  const pointer = path.join(privateDir, 'current.json');
  let existing = null;
  try { existing = fs.lstatSync(pointer); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  if (existing) {
    if (!existing.isFile() || existing.isSymbolicLink() || (existing.mode & 0o077) || existing.size > MAX_BYTES * 2 || (process.getuid && existing.uid !== process.getuid())) throw new Error('Unsafe private checkpoint');
    const prev = JSON.parse(regular(pointer));
    if (prev.slot === slot && prev.job !== name) throw new Error('Different private assignment already exists');
    if (prev.slot !== slot) throw new Error('Prior private slot requires reconciliation');
  }
  const tmp = path.join(privateDir, `.pending-${crypto.randomUUID()}`); fs.writeFileSync(tmp, bytes, { flag: 'wx', mode: 0o600 });
  try { fs.renameSync(tmp, pointer); } finally { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); }
  return { slot, job: name, hash: hash(bytes), files: items.length };
}
function restore({ root, job, privateDir, slot }) {
  secureDirectory(privateDir); const name = jobIdentity(root, job, slot, true); const p = path.join(privateDir, 'current.json');
  const stat = fs.lstatSync(p); if (!stat.isFile() || stat.isSymbolicLink() || (stat.mode & 0o077) || stat.size > MAX_BYTES * 2 || (process.getuid && stat.uid !== process.getuid())) throw new Error('Unsafe private checkpoint');
  const snapshot = JSON.parse(fs.readFileSync(p));
  if (snapshot.version !== 1 || snapshot.slot !== slot || snapshot.job !== name || !Array.isArray(snapshot.files)) throw new Error('Private checkpoint identity mismatch');
  const saved = new Map(); let total = 0;
  for (const item of snapshot.files) {
    if (!item || typeof item.path !== 'string' || saved.has(item.path) || !(names.has(item.path) || (item.path.startsWith('images/') && imageNames.has(item.path.slice(7)))) || typeof item.data !== 'string' || !/^[a-f0-9]{64}$/.test(item.sha256 || '')) throw new Error('Invalid private checkpoint');
    const b = Buffer.from(item.data, 'base64'); if (b.toString('base64') !== item.data || hash(b) !== item.sha256) throw new Error('Private checkpoint bytes changed'); total += b.length; if (total > MAX_BYTES) throw new Error('Private checkpoint too large'); saved.set(item.path, b);
  }
  if (!saved.has('draft.json') || !saved.has('brief.md') || JSON.parse(saved.get('draft.json')).slotDate !== slot) throw new Error('Incomplete private checkpoint');
  if (fs.existsSync(job)) {
    for (const rel of filesIn(job, false)) if (!saved.has(rel) || !regular(path.join(job, rel)).equals(saved.get(rel))) throw new Error('Local private changes require reconciliation');
  } else fs.mkdirSync(job, { mode: 0o700 });
  if ([...saved.keys()].some(k => k.startsWith('images/'))) { const d = path.join(job, 'images'); if (!fs.existsSync(d)) fs.mkdirSync(d, { mode: 0o700 }); const st = fs.lstatSync(d); if (!st.isDirectory() || st.isSymbolicLink()) throw new Error('Unsafe image directory'); }
  for (const [rel, bytes] of saved) { const target = path.join(job, rel); if (!fs.existsSync(target)) fs.writeFileSync(target, bytes, { flag: 'wx', mode: 0o600 }); }
  return { slot, job: name, files: saved.size };
}
module.exports = { capture, restore };
