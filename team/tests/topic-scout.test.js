const { test } = require('node:test'); const assert = require('node:assert/strict');
const fs = require('node:fs'); const os = require('node:os'); const path = require('node:path');
const { createTopicScout, htmlToText, REVIEW_RULES } = require('../agents/content/topicScout');

function setup(t, { blogQueue = [], guideQueue = [], published = [] } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'icc-scout-')); t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const paths = {
    KEYWORD_QUEUE_PATH: path.join(root, 'keyword-queue.json'), GUIDE_QUEUE_PATH: path.join(root, 'guide-topic-queue.json'),
    LINK_BANK_PATH: path.join(root, 'external-link-bank.json'), CONTENT_DIR: path.join(root, 'guides'),
    TRUSTED_DOMAINS_PATH: path.join(root, 'trusted.json'), BLOCKED_DOMAINS_PATH: path.join(root, 'blocked.json'), SITE_TS_PATH: path.join(root, 'site.ts'),
  };
  fs.writeFileSync(paths.KEYWORD_QUEUE_PATH, JSON.stringify({ note: 'n', queue: blogQueue }));
  fs.writeFileSync(paths.GUIDE_QUEUE_PATH, JSON.stringify({ note: 'n', queue: guideQueue }));
  fs.writeFileSync(paths.LINK_BANK_PATH, JSON.stringify({ note: 'n', industries: { software_guides: [{ url: 'https://www.iso.org/standard/9001', name: 'ISO 9001', context: 'c', verified: 'search' }] } }));
  fs.writeFileSync(paths.TRUSTED_DOMAINS_PATH, JSON.stringify({ domains: ['iso.org', 'canada.ca', 'isocertificationconsultants.ca'] }));
  fs.writeFileSync(paths.BLOCKED_DOMAINS_PATH, JSON.stringify({ domains: ['reddit.com', 'medium.com'] }));
  fs.writeFileSync(paths.SITE_TS_PATH, 'export const MODULES: Module[] = [\n { slug: "document-control" },\n { slug: "nonconformance-capa" },\n { slug: "calibration-maintenance" }\n];\nexport const PAIN_POINTS = [];\n');
  return { paths, scout: createTopicScout(paths, { listPublishedPosts: () => published }), root };
}
const queue = p => JSON.parse(fs.readFileSync(p.GUIDE_QUEUE_PATH, 'utf8')).queue;
const bank = p => JSON.parse(fs.readFileSync(p.LINK_BANK_PATH, 'utf8')).industries.software_guides;
const fullBlogQueue = Array.from({ length: 20 }, (_, i) => `qms software topic number ${i}`);
const stockedSources = ['https://www.iso.org/standard/9001', 'https://isocertificationconsultants.ca/solutions/document-control/'];
const fullGuideQueue = ['a-topic-one', 'a-topic-two', 'a-topic-three', 'a-topic-four'].map((id, i) => ({ id, topic: `Software topic ${i}`, primaryKeyword: `quality software ${i}`, approval: 'approved', priority: i + 1, sources: stockedSources }));
const topic = (overrides = {}) => ({ id: 'calibration-software', topic: 'Calibration management software', primaryKeyword: 'calibration software', audience: 'Canadian quality teams', problem: 'Tracking gauge calibration due dates', moduleSlugs: ['calibration-maintenance'],
  sources: [{ url: 'https://www.iso.org/standard/calibration-page', name: 'ISO page', context: 'c' }, { url: 'https://isocertificationconsultants.ca/solutions/calibration-maintenance/', name: 'ICC module', context: 'c' }], ...overrides });
const relevantPage = async url => ({ ok: true, status: 200, text: `Guidance on calibration of measuring equipment and management software for ${url}` });
const passAll = Object.fromEntries(Object.keys(REVIEW_RULES).map(k => [k, 'pass']));
const approveAll = async () => ({ rules: passAll, findings: [], overlapEvidence: [] });

test('fail-closed native review does not park or bank an unavailable verdict', async t => {
  const { scout, paths } = setup(t);
  const report = await scout.applyProposals({ guideTopics: [topic()] }, {
    fetchPage: relevantPage, reviewer: async () => { throw new Error('native receipt unavailable'); }, noPark: true,
  });
  assert.equal(report.guideTopics.pendingReview.length, 0);
  assert.equal(report.guideTopics.rejected.length, 1);
  assert.equal(report.bankAdded.length, 0);
  assert.deepEqual(queue(paths), []);
});

function writePublishedGuide(paths) {
  const directory = path.join(paths.CONTENT_DIR, 'document-control-software');
  const chapters = [
    { slug: 'review-changes', title: 'Route document reviews' },
    { slug: 'release-revisions', title: 'Release approved revisions' },
    { slug: 'recall-old-revisions', title: 'Retrieve superseded revisions' },
  ];
  fs.mkdirSync(path.join(directory, 'chapters'), { recursive: true });
  fs.writeFileSync(path.join(directory, 'guide.json'), JSON.stringify({
    topicId: 'document-control', title: 'Published document control software', slug: 'document-control-software',
    description: 'Move documents from draft to approved release.', primaryKeyword: 'document control software',
    chapters: chapters.map(chapter => ({ slug: chapter.slug, file: `chapters/${chapter.slug}.md` })),
  }));
  for (const chapter of chapters) {
    fs.writeFileSync(path.join(directory, 'chapters', `${chapter.slug}.md`), [
      '---', `slug: ${chapter.slug}`, `title: ${chapter.title}`, 'description: Follow the approval workflow.',
      'primaryKeyword: document control software', 'author: ICC', 'imageBrief: A workshop', 'date: 2026-11-30',
      '---', '## Check who owns the decision', '', 'Record the reviewer and evidence.',
    ].join('\n'));
  }
}

test('an overlap verdict must cite real published or queued topics and their actual chapter scopes', async t => {
  const oldQueueTopic = { id: 'document-control', topic: 'Old queue label', primaryKeyword: 'document control software', approval: 'approved' };
  const { scout, paths } = setup(t, { guideQueue: [oldQueueTopic] });
  writePublishedGuide(paths);
  const rules = { ...passAll, R2_DISTINCT: 'fail' };
  const reply = evidence => ({ rules, findings: [], overlapEvidence: [evidence] });
  const good = { topicId: 'document-control', kind: 'chapters', chapterSlugs: ['review-changes', 'release-revisions', 'recall-old-revisions'], reason: 'Both workflows review and release a revision and retrieve the superseded copy.' };
  const requests = [];
  const reviewer = async (_system, user, _tokens, schema) => {
    assert.deepEqual(schema.properties.overlapEvidence.items.properties.topicId.enum, ['document-control']);
    assert.deepEqual(schema.properties.overlapEvidence.items.properties.chapterSlugs.items.enum, good.chapterSlugs);
    requests.push(JSON.parse(user));
    return requests.length === 1 ? reply({ ...good, topicId: 'imaginary-standards-guide' }) : { verdict: 'fail', overlapEvidence: [good] };
  };
  const result = await scout.applyProposals({ guideTopics: [topic()] }, { fetchPage: relevantPage, reviewer });
  assert.equal(requests.length, 2);
  assert.deepEqual(requests[0].existingTopics.map(entry => [entry.id, entry.topic, entry.state]), [
    ['document-control', 'Published document control software', 'published'],
  ]);
  assert.deepEqual(requests[0].existingTopics[0].chapters.map(entry => entry.slug), good.chapterSlugs);
  assert.deepEqual(requests[0].existingTopics[0].chapters[0].subsections, ['Check who owns the decision']);
  assert.deepEqual(requests[1].existingTopics, requests[0].existingTopics);
  assert.equal(requests[1].sources, undefined);
  assert.match(result.guideTopics.rejected[0].reasons.join(' '), /Published document control software.*Route document reviews.*Release approved revisions/);
  assert.doesNotMatch(JSON.stringify(result), /imaginary-standards-guide/);
  assert.deepEqual(result.guideTopics.approved, []);
  assert.equal(queue(paths).length, 1);
});

test('unverifiable overlap evidence stays unapproved and leaves sources outside the link bank', async t => {
  const { scout, paths } = setup(t);
  writePublishedGuide(paths);
  for (const chapterSlugs of [['review-changes', 'release-revisions', 'chapter-that-does-not-exist'], ['review-changes', 'release-revisions', 'review-changes'], ['review-changes', 'release-revisions']]) {
    let calls = 0;
    const reviewer = async () => {
      calls++;
      const overlapEvidence = [{ topicId: 'document-control', kind: 'chapters', chapterSlugs, reason: 'Overlap with operational chapters.' }];
      return calls === 1 ? { rules: { ...passAll, R2_DISTINCT: 'fail' }, findings: [], overlapEvidence } : { verdict: 'fail', overlapEvidence };
    };
    const result = await scout.applyProposals({ guideTopics: [topic()] }, { fetchPage: relevantPage, reviewer, dryRun: true });
    assert.equal(calls, 2);
    assert.deepEqual(result.guideTopics.approved, []);
    assert.deepEqual(result.guideTopics.rejected, []);
    assert.match(result.guideTopics.pendingReview[0].findings.join(' '), /unverifiable overlap/i);
    assert.equal(result.bankAdded.length, 0);
  }
  assert.deepEqual(queue(paths), []);
  assert.equal(bank(paths).length, 1);
});

test('a duplicate decision and output record can still be rejected on one real chapter', async t => {
  const { scout, paths } = setup(t);
  writePublishedGuide(paths);
  const reviewer = async () => ({
    rules: { ...passAll, R2_DISTINCT: 'fail' },
    findings: [],
    overlapEvidence: [{
      topicId: 'document-control', kind: 'workflow', chapterSlugs: ['release-revisions'],
      reason: 'The same release decision produces the same controlled revision record.',
    }],
  });
  const result = await scout.applyProposals({ guideTopics: [topic()] }, { fetchPage: relevantPage, reviewer });
  assert.match(result.guideTopics.rejected[0].reasons.join(' '), /Release approved revisions/);
  assert.equal(queue(paths).length, 0);
});

test('an overlap correction cannot clear a separate independent failure', async t => {
  const { scout } = setup(t);
  const rules = { ...passAll, R1_SCOPE: 'fail', R2_DISTINCT: 'fail' };
  const findings = ['R1_SCOPE: The proposal is a standards explainer.'];
  const bad = { rules, findings, overlapEvidence: [{ topicId: 'made-up', kind: 'workflow', chapterSlugs: [], reason: 'Same workflow.' }] };
  for (const corrected of [{ verdict: 'pass', overlapEvidence: [] }, { verdict: 'pass', overlapEvidence: [], rules: passAll }]) {
    let calls = 0;
    const reviewer = async () => calls++ === 0 ? bad : corrected;
    const report = await scout.applyProposals({ guideTopics: [topic()] }, { fetchPage: relevantPage, reviewer, dryRun: true });
    assert.equal(calls, 2);
    assert.deepEqual(report.guideTopics.approved, []);
    if (!corrected.rules) assert.deepEqual(report.guideTopics.rejected[0].reasons, findings);
    else assert.match(report.guideTopics.pendingReview[0].findings.join(' '), /unverifiable overlap/);
  }
});

test('status reports nothing needed when both queues are stocked and nothing awaits review', t => {
  const { scout } = setup(t, { blogQueue: fullBlogQueue, guideQueue: fullGuideQueue });
  const status = scout.scoutStatus();
  assert.equal(status.nothingNeeded, true); assert.equal(status.blog.needed, 0); assert.equal(status.guides.needed, 0);
  assert.deepEqual(Object.keys(status.guides.reviewRules), Object.keys(REVIEW_RULES));
});
test('status counts only unpublished software-intent guide topics and blog keywords', t => {
  const { scout, paths } = setup(t, { blogQueue: ['iso 9001 one', 'qms software', 'as9100 software', 'published software'], guideQueue: [...fullGuideQueue, { id: 'waiting-topic', topic: 'Workflow software', primaryKeyword: 'workflow software', approval: 'proposed' }, { id: 'legacy-topic', topic: 'ISO 9001 requirements', primaryKeyword: 'iso 9001 requirements', approval: 'approved' }], published: [{ primaryKeyword: 'published software' }] });
  fs.mkdirSync(path.join(paths.CONTENT_DIR, 'a-topic-one-software'), { recursive: true });
  fs.writeFileSync(path.join(paths.CONTENT_DIR, 'a-topic-one-software', 'guide.json'), JSON.stringify({ topicId: 'a-topic-one' }));
  const status = scout.scoutStatus();
  assert.equal(status.blog.remaining, 1); assert.equal(status.blog.needed, 27);
  assert.deepEqual(status.guides.approvedEligible, ['a-topic-two', 'a-topic-three', 'a-topic-four']); assert.equal(status.guides.needed, 1, 'a parked topic is not part of the approved reserve');
  assert.deepEqual(status.guides.pendingReview, ['waiting-topic']); assert.equal(status.nothingNeeded, false, 'a pending topic still needs a run');
});
test('a topic the reviewer passes is approved and its new sources are banked, with the verdict recorded', async t => {
  const { scout, paths } = setup(t);
  const seen = [];
  const reviewer = async (system, user) => { seen.push(JSON.parse(user)); assert.match(system, /independent reviewer/); return { ...await approveAll(), findings: ['All rules satisfied.'] }; };
  const report = await scout.applyProposals({ guideTopics: [topic()] }, { fetchPage: relevantPage, reviewer });
  assert.deepEqual(report.guideTopics.approved, ['calibration-software']); assert.deepEqual(report.guideTopics.rejected, []);
  assert.deepEqual(report.bankAdded, ['https://www.iso.org/standard/calibration-page', 'https://isocertificationconsultants.ca/solutions/calibration-maintenance/']);
  assert.equal(seen[0].sources.length, 2); assert.match(seen[0].sources[0].fetchedText, /calibration/); assert.equal(seen[0].sources[0].trustedDomain, true);
  const [entry] = queue(paths);
  assert.equal(entry.approval, 'approved'); assert.equal(entry.approvedBy, 'scout-reviewer'); assert.equal(entry.priority, 1); assert.deepEqual(entry.reviewRules, passAll);
  assert.equal(bank(paths).length, 3); assert.equal(bank(paths)[1].verified, 'http'); assert.equal(bank(paths)[1].addedBy, 'topic-scout');
});
test('Scout passes late source evidence and published chapter coverage to review and hands the approved plan to Guide', async t => {
  const { scout, paths } = setup(t, { guideQueue: [{ id: 'maintenance-tracking', topic: 'Maintenance tracking software', approval: 'approved' }] });
  const existing = path.join(paths.CONTENT_DIR, 'maintenance-tracking');
  fs.mkdirSync(path.join(existing, 'chapters'), { recursive: true });
  fs.writeFileSync(path.join(existing, 'guide.json'), JSON.stringify({
    topicId: 'maintenance-tracking', slug: 'maintenance-tracking', title: 'Maintenance tracking software',
    chapters: [{ slug: 'service-tickets', file: 'chapters/service-tickets.md' }],
  }));
  fs.writeFileSync(path.join(existing, 'chapters/service-tickets.md'), [
    '---', 'slug: service-tickets', 'title: Close service tickets',
    'description: Verify repair completion and record the release decision.',
    'primaryKeyword: maintenance tracking software', 'author: ICC', 'imageBrief: A maintenance bench',
    'date: 2026-11-30', '---', 'Verify repair completion before returning an asset to service.',
  ].join('\n'));
  const outlineChapters = [
    { slug: 'instrument-register', title: 'Build the instrument register', subsections: ['Identify the instrument', 'Record its range', 'Assign a custodian'] },
    { slug: 'calibration-intervals', title: 'Set calibration intervals', subsections: ['Record the interval basis', 'Set the first due date', 'Adjust the recheck interval'] },
    { slug: 'certificate-verification', title: 'Verify calibration certificates', subsections: ['Check reported uncertainty', 'Compare measured values', 'Record the certificate decision'] },
    { slug: 'out-of-tolerance', title: 'Respond to out-of-tolerance results', subsections: ['Assess affected readings', 'Quarantine the gauge', 'Establish return criteria'] },
  ];
  const marker = 'Certificate verification: compare the calibration uncertainty and measured values for each instrument.';
  const fetchPage = async () => ({ ok: true, status: 200, text: `Calibration software guidance. ${'Other administrative material. '.repeat(650)}${marker}` });
  const reviewer = async (_system, user) => {
    const request = JSON.parse(user);
    assert.match(request.sources[0].fetchedText, /Certificate verification: compare the calibration uncertainty/);
    assert.match(request.sources[0].fetchedText, /Calibration software guidance/);
    assert.ok(request.sources[0].fetchedText.length <= 6000);
    assert.deepEqual(request.existingTopics[0].chapters, [{ slug: 'service-tickets', title: 'Close service tickets', description: 'Verify repair completion and record the release decision.', subsections: [] }]);
    assert.deepEqual(request.proposal.outlineChapters, outlineChapters);
    return approveAll();
  };
  assert.equal(scout.scoutStatus().guides.publishedCoverage[0].chapters[0].title, 'Close service tickets');
  const report = await scout.applyProposals({ guideTopics: [topic({ outlineChapters })] }, { fetchPage, reviewer });
  assert.deepEqual(report.guideTopics.approved, ['calibration-software']);
  const entry = queue(paths).find(q => q.id === 'calibration-software');
  assert.deepEqual(entry.outlineChapters, outlineChapters);
  const { designGuideOutline } = require('../agents/content/outlineArchitect');
  const { validateGuideOutline } = require('../agents/content/guideOutline');
  const research = { sources: [{ id: 'primary-guidance', supportedClaims: [marker] }] };
  const { createGuideOutline } = require('../agents/content/guideOutline');
  const changedScope = createGuideOutline(entry, research);
  changedScope.chapters[2].slug = 'unsupported-workflow';
  const outline = await designGuideOutline(entry, research, { call: async () => changedScope, log: () => {} });
  assert.equal(validateGuideOutline(outline, research, entry).pass, true);
  assert.deepEqual(outline.chapters.slice(2, 6).map(chapter => chapter.slug), outlineChapters.map(chapter => chapter.slug));
});
test('a topic the reviewer fails on any rule is rejected with its findings and nothing is written', async t => {
  const { scout, paths } = setup(t);
  const reviewer = async () => ({ rules: { ...passAll, R3_SOURCES: 'fail' }, findings: ['R3_SOURCES: the second page is vendor marketing.'], overlapEvidence: [] });
  const report = await scout.applyProposals({ guideTopics: [topic()] }, { fetchPage: relevantPage, reviewer });
  assert.deepEqual(report.guideTopics.approved, []); assert.equal(report.changed, false);
  assert.deepEqual(report.guideTopics.rejected[0].reasons, ['R3_SOURCES: the second page is vendor marketing.']);
  assert.deepEqual(queue(paths), []); assert.equal(bank(paths).length, 1);
});
test('blocked domains, unreachable pages and pages that do not mention the topic are rejected before the reviewer runs', async t => {
  const { scout } = setup(t);
  let reviewerCalls = 0; const reviewer = async () => { reviewerCalls++; return approveAll(); };
  const blocked = topic({ id: 'blocked-topic', topic: 'Blocked software', primaryKeyword: 'blocked software keyword', sources: [{ url: 'https://www.reddit.com/r/qms', name: 'n', context: 'c' }, { url: 'https://www.iso.org/x', name: 'n', context: 'c' }] });
  const dead = topic({ id: 'dead-link-topic', topic: 'Dead link software', primaryKeyword: 'dead link software keyword', sources: [{ url: 'https://www.iso.org/standard/dead-page', name: 'n', context: 'c' }, { url: 'https://isocertificationconsultants.ca/solutions/calibration-maintenance/', name: 'n', context: 'c' }] });
  const offTopic = topic({ id: 'off-topic-topic', topic: 'Off topic software', primaryKeyword: 'off topic software keyword' });
  const fetchPage = async url => url.includes('dead-page') ? { ok: false, text: '' } : { ok: true, text: 'This page is about welding procedures only.' };
  const report = await scout.applyProposals({ guideTopics: [blocked, dead, offTopic] }, { fetchPage, reviewer });
  assert.equal(reviewerCalls, 0);
  assert.match(report.guideTopics.rejected[0].reasons[0], /blocked-source list/);
  assert.match(report.guideTopics.rejected[1].reasons[0], /could not be fetched/);
  assert.match(report.guideTopics.rejected[2].reasons[0], /does not mention the topic/);
});
test('a reviewer outage parks the topic as proposed and the next run re-reviews it automatically', async t => {
  const { scout, paths } = setup(t);
  const outage = async () => { throw new Error('503 from provider'); };
  const first = await scout.applyProposals({ guideTopics: [topic()] }, { fetchPage: relevantPage, reviewer: outage });
  assert.deepEqual(first.guideTopics.pendingReview.map(p => p.id), ['calibration-software']); assert.equal(first.changed, true);
  assert.equal(queue(paths)[0].approval, 'proposed'); assert.equal(queue(paths)[0].candidateSources.length, 2); assert.equal(bank(paths).length, 1);
  assert.equal(scout.scoutStatus().nothingNeeded, false);

  const invalid = async () => ({ nonsense: true });
  const second = await scout.applyProposals({}, { fetchPage: relevantPage, reviewer: invalid });
  assert.equal(second.guideTopics.reReviewed[0].verdict, 'unavailable'); assert.equal(second.changed, false);

  const third = await scout.applyProposals({}, { fetchPage: relevantPage, reviewer: approveAll });
  assert.deepEqual(third.guideTopics.approved, ['calibration-software']); assert.equal(third.bankAdded.length, 2);
  assert.equal(queue(paths)[0].approval, 'approved'); assert.equal(queue(paths)[0].candidateSources, undefined);
  assert.deepEqual(queue(paths)[0].sources, topic().sources.map(source => source.url));
});
test('a parked topic the reviewer later rejects is removed from the queue', async t => {
  const { scout, paths } = setup(t, { guideQueue: [{ id: 'parked-topic', topic: 'Parked software', primaryKeyword: 'parked software', moduleSlugs: ['document-control'], approval: 'proposed', candidateSources: [{ url: 'https://www.iso.org/p', name: 'n', context: 'c' }, { url: 'https://isocertificationconsultants.ca/solutions/document-control/', name: 'n', context: 'c' }] }] });
  const reviewer = async () => ({ rules: { ...passAll, R1_SCOPE: 'fail' }, findings: ['R1_SCOPE: this is a standards explainer.'], overlapEvidence: [] });
  const report = await scout.applyProposals({}, { fetchPage: async () => ({ ok: true, text: 'parked software guidance' }), reviewer });
  assert.equal(report.guideTopics.reReviewed[0].verdict, 'reject'); assert.equal(report.changed, true);
  assert.deepEqual(queue(paths), []);
});
test('invalid, duplicate, excluded and surplus proposals are rejected with reasons and nothing is written', async t => {
  const { scout, paths } = setup(t, { blogQueue: fullBlogQueue, guideQueue: fullGuideQueue });
  const before = fs.readFileSync(paths.GUIDE_QUEUE_PATH, 'utf8');
  const report = await scout.applyProposals({
    blogKeywords: ['qms software topic number 1', 'iso 27001 controls list', 'x', 'calibration automation workflows'],
    guideTopics: [topic({ id: 'bad' }), topic({ id: 'a-topic-one-alias', aliases: ['a-topic-one'] }), topic({ moduleSlugs: ['payroll'] }), topic({ sources: [{ url: 'https://isocertificationconsultants.ca/x/', name: 'n', context: 'c' }, { url: 'https://isocertificationconsultants.ca/y/', name: 'n', context: 'c' }] }), topic()],
  }, { fetchPage: relevantPage, reviewer: approveAll });
  assert.equal(report.changed, false);
  assert.deepEqual(report.blogKeywords.rejected.map(r => r.reasons[0]), ['already queued or published', 'AS9100 and ISO 27001 are not covered on the blog', 'keyword must be 8–80 plain characters', 'blog queue does not need more keywords this run']);
  assert.equal(report.guideTopics.rejected.length, 5);
  assert.match(report.guideTopics.rejected[1].reasons[0], /duplicates/); assert.match(report.guideTopics.rejected[2].reasons[0], /moduleSlugs/);
  assert.match(report.guideTopics.rejected[3].reasons[0], /outside ICC/); assert.match(report.guideTopics.rejected[4].reasons[0], /does not need/);
  assert.equal(fs.readFileSync(paths.GUIDE_QUEUE_PATH, 'utf8'), before);
});
test('blog keywords top the queue up to four weeks and no further', async t => {
  const { scout, paths } = setup(t, { blogQueue: ['qms software remaining one'] });
  const proposals = Array.from({ length: 40 }, (_, i) => `qms automation scout keyword ${i}`);
  const report = await scout.applyProposals({ blogKeywords: proposals });
  assert.equal(report.blogKeywords.added.length, 27); assert.equal(report.blogKeywords.rejected.length, 13);
  assert.equal(JSON.parse(fs.readFileSync(paths.KEYWORD_QUEUE_PATH, 'utf8')).queue.length, 28);
  assert.equal(scout.scoutStatus().blog.needed, 0);
});
test('dry run reports without writing', async t => {
  const { scout, paths } = setup(t, { blogQueue: [] });
  const report = await scout.applyProposals({ blogKeywords: ['hazard register software'] }, { dryRun: true });
  assert.deepEqual(report.blogKeywords.added, ['hazard register software']);
  assert.equal(JSON.parse(fs.readFileSync(paths.KEYWORD_QUEUE_PATH, 'utf8')).queue.length, 0);
});

test('Scout rejects standards-first proposals before fetching or requesting review', async t => {
  const { scout } = setup(t);
  const report = await scout.applyProposals({
    blogKeywords: ['iso 9001 certification requirements'],
    guideTopics: [topic({ topic: 'ISO 9001 Calibration Requirements With Software' })],
  }, {
    fetchPage: async () => assert.fail('standards-first proposal reached source fetching'),
    reviewer: async () => assert.fail('standards-first proposal reached independent review'),
  });
  assert.match(report.blogKeywords.rejected[0].reasons[0], /software or automation intent/);
  assert.match(report.guideTopics.rejected[0].reasons[0], /lead with software or automation/);
  assert.equal(report.changed, false);
});
test('the real module slug list, trusted and blocked domains load from the repository', () => {
  const real = require('../agents/content/topicScout');
  assert.ok(real.moduleSlugs().includes('document-control')); assert.ok(real.moduleSlugs().includes('calibration-maintenance'));
  assert.equal(real.isTrusted('https://www.iso.org/standard/9001'), true);
  assert.equal(real.isTrusted('https://iso.org.evil.example/x'), false);
  assert.equal(real.isBlocked('https://www.reddit.com/r/iso9001'), true);
  assert.equal(real.isBlocked('https://www.iso.org/'), false);
  const status = real.scoutStatus();
  assert.ok(status.sources.trustedDomains.includes('iso.org')); assert.ok(status.sources.blockedDomains.includes('capterra.com'));
  assert.equal(htmlToText('<html><script>x()</script><body><h1>Calibration &amp; control</h1><p>text</p></body></html>'), 'Calibration & control text');
});

// ---- sources for approved topics that have none (the seeded topics) ----
const seeded = { id: 'capa-workflows', topic: 'CAPA software workflows', primaryKeyword: 'CAPA software', moduleSlugs: ['nonconformance-capa'], audience: 'Canadian quality and operations teams', problem: 'Following findings through containment, action and verification', priority: 2, approval: 'approved' };
const capaSources = [{ url: 'https://www.iso.org/standard/capa-guidance', name: 'ISO CAPA guidance', context: 'c' }, { url: 'https://isocertificationconsultants.ca/solutions/nonconformance-capa/', name: 'ICC Improvements module', context: 'c' }];
const capaPage = async url => ({ ok: true, status: 200, text: `CAPA software workflows: corrective action and nonconformity guidance for ${url}` });

test('status lists approved unpublished topics with fewer than two recorded sources, and that alone keeps the scout running', t => {
  const { scout } = setup(t, { blogQueue: fullBlogQueue, guideQueue: [...fullGuideQueue, seeded, { ...seeded, id: 'one-source-topic', topic: 'One source software topic', sources: ['https://www.iso.org/standard/9001'] }] });
  const status = scout.scoutStatus();
  assert.deepEqual(status.guides.sourcesNeeded.map(s => s.id), ['capa-workflows', 'one-source-topic']);
  assert.deepEqual(Object.keys(status.guides.sourcesNeeded[0]).sort(), ['id', 'moduleSlugs', 'primaryKeyword', 'problem', 'recordedSources', 'topic']);
  assert.equal(status.guides.needed, 0); assert.equal(status.nothingNeeded, false);
});
test('a published topic without recorded sources is not asked for any', t => {
  const { scout, paths } = setup(t, { blogQueue: fullBlogQueue, guideQueue: [...fullGuideQueue, seeded] });
  fs.mkdirSync(path.join(paths.CONTENT_DIR, 'capa-software'), { recursive: true });
  fs.writeFileSync(path.join(paths.CONTENT_DIR, 'capa-software', 'guide.json'), JSON.stringify({ topicId: 'capa-workflows' }));
  assert.deepEqual(scout.scoutStatus().guides.sourcesNeeded, []); assert.equal(scout.scoutStatus().nothingNeeded, true);
});
test('sources the reviewer passes are banked and recorded on the approved topic', async t => {
  const { scout, paths } = setup(t, { blogQueue: fullBlogQueue, guideQueue: [...fullGuideQueue, seeded] });
  const seen = [];
  const reviewer = async (system, user) => { seen.push(JSON.parse(user)); return approveAll(); };
  const report = await scout.applyProposals({ topicSources: [{ topicId: 'capa-workflows', sources: capaSources }] }, { fetchPage: capaPage, reviewer });
  assert.deepEqual(report.topicSources.stocked, ['capa-workflows']); assert.deepEqual(report.topicSources.rejected, []); assert.equal(report.changed, true);
  assert.deepEqual(report.bankAdded, capaSources.map(s => s.url));
  assert.equal(seen[0].proposal.id, 'capa-workflows'); assert.ok(!seen[0].existingTopics.some(c => c.id === 'capa-workflows'), 'the topic is not compared against itself');
  const entry = queue(paths).find(q => q.id === 'capa-workflows');
  assert.deepEqual(entry.sources, capaSources.map(s => s.url)); assert.equal(entry.sourcesAddedBy, 'scout-reviewer'); assert.ok(entry.sourcesAddedAt);
  assert.equal(entry.approval, 'approved'); assert.equal(bank(paths).length, 3);
  assert.deepEqual(scout.scoutStatus().guides.sourcesNeeded, []);
});
test('source proposals for unknown, unapproved, published or already stocked topics are rejected and nothing is written', async t => {
  const { scout, paths } = setup(t, { blogQueue: fullBlogQueue, guideQueue: [...fullGuideQueue, seeded, { ...seeded, id: 'waiting-topic', topic: 'Waiting software topic', approval: 'proposed' }] });
  const report = await scout.applyProposals({ topicSources: [
    { topicId: 'no-such-topic', sources: capaSources }, { topicId: 'waiting-topic', sources: capaSources }, { topicId: 'a-topic-one', sources: capaSources },
    { topicId: 'capa-workflows', sources: [capaSources[1]] }, { topicId: 'capa-workflows', sources: [capaSources[1], { ...capaSources[1], url: 'https://isocertificationconsultants.ca/other/' }] },
  ] }, { fetchPage: capaPage, reviewer: approveAll });
  assert.deepEqual(report.topicSources.stocked, []); assert.equal(report.changed, false);
  assert.deepEqual(report.topicSources.rejected.map(r => r.item), ['no-such-topic', 'waiting-topic', 'a-topic-one', 'capa-workflows', 'capa-workflows']);
  assert.match(report.topicSources.rejected[2].reasons[0], /already has/); assert.match(report.topicSources.rejected[3].reasons[0], /at least \d+ sources/); assert.match(report.topicSources.rejected[4].reasons[0], /outside ICC/);
  assert.equal(queue(paths).find(q => q.id === 'capa-workflows').sources, undefined); assert.equal(bank(paths).length, 1);
});
test('rejected or unreviewable sources leave the topic waiting for the next run', async t => {
  const { scout, paths } = setup(t, { blogQueue: fullBlogQueue, guideQueue: [...fullGuideQueue, seeded] });
  const rejecting = async () => ({ rules: { ...passAll, R3_SOURCES: 'fail' }, findings: ['R3_SOURCES: not primary.'], overlapEvidence: [] });
  let report = await scout.applyProposals({ topicSources: [{ topicId: 'capa-workflows', sources: capaSources }] }, { fetchPage: capaPage, reviewer: rejecting });
  assert.deepEqual(report.topicSources.rejected[0].reasons, ['R3_SOURCES: not primary.']); assert.equal(report.changed, false);
  report = await scout.applyProposals({ topicSources: [{ topicId: 'capa-workflows', sources: capaSources }] }, { fetchPage: capaPage, reviewer: async () => { throw new Error('offline'); } });
  assert.deepEqual(report.topicSources.unavailable.map(u => u.topicId), ['capa-workflows']); assert.equal(report.changed, false);
  assert.equal(queue(paths).find(q => q.id === 'capa-workflows').sources, undefined); assert.equal(bank(paths).length, 1);
  assert.deepEqual(scout.scoutStatus().guides.sourcesNeeded.map(s => s.id), ['capa-workflows']);
});
test('a newly approved topic records its source URLs so it is never asked for sources again', async t => {
  const { scout, paths } = setup(t);
  await scout.applyProposals({ guideTopics: [topic()] }, { fetchPage: relevantPage, reviewer: approveAll });
  assert.deepEqual(queue(paths)[0].sources, topic().sources.map(s => s.url));
  assert.deepEqual(scout.scoutStatus().guides.sourcesNeeded, []);
});
test('the report summary names every count the script reports and never reads a missing field', () => {
  const { summarizeReport } = require('../agents/content/topicScout');
  const report = { blogKeywords: { added: ['a', 'b'], rejected: [] }, guideTopics: { approved: ['x'], rejected: [], pendingReview: [{ id: 'y' }], reReviewed: [] }, topicSources: { stocked: ['z'], rejected: [], unavailable: [] }, bankAdded: ['u1', 'u2', 'u3'], changed: true };
  assert.equal(summarizeReport(report), '1 approved + 1 parked guide topics, 1 topic stocked with sources, 2 blog keywords, 3 sources banked');
});
// A one-page PDF whose text is Flate-compressed, like the ISO APG papers.
function compressedPdf(sentence) {
  const content = require('node:zlib').deflateSync(Buffer.from(`BT /F1 12 Tf 72 712 Td (${sentence}) Tj ET`));
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    null, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
  const parts = [Buffer.from('%PDF-1.4\n')]; const offsets = []; let length = parts[0].length;
  objects.forEach((body, i) => {
    const chunk = body ? Buffer.from(`${i + 1} 0 obj\n${body}\nendobj\n`)
      : Buffer.concat([Buffer.from(`${i + 1} 0 obj\n<< /Length ${content.length} /Filter /FlateDecode >>\nstream\n`), content, Buffer.from('\nendstream\nendobj\n')]);
    offsets.push(length); parts.push(chunk); length += chunk.length;
  });
  const xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map(o => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  parts.push(Buffer.from(`${xref}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${length}\n%%EOF\n`));
  return Buffer.concat(parts);
}
test('a fetched PDF source is read as text, so a compressed PDF can pass the topic check', async t => {
  const { defaultFetchPage } = require('../agents/content/topicScout');
  const pdf = compressedPdf('Calibration of measuring equipment and management software');
  assert.equal(pdf.toString('latin1').toLowerCase().includes('calibration'), false, 'the fixture keeps its text compressed');
  const server = require('node:http').createServer((req, res) => {
    res.writeHead(200, { 'content-type': req.url === '/untyped' ? 'application/octet-stream' : 'application/pdf' }); res.end(pdf);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve)); t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  for (const url of [`${base}/paper.pdf`, `${base}/untyped`]) {
    const page = await defaultFetchPage(url);
    assert.equal(page.ok, true); assert.match(page.text, /Calibration of measuring equipment and management software/, url);
  }
  const { scout } = setup(t);
  const report = await scout.applyProposals({ guideTopics: [topic()] }, { fetchPage: async () => defaultFetchPage(`${base}/paper.pdf`), reviewer: approveAll });
  assert.deepEqual(report.guideTopics.approved, ['calibration-software']);
});
test('an unreadable PDF yields no text rather than throwing', async () => {
  const { pdfToText } = require('../agents/content/topicScout');
  assert.equal(await pdfToText(Buffer.from('%PDF-1.4 not really a pdf')), '');
});
