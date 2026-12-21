'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const {setupReview,passedReview}=require('./helpers/guideReviewFixture');
const {parseGuidePage}=require('../../lib/guide-contract.cjs');
const {chapterRequest}=require('../agents/content/nativeGuidePayload');
const {evaluateNativeChapter}=require('../agents/content/nativeGuideChapterCore');
const {canonical,digest}=require('../agents/content/nativeReviewEnvelope');
const {DOMAIN,RECEIPT_VERSION}=require('../agents/content/nativeGuideEnvelope');
function fixture(t) {
 const f=setupReview(t),slug=f.job.manifest.chapters[0].slug,file=f.writePage(slug);f.store.updateJob(f.job.id,{productionSlotId:'2026-W01-slot-1'});
 const job=f.store.loadJob(f.job.id),page=parseGuidePage(fs.readFileSync(file,'utf8')),context=f.service.getGuideContext(job.id,slug),research=JSON.parse(fs.readFileSync(path.join(job.directory,'research.json'))),outline=JSON.parse(fs.readFileSync(path.join(job.directory,'outline.json'))),brief=fs.readFileSync(path.join(job.directory,'chapter-briefs',slug+'.md'),'utf8');
 return {...f,job,page,context,research,outline,brief,rules:'test rules',reviewCode:{chapter:'test code'},checkout:'a'.repeat(40),leaseFingerprint:'b'.repeat(64),authorEnvironment:'guides-test'};
}
function signed(x, editVerdict = () => {}) {
 const {publicKey,privateKey}=crypto.generateKeyPairSync('ed25519');const trust=[{id:'reviewer',environmentId:'blog-test',publicKey:publicKey.export({type:'spki',format:'pem'})}];const req=chapterRequest(x);const verdict={copyedit:{cleaner:'passed',grammar:'passed',bodySha256:crypto.createHash('sha256').update(x.page.body).digest('hex')},review:passedReview()};editVerdict(verdict);const data={version:RECEIPT_VERSION,requestHash:digest(req),reviewerId:'reviewer',reviewerEnvironment:'blog-test',issuedAt:new Date().toISOString(),verdict};return {trust,receipt:{...data,signature:crypto.sign(null,Buffer.from(DOMAIN+canonical(data)),privateKey).toString('base64')}};
}
test('separate signed chapter plus current deterministic checks advances context without writing state',t=>{const x=fixture(t),s=signed(x),before=fs.readFileSync(path.join(x.job.directory,'state.json'));const r=evaluateNativeChapter({...x,...s});assert.equal(r.pass,true);assert.equal(r.nextContext.reviewedChapters[0].slug,x.page.slug);assert.deepEqual(fs.readFileSync(path.join(x.job.directory,'state.json')),before);});
test('signed page cannot pass after a body change or without the pinned reviewer',t=>{const x=fixture(t),s=signed(x);assert.throws(()=>evaluateNativeChapter({...x,...s,page:{...x.page,body:x.page.body+' changed'}}));assert.throws(()=>evaluateNativeChapter({...x,...s,trust:[]}));});
test('a correctly signed failed semantic finding refuses advancement',t=>{const x=fixture(t),s=signed(x,v=>{v.review.claims='failed';v.review.findings=[{section:'Inputs',reason:'Unsupported claim',action:'Correct the claim'}];});assert.throws(()=>evaluateNativeChapter({...x,...s}),/incomplete or not passing/);});
