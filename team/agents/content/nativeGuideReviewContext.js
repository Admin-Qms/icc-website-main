'use strict';
// Pure precondition checks. The caller must independently read all context
// from current remote refs, not from the encrypted request or the author.
const { validRequest } = require('./nativeGuideEnvelope');
const { digest } = require('./nativeReviewEnvelope');
const GUIDE_ENV = 'ccarenv_b64_Y2NhcmVudl8zOGFlZjYzMGUwZDA4MTkxYmJmZTE5MDk4Mjk4OThiYg';
const BLOG_ENV = 'ccarenv_b64_Y2NhcmVudl83ZDQ2NWE4ZWE3ODQ4MTkxYWI2MmU3Y2RjMWQ4ZTU3MA';
function validateContext(request, context) {
  if (!validRequest(request) || !context || request.authorEnvironment !== GUIDE_ENV || context.reviewerEnvironment !== BLOG_ENV || request.checkout !== context.main || context.checkout !== context.main) throw Error('Guide identity or main mismatch');
  const lease = context.lease;
  if (!Number.isSafeInteger(context.now) || !lease || Object.hasOwn(lease, 'token') || lease.tokenHash !== request.leaseFingerprint || !Number.isSafeInteger(lease.expiresAt) || lease.expiresAt <= context.now) throw Error('Guide lease is absent, expired or mismatched');
  const job = context.job, payload = request.payload;
  if (!job || job.id !== request.jobId || payload.jobId !== job.id || !job.topic || !job.productionSlotId || payload.slot !== job.productionSlotId || digest(payload.topic) !== digest(job.topic) || digest(payload.manifest) !== digest(job.manifest)) throw Error('Guide managed assignment mismatch');
  const topicId = job.topic.id;
  if (typeof topicId !== 'string' || !Array.isArray(context.queue)) throw Error('Guide topic is unavailable');
  const matches = context.queue.filter(x => x && x.id === topicId && x.approval === 'approved');
  if (matches.length !== 1 || digest(matches[0]) !== digest(job.topic)) throw Error('Guide topic is not uniquely approved or changed');
  if (context.requestHash !== digest(request)) throw Error('Guide request changed');
  return { topicId, expiresAt: lease.expiresAt };
}
module.exports = { validateContext, GUIDE_ENV, BLOG_ENV };
