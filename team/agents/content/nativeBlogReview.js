'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { digest, verifyEnvelope } = require('./nativeReviewEnvelope');
const { TEAM_ROOT, SITE_ROOT, CONTENT_DIR, BLOG_IMAGE_DIR, BLOG_AUTHOR, SITE_URL } = require('../shared/config');
const { todayLocal, normalizeBody, listPosts, slugify } = require('../shared/contentStore');
const trustedKeys = require('./nativeBlogReviewKeys');
const hash = value => crypto.createHash('sha256').update(value).digest('hex');
function regular(file) {
  if (!fs.lstatSync(file).isFile()) throw new Error('Native review input must be a regular file');
  return fs.readFileSync(file);
}
function git(...args) { return execFileSync('git', args, { cwd: SITE_ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim(); }
function reviewInput(fixture) {
  if (process.env.ICC_CLOUD_ROUTINE !== '1') throw new Error('Native Blog review requires Cloud mode');
  // Test overrides must not let a production request omit published posts or images.
  for (const [actual, expected] of [[CONTENT_DIR, path.join(SITE_ROOT, 'content/blog')], [BLOG_IMAGE_DIR, path.join(SITE_ROOT, 'public/images/blog')], [process.env.BLOG_DRAFT_DIR || path.join(TEAM_ROOT, 'drafts/blog'), path.join(TEAM_ROOT, 'drafts/blog')]]) {
    if (path.resolve(actual) !== path.resolve(expected) || fs.realpathSync(actual) !== fs.realpathSync(expected)) throw new Error('Native Blog review requires canonical managed paths');
  }
  const assignment = require('./sessionImages').blogAssignment(fixture);
  const { draft, body } = assignment;
  const slug = draft.slug || slugify(draft.title);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new Error('Invalid managed Blog slug');
  // Prior published content must match the checkout. The one local target is
  // allowed only because the normal wrapper materializes it before its final check.
  git('diff', '--quiet', 'HEAD', '--', 'content/blog');
  const untracked = git('ls-files', '--others', '-z', '--', 'content/blog').split('\0').filter(Boolean);
  if (untracked.some(name => name !== `content/blog/${slug}.md`)) throw new Error('Unexpected local Blog content');
  const slot = todayLocal();
  if (draft.slotDate !== slot) throw new Error('Native Blog review requires the current Toronto slot');
  const lease = JSON.parse(regular(path.resolve(SITE_ROOT, git('rev-parse', '--git-path', 'icc-blog-lease.json'))).toString('utf8'));
  if (typeof lease.token !== 'string' || !lease.token || !Number.isFinite(lease.expiresAt) || lease.expiresAt <= Date.now()) throw new Error('Current Blog lease is absent or expired');
  const teamFile = name => regular(path.join(TEAM_ROOT, name)).toString('utf8');
  return {
    assignment: { draft, fileHash: hash(regular(path.resolve(fixture))), brief: regular(path.join(assignment.directory, 'brief.md')).toString('utf8'), author: BLOG_AUTHOR, siteUrl: SITE_URL },
    slot, checkout: git('rev-parse', 'HEAD'), run: hash(lease.token),
    title: draft.title, meta: draft.metaDescription, body,
    normalizedBody: normalizeBody(body, draft.title),
    comparisons: listPosts().filter(p => p.slug !== slug).slice(-15).map(p => ({ slug: p.slug, title: p.title, body: p.body, raw: regular(path.join(CONTENT_DIR, `${p.slug}.md`)).toString('utf8') })),
    rubric: [regular(path.join(SITE_ROOT, 'AGENTS.md')).toString('utf8'), regular(path.join(SITE_ROOT, '.agents/skills/write-blog-article/SKILL.md')).toString('utf8'), ...['ROUTINE.md', 'data/writing-rules.md', 'data/external-link-bank.json', 'agents/shared/contentStore.js', 'agents/content/plagiarismChecker.js', 'agents/content/contentQA.js', 'agents/content/reviewContracts.js', 'agents/content/originalityEvidence.js'].map(name => `--- ${name} ---\n${teamFile(name)}`)].join('\n'),
    facts: teamFile('data/standards-facts.json'), capabilities: teamFile('data/software-capabilities.json'),
  };
}
function verifyManaged(fixture) {
  const input = reviewInput(fixture);
  const receiptPath = path.join(path.dirname(path.resolve(fixture)), 'native-review.json');
  const envelope = JSON.parse(regular(receiptPath).toString('utf8'));
  const matching = Array.isArray(trustedKeys) && trustedKeys.filter(k => k && k.id === envelope?.verdict?.trace?.reviewer && typeof k.publicKey === 'string');
  if (!matching || matching.length !== 1 || !verifyEnvelope({ envelope, expectedInput: input, pinnedPublicKey: matching[0].publicKey })) throw new Error('Native Blog review is missing, untrusted, stale or failed');
  return { inputHash: digest(input), verdict: envelope.verdict };
}
module.exports = { reviewInput, verifyManaged };
