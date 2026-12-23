'use strict';
// Validate persisted audit and all native predecessor proofs before reuse. The
// caller must separately assert the current remote lease and runtime identity.
const {readInside}=require('../../../lib/guide-files.cjs');
const {hashValue}=require('../../../lib/guide-contract.cjs');
const {canonical}=require('./nativeReviewEnvelope');
const {auditRequest}=require('./nativeGuidePayload');
const {evaluateNativeAudit}=require('./nativeGuideAuditCore');
const {verifyNativePredecessors}=require('./nativeGuidePredecessors');
const {auditFailureHistory}=require('./nativeGuideAuditHistory');
async function verifyNativeAuditProof({store,manager,id,trust,checkout,authorEnvironment,rules,reviewCode,legacyBinding}) {
  const context=manager.getGuideContext(id,null,{complete:true});
  const {job,bundle,research}=manager.readCurrentBundle(id);
  const verified=verifyNativePredecessors({store,job,slug:null,trust,checkout,authorEnvironment,rules,reviewCode,legacyBinding});
  if(hashValue(verified)!==hashValue(context))throw new Error('Native audit predecessor context changed');
  const proof=JSON.parse(readInside(job.directory,'audit.native.json'));
  if(!proof?.request||!proof.receipt)throw new Error('Native audit proof missing');
  const outline=JSON.parse(readInside(job.directory,'outline.json'));
  const history=await auditFailureHistory({job,trust,checkout,authorEnvironment,rules,reviewCode,research,outline,legacyBinding});
  if(hashValue(history.previousAudit)!==hashValue(proof.request.payload?.previousAudit||null))throw new Error('Native audit failure history changed');
  const x={job,pages:[bundle.introduction,...bundle.chapters],context,research,outline,chapterReviews:job.chapterReviews,previousAudit:proof.request.payload?.previousAudit,rules,reviewCode,checkout,leaseFingerprint:proof.request.leaseFingerprint,authorEnvironment};
  if(canonical(auditRequest(x))!==canonical(proof.request))throw new Error('Native audit proof input changed');
  const audit=await evaluateNativeAudit({...x,receipt:proof.receipt,trust});
  const disk=JSON.parse(readInside(job.directory,'audit.json'));
  if(!job.audit||hashValue(audit)!==hashValue(job.audit)||hashValue(audit)!==hashValue(disk))throw new Error('Native audit record differs from its receipt');
  return audit;
}
module.exports={verifyNativeAuditProof};
