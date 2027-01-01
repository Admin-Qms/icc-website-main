'use strict';
// Author-side request/receipt operations. This module never signs a review or
// writes Blog state to Git. The unattended wrapper remains disabled until its
// private workspace and transport provisioning have been independently tested.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { SITE_ROOT } = require('../shared/config');
const exchange = require('../shared/privateReviewGit');
const native = require('./nativeBlogReview');
const { digest, verifyEnvelope } = require('./nativeReviewEnvelope');
const reviewers = require('./nativeBlogReviewKeys');
const recipients = require('./nativeBlogExchangeRecipients');
const PRIVATE_DIR = '/workspace/icc-blog-private-state';
function enabled() {
  if (process.env.ICC_CLOUD_ROUTINE !== '1' || process.env.ICC_BLOG_NATIVE_REVIEW !== '1' || process.env.ICC_BLOG_UNATTENDED !== '1') throw new Error('Unattended native Blog Cloud mode required');
  if (!recipients.guides || !recipients.blog) throw new Error('Exchange recipient certificate is not provisioned');
}
function ownedLease() {
  const r = spawnSync(process.execPath, ['team/scripts/native-blog-digest-lease.js'], { cwd: SITE_ROOT, env: process.env, stdio: 'ignore' });
  if (r.status !== 0 || r.error) throw new Error('Current Blog lease not verified');
}
function ownedCheckpoint(fixture) {
  const r = spawnSync(process.execPath, ['team/scripts/native-blog-private-state.js', 'verify'], { cwd: SITE_ROOT, env: process.env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  if (r.status !== 0 || r.error) throw new Error('Private checkpoint not verified');
  let state; try { state = JSON.parse(r.stdout); } catch { throw new Error('Private checkpoint not verified'); }
  if (state.status !== 'resumed' || path.resolve(state.fixture || '') !== path.resolve(fixture)) throw new Error('Private checkpoint assignment mismatch');
}
function recipient(name) {
  const entry = recipients[name];
  if (!entry || typeof entry.certificate !== 'string' || !/^[a-f0-9]{64}$/.test(entry.sha256 || '')) throw new Error('Exchange recipient certificate is not provisioned');
  const root = '/workspace/icc-blog-cloud-identities';
  const st = fs.lstatSync(root);
  if (!st.isDirectory() || st.isSymbolicLink() || (st.mode & 0o077) || (process.getuid && st.uid !== process.getuid())) throw new Error('Exchange identity directory is unsafe');
  const file = path.resolve(root, entry.certificate);
  if (path.dirname(file) !== root) throw new Error('Invalid exchange certificate path');
  return { recipientCertificate: file, recipientPin: entry.sha256 };
}
function privateDirectory() {
  const dir = fs.lstatSync(PRIVATE_DIR);
  if (!dir.isDirectory() || dir.isSymbolicLink() || (dir.mode & 0o077) || (process.getuid && dir.uid !== process.getuid())) throw new Error('Private Blog state unavailable');
  return PRIVATE_DIR;
}
function atomicJson(file, value) {
  const temporary = `${file}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(temporary, JSON.stringify(value), { flag: 'wx', mode: 0o600 });
  try { fs.renameSync(temporary, file); } finally { if (fs.existsSync(temporary)) fs.unlinkSync(temporary); }
}
function planRequest(requestHash, verifiedHash, pending) {
  if (!/^[a-f0-9]{64}$/.test(requestHash || '')) throw new Error('Invalid current request digest');
  if (verifiedHash === requestHash) return 'review-ready';
  if (pending?.requestHash === requestHash) {
    if (pending.status === 'sent' && /^[a-f0-9]{40,64}$/.test(pending.revision || '')) return 'awaiting-review';
    return 'uncertain';
  }
  return 'send';
}
function sendRequest({ fixture, expectedParent }) {
  enabled(); const peer = recipient('guides'); ownedLease(); ownedCheckpoint(fixture);
  const input = native.reviewInput(fixture); const requestHash = digest(input);
  let verifiedHash = null;
  try { verifiedHash = native.verifyManaged(fixture).inputHash; } catch { /* A new review is required. */ }
  if (planRequest(requestHash, verifiedHash, null) === 'review-ready') return { status: 'review-ready', requestHash };
  const dir = privateDirectory(), lock = path.join(dir, 'request-update.lock'), pendingFile = path.join(dir, 'pending-request.json');
  fs.writeFileSync(lock, '', { flag: 'wx', mode: 0o600 });
  try {
    let st = null;
    try { st = fs.lstatSync(pendingFile); } catch (e) { if (e.code !== 'ENOENT') throw e; }
    if (st) {
      if (!st.isFile() || st.isSymbolicLink() || (st.mode & 0o077) || st.size > 4096) throw new Error('Pending request requires reconciliation');
      const pending = JSON.parse(fs.readFileSync(pendingFile));
      if (pending.requestHash === requestHash) {
        if (planRequest(requestHash, null, pending) === 'awaiting-review') return { status: 'awaiting-review', requestHash, revision: pending.revision };
        throw new Error('Prior request outcome is uncertain; reconcile before retry');
      }
      const old = fs.readFileSync(pendingFile), archived = path.join(dir, `pending-${crypto.createHash('sha256').update(old).digest('hex')}.json`);
      try { fs.writeFileSync(archived, old, { flag: 'wx', mode: 0o600 }); }
      catch (e) { if (e.code !== 'EEXIST' || !fs.lstatSync(archived).isFile() || fs.lstatSync(archived).isSymbolicLink() || !fs.readFileSync(archived).equals(old)) throw new Error('Cannot preserve prior request'); }
    }
  const git = spawnSync('git', ['rev-parse', '--git-path', 'icc-blog-lease.json'], { cwd: SITE_ROOT, encoding: 'utf8' });
  if (git.status !== 0 || git.error) throw new Error('Current Blog lease unavailable');
  const lease = JSON.parse(fs.readFileSync(path.resolve(SITE_ROOT, git.stdout.trim())));
  if (!Number.isSafeInteger(lease.expiresAt) || lease.expiresAt <= Date.now()) throw new Error('Current Blog lease expired');
  const expiresAt = Math.min(lease.expiresAt, Date.now() + 3 * 60 * 60 * 1000);
  const parent = expectedParent === 'auto' ? exchange.head({ repo: SITE_ROOT, type: 'request' }) : expectedParent;
  atomicJson(pendingFile, { version: 1, requestHash, status: 'prepared', parent });
  const revision = exchange.publish({ repo: SITE_ROOT, type: 'request', expectedParent: parent, requestHash, payload: input, ...peer, senderId: 'icc-blogs-guide-reviewer-67cf51fcb334-v1', senderPrivateKey: '/workspace/icc-blog-cloud-identities/guide-review-private.pem', senderKeyPin: '67cf51fcb334268c92d2963288356991f38f001acd09a81082fcb81bcc1e0a56', expiresAt });
  ownedLease();
  atomicJson(pendingFile, { version: 1, requestHash, status: 'sent', revision });
  return { status: 'awaiting-review', requestHash, revision, slot: input.slot, checkout: input.checkout };
  } finally { fs.unlinkSync(lock); }
}
function receiveCurrent({ fixture, privateKey }) {
  enabled(); const self = recipient('blog'); ownedLease(); ownedCheckpoint(fixture);
  const input = native.reviewInput(fixture); const requestHash = digest(input);
  const sender = reviewers.find(k => k.id === 'icc-guides-reviewer-38aef630-v1');
  if (!sender || typeof sender.publicKey !== 'string') throw new Error('Guides sender identity unavailable');
  const senderKeyPin = crypto.createHash('sha256').update(crypto.createPublicKey(sender.publicKey).export({ type: 'spki', format: 'der' })).digest('hex');
  const received = exchange.receive({ repo: SITE_ROOT, type: 'response', requestHash, privateKey, ...self, expectedSender: sender.id, senderPublicKey: sender.publicKey, senderKeyPin });
  return {input, requestHash, received};
}
function readCorrections(options) {
  const {input, received} = receiveCurrent(options);
  const { validateCorrections } = require('./blogCorrections');
  const notice = validateCorrections(received.payload, input);
  ownedLease();
  ownedCheckpoint(options.fixture);
  if (digest(native.reviewInput(options.fixture)) !== notice.inputHash) throw Error('Draft changed');
  return {status:'revision-required', findings:notice.findings};
}
function acceptResponse({ fixture, privateKey }) {
  const {input, requestHash, received} = receiveCurrent({fixture, privateKey});
  const receipt = received.payload;
  const matching = Array.isArray(reviewers) && reviewers.filter(k => k && k.id === receipt?.verdict?.trace?.reviewer && typeof k.publicKey === 'string');
  if (!matching || matching.length !== 1 || !verifyEnvelope({ envelope: receipt, expectedInput: input, pinnedPublicKey: matching[0].publicKey })) throw new Error('Independent signed review rejected');
  ownedLease();
  const destination = path.join(path.dirname(path.resolve(fixture)), 'native-review.json');
  const bytes = Buffer.from(JSON.stringify(receipt) + '\n');
  const privateDir = privateDirectory();
  const lock = path.join(privateDir, 'receipt-update.lock');
  fs.writeFileSync(lock, '', { flag: 'wx', mode: 0o600 });
  const tmp = path.join(path.dirname(destination), `.native-review-${crypto.randomUUID()}.tmp`);
  try {
    let previous = null;
    let st = null;
    try { st = fs.lstatSync(destination); } catch (e) { if (e.code !== 'ENOENT') throw e; }
    if (st) {
      if (!st.isFile() || st.isSymbolicLink() || (st.mode & 0o077)) throw new Error('Existing review requires reconciliation');
      previous = fs.readFileSync(destination);
      if (!previous.equals(bytes)) {
        const archived = path.join(privateDir, `receipt-${crypto.createHash('sha256').update(previous).digest('hex')}.json`);
        try { fs.writeFileSync(archived, previous, { flag: 'wx', mode: 0o600 }); }
        catch (e) {
          if (e.code !== 'EEXIST') throw new Error('Cannot preserve prior review');
          const old = fs.lstatSync(archived);
          if (!old.isFile() || old.isSymbolicLink() || (old.mode & 0o077) || !fs.readFileSync(archived).equals(previous)) throw new Error('Cannot preserve prior review');
        }
      }
    }
    if (!previous || !previous.equals(bytes)) {
      fs.writeFileSync(tmp, bytes, { flag: 'wx', mode: 0o600 });
      ownedLease();
      if (previous) {
        const current = fs.lstatSync(destination);
        if (!current.isFile() || current.isSymbolicLink() || (current.mode & 0o077) || !fs.readFileSync(destination).equals(previous)) throw new Error('Review changed concurrently');
      }
      if (!previous) {
        try { fs.lstatSync(destination); throw new Error('Review appeared concurrently'); }
        catch (e) { if (e.code !== 'ENOENT') throw e; }
      }
      fs.renameSync(tmp, destination);
    }
  } finally {
    if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
    fs.unlinkSync(lock);
  }
  native.verifyManaged(fixture);
  return { requestHash, revision: received.revision };
}
module.exports = { sendRequest, acceptResponse, planRequest, readCorrections };
