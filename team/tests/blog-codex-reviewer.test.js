const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const root = path.resolve(__dirname, '../..');
function run(script, extra = {}) {
  const env = { ...process.env, ICC_ENV_FILE: path.join(root, 'no-such-test-env'), ICC_CLOUD_ROUTINE: '1', ICC_BLOG_CODEX_REVIEW: '1', OPENAI_API_KEY: 'fixture-key', CLAUDE_API_KEY: 'fixture-claude', ...extra };
  return spawnSync(process.execPath, ['-e', script], { cwd: root, env, encoding: 'utf8', timeout: 20000 });
}
test('Blog Responses schema, refusal, incomplete and invalid JSON fail closed without provider fallback', () => {
  const p = run(`
    process.argv[1] = 'team/pm.js'; process.argv[2] = 'blog';
    const assert = require('node:assert/strict');
    const llm = require('./team/agents/shared/claude');
    const schema={type:'object',properties:{ok:{type:'boolean'}},required:['ok'],additionalProperties:false};
    const replies=[
      {status:'completed',output:[{type:'message',content:[{type:'output_text',text:'{"ok":true}'}]}]},
      {status:'completed',output:[{type:'message',content:[{type:'refusal',refusal:'no'}]}]},
      {status:'incomplete',output:[{type:'message',content:[{type:'output_text',text:'{"ok":true}'}]}]},
      {status:'completed',output:[{type:'message',content:[{type:'output_text',text:'{"ok":'}]}]},
      {status:'completed',output:[{type:'message',content:[{type:'output_text',text:'{"ok":"yes"}'}]}]}
    ];
    let n=0; global.fetch=async (url,init)=>{ assert.equal(url,'https://api.openai.com/v1/responses'); const body=JSON.parse(init.body); assert.equal(body.text.format.type,'json_schema'); assert.equal(body.text.format.strict,true); assert.notEqual(body.model,'gpt-6.1-terra'); return new Response(JSON.stringify(replies[n++]),{status:200}); };
    llm._providers.claude=()=>{throw Error('Claude called')};
    (async()=>{ assert.deepEqual(await llm.claudeJSONFast('s','u',128,{schema}),{ok:true}); for(let i=0;i<4;i++) await assert.rejects(llm.claudeJSONFast('s','u',128,{schema})); assert.equal(n,5); })().catch(e=>{console.error(e);process.exitCode=1});`);
  assert.equal(p.status, 0, p.stderr);
});
test('Guide and Scout CLI scopes retain Claude even with Blog opt-in', () => {
  for (const scope of ['guide', 'scout']) {
    const p = run(`process.argv[1]='team/pm.js';process.argv[2]=${JSON.stringify(scope)};const c=require('./team/agents/shared/config');if(c.BLOG_CODEX_REVIEW||c.LLM_PROVIDER!=='claude')process.exit(1)`);
    assert.equal(p.status, 0, p.stderr);
  }
});
test('Blog opt-in refuses a missing OpenAI key and a reviewer equal to author', () => {
  const prefix = `process.argv[1]='team/pm.js';process.argv[2]='blog';`;
  const missing = run(prefix + `const l=require('./team/agents/shared/claude');if(l.hasLLMKey())process.exit(1)`, { OPENAI_API_KEY: '' });
  assert.equal(missing.status, 0, missing.stderr);
  const same = run(prefix + `require('./team/agents/shared/config')`, { ICC_BLOG_REVIEW_MODEL: 'gpt-6.1-terra' });
  assert.notEqual(same.status, 0);
});
test('Codex claims ignore a legacy cleared-paragraph cache', () => {
  const fs = require('node:fs'); const os = require('node:os');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'icc-codex-claims-'));
  try {
    const common = `const qa=require('./team/agents/content/contentQA');const p={slug:'cache-test',title:'A valid title',description:'Description',body:'A named unsupported claim.'};`;
    const first = run(`process.argv[1]='team/pm.js';process.argv[2]='blog';${common}qa.auditClaims(p,{cacheDir:process.env.TEST_DIR,call:async()=>({findings:[]})}).then(()=>{}).catch(e=>{console.error(e);process.exitCode=1})`, { ICC_BLOG_CODEX_REVIEW: '', TEST_DIR: dir });
    assert.equal(first.status, 0, first.stderr);
    const second = run(`process.argv[1]='team/pm.js';process.argv[2]='blog';${common}qa.auditClaims(p,{cacheDir:process.env.TEST_DIR,call:async()=>({findings:[{rule:'STATISTICS',text:'A named unsupported claim.',reason:'Unsupported assertion'}]}),adjudicate:async()=>({decisions:[{index:0,verdict:'violation',reason:'Unsupported assertion'}]})}).then(r=>{if(r.findings.length!==1)process.exitCode=1}).catch(e=>{console.error(e);process.exitCode=1})`, { TEST_DIR: dir });
    assert.equal(second.status, 0, second.stderr);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
test('Legacy and changed-model claims cannot reuse a Codex cleared-paragraph cache', () => {
  const fs = require('node:fs'); const os = require('node:os');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'icc-codex-reverse-'));
  try {
    const prefix = `process.argv[1]='team/pm.js';process.argv[2]='blog';const qa=require('./team/agents/content/contentQA');const p={slug:'cache-test',title:'A valid title',description:'Description',body:'A named unsupported claim.'};`;
    const clear = `qa.auditClaims(p,{cacheDir:process.env.TEST_DIR,call:async()=>({findings:[]})}).catch(e=>{console.error(e);process.exitCode=1})`;
    const check = `qa.auditClaims(p,{cacheDir:process.env.TEST_DIR,call:async()=>({findings:[{rule:'STATISTICS',text:'A named unsupported claim.',reason:'Unsupported assertion'}]}),adjudicate:async()=>({decisions:[{index:0,verdict:'violation',reason:'Unsupported assertion'}]})}).then(r=>{if(r.findings.length!==1)process.exitCode=1}).catch(e=>{console.error(e);process.exitCode=1})`;
    for (const variant of [{ ICC_BLOG_CODEX_REVIEW: '' }, { ICC_BLOG_REVIEW_FAST_MODEL: 'another-review-model' }]) {
      const first = run(prefix + clear, { TEST_DIR: dir }); assert.equal(first.status, 0, first.stderr);
      const second = run(prefix + check, { TEST_DIR: dir, ...variant }); assert.equal(second.status, 0, second.stderr);
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('actual provider-status uses only the required provider for Blog, Guide and Scout', () => {
  const status = extra => spawnSync(process.execPath, ['team/scripts/provider-status.js'], {
    cwd: root,
    env: { ...process.env, ICC_ENV_FILE: path.join(root, 'no-such-test-env'), ICC_CLOUD_ROUTINE: '1', ICC_BLOG_CODEX_REVIEW: '1', OPENAI_API_KEY: '', CLAUDE_API_KEY: '', ...extra },
    encoding: 'utf8', timeout: 20000,
  });
  const blog = status({ ICC_ROUTINE_KIND: 'blog', OPENAI_API_KEY: 'fixture-openai' });
  assert.equal(blog.status, 0, blog.stderr);
  assert.match(blog.stdout, /Text providers: openai: key set/);
  assert.doesNotMatch(blog.stderr, /MISSING_CLAUDE/);
  const missing = status({ ICC_ROUTINE_KIND: 'blog', CLAUDE_API_KEY: 'fixture-claude' });
  assert.notEqual(missing.status, 0);
  assert.match(missing.stderr, /MISSING_OPENAI_REVIEW_KEY/);
  for (const kind of ['guides', 'scout']) {
    const legacy = status({ ICC_ROUTINE_KIND: kind, CLAUDE_API_KEY: 'fixture-claude' });
    assert.equal(legacy.status, 0, legacy.stderr);
    assert.match(legacy.stdout, /Text providers: claude: key set/);
    const noClaude = status({ ICC_ROUTINE_KIND: kind, OPENAI_API_KEY: 'fixture-openai' });
    assert.notEqual(noClaude.status, 0);
    assert.match(noClaude.stderr, /MISSING_CLAUDE_REVIEW_KEY/);
  }
});

test('Codex exact claims receipt reuses only unchanged signed passes and blocks current findings', () => {
  const fs = require('node:fs'); const os = require('node:os');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'icc-codex-exact-'));
  try {
    const p = run(`
      process.argv[1]='team/pm.js';process.argv[2]='blog';
      const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
      const qa=require('./team/agents/content/contentQA');
      const base={slug:'exact-test',title:'Original title',description:'Original description',body:'Original body.'};
      const cacheDir=process.env.TEST_DIR; let screens=0;
      const clean=async()=>{screens++;return {findings:[]}};
      (async()=>{
        await qa.auditClaims(base,{cacheDir,call:clean});
        await qa.auditClaims(base,{cacheDir,call:async()=>{throw Error('Unexpected second review')}});
        assert.equal(screens,1);
        for(const changed of [{...base,slug:'other-test'},{...base,title:'Changed title'},{...base,description:'Changed description'},{...base,body:'Changed body.'}]) {
          const r=await qa.auditClaims(changed,{cacheDir,call:async()=>({findings:[{rule:'STATISTICS',text:changed.title,reason:'unsupported'}]}),adjudicate:async()=>({decisions:[{index:0,verdict:'violation',reason:'unsupported'}]})});
          assert.equal(r.findings.length,1); assert.equal(r.advisory.length,0);
        }
        for(const field of ['title','description','body']) for(const verdict of ['violation','uncertain']) {
          const post={...base,body:'fresh '+field+' '+verdict};
          const result=await qa.auditClaims(post,{cacheDir,call:async()=>({findings:[{rule:'STATISTICS',text:post[field],reason:'unsupported'}]}),adjudicate:async()=>({decisions:[{index:0,verdict,reason:'unsupported'}]})});
          assert.equal(result.findings.length,1); assert.equal(result.advisory.length,0);
        }
        fs.writeFileSync(path.join(cacheDir,'exact-test.json'),'{broken');
        await qa.auditClaims(base,{cacheDir,call:clean}); assert.equal(screens,2);
        const receipt=JSON.parse(fs.readFileSync(path.join(cacheDir,'exact-test.json'))); receipt.result.findings.push({});
        fs.writeFileSync(path.join(cacheDir,'exact-test.json'),JSON.stringify(receipt));
        await qa.auditClaims(base,{cacheDir,call:clean}); assert.equal(screens,3);
      })().catch(e=>{console.error(e);process.exitCode=1});`, { TEST_DIR: dir });
    assert.equal(p.status, 0, p.stderr);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
