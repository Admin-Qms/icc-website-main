#!/usr/bin/env node
'use strict';
const fs=require('node:fs');const {createCheckpoint}=require('../agents/content/guidesReviewCheckpoint');const {productionReceiver}=require('../agents/content/guidesBlogReviewReceiver');
function privateJson(p){const s=fs.lstatSync(p);if(!s.isFile()||s.isSymbolicLink()||(s.mode&0o077)||s.uid!==process.getuid())throw Error('Unsafe private input');return JSON.parse(fs.readFileSync(p,'utf8'));}
try {
  const [op,...a] = process.argv.slice(2);
  const receiver = productionReceiver();
  const checkpoint = createCheckpoint('/workspace/icc-guides-review-checkpoints');
  if (op === 'open' && a.length === 1) {
    const request = receiver.receive(), claim = checkpoint.claim(request);
    fs.writeFileSync(a[0], JSON.stringify({...request,checkpoint:claim}), {mode:0o600,flag:'wx'});
    console.log(claim.status === 'reviewed' ? 'REVIEW_ALREADY_COMPLETED' : 'REVIEW_REQUEST_READY');
  } else if ((op === 'respond' || op === 'reject') && a.length === 4) {
    const request = privateJson(a[0]);
    const saved = request.checkpoint?.status === 'reviewed';
    const outcome = saved ? request.checkpoint.receipt : privateJson(a[1]);
    const options = {
      request, expectedParent:a[2] === 'none' ? null : a[2], expiresAt:Number(a[3]),
      saveOutcome(current,result) {
        if (saved) {
          const previous = checkpoint.read(current);
          if (JSON.stringify(previous.receipt) !== JSON.stringify(result)) throw Error('Saved outcome mismatch');
        } else checkpoint.save(current,request.checkpoint?.claim,result);
      }
    };
    if (op === 'reject') {
      receiver.reject({...options,findings:saved ? outcome.findings : outcome});
      console.log('CORRECTIONS_SENT');
    } else {
      const revision = receiver.respond({...options,receipt:outcome});
      console.log('REVIEW_RESPONSE_SENT ' + revision);
    }
  } else throw Error('Invalid operation');
} catch (e) {
  console.error('GUIDES_REVIEW_FAILED: ' + e.message);
  process.exitCode=1;
}
