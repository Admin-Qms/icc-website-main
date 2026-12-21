'use strict';
const {test}=require('node:test'); const assert=require('node:assert/strict');
const {makeReceiver,productionReceiver}=require('../agents/content/guidesBlogReviewReceiver');
test('receiver blocks unprovisioned identity and refuses unsigned or changed responses',()=>{
 assert.throws(()=>productionReceiver(),/not provisioned/);
 const input={assignment:{draft:{slotDate:'2026-12-21',title:'Title',metaDescription:'Meta'}},slot:'2026-12-21',checkout:'a'.repeat(40),run:'b'.repeat(64),title:'Title',meta:'Meta',body:'Body',normalizedBody:'body',comparisons:[],rubric:'rules',facts:'facts',capabilities:'capabilities'};
 const trusted={slot:input.slot,checkout:input.checkout,lease:{tokenHash:input.run,expiresAt:200},now:100,normalizedBody:'body',comparisons:[],rubric:'rules',facts:'facts',capabilities:'capabilities'};
 let revision='a'.repeat(40),published=0;
 const exchange={receive:()=>({revision,payload:input}),publish:()=>{published++;}};
 const receiver=makeReceiver({exchange,context:()=>trusted,pins:{receive:{},publish:{},publicKey:'invalid'}});
 const request=receiver.receive();assert.throws(()=>receiver.respond({request,receipt:{}}),/receipt mismatch/);revision='b'.repeat(40);assert.throws(()=>receiver.respond({request,receipt:{}}),/Request changed/);assert.equal(published,0);
});
