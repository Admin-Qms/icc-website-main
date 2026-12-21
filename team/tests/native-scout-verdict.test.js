'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { verifyNativeVerdict } = require('../agents/content/nativeScoutVerdict');

test('verdict is bound to the exact packet, challenge and independent key', () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  const other = crypto.generateKeyPairSync('ed25519');
  const packetBytes = Buffer.from('{"case":"case-1","sources":["fetched text"],"comparison":[]}');
  const challenge = 'ab'.repeat(32); const now = Date.parse('2026-12-20T12:00:00Z');
  const signed = { version: 1, caseId: 'case-1', packetSha256: crypto.createHash('sha256').update(packetBytes).digest('hex'), challenge,
    issuedAt: '2026-12-20T11:59:00Z', expiresAt: '2026-12-20T12:05:00Z',
    result: { rules: Object.fromEntries(['R1_SCOPE', 'R2_DISTINCT', 'R3_SOURCES', 'R4_ACCURACY', 'R5_FIT'].map(k => [k, 'pass'])), findings: [], overlapEvidence: [] } };
  const envelope = { ...signed, signature: crypto.sign(null, Buffer.from('icc-scout-native-verdict-v1\n' + JSON.stringify(signed)), privateKey).toString('base64') };
  const args = { envelope, packetBytes, expectedCaseId: 'case-1', challenge, trustedPublicKey: publicKey, now };
  assert.deepEqual(verifyNativeVerdict(args), signed.result);
  assert.throws(() => verifyNativeVerdict({ ...args, packetBytes: Buffer.from('changed') }), /context mismatch/);
  assert.throws(() => verifyNativeVerdict({ ...args, challenge: 'cd'.repeat(32) }), /context mismatch/);
  assert.throws(() => verifyNativeVerdict({ ...args, trustedPublicKey: other.publicKey }), /signature verification failed/);
  assert.throws(() => verifyNativeVerdict({ ...args, now: Date.parse('2026-12-20T12:05:00Z') }), /expired/);
  assert.throws(() => verifyNativeVerdict({ ...args, envelope: { ...envelope, caseId: 'case-2' } }), /invalid case/);
  assert.throws(() => verifyNativeVerdict({ ...args, trustedPublicKey: privateKey }), /invalid trusted key/);
  const changedResult = { ...signed.result, rules: { ...signed.result.rules, R2_DISTINCT: 'fail' } };
  assert.throws(() => verifyNativeVerdict({ ...args, envelope: { ...envelope, result: changedResult } }), /signature verification failed/);
  assert.throws(() => verifyNativeVerdict({ ...args, envelope: { ...envelope, result: { ...signed.result, rules: { R1_SCOPE: 'pass' } } } }), /invalid verdict/);
  assert.throws(() => verifyNativeVerdict({ ...args, envelope: { ...envelope, signature: 'not-base64' } }), /invalid signature encoding/);
});
