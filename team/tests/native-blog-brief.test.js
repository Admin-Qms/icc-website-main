const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '../..');
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const proposal = () => ({ primaryKeyword: 'gauge calibration tracking software', title: 'Gauge Calibration Tracking Software for Testing Labs', metaDescription: 'Use gauge calibration tracking software to check instrument status, retrieve certificates, and schedule calibration reviews across your testing labs.', secondaryKeywords: ['Equipment records'], articleType: 'how-to', searchIntent: 'commercial', h2Structure: ['Identify the equipment', 'Review due dates'], faqQuestions: ['How are records reviewed?', 'Who checks status?', 'When is equipment due?', 'What evidence is useful?', 'How does the team decide?'], targetCity: null });
function setup(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'icc-native-brief-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const d of ['posts', 'images', 'drafts']) fs.mkdirSync(path.join(dir, d));
  fs.writeFileSync(path.join(dir, 'queue.json'), JSON.stringify({ queue: ['gauge calibration tracking software', 'iso 9001 requirements'] }));
  fs.writeFileSync(path.join(dir, 'guard.cjs'), `const c=require(${JSON.stringify(path.join(root,'team/agents/shared/config.js'))});c.KEYWORD_QUEUE_PATH=process.env.TEST_QUEUE;const a=require(${JSON.stringify(path.join(root,'team/agents/shared/claude.js'))});a.claudeCallFast=async()=>{throw Error('PROVIDER CALLED')};global.fetch=async()=>{throw Error('NETWORK CALLED')};`);
  const env = { ...process.env, ICC_ENV_FILE: path.join(dir, 'no-env'), ICC_CLOUD_ROUTINE: '1', ICC_BLOG_NATIVE_REVIEW: '1', BLOG_CONTENT_DIR: path.join(dir, 'posts'), BLOG_IMAGE_DIR: path.join(dir, 'images'), BLOG_DRAFT_DIR: path.join(dir, 'drafts'), TEST_QUEUE: path.join(dir, 'queue.json'), CLAUDE_API_KEY: 'fixture-only', OPENAI_API_KEY: 'fixture-only' };
  const run = (candidate, extra = []) => { const file = path.join(dir, 'proposal.json'); fs.writeFileSync(file, typeof candidate === 'string' ? candidate : JSON.stringify(candidate)); return spawnSync(process.execPath, ['--require', path.join(dir, 'guard.cjs'), 'team/pm.js', 'blog', 'brief', '--native-proposal', file, ...extra], { cwd: root, env, encoding: 'utf8', timeout: 20000 }); };
  return { dir, run, env, guard: path.join(dir, 'guard.cjs'), drafts: path.join(dir, 'drafts'), posts: path.join(dir, 'posts') };
}
test('native CLI freezes a queued validated assignment without provider calls and resumes exact body', t => {
  const f = setup(t); const first = f.run(proposal()); assert.equal(first.status, 0, first.stderr); assert.match(first.stdout, /BRIEF /);
  const names = fs.readdirSync(f.drafts); assert.equal(names.length, 1); const folder = path.join(f.drafts, names[0]);
  const d = JSON.parse(fs.readFileSync(path.join(folder, 'draft.json'))); assert.equal(d.slotDate, today); assert.equal(d.primaryKeyword, proposal().primaryKeyword); assert.equal(d.metaDescription, proposal().metaDescription); assert.equal(d.bodyFile, 'body.md');
  assert.match(fs.readFileSync(path.join(folder, 'brief.md'), 'utf8'), /Current standard editions/); fs.writeFileSync(path.join(folder, 'body.md'), 'Preserved draft.');
  const again = spawnSync(process.execPath, ['--require', f.guard, 'team/pm.js', 'blog', 'brief'], { cwd: root, env: f.env, encoding: 'utf8', timeout: 20000 }); assert.equal(again.status, 0, again.stderr);  assert.equal(fs.readFileSync(path.join(folder, 'body.md'), 'utf8'), 'Preserved draft.'); assert.deepEqual(fs.readdirSync(f.drafts), names);
});
test('native CLI rejects invalid proposals without a managed assignment', t => {
  const invalid = [null, {}, '{not json', { ...proposal(), primaryKeyword: 'not a queued software keyword' }, { ...proposal(), primaryKeyword: 'iso 9001 requirements' }, { ...proposal(), title: 'ISO 9001: Gauge Calibration Tracking Software' }, { ...proposal(), metaDescription: 'short' }, { ...proposal(), metaDescription: 'We use gauge calibration tracking software to review certificates, find due dates, and check the records kept for testing lab instruments.' }, { ...proposal(), slug: 'other-slug' }, { ...proposal(), articleType: 'invented' }, { ...proposal(), slotDate: '2000-01-01' }, { ...proposal(), title: 'Gauge Calibration Tracking Software\n# injected heading' }, { ...proposal(), faqQuestions: [] }];
  for (const candidate of invalid) { const f = setup(t); const result = f.run(candidate); assert.notEqual(result.status, 0, `accepted ${JSON.stringify(candidate)}`); assert.deepEqual(fs.readdirSync(f.drafts), []); assert.doesNotMatch(result.stderr, /PROVIDER CALLED|NETWORK CALLED/); }
});
test('native CLI never forces a published day or overwrites a conflicting slot or slug', t => {
  { const f = setup(t); fs.writeFileSync(path.join(f.posts, 'today.md'), `---\nslug: today-post\ntitle: Published today\ndate: ${today}\n---\nPublished.`); const r = f.run(proposal()); assert.match(r.stdout, /NOTHING_TO_PUBLISH/); assert.deepEqual(fs.readdirSync(f.drafts), []); const forced = f.run(proposal(), ['--force']); assert.notEqual(forced.status, 0); }
  { const f = setup(t); const folder = path.join(f.drafts, `${today}-existing`); fs.mkdirSync(folder); fs.writeFileSync(path.join(folder, 'draft.json'), JSON.stringify({ slotDate: today, title: 'ISO rules', primaryKeyword: 'iso rules', slug: 'old-topic' })); const r = f.run(proposal()); assert.notEqual(r.status, 0); assert.deepEqual(fs.readdirSync(f.drafts), [`${today}-existing`]); }
  { const f = setup(t); fs.mkdirSync(path.join(f.drafts, `${today}-incomplete`)); const r = f.run(proposal()); assert.notEqual(r.status, 0); assert.deepEqual(fs.readdirSync(f.drafts), [`${today}-incomplete`]); }
  { const f = setup(t); fs.writeFileSync(path.join(f.posts, 'gauge-calibration-tracking-software-for-testing-labs.md'), '---\nslug: gauge-calibration-tracking-software-for-testing-labs\ntitle: Earlier post\ndate: 1999-01-01\n---\nPublished.'); const r = f.run(proposal()); assert.notEqual(r.status, 0); assert.deepEqual(fs.readdirSync(f.drafts), []); }
  { const f = setup(t); const folder = path.join(f.drafts, '2000-01-01-old'); fs.mkdirSync(folder); fs.writeFileSync(path.join(folder, 'draft.json'), JSON.stringify({ slotDate: '2000-01-01', title: proposal().title, slug: 'gauge-calibration-tracking-software-for-testing-labs' })); const r = f.run(proposal()); assert.notEqual(r.status, 0); assert.deepEqual(fs.readdirSync(f.drafts), ['2000-01-01-old']); }
});

test('native mode without a saved draft or proposal never calls a model', t => {
  const f = setup(t);
  const result = spawnSync(process.execPath, ['--require', f.guard, 'team/pm.js', 'blog', 'brief'], { cwd: root, env: f.env, encoding: 'utf8', timeout: 20000 });
  assert.notEqual(result.status, 0); assert.match(result.stdout, /NATIVE_PROPOSAL_REQUIRED/); assert.doesNotMatch(result.stderr, /PROVIDER CALLED|NETWORK CALLED/); assert.deepEqual(fs.readdirSync(f.drafts), []);
});
