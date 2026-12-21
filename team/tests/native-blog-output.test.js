'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const source = path.resolve(__dirname, '../..');
test('native prepare checks output after dependency installation and before restore or brief', () => {
  const script = fs.readFileSync(path.join(source, 'team/scripts/scheduled-run.sh'), 'utf8');
  const prepare = script.split('  prepare)')[1].split('  save-state)')[0];
  const check = prepare.indexOf('node team/scripts/native-blog-output.js prepare-check');
  for (const step of ['npm ci --prefix team', 'npm ci --no-audit', 'routine_state restore', 'brief_args=(blog brief)', 'node team/pm.js "${brief_args[@]}"']) assert.notEqual(prepare.indexOf(step), -1);
  assert.ok(check > prepare.indexOf('npm ci --prefix team'));
  assert.ok(check > prepare.indexOf('npm ci --no-audit'));
  assert.ok(check < prepare.indexOf('routine_state restore'));
  assert.ok(check < prepare.indexOf('brief_args=(blog brief)'));
  assert.ok(check < prepare.indexOf('node team/pm.js "${brief_args[@]}"'));
  assert.match(prepare, /prepare-check; then release_routine; exit 1; fi/);
});
function setup(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(),'icc-output-fixture-')); t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  for (const d of ['team/scripts','team/agents/shared','content/blog','public/images/blog']) fs.mkdirSync(path.join(root,d),{recursive:true});
  fs.copyFileSync(path.join(source,'team/scripts/native-blog-output.js'),path.join(root,'team/scripts/native-blog-output.js'));
  fs.copyFileSync(path.join(source,'team/agents/shared/config.js'),path.join(root,'team/agents/shared/config.js'));
  fs.symlinkSync(path.join(source,'team/node_modules'),path.join(root,'team/node_modules'),'dir');
  fs.writeFileSync(path.join(root,'source.js'),'trusted source');fs.writeFileSync(path.join(root,'team/agents/shared/registry.js'),'trusted registry');
  const git=(...args)=>{let p=spawnSync('git',args,{cwd:root,encoding:'utf8'});assert.equal(p.status,0,p.stderr);return p.stdout.trim()};
  git('init','-q');git('add','.');git('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-qm','base');git('update-ref','refs/remotes/origin/main','HEAD');
  const fixture=path.join(root,'draft.json');fs.writeFileSync(fixture,JSON.stringify({slug:'own-article'}));
  const receipt=path.join(root,'receipt.json');const files=['content/blog/own-article.md','public/images/blog/own-article/hero.webp','public/images/blog/own-article/inline-1.webp','public/images/blog/own-article/inline-2.webp'];
  const check=(...args)=>spawnSync(process.execPath,['team/scripts/native-blog-output.js',...args],{cwd:root,env:{...process.env,ICC_ENV_FILE:path.join(root,'none'),BLOG_CONTENT_DIR:path.join(root,'content/blog'),BLOG_IMAGE_DIR:path.join(root,'public/images/blog')},encoding:'utf8'});
  const materialize=()=>{for(const f of files){fs.mkdirSync(path.dirname(path.join(root,f)),{recursive:true});fs.writeFileSync(path.join(root,f),`validated ${f}`)};let data={version:1,slug:'own-article',files:files.map(f=>({path:f,sha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(root,f))).digest('hex')}))};fs.writeFileSync(receipt,JSON.stringify(data));};
  return {root,fixture,receipt,files,check,materialize,git};
}
test('preflight blocks stale unrelated same-day content, preexisting targets, and dirty source or registry',t=>{
  const f=setup(t);assert.equal(f.check('preflight',f.fixture).status,0);
  const stale=path.join(f.root,'content/blog/unrelated.md');fs.writeFileSync(stale,'---\ndate: 2026-12-21\n---\nstale');assert.notEqual(f.check('preflight',f.fixture).status,0);fs.unlinkSync(stale);
  const image=path.join(f.root,'public/images/blog/own-article');fs.mkdirSync(image);assert.notEqual(f.check('preflight',f.fixture).status,0);fs.rmdirSync(image);
  for(const name of ['source.js','team/agents/shared/registry.js']) {const p=path.join(f.root,name),old=fs.readFileSync(p);fs.appendFileSync(p,' tampered');assert.notEqual(f.check('preflight',f.fixture).status,0);fs.writeFileSync(p,old);}
});
test('verified exact output is required and any working or staged tampering is rejected',t=>{
  const f=setup(t);assert.notEqual(f.check('verify',f.fixture,f.receipt).status,0,'missing success cannot proceed');f.materialize();assert.equal(f.check('verify',f.fixture,f.receipt).status,0);
  const img=path.join(f.root,f.files[1]);const saved=fs.readFileSync(img);fs.appendFileSync(img,'tampered');assert.notEqual(f.check('verify',f.fixture,f.receipt).status,0);fs.writeFileSync(img,saved);
  const extra=path.join(f.root,'public/images/blog/own-article/extra.webp');fs.writeFileSync(extra,'extra');assert.notEqual(f.check('verify',f.fixture,f.receipt).status,0);fs.unlinkSync(extra);
  f.git('add','--',...f.files);assert.equal(f.check('verify-staged',f.fixture,f.receipt).status,0);
  fs.appendFileSync(img,'changed');assert.notEqual(f.check('verify-staged',f.fixture,f.receipt).status,0);fs.writeFileSync(img,saved);
  f.git('reset','-q','--',f.files[1]);fs.writeFileSync(img,'alternate');f.git('add','--',f.files[1]);fs.writeFileSync(img,saved);assert.notEqual(f.check('verify-staged',f.fixture,f.receipt).status,0);
});

test('committed-tree verification detects a pre-commit hook changing staged artifact bytes', t => {
  const f=setup(t);const base=f.git('rev-parse','HEAD');f.materialize();f.git('add','--',...f.files);
  assert.equal(f.check('verify-staged',f.fixture,f.receipt).status,0);
  const hook=path.join(f.root,'.git/hooks/pre-commit');fs.writeFileSync(hook,`#!/bin/sh\nprintf 'hook substitution' > public/images/blog/own-article/hero.webp\ngit add public/images/blog/own-article/hero.webp\n`);fs.chmodSync(hook,0o755);
  f.git('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-qm','hook-tampered output');
  const check=f.check('verify-commit',f.fixture,f.receipt,base);assert.notEqual(check.status,0);assert.match(check.stderr,/committed artifact changed/i);
});
test('committed-tree verification requires the expected parent and only the four artifacts', t => {
  const f=setup(t);const base=f.git('rev-parse','HEAD');f.materialize();f.git('add','--',...f.files);
  f.git('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-qm','valid output');
  assert.equal(f.check('verify-commit',f.fixture,f.receipt,base).status,0);
  assert.notEqual(f.check('verify-commit',f.fixture,f.receipt,'0'.repeat(40)).status,0);
  fs.writeFileSync(path.join(f.root,'extra.txt'),'unrelated');f.git('add','extra.txt');
  f.git('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','--amend','-qm','extra output');
  const check=f.check('verify-commit',f.fixture,f.receipt,base);assert.notEqual(check.status,0);assert.match(check.stderr,/path set changed/i);
});
test('failed pre-commit output cleanup removes only matching generated files and preserves foreign material', t => {
  const f=setup(t);const base=f.git('rev-parse','HEAD');f.materialize();
  let clean=f.check('cleanup',f.fixture,f.receipt,base);assert.equal(clean.status,0,clean.stderr);assert.match(clean.stdout,/NATIVE_OUTPUT_CLEANED/);assert.equal(f.check('prepare-check').status,0);
  f.materialize();const foreign=path.join(f.root,'public/images/blog/own-article/foreign.webp');fs.writeFileSync(foreign,'foreign');const changed=path.join(f.root,f.files[2]);fs.writeFileSync(changed,'foreign replacement');
  clean=f.check('cleanup',f.fixture,f.receipt,base);assert.equal(clean.status,0,clean.stderr);assert.match(clean.stderr,/NATIVE_OUTPUT_PRESERVED/);assert.equal(fs.readFileSync(foreign,'utf8'),'foreign');assert.equal(fs.readFileSync(changed,'utf8'),'foreign replacement');
  for(const n of [f.files[0],f.files[1],f.files[3]])assert.equal(fs.existsSync(path.join(f.root,n)),false);
  assert.notEqual(f.check('prepare-check').status,0,'remaining foreign output prevents false published-day detection');
});
