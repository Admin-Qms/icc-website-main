'use strict';
// Guide-only local request/receipt entry points. Transport is deliberately not
// implemented here. Receipt authority comes only from the source-pinned registry.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process');
const config=require('../shared/guideConfig'),store=require('../shared/guideStore');
const keys=require('./nativeGuideReviewKeys');
const {validateTrustedReviewers}=require('./nativeGuideTrust');
const {createNativeGuideChapterService}=require('./nativeGuideChapterService');
const {createNativeGuideAuditService}=require('./nativeGuideAuditService');
const {verifyNativeAuditProof}=require('./nativeGuideAuditProof');
const CODE_FILES=['agents/content/guideChapterReview.js','agents/content/guideChapterResolution.js','agents/content/guideEditorial.js','agents/content/guideAudit.js','agents/content/guideAuditComparisons.js','agents/content/guideQA.js','agents/content/guideResearch.js','agents/content/nativeGuideEnvelope.js','agents/content/nativeGuidePayload.js','agents/content/nativeGuideVerdicts.js','agents/content/nativeGuideChapterCore.js','agents/content/nativeGuideChapterService.js','agents/content/nativeGuidePredecessors.js','agents/content/nativeGuideFailureHistory.js','agents/content/nativeGuideAuditHistory.js','agents/content/nativeGuideAuditCore.js','agents/content/nativeGuideAuditService.js','agents/content/nativeGuideAuditProof.js','agents/content/nativeGuideRuntime.js','agents/content/nativeGuideConfiguration.js','agents/content/nativeGuideReviewKeys.js','agents/content/nativeGuideTrust.js','agents/content/nativeGuideHistoricalBinding.js'];
function trusted() { return validateTrustedReviewers(keys,process.env.CODEX_ENVIRONMENT_ID); }
function ready() {
  if(process.env.ICC_CLOUD_ROUTINE!=='1'||process.env.ICC_GUIDE_NATIVE_REVIEW!=='1')throw new Error('Native Guide requires its explicit Cloud mode');
  if(!process.env.CODEX_ENVIRONMENT_ID)throw new Error('Native Guide author environment identity is unavailable');
  if(['GUIDE_CONTENT_DIR','GUIDE_IMAGE_DIR','GUIDE_DRAFT_DIR','GUIDE_REPORT_DIR','GUIDE_QUEUE_PATH','GUIDE_CAPABILITY_PATH'].some(k=>process.env[k]))throw new Error('Native Guide requires canonical managed paths');
  if(process.env.GUIDE_STATE_BRANCH && process.env.GUIDE_STATE_BRANCH!=='guide-state')throw new Error('Native Guide requires the production Guide state branch');
  trusted();
  const {verifyConfiguration}=require('./nativeGuideConfiguration');
  verifyConfiguration({environment:process.env.CODEX_ENVIRONMENT_ID,expectedEnvironment:'ccarenv_b64_Y2NhcmVudl8zOGFlZjYzMGUwZDA4MTkxYmJmZTE5MDk4Mjk4OThiYg',identityDir:'/workspace/icc-guides-cloud-identities',privateDir:'/workspace/icc-guides-private-state',guidesCertPin:'99ac61ec8d5a6abc3fef675d30913eabe01ce2b167c8fc1084951df1e6534afc',blogCertPin:'2036b575d1c7f3b3eb37c6fae202126cc95aa8c32dda03441b9ab0c636bddb43',signerPin:'de135a562aae8099fe5916cb2dbdb80c7e77888de8eac4879c4e38a0f67d1906'});
  const origin=checked('git',['remote','get-url','origin']);
  if(!/(?:github\.com[:/])Admin-Qms\/icc-website-main(?:\.git)?$/i.test(origin))throw new Error('Guide repository identity mismatch');
  const head=checked('git',['rev-parse','HEAD']);const remote=checked('git',['ls-remote','--exit-code','--heads','origin','refs/heads/main']).split(/\s+/)[0];if(head!==remote)throw new Error('Guide main changed');
  assertSource();assertLease();assertDigestLease();
}
function checked(cmd,args) {
  try { return execFileSync(cmd,args,{cwd:config.SITE_ROOT,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim(); }
  catch { throw new Error('Native Guide source or lease verification failed'); }
}
function assertSource() {
  const names=CODE_FILES.map(f=>'team/'+f).concat(['team/GUIDE-WRITER.md','team/data/guide-writing-rules.md','team/agents/content/nativeReviewEnvelope.js','lib/guide-contract.cjs']);
  checked('git',['ls-files','--error-unmatch','--',...names]);
  if(checked('git',['status','--porcelain','--untracked-files=no']))throw new Error('Native Guide requires a clean tracked checkout');
}
function assertLease(){ checked(process.execPath,['team/scripts/routine-state.js','assert-lock','--kind','guides']); }
function assertDigestLease(){
 const rev=checked('git',['ls-remote','--exit-code','--heads','origin','refs/heads/icc-routine-locks']).split(/\s+/)[0];
 checked('git',['fetch','-q','--no-tags','origin','+refs/heads/icc-routine-locks:refs/remotes/origin/icc-routine-locks']);
 if(checked('git',['rev-parse','refs/remotes/origin/icc-routine-locks'])!==rev)throw Error('Guide lease changed');
 const remote=JSON.parse(checked('git',['show',rev+':leases.json'])).guides;
 const local=JSON.parse(fs.readFileSync(path.resolve(config.SITE_ROOT,checked('git',['rev-parse','--git-path','icc-guides-lease.json'])),'utf8'));
 if(typeof local.token!=='string'||!local.token||!remote||Object.hasOwn(remote,'token')||remote.tokenHash!==crypto.createHash('sha256').update(local.token).digest('hex')||!Number.isFinite(remote.expiresAt)||remote.expiresAt<=Date.now())throw Error('Digest Guide lease unavailable');
}
function authorize(){ready();assertSource();assertLease();}
function identity(){
  ready();assertSource();assertLease();
  const leasePath=path.resolve(config.SITE_ROOT,checked('git',['rev-parse','--git-path','icc-guides-lease.json']));
  if(!fs.lstatSync(leasePath).isFile())throw new Error('Native Guide lease is unavailable');
  const lease=JSON.parse(fs.readFileSync(leasePath,'utf8'));
  if(typeof lease.token!=='string'||!lease.token||!Number.isFinite(lease.expiresAt)||lease.expiresAt<=Date.now())throw new Error('Native Guide lease is unavailable or expired');
  return {checkout:checked('git',['rev-parse','HEAD']),leaseFingerprint:crypto.createHash('sha256').update(lease.token).digest('hex'),authorEnvironment:process.env.CODEX_ENVIRONMENT_ID};
}
function rules(){return ['AGENTS.md','team/CLOUD-SETUP.md','.agents/skills/write-software-guide/SKILL.md','team/GUIDE-WRITER.md','team/GUIDE-ROUTINE.md','team/data/guide-writing-rules.md'].map(f=>'--- '+f+' ---\n'+fs.readFileSync(path.join(config.SITE_ROOT,f),'utf8')).join('\n');}
function code(){return Object.fromEntries(CODE_FILES.map(f=>[f,fs.readFileSync(path.join(config.SITE_ROOT,'team',f),'utf8')]));}
function legacyBinding(id){
  if(id!=='20261221184208-first-use-forklift-capacity-evidence-c248e0')return null;
  // ready() has verified clean protected main and the live digest lease.
  const old='aca7c45834e72f2ae90b39c86bfbfe108bff292d';
  try { execFileSync('git',['merge-base','--is-ancestor',old,'HEAD'],{cwd:config.SITE_ROOT,stdio:'ignore'}); }
  catch { throw new Error('Native Guide historical source is not an ancestor'); }
  const files=CODE_FILES.filter(f=>f!=='agents/content/nativeGuideHistoricalBinding.js');
  const reviewCode=Object.fromEntries(files.map(f=>[f,execFileSync('git',['show',`${old}:team/${f}`],{cwd:config.SITE_ROOT,encoding:'utf8',stdio:['ignore','pipe','pipe']})]));
  const codeHash='c05ff8dd7e2e2890244cf6626a953152415dac52eca2bee1095cd72f7ddd67d8';
  if(require('../../../lib/guide-contract.cjs').hashValue(reviewCode)!==codeHash)throw new Error('Native Guide historical source package changed');
  const bridgeFiles=new Set(['nativeGuideAuditHistory.js','nativeGuideAuditProof.js','nativeGuideAuditService.js','nativeGuideChapterService.js','nativeGuideFailureHistory.js','nativeGuidePredecessors.js','nativeGuideRuntime.js'].map(f=>'agents/content/'+f));
  const current=code();
  if(files.some(f=>!bridgeFiles.has(f) && current[f]!==reviewCode[f]))throw new Error('Native Guide historical review contract changed');
  return {jobId:'20261221184208-first-use-forklift-capacity-evidence-c248e0',slot:'2026-W52-slot-1',topicId:'first-use-forklift-capacity-evidence',checkout:old,reviewCode,codeHash};
}
function services(id){
  ready();
  const manager=require('./guideManager');
  const deps={store,manager,trust:trusted(),loadRules:rules,loadReviewCode:code,liveIdentity:identity,assertLease,legacyBinding:legacyBinding(id)};
  return {chapter:createNativeGuideChapterService(deps),audit:createNativeGuideAuditService(deps),manager,legacyBinding:deps.legacyBinding};
}
function output(file,data){
  const dest=path.resolve(file),root=fs.realpathSync('/tmp'),parent=fs.realpathSync(path.dirname(dest));
  if(!(parent===root||parent.startsWith(root+path.sep)))throw new Error('Native Guide request output must be under /tmp');
  fs.writeFileSync(dest,JSON.stringify(data)+'\n',{flag:'wx',mode:0o600});
  return {request:dest};
}
function receipt(file){const p=path.resolve(file),st=fs.lstatSync(p);if(!st.isFile()||st.size>4*1024*1024)throw new Error('Native Guide receipt must be a small regular file');return JSON.parse(fs.readFileSync(p,'utf8'));}
function chapterRequest(id,page,file){return output(file,services(id).chapter.request(id,page));}
function chapterAccept(id,page,file){return services(id).chapter.accept(id,page,receipt(file));}
async function auditRequest(id,file){return output(file,await services(id).audit.request(id));}
function auditAccept(id,file){return services(id).audit.accept(id,receipt(file));}
async function verifyAudit(id){
  const s=services(id),i=identity();
  return verifyNativeAuditProof({store,manager:s.manager,id,trust:trusted(),checkout:i.checkout,authorEnvironment:i.authorEnvironment,rules:rules(),reviewCode:code(),legacyBinding:s.legacyBinding});
}
module.exports={ready,authorize,chapterRequest,chapterAccept,auditRequest,auditAccept,verifyAudit,rules,code,legacyBinding};
