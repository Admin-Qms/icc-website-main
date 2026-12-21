'use strict';
// Pure acceptance evaluation. This module does not write Guide state and does
// not replace runtime lease, trusted-environment or predecessor-chain checks.
const { hashValue, countGuideWords } = require('../../../lib/guide-contract.cjs');
const { chapterRequest } = require('./nativeGuidePayload');
const { verifyReceipt } = require('./nativeGuideEnvelope');
const { validateNativeChapter } = require('./nativeGuideVerdicts');
const editorial = require('./guideEditorial');
function evaluateNativeChapter({ receipt, trust, job, page, context, research, outline, brief, rules, reviewCode, previousReview, checkout, leaseFingerprint, authorEnvironment, now }) {
  const expected=chapterRequest({job,page,context,research,outline,brief,rules,reviewCode,previousReview,checkout,leaseFingerprint,authorEnvironment});
  if (!verifyReceipt({ request:expected, receipt, trust, ...(now === undefined ? {} : {now}) })) throw new Error('Native Guide reviewer receipt is invalid, untrusted or stale');
  const budget=editorial.pageWordBudget(job,page.slug), words=countGuideWords(page.body);
  if(!budget.possible || words<budget.min || words>budget.max) throw new Error('Native chapter is outside the current word budget');
  const deterministic=editorial.checkPageContent(page,job.pagePlans[page.slug],research);
  if(!deterministic.pass) throw new Error('Native chapter failed deterministic evidence or structure checks');
  const result=validateNativeChapter({verdict:receipt.verdict,page,research,previous:previousReview});
  const nextContext=editorial.updateGuideContext(context,page,result.review);
  return { ...result.review, ...(result.resolution?{resolution:result.resolution}:{}), pass:true, deterministic, glossaryVariantsIgnored:editorial.glossaryVariants(context,result.review), inputHash:editorial.chapterInputHash(page,job.pagePlans[page.slug],research,context), contentHash:editorial.pageContentHash(page,job.pagePlans[page.slug],research), paragraphHashes:editorial.paragraphHashes(page.body), outputContextHash:hashValue(nextContext), reviewedAt:receipt.issuedAt, reviewer:receipt.reviewerId, nextContext };
}
module.exports={evaluateNativeChapter};
