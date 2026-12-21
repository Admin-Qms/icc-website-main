'use strict';
// Builds the independently reproducible part of a Blog review request.
// This function performs no signing or transport and does not trust packet paths.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const config = require('../shared/config');
const { todayLocal, normalizeBody, listPosts, slugify } = require('../shared/contentStore');
function trustedContext(input) {
  const root = config.SITE_ROOT;
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding:'utf8', stdio:['ignore','pipe','pipe'], env:{...process.env,GIT_TERMINAL_PROMPT:'0'} }).trim();
  const origin = git('remote','get-url','origin');
  if (!/(?:github\.com[:/])Admin-Qms\/icc-website-main(?:\.git)?$/i.test(origin)) throw Error('Repository identity mismatch');
  if (process.env.BLOG_CONTENT_DIR || process.env.BLOG_IMAGE_DIR || process.env.BLOG_DRAFT_DIR || process.env.ICC_ENV_FILE) throw Error('Noncanonical environment');
  if (fs.realpathSync(config.CONTENT_DIR) !== fs.realpathSync(path.join(root,'content/blog'))) throw Error('Noncanonical corpus');
  if (git('status','--porcelain','--untracked-files=no') || git('ls-files','--others','--','content/blog')) throw Error('Dirty review checkout');
  const head = git('rev-parse','HEAD');
  const ref = git('ls-remote','--exit-code','--heads','origin','refs/heads/main').split(/\s+/)[0];
  if (head !== ref || input.checkout !== head) throw Error('Remote main changed');
  const lockRef = git('ls-remote','--exit-code','--heads','origin','refs/heads/icc-routine-locks').split(/\s+/)[0];
  git('fetch','-q','--no-tags','origin','+refs/heads/icc-routine-locks:refs/remotes/origin/icc-routine-locks');
  if (git('rev-parse','refs/remotes/origin/icc-routine-locks') !== lockRef) throw Error('Lease ref changed');
  const lease = JSON.parse(git('show',`${lockRef}:leases.json`)).blog;
  const files = name=>fs.readFileSync(path.join(config.TEAM_ROOT,name),'utf8');
  const rubric = [fs.readFileSync(path.join(root,'AGENTS.md'),'utf8'),fs.readFileSync(path.join(root,'.agents/skills/write-blog-article/SKILL.md'),'utf8'),...['ROUTINE.md','data/writing-rules.md','data/external-link-bank.json','agents/shared/contentStore.js','agents/content/plagiarismChecker.js','agents/content/contentQA.js','agents/content/reviewContracts.js','agents/content/originalityEvidence.js'].map(name=>`--- ${name} ---\n${files(name)}`)].join('\n');
  const now = Date.now(), slot = todayLocal(new Date(now)), posts = listPosts(), slug = input.assignment.draft.slug || slugify(input.title);
  return {checkout:head,slot,lease,now,normalizedBody:normalizeBody(input.body,input.title),publishedToday:posts.some(p=>p.date===slot),comparisons:posts.filter(p=>p.slug!==slug).slice(-15).map(p=>({slug:p.slug,title:p.title,body:p.body,raw:fs.readFileSync(path.join(config.CONTENT_DIR,`${p.slug}.md`),'utf8')})),rubric,facts:files('data/standards-facts.json'),capabilities:files('data/software-capabilities.json'),lockRevision:lockRef};
}
module.exports={trustedContext};
