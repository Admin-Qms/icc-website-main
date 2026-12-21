'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const {validateReviewContext}=require('../agents/content/guidesBlogReviewContext');
test('independent context rejects slot, corpus, policy and lease changes',()=>{
 const i={assignment:{draft:{slotDate:'2026-12-21',title:'Title',metaDescription:'Meta'}},slot:'2026-12-21',checkout:'a'.repeat(40),run:'b'.repeat(64),title:'Title',meta:'Meta',body:'Body',normalizedBody:'body',comparisons:[],rubric:'rules',facts:'facts',capabilities:'capabilities'};
 const t={slot:i.slot,checkout:i.checkout,lease:{tokenHash:i.run,expiresAt:200},now:100,normalizedBody:'body',comparisons:[],rubric:'rules',facts:'facts',capabilities:'capabilities',publishedToday:false};
 assert.equal(validateReviewContext(i,t),true);assert.throws(()=>validateReviewContext(i,null));
 for(const changed of [{slot:'2026-12-22'},{checkout:'c'.repeat(40)},{publishedToday:true},{lease:{tokenHash:'d'.repeat(64),expiresAt:200}},{lease:{tokenHash:i.run,expiresAt:99}},{lease:{tokenHash:i.run,token:'raw',expiresAt:200}},{comparisons:[{}]},{rubric:'changed'},{facts:'changed'},{capabilities:'changed'},{normalizedBody:'different'}]) assert.throws(()=>validateReviewContext(i,{...t,...changed}));
 assert.throws(()=>validateReviewContext({...i,title:'other'},t));
});
