'use strict';
const {test}=require('node:test'); const assert=require('node:assert/strict'); const fs=require('node:fs'); const os=require('node:os'); const path=require('node:path'); const {execFileSync}=require('node:child_process');
const {snapshot,verify}=require('../agents/content/nativeScoutOutput');
test('native output rejects tampered committed queue and changed parent',()=>{
 const old=process.cwd(), dir=fs.mkdtempSync(path.join(os.tmpdir(),'scout-output-'));
 const g=(...a)=>execFileSync('git',a,{stdio:'ignore'}); const write=(p,v)=>fs.writeFileSync(p,JSON.stringify(v));
 try {process.chdir(dir); g('init','-q');g('config','user.name','fixture');g('config','user.email','fixture@example.invalid');fs.mkdirSync('team/memory',{recursive:true});fs.mkdirSync('team/data',{recursive:true});const q='team/memory/guide-topic-queue.json',b='team/data/external-link-bank.json';write(q,{queue:[]});write(b,{industries:{software_guides:[]}});g('add','.');g('commit','-qm','base');
 const p={id:'fixture',topic:'T',primaryKeyword:'K',audience:'A',problem:'P',moduleSlugs:['m'],outlineChapters:[],sources:[{url:'https://a',name:'A',context:'C'}]};write(q,{queue:[{...p,aliases:[],secondaryKeywords:[],approval:'approved',proposedBy:'topic-scout',approvedBy:'scout-reviewer',reviewRules:{a:'pass',b:'pass',c:'pass',d:'pass',e:'pass'},reviewFindings:[],sources:['https://a']}]});const s=snapshot(p);g('add','.');g('commit','-qm','result');verify(s);write(q,{queue:[]});g('add','.');g('commit','--amend','--allow-empty','--no-edit','-q');assert.throws(()=>verify(s),/changed/);g('commit','--allow-empty','-qm','changed parent');assert.throws(()=>verify(s),/parent/);
 } finally {process.chdir(old);fs.rmSync(dir,{recursive:true,force:true});}
});
