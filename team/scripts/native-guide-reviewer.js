#!/usr/bin/env node
'use strict';
// The author and reviewer must run in separately controlled Cloud environments.
// No external model is called here. A verdict is supplied by the reviewer.
process.env.ICC_ENV_FILE='/dev/null';
for(const key of ['CLAUDE_API_KEY','ANTHROPIC_API_KEY','OPENAI_API_KEY','GEMINI_API_KEY','PEXELS_API_KEY']) delete process.env[key];
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {createReviewer}=require('../agents/content/nativeGuideReviewer');
const {createCheckpoint}=require('../agents/content/guidesReviewCheckpoint');
const {trustedContext}=require('../agents/content/nativeGuideLiveContext');
const {BLOG_ENV}=require('../agents/content/nativeGuideReviewContext');
const {head,...transport}=require('../agents/shared/privateReviewGit');
const known=require('../agents/content/nativeBlogReviewKeys');
const cryptoDir='/workspace/icc-blog-cloud-identities';
const workDir='/workspace/icc-guide-review-private';
const checkpointDir='/workspace/icc-guide-review-checkpoints';
const blogId='icc-blogs-guide-reviewer-67cf51fcb334-v1',guidesId='icc-guides-reviewer-38aef630-v1';
const blogPin='67cf51fcb334268c92d2963288356991f38f001acd09a81082fcb81bcc1e0a56';
const guidePin='de135a562aae8099fe5916cb2dbdb80c7e77888de8eac4879c4e38a0f67d1906';
const blogCertPin='2036b575d1c7f3b3eb37c6fae202126cc95aa8c32dda03441b9ab0c636bddb43';
const guideCertPin='99ac61ec8d5a6abc3fef675d30913eabe01ce2b167c8fc1084951df1e6534afc';
function privateDirectory(dir,create=false){if(create&&!fs.existsSync(dir))fs.mkdirSync(dir,{mode:0o700});const s=fs.lstatSync(dir);if(!s.isDirectory()||s.isSymbolicLink()||(s.mode&0o077)||s.uid!==process.getuid())throw Error('Unsafe reviewer directory');}
function privateRead(p){if(path.dirname(path.resolve(p))!==workDir)throw Error('Reviewer inputs must be in the private work directory');const s=fs.lstatSync(p);if(!s.isFile()||s.isSymbolicLink()||(s.mode&0o077)||s.uid!==process.getuid()||s.size>4*1024*1024)throw Error('Unsafe reviewer file');try{return JSON.parse(fs.readFileSync(p,'utf8'));}catch{throw Error('Invalid reviewer JSON');}}
function name(p){if(path.dirname(path.resolve(p))!==workDir)throw Error('Reviewer output must be in the private work directory');return path.resolve(p);}
async function main(){
 if(process.env.ICC_CLOUD_ROUTINE!=='1'||process.env.CODEX_ENVIRONMENT_ID!==BLOG_ENV)throw Error('Verified Blog Cloud identity required');
 privateDirectory(cryptoDir);privateDirectory(workDir,true);privateDirectory(checkpointDir,true);
 const keyPath=path.join(cryptoDir,'guide-review-private.pem'),st=fs.lstatSync(keyPath);if(!st.isFile()||st.isSymbolicLink()||(st.mode&0o077)||st.uid!==process.getuid())throw Error('Unsafe Guide reviewer signer');
 const privateKey=fs.readFileSync(keyPath),publicKey=crypto.createPublicKey(crypto.createPrivateKey(privateKey)),actual=crypto.createHash('sha256').update(publicKey.export({type:'spki',format:'der'})).digest('hex');if(actual!==blogPin)throw Error('Guide reviewer signer mismatch');
 const author=known.find(x=>x.id===guidesId);if(!author)throw Error('Guide transport sender unavailable');
 const repo=path.resolve(__dirname,'../..');const exchange={...transport,head};
 const reviewer=createReviewer({exchange,context:trustedContext,checkpoint:createCheckpoint(checkpointDir),signer:{reviewerId:blogId,reviewerEnvironment:BLOG_ENV,privateKey,trust:[{id:blogId,environmentId:BLOG_ENV,publicKey:publicKey.export({type:'spki',format:'pem'})}]},receiveOptions:{repo,recipientCertificate:path.join(cryptoDir,'exchange-cert.pem'),recipientPin:blogCertPin,privateKey:path.join(cryptoDir,'exchange-private.pem'),expectedSender:guidesId,senderPublicKey:author.publicKey,senderKeyPin:guidePin},publishOptions:{repo,recipientCertificate:path.join(cryptoDir,'guides-exchange-cert.pem'),recipientPin:guideCertPin,senderId:blogId,senderPrivateKey:keyPath,senderKeyPin:blogPin}});
 const [op,...args]=process.argv.slice(2);
 if(op==='open'&&args.length===1){const opened=reviewer.open(),claim=reviewer.claim(opened);fs.writeFileSync(name(args[0]),JSON.stringify({...opened,checkpoint:claim})+'\n',{flag:'wx',mode:0o600});console.log(claim.status==='reviewed'?'GUIDE_REVIEW_ALREADY_COMPLETED':'GUIDE_REVIEW_REQUEST_READY');return;}
 if(op==='respond'&&args.length===2){const request=privateRead(args[0]),verdict=request.checkpoint?.status==='reviewed'?null:privateRead(args[1]);const expectedParent=head({repo,type:'response',channel:'guide'});const out=await reviewer.respond({expected:request,verdict,claim:request.checkpoint?.claim,expectedParent});console.log(`GUIDE_REVIEW_RESPONSE_SENT ${out.revision}`);return;}
 throw Error('Usage: native-guide-reviewer.js open <private-request.json> | respond <private-request.json> <private-verdict.json>');
}
main().catch(e=>{console.error(`GUIDE_REVIEW_FAILED: ${e.message}`);process.exitCode=1;});
