'use strict';
// Revalidates stored independent chapter attestations against current managed
// bytes. Current remote lease and trusted runtime identity are separate checks.
const { readInside }=require('../../../lib/guide-files.cjs');
const { parseGuidePage,hashValue }=require('../../../lib/guide-contract.cjs');
const { canonical }=require('./nativeReviewEnvelope');
const { chapterRequest }=require('./nativeGuidePayload');
const { verifyReceipt }=require('./nativeGuideEnvelope');
const { validateNativeChapter }=require('./nativeGuideVerdicts');
const editorial=require('./guideEditorial');
const {chapterFailureHistory}=require('./nativeGuideFailureHistory');
const {historicalBinding}=require('./nativeGuideHistoricalBinding');
function verifyNativePredecessors({store,job,slug,trust,checkout,authorEnvironment,rules,reviewCode,legacyBinding}) {
  const order=[...job.manifest.chapters.map(c=>c.slug),job.manifest.slug],end=slug===null?order.length:order.indexOf(slug);
  if(end<0)throw new Error('Unknown native Guide page');
  const research=JSON.parse(readInside(job.directory,'research.json')),outline=JSON.parse(readInside(job.directory,'outline.json'));
  let context=job.initialContext;
  for(const previous of order.slice(0,end)) {
    const saved=job.chapterReviews?.[previous];if(!saved?.pass)throw new Error('Native predecessor is not passing');
    const proof=JSON.parse(readInside(job.directory,`chapter-reviews/${previous}.native.json`));
    if(!proof?.request || !proof.receipt)throw new Error('Native predecessor receipt is missing');
    const page=parseGuidePage(readInside(job.directory,store.pageFile(job,previous))),brief=readInside(job.directory,`chapter-briefs/${previous}.md`);
    const history=chapterFailureHistory({job,slug:previous,trust,checkout,authorEnvironment,rules,reviewCode,research,outline,context,legacyBinding});
    if(history.lastFailureReport && hashValue(proof.request.payload?.previousReview)!==hashValue(history.lastFailureReport))throw new Error('Native predecessor failure history changed');
    if(!history.lastFailureReport && proof.request.payload?.previousReview?.pass===false)throw new Error('Native predecessor failure history is missing');
    const binding=historicalBinding({request:proof.request,job,checkout,reviewCode,legacyBinding});
    const expected=chapterRequest({job,page,context,research,outline,brief,rules,reviewCode:binding.reviewCode,previousReview:proof.request.payload?.previousReview,checkout:binding.checkout,leaseFingerprint:proof.request.leaseFingerprint,authorEnvironment});
    if(!verifyReceipt({request:expected,receipt:proof.receipt,trust}) || canonical(expected)!==canonical(proof.request))throw new Error('Native predecessor receipt is invalid or stale');
    const result=validateNativeChapter({verdict:proof.receipt.verdict,page,research,previous:expected.payload.previousReview});
    const deterministic=editorial.checkPageContent(page,job.pagePlans[previous],research);if(!deterministic.pass)throw new Error('Native predecessor fails deterministic checks');
    if(saved.inputHash!==editorial.chapterInputHash(page,job.pagePlans[previous],research,context) || saved.contentHash!==editorial.pageContentHash(page,job.pagePlans[previous],research))throw new Error('Native predecessor content or context changed');
    for(const [key,value] of Object.entries(result.review))if(hashValue(saved[key])!==hashValue(value))throw new Error('Native predecessor saved review differs from its receipt');
    context=editorial.updateGuideContext(context,page,result.review);
    if(saved.outputContextHash!==hashValue(context))throw new Error('Native predecessor output context changed');
  }
  return context;
}
module.exports={verifyNativePredecessors};
