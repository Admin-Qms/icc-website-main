'use strict';
// Ciphertext-only two-branch transport. Branch access controls must restrict
// request and response writers independently before any real handoff is enabled.
const { spawnSync } = require('node:child_process');
const exchange = require('./privateReviewExchange');
const REFS = Object.freeze({ request: 'refs/heads/icc-blog-private-review-request', response: 'refs/heads/icc-blog-private-review-response' });
const GUIDE_REFS = Object.freeze({ request: 'refs/heads/icc-guide-private-review-request', response: 'refs/heads/icc-guide-private-review-response' });
const MARKER = '{"git":{"deploymentEnabled":false}}\n';
function git(repo, args, { input, missing = false, binary = false } = {}) {
  const r = spawnSync('git', args, { cwd: repo, input, encoding: binary ? null : 'utf8', env: { ...process.env, GIT_TERMINAL_PROMPT: '0' }, maxBuffer: 4 * 1024 * 1024 });
  if (missing && r.status === 2) return null;
  if (r.status !== 0 || r.error) throw new Error('Private exchange Git operation failed');
  return binary ? r.stdout : r.stdout.trim();
}
function refFor(type, channel) { if (!['blog','guide'].includes(channel)) throw new Error('Invalid exchange channel'); const refs = channel === 'guide' ? GUIDE_REFS : REFS; if (!Object.hasOwn(refs, type)) throw new Error('Invalid exchange direction'); return refs[type]; }
function current(repo, ref) {
  const result = git(repo, ['ls-remote', '--exit-code', '--heads', 'origin', ref], { missing: true });
  if (result === null) return null;
  const lines = result.split('\n'); const parts = lines[0].split('\t');
  if (lines.length !== 1 || parts.length !== 2 || parts[1] !== ref || !/^[a-f0-9]{40,64}$/.test(parts[0])) throw new Error('Ambiguous exchange ref');
  return parts[0];
}
function readCommit(repo, ref, revision) {
  const local = `refs/remotes/origin/${ref.slice('refs/heads/'.length)}`;
  git(repo, ['fetch', '-q', '--no-tags', 'origin', `+${ref}:${local}`]);
  if (git(repo, ['rev-parse', local]) !== revision) throw new Error('Exchange ref changed');
  const entries = git(repo, ['ls-tree', '-z', revision], { binary: true }).toString('utf8').split('\0').filter(Boolean);
  if (entries.length !== 2 || !entries.some(x => /^100644 blob [a-f0-9]+\tenvelope\.der$/.test(x)) || !entries.some(x => /^100644 blob [a-f0-9]+\tvercel\.json$/.test(x))) throw new Error('Invalid exchange tree');
  if (git(repo, ['show', `${revision}:vercel.json`], { binary: true }).toString() !== MARKER) throw new Error('Invalid exchange deployment marker');
  const ciphertext = git(repo, ['show', `${revision}:envelope.der`], { binary: true });
  if (!ciphertext.length || ciphertext.length > exchange.MAX_CIPHERTEXT) throw new Error('Invalid exchange ciphertext');
  return ciphertext;
}
function publish({ channel = 'blog', repo, type, expectedParent, requestHash, payload, recipientCertificate, recipientPin, senderId, senderPrivateKey, senderKeyPin, expiresAt }) {
  const ref = refFor(type, channel);
  if (expectedParent !== null && !/^[a-f0-9]{40,64}$/.test(expectedParent || '')) throw new Error('Expected exchange revision required');
  const ciphertext = exchange.seal({ channel, type, requestHash, payload, recipientCertificate, recipientPin, senderId, senderPrivateKey, senderKeyPin, expiresAt });
  const actual = current(repo, ref);
  if (actual !== expectedParent) throw new Error('Stale exchange revision');
  if (actual) readCommit(repo, ref, actual);
  const encryptedBlob = git(repo, ['hash-object', '-w', '--stdin'], { input: ciphertext });
  const markerBlob = git(repo, ['hash-object', '-w', '--stdin'], { input: MARKER });
  const tree = git(repo, ['mktree'], { input: `100644 blob ${encryptedBlob}\tenvelope.der\n100644 blob ${markerBlob}\tvercel.json\n` });
  const commit = git(repo, ['-c', 'user.name=ICC private exchange', '-c', 'user.email=content@isocertificationconsultants.ca', 'commit-tree', tree, ...(actual ? ['-p', actual] : []), '-m', `ICC encrypted ${type}`]);
  git(repo, ['push', '-q', 'origin', `${commit}:${ref}`]);
  return commit;
}
function receive({ channel = 'blog', repo, type, requestHash, recipientCertificate, recipientPin, privateKey, expectedSender, senderPublicKey, senderKeyPin }) {
  const ref = refFor(type, channel); const revision = current(repo, ref);
  if (!revision) throw new Error('Exchange packet unavailable');
  const ciphertext = readCommit(repo, ref, revision);
  return { revision, payload: exchange.open({ channel, ciphertext, type, requestHash, recipientCertificate, recipientPin, privateKey, expectedSender, senderPublicKey, senderKeyPin }) };
}
function head({ repo, type, channel = 'blog' }) { return current(repo, refFor(type, channel)); }
module.exports = { REFS, GUIDE_REFS, publish, receive, head };
