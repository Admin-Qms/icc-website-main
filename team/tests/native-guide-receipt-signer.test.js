'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { signReceipt } = require('../agents/content/nativeGuideReceiptSigner');
const { verifyReceipt } = require('../agents/content/nativeGuideEnvelope');
const keys = crypto.generateKeyPairSync('ed25519');
const privateKey = keys.privateKey.export({ type: 'pkcs8', format: 'pem' });
const publicKey = keys.publicKey.export({ type: 'spki', format: 'pem' });
const request = { version:'icc-native-guide-request-v1',stage:'chapter',jobId:'fixture-job',page:'fixture',checkout:'a'.repeat(40),leaseFingerprint:'b'.repeat(64),authorEnvironment:'guide-cloud',payload:{ body:'fixture' } };
const trust = [{ id:'reviewer', environmentId:'blog-cloud', publicKey }];
const args = {request, verdict:{ actual:'reviewed' }, reviewerId:'reviewer', reviewerEnvironment:'blog-cloud', privateKey, trust};
test('guide receipt authenticates the exact request and verdict', () => {
  const receipt = signReceipt(args);
  assert.equal(verifyReceipt({request, receipt, trust}), true);
  assert.equal(verifyReceipt({request:{...request, page:'changed'}, receipt, trust}), false);
  assert.equal(verifyReceipt({request, receipt:{...receipt, verdict:{actual:'changed'}}, trust}), false);
});
test('rejects same environment, malformed request and untrusted signer', () => {
  assert.throws(() => signReceipt({...args, reviewerEnvironment:'guide-cloud'}));
  assert.throws(() => signReceipt({...args, request:{...request, page:null}}));
  assert.throws(() => signReceipt({...args, trust:[]}));
});
