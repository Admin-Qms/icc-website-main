'use strict';
const {digest}=require('./nativeReviewEnvelope');const {validRequest,verifyReceipt}=require('./nativeGuideEnvelope');
function createAuthorExchange({exchange,request,accept,authorize,trust,sendOptions,receiveOptions}){
 if(!exchange||typeof request!=='function'||typeof accept!=='function'||typeof authorize!=='function'||!Array.isArray(trust))throw Error('Guide exchange configuration incomplete');
 async function current(job,page){await authorize();const r=await request(job,page);if(!validRequest(r))throw Error('Invalid Guide request');return r;}
 async function send({job,page,expectedParent,expiresAt}){const r=await current(job,page),hash=digest(r);const revision=exchange.publish({...sendOptions,channel:'guide',type:'request',requestHash:hash,payload:r,expectedParent,expiresAt});if(digest(await current(job,page))!==hash)throw Error('Guide changed during send');return {revision,requestHash:hash};}
 async function receive({job,page,requestHash}){const r=await current(job,page);if(digest(r)!==requestHash)throw Error('Guide request changed');const received=exchange.receive({...receiveOptions,channel:'guide',type:'response',requestHash});const packet=received.payload;if(packet?.inputHash!==requestHash||!verifyReceipt({request:r,receipt:packet.receipt,trust}))throw Error('Guide receipt invalid');if(digest(await current(job,page))!==requestHash)throw Error('Guide request changed');return accept(job,page,packet.receipt);}
 return {send,receive};
}
module.exports={createAuthorExchange};
