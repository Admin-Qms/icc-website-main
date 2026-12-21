'use strict';
// Receipt primitive only: callers must independently validate the live Guide
// assignment, lease and actual reviewer verdict before invoking it. This file
// is not a callback or a publication authorization gate.
const crypto = require('node:crypto');
const { canonical, digest } = require('./nativeReviewEnvelope');
const { validRequest, RECEIPT_VERSION, DOMAIN, verifyReceipt } = require('./nativeGuideEnvelope');
function signReceipt({ request, verdict, reviewerId, reviewerEnvironment, privateKey, trust, now = Date.now() }) {
  if (!validRequest(request) || !verdict || typeof verdict !== 'object' || Array.isArray(verdict) || typeof reviewerId !== 'string' || !reviewerId.trim() || typeof reviewerEnvironment !== 'string' || !reviewerEnvironment.trim() || reviewerEnvironment === request.authorEnvironment || !Number.isFinite(now)) throw new Error('Invalid Guide receipt inputs');
  const key = crypto.createPrivateKey(privateKey);
  if (key.asymmetricKeyType !== 'ed25519') throw new Error('Guide receipt signer must be Ed25519');
  const receipt = { version: RECEIPT_VERSION, requestHash: digest(request), reviewerId, reviewerEnvironment, issuedAt: new Date(now).toISOString(), verdict };
  const signature = crypto.sign(null, Buffer.from(DOMAIN + canonical(receipt)), key).toString('base64');
  const signed = { ...receipt, signature };
  if (!verifyReceipt({ request, receipt: signed, trust, now })) throw new Error('Guide receipt signer is not trusted');
  return signed;
}
module.exports = { signReceipt };
