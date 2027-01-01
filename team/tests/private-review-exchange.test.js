'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { canonical, digest } = require('../agents/content/nativeReviewEnvelope');
const exchange = require('../agents/shared/privateReviewExchange');
function keypair(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'icc-exchange-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const cert = path.join(dir, 'cert.pem'), key = path.join(dir, 'key.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-subj', '/CN=Isolated test', '-keyout', key, '-out', cert, '-days', '1'], { stdio: 'ignore' });
  fs.chmodSync(key, 0o600);
  const der = execFileSync('openssl', ['x509', '-in', cert, '-outform', 'DER']);
  const sign = crypto.generateKeyPairSync('ed25519'), signPrivate = path.join(dir, 'sender-private.pem'), signPublic = path.join(dir, 'sender-public.pem');
  fs.writeFileSync(signPrivate, sign.privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 }); fs.writeFileSync(signPublic, sign.publicKey.export({ type: 'spki', format: 'pem' }));
  return { cert, key, pin: crypto.createHash('sha256').update(der).digest('hex'), signPrivate, signPublic, signPin: crypto.createHash('sha256').update(sign.publicKey.export({ type: 'spki', format: 'der' })).digest('hex') };
}
const sender = a => ({ senderId: 'fixture-sender', senderPrivateKey: a.signPrivate, senderKeyPin: a.signPin, expiresAt: Date.now() + 60000 });
const verifier = a => ({ expectedSender: 'fixture-sender', senderPublicKey: fs.readFileSync(a.signPublic, 'utf8'), senderKeyPin: a.signPin });
test('authenticated encrypted request roundtrip, tampering and wrong recipient fail closed', t => {
  const a = keypair(t), b = keypair(t), payload = { title: 'private fixture', body: 'not public' }, requestHash = digest(payload);
  const ciphertext = exchange.seal({ type: 'request', requestHash, payload, recipientCertificate: a.cert, recipientPin: a.pin, ...sender(a) });
  assert.equal(ciphertext.includes(Buffer.from('private fixture')), false);
  assert.deepEqual(exchange.open({ ciphertext, type: 'request', requestHash, recipientCertificate: a.cert, recipientPin: a.pin, privateKey: a.key, ...verifier(a) }), payload);
  const changed = Buffer.from(ciphertext); changed[changed.length - 1] ^= 1;
  assert.throws(() => exchange.open({ ciphertext: changed, type: 'request', requestHash, recipientCertificate: a.cert, recipientPin: a.pin, privateKey: a.key, ...verifier(a) }));
  assert.throws(() => exchange.open({ ciphertext, type: 'request', requestHash, recipientCertificate: b.cert, recipientPin: b.pin, privateKey: b.key, ...verifier(a) }));
  assert.throws(() => exchange.seal({ type: 'request', requestHash, payload, recipientCertificate: a.cert, recipientPin: b.pin, ...sender(a) }));
  assert.throws(() => exchange.open({ ciphertext, type: 'response', requestHash, recipientCertificate: a.cert, recipientPin: a.pin, privateKey: a.key, ...verifier(a) }));
  assert.throws(() => exchange.open({ ciphertext, type: 'request', requestHash: '0'.repeat(64), recipientCertificate: a.cert, recipientPin: a.pin, privateKey: a.key, ...verifier(a) }));
  const attacker = exchange.seal({ type: 'request', requestHash, payload, recipientCertificate: a.cert, recipientPin: a.pin, ...sender(b) });
  assert.throws(() => exchange.open({ ciphertext: attacker, type: 'request', requestHash, recipientCertificate: a.cert, recipientPin: a.pin, privateKey: a.key, ...verifier(a) }));
  assert.throws(() => exchange.open({ ciphertext, type: 'request', requestHash, recipientCertificate: a.cert, recipientPin: a.pin, privateKey: a.key, ...verifier(a), expectedSender: 'other-cloud' }));
  assert.throws(() => exchange.seal({ type: 'request', requestHash, payload, recipientCertificate: a.cert, recipientPin: a.pin, ...sender(a), expiresAt: Date.now() - 1 }));
  const now = Date.now; try { Date.now = () => now() + 120000; assert.throws(() => exchange.open({ ciphertext, type: 'request', requestHash, recipientCertificate: a.cert, recipientPin: a.pin, privateKey: a.key, ...verifier(a) })); } finally { Date.now = now; }
  const decrypted = JSON.parse(execFileSync('openssl', ['cms', '-decrypt', '-binary', '-inform', 'DER', '-recip', a.cert, '-inkey', a.key], { input: ciphertext }));
  const publicationLike = Buffer.from(canonical({ version: 'icc-native-blog-review-v1', inputHash: requestHash, verdict: {} }));
  assert.equal(crypto.verify(null, publicationLike, fs.readFileSync(a.signPublic), Buffer.from(decrypted.signature, 'base64')), false, 'exchange proof is not a publication signature');
  fs.chmodSync(a.key, 0o644);
  assert.throws(() => exchange.open({ ciphertext, type: 'request', requestHash, recipientCertificate: a.cert, recipientPin: a.pin, privateKey: a.key, ...verifier(a) }));
});
test('response binds exact request and rejects oversized payload', t => {
  const a = keypair(t), requestHash = 'a'.repeat(64), payload = { inputHash: requestHash, signature: 'fixture' };
  const ciphertext = exchange.seal({ type: 'response', requestHash, payload, recipientCertificate: a.cert, recipientPin: a.pin, ...sender(a) });
  assert.deepEqual(exchange.open({ ciphertext, type: 'response', requestHash, recipientCertificate: a.cert, recipientPin: a.pin, privateKey: a.key, ...verifier(a) }), payload);
  assert.throws(() => exchange.seal({ type: 'response', requestHash, payload: { inputHash: 'b'.repeat(64) }, recipientCertificate: a.cert, recipientPin: a.pin, ...sender(a) }));
  assert.throws(() => exchange.seal({ type: 'response', requestHash, payload: { inputHash: requestHash, padding: 'x'.repeat(exchange.MAX_PLAINTEXT) }, recipientCertificate: a.cert, recipientPin: a.pin, ...sender(a) }));
});
test('local exchange refs contain only encrypted data and reject stale writers', t => {
  const pair = keypair(t), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'icc-exchange-git-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const bare = path.join(dir, 'remote.git'), writer = path.join(dir, 'writer'), reader = path.join(dir, 'reader');
  for (const [args, cwd] of [[['init', '--bare', '-q', bare], dir], [['init', '-q', writer], dir], [['init', '-q', reader], dir], [['remote', 'add', 'origin', bare], writer], [['remote', 'add', 'origin', bare], reader]]) execFileSync('git', args, { cwd, stdio: 'ignore' });
  const transport = require('../agents/shared/privateReviewGit');
  const payload = { title: 'secret fixture title', body: 'unpublished secret text' }, requestHash = digest(payload);
  const args = { repo: writer, type: 'request', expectedParent: null, requestHash, payload, recipientCertificate: pair.cert, recipientPin: pair.pin, ...sender(pair) };
  const revision = transport.publish(args);
  const received = transport.receive({ repo: reader, type: 'request', requestHash, recipientCertificate: pair.cert, recipientPin: pair.pin, privateKey: pair.key, ...verifier(pair) });
  assert.equal(received.revision, revision); assert.deepEqual(received.payload, payload);
  assert.deepEqual(transport.receive({ repo: reader, type: 'request', requestHash: null, recipientCertificate: pair.cert, recipientPin: pair.pin, privateKey: pair.key, ...verifier(pair) }).payload, payload);
  const tree = execFileSync('git', ['--git-dir', bare, 'ls-tree', '--name-only', revision], { encoding: 'utf8' }).trim().split('\n');
  assert.deepEqual(tree, ['envelope.der', 'vercel.json']);
  const ciphertext = execFileSync('git', ['--git-dir', bare, 'show', `${revision}:envelope.der`]);
  assert.equal(ciphertext.includes(Buffer.from(payload.body)), false);
  assert.throws(() => transport.publish(args), /Stale exchange revision/);
  assert.throws(() => transport.receive({ repo: reader, type: 'request', requestHash: '0'.repeat(64), recipientCertificate: pair.cert, recipientPin: pair.pin, privateKey: pair.key, ...verifier(pair) }));
  const next = transport.publish({ ...args, expectedParent: revision }); assert.notEqual(next, revision);
});
test('unprovisioned unattended wrapper fails before any state operation', t => {
  const { spawnSync } = require('node:child_process');
  const source = path.resolve(__dirname, '../..');
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'icc-unprovisioned-test-'));
  t.after(() => fs.rmSync(temporary, { recursive: true, force: true }));
  const repo = path.join(temporary, 'repo');
  execFileSync('git', ['clone', '-q', '--shared', source, repo]);
  const registry = path.join(repo, 'team/agents/content/nativeBlogExchangeRecipients.js');
  const original = fs.readFileSync(registry, 'utf8');
  const changed = original.replace(/guides: Object\.freeze\(\{[^\n]+\}\)/, 'guides: null');
  assert.notEqual(changed, original);
  fs.writeFileSync(registry, changed);
  execFileSync('git', ['add', 'team/agents/content/nativeBlogExchangeRecipients.js'], { cwd: repo });
  execFileSync('git', ['-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'unprovisioned fixture'], { cwd: repo });
  const env = { ...process.env, ICC_CLOUD_ROUTINE: '1', ICC_BLOG_NATIVE_REVIEW: '1', ICC_BLOG_UNATTENDED: '1' };
  for (const operation of ['prepare', 'save-state', 'publish']) {
    const r = spawnSync('bash', ['team/scripts/scheduled-run.sh', operation], { cwd: repo, env, encoding: 'utf8' });
    assert.notEqual(r.status, 0); assert.match(r.stderr, /PRIVATE_BLOG_PREFLIGHT_FAILED/);
  }
});
test('author phases fail closed without owned lease or private identity', () => {
  const { spawnSync } = require('node:child_process');
  const repo = path.resolve(__dirname, '../..');
  const env = { ...process.env, ICC_CLOUD_ROUTINE: '1', ICC_BLOG_NATIVE_REVIEW: '1', ICC_BLOG_UNATTENDED: '1', ICC_ENV_FILE: '/dev/null' };
  for (const method of ['sendRequest', 'acceptResponse']) {
    const js = `const x=require('./team/agents/content/nativeBlogUnattended');try{x.${method}({fixture:'not-used',expectedParent:null,privateKey:'not-used'});process.exit(2)}catch(e){if(!/lease|ENOENT|identity|directory/i.test(e.message))process.exit(3)}`;
    const r = spawnSync(process.execPath, ['-e', js], { cwd: repo, env, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
  }
});
test('exchange refuses an unexpected remote tree before decrypting', t => {
  const pair = keypair(t), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'icc-exchange-bad-tree-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const bare = path.join(dir, 'remote.git'), writer = path.join(dir, 'writer');
  execFileSync('git', ['init', '--bare', '-q', bare]); execFileSync('git', ['init', '-q', writer]);
  execFileSync('git', ['remote', 'add', 'origin', bare], { cwd: writer });
  fs.writeFileSync(path.join(writer, 'not-an-envelope.txt'), 'foreign fixture');
  execFileSync('git', ['add', 'not-an-envelope.txt'], { cwd: writer });
  execFileSync('git', ['-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'fixture'], { cwd: writer });
  execFileSync('git', ['push', '-q', 'origin', 'HEAD:refs/heads/icc-blog-private-review-request'], { cwd: writer });
  const transport = require('../agents/shared/privateReviewGit');
  assert.throws(() => transport.receive({ repo: writer, type: 'request', requestHash: '0'.repeat(64), recipientCertificate: pair.cert, recipientPin: pair.pin, privateKey: pair.key, ...verifier(pair) }), /Invalid exchange tree/);
});
test('receiver handles signed review through encrypted disposable refs and rejects changed context', t => {
  const blog=keypair(t), guides=keypair(t), dir=fs.mkdtempSync(path.join(os.tmpdir(),'icc-review-receiver-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const bare=path.join(dir,'origin.git'), author=path.join(dir,'author'), reviewer=path.join(dir,'reviewer');
  for(const [args,cwd] of [[['init','--bare','-q',bare],dir],[['init','-q',author],dir],[['init','-q',reviewer],dir],[['remote','add','origin',bare],author],[['remote','add','origin',bare],reviewer]])execFileSync('git',args,{cwd,stdio:'ignore'});
  const transport=require('../agents/shared/privateReviewGit'), {makeReceiver}=require('../agents/content/guidesBlogReviewReceiver'), {VERSION}=require('../agents/content/nativeReviewEnvelope');
  const input={assignment:{draft:{slotDate:'2026-12-21',title:'Title',metaDescription:'Meta'}},slot:'2026-12-21',checkout:'a'.repeat(40),run:'b'.repeat(64),title:'Title',meta:'Meta',body:'Body',normalizedBody:'body',comparisons:[],rubric:'rules',facts:'facts',capabilities:'capabilities'};
  let lease={tokenHash:input.run,expiresAt:Date.now()+60000};const context=()=>({slot:input.slot,checkout:input.checkout,lease,now:Date.now(),normalizedBody:'body',comparisons:[],rubric:'rules',facts:'facts',capabilities:'capabilities'});
  const requestHash=digest(input);transport.publish({repo:author,type:'request',expectedParent:null,requestHash,payload:input,recipientCertificate:guides.cert,recipientPin:guides.pin,...sender(blog)});
  const reviewId='icc-guides-reviewer-38aef630-v1',pub=fs.readFileSync(guides.signPublic,'utf8');
  const receiver=makeReceiver({exchange:transport,context,pins:{publicKey:pub,receive:{repo:reviewer,recipientCertificate:guides.cert,recipientPin:guides.pin,privateKey:guides.key,...verifier(blog)},publish:{repo:reviewer,recipientCertificate:blog.cert,recipientPin:blog.pin,senderId:reviewId,senderPrivateKey:guides.signPrivate,senderKeyPin:guides.signPin}}});
  let request=receiver.receive();const oldRevision=request.revision;
  transport.publish({repo:author,type:'request',expectedParent:oldRevision,requestHash,payload:input,recipientCertificate:guides.cert,recipientPin:guides.pin,...sender(blog)});
  assert.throws(()=>receiver.respond({request,receipt:{},expectedParent:null,expiresAt:Date.now()+30000}),/Request changed/);
  request=receiver.receive();const verdict={completion:'completed',trace:{reviewer:reviewId,nativeEvidence:'independent test'},originality:{pass:true,score:90,flaggedSentences:[],selfPlagiarismFlags:[],aiClicheCount:0,genericParagraphCount:0,overallAssessment:'Distinct',rewriteInstructions:null},claims:{screening:{findings:[]},adjudication:{decisions:[]}},productClaims:{reviewed:true,pass:true,assessments:[]}};
  const statement={version:VERSION,inputHash:requestHash,verdict}, signature=crypto.sign(null,Buffer.from(canonical(statement)),fs.readFileSync(guides.signPrivate)).toString('base64'),receipt={...statement,signature};
  lease={tokenHash:'c'.repeat(64),expiresAt:Date.now()+60000};assert.throws(()=>receiver.respond({request,receipt,expectedParent:null,expiresAt:Date.now()+30000}),/lease/i);lease={tokenHash:input.run,expiresAt:Date.now()+60000};
  assert.throws(()=>receiver.respond({request,receipt:{...receipt,inputHash:'f'.repeat(64)},expectedParent:null,expiresAt:Date.now()+30000}),/receipt/i);
  const checkpointDir=path.join(dir,'checkpoint');fs.mkdirSync(checkpointDir,{mode:0o700});const store=require('../agents/content/guidesReviewCheckpoint').createCheckpoint(checkpointDir),owner=store.claim(request);
  const first=receiver.respond({request,receipt,expectedParent:null,expiresAt:Date.now()+30000,saveOutcome:(r,v)=>store.save(r,owner.claim,v)});
  const saved=store.claim(receiver.receive());assert.equal(saved.status,'reviewed');assert.deepEqual(saved.receipt,receipt);
  assert.throws(()=>receiver.respond({request,receipt:saved.receipt,expectedParent:null,expiresAt:Date.now()+30000}),/Stale exchange revision/);
  const second=receiver.respond({request,receipt:saved.receipt,expectedParent:first,expiresAt:Date.now()+30000});assert.notEqual(second,first);
  const got=transport.receive({repo:author,type:'response',requestHash,recipientCertificate:blog.cert,recipientPin:blog.pin,privateKey:blog.key,expectedSender:reviewId,senderPublicKey:pub,senderKeyPin:guides.signPin});assert.deepEqual(got.payload,receipt);
});
test('Guide refs bind channel across encrypted request and response', t => {
 const a=keypair(t),dir=fs.mkdtempSync(path.join(os.tmpdir(),'icc-guide-ref-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));const bare=path.join(dir,'remote.git'),repo=path.join(dir,'work');
 for(const args of [['init','--bare','-q',bare],['init','-q',repo]])execFileSync('git',args,{cwd:dir,stdio:'ignore'});execFileSync('git',['remote','add','origin',bare],{cwd:repo});
 const tr=require('../agents/shared/privateReviewGit'),payload={title:'fixture'},requestHash=digest(payload),common={repo,channel:'guide',recipientCertificate:a.cert,recipientPin:a.pin};
 const request=tr.publish({...common,type:'request',expectedParent:null,requestHash,payload,...sender(a)});
 assert.deepEqual(tr.receive({...common,type:'request',requestHash,privateKey:a.key,...verifier(a)}).payload,payload);
 const receipt={inputHash:requestHash,signature:'synthetic'};tr.publish({...common,type:'response',expectedParent:null,requestHash,payload:receipt,...sender(a)});
 assert.deepEqual(tr.receive({...common,type:'response',requestHash,privateKey:a.key,...verifier(a)}).payload,receipt);
 execFileSync('git',['push','-q','origin',`${request}:${tr.REFS.request}`],{cwd:repo});
 assert.throws(()=>tr.receive({repo,type:'request',requestHash,recipientCertificate:a.cert,recipientPin:a.pin,privateKey:a.key,...verifier(a)}),/identity mismatch/);
 const blogCipher=exchange.seal({type:'request',requestHash,payload,recipientCertificate:a.cert,recipientPin:a.pin,...sender(a)});
 assert.throws(()=>exchange.open({channel:'guide',ciphertext:blogCipher,type:'request',requestHash,recipientCertificate:a.cert,recipientPin:a.pin,privateKey:a.key,...verifier(a)}),/identity mismatch/);
 assert.throws(()=>tr.publish({...common,channel:'other',type:'request',expectedParent:null,requestHash,payload,...sender(a)}),/channel/);
});
test('callback request planning reuses an exact verified review and never blindly resends an uncertain request', () => {
  const { planRequest } = require('../agents/content/nativeBlogUnattended');
  const current = 'a'.repeat(64), changedLease = 'b'.repeat(64), prior = { requestHash: current, status: 'sent', revision: 'c'.repeat(40) };
  assert.equal(planRequest(current, current, prior), 'review-ready');
  assert.equal(planRequest(current, null, prior), 'awaiting-review');
  assert.equal(planRequest(current, null, { requestHash: current, status: 'prepared' }), 'uncertain');
  assert.equal(planRequest(changedLease, null, prior), 'send');
});
test('Guide author transports independently signed receipt and rejects duplicate acceptance', async t=>{
 const a=keypair(t),b=keypair(t),dir=fs.mkdtempSync(path.join(os.tmpdir(),'icc-guide-author-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));const bare=path.join(dir,'remote.git'),author=path.join(dir,'author'),reviewer=path.join(dir,'reviewer');for(const args of [['init','--bare','-q',bare],['init','-q',author],['init','-q',reviewer]])execFileSync('git',args,{cwd:dir});for(const d of [author,reviewer])execFileSync('git',['remote','add','origin',bare],{cwd:d});
 const exchange=require('../agents/shared/privateReviewGit'),{createAuthorExchange}=require('../agents/content/nativeGuideAuthorExchange'),{REQUEST_VERSION,RECEIPT_VERSION,DOMAIN}=require('../agents/content/nativeGuideEnvelope');
 const req={version:REQUEST_VERSION,stage:'chapter',jobId:'fixture',page:'page',checkout:'a'.repeat(40),leaseFingerprint:'b'.repeat(64),authorEnvironment:'guide-host',payload:{body:'fixture'}},pub=fs.readFileSync(b.signPublic,'utf8'),trust=[{id:'reviewer',environmentId:'blog-host',publicKey:pub}];let accepted=false;
 const authorFlow=createAuthorExchange({exchange,trust,authorize:()=>{},request:()=>req,accept:()=>{if(accepted)throw Error('duplicate');accepted=true;return 'accepted';},sendOptions:{repo:author,recipientCertificate:b.cert,recipientPin:b.pin,...sender(a)},receiveOptions:{repo:author,recipientCertificate:a.cert,recipientPin:a.pin,privateKey:a.key,...verifier(b)}});
 const sent=await authorFlow.send({job:'fixture',page:'page',expectedParent:null,expiresAt:Date.now()+60000});const received=exchange.receive({repo:reviewer,channel:'guide',type:'request',requestHash:sent.requestHash,recipientCertificate:b.cert,recipientPin:b.pin,privateKey:b.key,...verifier(a)});assert.deepEqual(received.payload,req);
 const signed={version:RECEIPT_VERSION,requestHash:sent.requestHash,reviewerId:'reviewer',reviewerEnvironment:'blog-host',issuedAt:new Date().toISOString(),verdict:{pass:true}},signature=crypto.sign(null,Buffer.from(DOMAIN+canonical(signed)),fs.readFileSync(b.signPrivate)).toString('base64'),receipt={...signed,signature};
 exchange.publish({repo:reviewer,channel:'guide',type:'response',expectedParent:null,requestHash:sent.requestHash,payload:{inputHash:sent.requestHash,receipt},recipientCertificate:a.cert,recipientPin:a.pin,...sender(b)});
 assert.equal(await authorFlow.receive({job:'fixture',page:'page',requestHash:sent.requestHash}),'accepted');await assert.rejects(authorFlow.receive({job:'fixture',page:'page',requestHash:sent.requestHash}),/duplicate/);await assert.rejects(authorFlow.receive({job:'fixture',page:'page',requestHash:'c'.repeat(64)}),/changed/);
});
test('private corrections require the pinned reviewer and the exact draft, and never approve publication', t => {
  const {validateCorrections} = require('../agents/content/blogCorrections');
  const {verifyEnvelope} = require('../agents/content/nativeReviewEnvelope');
  const reviewer = keypair(t), author = keypair(t);
  const input = {body:'Check the cited source.'}, requestHash = digest(input);
  const payload = {kind:'blog-corrections-v1', inputHash:requestHash,
    findings:[{category:'source-placement',evidenceId:'article:paragraph:0'}]};
  const binding = {type:'response', requestHash, recipientCertificate:author.cert, recipientPin:author.pin};
  const ciphertext = exchange.seal({...binding,payload,...sender(reviewer)});
  assert.equal(ciphertext.includes(Buffer.from('source-placement')),false);
  const options = {...binding,ciphertext,privateKey:author.key,...verifier(reviewer)};
  const result = exchange.open(options);
  assert.deepEqual(validateCorrections(result,input),payload);
  assert.throws(()=>exchange.open({...options,...verifier(author)}));
  assert.throws(()=>exchange.open({...options,requestHash:digest({body:'New version'})}));
  assert.equal(verifyEnvelope({envelope:result,expectedInput:input,pinnedPublicKey:options.senderPublicKey}),false);
});
