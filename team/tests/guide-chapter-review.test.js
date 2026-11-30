const { test } = require('node:test'); const assert = require('node:assert/strict'); const fs = require('node:fs');
const { setupReview, passedReview } = require('./helpers/guideReviewFixture');
const path = require('node:path');
const { createHash } = require('node:crypto');

test('only cloud chapter semantic reviews request the complete strict response schema', async t => {
  const config = require('../agents/shared/config'); const original = config.CLOUD_ROUTINE;
  t.after(() => { config.CLOUD_ROUTINE = original; });
  for (const cloud of [true, false]) {
    config.CLOUD_ROUTINE = cloud;
    let request;
    const { service, job, writePage } = setupReview(t, { reviewer: async (...args) => { request = args; return passedReview(); } });
    const slug = job.manifest.chapters[0].slug; writePage(slug);
    assert.equal((await service.reviewChapter(job.id, slug)).pass, true);
    assert.equal(request[2], 8192);
    if (!cloud) { assert.equal(request.length, 3); continue; }
    const status = { type: 'string', enum: ['passed', 'failed'] };
    const strings = { type: 'array', items: { type: 'string' } };
    assert.deepEqual(request[3], { schema: {
      type: 'object', additionalProperties: false,
      properties: {
        claims: status, scope: status, readability: status, links: status, repetition: status, faq: status,
        findings: { type: 'array', items: { type: 'object', additionalProperties: false, properties: { section: { type: 'string' }, reason: { type: 'string' }, action: { type: 'string' } }, required: ['section', 'reason', 'action'] } },
        summary: { type: 'string' },
        glossary: { type: 'array', items: { type: 'object', additionalProperties: false, properties: { term: { type: 'string' }, definition: { type: 'string' } }, required: ['term', 'definition'] } },
        roles: strings, recordNames: strings, decisions: strings,
      },
      required: ['claims', 'scope', 'readability', 'links', 'repetition', 'faq', 'findings', 'summary', 'glossary', 'roles', 'recordNames', 'decisions'],
    } });
  }
});

for (const stage of ['cleaner', 'grammar']) {
  test(`a rejected ${stage} edit retains its exact input and reply without changing the checkpoint`, async t => {
    let input, candidate, chapterTitle;
    const { service, job, writePage } = setupReview(t, {
      editModel: async (system, message) => {
        const body = message.split('ARTICLE BODY:\n').at(-1);
        if (system.startsWith('Clean one') && stage === 'grammar') return body.replace('checks the input', 'checks each input');
        input = body;
        candidate = body.replace('documented_information.pdf', 'amended_information.pdf');
        if (stage === 'grammar') candidate = `## ${chapterTitle}\n\n${candidate}`;
        return candidate;
      },
    });
    const slug = job.manifest.chapters[0].slug;
    chapterTitle = job.assignments[slug].title;
    const filename = writePage(slug);
    const protectedFiles = [filename, ...['state.json', 'guide-context.json'].map(file => path.join(job.directory, file))];
    const before = protectedFiles.map(file => fs.readFileSync(file));
    await assert.rejects(service.reviewChapter(job.id, slug), error => {
      const evidence = error.message.match(/attempts\/[^\s]+\/candidate\.md/);
      assert.ok(evidence, 'the refusal identifies the saved candidate');
      const directory = path.dirname(path.join(job.directory, evidence[0]));
      assert.ok(path.basename(directory).startsWith(`${slug}-${stage}-rejected-`));
      for (const [file, expected] of [['input.md', input], ['candidate.md', candidate]]) {
        assert.equal(fs.readFileSync(path.join(directory, file), 'utf8'), expected);
        assert.ok(error.message.includes(createHash('sha256').update(expected).digest('hex')));
      }
      return true;
    });
    assert.deepEqual(protectedFiles.map(file => fs.readFileSync(file)), before);
    assert.ok(!fs.existsSync(path.join(job.directory, 'chapter-reviews', `${slug}.json`)));
  });
}

test('the guide grammar review handles a repeated renderer title and still reviews the corrected body', async t => {
  let chapterTitle, grammarRequest;
  const { service, job, writePage } = setupReview(t, {
    editModel: async (system, message) => {
      const body = message.split('ARTICLE BODY:\n').at(-1);
      if (system.startsWith('Clean one')) return body;
      grammarRequest = message;
      return `## ${chapterTitle}\n\n${body.replace('checks the input', 'checks each input')}`;
    },
    reviewer: async (_system, message) => {
      const { page } = JSON.parse(message);
      assert.ok(!page.body.includes(`## ${chapterTitle}\n`));
      assert.match(page.body, /checks each input/);
      return passedReview();
    },
  });
  const slug = job.manifest.chapters[0].slug;
  chapterTitle = job.assignments[slug].title;
  const filename = writePage(slug);

  assert.equal((await service.reviewChapter(job.id, slug)).pass, true);
  assert.ok(!grammarRequest.includes(chapterTitle), 'the renderer title stays out of the body-only request');
  const page = require('../../lib/guide-contract.cjs').parseGuidePage(fs.readFileSync(filename, 'utf8'));
  assert.ok(!page.body.includes(`## ${chapterTitle}\n`));
});
test('an unreviewed predecessor blocks generation before any writer call', async t => {
  const { service, job } = setupReview(t, { model: async () => { throw new Error('Writer must not run'); } });
  await assert.rejects(() => service.writeGuidePage(job.id, job.manifest.chapters[1].slug), /review|predecessor/i);
});
for (const stage of ['cleaner', 'grammar']) {
  test(`a ${stage}-added H1 cannot mutate a guide page or advance its review`, async t => {
    let reviewerCalls = 0;
    const { service, job, writePage } = setupReview(t, {
      editModel: async (system, message) => {
        const body = message.split('ARTICLE BODY:\n').at(-1);
        return (system.startsWith('Clean one') ? stage === 'cleaner' : stage === 'grammar')
          ? '# Unexpected page title\n\n' + body : body;
      },
      reviewer: async () => { reviewerCalls++; return passedReview(); },
    });
    const slug = job.manifest.chapters[0].slug;
    const filename = writePage(slug);
    const protectedFiles = [filename, ...['state.json', 'guide-context.json'].map(file => path.join(job.directory, file))];
    const before = protectedFiles.map(file => fs.readFileSync(file));
    await assert.rejects(service.reviewChapter(job.id, slug), /rejected|preservation|original page preserved/i);
    assert.deepEqual(protectedFiles.map(file => fs.readFileSync(file)), before);
    assert.equal(reviewerCalls, 0);
    const attempt = fs.readdirSync(path.join(job.directory, 'attempts')).find(file => file.startsWith(`${slug}-${stage}-rejected-`));
    assert.ok(attempt);
    assert.match(fs.readFileSync(path.join(job.directory, 'attempts', attempt, 'candidate.md'), 'utf8'), /^# Unexpected page title/m);
  });
}
test('reviewed chapters update shared context and edited predecessors invalidate progression', async t => {
  const { service, job, store, writePage } = setupReview(t);
  assert.equal(typeof service.reviewChapter, 'function');
  const first = job.manifest.chapters[0].slug; const filename = writePage(first);
  const review = await service.reviewChapter(job.id, first);
  assert.equal(review.pass, true, JSON.stringify(review));
  const context = service.getGuideContext(job.id, job.manifest.chapters[1].slug);
  assert.equal(context.reviewedChapters[0].summary, 'The workflow owner checks inputs and preserves decision evidence.');
  assert.equal(context.example.label, 'Illustrative example');
  fs.appendFileSync(filename, '\n\nChanged operational decision.');
  assert.throws(() => service.getGuideContext(job.id, job.manifest.chapters[1].slug), /changed|stale|review/i);
  assert.equal(store.loadJob(job.id).chapterReviews[first].pass, true);
});
test('a failed semantic review or changed citation cannot advance the context', async t => {
  const { service, job, store, writePage } = setupReview(t, { reviewer: async () => ({ ...passedReview(), claims: 'failed', findings: [{ section: 'Inputs', reason: 'Unsupported claim', action: 'Remove the unsupported claim' }] }) });
  assert.equal(typeof service.reviewChapter, 'function'); const first = job.manifest.chapters[0].slug; writePage(first);
  const result = await service.reviewChapter(job.id, first); assert.equal(result.pass, false);
  assert.equal(store.loadJob(job.id).chapterReviews[first].pass, false);
  assert.throws(() => service.getGuideContext(job.id, job.manifest.chapters[1].slug), /review/i);
});
test('a 2050-word chapter is accepted when it leaves a valid guide budget', async t => {
  const { service, job, writePage } = setupReview(t); assert.equal(typeof service.reviewChapter, 'function');
  const first = job.manifest.chapters[0].slug; writePage(first, 2050);
  assert.equal((await service.reviewChapter(job.id, first)).pass, true);
});
test('reviewing a manually saved page records its actual word budget before advancement', async t => {
  const { service, job, store, writePage } = setupReview(t);
  const first = job.manifest.chapters[0].slug; writePage(first, 2050);
  store.updateJob(job.id, { pages: {} });
  assert.equal((await service.reviewChapter(job.id, first)).pass, true);
  assert.equal(store.loadJob(job.id).pages[first].wordCount, 2050);
});
test('a real copy edit saves a draft with absent optional metadata', async t => {
  const { service, job, store, writePage } = setupReview(t, {
    editModel: async (_system, message) => message.split('ARTICLE BODY:\n').at(-1).replace('checks the input', 'checks each input')
  });
  const first = job.manifest.chapters[0].slug;
  const filename = writePage(first);
  assert.equal((await service.reviewChapter(job.id, first)).pass, true);
  const page = require('../../lib/guide-contract.cjs').parseGuidePage(fs.readFileSync(filename, 'utf8'));
  assert.ok(page.body.includes('checks each input'));
  assert.equal(page.updated, undefined);
  assert.equal(store.loadJob(job.id).pages[first].wordCount, page.wordCount);
});
test('a targeted revision saves a draft with absent optional metadata', async t => {
  const { service, job, store, writePage } = setupReview(t, {
    revisionModel: async (_system, message) => {
      const { sections } = JSON.parse(message);
      return { patches: [{ heading: sections[0].heading, body: sections[0].body.trim() + '\n\nVerify evidence before release.' }] };
    }
  });
  const first = job.manifest.chapters[0].slug;
  const filename = writePage(first);
  assert.equal((await service.reviseGuidePage(job.id, first)).pass, true);
  assert.ok(fs.readFileSync(filename, 'utf8').includes('Verify evidence before release.'));
  assert.ok(store.loadJob(job.id).pages[first].wordCount > 2000);
});
test('a copy edit that leaves the word range is dropped and the written page is reviewed', async t => {
  const padding = Array.from({ length: 60 }, (_, n) => `padword${n}`).join(' ');
  const { service, job, writePage } = setupReview(t, {
    editModel: async (_system, message) => message.split('ARTICLE BODY:\n').at(-1) + ' ' + padding
  });
  const first = job.manifest.chapters[0].slug; const filename = writePage(first);
  assert.equal((await service.reviewChapter(job.id, first)).pass, true);
  assert.ok(!fs.readFileSync(filename, 'utf8').includes('padword'));
});
test('a page outside its word range fails before any edit or review call', async t => {
  const { service, job, writePage } = setupReview(t, {
    editModel: async () => { throw new Error('Editor must not run'); }, reviewer: async () => { throw new Error('Reviewer must not run'); }
  });
  const first = job.manifest.chapters[0].slug; writePage(first, 2100);
  await assert.rejects(() => service.reviewChapter(job.id, first), /must fit 2000–2050 words/);
});
test('the reviewer judges links on the supplied sources, not live availability', async t => {
  let instructions = '';
  const { service, job, writePage } = setupReview(t, { reviewer: async (system) => { instructions = system; return passedReview(); } });
  const first = job.manifest.chapters[0].slug; writePage(first);
  await service.reviewChapter(job.id, first);
  assert.match(instructions, /internal site paths such as \/contact\/ are allowed/);
  assert.match(instructions, /never fail links over live availability/);
});
test('an unchanged chapter keeps its pass after an earlier chapter is re-reviewed, without another reviewer call', async t => {
  let calls = 0;
  const { service, job, writePage } = setupReview(t, { reviewer: async () => { calls++; return passedReview(); } });
  const [first, second, third] = job.manifest.chapters.map(c => c.slug);
  const filename = writePage(first); await service.reviewChapter(job.id, first);
  writePage(second); await service.reviewChapter(job.id, second);
  fs.appendFileSync(filename, ' Changed decision.');
  assert.equal((await service.reviewChapter(job.id, first)).pass, true);
  assert.throws(() => service.getGuideContext(job.id, third), /review/i);
  const before = calls; const carried = await service.reviewChapter(job.id, second);
  assert.equal(carried.pass, true); assert.equal(carried.carried, true); assert.equal(calls, before);
  assert.doesNotThrow(() => service.getGuideContext(job.id, third));
});
test('a re-review sends the earlier findings and only the changed paragraphs', async t => {
  const payloads = []; const prompts = [];
  const finding = { section: 'Inputs', reason: 'Unsupported claim', action: 'Remove the unsupported claim' };
  const { service, job, writePage } = setupReview(t, { reviewer: async (prompt, message) => { prompts.push(prompt); payloads.push(JSON.parse(message)); return payloads.length === 1 ? { ...passedReview(), claims: 'failed', findings: [finding] } : passedReview(); } });
  const first = job.manifest.chapters[0].slug; const filename = writePage(first);
  assert.equal((await service.reviewChapter(job.id, first)).pass, false);
  assert.equal(payloads[0].previousReview, undefined);
  fs.appendFileSync(filename, ' Revised closing sentence.');
  assert.equal((await service.reviewChapter(job.id, first)).pass, true);
  assert.deepEqual(payloads[1].previousReview.findings, [finding]);
  assert.equal(payloads[1].previousReview.changedParagraphs.length, 1);
  assert.match(payloads[1].previousReview.changedParagraphs[0], /Revised closing sentence\.$/);
  assert.match(prompts[1], /do not raise new points about unchanged text/i);
});
test('only cloud whole-guide audits request a complete strict audit schema', async t => {
  const config = require('../agents/shared/config'); const original = config.CLOUD_ROUTINE;
  t.after(() => { config.CLOUD_ROUTINE = original; });
  const calls = [];
  const { service, job, writePage } = setupReview(t, { auditor: async (...args) => { calls.push(args); return { claims: 'passed', consistency: 'passed', repetition: 'passed', unresolvedFindings: [] }; } });
  for (const slug of [...job.manifest.chapters.map(c => c.slug), job.manifest.slug]) {
    writePage(slug, slug === job.manifest.slug ? 1500 : 2000); await service.reviewChapter(job.id, slug);
  }
  config.CLOUD_ROUTINE = true; await service.reviewGuide(job.id);
  config.CLOUD_ROUTINE = false; await service.reviewGuide(job.id);
  assert.equal(calls[0][2], 8192);
  assert.deepEqual(calls[0][3], { schema: {
    type: 'object', additionalProperties: false,
    properties: {
      claims: { type: 'string', enum: ['passed', 'failed'] },
      consistency: { type: 'string', enum: ['passed', 'failed'] },
      repetition: { type: 'string', enum: ['passed', 'failed'] },
      unresolvedFindings: { type: 'array', items: { type: 'string' } },
    }, required: ['claims', 'consistency', 'repetition', 'unresolvedFindings'],
  } });
  assert.equal(calls[1].length, 3); assert.equal(calls[1][2], 8192);
});
test('a re-audit of the whole guide sends earlier findings and the changed pages', async t => {
  const audits = [];
  const { service, job, writePage } = setupReview(t, { auditor: async (prompt, message) => { audits.push({ prompt, payload: JSON.parse(message) }); return { claims: 'failed', consistency: 'passed', repetition: 'passed', unresolvedFindings: ['Unsupported claim in chapter one'] }; } });
  const order = [...job.manifest.chapters.map(c => c.slug), job.manifest.slug]; let firstFile;
  for (const slug of order) { const file = writePage(slug, slug === job.manifest.slug ? 1500 : 2000); firstFile ||= file; await service.reviewChapter(job.id, slug); }
  await service.reviewGuide(job.id);
  assert.equal(audits[0].payload.previousAudit, undefined);
  assert.match(audits[0].prompt, /recap/i);
  fs.appendFileSync(firstFile, ' Revised.');
  for (const slug of order) assert.equal((await service.reviewChapter(job.id, slug)).pass, true);
  await service.reviewGuide(job.id);
  assert.deepEqual(audits[1].payload.previousAudit.unresolvedFindings, ['Unsupported claim in chapter one']);
  assert.deepEqual(audits[1].payload.previousAudit.changedPages, [job.manifest.chapters[0].title || audits[1].payload.pages[1].title]);
});
