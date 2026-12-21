'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const scripts = path.resolve(__dirname, '../scripts');
function call(cwd, bin, args, extra = {}) { return spawnSync(bin, args, { cwd, encoding: 'utf8', env: { ...process.env, ICC_CLOUD_ROUTINE: '1', ICC_BLOG_NATIVE_REVIEW: '1', ICC_BLOG_UNATTENDED: '1', GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_AUTHOR_NAME: 'Fixture', GIT_AUTHOR_EMAIL: 'fixture@example.invalid', GIT_COMMITTER_NAME: 'Fixture', GIT_COMMITTER_EMAIL: 'fixture@example.invalid', ...extra } }); }
function git(cwd, ...args) { const r = call(cwd, 'git', args); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); }
test('actual acquired Blog lease exposes only its digest and rejects takeover', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'icc-digest-lease-')); t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const bare = path.join(root, 'remote.git'), repo = path.join(root, 'author'); git(root, 'init', '--bare', '-q', '-b', 'main', bare); git(root, 'clone', '-q', bare, repo);
  fs.mkdirSync(path.join(repo, 'team/scripts'), { recursive: true }); for (const name of ['routine-state.js', 'native-blog-digest-lease.js']) fs.copyFileSync(path.join(scripts, name), path.join(repo, 'team/scripts', name));
  git(repo, 'add', '.'); git(repo, 'commit', '-qm', 'fixture'); git(repo, 'push', '-q', 'origin', 'main');
  const acquired = call(repo, process.execPath, ['team/scripts/routine-state.js', 'acquire', '--kind', 'blog']); assert.equal(acquired.status, 0, acquired.stderr);
  const local = JSON.parse(fs.readFileSync(path.join(repo, '.git/icc-blog-lease.json'))), publicState = JSON.parse(git(bare, 'show', 'icc-routine-locks:leases.json'));
  assert.equal(publicState.blog.token, undefined); assert.equal(publicState.blog.tokenHash, crypto.createHash('sha256').update(local.token).digest('hex'));
  let check = call(repo, process.execPath, ['team/scripts/native-blog-digest-lease.js']); assert.equal(check.status, 0, check.stderr);
  const editor = path.join(root, 'editor'); git(root, 'clone', '-q', '--branch', 'icc-routine-locks', bare, editor); const p = path.join(editor, 'leases.json'), leases = JSON.parse(fs.readFileSync(p)); leases.blog.tokenHash = '0'.repeat(64); fs.writeFileSync(p, JSON.stringify(leases)); git(editor, 'add', 'leases.json'); git(editor, 'commit', '-qm', 'takeover'); git(editor, 'push', '-q', 'origin', 'icc-routine-locks');
  check = call(repo, process.execPath, ['team/scripts/native-blog-digest-lease.js']); assert.notEqual(check.status, 0); assert.match(check.stderr, /owned lease not verified/);
});
