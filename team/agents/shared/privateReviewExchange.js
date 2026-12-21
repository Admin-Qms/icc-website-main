'use strict';
// Authenticated CMS transport; publication approval remains a separate signed
// native review with a different schema and domain.
const fs = require('node:fs');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { canonical, digest } = require('../content/nativeReviewEnvelope');
const MAX_PLAINTEXT = 2 * 1024 * 1024;
const MAX_CIPHERTEXT = 3 * 1024 * 1024;
const VERSION = 'icc-private-review-exchange-v2';
const DOMAIN = 'ICC PRIVATE REVIEW EXCHANGE\u0000';
const MAX_AGE_MS = 3 * 60 * 60 * 1000;
function checkFile(file, privateKey = false) {
  const s = fs.lstatSync(file);
  if (!s.isFile() || s.isSymbolicLink() || (privateKey && ((s.mode & 0o077) || (process.getuid && s.uid !== process.getuid())))) throw new Error('Unsafe exchange key or certificate');
}
function openssl(args, input, maxBuffer) {
  const r = spawnSync('openssl', args, { input, maxBuffer, stdio: ['pipe', 'pipe', 'pipe'] });
  if (r.status !== 0 || r.error) throw new Error('Private exchange operation failed');
  return r.stdout;
}
function pinKey(key, expected) {
  if (!/^[a-f0-9]{64}$/.test(expected || '') || key.asymmetricKeyType !== 'ed25519') throw new Error('Pinned Ed25519 sender required');
  const pub = key.type === 'private' ? crypto.createPublicKey(key) : key;
  const actual = crypto.createHash('sha256').update(pub.export({ type: 'spki', format: 'der' })).digest('hex');
  if (actual !== expected) throw new Error('Sender key does not match pin');
}
function checkCertificate(cert, expectedSha256) {
  checkFile(cert);
  if (!/^[a-f0-9]{64}$/.test(expectedSha256 || '')) throw new Error('Pinned recipient certificate required');
  const der = openssl(['x509', '-in', cert, '-outform', 'DER'], undefined, 128 * 1024);
  const actual = crypto.createHash('sha256').update(der).digest('hex');
  if (actual !== expectedSha256) throw new Error('Recipient certificate does not match pin');
}
function validatePayload(type, requestHash, payload) {
  if (!['request', 'response'].includes(type) || !/^[a-f0-9]{64}$/.test(requestHash || '') || !payload || typeof payload !== 'object' || Array.isArray(payload)) throw new Error('Invalid exchange packet');
  if (type === 'request' && digest(payload) !== requestHash) throw new Error('Request digest mismatch');
  if (type === 'response' && payload.inputHash !== requestHash) throw new Error('Receipt digest mismatch');
}
function validTime(issuedAt, expiresAt, now) {
  return Number.isSafeInteger(issuedAt) && Number.isSafeInteger(expiresAt) && issuedAt <= now + 60000 && expiresAt > now && expiresAt > issuedAt && expiresAt - issuedAt <= MAX_AGE_MS;
}
function seal({ channel = 'blog', type, requestHash, payload, recipientCertificate, recipientPin, senderId, senderPrivateKey, senderKeyPin, issuedAt = Date.now(), expiresAt }) {
  if (!['blog', 'guide'].includes(channel)) throw new Error('Invalid channel');
  validatePayload(type, requestHash, payload); checkCertificate(recipientCertificate, recipientPin); checkFile(senderPrivateKey, true);
  if (typeof senderId !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(senderId) || !validTime(issuedAt, expiresAt, Date.now())) throw new Error('Invalid sender or expiry');
  const key = crypto.createPrivateKey(fs.readFileSync(senderPrivateKey)); pinKey(key, senderKeyPin);
  const statement = { version: VERSION, ...(channel === 'guide' ? { channel } : {}), type, requestHash, payloadHash: digest(payload), sender: senderId, issuedAt, expiresAt };
  const signature = crypto.sign(null, Buffer.from(DOMAIN + canonical(statement)), key).toString('base64');
  const plaintext = Buffer.from(JSON.stringify({ ...statement, payload, signature }));
  if (plaintext.length > MAX_PLAINTEXT) throw new Error('Exchange packet too large');
  const result = openssl(['cms', '-encrypt', '-binary', '-aes-256-gcm', '-outform', 'DER', '-recip', recipientCertificate, '-keyopt', 'rsa_padding_mode:oaep', '-keyopt', 'rsa_oaep_md:sha256'], plaintext, MAX_CIPHERTEXT);
  if (!result.length || result.length > MAX_CIPHERTEXT) throw new Error('Invalid encrypted packet size');
  return result;
}
function open({ channel = 'blog', ciphertext, type, requestHash, recipientCertificate, recipientPin, privateKey, expectedSender, senderPublicKey, senderKeyPin }) {
  if (!['blog', 'guide'].includes(channel)) throw new Error('Invalid channel');
  if (!Buffer.isBuffer(ciphertext) || !ciphertext.length || ciphertext.length > MAX_CIPHERTEXT) throw new Error('Invalid encrypted packet size');
  if (requestHash === null ? type !== 'request' : !/^[a-f0-9]{64}$/.test(requestHash || '')) throw new Error('Expected request digest required');
  checkCertificate(recipientCertificate, recipientPin); checkFile(privateKey, true);
  const key = crypto.createPublicKey(senderPublicKey); pinKey(key, senderKeyPin);
  const plaintext = openssl(['cms', '-decrypt', '-binary', '-inform', 'DER', '-recip', recipientCertificate, '-inkey', privateKey], ciphertext, MAX_PLAINTEXT + 1);
  if (!plaintext.length || plaintext.length > MAX_PLAINTEXT) throw new Error('Invalid decrypted packet size');
  let data; try { data = JSON.parse(plaintext.toString('utf8')); } catch { throw new Error('Invalid exchange packet'); }
  if (!data || Object.keys(data).sort().join(',') !== (channel === 'guide' ? 'channel,expiresAt,issuedAt,payload,payloadHash,requestHash,sender,signature,type,version' : 'expiresAt,issuedAt,payload,payloadHash,requestHash,sender,signature,type,version') || (channel === 'guide' && data.channel !== 'guide') || data.version !== VERSION || data.type !== type || (requestHash !== null && data.requestHash !== requestHash) || data.sender !== expectedSender || !validTime(data.issuedAt, data.expiresAt, Date.now())) throw new Error('Exchange packet identity mismatch');
  validatePayload(data.type, data.requestHash, data.payload);
  if (data.payloadHash !== digest(data.payload) || typeof data.signature !== 'string') throw new Error('Exchange payload mismatch');
  const signature = Buffer.from(data.signature, 'base64');
  const statement = { version: data.version, ...(channel === 'guide' ? { channel: data.channel } : {}), type: data.type, requestHash: data.requestHash, payloadHash: data.payloadHash, sender: data.sender, issuedAt: data.issuedAt, expiresAt: data.expiresAt };
  if (signature.length !== 64 || signature.toString('base64') !== data.signature || !crypto.verify(null, Buffer.from(DOMAIN + canonical(statement)), key, signature)) throw new Error('Exchange sender authentication failed');
  return data.payload;
}
module.exports = { VERSION, MAX_PLAINTEXT, MAX_CIPHERTEXT, MAX_AGE_MS, seal, open };
