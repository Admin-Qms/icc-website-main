#!/usr/bin/env node
'use strict';
// Run only in the independent reviewer workspace. The Ed25519 private key is
// read from fd 3, never from the request, argv, source tree, or routine state.
const fs = require('node:fs');
const crypto = require('node:crypto');
const { VERSION, canonical, digest, validInput, verifyEnvelope } = require('../agents/content/nativeReviewEnvelope');
try {
  if (process.argv.length !== 4) throw new Error('Usage: native-blog-sign.js request.json verdict.json (private key on fd 3)');
  const readJson = name => {
    if (!fs.lstatSync(name).isFile()) throw new Error('Review input must be a regular file');
    return JSON.parse(fs.readFileSync(name, 'utf8'));
  };
  const input = readJson(process.argv[2]); const verdict = readJson(process.argv[3]);
  if (!validInput(input)) throw new Error('Invalid complete review input');
  const material = fs.readFileSync(3);
  let privateKey;
  try { privateKey = crypto.createPrivateKey(material); } finally { material.fill(0); }
  if (privateKey.asymmetricKeyType !== 'ed25519') throw new Error('An Ed25519 signing key is required');
  const payload = { version: VERSION, inputHash: digest(input), verdict };
  const envelope = { ...payload, signature: crypto.sign(null, Buffer.from(canonical(payload)), privateKey).toString('base64') };
  const publicKey = crypto.createPublicKey(privateKey).export({ type: 'spki', format: 'pem' });
  if (!verifyEnvelope({ envelope, expectedInput: input, pinnedPublicKey: publicKey })) throw new Error('Review is incomplete, unsupported, invalid, or not passing');
  process.stdout.write(`${JSON.stringify(envelope)}\n`);
} catch (error) {
  console.error(`NATIVE_SIGN_FAILED: ${error.message}`);
  process.exitCode = 1;
}
