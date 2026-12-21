'use strict';
// Verify every signed whole-guide failure before trusting its correction count.
const {readInside}=require('../../../lib/guide-files.cjs');
const {hashValue}=require('../../../lib/guide-contract.cjs');
const {canonical}=require('./nativeReviewEnvelope');
const {auditRequest}=require('./nativeGuidePayload');
const {inspectNativeAuditReceipt}=require('./nativeGuideAuditCore');
const passed=a=>['claims','consistency','repetition'].every(k=>a[k]==='passed')&&Array.isArray(a.unresolvedFindings)&&!a.unresolvedFindings.length;
async function auditFailureHistory({job,trust,checkout,authorEnvironment,rules,reviewCode,research,outline}) {
  const failures=job.nativeAuditFailures||[];if(!Array.isArray(failures)||failures.length>3)throw new Error('Native audit failure history is invalid');
  let previousAudit=null;
  for(const item of failures){
    if(!item||typeof item.file!=='string'||!/^attempts\/native-audit-failure-[a-f0-9-]+\.json$/.test(item.file))throw new Error('Native audit failure history is invalid');
    const proof=JSON.parse(readInside(job.directory,item.file)),p=proof?.request?.payload;
    if(!p||!proof.receipt||proof.request.jobId!==job.id||proof.request.checkout!==checkout||proof.request.authorEnvironment!==authorEnvironment||hashValue(p.research)!==hashValue(research)||hashValue(p.outline)!==hashValue(outline)||hashValue(p.rules)!==hashValue(rules)||hashValue(p.reviewCode)!==hashValue(reviewCode)||hashValue(p.previousAudit)!==hashValue(previousAudit))throw new Error('Native audit failure proof is invalid');
    const old={job:{...job,manifest:p.manifest,topic:p.topic,productionSlotId:p.slot},pages:p.pages,context:p.context,research:p.research,outline:p.outline,chapterReviews:p.chapterReviews,previousAudit:p.previousAudit,rules:p.rules,reviewCode:p.reviewCode,checkout,leaseFingerprint:proof.request.leaseFingerprint,authorEnvironment};
    if(canonical(auditRequest(old))!==canonical(proof.request))throw new Error('Native audit failure request changed');
    const oldAudit=await inspectNativeAuditReceipt({...old,receipt:proof.receipt,trust});
    if(passed(oldAudit)||item.inputHash!==oldAudit.inputHash||(previousAudit&&previousAudit.inputHash===oldAudit.inputHash))throw new Error('Native audit failure proof is invalid');
    previousAudit=oldAudit;
  }
  return {failures,previousAudit};
}
module.exports={auditFailureHistory,passed};
