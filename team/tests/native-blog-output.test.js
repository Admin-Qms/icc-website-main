'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const source = path.resolve(__dirname, '../..');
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
