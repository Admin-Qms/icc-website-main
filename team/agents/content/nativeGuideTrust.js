'use strict';
const crypto=require('node:crypto');
// Existing Guides Cloud reviewer key must never authorize that same Cloud's
// authored Guide. The reviewer registry is source-pinned, not request-supplied.
const GUIDES_REVIEWER_FINGERPRINT='de135a562aae8099fe5916cb2dbdb80c7e77888de8eac4879c4e38a0f67d1906';
function validateTrustedReviewers(keys,authorEnvironment) {
  if(!Array.isArray(keys)||!keys.length||typeof authorEnvironment!=='string'||!authorEnvironment.trim())throw new Error('Independent Guide reviewer key or author environment is not provisioned');
  const ids=new Set(),fingerprints=new Set();
  for(const k of keys){
    if(!k||typeof k.id!=='string'||!k.id.trim()||typeof k.environmentId!=='string'||!k.environmentId.trim()||k.environmentId===authorEnvironment||typeof k.publicKey!=='string'||!k.publicKey.trim()||ids.has(k.id))throw new Error('Independent Guide reviewer identity is invalid');
    let key;try{key=crypto.createPublicKey(k.publicKey);}catch{throw new Error('Independent Guide reviewer key is invalid');}
    if(key.type!=='public'||key.asymmetricKeyType!=='ed25519')throw new Error('Independent Guide reviewer key is invalid');
    const fingerprint=crypto.createHash('sha256').update(key.export({type:'spki',format:'der'})).digest('hex');
    if(fingerprint===GUIDES_REVIEWER_FINGERPRINT||fingerprints.has(fingerprint))throw new Error('Independent Guide reviewer key is not separate');
    ids.add(k.id);fingerprints.add(fingerprint);
  }
  return keys;
}
module.exports={validateTrustedReviewers,GUIDES_REVIEWER_FINGERPRINT};
