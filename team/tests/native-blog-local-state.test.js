'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const state = require('../agents/content/nativeBlogLocalState');
function fixture(t) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'icc-private-state-')); t.after(() => fs.rmSync(base, { recursive: true, force: true }));
  const root = path.join(base, 'drafts'), job = path.join(root, '2026-12-21-example'), privateDir = path.join(base, 'private');
  fs.mkdirSync(job, { recursive: true }); fs.mkdirSync(privateDir, { mode: 0o700 });
  fs.writeFileSync(path.join(job, 'draft.json'), JSON.stringify({ slotDate: '2026-12-21' })); fs.writeFileSync(path.join(job, 'brief.md'), 'frozen'); fs.writeFileSync(path.join(job, 'body.md'), 'writer version');
  fs.mkdirSync(path.join(job, 'images')); fs.writeFileSync(path.join(job, 'images', 'hero.webp'), 'image fixture');
  return { root, job, privateDir, slot: '2026-12-21' };
}
test('private checkpoint resumes missing exact image and refuses changed local or slot', t => {
  const x = fixture(t); const r = state.capture(x); assert.equal(r.files, 4); assert.equal(fs.statSync(path.join(x.privateDir, 'current.json')).mode & 0o777, 0o600);
  fs.unlinkSync(path.join(x.job, 'images', 'hero.webp')); assert.equal(state.restore(x).files, 4); assert.equal(fs.readFileSync(path.join(x.job, 'images', 'hero.webp'), 'utf8'), 'image fixture');
  fs.writeFileSync(path.join(x.job, 'body.md'), 'foreign edit'); assert.throws(() => state.restore(x), /reconciliation/);
  assert.throws(() => state.restore({ ...x, slot: '2026-12-22' }), /identity mismatch/);
  assert.equal(fs.readFileSync(path.join(x.job, 'body.md'), 'utf8'), 'foreign edit');
});
test('private checkpoint rejects unknown files, insecure storage and corrupted bytes', t => {
  const x = fixture(t); state.capture(x); fs.writeFileSync(path.join(x.job, 'foreign.txt'), 'preserve'); assert.throws(() => state.restore(x), /Unexpected/); fs.unlinkSync(path.join(x.job, 'foreign.txt'));
  fs.chmodSync(x.privateDir, 0o755); assert.throws(() => state.restore(x), /unsafe/); fs.chmodSync(x.privateDir, 0o700);
  const p = path.join(x.privateDir, 'current.json'), snapshot = JSON.parse(fs.readFileSync(p)); snapshot.files[0].data = Buffer.from('bad').toString('base64'); fs.writeFileSync(p, JSON.stringify(snapshot)); assert.throws(() => state.restore(x), /bytes changed/);
});
test('private checkpoint restores a missing job without treating a missing checkpoint as a new job', t => {
  const x = fixture(t); state.capture(x); fs.rmSync(x.job, { recursive: true });
  assert.equal(state.restore(x).files, 4);
  assert.equal(fs.readFileSync(path.join(x.job, 'body.md'), 'utf8'), 'writer version');
  fs.unlinkSync(path.join(x.privateDir, 'current.json'));
  assert.throws(() => state.restore(x));
  assert.equal(fs.readFileSync(path.join(x.job, 'body.md'), 'utf8'), 'writer version');
});
