'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildRequest, validateProposals, verifyReceipt } = require('../agents/content/nativeScoutRequest');

test('request binds full evidence, order, prompt, schema, checkout and lease', () => {
  const input = { context: { head: 'abc', leaseFingerprint: 'ab'.repeat(32) }, system: 'rules',
    user: JSON.stringify({ proposal: { id: 'case-1' }, existingTopics: [{ id: 'existing' }] }),
    schema: { type: 'object' }, pages: [{ url: 'https://example.test/a', name: 'A', context: 'source', trusted: true, reachable: true, status: 200, text: 'complete evidence' }] };
  const original = buildRequest(input).toString();
  for (const changed of [
    { ...input, system: 'changed' }, { ...input, schema: { type: 'array' } },
    { ...input, context: { ...input.context, head: 'def' } },
    { ...input, context: { ...input.context, leaseFingerprint: 'cd'.repeat(32) } },
    { ...input, pages: [{ ...input.pages[0], text: 'changed evidence' }] },
    { ...input, user: JSON.stringify({ proposal: { id: 'case-1' }, existingTopics: [] }) },
  ]) assert.notEqual(buildRequest(changed).toString(), original);
  assert.throws(() => verifyReceipt({ requestBytes: Buffer.from(original), envelope: {}, reviewerId: 'untrusted', context: input.context }), /not provisioned/);
});

test('native proposal path refuses pending topics and unrelated changes', () => {
  const proposal = { blogKeywords: [], topicSources: [], guideTopics: [{ id: 'case-1' }] };
  const status = { guides: { pendingReview: [] } };
  assert.doesNotThrow(() => validateProposals(proposal, status));
  assert.throws(() => validateProposals(proposal, { guides: { pendingReview: ['other'] } }), /one new guide/);
  assert.throws(() => validateProposals({ ...proposal, blogKeywords: ['other'] }, status), /one new guide/);
  assert.throws(() => validateProposals({ ...proposal, guideTopics: [] }, status), /one new guide/);
});
