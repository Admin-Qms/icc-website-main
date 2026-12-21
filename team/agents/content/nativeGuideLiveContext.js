'use strict';
// Independently observed reviewer context. The private Guide payload is not
// available in this Cloud; the author rederives it at receipt acceptance.
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const { BLOG_ENV }=require('./nativeGuideReviewContext');
function trustedContext(input) {
  const root=path.resolve(__dirname,'../../..');
  if(process.env.ICC_CLOUD_ROUTINE!=='1'||process.env.CODEX_ENVIRONMENT_ID!==BLOG_ENV)throw Error('Actual Blog Cloud identity required');
  if(['GUIDE_CONTENT_DIR','GUIDE_IMAGE_DIR','GUIDE_DRAFT_DIR','GUIDE_REPORT_DIR','GUIDE_QUEUE_PATH','GUIDE_CAPABILITY_PATH'].some(k=>process.env[k]) || (process.env.ICC_ENV_FILE && process.env.ICC_ENV_FILE!=='/dev/null'))throw Error('Noncanonical reviewer environment');
  function git(...args){const r=spawnSync('git',args,{cwd:root,encoding:'utf8',stdio:['ignore','pipe','ignore'],env:{...process.env,GIT_TERMINAL_PROMPT:'0'},maxBuffer:4*1024*1024});if(r.status!==0||r.error)throw Error('Guide reviewer source or remote unavailable');return r.stdout.trim();}
  if(fs.realpathSync(git('rev-parse','--show-toplevel'))!==fs.realpathSync(root))throw Error('Reviewer checkout mismatch');
  if(!/(?:github\.com[:/])Admin-Qms\/icc-website-main(?:\.git)?$/i.test(git('remote','get-url','origin')))throw Error('Reviewer origin mismatch');
  if(git('status','--porcelain','--untracked-files=no')||git('ls-files','--others','--','content/guides','team/memory/guide-topic-queue.json'))throw Error('Reviewer source or corpus dirty');
  const checkout=git('rev-parse','HEAD'),main=git('ls-remote','--exit-code','--heads','origin','refs/heads/main').split(/\s+/)[0];
  if(checkout!==main||input.checkout!==main)throw Error('Guide main mismatch');
  const lock=git('ls-remote','--exit-code','--heads','origin','refs/heads/icc-routine-locks').split(/\s+/)[0];
  git('fetch','-q','--no-tags','origin','+refs/heads/icc-routine-locks:refs/remotes/origin/icc-routine-locks');
  if(git('rev-parse','refs/remotes/origin/icc-routine-locks')!==lock)throw Error('Guide lease changed');
  const lease=JSON.parse(git('show',`${lock}:leases.json`)).guides;
  const {rules,code}=require('./nativeGuideRuntime');
  const queue=JSON.parse(fs.readFileSync(path.join(root,'team/memory/guide-topic-queue.json'),'utf8')).queue;
  const register=JSON.parse(fs.readFileSync(path.join(root,'team/data/software-capabilities.json'),'utf8'));
  const bank=JSON.parse(fs.readFileSync(path.join(root,'team/data/external-link-bank.json'),'utf8'));
  const {prepareResearchSnapshot,allowedSourceUrls}=require('./guideResearch');
  const {hashValue}=require('../../../lib/guide-contract.cjs');
  const {validateGuideOutline}=require('./guideOutline');
  const p=input.payload;
  if(!p||!p.topic||!p.research||!p.outline||hashValue(prepareResearchSnapshot(p.topic,p.research,register,allowedSourceUrls(bank)))!==hashValue(p.research)||!validateGuideOutline(p.outline,p.research,p.topic).pass)throw Error('Guide research or outline differs from approved source evidence');
  const {listGuideFiles}=require('../../../lib/guide-files.cjs');
  const published=listGuideFiles(path.join(root,'content/guides'));
  const {weeklyGuideSlots}=require('../shared/guideCadence');
  const slots=weeklyGuideSlots(new Date());
  if(!slots.includes(input.payload.slot)||published.some(g=>g.manifest.topicId===input.payload.topic?.id||g.manifest.slug===input.payload.manifest?.slug||g.manifest.productionSlotId===input.payload.slot))throw Error('Guide slot or published corpus mismatch');
  if(git('ls-remote','--exit-code','--heads','origin','refs/heads/main').split(/\s+/)[0]!==main||git('ls-remote','--exit-code','--heads','origin','refs/heads/icc-routine-locks').split(/\s+/)[0]!==lock)throw Error('Guide main or lease moved');
  return {reviewerEnvironment:BLOG_ENV,main,checkout,lease,now:Date.now(),queue,rules:rules(),reviewCode:code(),comparisons:published};
}
module.exports={trustedContext};
