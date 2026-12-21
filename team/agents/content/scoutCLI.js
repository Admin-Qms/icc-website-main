const fs = require('node:fs');
const path = require('node:path');
const scout = require('./topicScout');
function run(action) {
  return async options => {
    try { const result = await action(options); console.log(JSON.stringify(result, null, 2)); }
    catch(error) { console.error(`SCOUT_FAILED: ${String(error.message)}`); process.exitCode = 1; }
  };
}
function registerScoutCommands(program) {
  const cmd = program.command('scout').description('Topic scout: keep the blog keyword queue and the guide topic queue stocked');
  cmd.command('status').description('What each queue needs, the trusted domains and the ICC module slugs').action(run(() => {
    const status = scout.scoutStatus();
    console.log(status.nothingNeeded ? 'NOTHING_TO_SCOUT' : 'SCOUT_NEEDED');
    return status;
  }));
  cmd.command('apply').requiredOption('--fixture <proposals.json>').option('--dry-run', 'validate without writing').description('Validate proposals, write the queues and the link bank').action(run(async options => {
    const proposals = JSON.parse(fs.readFileSync(path.resolve(options.fixture), 'utf8'));
    const report = await scout.applyProposals(proposals, { dryRun: Boolean(options.dryRun) });
    console.log(report.changed ? 'SCOUT_APPLIED' : 'SCOUT_NOTHING_ACCEPTED');
    console.log(`SCOUT_SUMMARY ${scout.summarizeReport(report)}`);
    return report;
  }));
  cmd.command('native-request').requiredOption('--proposal <file>').requiredOption('--out <file>').description('Build a disposable native review request after live deterministic checks').action(run(async options => {
    const native = require('./nativeScoutRequest');
    const proposals = JSON.parse(fs.readFileSync(path.resolve(options.proposal), 'utf8'));
    native.validateProposals(proposals, scout.scoutStatus());
    const before = native.liveContext(); let requestBytes; let calls = 0;
    await scout.applyProposals(proposals, { dryRun: true, noPark: true, reviewer: async (system, user, max, schema, metadata) => {
      if (++calls !== 1) throw new Error('unexpected native review request');
      requestBytes = native.buildRequest({ context: before, system, user, schema, pages: metadata.pages });
      throw new Error('native review requested');
    } });
    if (calls !== 1 || !requestBytes) throw new Error('proposal did not reach native review');
    const after = native.liveContext();
    if (JSON.stringify(before) !== JSON.stringify(after)) throw new Error('native Scout context changed');
    const output = path.resolve(options.out);
    if (!output.startsWith('/tmp/')) throw new Error('native request output must be disposable under /tmp');
    fs.writeFileSync(output, requestBytes, { flag: 'wx', mode: 0o600 });
    console.log('NATIVE_SCOUT_REQUESTED'); return { request: output };
  }));
  cmd.command('native-apply').requiredOption('--proposal <file>').requiredOption('--receipt <file>').requiredOption('--reviewer <id>').description('Apply one independently signed native review, after live revalidation').action(run(async options => {
    const native = require('./nativeScoutRequest');
    const proposals = JSON.parse(fs.readFileSync(path.resolve(options.proposal), 'utf8'));
    const envelope = JSON.parse(fs.readFileSync(path.resolve(options.receipt), 'utf8'));
    native.validateProposals(proposals, scout.scoutStatus());
    const before = native.liveContext({ requirePublication: true }); let calls = 0;
    const report = await scout.applyProposals(proposals, { noPark: true, reviewer: async (system, user, max, schema, metadata) => {
      if (++calls !== 1) throw new Error('unexpected native review request');
      const context = native.liveContext({ requirePublication: true });
      if (JSON.stringify(before) !== JSON.stringify(context)) throw new Error('native Scout context changed');
      const requestBytes = native.buildRequest({ context, system, user, schema, pages: metadata.pages });
      return native.verifyReceipt({ requestBytes, envelope, reviewerId: options.reviewer, context });
    } });
    if (report.guideTopics.rejected.some(entry => entry.reasons.some(reason => String(reason).startsWith('Reviewer unavailable:')))) throw new Error('native Scout review unavailable');
    if (report.changed) {
      if (report.guideTopics.approved.length !== 1 || report.guideTopics.approved[0] !== proposals.guideTopics[0].id || report.guideTopics.pendingReview.length || report.guideTopics.reReviewed.length || report.topicSources.stocked.length || report.blogKeywords.added.length) throw new Error('unexpected native Scout result');
      console.log(`NATIVE_SCOUT_RECEIPT ${native.receiptId(envelope)}`);
    }
    console.log(report.changed ? 'SCOUT_APPLIED' : 'SCOUT_NOTHING_ACCEPTED');
    console.log(`SCOUT_SUMMARY ${scout.summarizeReport(report)}`); return report;
  }));
}
module.exports = { registerScoutCommands };
