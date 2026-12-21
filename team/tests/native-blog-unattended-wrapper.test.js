'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync, spawn } = require('node:child_process');
const source = path.resolve(__dirname, '../..');
function run(cwd, bin, args, env) { return spawnSync(bin, args, { cwd, env, encoding: 'utf8', timeout: 90000, maxBuffer: 2 * 1024 * 1024 }); }
function git(cwd, env, ...args) { const r = run(cwd, 'git', args, env); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); }
function certificate(dir, name) { const cert = path.join(dir, `${name}.pem`), key = path.join(dir, `${name}-key.pem`); spawnSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-subj', '/CN=Fixture', '-keyout', key, '-out', cert, '-days', '1'], { stdio: 'ignore' }); fs.chmodSync(key, 0o600); const der = spawnSync('openssl', ['x509', '-in', cert, '-outform', 'DER']).stdout; return { cert, key, pin: crypto.createHash('sha256').update(der).digest('hex') }; }
test('configured unattended wrapper resumes, serializes callbacks, reacquires and skips a published slot on a local remote', async t => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'icc-private-wrapper-')); t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const repo = path.join(tmp, 'repo'), bare = path.join(tmp, 'origin.git'), identities = path.join(tmp, 'identities'), privateDir = path.join(tmp, 'private'), bin = path.join(tmp, 'bin');
  for (const p of [identities, privateDir, bin]) fs.mkdirSync(p, { mode: 0o700 });
  const env = { ...process.env, ICC_CLOUD_ROUTINE: '1', ICC_BLOG_NATIVE_REVIEW: '1', ICC_BLOG_UNATTENDED: '1', ICC_ENV_FILE: '/dev/null', GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_TERMINAL_PROMPT: '0', GIT_AUTHOR_NAME: 'Fixture', GIT_AUTHOR_EMAIL: 'fixture@example.invalid', GIT_COMMITTER_NAME: 'Fixture', GIT_COMMITTER_EMAIL: 'fixture@example.invalid', PATH: `${bin}:${process.env.PATH}` };
  for (const name of ['CLAUDE_API_KEY', 'ANTHROPIC_API_KEY', 'OPENAI_API_KEY', 'GEMINI_API_KEY', 'GOOGLE_API_KEY']) delete env[name];
  git(tmp, env, 'clone', '-q', '--shared', source, repo); git(repo, env, 'checkout', '-q', '-B', 'main'); git(tmp, env, 'init', '--bare', '-q', '-b', 'main', bare);
  const common = path.resolve(source, git(source, env, 'rev-parse', '--git-common-dir'));
  fs.writeFileSync(path.join(bare, 'objects/info/alternates'), `${path.join(common, 'objects')}\n`);
  git(repo, env, 'remote', 'set-url', 'origin', bare);
  const files = ['team/scripts/scheduled-run.sh', 'team/scripts/native-blog-digest-lease.js', 'team/scripts/native-blog-private-state.js', 'team/scripts/native-blog-private-preflight.js', 'team/agents/content/nativeBlogLifecycle.js', 'team/agents/content/nativeBlogLocalState.js', 'team/agents/shared/config.js'];
  for (const f of files) { fs.mkdirSync(path.dirname(path.join(repo, f)), { recursive: true }); fs.copyFileSync(path.join(source, f), path.join(repo, f)); }
  const blog = certificate(identities, 'exchange-cert'), guides = certificate(identities, 'guides-cert'); fs.renameSync(blog.key, path.join(identities, 'exchange-private.pem'));
  const ed = crypto.generateKeyPairSync('ed25519'), senderKey = path.join(identities, 'guide-review-private.pem'); fs.writeFileSync(senderKey, ed.privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 }); const senderPin = crypto.createHash('sha256').update(ed.publicKey.export({ type: 'spki', format: 'der' })).digest('hex');
  const registry = `module.exports={blog:{certificate:'exchange-cert.pem',sha256:'${blog.pin}'},guides:{certificate:'guides-cert.pem',sha256:'${guides.pin}'}};\n`; fs.writeFileSync(path.join(repo, 'team/agents/content/nativeBlogExchangeRecipients.js'), registry);
  for (const f of ['team/scripts/scheduled-run.sh', 'team/scripts/native-blog-private-state.js', 'team/scripts/native-blog-private-preflight.js']) { const p = path.join(repo, f); let s = fs.readFileSync(p, 'utf8').replaceAll('/workspace/icc-blog-cloud-identities', identities).replaceAll('/workspace/icc-blog-private-state', privateDir).replaceAll('67cf51fcb334268c92d2963288356991f38f001acd09a81082fcb81bcc1e0a56', senderPin); fs.writeFileSync(p, s); }
  const stub = `const fs=require('fs'),path=require('path');if(process.argv[2]!=='blog'||process.argv[3]!=='brief')process.exit(2);const d=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());const dir=path.resolve('team/drafts/blog/'+d+'-fixture');fs.mkdirSync(dir,{recursive:true});const f=path.join(dir,'draft.json');if(!fs.existsSync(f)){fs.writeFileSync(f,JSON.stringify({slotDate:d,slug:'fixture'}));fs.writeFileSync(path.join(dir,'brief.md'),'frozen fixture')}console.log('BRIEF '+dir);`;
  fs.writeFileSync(path.join(repo, 'team/pm.js'), stub); fs.rmSync(path.join(repo, 'content/blog'), { recursive: true, force: true }); fs.mkdirSync(path.join(repo, 'content/blog'), { recursive: true });
  fs.writeFileSync(path.join(bin, 'npm'), '#!/bin/sh\nexit 0\n', { mode: 0o755 }); fs.symlinkSync(path.join(source, 'team/node_modules'), path.join(repo, 'team/node_modules'), 'dir');
  git(repo, env, 'add', '-A'); git(repo, env, 'commit', '-qm', 'isolated wrapper fixture'); git(repo, env, 'push', '-q', '-u', 'origin', 'main');
  const wrapper = (...args) => run(repo, 'bash', ['team/scripts/scheduled-run.sh', ...args], env);
  let r = wrapper('init-private'); assert.equal(r.status, 0, r.stderr || r.stdout);
  r = wrapper('prepare'); assert.equal(r.status, 0, r.stderr || r.stdout); const folder = r.stdout.match(/^BRIEF (.+)$/m)[1].trim(), body = path.join(folder, 'body.md'); fs.writeFileSync(body, 'private writer work');
  r = wrapper('save-state'); assert.equal(r.status, 0, r.stderr || r.stdout); const leasePath = path.join(repo, '.git/icc-blog-lease.json'), first = JSON.parse(fs.readFileSync(leasePath)).token;
  r = wrapper('prepare'); assert.notEqual(r.status, 0); assert.match(r.stderr, /PRIVATE_BLOG_BUSY/); assert.equal(JSON.parse(fs.readFileSync(leasePath)).token, first);
  const dayOne = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const transition = run(repo, process.execPath, ['-e', `require('./team/agents/content/nativeBlogLifecycle').waiting({privateDir:${JSON.stringify(privateDir)},slot:${JSON.stringify(dayOne)}})`], env); assert.equal(transition.status, 0, transition.stderr);
  r = wrapper('prepare'); assert.equal(r.status, 0, r.stderr || r.stdout); assert.equal(fs.readFileSync(body, 'utf8'), 'private writer work'); assert.equal(JSON.parse(fs.readFileSync(leasePath)).token, first);
  const held = spawn('flock', ['-n', path.join(privateDir, 'worker.lock'), 'sh', '-c', 'printf locked; sleep 3'], { env, stdio: ['ignore', 'pipe', 'ignore'] }); await new Promise((resolve, reject) => { held.stdout.once('data', resolve); held.once('error', reject); });
  r = wrapper('prepare'); assert.notEqual(r.status, 0); assert.match(r.stderr, /PRIVATE_BLOG_BUSY/); await new Promise(resolve => held.once('exit', resolve));
  r = wrapper('release'); assert.equal(r.status, 0, r.stderr); r = wrapper('prepare'); assert.equal(r.status, 0, r.stderr || r.stdout); assert.notEqual(JSON.parse(fs.readFileSync(leasePath)).token, first); assert.equal(fs.readFileSync(body, 'utf8'), 'private writer work');
  r = wrapper('release'); assert.equal(r.status, 0, r.stderr); const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  fs.writeFileSync(path.join(repo, 'content/blog/published.md'), `---\ntitle: Fixture\nslug: published\ndate: '${day}'\n---\nPublished fixture.\n`); git(repo, env, 'add', 'content/blog/published.md'); git(repo, env, 'commit', '-qm', 'publish fixture'); git(repo, env, 'push', '-q', 'origin', 'main');
  r = wrapper('prepare'); assert.equal(r.status, 0, r.stderr || r.stdout); assert.match(r.stdout, /NOTHING_TO_PUBLISH/); assert.equal(fs.existsSync(leasePath), false);
  assert.notEqual(run(bare, 'git', ['show-ref', '--verify', 'refs/heads/blog-state'], env).status, 0, 'unattended flow must not create public Blog state');
});
