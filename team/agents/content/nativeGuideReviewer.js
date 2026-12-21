'use strict';
// Adapter accepts independently configured live context and transport. It never
// authors a verdict; a separate reviewer must supply that file or object.
const { digest } = require('./nativeReviewEnvelope');
const { validatePacket } = require('./nativeGuidePacketContext');
const { inspectNativeChapter, inspectNativeAudit } = require('./nativeGuideVerdicts');
const { signReceipt } = require('./nativeGuideReceiptSigner');
const { verifyReceipt } = require('./nativeGuideEnvelope');
function createReviewer({exchange, receiveOptions, publishOptions, context, checkpoint, signer}) {
  if (!exchange || typeof context!=='function' || !checkpoint || !signer) throw Error('Reviewer dependencies unavailable');
  function open(){const packet=exchange.receive({...receiveOptions,channel:'guide',type:'request',requestHash:null});const live=context(packet.payload),checked=validatePacket(packet.payload,live);return {revision:packet.revision,request:packet.payload,...checked,...(live.comparisons?{comparisons:live.comparisons}:{})};}
  async function respond({expected,verdict,claim,expectedParent}) {
    const current=open();if (!expected || current.revision!==expected.revision || current.inputHash!==expected.inputHash) throw Error('Guide request changed');
    const identity={inputHash:current.inputHash,revision:current.revision};let receipt;
    const prior=checkpoint.read(identity);
    if(prior.receipt){receipt=prior.receipt;if(!verifyReceipt({request:current.request,receipt,trust:signer.trust})) throw Error('Saved Guide receipt invalid');}
    else {
      if(prior.claim!==claim) throw Error('Guide review claim mismatch');
      const p=current.request.payload;
      if(current.request.stage==='chapter') inspectNativeChapter({verdict,page:p.page,research:p.research,previous:p.previousReview});
      else await inspectNativeAudit({verdict,payload:{research:p.research,outline:p.outline,pages:p.pages.map(({slug,title,description,body})=>({slug,title,description,body}))},previousAudit:p.previousAudit});
      receipt=signReceipt({request:current.request,verdict,...signer});checkpoint.save(identity,claim,receipt);
    }
    const again=open();if(again.revision!==current.revision||again.inputHash!==current.inputHash) throw Error('Guide request changed before send');
    const expiresAt=Math.min(again.expiresAt,Date.now()+3*60*60*1000);
    const revision=exchange.publish({...publishOptions,channel:'guide',type:'response',requestHash:current.inputHash,payload:{inputHash:current.inputHash,receipt},expectedParent,expiresAt});
    return {revision,inputHash:current.inputHash,receipt};
  }
  function claim(opened){if(!opened||opened.inputHash!==digest(opened.request))throw Error('Invalid Guide claim');return checkpoint.claim({inputHash:opened.inputHash,revision:opened.revision});}
  return {open,claim,respond};
}
module.exports={createReviewer};
