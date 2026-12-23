'use strict';
// Caller must hold the remotely verified digest-only Blog lease and serialize
// lifecycle operations with the wrapper's private workspace lock.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const local = require('./nativeBlogLocalState');
const hash = b => crypto.createHash('sha256').update(b).digest('hex');
function secure(dir) { const s = fs.lstatSync(dir); if (!s.isDirectory() || s.isSymbolicLink() || (s.mode & 0o077) || (process.getuid && s.uid !== process.getuid())) throw new Error('Private workspace is unsafe'); }
function file(dir, name) { return path.join(dir, name); }
function read(dir, name) { const p = file(dir, name), s = fs.lstatSync(p); if (!s.isFile() || s.isSymbolicLink() || (s.mode & 0o077) || s.size > 48 * 1024 * 1024) throw new Error('Unsafe private state'); return fs.readFileSync(p); }
function write(dir, name, value) { const p = file(dir, name), t = file(dir, `.phase-${crypto.randomUUID()}.tmp`); fs.writeFileSync(t, JSON.stringify(value), { flag: 'wx', mode: 0o600 }); try { fs.renameSync(t, p); } finally { if (fs.existsSync(t)) fs.unlinkSync(t); } }
function load(dir) { const x = JSON.parse(read(dir, 'phase.json')); if (!x || x.version !== 1 || !/^\d{4}-\d{2}-\d{2}$/.test(x.slot || '') || !['empty', 'active', 'published', 'transition'].includes(x.phase) || (x.workerUntil !== undefined && (!Number.isSafeInteger(x.workerUntil) || x.workerUntil < 0 || (x.workerUntil > 0 && !/^[a-f0-9]{64}$/.test(x.workerRun || ''))))) throw new Error('Invalid private lifecycle'); return x; }
function todayJobs(root, slot) {
  if (!fs.existsSync(root)) return [];
  const jobs = [];
  for (const name of fs.readdirSync(root)) { const dir = path.join(root, name), st = fs.lstatSync(dir); if (st.isSymbolicLink() || !st.isDirectory()) throw new Error('Unsafe managed root'); const draft = path.join(dir, 'draft.json'); if (!fs.existsSync(draft)) continue; const ds = fs.lstatSync(draft); if (!ds.isFile() || ds.isSymbolicLink()) throw new Error('Unsafe managed draft'); if (JSON.parse(fs.readFileSync(draft)).slotDate === slot) jobs.push(name); }
  return jobs;
}
function init({ root, privateDir, slot, posts }) {
  secure(privateDir); if (posts.length || todayJobs(root, slot).length || fs.existsSync(file(privateDir, 'current.json'))) throw new Error('Existing current work requires reconciliation');
  const p = file(privateDir, 'phase.json'); fs.writeFileSync(p, JSON.stringify({ version: 1, slot, phase: 'empty' }), { flag: 'wx', mode: 0o600 });
  return { status: 'initialized' };
}
function resume({ root, privateDir, slot, posts, run }) {
  secure(privateDir); if (!/^[a-f0-9]{64}$/.test(run || '')) throw new Error('Verified lease digest required'); let x = load(privateDir); if (posts.length > 1) throw new Error('Multiple posts in daily slot');
  if (posts.length === 1) return { status: 'published', slug: posts[0].slug };
  if (x.slot > slot) throw new Error('Private checkpoint is from a future slot');
  if (x.slot < slot || x.phase === 'transition') {
    if (todayJobs(root, slot).length) throw new Error('Uncheckpointed current work requires reconciliation');
    if (x.phase !== 'transition') {
      if (x.workerUntil && x.workerUntil > Date.now()) throw new Error('PRIVATE_BLOG_BUSY: prior-slot writer callback is active');
      let oldHash = null;
      if (x.phase === 'active' || x.phase === 'published') { const old = read(privateDir, 'current.json'); oldHash = hash(old); if (x.snapshotHash !== oldHash) throw new Error('Prior private checkpoint changed'); local.restore({ root, job: path.join(root, x.job), privateDir, slot: x.slot }); const archive = file(privateDir, `archive-${oldHash}.json`); try { fs.writeFileSync(archive, old, { flag: 'wx', mode: 0o600 }); } catch (e) { if (e.code !== 'EEXIST' || !read(privateDir, `archive-${oldHash}.json`).equals(old)) throw new Error('Cannot preserve prior checkpoint'); } }
      x = { version: 1, slot, phase: 'transition', oldHash }; write(privateDir, 'phase.json', x);
    }
    if (x.slot !== slot || (x.oldHash !== null && !/^[a-f0-9]{64}$/.test(x.oldHash || ''))) throw new Error('Prior private transition requires reconciliation');
    if (x.oldHash) {
      let archived;
      try { archived = read(privateDir, `archive-${x.oldHash}.json`); } catch { throw new Error('Prior private archive unavailable'); }
      if (hash(archived) !== x.oldHash) throw new Error('Prior private archive changed');
    }
    const current = file(privateDir, 'current.json');
    if (fs.existsSync(current)) { if (!x.oldHash || hash(read(privateDir, 'current.json')) !== x.oldHash) throw new Error('Prior private checkpoint requires reconciliation'); fs.unlinkSync(current); }
    x = { version: 1, slot, phase: 'empty' }; write(privateDir, 'phase.json', x);
  }
  if (x.phase === 'published') throw new Error('Published private state disagrees with main');
  if (x.phase === 'empty') { if (fs.existsSync(file(privateDir, 'current.json')) || todayJobs(root, slot).length) throw new Error('Uncheckpointed current work requires reconciliation'); return { status: 'fresh' }; }
  if (x.phase !== 'active' || typeof x.job !== 'string' || !/^[a-f0-9]{64}$/.test(x.snapshotHash || '') || hash(read(privateDir, 'current.json')) !== x.snapshotHash) throw new Error('Private checkpoint requires reconciliation');
  if (x.workerUntil && x.workerUntil > Date.now() && x.workerRun === run) throw new Error('PRIVATE_BLOG_BUSY: writer callback is active');
  const job = path.join(root, x.job); local.restore({ root, job, privateDir, slot });
  const jobs = todayJobs(root, slot); if (jobs.length !== 1 || jobs[0] !== x.job) throw new Error('Multiple managed assignments require reconciliation');
  return { status: 'resumed', fixture: path.join(job, 'draft.json') };
}
function checkpoint({ root, job, privateDir, slot }) {
  secure(privateDir); const x = load(privateDir);
  if (x.slot !== slot || !['empty', 'active'].includes(x.phase) || (x.phase === 'active' && x.job !== path.basename(job))) throw new Error('Private assignment changed');
  if (x.phase === 'active' && hash(read(privateDir, 'current.json')) !== x.snapshotHash) throw new Error('Private checkpoint changed');
  const jobs = todayJobs(root, slot); if (jobs.length !== 1 || jobs[0] !== path.basename(job)) throw new Error('Multiple managed assignments require reconciliation');
  const result = local.capture({ root, job, privateDir, slot }); write(privateDir, 'phase.json', { version: 1, slot, phase: 'active', job: result.job, snapshotHash: result.hash, workerUntil: x.workerUntil || 0, workerRun: x.workerRun || null }); return result;
}
function verify({ root, privateDir, slot }) {
  secure(privateDir); const x = load(privateDir);
  if (x.slot !== slot || x.phase !== 'active' || !x.job || hash(read(privateDir, 'current.json')) !== x.snapshotHash) throw new Error('Private checkpoint requires reconciliation');
  const job = path.join(root, x.job); local.restore({ root, job, privateDir, slot });
  const jobs = todayJobs(root, slot); if (jobs.length !== 1 || jobs[0] !== x.job) throw new Error('Multiple managed assignments require reconciliation');
  return { status: 'resumed', fixture: path.join(job, 'draft.json') };
}
function claim({ privateDir, slot, leaseExpiresAt, run }) {
  secure(privateDir); const x = load(privateDir), now = Date.now();
  if (x.slot !== slot || x.phase !== 'active' || !/^[a-f0-9]{64}$/.test(run || '') || !Number.isSafeInteger(leaseExpiresAt) || leaseExpiresAt <= now || (x.workerUntil && x.workerUntil > now && x.workerRun === run)) throw new Error('PRIVATE_BLOG_BUSY: writer callback is active or lease expired');
  write(privateDir, 'phase.json', { ...x, workerUntil: leaseExpiresAt, workerRun: run }); return { status: 'worker-claimed' };
}
function waiting({ privateDir, slot }) {
  secure(privateDir); const x = load(privateDir);
  if (x.slot !== slot || x.phase !== 'active') throw new Error('Private assignment changed');
  write(privateDir, 'phase.json', { ...x, workerUntil: 0, workerRun: null }); return { status: 'waiting-for-review' };
}
function published({ root, job, privateDir, slot, posts }) {
  secure(privateDir); const x = load(privateDir); if (x.phase !== 'active' || x.slot !== slot || x.job !== path.basename(job)) throw new Error('Private assignment changed');
  const draft = JSON.parse(fs.readFileSync(path.join(job, 'draft.json'))); if (posts.length !== 1 || posts[0].slug !== draft.slug) throw new Error('Published slot not verified');
  if (hash(read(privateDir, 'current.json')) !== x.snapshotHash) throw new Error('Private checkpoint changed'); write(privateDir, 'phase.json', { ...x, phase: 'published' }); return { status: 'published', slug: draft.slug };
}
module.exports = { init, resume, checkpoint, verify, claim, waiting, published };
