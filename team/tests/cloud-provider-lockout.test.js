'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const path=require('node:path');
const repo=path.resolve(__dirname,'../..');
function run(args,script,extra={}) {
  const env={PATH:process.env.PATH,NODE_PATH:process.env.NODE_PATH,ICC_ENV_FILE:'/dev/null',...extra};
  return spawnSync(process.execPath,['-e',script,...args],{cwd:repo,env,encoding:'utf8'});
}
test('Cloud blog, guide, and scout refuse before looking up any text key or calling any provider',()=>{
  const check=`process.argv=['node','team/pm.js',process.argv[1]];const llm=require('./team/agents/shared/claude'),config=require('./team/agents/shared/config');let calls=0;for(const k of Object.keys(llm._providers))llm._providers[k]=async()=>{calls++;throw Error('provider called')};llm.claudeCall('s','u').then(()=>process.exit(2),e=>{if(e.code!=='CLOUD_TEXT_PROVIDER_BLOCKED'||calls||config.CLAUDE_API_KEY||config.GEMINI_API_KEY||config.OPENAI_API_KEY)process.exit(3)});`;
  for(const command of ['blog','guide','scout']){const r=run([command],check,{ICC_CLOUD_ROUTINE:'1',CLAUDE_API_KEY:'local-test-only',GEMINI_API_KEY:'local-test-only',OPENAI_API_KEY:'local-test-only'});assert.equal(r.status,0,`${command}: ${r.stderr}`);}
});
test('actual Cloud guide outline command fails before reading a fixture',()=>{
  const env={PATH:process.env.PATH,NODE_PATH:process.env.NODE_PATH,ICC_ENV_FILE:'/dev/null',ICC_CLOUD_ROUTINE:'1'};
  const r=spawnSync(process.execPath,['team/pm.js','guide','outline','--fixture','/missing-never-read.json'],{cwd:repo,env,encoding:'utf8'});
  assert.equal(r.status,1);assert.match(r.stderr,/CLOUD_TEXT_PROVIDER_BLOCKED/);assert.doesNotMatch(r.stderr,/ENOENT/);
});
test('manual calls keep local provider stubs and missing-key behavior',()=>{
  const check=`process.argv=['node','team/pm.js','guide'];const llm=require('./team/agents/shared/claude');llm._providers.claude=async()=>({text:'fixture',truncated:false});llm.claudeCall('s','u').then(x=>{if(x!=='fixture')process.exit(2)},()=>process.exit(3));`;
  const r=run([],check,{CLAUDE_API_KEY:'local-test-only',LLM_PROVIDERS:'claude'});assert.equal(r.status,0,r.stderr);
  const missing=run([],`process.argv=['node','team/pm.js','guide'];require('./team/agents/shared/claude').claudeCall('s','u').then(()=>process.exit(2),e=>{if(!/not set/.test(e.message))process.exit(3)});`);assert.equal(missing.status,0,missing.stderr);
});
test('explicit native Blog guard remains in manual mode',()=>{
 const r=run([],`process.argv=['node','team/pm.js','blog'];require('./team/agents/shared/claude').claudeCall('s','u').then(()=>process.exit(2),e=>{if(!/Native Blog mode prohibits/.test(e.message))process.exit(3)});`,{ICC_BLOG_NATIVE_REVIEW:'1'});assert.equal(r.status,0,r.stderr);
});
test('Guide outline propagates the central block without fallback or retry',async()=>{
  const {designGuideOutline}=require('../agents/content/outlineArchitect');
  const topic={id:'capa-workflows',topic:'CAPA software workflows',primaryKeyword:'CAPA software',moduleSlugs:['nonconformance-capa'],problem:'Following findings through containment, action and verification'};
  const research={sources:[{id:'source',supportedClaims:['A documented claim.']}],capabilityIds:[]};
  let calls=0;const error=Object.assign(new Error('blocked'),{code:'CLOUD_TEXT_PROVIDER_BLOCKED'});
  await assert.rejects(designGuideOutline(topic,research,{call:async()=>{calls++;throw error;},log:()=>{}}),e=>e===error);assert.equal(calls,1);
});
test('Cloud selection survives an overriding local environment file',t=>{
 const fs=require('node:fs'),os=require('node:os');const dir=fs.mkdtempSync(path.join(os.tmpdir(),'icc-cloud-lockout-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));const file=path.join(dir,'env');fs.writeFileSync(file,'ICC_CLOUD_ROUTINE=0\n');
 const r=run(['guide'],`process.argv=['node','team/pm.js',process.argv[1]];require('./team/agents/shared/claude').claudeCall('s','u').then(()=>process.exit(2),e=>{if(e.code!=='CLOUD_TEXT_PROVIDER_BLOCKED')process.exit(3)});`,{ICC_CLOUD_ROUTINE:'1',ICC_ENV_FILE:file});assert.equal(r.status,0,r.stderr);
});
