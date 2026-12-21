'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '../..');

test('native wrapper forwards a proposal, permits resume and releases on missing proposal', t => {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'icc-native-wrapper-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const scripts=path.join(dir,'team/scripts'),bin=path.join(dir,'bin');fs.mkdirSync(scripts,{recursive:true});fs.mkdirSync(bin);
  for(const name of ['scheduled-run.sh','routine-common.sh'])fs.copyFileSync(path.join(root,'team/scripts',name),path.join(scripts,name));
  for(const name of ['git','npm'])fs.writeFileSync(path.join(bin,name),'#!/bin/sh\nexit 0\n',{mode:0o755});
  fs.writeFileSync(path.join(bin,'node'),`#!/bin/bash
printf '%s\\n' "$*" >> "$TRACE_FILE"
case "$1" in
  team/scripts/routine-state.js) printf 'LOCK_%s\\n' "$2" ;;
  team/scripts/native-blog-output.js) [ "$2" = prepare-check ] || exit 3; [ "${'$'}{MOCK_GUARD_FAIL:-0}" != 1 ] || exit 1 ;;
  team/scripts/provider-status.js) printf 'native fixture status\\n' ;;
  team/pm.js)
    if [ "${'$'}{MOCK_NO_BRIEF:-0}" = 1 ]; then echo NATIVE_PROPOSAL_REQUIRED; exit 1; fi
    printf 'BRIEF %s\\n' "$MOCK_FOLDER" ;;
  *) exit 3 ;;
esac
`,{mode:0o755});
  const trace=path.join(dir,'trace'),proposal=path.join(dir,'native proposal.json');fs.writeFileSync(proposal,'{}');
  const env={...process.env,PATH:`${bin}:${process.env.PATH}`,ICC_CLOUD_ROUTINE:'1',ICC_BLOG_NATIVE_REVIEW:'1',TRACE_FILE:trace,MOCK_FOLDER:path.join(dir,'managed')};
  const run=(args,extra={})=>spawnSync('bash',[path.join(scripts,'scheduled-run.sh'),'prepare',...args],{cwd:dir,env:{...env,...extra},encoding:'utf8',timeout:10000});
  const fresh=run([proposal]);assert.equal(fresh.status,0,fresh.stderr);assert.match(fresh.stdout,/BRIEF /);assert.ok(fs.readFileSync(trace,'utf8').includes('team/scripts/native-blog-output.js prepare-check'));assert.ok(fs.readFileSync(trace,'utf8').includes(`team/pm.js blog brief --native-proposal ${proposal}`));
  fs.writeFileSync(trace,'');const resume=run([]);assert.equal(resume.status,0,resume.stderr);assert.ok(fs.readFileSync(trace,'utf8').includes('team/pm.js blog brief\n'));
  fs.writeFileSync(trace,'');const missing=run([],{MOCK_NO_BRIEF:'1'});assert.notEqual(missing.status,0);assert.ok(fs.readFileSync(trace,'utf8').includes('team/scripts/routine-state.js release --kind blog'));
  fs.writeFileSync(trace,'');const refused=run([proposal],{MOCK_GUARD_FAIL:'1'});assert.notEqual(refused.status,0);const calls=fs.readFileSync(trace,'utf8');assert.ok(calls.includes('team/scripts/native-blog-output.js prepare-check'));assert.ok(calls.includes('team/scripts/routine-state.js release --kind blog'));assert.ok(!calls.includes('team/scripts/provider-status.js'));assert.ok(!calls.includes('team/pm.js blog brief'));
});
