#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const crypto = require('node:crypto');
const { SITE_ROOT } = require('../agents/shared/config');
const { todayLocal, listPosts } = require('../agents/shared/contentStore');
const phase = require('../agents/content/nativeBlogLifecycle');
function run(bin, args) { const r = spawnSync(bin, args, { cwd: SITE_ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } }); if (r.status !== 0 || r.error) throw new Error('Private Blog verification unavailable'); return r.stdout.trim(); }
try {
  const [op, fixture] = process.argv.slice(2);
  if (!['init', 'resume', 'verify', 'claim', 'waiting', 'checkpoint', 'published'].includes(op) || process.argv.length > 4 || (['init', 'resume', 'verify', 'claim', 'waiting'].includes(op) && fixture) || process.env.ICC_BLOG_UNATTENDED !== '1' || process.env.ICC_CLOUD_ROUTINE !== '1' || process.env.ICC_BLOG_NATIVE_REVIEW !== '1') throw new Error('Unattended Blog Cloud mode required');
  const top = run('git', ['rev-parse', '--show-toplevel']);
  if (fs.realpathSync(top) !== fs.realpathSync(SITE_ROOT) || fs.realpathSync(process.cwd()) !== fs.realpathSync(SITE_ROOT)) throw new Error('Canonical Blog checkout required');
  run(process.execPath, ['team/scripts/native-blog-digest-lease.js']);
  const localLease = JSON.parse(fs.readFileSync(path.resolve(SITE_ROOT, run('git', ['rev-parse', '--git-path', 'icc-blog-lease.json']))));
  const runDigest = crypto.createHash('sha256').update(localLease.token).digest('hex');
  const remote = run('git', ['ls-remote', '--exit-code', '--heads', 'origin', 'refs/heads/main']).split('\t')[0];
  if (!/^[a-f0-9]{40,64}$/.test(remote) || remote !== run('git', ['rev-parse', 'HEAD'])) throw new Error('Current main is unavailable or changed');
  const root = path.join(SITE_ROOT, 'team/drafts/blog'), privateDir = '/workspace/icc-blog-private-state', slot = todayLocal();
  const posts = listPosts().filter(p => p.date === slot); let result;
  if (op === 'init') result = phase.init({ root, privateDir, slot, posts });
  else if (op === 'resume') result = phase.resume({ root, privateDir, slot, posts, run: runDigest });
  else if (op === 'verify') result = phase.verify({ root, privateDir, slot });
  else if (op === 'claim') {
    result = phase.claim({ privateDir, slot, leaseExpiresAt: localLease.expiresAt, run: runDigest });
  } else if (op === 'waiting') {
    const current = phase.verify({ root, privateDir, slot });
    const pendingPath = path.join(privateDir, 'pending-request.json'), st = fs.lstatSync(pendingPath);
    if (!st.isFile() || st.isSymbolicLink() || (st.mode & 0o077) || st.size > 4096) throw new Error('Pending request unavailable');
    const pending = JSON.parse(fs.readFileSync(pendingPath)), input = require('../agents/content/nativeBlogReview').reviewInput(current.fixture);
    if (pending.status !== 'sent' || pending.requestHash !== require('../agents/content/nativeReviewEnvelope').digest(input)) throw new Error('Pending request does not match current draft');
    result = phase.waiting({ privateDir, slot });
  }
  else {
    let file = fixture && path.resolve(fixture);
    if (!file) { const c = JSON.parse(fs.readFileSync(path.join(privateDir, 'phase.json'))); if (c.slot !== slot || c.phase !== 'active' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(c.job || '')) throw new Error('Active private fixture unavailable'); file = path.join(root, c.job, 'draft.json'); }
    if (path.basename(file) !== 'draft.json' || path.dirname(path.dirname(file)) !== root) throw new Error('Managed Blog fixture required');
    const args = { root, job: path.dirname(file), privateDir, slot, posts };
    result = op === 'checkpoint' ? phase.checkpoint(args) : phase.published(args);
  }
  console.log(JSON.stringify({ operation: op, ...result }));
} catch (e) { console.error(`PRIVATE_BLOG_STATE_FAILED: ${e.message}`); process.exitCode = 1; }
