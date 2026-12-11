const { test } = require('node:test'); const assert = require('node:assert/strict');
const topics = require('../agents/content/keywordResearcher');
const queue = [
  { id: 'document-control', topic: 'Document control software', primaryKeyword: 'document control software', aliases: ['Document Control'], approval: 'approved', priority: 1 },
  { id: 'supplier-quality', topic: 'Supplier quality software', primaryKeyword: 'supplier quality software', approval: 'approved', priority: 2 },
  { id: 'audit-workflows', topic: 'Audit software', primaryKeyword: 'audit software', approval: 'approved', priority: 3 },
];
test('topic selection excludes published and reserved entries', () => {
  assert.ok(topics); assert.equal(topics.selectGuideTopic({ queue, publishedTopicIds: new Set(['document-control']), reservedTopicIds: new Set(['supplier-quality']) }).id, 'audit-workflows');
});
test('explicit topic aliases are normalized without substituting a different subject', () => {
  assert.ok(topics); assert.equal(topics.selectGuideTopic({ queue, topicText: '  DOCUMENT CONTROL ' }).id, 'document-control');
  assert.throws(() => topics.selectGuideTopic({ queue, topicText: 'Payroll automation' }), /approved|unknown/i);
});
test('unapproved topics and exhausted queues cannot be selected', () => {
  assert.ok(topics); assert.equal(topics.selectGuideTopic({ queue: queue.map(q => ({ ...q, approval: 'candidate' })) }), null);
});
test('automatic and explicit selection require both a buyer keyword and a platform-first topic', () => {
  const standardsFirst = { id: 'iso-audit', topic: 'ISO 9001 audit guide with software', primaryKeyword: 'internal audit software', approval: 'approved', priority: 1 };
  const standardsKeyword = { id: 'iso-capa', topic: 'Corrective action software for ISO 9001', primaryKeyword: 'ISO 9001 corrective action procedure', approval: 'approved', priority: 2 };
  const automation = { id: 'audit-automation', topic: 'Audit workflow automation for ISO 9001', primaryKeyword: 'audit workflow automation', approval: 'approved', priority: 3 };
  const mixed = [standardsFirst, standardsKeyword, automation];
  assert.equal(topics.selectGuideTopic({ queue: mixed }).id, automation.id);
  assert.equal(topics.selectGuideTopic({ queue: mixed, topicId: automation.id }).id, automation.id);
  assert.equal(topics.selectGuideTopic({ queue: [standardsFirst, standardsKeyword] }), null);
  for (const topic of [standardsFirst, standardsKeyword]) {
    assert.throws(() => topics.selectGuideTopic({ queue: mixed, topicId: topic.id }), /must lead with QMS software or workflow automation/);
  }
});
test('the shared researcher produces software queries and primary-source targets', () => {
  assert.equal(typeof topics.guideResearchQueries, 'function');
  const queries = topics.guideResearchQueries({ topic: 'Document control software', primaryKeyword: 'document control software', moduleSlugs: ['document-control'] });
  assert.ok(queries.some(q => q.query.includes('document control software') && q.purpose === 'workflow'));
  assert.ok(queries.some(q => q.domains.includes('iso.org')));
  assert.ok(queries.some(q => q.domains.includes('isocertificationconsultants.ca')));
});
