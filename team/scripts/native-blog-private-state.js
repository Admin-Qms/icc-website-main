#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { SITE_ROOT } = require('../agents/shared/config');
const { todayLocal } = require('../agents/shared/contentStore');
const state = require('../agents/content/nativeBlogLocalState');
try {
  const [op, fixture] = process.argv.slice(2);
  if (!['checkpoint', 'restore'].includes(op) || !fixture || process.argv.length !== 4 || process.env.ICC_BLOG_UNATTENDED !== '1' || process.env.ICC_CLOUD_ROUTINE !== '1' || process.env.ICC_BLOG_NATIVE_REVIEW !== '1') throw new Error('Unattended Blog Cloud mode and managed fixture required');
  const rootCheck = spawnSync('git', ['rev-parse', '--show-toplevel'], { cwd: SITE_ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  if (rootCheck.status !== 0 || fs.realpathSync(rootCheck.stdout.trim()) !== fs.realpathSync(SITE_ROOT) || fs.realpathSync(process.cwd()) !== fs.realpathSync(SITE_ROOT)) throw new Error('Canonical Blog checkout required');
  const lease = spawnSync(process.execPath, ['team/scripts/routine-state.js', 'assert-lock', '--kind', 'blog'], { cwd: SITE_ROOT, stdio: 'ignore' });
  if (lease.status !== 0 || lease.error) throw new Error('Current Blog lease not verified');
  const file = path.resolve(fixture), root = path.join(SITE_ROOT, 'team/drafts/blog');
  if (path.basename(file) !== 'draft.json' || path.dirname(path.dirname(file)) !== root) throw new Error('Managed Blog fixture required');
  const args = { root, job: path.dirname(file), privateDir: '/workspace/icc-blog-private-state', slot: todayLocal() };
  const result = op === 'checkpoint' ? state.capture(args) : state.restore(args);
  console.log(JSON.stringify({ operation: op, ...result }));
} catch (e) { console.error(`PRIVATE_BLOG_STATE_FAILED: ${e.message}`); process.exitCode = 1; }
