'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { canonical, digest } = require('../agents/content/nativeReviewEnvelope');
const { REQUEST_VERSION, RECEIPT_VERSION, DOMAIN, validRequest, verifyReceipt } = require('../agents/content/nativeGuideEnvelope');
const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
const trust = [{ id: 'independent-test-reviewer', environmentId: 'test-reviewer-cloud', publicKey: publicKey.export({ type: 'spki', format: 'pem' }) }];
const request = () => ({ version: REQUEST_VERSION, stage: 'chapter', jobId: 'test-job', page: 'first', checkout: 'a'.repeat(40), leaseFingerprint: 'b'.repeat(64), authorEnvironment: 'test-author-cloud', payload: { body: 'Reviewed test body', evidence: ['source'], predecessor: null } });
function sign(req, verdict = { claims: 'passed' }) {
  const signed = { version: RECEIPT_VERSION, requestHash: digest(req), reviewerId: trust[0].id, reviewerEnvironment: trust[0].environmentId, issuedAt: new Date().toISOString(), verdict };
  return { ...signed, signature: crypto.sign(null, Buffer.from(DOMAIN + canonical(signed)), privateKey).toString('base64') };
}
test('separate pinned reviewer authenticates an exact request', () => {
  const r = request(), receipt = sign(r); assert.equal(validRequest(r), true); assert.equal(verifyReceipt({ request: r, receipt, trust }), true);
});
test('changed text, context, lease, job or checkout rejects an old receipt', () => {
  const r = request(), receipt = sign(r);
  for (const altered of [{...r,payload:{...r.payload,body:'Changed'}},{...r,payload:{...r.payload,predecessor:'changed'}},{...r,leaseFingerprint:'c'.repeat(64)},{...r,jobId:'other'},{...r,checkout:'d'.repeat(40)}]) assert.equal(verifyReceipt({request:altered,receipt,trust}),false);
});
test('missing trust, author-as-reviewer, forged signer and malformed receipts fail closed', () => {
  const r=request(), receipt=sign(r);
  assert.equal(verifyReceipt({request:r,receipt,trust:[]}),false);
  const sameCloud={...r,authorEnvironment:trust[0].environmentId};
  assert.equal(verifyReceipt({request:sameCloud,receipt:sign(sameCloud),trust}),false);
  assert.equal(verifyReceipt({request:r,receipt,trust,now:NaN}),false);
  assert.equal(verifyReceipt({request:r,receipt:{...receipt,reviewerId:'attacker'},trust}),false);
  assert.equal(verifyReceipt({request:r,receipt:{...receipt,signature:'bad'},trust}),false);
  assert.equal(verifyReceipt({request:r,receipt:{...receipt,extra:true},trust}),false);
  assert.equal(verifyReceipt({request:r,receipt,trust:[...trust,...trust]}),false);
});
test('signature verification is not editorial acceptance', () => {
  const r=request(), receipt=sign(r,{claims:'failed',findings:['unsupported claim']});
  assert.equal(verifyReceipt({request:r,receipt,trust}),true);
  assert.equal(receipt.verdict.claims,'failed');
});

test('stage and page shape are bound and malformed requests fail', () => {
  const r={...request(),stage:'whole-guide',page:null},receipt=sign(r);
  assert.equal(verifyReceipt({request:r,receipt,trust}),true);
  assert.equal(verifyReceipt({request:{...r,page:'first'},receipt,trust}),false);
  assert.equal(verifyReceipt({request:{...r,stage:'chapter'},receipt,trust}),false);
});
