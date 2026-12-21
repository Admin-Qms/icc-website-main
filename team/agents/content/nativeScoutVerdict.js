'use strict';

// Verification primitive only. It is deliberately not connected to Scout apply:
// callers must first establish an independently administered trust anchor and a
// one-use challenge store outside the proposer's control.
const crypto = require('node:crypto');

const RULES = ['R1_SCOPE', 'R2_DISTINCT', 'R3_SOURCES', 'R4_ACCURACY', 'R5_FIT'];
const DOMAIN = 'icc-scout-native-verdict-v1\n';
const keysEqual = (obj, keys) => obj && typeof obj === 'object' && !Array.isArray(obj)
  && Object.keys(obj).sort().join('\0') === [...keys].sort().join('\0');

// `packetBytes` must be the exact UTF-8 review request supplied to the reviewer,
// including the proposal, workflow, fetched source evidence, comparison catalog,
// applicable rules and case identifier. A caller must construct it independently
// from live inputs, not accept it from the signed envelope or the proposer.
function verifyNativeVerdict({ envelope, packetBytes, expectedCaseId, challenge, trustedPublicKey, now = Date.now() }) {
  if (!keysEqual(envelope, ['version', 'caseId', 'packetSha256', 'challenge', 'issuedAt', 'expiresAt', 'result', 'signature'])) throw new Error('invalid envelope');
  if (envelope.version !== 1 || typeof expectedCaseId !== 'string' || !expectedCaseId.trim() || envelope.caseId !== expectedCaseId) throw new Error('invalid case');
  if (!Buffer.isBuffer(packetBytes) || !packetBytes.length || typeof challenge !== 'string' || !/^[a-f0-9]{64}$/.test(challenge)) throw new Error('invalid expected context');
  if (envelope.challenge !== challenge || envelope.packetSha256 !== crypto.createHash('sha256').update(packetBytes).digest('hex')) throw new Error('context mismatch');
  const issued = Date.parse(envelope.issuedAt); const expires = Date.parse(envelope.expiresAt);
  if (!Number.isFinite(now) || !Number.isFinite(issued) || !Number.isFinite(expires) || issued > now || expires <= now || expires <= issued || expires - issued > 15 * 60 * 1000) throw new Error('expired or invalid time');
  if (!keysEqual(envelope.result, ['rules', 'findings', 'overlapEvidence']) || !keysEqual(envelope.result.rules, RULES)
    || !RULES.every(k => ['pass', 'fail'].includes(envelope.result.rules[k]))
    || !Array.isArray(envelope.result.findings) || !envelope.result.findings.every(x => typeof x === 'string' && x.trim())
    || !Array.isArray(envelope.result.overlapEvidence)) throw new Error('invalid verdict');
  if (typeof envelope.signature !== 'string' || !/^[A-Za-z0-9+/]{86}==$/.test(envelope.signature)) throw new Error('invalid signature encoding');
  if (Buffer.from(envelope.signature, 'base64').toString('base64') !== envelope.signature) throw new Error('invalid signature encoding');
  const key = trustedPublicKey instanceof crypto.KeyObject ? trustedPublicKey : crypto.createPublicKey(trustedPublicKey);
  if (key.type !== 'public' || key.asymmetricKeyType !== 'ed25519') throw new Error('invalid trusted key');
  const signed = { version: envelope.version, caseId: envelope.caseId, packetSha256: envelope.packetSha256, challenge: envelope.challenge, issuedAt: envelope.issuedAt, expiresAt: envelope.expiresAt, result: envelope.result };
  if (!crypto.verify(null, Buffer.from(DOMAIN + JSON.stringify(signed)), key, Buffer.from(envelope.signature, 'base64'))) throw new Error('signature verification failed');
  // The existing Scout overlap, source, duplicate and policy gates must still run.
  return envelope.result;
}

module.exports = { verifyNativeVerdict };
