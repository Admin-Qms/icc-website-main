'use strict';
// The integration release must pin the Guides CMS certificate and owner-only
// identity paths here. A missing pin leaves the production entry points closed.
const crypto = require('node:crypto');
const { validateReviewContext } = require('./guidesBlogReviewContext');
const { digest, verifyEnvelope } = require('./nativeReviewEnvelope');
const reviewers = require('./nativeBlogReviewKeys');
const GUIDES_ID = 'icc-guides-reviewer-38aef630-v1';
const configured = Object.freeze({ guidesCertificate: null, guidesPin: null });
function makeReceiver({ exchange, context, pins }) {
  if (!exchange || typeof exchange.receive !== 'function' || typeof exchange.publish !== 'function' || typeof context !== 'function' || !pins?.receive || !pins?.publish || !pins.publicKey) throw Error('Reviewer configuration unavailable');
  function receive() {
    const message=exchange.receive({...pins.receive,type:'request',requestHash:null});
    const input=message.payload;
    validateReviewContext(input,context(input));
    return { revision:message.revision, inputHash:digest(input), input };
  }
  function respond({request,receipt,expectedParent,expiresAt}) {
    const current=receive();
    if (!request || current.revision!==request.revision || current.inputHash!==request.inputHash) throw Error('Request changed');
    if (receipt?.verdict?.trace?.reviewer!==GUIDES_ID || !verifyEnvelope({envelope:receipt,expectedInput:current.input,pinnedPublicKey:pins.publicKey})) throw Error('Signed receipt mismatch');
    const check=receive();
    if (check.revision!==current.revision || check.inputHash!==current.inputHash) throw Error('Request changed');
    return exchange.publish({...pins.publish,type:'response',requestHash:current.inputHash,payload:receipt,expectedParent,expiresAt});
  }
  return {receive,respond};
}
function productionReceiver() {
  if (!configured.guidesCertificate || !configured.guidesPin) throw Error('Guides recipient identity is not provisioned');
  throw Error('Production identity integration is not configured');
}
module.exports = { makeReceiver, productionReceiver };
