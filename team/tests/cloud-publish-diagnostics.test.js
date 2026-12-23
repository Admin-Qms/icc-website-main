const { root } = require('./helpers/env');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

test('cloud publish refuses unavailable review without invoking a provider or publishing', () => {
  const repo = path.resolve(__dirname, '../..');
  const managed = path.join(root, 'drafts'); const job = path.join(managed, 'current-slot'); fs.mkdirSync(job, { recursive: true });
  const slotDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const fixture = path.join(job, 'draft.json');
  fs.writeFileSync(fixture, JSON.stringify({ title: 'ISO quality objectives', primaryKeyword: 'quality objectives', metaDescription: 'A public draft.', body: 'Public draft prose.', slotDate }));
  const observer = path.join(root, 'offline-provider.cjs');
  const sentinel = path.join(root, 'provider-called');
  fs.writeFileSync(observer, `require(${JSON.stringify(path.join(repo, 'team/agents/shared/claude'))})._providers.claude = async () => { require('fs').writeFileSync(${JSON.stringify(sentinel)}, 'called'); throw new Error('provider must not run'); };`);
  const env = { ...process.env, ICC_CLOUD_ROUTINE: '1', BLOG_DRAFT_DIR: managed };
  for (const name of ['CLAUDE_API_KEY', 'ANTHROPIC_API_KEY', 'OPENAI_API_KEY', 'GEMINI_API_KEY', 'GOOGLE_API_KEY']) delete env[name];
  const result = spawnSync(process.execPath, ['--require', observer, path.join(repo, 'team/pm.js'), 'blog', 'publish', '--dry-run', '--fixture', fixture], {
    cwd: repo, encoding: 'utf8', timeout: 20000, env,
  });
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stdout, /claims-audit: Required Claude review unavailable/);
  assert.ok(!fs.existsSync(sentinel), 'the provider must not be invoked');
  assert.ok(!result.stdout.includes('provider must not run'));
  assert.deepEqual(fs.readdirSync(process.env.BLOG_CONTENT_DIR), []);
  assert.deepEqual(fs.readdirSync(process.env.BLOG_IMAGE_DIR), []);
});
