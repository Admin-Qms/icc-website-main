#!/usr/bin/env node
'use strict';
// No model/provider dependencies or side effects; safe before lease acquisition.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const recipients = require('../agents/content/nativeBlogExchangeRecipients');
function hash(b) { return crypto.createHash('sha256').update(b).digest('hex'); }
function ownDir(p) { const s = fs.lstatSync(p); if (!s.isDirectory() || s.isSymbolicLink() || (s.mode & 0o077) || (process.getuid && s.uid !== process.getuid())) throw new Error('Private Cloud directory unavailable'); }
function ownKey(p) { const s = fs.lstatSync(p); if (!s.isFile() || s.isSymbolicLink() || (s.mode & 0o077) || (process.getuid && s.uid !== process.getuid())) throw new Error('Private Cloud key unavailable'); return crypto.createPrivateKey(fs.readFileSync(p)); }
function publicCert(dir, entry) {
  if (!entry || typeof entry.certificate !== 'string' || !/^[a-f0-9]{64}$/.test(entry.sha256 || '')) throw new Error('Exchange recipient certificate is not provisioned');
  const p = path.resolve(dir, entry.certificate); if (path.dirname(p) !== dir) throw new Error('Invalid recipient path');
  const s = fs.lstatSync(p); if (!s.isFile() || s.isSymbolicLink()) throw new Error('Unsafe recipient certificate');
  const x = new crypto.X509Certificate(fs.readFileSync(p)); if (hash(x.raw) !== entry.sha256 || x.publicKey.asymmetricKeyType !== 'rsa') throw new Error('Recipient certificate pin mismatch'); return x;
}
try {
  if (process.env.ICC_CLOUD_ROUTINE !== '1' || process.env.ICC_BLOG_NATIVE_REVIEW !== '1' || process.env.ICC_BLOG_UNATTENDED !== '1') throw new Error('Unattended native Blog Cloud mode required');
  const git = (...args) => { const r = spawnSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); if (r.status !== 0 || r.error) throw new Error('Trusted source unavailable'); return r.stdout.trim(); };
  if (fs.realpathSync(git('rev-parse', '--show-toplevel')) !== fs.realpathSync(process.cwd())) throw new Error('Canonical checkout required');
  git('merge-base', '--is-ancestor', 'acd68b1753098b3cdb18271bb2f36753ca729183', 'HEAD');
  git('diff', '--quiet', 'acd68b1753098b3cdb18271bb2f36753ca729183', 'HEAD', '--', 'team/scripts/routine-state.js');
  git('diff', '--quiet'); git('diff', '--cached', '--quiet');
  const identities = '/workspace/icc-blog-cloud-identities', state = '/workspace/icc-blog-private-state'; ownDir(identities); ownDir(state);
  const self = publicCert(identities, recipients.blog); publicCert(identities, recipients.guides);
  const rsa = ownKey(path.join(identities, 'exchange-private.pem'));
  if (hash(crypto.createPublicKey(rsa).export({ format: 'der', type: 'spki' })) !== hash(self.publicKey.export({ format: 'der', type: 'spki' }))) throw new Error('Blog exchange identity mismatch');
  const sender = ownKey(path.join(identities, 'guide-review-private.pem'));
  if (sender.asymmetricKeyType !== 'ed25519' || hash(crypto.createPublicKey(sender).export({ format: 'der', type: 'spki' })) !== '67cf51fcb334268c92d2963288356991f38f001acd09a81082fcb81bcc1e0a56') throw new Error('Blog sender identity mismatch');
  console.log('PRIVATE_BLOG_PREFLIGHT_PASSED');
} catch (e) { console.error(`PRIVATE_BLOG_PREFLIGHT_FAILED: ${e.message}`); process.exitCode = 1; }
