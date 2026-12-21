#!/usr/bin/env node
'use strict';
// Publication wrapper's materialization check. It never writes content or Git state.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
function git(args, encoding = 'utf8') {
  const r = spawnSync('git', args, { encoding, maxBuffer: 32 * 1024 * 1024 });
  if (r.status !== 0) throw new Error('Git integrity check failed');
  return r.stdout;
}
function assert(condition, message) { if (!condition) throw new Error(message); }
function missing(p) { try { fs.lstatSync(p); return false; } catch (e) { if (e.code === 'ENOENT') return true; throw e; } }
function sha(b) { return crypto.createHash('sha256').update(b).digest('hex'); }
function regular(p) { const st = fs.lstatSync(p); assert(st.isFile() && !st.isSymbolicLink(), `Not a regular artifact: ${p}`); return fs.readFileSync(p); }
function slugFor(fixture) {
  const d = JSON.parse(regular(fixture).toString('utf8'));
  assert(typeof d.slug === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(d.slug), 'Invalid draft slug');
  return d.slug;
}
function canonicalRoot() {
  const root = git(['rev-parse', '--show-toplevel']).trim();
  assert(fs.realpathSync(process.cwd()) === fs.realpathSync(root), 'Publication requires repository root');
  const config = require('../agents/shared/config');
  assert(path.resolve(config.CONTENT_DIR) === path.join(root, 'content/blog') && path.resolve(config.BLOG_IMAGE_DIR) === path.join(root, 'public/images/blog'), 'Publication requires canonical content paths');
  return root;
}
function trackedClean() { assert(!git(['diff', '--name-only', '-z']), 'Tracked source or worktree changed'); }
function expectedPaths(slug) { return [`content/blog/${slug}.md`, ...['hero.webp', 'inline-1.webp', 'inline-2.webp'].map(n => `public/images/blog/${slug}/${n}`)]; }
function publishedStatus() { return git(['status', '--porcelain=v1', '-z', '--untracked-files=all', '--', 'content/blog', 'public/images/blog']).split('\0').filter(Boolean).map(x => x.slice(3)); }
function exact(actual, expected) { return actual.length === expected.length && [...actual].sort().every((v, i) => v === [...expected].sort()[i]); }
function prepareCheck() {
  canonicalRoot();
  const paths = ['content/blog', 'public/images/blog'];
  const tracked = git(['diff', '--name-only', '-z', 'HEAD', '--', ...paths]);
  const untracked = git(['ls-files', '--others', '--exclude-standard', '-z', '--', ...paths]);
  const ignored = git(['ls-files', '--others', '--ignored', '--exclude-standard', '-z', '--', ...paths]);
  assert(!tracked && !untracked && !ignored, 'Unpublished or modified content output requires reconciliation before prepare');
}
function preflight(fixture) {
  const root = canonicalRoot(); const slug = slugFor(fixture);
  assert(git(['rev-parse', 'HEAD']).trim() === git(['rev-parse', 'origin/main']).trim(), 'Native publication requires current origin/main');
  trackedClean(); assert(!git(['diff', '--cached', '--name-only', '-z']), 'Index must be clean');
  assert(missing(path.join(root, `content/blog/${slug}.md`)) && missing(path.join(root, `public/images/blog/${slug}`)), 'Publication target already exists');
  assert(publishedStatus().length === 0, 'Preexisting content or image output exists');
}
function manifestFor(fixture, receipt) {
  const slug = slugFor(fixture); const paths = expectedPaths(slug);
  const manifest = JSON.parse(regular(receipt).toString('utf8'));
  assert(manifest && manifest.version === 1 && manifest.slug === slug && Array.isArray(manifest.files), 'Missing materialization success');
  assert(exact(manifest.files.map(x => x.path), paths) && manifest.files.every(x => /^[a-f0-9]{64}$/.test(x.sha256)), 'Unexpected materialized artifact list');
  return { slug, paths, manifest };
}
function verify(fixture, receipt, staged) {
  const root = canonicalRoot(); const { slug, paths, manifest } = manifestFor(fixture, receipt);
  const imageDir = path.join(root, `public/images/blog/${slug}`);
  const dirStat = fs.lstatSync(imageDir);
  assert(dirStat.isDirectory() && !dirStat.isSymbolicLink(), 'Unsafe image directory');
  assert(exact(fs.readdirSync(imageDir), ['hero.webp', 'inline-1.webp', 'inline-2.webp']), 'Unexpected image directory contents');
  for (const item of manifest.files) {
    assert(sha(regular(path.join(root, item.path))) === item.sha256, `Artifact changed: ${item.path}`);
    if (staged) assert(sha(git(['show', `:${item.path}`], null)) === item.sha256, `Staged artifact changed: ${item.path}`);
  }
  trackedClean();
  assert(exact(publishedStatus(), paths), 'Unexpected content or image output');
  const index = git(['diff', '--cached', '--name-only', '-z']).split('\0').filter(Boolean);
  assert(staged ? exact(index, paths) : index.length === 0, 'Unexpected staged files');
}
function verifyCommit(fixture, receipt, base) {
  canonicalRoot(); const { paths, manifest } = manifestFor(fixture, receipt);
  assert(/^[a-f0-9]{40,64}$/.test(base || ''), 'Missing trusted parent');
  const line = git(['rev-list', '--parents', '-n', '1', 'HEAD']).trim().split(' ');
  assert(line.length === 2 && line[1] === base, 'Publication commit parent changed');
  const changed = git(['diff-tree', '--no-commit-id', '--name-only', '--no-renames', '-r', '-z', base, 'HEAD']).split('\0').filter(Boolean);
  assert(exact(changed, paths), 'Publication commit path set changed');
  for (const item of manifest.files) {
    const entry = git(['ls-tree', 'HEAD', '--', item.path]).trim();
    assert(entry.startsWith('100644 blob '), `Unexpected committed mode: ${item.path}`);
    assert(sha(git(['show', `HEAD:${item.path}`], null)) === item.sha256, `Committed artifact changed: ${item.path}`);
  }
}
function cleanup(fixture, receipt, base) {
  const root = canonicalRoot(); const { slug, manifest } = manifestFor(fixture, receipt);
  assert(git(['rev-parse', 'HEAD']).trim() === base, 'Commit state changed; output preserved');
  assert(!git(['diff', '--cached', '--name-only', '-z']), 'Index changed; output preserved');
  const preserved = publishedStatus().filter(file => !manifest.files.some(item => item.path === file));
  const imageDir = path.join(root, `public/images/blog/${slug}`);
  let safeDirectory = true;
  try {
    const st = fs.lstatSync(imageDir); safeDirectory = st.isDirectory() && !st.isSymbolicLink();
    if (!safeDirectory) preserved.push(`public/images/blog/${slug}`);
    else for (const name of fs.readdirSync(imageDir)) {
      const rel = `public/images/blog/${slug}/${name}`;
      if (!manifest.files.some(item => item.path === rel)) preserved.push(rel);
    }
  } catch (e) { if (e.code !== 'ENOENT') throw e; }
  for (const item of manifest.files) {
    if (!safeDirectory && item.path.startsWith(`public/images/blog/${slug}/`)) { preserved.push(item.path); continue; }
    const absolute = path.join(root, item.path);
    if (missing(absolute)) continue;
    const tracked = spawnSync('git', ['ls-files', '--error-unmatch', '--', item.path], { encoding: 'utf8' });
    if (tracked.status === 0) { preserved.push(item.path); continue; }
    if (tracked.status !== 1) throw new Error('Cannot determine artifact ownership');
    try { if (sha(regular(absolute)) !== item.sha256) { preserved.push(item.path); continue; } }
    catch { preserved.push(item.path); continue; }
    fs.unlinkSync(absolute);
  }
  if (safeDirectory) try { fs.rmdirSync(imageDir); } catch (e) { if (!['ENOENT', 'ENOTEMPTY', 'EEXIST'].includes(e.code)) throw e; }
  if (preserved.length) console.error(`NATIVE_OUTPUT_PRESERVED: ${preserved.join(', ')}`);
  else console.log('NATIVE_OUTPUT_CLEANED');
}
module.exports = { preflight, verify, prepareCheck, verifyCommit, cleanup };
if (require.main === module) try {
  const [operation, fixture, receipt, base] = process.argv.slice(2);
  if (operation === 'prepare-check' && !fixture) prepareCheck();
  else if (operation === 'preflight' && fixture && !receipt) preflight(fixture);
  else if (['verify', 'verify-staged'].includes(operation) && fixture && receipt && !base) verify(fixture, receipt, operation === 'verify-staged');
  else if (operation === 'verify-commit' && fixture && receipt && base) verifyCommit(fixture, receipt, base);
  else if (operation === 'cleanup' && fixture && receipt && base) cleanup(fixture, receipt, base);
  else throw new Error('Invalid native output check');
  console.log('NATIVE_OUTPUT_INTEGRITY_PASSED');
} catch (e) { console.error(`NATIVE_OUTPUT_INTEGRITY_FAILED: ${e.message}`); process.exitCode = 1; }
