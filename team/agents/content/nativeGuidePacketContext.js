'use strict';
// The publisher reconstructs private managed pages independently at acceptance.
// This reviewer validates only source/lease facts independently available here.
const { validRequest } = require('./nativeGuideEnvelope');
const { digest } = require('./nativeReviewEnvelope');
const { GUIDE_ENV, BLOG_ENV } = require('./nativeGuideReviewContext');
function validatePacket(request, live) {
  if (!validRequest(request) || !live || live.reviewerEnvironment !== BLOG_ENV || request.authorEnvironment !== GUIDE_ENV || request.checkout !== live.main || live.checkout !== live.main) throw Error('Guide source or environment mismatch');
  const lease = live.lease;
  if (!Number.isSafeInteger(live.now) || !lease || Object.hasOwn(lease,'token') || lease.tokenHash !== request.leaseFingerprint || !Number.isSafeInteger(lease.expiresAt) || lease.expiresAt <= live.now) throw Error('Guide lease is absent, expired or mismatched');
  const p=request.payload;
  if (p.jobId !== request.jobId || typeof p.slot !== 'string' || !p.topic || typeof p.topic.id !== 'string' || !p.manifest || !p.research || !p.outline || typeof p.rules !== 'string' || !p.reviewCode || digest(p.rules)!==digest(live.rules) || digest(p.reviewCode)!==digest(live.reviewCode)) throw Error('Guide evidence or source differs');
  if (!Array.isArray(live.queue)) throw Error('Guide queue unavailable');
  const approved=live.queue.filter(x=>x && x.id===p.topic.id && x.approval==='approved');
  if (approved.length!==1 || digest(approved[0])!==digest(p.topic)) throw Error('Guide topic approval mismatch');
  const order=[...(p.manifest.chapters||[]).map(x=>x.slug),p.manifest.slug];
  if (order.length!==10 || new Set(order).size!==10 || order.some(x=>typeof x!=='string'||!x)) throw Error('Invalid Guide order');
  if (request.stage==='chapter' && (!order.includes(request.page)||p.page?.slug!==request.page||typeof p.page.body!=='string'||!p.plan||typeof p.brief!=='string'||!p.context)) throw Error('Incomplete Guide chapter');
  if (request.stage==='whole-guide' && (!Array.isArray(p.pages)||p.pages.length!==10||[p.manifest.slug,...order.slice(0,9)].some((slug,i)=>p.pages[i]?.slug!==slug || typeof p.pages[i].body!=='string')||!p.context||!p.chapterReviews)) throw Error('Incomplete Guide audit');
  return {inputHash:digest(request),expiresAt:lease.expiresAt,topicId:p.topic.id};
}
module.exports={validatePacket};
