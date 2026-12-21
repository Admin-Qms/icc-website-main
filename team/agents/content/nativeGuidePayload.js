'use strict';
// Pure payload construction. A production caller must load all arguments from
// canonical managed state, validate predecessor receipts, and assert its lease.
const { hashValue } = require('../../../lib/guide-contract.cjs');
const { REQUEST_VERSION, validRequest } = require('./nativeGuideEnvelope');
const text = x => typeof x === 'string' && x.trim().length > 0;
function common({job,research,outline,rules,reviewCode}) {
  if (!job || !text(job.id) || !job.topic || !job.manifest || !job.productionSlotId || !research || !outline || !text(rules) || !reviewCode || typeof reviewCode !== 'object' || Array.isArray(reviewCode) || !Object.values(reviewCode).length || !Object.values(reviewCode).every(text)) throw new Error('Incomplete native Guide evidence');
  if (hashValue(research)!==job.researchHash || hashValue(outline)!==job.outlineHash) throw new Error('Native Guide frozen evidence changed');
  return { jobId:job.id, slot:job.productionSlotId, topic:job.topic, manifest:job.manifest, research, outline, rules, reviewCode };
}
function matchesAssignment(page, assigned) {
  return assigned && ['slug','title','description','primaryKeyword','author','date','imageBrief','sourceIds','capabilityIds','keywords'].every(k => hashValue(page[k])===hashValue(assigned[k]));
}
// Image imports/sidecar enrichment do not change reviewed prose or assignment.
// Image ownership, bytes and provenance are independently validated at publish.
function textPage(page) { const { image, ...text } = page; return text; }
function request(stage,jobId,page,checkout,leaseFingerprint,authorEnvironment,payload) {
  // Parsed Guide pages can contain absent optional properties represented as
  // undefined. Normalize them exactly as JSON storage does before signing.
  const normalized=JSON.parse(JSON.stringify(payload, (_key,value) => {
    if (typeof value === 'number' && !Number.isFinite(value)) throw new Error('Non-finite native Guide data');
    if (['function','symbol','bigint'].includes(typeof value)) throw new Error('Non-JSON native Guide data');
    return value;
  }));
  const r={version:REQUEST_VERSION,stage,jobId,page,checkout,leaseFingerprint,authorEnvironment,payload:normalized};
  if(!validRequest(r))throw new Error('Invalid native Guide request');return r;
}
function chapterRequest(args) {
  const base=common(args),{job,page,context,brief,previousReview,checkout,leaseFingerprint,authorEnvironment}=args;
  if(!page || !text(page.slug) || typeof page.body!=='string' || !text(brief) || !context || !job.pagePlans?.[page.slug] || !matchesAssignment(page,job.assignments?.[page.slug]))throw new Error('Native chapter is missing or differs from the frozen assignment');
  const order=[...job.manifest.chapters.map(c=>c.slug),job.manifest.slug];if(!order.includes(page.slug))throw new Error('Unknown native chapter');
  return request('chapter',job.id,page.slug,checkout,leaseFingerprint,authorEnvironment,{...base,page:textPage(page),plan:job.pagePlans[page.slug],brief,context,previousReview:previousReview||null});
}
function auditRequest(args) {
  const base=common(args),{job,pages,context,chapterReviews,previousAudit,checkout,leaseFingerprint,authorEnvironment}=args;
  const order=[job.manifest.slug,...job.manifest.chapters.map(c=>c.slug)];
  if(!Array.isArray(pages)||pages.length!==10||order.some((slug,i)=>pages[i]?.slug!==slug || !matchesAssignment(pages[i],job.assignments?.[slug]))||!context||!chapterReviews||order.some(slug=>chapterReviews[slug]?.pass!==true))throw new Error('Native audit needs ten assigned and reviewed pages');
  return request('whole-guide',job.id,null,checkout,leaseFingerprint,authorEnvironment,{...base,pages:pages.map(textPage),context,chapterReviews,previousAudit:previousAudit||null});
}
module.exports={chapterRequest,auditRequest};
