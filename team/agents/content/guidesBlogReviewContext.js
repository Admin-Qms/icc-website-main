'use strict';
// Provisional, pure validation for the Guides-side Blog reviewer. This does not
// authenticate transport, obtain remote state, sign, or publish a response.
const { isDeepStrictEqual } = require('node:util');
const { validInput } = require('./nativeReviewEnvelope');
function validateReviewContext(input, trusted) {
  if (!validInput(input) || !trusted || typeof trusted !== 'object') throw Error('Invalid review context');
  if (!trusted.checkout || !trusted.slot || !trusted.lease || !trusted.normalizedBody || !Array.isArray(trusted.comparisons) || typeof trusted.rubric !== 'string' || typeof trusted.facts !== 'string' || typeof trusted.capabilities !== 'string') throw Error('Independent context unavailable');
  if (input.checkout !== trusted.checkout || input.slot !== trusted.slot || trusted.publishedToday) throw Error('Checkout or publication slot changed');
  if (!Number.isFinite(trusted.now) || typeof trusted.lease.tokenHash !== 'string' || !/^[a-f0-9]{64}$/.test(trusted.lease.tokenHash) || Object.hasOwn(trusted.lease, 'token') || trusted.lease.tokenHash !== input.run || !Number.isFinite(trusted.lease.expiresAt) || trusted.lease.expiresAt <= trusted.now) throw Error('Blog lease changed or expired');
  const draft = input.assignment?.draft;
  if (!draft || draft.slotDate !== input.slot || draft.title !== input.title || draft.metaDescription !== input.meta || input.normalizedBody !== trusted.normalizedBody) throw Error('Assignment or body mismatch');
  for (const key of ['comparisons','rubric','facts','capabilities']) if (!isDeepStrictEqual(input[key], trusted[key])) throw Error('Independent review context changed');
  return true;
}
module.exports = { validateReviewContext };
