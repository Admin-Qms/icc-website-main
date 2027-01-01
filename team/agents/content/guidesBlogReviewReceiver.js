'use strict';
// The integration release must pin the Guides CMS certificate and owner-only
// identity paths here. A missing pin leaves the production entry points closed.
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { validateReviewContext } = require('./guidesBlogReviewContext');
const { digest, verifyEnvelope } = require('./nativeReviewEnvelope');
const reviewers = require('./nativeBlogReviewKeys');
const GUIDES_ID = 'icc-guides-reviewer-38aef630-v1';
const configured = Object.freeze({ guidesCertificate: 'exchange-cert.pem', guidesPin: '99ac61ec8d5a6abc3fef675d30913eabe01ce2b167c8fc1084951df1e6534afc' });
function makeReceiver({ exchange, context, pins }) {
  if (!exchange || typeof exchange.receive !== 'function' || typeof exchange.publish !== 'function' || typeof context !== 'function' || !pins?.receive || !pins?.publish || !pins.publicKey) throw Error('Reviewer configuration unavailable');
  function receive() {
    const message=exchange.receive({...pins.receive,type:'request',requestHash:null});
    const input=message.payload;
    validateReviewContext(input,context(input));
    return { revision:message.revision, inputHash:digest(input), input };
  }
  function respond({request,receipt,expectedParent,expiresAt,saveOutcome}) {
    const current=receive();
    if (!request || current.revision!==request.revision || current.inputHash!==request.inputHash) throw Error('Request changed');
    if (receipt?.verdict?.trace?.reviewer!==GUIDES_ID || !verifyEnvelope({envelope:receipt,expectedInput:current.input,pinnedPublicKey:pins.publicKey})) throw Error('Signed receipt mismatch');
    if (saveOutcome) saveOutcome(current,receipt);
    const check=receive();
    if (check.revision!==current.revision || check.inputHash!==current.inputHash) throw Error('Request changed');
    return exchange.publish({...pins.publish,type:'response',requestHash:current.inputHash,payload:receipt,expectedParent,expiresAt});
  }
  function reject({request, findings, expectedParent, expiresAt, saveOutcome}) {
    const current = receive();
    if (!request || request.revision !== current.revision || request.inputHash !== current.inputHash)
      throw Error('Request changed');
    const { validateCorrections } = require('./blogCorrections');
    const notice = validateCorrections({
      kind: 'blog-corrections-v1', inputHash: current.inputHash, findings
    }, current.input);
    const trusted = context(current.input);
    if (!Number.isSafeInteger(expiresAt) || expiresAt <= trusted.now || expiresAt >= trusted.lease.expiresAt)
      throw Error('Invalid correction expiry');
    saveOutcome(current, notice);
    const check = receive();
    if (check.revision !== current.revision || check.inputHash !== current.inputHash) throw Error('Request changed');
    return exchange.publish({...pins.publish, type:'response', requestHash:current.inputHash,
      payload:notice, expectedParent, expiresAt});
  }
  return {receive,respond,reject};
}
function productionReceiver() {
  if (!configured.guidesCertificate || !configured.guidesPin) throw Error('Guides recipient identity is not provisioned');
  if (process.env.ICC_CLOUD_ROUTINE !== '1') throw Error('Cloud mode required');
  const root = '/workspace/icc-guides-cloud-identities';
  const dir = fs.lstatSync(root);
  if (!dir.isDirectory() || dir.isSymbolicLink() || (dir.mode & 0o077) || dir.uid !== process.getuid()) throw Error('Unsafe identity directory');
  const signer = path.join(root,'reviewer-private.pem');
  const stat = fs.lstatSync(signer);
  if (!stat.isFile() || stat.isSymbolicLink() || (stat.mode & 0o077) || stat.uid !== process.getuid()) throw Error('Unsafe signer');
  const pub = reviewers.find(x=>x.id===GUIDES_ID)?.publicKey;
  const key = crypto.createPrivateKey(fs.readFileSync(signer));
  if (!pub || !crypto.createPublicKey(key).equals(crypto.createPublicKey(pub))) throw Error('Signer identity mismatch');
  const exchange = require('../shared/privateReviewGit');
  const { trustedContext } = require('./guidesBlogTrustedContext');
  const repo = require('../shared/config').SITE_ROOT;
  const authorKey = crypto.createPublicKey({key:Buffer.from('MCowBQYDK2VwAyEA5m9DW1aW/LDSRqWmjQfo7t2+G/oSQjTvHzYhhUCkxvc=','base64'),format:'der',type:'spki'}).export({format:'pem',type:'spki'});
  return makeReceiver({exchange,context:trustedContext,pins:{publicKey:pub,receive:{repo,recipientCertificate:path.join(root,configured.guidesCertificate),recipientPin:configured.guidesPin,privateKey:path.join(root,'exchange-private.pem'),expectedSender:'icc-blogs-guide-reviewer-67cf51fcb334-v1',senderPublicKey:authorKey,senderKeyPin:'67cf51fcb334268c92d2963288356991f38f001acd09a81082fcb81bcc1e0a56'},publish:{repo,recipientCertificate:path.join(root,'blogs-exchange-cert.pem'),recipientPin:'2036b575d1c7f3b3eb37c6fae202126cc95aa8c32dda03441b9ab0c636bddb43',senderId:GUIDES_ID,senderPrivateKey:signer,senderKeyPin:crypto.createHash('sha256').update(crypto.createPublicKey(pub).export({type:'spki',format:'der'})).digest('hex')}}});
}
module.exports = { makeReceiver, productionReceiver };
