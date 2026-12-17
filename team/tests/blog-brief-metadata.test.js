require('./helpers/env');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'); const path = require('node:path');
const { root } = require('./helpers/env');
const config = require('../agents/shared/config');
const queue = path.join(root, 'keywords.json');
const standardsKeyword = 'iso nonconformance major vs minor';
const nonconformance = {
  primaryKeyword: 'nonconformance tracking software',
  title: '5 Nonconformance Myths That Derail Quality Systems in Ontario Manufacturing',
  metaDescription: 'Use nonconformance tracking software to capture affected products, assign corrective actions, and review the evidence before closing a finding.',
};
const keywords = ['gauge calibration tracking software', nonconformance.primaryKeyword, standardsKeyword];
const writeQueue = values => fs.writeFileSync(queue, JSON.stringify({ queue: values }));
writeQueue(keywords);
config.KEYWORD_QUEUE_PATH = queue;
let replies = [];
let candidatePrompt = '';
const api = require('../agents/shared/claude');
api.claudeCallFast = async (_system, prompt) => {
  candidatePrompt = prompt;
  return JSON.stringify(replies.shift());
};
const { pickKeyword } = require('../agents/content/keywordResearcher');
const valid = () => ({ primaryKeyword: 'gauge calibration tracking software', title: 'Gauge Calibration Tracking Software for Testing Labs', metaDescription: 'Use gauge calibration tracking software to check instrument status, retrieve certificates, and schedule calibration reviews across your testing labs.' });
test('the title must cover the selected software keyword before the assignment is frozen', async () => {
  const corrected = { ...nonconformance, title: '5 Myths About Nonconformance Tracking Software in Manufacturing' };
  replies = [nonconformance, corrected];
  const result = await pickKeyword();
  assert.equal(result.title, corrected.title);
  assert.equal(result.primaryKeyword, nonconformance.primaryKeyword);
  assert.equal(result.metaDescription, nonconformance.metaDescription);
});
test('exhausted keyword attempts report both an off-topic title and measured description length', async () => {
  const invalid = { ...nonconformance, metaDescription: 'Too short' };
  replies = [invalid, invalid];
  await assert.rejects(pickKeyword(), error => {
    assert.match(error.message, /title must cover "nonconformance tracking software"/i);
    assert.match(error.message, /description must contain 120–160 characters.*received 9/i);
    return true;
  });
});
test('an invalid model meta description is rejected before it can become a fixed assignment', async () => {
  const bad = { ...valid(), metaDescription: valid().metaDescription + ' Compare additional maintenance options.' };
  assert.ok(bad.metaDescription.length > 160);
  replies = [bad, valid()];
  const result = await pickKeyword();
  assert.equal(result.metaDescription, valid().metaDescription);
});
test('invalid metadata cannot escape after the bounded keyword retries', async () => {
  replies = [{ ...valid(), metaDescription: 'Too short' }, { ...valid(), metaDescription: 'Too short' }];
  await assert.rejects(pickKeyword(), /meta description/i);
});
test('a description missing the primary topic is rejected before freezing', async () => {
  const bad = { ...valid(), metaDescription: 'Review manufacturing documentation, assign operational responsibilities, and maintain controlled records for a practical quality management system.' };
  replies = [bad, valid()];
  assert.equal((await pickKeyword()).metaDescription, valid().metaDescription);
});

test('country US and labeled Class I metadata retain the canonical voice exceptions', async () => {
  const allowed = { ...valid(), metaDescription: 'Use gauge calibration tracking software at US testing labs to review calibration records for Class I devices and see which instruments are due.' };
  replies = [allowed, valid()];
  assert.equal((await pickKeyword()).metaDescription, allowed.metaDescription);
});
test('actual first-person metadata is rejected before freezing', async () => {
  replies = [{ ...valid(), metaDescription: 'We use gauge calibration tracking software to review certificates, find due dates, and check the records kept for testing lab instruments.' }, valid()];
  assert.equal((await pickKeyword()).metaDescription, valid().metaDescription);
});

test('standards-only queue entries cannot become a daily brief', async () => {
  replies = [{ ...valid(), primaryKeyword: standardsKeyword }, valid()];
  assert.equal((await pickKeyword()).primaryKeyword, valid().primaryKeyword);
  assert.doesNotMatch(candidatePrompt.split('Already published')[0], new RegExp(standardsKeyword));

});

test('two otherwise valid standards-first model titles produce a software-first assignment and slug', async () => {
  const title = 'ISO 17025 Compliance With Gauge Calibration Tracking Software';
  replies = [{ ...valid(), title }, { ...valid(), title }];
  const result = await pickKeyword();
  assert.equal(result.title, 'Gauge Calibration Tracking Software: ISO 17025 Compliance');
  assert.equal(result.slug, 'gauge-calibration-tracking-software-iso-17025-compliance');
  assert.equal(result.metaDescription, valid().metaDescription);
});

test('mixed metadata refusals recover when the second description is valid and only the title misses its keyword', async () => {
  replies = [
    { ...valid(), metaDescription: valid().metaDescription + ' Compare additional maintenance options.' },
    { ...valid(), title: 'Quality Software for Managing Suppliers' },
  ];
  const result = await pickKeyword();
  assert.equal(result.title, 'Gauge Calibration Tracking Software: What to Verify Before You Buy');
  assert.equal(result.slug, 'gauge-calibration-tracking-software-what-to-verify-before-you-buy');
  assert.equal(result.primaryKeyword, valid().primaryKeyword);
  assert.equal(result.metaDescription, valid().metaDescription);
});

test('the fallback leaves excluded standards and invalid descriptions blocked', async () => {
  for (const [title, metaDescription, message] of [
    ['AS9100 Gauge Calibration Tracking Software', valid().metaDescription, /not covered/],
    ['ISO 17025 With Gauge Calibration Tracking Software', 'Too short', /meta description/i],
  ]) {
    replies = [{ ...valid(), title, metaDescription }, { ...valid(), title, metaDescription }];
    await assert.rejects(pickKeyword(), message);
  }
});

test('standards-only inventory fails before requesting a keyword model', async () => {
  writeQueue([standardsKeyword]);
  candidatePrompt = '';
  try {
    await assert.rejects(pickKeyword(), /No unpublished software or automation keywords/);
    assert.equal(candidatePrompt, '');
  } finally {
    writeQueue(keywords);
  }
});
