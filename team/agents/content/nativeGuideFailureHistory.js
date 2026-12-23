'use strict';
// Verify every signed chapter failure before trusting its correction count.
const crypto=require('node:crypto');
const {readInside}=require('../../../lib/guide-files.cjs');
const {hashValue}=require('../../../lib/guide-contract.cjs');
const {verifyReceipt}=require('./nativeGuideEnvelope');
const {historicalBinding}=require('./nativeGuideHistoricalBinding');
const {chapterRequest}=require('./nativeGuidePayload');
const {canonical}=require('./nativeReviewEnvelope');
const {inspectNativeChapter}=require('./nativeGuideVerdicts');
const editorial=require('./guideEditorial');
function failedReport(inspection,page,receipt) {
  const unresolved=inspection.resolution?inspection.resolution.decisions.filter(d=>d.verdict!=='clear').map(d=>({...inspection.resolution.previousFindings[d.index],reason:d.reason})):[];
  return {...inspection.review,findings:[...inspection.review.findings,...unresolved],pass:false,paragraphHashes:editorial.paragraphHashes(page.body),reviewedAt:receipt.issuedAt,reviewer:receipt.reviewerId};
}
function chapterFailureHistory({job,slug,trust,checkout,authorEnvironment,rules,reviewCode,research,outline,context,legacyBinding}) {
  const failures=job.nativeChapterFailures?.[slug]||[];
  if(!Array.isArray(failures)||failures.length>3)throw new Error('Native chapter failure history is invalid');
  let lastFailureReport=null;
  for(const item of failures){
    if(!item||typeof item.file!=='string'||!new RegExp('^chapter-reviews/'+slug+'\\.native-failure-[a-f0-9-]+\\.json$').test(item.file))throw new Error('Native chapter failure history is invalid');
    const proof=JSON.parse(readInside(job.directory,item.file)),p=proof?.request?.payload;
    if(!p||!proof.receipt||proof.request.jobId!==job.id||proof.request.page!==slug||proof.request.authorEnvironment!==authorEnvironment||hashValue(p.research)!==hashValue(research)||hashValue(p.outline)!==hashValue(outline)||hashValue(p.rules)!==hashValue(rules)||item.bodySha256!==crypto.createHash('sha256').update(p.page?.body||'').digest('hex')||!verifyReceipt({request:proof.request,receipt:proof.receipt,trust}))throw new Error('Native chapter failure proof is invalid');
    const binding=historicalBinding({request:proof.request,job,checkout,reviewCode,legacyBinding});
    const expected=chapterRequest({job,page:p.page,context:p.context,research,outline,brief:readInside(job.directory,`chapter-briefs/${slug}.md`),rules,reviewCode:binding.reviewCode,previousReview:p.previousReview,checkout:binding.checkout,leaseFingerprint:proof.request.leaseFingerprint,authorEnvironment});
    if(canonical(expected)!==canonical(proof.request))throw new Error('Native chapter failure request changed');
    if(lastFailureReport&&hashValue(p.previousReview)!==hashValue(lastFailureReport))throw new Error('Native chapter failure history chain changed');
    const inspection=inspectNativeChapter({verdict:proof.receipt.verdict,page:p.page,research:p.research,previous:p.previousReview});
    if(inspection.pass)throw new Error('Native chapter failure proof is invalid');
    lastFailureReport=failedReport(inspection,p.page,proof.receipt);
  }
  return {failures,lastFailureReport};
}
module.exports={failedReport,chapterFailureHistory};
