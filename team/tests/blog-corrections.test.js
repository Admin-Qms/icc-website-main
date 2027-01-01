'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {makeReceiver} = require('../agents/content/guidesBlogReviewReceiver');
const {validateCorrections} = require('../agents/content/blogCorrections');
const {verifyEnvelope} = require('../agents/content/nativeReviewEnvelope');
function setup() {
  const input = {assignment:{draft:{slotDate:'2026-12-21',title:'Title',metaDescription:'Meta'}},
    slot:'2026-12-21',checkout:'a'.repeat(40),run:'b'.repeat(64),title:'Title',meta:'Meta',
    body:'Body',normalizedBody:'body',comparisons:[],rubric:'rules',facts:'facts',capabilities:'capabilities'};
  const context = () => ({...input,lease:{tokenHash:input.run,expiresAt:200},now:100});
  const sent = [];
  const exchange = {receive:()=>({revision:'a'.repeat(40),payload:input}),publish:x=>sent.push(x)};
  const receiver = makeReceiver({exchange,context,pins:{receive:{},publish:{},publicKey:'invalid'}});
  const request = receiver.receive();
  const findings = [{category:'source-placement',evidenceId:'article:paragraph:0'}];
  const options = {request,findings,expiresAt:190,expectedParent:null,saveOutcome:()=>{}};
  return {receiver,options,sent,input};
}
test('correction transport binds to the exact input and cannot issue a pass',()=>{
  const {receiver,options,sent,input} = setup();
  let stored;
  receiver.reject({...options,saveOutcome:(_,x)=>{stored=x;}});
  assert.equal(sent.length,1);
  const notice = sent[0].payload;
  assert.deepEqual(stored,notice);
  assert.deepEqual(validateCorrections(notice,input).findings,options.findings);
  assert.throws(()=>validateCorrections(notice,{...input,body:'Revised'}));
  assert.throws(()=>validateCorrections({...notice,verdict:{}},input));
  assert.equal(verifyEnvelope({envelope:notice,expectedInput:input,pinnedPublicKey:'invalid'}),false);
  assert.throws(()=>receiver.respond({...options,receipt:notice}),/receipt mismatch/);
  assert.equal(sent.length,1);
});
test('reject stale or empty findings, free text, stale ownership, expiry and changed input',()=>{
  const {receiver,options,sent,input} = setup();
  const base = options.findings[0];
  for (const findings of [[],[{...base,category:'arbitrary'}],[{...base,text:'draft'}],[{...base,evidenceId:'article:paragraph:1'}]])
    assert.throws(()=>receiver.reject({...options,findings}),/Invalid Blog/);
  for (const expiresAt of [99,200,201]) assert.throws(()=>receiver.reject({...options,expiresAt}),/expiry/);
  assert.throws(()=>receiver.reject({...options,saveOutcome:()=>{throw Error('Invalid checkpoint owner');}}),/owner/);
  assert.throws(()=>receiver.reject({...options,saveOutcome:()=>{input.body='Changed';}}),/changed/);
  assert.equal(sent.length,0);
});
