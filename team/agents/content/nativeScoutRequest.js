'use strict';

// The independent reviewer public key is pinned in this release.
const REVIEWERS = Object.freeze({ "icc-guides-reviewer-38aef630-v1": "-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEAUUGz5pjPfy+Mfp+cFpSsnWhPSXCHIRTTdGYZ1joPJWg=\n-----END PUBLIC KEY-----\n" });
const fs = require('node:fs');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { verifyNativeVerdict } = require('./nativeScoutVerdict');

function checked(cmd, args) {
  const p = spawnSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } });
  if (p.status !== 0) throw new Error('native Scout context unavailable');
  return p.stdout.trim();
}

function liveContext({ requirePublication = false } = {}) {
  if (process.env.ICC_CLOUD_ROUTINE !== '1') throw new Error('native Scout requires ICC_CLOUD_ROUTINE=1');
  if (process.env.GUIDE_QUEUE_PATH || process.env.GUIDE_CONTENT_DIR) throw new Error('native Scout requires canonical guide paths');
  if (checked('git', ['ls-files', '--others', '--exclude-standard', '--', 'content/guides']).length) throw new Error('untracked guide content');
  // This checks the current remote lease owner and expiry; do not expose its token.
  checked(process.execPath, ['team/scripts/routine-state.js', 'assert-lock', '--kind', 'scout']);
  if (requirePublication) checked(process.execPath, ['team/scripts/routine-state.js', 'assert-lock', '--kind', 'publish']);
  const head = checked('git', ['rev-parse', 'HEAD']);
  checked('git', ['ls-files', '--error-unmatch', '--', 'team/pm.js', 'team/agents/content/scoutCLI.js', 'team/agents/content/topicScout.js', 'team/agents/content/nativeScoutRequest.js', 'team/agents/content/nativeScoutVerdict.js', 'team/agents/content/reviewContracts.js', 'team/scripts/routine-state.js', 'team/scripts/scheduled-scout-run.sh']);
  const dirty = checked('git', ['status', '--porcelain', '--untracked-files=no']);
  if (dirty) throw new Error('native Scout requires a clean tracked checkout');
  const leasePath = checked('git', ['rev-parse', '--git-path', 'icc-scout-lease.json']);
  const lease = JSON.parse(fs.readFileSync(leasePath, 'utf8'));
  if (typeof lease.token !== 'string' || !lease.token || !Number.isFinite(lease.expiresAt) || lease.expiresAt <= Date.now()) throw new Error('native Scout lease unavailable');
  const leaseFingerprint = crypto.createHash('sha256').update(lease.token).digest('hex');
  return { head, leaseFingerprint };
}

function validateProposals(proposals, status) {
  if (!proposals || !Array.isArray(proposals.blogKeywords) || proposals.blogKeywords.length || !Array.isArray(proposals.topicSources) || proposals.topicSources.length
    || !Array.isArray(proposals.guideTopics) || proposals.guideTopics.length !== 1 || status.guides.pendingReview.length) throw new Error('native Scout requires one new guide and no other changes or pending reviews');
}

function buildRequest({ context, system, user, schema, pages }) {
  const payload = JSON.parse(user);
  if (!payload?.proposal?.id || !Array.isArray(pages) || !pages.length) throw new Error('native Scout review context incomplete');
  // Include the complete actual fetcher output, not just excerpts, in source order.
  const request = { version: 1, caseId: payload.proposal.id, checkout: context.head, leaseFingerprint: context.leaseFingerprint,
    system, payload, schema, fetchedSources: pages.map(({ url, name, context: sourceContext, trusted, reachable, status, text }) => ({ url, name, context: sourceContext, trusted, reachable, status, text })) };
  return Buffer.from(JSON.stringify(request));
}

function verifyReceipt({ requestBytes, envelope, reviewerId, context }) {
  if (!Object.hasOwn(REVIEWERS, reviewerId)) throw new Error('native Scout reviewer not provisioned');
  const request = JSON.parse(requestBytes.toString('utf8'));
  const result = verifyNativeVerdict({ envelope, packetBytes: requestBytes, expectedCaseId: request.caseId, challenge: context.leaseFingerprint, trustedPublicKey: REVIEWERS[reviewerId] });
  if (!Object.values(result.rules).every(value => value === 'pass') || result.overlapEvidence.length || result.findings.length) throw new Error('native Scout review did not pass every rule');
  return result;
}

function receiptId(envelope) {
  return crypto.createHash('sha256').update(Buffer.from(envelope.signature, 'base64')).digest('hex');
}

module.exports = { liveContext, validateProposals, buildRequest, verifyReceipt, receiptId };
