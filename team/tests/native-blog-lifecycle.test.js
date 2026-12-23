'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const phase = require('../agents/content/nativeBlogLifecycle');
function fixture(t) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'icc-blog-phase-')); t.after(() => fs.rmSync(base, { recursive: true, force: true }));
  const root = path.join(base, 'drafts'), privateDir = path.join(base, 'private'), slot = '2026-12-21'; fs.mkdirSync(root); fs.mkdirSync(privateDir, { mode: 0o700 });
  return { root, privateDir, slot, posts: [], run: 'a'.repeat(64) };
}
function makeJob(x) { const job = path.join(x.root, `${x.slot}-example`); fs.mkdirSync(job); fs.writeFileSync(path.join(job, 'draft.json'), JSON.stringify({ slotDate: x.slot, slug: 'example' })); fs.writeFileSync(path.join(job, 'brief.md'), 'fixed brief'); fs.writeFileSync(path.join(job, 'body.md'), 'private draft'); return job; }
test('private lifecycle resumes the same exact job, refuses concurrent edits and deduplicates a published slot', t => {
  const x = fixture(t); phase.init(x); assert.equal(phase.resume(x).status, 'fresh'); const job = makeJob(x); phase.checkpoint({ ...x, job });
  fs.rmSync(job, { recursive: true }); const resumed = phase.resume(x); assert.equal(resumed.status, 'resumed'); assert.equal(fs.readFileSync(path.join(job, 'body.md'), 'utf8'), 'private draft');
  assert.equal(phase.resume(x).fixture, resumed.fixture); fs.writeFileSync(path.join(job, 'body.md'), 'concurrent writer'); assert.throws(() => phase.resume(x), /reconciliation/);
  assert.equal(phase.resume({ ...x, posts: [{ slug: 'example' }] }).status, 'published');
  assert.throws(() => phase.resume({ ...x, posts: [{ slug: 'a' }, { slug: 'b' }] }), /Multiple posts/);
});
test('private lifecycle preserves old checkpoint on a new day and rejects missing state', t => {
  const x = fixture(t); phase.init(x); const job = makeJob(x); phase.checkpoint({ ...x, job }); const old = fs.readFileSync(path.join(x.privateDir, 'current.json'));
  assert.equal(phase.resume({ ...x, slot: '2026-12-22' }).status, 'fresh'); const archives = fs.readdirSync(x.privateDir).filter(n => n.startsWith('archive-')); assert.equal(archives.length, 1); assert.deepEqual(fs.readFileSync(path.join(x.privateDir, archives[0])), old);
  fs.unlinkSync(path.join(x.privateDir, 'phase.json')); assert.throws(() => phase.resume({ ...x, slot: '2026-12-22' })); assert.deepEqual(fs.readFileSync(path.join(x.privateDir, archives[0])), old);
});
test('private lifecycle refuses uncheckpointed and lost same-day work', t => {
  const x = fixture(t); phase.init(x); const job = makeJob(x); assert.throws(() => phase.resume(x), /Uncheckpointed/); phase.checkpoint({ ...x, job }); fs.unlinkSync(path.join(x.privateDir, 'current.json')); assert.throws(() => phase.resume(x)); assert.equal(fs.readFileSync(path.join(job, 'body.md'), 'utf8'), 'private draft');
});
test('an active same-lease writer blocks a duplicate while a verified new lease can recover', t => {
  const x = fixture(t); phase.init(x); const job = makeJob(x); phase.checkpoint({ ...x, job });
  phase.claim({ ...x, leaseExpiresAt: Date.now() + 60000 });
  assert.throws(() => phase.resume(x), /PRIVATE_BLOG_BUSY/);
  assert.equal(phase.verify(x).status, 'resumed');
  const next = { ...x, run: 'b'.repeat(64) }; assert.equal(phase.resume(next).status, 'resumed');
  phase.claim({ ...next, leaseExpiresAt: Date.now() + 60000 });
  assert.throws(() => phase.resume(next), /PRIVATE_BLOG_BUSY/);
  phase.waiting(next); assert.equal(phase.resume(next).status, 'resumed');
});
test('prior-slot active worker blocks rollover until it stops', t => {
  const x=fixture(t);phase.init(x);const job=makeJob(x);phase.checkpoint({...x,job});phase.claim({...x,leaseExpiresAt:Date.now()+60000});
  const old=fs.readFileSync(path.join(x.privateDir,'current.json'));
  assert.throws(()=>phase.resume({...x,slot:'2026-12-22',run:'b'.repeat(64)}),/worker|BUSY/i);
  assert.deepEqual(fs.readFileSync(path.join(x.privateDir,'current.json')),old);
  phase.waiting(x);assert.equal(phase.resume({...x,slot:'2026-12-22',run:'b'.repeat(64)}).status,'fresh');
});
test('transition requires the original archive before removing the old pointer', t => {
  const x=fixture(t);phase.init(x);const job=makeJob(x);phase.checkpoint({...x,job});
  const pointer=path.join(x.privateDir,'current.json'),old=fs.readFileSync(pointer),hash=require('node:crypto').createHash('sha256').update(old).digest('hex');
  fs.writeFileSync(path.join(x.privateDir,'phase.json'),JSON.stringify({version:1,slot:'2026-12-22',phase:'transition',oldHash:hash}));
  assert.throws(()=>phase.resume({...x,slot:'2026-12-22'}),/archive/i);assert.deepEqual(fs.readFileSync(pointer),old);
  const archive=path.join(x.privateDir,`archive-${hash}.json`);fs.writeFileSync(archive,'changed',{mode:0o600});
  assert.throws(()=>phase.resume({...x,slot:'2026-12-22'}),/archive/i);assert.deepEqual(fs.readFileSync(pointer),old);
  fs.writeFileSync(archive,old,{mode:0o600});assert.equal(phase.resume({...x,slot:'2026-12-22'}).status,'fresh');assert.deepEqual(fs.readFileSync(archive),old);
  fs.writeFileSync(path.join(x.privateDir,'phase.json'),JSON.stringify({version:1,slot:'2026-12-22',phase:'transition',oldHash:hash}));
  assert.equal(phase.resume({...x,slot:'2026-12-22'}).status,'fresh');assert.deepEqual(fs.readFileSync(archive),old);
  fs.writeFileSync(path.join(x.privateDir,'phase.json'),JSON.stringify({version:1,slot:'2026-12-22',phase:'transition',oldHash:hash}));fs.unlinkSync(archive);
  assert.throws(()=>phase.resume({...x,slot:'2026-12-22'}),/archive/i);
});
test('an empty prior slot can roll forward without inventing an archive', t => {
  const x=fixture(t);phase.init(x);assert.equal(phase.resume({...x,slot:'2026-12-22'}).status,'fresh');
  assert.equal(fs.readdirSync(x.privateDir).filter(n=>n.startsWith('archive-')).length,0);
});
test('rollover refuses conflicting new-slot work before changing the prior checkpoint', t => {
  const x=fixture(t);phase.init(x);const job=makeJob(x);phase.checkpoint({...x,job});const old=fs.readFileSync(path.join(x.privateDir,'current.json')),oldPhase=fs.readFileSync(path.join(x.privateDir,'phase.json'));
  const other=path.join(x.root,'2026-12-22-other');fs.mkdirSync(other);fs.writeFileSync(path.join(other,'draft.json'),JSON.stringify({slotDate:'2026-12-22',slug:'other'}));
  assert.throws(()=>phase.resume({...x,slot:'2026-12-22'}),/Uncheckpointed/);
  assert.deepEqual(fs.readFileSync(path.join(x.privateDir,'current.json')),old);assert.deepEqual(fs.readFileSync(path.join(x.privateDir,'phase.json')),oldPhase);
});
test('transition refuses missing identity and a different target slot', t => {
  const x=fixture(t);phase.init(x);const job=makeJob(x);phase.checkpoint({...x,job});const old=fs.readFileSync(path.join(x.privateDir,'current.json'));
  for(const transition of [{version:1,slot:'2026-12-22',phase:'transition'}, {version:1,slot:'2026-12-22',phase:'transition',oldHash:null}]){
    fs.writeFileSync(path.join(x.privateDir,'phase.json'),JSON.stringify(transition));
    assert.throws(()=>phase.resume({...x,slot:'2026-12-23'}),/transition|reconciliation/i);assert.deepEqual(fs.readFileSync(path.join(x.privateDir,'current.json')),old);
  }
});
