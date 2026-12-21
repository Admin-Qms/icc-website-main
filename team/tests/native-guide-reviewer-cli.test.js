'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process'),path=require('node:path');
const root=path.resolve(__dirname,'../..');
test('production reviewer CLI rejects missing or foreign Cloud identity before accessing a request',()=>{
 for(const id of ['', 'foreign-cloud']){const r=spawnSync(process.execPath,['team/scripts/native-guide-reviewer.js','open','/missing/request.json'],{cwd:root,env:{PATH:process.env.PATH,NODE_PATH:process.env.NODE_PATH,ICC_ENV_FILE:'/dev/null',ICC_CLOUD_ROUTINE:'1',CODEX_ENVIRONMENT_ID:id},encoding:'utf8'});assert.equal(r.status,1);assert.match(r.stderr,/Verified Blog Cloud identity required/);assert.doesNotMatch(r.stderr,/ENOENT/);}
});
test('live context rejects foreign identity without reading remote or private Guide files',()=>{
 const js="require('./team/agents/content/nativeGuideLiveContext').trustedContext({});process.exit(9)";
 const r=spawnSync(process.execPath,['-e',js],{cwd:root,env:{PATH:process.env.PATH,NODE_PATH:process.env.NODE_PATH,ICC_ENV_FILE:'/dev/null',ICC_CLOUD_ROUTINE:'1',CODEX_ENVIRONMENT_ID:'foreign-cloud'},encoding:'utf8'});
 assert.notEqual(r.status,0);assert.match(r.stderr,/Actual Blog Cloud identity required/);
});
