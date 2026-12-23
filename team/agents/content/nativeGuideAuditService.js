'use strict';
// Runtime callers must pin independent reviewer keys and provide real lease and
// identity checks. Signed failures are preserved and consume correction budget.
const path=require('node:path'),crypto=require('node:crypto');
const {readInside}=require('../../../lib/guide-files.cjs');
const {hashValue,hashGuideInputs}=require('../../../lib/guide-contract.cjs');
const {auditRequest}=require('./nativeGuidePayload');
const {inspectNativeAuditReceipt}=require('./nativeGuideAuditCore');
const {verifyNativePredecessors}=require('./nativeGuidePredecessors');
const {auditFailureHistory,passed}=require('./nativeGuideAuditHistory');
function createNativeGuideAuditService({store,manager,trust,loadRules,loadReviewCode,liveIdentity,assertLease,legacyBinding}) {
  if(!store||!manager||!Array.isArray(trust)||![loadRules,loadReviewCode,liveIdentity,assertLease].every(f=>typeof f==='function'))throw new Error('Native Guide audit dependencies are incomplete');
  async function input(id){
    assertLease();const context=manager.getGuideContext(id,null,{complete:true});
    const {job,bundle,research}=manager.readCurrentBundle(id),identity=liveIdentity(),rules=loadRules(),reviewCode=loadReviewCode();
    const verified=verifyNativePredecessors({store,job,slug:null,trust,checkout:identity.checkout,authorEnvironment:identity.authorEnvironment,rules,reviewCode,legacyBinding});
    if(hashValue(verified)!==hashValue(context))throw new Error('Native Guide full context mismatch');
    const outline=JSON.parse(readInside(job.directory,'outline.json'));
    const {failures,previousAudit}=await auditFailureHistory({job,trust,checkout:identity.checkout,authorEnvironment:identity.authorEnvironment,rules,reviewCode,research,outline,legacyBinding});
    if(failures.length>=3)throw new Error('Native Guide audit correction limit exhausted');
    if(previousAudit&&hashGuideInputs(bundle)===previousAudit.inputHash)throw new Error('Native Guide audit inputs must change before re-review');
    if(previousAudit){let disk;try{disk=JSON.parse(readInside(job.directory,'audit.json'));}catch{throw new Error('Native previous audit is missing');}if(hashValue(disk)!==hashValue(previousAudit)||(job.audit&&hashValue(job.audit)!==hashValue(previousAudit)))throw new Error('Native previous audit record changed');}
    else {
      let existing=null;try{existing=JSON.parse(readInside(job.directory,'audit.json'));}catch(e){if(e.code!=='ENOENT')throw e;}
      if(job.audit||existing)throw new Error('Native Guide cannot ignore an unsigned or unrelated previous audit');
    }
    return {job,pages:[bundle.introduction,...bundle.chapters],context,research,outline,chapterReviews:job.chapterReviews,previousAudit,rules,reviewCode,...identity};
  }
  async function request(id){return auditRequest(await input(id));}
  function accept(id,receipt){return store.withJobLock(id,async()=>{
    const x=await input(id),expected=auditRequest(x),audit=await inspectNativeAuditReceipt({...x,receipt,trust});
    assertLease();if(hashValue(auditRequest(await input(id)))!==hashValue(expected))throw new Error('Native Guide audit inputs changed during acceptance');
    if(!passed(audit)){
      const relative=`attempts/native-audit-failure-${crypto.randomUUID()}.json`;
      store.atomic(path.join(x.job.directory,relative),{request:expected,receipt});
      store.atomic(path.join(x.job.directory,'audit.json'),audit);
      store.updateJob(id,{stage:'reviewing',audit,nativeAuditFailures:[...(x.job.nativeAuditFailures||[]),{file:relative,inputHash:audit.inputHash}],generationCompletedAt:null,finalReport:null});return audit;
    }
    store.atomic(path.join(x.job.directory,'audit.native.json'),{request:expected,receipt});
    store.atomic(path.join(x.job.directory,'audit.json'),audit);
    store.updateJob(id,{stage:'reviewing',audit,generationCompletedAt:null,finalReport:null});return audit;
  });}
  return {request,accept};
}
module.exports={createNativeGuideAuditService};
