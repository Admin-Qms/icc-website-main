#!/usr/bin/env node
'use strict';
const fs=require('node:fs');const {productionReceiver}=require('../agents/content/guidesBlogReviewReceiver');
function privateJson(p){const s=fs.lstatSync(p);if(!s.isFile()||s.isSymbolicLink()||(s.mode&0o077)||s.uid!==process.getuid())throw Error('Unsafe private input');return JSON.parse(fs.readFileSync(p,'utf8'));}
try{const [op,...a]=process.argv.slice(2),r=productionReceiver();if(op==='open'&&a.length===1){fs.writeFileSync(a[0],JSON.stringify(r.receive()),{mode:0o600,flag:'wx'});console.log('REVIEW_REQUEST_READY');}else if(op==='respond'&&a.length===4){const revision=r.respond({request:privateJson(a[0]),receipt:privateJson(a[1]),expectedParent:a[2]==='none'?null:a[2],expiresAt:Number(a[3])});console.log(`REVIEW_RESPONSE_SENT ${revision}`);}else throw Error('Invalid operation');}catch(e){console.error(`GUIDES_REVIEW_FAILED: ${e.message}`);process.exitCode=1;}
