'use strict';
// Isolated service, not connected to the Guide CLI or wrapper. Production must
// provide canonical loaders, pinned trust, remote lease assertions and verified
// predecessor receipts. A caller may not turn these requirements into defaults.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {readInside}=require('../../../lib/guide-files.cjs');
const {parseGuidePage,hashValue}=require('../../../lib/guide-contract.cjs');
const {chapterRequest}=require('./nativeGuidePayload');
const {evaluateNativeChapter}=require('./nativeGuideChapterCore');
const {verifyNativePredecessors}=require('./nativeGuidePredecessors');
const {verifyReceipt}=require('./nativeGuideEnvelope');
const {inspectNativeChapter}=require('./nativeGuideVerdicts');
const {failedReport,chapterFailureHistory}=require('./nativeGuideFailureHistory');
const {countGuideWords}=require('../../../lib/guide-contract.cjs');
const editorial=require('./guideEditorial');
function createNativeGuideChapterService({store,manager,trust,loadRules,loadReviewCode,liveIdentity,assertLease}) {
  if(!store||!manager||!Array.isArray(trust)||!['function'].every(t=>typeof loadRules===t&&typeof loadReviewCode===t&&typeof liveIdentity===t&&typeof assertLease===t))throw new Error('Native Guide dependencies are incomplete');
  function input(id,slug) {
    assertLease();
    const job=store.loadJob(id),context=manager.getGuideContext(id,slug),identity=liveIdentity(),rules=loadRules(),reviewCode=loadReviewCode();
    const verified=verifyNativePredecessors({store,job,slug,trust,checkout:identity.checkout,authorEnvironment:identity.authorEnvironment,rules,reviewCode});
    if(hashValue(verified)!==hashValue(context))throw new Error('Native predecessor context mismatch');
    const page=parseGuidePage(readInside(job.directory,store.pageFile(job,slug)));
    const research=JSON.parse(readInside(job.directory,'research.json')),outline=JSON.parse(readInside(job.directory,'outline.json'));
    const {failures,lastFailureReport}=chapterFailureHistory({job,slug,trust,checkout:identity.checkout,authorEnvironment:identity.authorEnvironment,rules,reviewCode,research,outline,context});
    if(failures.length>=3)throw new Error('Native chapter correction limit exhausted');
    if(failures.length && failures.at(-1).bodySha256===crypto.createHash('sha256').update(page.body).digest('hex'))throw new Error('Native chapter failed body must change before re-review');
    const budget=editorial.pageWordBudget(job,slug),words=countGuideWords(page.body);
    if(!budget.possible||words<budget.min||words>budget.max||!editorial.checkPageContent(page,job.pagePlans[slug],research).pass)throw new Error('Native chapter must pass deterministic checks and budget before review');
    const brief=readInside(job.directory,`chapter-briefs/${slug}.md`);
    let previousReview=null;try { previousReview=JSON.parse(readInside(job.directory,`chapter-reviews/${slug}.json`)); } catch(e) { if(e.code!=='ENOENT')throw e; }
    if(lastFailureReport && hashValue(previousReview)!==hashValue(lastFailureReport))throw new Error('Native chapter failure report changed');
    if(!lastFailureReport && previousReview?.pass===false)throw new Error('Native chapter cannot ignore an unsigned or unrelated failed review');
    return {job,page,context,research,outline,brief,previousReview,rules,reviewCode,...identity};
  }
  function request(id,slug) { return chapterRequest(input(id,slug)); }
  function accept(id,slug,receipt) {
    return store.withJobLock(id,()=>{
      const x=input(id,slug),expected=chapterRequest(x);
      if(!verifyReceipt({request:expected,receipt,trust}))throw new Error('Native Guide reviewer receipt is invalid, untrusted or stale');
      const inspection=inspectNativeChapter({verdict:receipt.verdict,page:x.page,research:x.research,previous:x.previousReview});
      if(!inspection.pass){
        assertLease();if(hashValue(chapterRequest(input(id,slug)))!==hashValue(expected))throw new Error('Native Guide inputs changed during failure retention');
        const relative=`chapter-reviews/${slug}.native-failure-${crypto.randomUUID()}.json`;
        const bodySha256=crypto.createHash('sha256').update(x.page.body).digest('hex');
        const report=failedReport(inspection,x.page,receipt);
        store.atomic(path.join(x.job.directory,relative),{request:expected,receipt});
        store.atomic(path.join(x.job.directory,'chapter-reviews',`${slug}.json`),report);
        const order=[...x.job.manifest.chapters.map(c=>c.slug),x.job.manifest.slug],index=order.indexOf(slug),retained=Object.fromEntries(Object.entries(x.job.chapterReviews||{}).filter(([s])=>order.indexOf(s)<index));
        const history=x.job.nativeChapterFailures||{};
        store.updateJob(id,{chapterReviews:{...retained,[slug]:report},nativeChapterFailures:{...history,[slug]:[...(history[slug]||[]),{file:relative,bodySha256}]},audit:null,generationCompletedAt:null,finalReport:null});
        return report;
      }
      const evaluation=evaluateNativeChapter({...x,receipt,trust});
      // Re-check before mutating: an absent/changed lease or changed page fails.
      assertLease();const fresh=input(id,slug);
      if(hashValue(chapterRequest(fresh))!==hashValue(expected))throw new Error('Native Guide inputs changed during review acceptance');
      store.checkpointPage(id,slug);
      const {nextContext,...report}=evaluation;
      store.atomic(path.join(x.job.directory,'chapter-reviews',`${slug}.native.json`),{request:expected,receipt});
      store.atomic(path.join(x.job.directory,'chapter-reviews',`${slug}.json`),report);
      store.atomic(path.join(x.job.directory,'chapter-reviews',`${slug}.passed.json`),report);
      store.atomic(path.join(x.job.directory,'guide-context.json'),nextContext);
      const order=[...x.job.manifest.chapters.map(c=>c.slug),x.job.manifest.slug],index=order.indexOf(slug);
      const retained=Object.fromEntries(Object.entries(x.job.chapterReviews||{}).filter(([s])=>order.indexOf(s)<index));
      store.updateJob(id,{chapterReviews:{...retained,[slug]:report},contextHash:hashValue(nextContext),audit:null,generationCompletedAt:null,finalReport:null});
      return report;
    });
  }
  return {request,accept};
}
module.exports={createNativeGuideChapterService};
