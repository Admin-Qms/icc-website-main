#!/usr/bin/env node
'use strict';
// Fail closed unless the actually acquired remote lease is digest-only and
// matches this workspace's private token. No token or raw Git error is printed.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
function git(args) {
  const r = spawnSync('git', args, { cwd: process.cwd(), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } });
  if (r.status !== 0 || r.error) throw new Error('Lease state unavailable'); return r.stdout.trim();
}
try {
  if (process.env.ICC_CLOUD_ROUTINE !== '1' || process.env.ICC_BLOG_NATIVE_REVIEW !== '1' || process.env.ICC_BLOG_UNATTENDED !== '1') throw new Error('Unattended native Blog mode required');
  const root = git(['rev-parse', '--show-toplevel']);
  if (fs.realpathSync(root) !== fs.realpathSync(process.cwd())) throw new Error('Canonical checkout required');
  const leaseFile = path.resolve(root, git(['rev-parse', '--git-path', 'icc-blog-lease.json']));
  const stat = fs.lstatSync(leaseFile);
  if (!stat.isFile() || stat.isSymbolicLink() || (stat.mode & 0o077) || (process.getuid && stat.uid !== process.getuid())) throw new Error('Unsafe local lease');
  const local = JSON.parse(fs.readFileSync(leaseFile));
  if (typeof local.token !== 'string' || !local.token || !Number.isFinite(local.expiresAt) || local.expiresAt <= Date.now()) throw new Error('Local lease expired');
  const before = git(['ls-remote', '--exit-code', '--heads', 'origin', 'refs/heads/icc-routine-locks']).split('\t')[0];
  if (!/^[a-f0-9]{40,64}$/.test(before)) throw new Error('Lease revision unavailable');
  git(['fetch', '-q', '--no-tags', 'origin', '+refs/heads/icc-routine-locks:refs/remotes/origin/icc-routine-locks']);
  if (git(['rev-parse', 'refs/remotes/origin/icc-routine-locks']) !== before) throw new Error('Lease changed during verification');
  const remote = JSON.parse(git(['show', `${before}:leases.json`])).blog;
  const expected = crypto.createHash('sha256').update(local.token).digest('hex');
  if (!remote || Object.hasOwn(remote, 'token') || remote.tokenHash !== expected || !Number.isFinite(remote.expiresAt) || remote.expiresAt <= Date.now()) throw new Error('Digest-only owned lease not verified');
  const after = git(['ls-remote', '--exit-code', '--heads', 'origin', 'refs/heads/icc-routine-locks']).split('\t')[0];
  if (before !== after) throw new Error('Lease changed during verification');
  console.log('DIGEST_LEASE_VERIFIED');
} catch (e) { console.error(`DIGEST_LEASE_FAILED: ${e.message}`); process.exitCode = 1; }
