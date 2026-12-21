'use strict';
// Guide-only receipt authentication primitive. It is not an editorial approval
// and is not connected to Guide publication. Callers must reconstruct the full
// request from managed state and validate every editorial outcome separately.
const crypto = require('node:crypto');
const { canonical, digest } = require('./nativeReviewEnvelope');
const REQUEST_VERSION = 'icc-native-guide-request-v1';
const RECEIPT_VERSION = 'icc-native-guide-receipt-v1';
const DOMAIN = 'icc-native-guide-receipt-v1\n';
const exact = (o, keys) => o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).length === keys.length && keys.every(k => Object.hasOwn(o, k));
const text = v => typeof v === 'string' && v.trim().length > 0;
function validRequest(r) {
  if (!exact(r, ['version', 'stage', 'jobId', 'page', 'checkout', 'leaseFingerprint', 'authorEnvironment', 'payload']) || r.version !== REQUEST_VERSION || !['chapter', 'whole-guide'].includes(r.stage) || !text(r.jobId) || !text(r.authorEnvironment) || !/^[a-f0-9]{40,64}$/.test(r.checkout || '') || !/^[a-f0-9]{64}$/.test(r.leaseFingerprint || '') || !r.payload || typeof r.payload !== 'object' || Array.isArray(r.payload)) return false;
  if (r.stage === 'chapter' ? !text(r.page) : r.page !== null) return false;
  try { canonical(r); return true; } catch { return false; }
}
// `trust` is supplied only by the caller's pinned registry, never by a receipt.
// A verified signature proves signer and bytes, not correctness or approval.
function verifyReceipt({ request, receipt, trust, now = Date.now() }) {
  try {
    if (!Number.isFinite(now) || !validRequest(request) || !exact(receipt, ['version', 'requestHash', 'reviewerId', 'reviewerEnvironment', 'issuedAt', 'verdict', 'signature']) || receipt.version !== RECEIPT_VERSION || receipt.requestHash !== digest(request) || !text(receipt.reviewerId) || !text(receipt.reviewerEnvironment) || receipt.reviewerEnvironment === request.authorEnvironment || !receipt.verdict || typeof receipt.verdict !== 'object' || Array.isArray(receipt.verdict) || !Number.isFinite(Date.parse(receipt.issuedAt)) || Date.parse(receipt.issuedAt) > now || !text(receipt.signature) || !Array.isArray(trust)) return false;
    const entries = trust.filter(t => t && t.id === receipt.reviewerId && t.environmentId === receipt.reviewerEnvironment && text(t.publicKey));
    if (entries.length !== 1) return false;
    const key = crypto.createPublicKey(entries[0].publicKey);
    if (key.type !== 'public' || key.asymmetricKeyType !== 'ed25519') return false;
    const signature = Buffer.from(receipt.signature, 'base64');
    if (signature.length !== 64 || signature.toString('base64') !== receipt.signature) return false;
    const { signature: ignored, ...signed } = receipt;
    return crypto.verify(null, Buffer.from(DOMAIN + canonical(signed)), key, signature);
  } catch { return false; }
}
module.exports = { REQUEST_VERSION, RECEIPT_VERSION, DOMAIN, validRequest, verifyReceipt };
