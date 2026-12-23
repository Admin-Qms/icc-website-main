'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {historicalBinding}=require('../agents/content/nativeGuideHistoricalBinding');
const {hashValue}=require('../../lib/guide-contract.cjs');
test('historical source binding admits only the explicit job, slot, topic, checkout and exact code',()=>{
 const oldCode={a:'old'},newCode={a:'new'},job={id:'fixture-job',productionSlotId:'slot',topic:{id:'topic'}},legacyBinding={jobId:job.id,slot:'slot',topicId:'topic',checkout:'a'.repeat(40),reviewCode:oldCode,codeHash:hashValue(oldCode)},request={jobId:job.id,checkout:legacyBinding.checkout,payload:{reviewCode:oldCode}},base={request,job,checkout:'b'.repeat(40),reviewCode:newCode,legacyBinding};
 assert.deepEqual(historicalBinding(base),{checkout:legacyBinding.checkout,reviewCode:oldCode});
 for(const update of [
  {job:{...job,id:'other'}}, {job:{...job,productionSlotId:'other'}}, {job:{...job,topic:{id:'other'}}},
  {request:{...request,jobId:'other'}}, {request:{...request,checkout:'c'.repeat(40)}},
  {request:{...request,payload:{reviewCode:{a:'tampered'}}}}, {legacyBinding:{...legacyBinding,reviewCode:{a:'tampered'}}},
  {legacyBinding:undefined}
 ]) assert.throws(()=>historicalBinding({...base,...update}),/binding/);
 const live={...request,checkout:base.checkout,payload:{reviewCode:newCode}};
 assert.deepEqual(historicalBinding({...base,request:live,legacyBinding:undefined}),{checkout:base.checkout,reviewCode:newCode});
 assert.throws(()=>historicalBinding({...base,request:{...live,payload:{reviewCode:oldCode}},legacyBinding:undefined}),/binding/);
});
test('future job has no historical dependency or legacy authorization',()=>{
 const runtime=require('../agents/content/nativeGuideRuntime');
 assert.equal(runtime.legacyBinding('future-guide-job'),null);
 const old={a:'old'},request={jobId:'future-guide-job',checkout:'a'.repeat(40),payload:{reviewCode:old}},job={id:'future-guide-job',productionSlotId:'future-slot',topic:{id:'future-topic'}};
 assert.throws(()=>historicalBinding({request,job,checkout:'b'.repeat(40),reviewCode:{a:'current'},legacyBinding:runtime.legacyBinding(job.id)}),/binding/);
});
