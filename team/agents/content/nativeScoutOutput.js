'use strict';
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const { isDeepStrictEqual } = require('node:util');
const queuePath = 'team/memory/guide-topic-queue.json';
const bankPath = 'team/data/external-link-bank.json';
const git = (...args) => execFileSync('git', args, {encoding:'utf8'}).trim();
function snapshot(proposal) {
  const base = git('rev-parse', 'HEAD');
  const parseBase = p => JSON.parse(execFileSync('git', ['show', `${base}:${p}`], {encoding:'utf8'}));
  const before = parseBase(queuePath), after = JSON.parse(fs.readFileSync(queuePath));
  const entry = after.queue.at(-1);
  if (!entry || entry.id !== proposal.id || entry.approval !== 'approved' || !isDeepStrictEqual(after, {...before, queue:[...before.queue, entry]})) throw Error('unexpected guide queue output');
  for (const key of ['topic','primaryKeyword','audience','problem','moduleSlugs','outlineChapters']) if (!isDeepStrictEqual(entry[key], proposal[key])) throw Error('guide differs from proposal');
  for (const key of ['aliases','secondaryKeywords']) if (!isDeepStrictEqual(entry[key], proposal[key] || [])) throw Error('guide differs from proposal');
  const allowed = ['id','topic','aliases','primaryKeyword','secondaryKeywords','moduleSlugs','audience','problem','priority','proposedAt','proposedBy','outlineChapters','approval','approvedBy','approvedAt','reviewRules','reviewFindings','sources'];
  if (Object.keys(entry).some(k=>!allowed.includes(k)) || entry.proposedBy!=='topic-scout' || entry.approvedBy!=='scout-reviewer' || !entry.reviewRules || Object.values(entry.reviewRules).length!==5 || Object.values(entry.reviewRules).some(v=>v!=='pass') || !isDeepStrictEqual(entry.reviewFindings,[])) throw Error('unexpected approval record');
  if (!isDeepStrictEqual(entry.sources, proposal.sources.map(x=>x.url))) throw Error('guide sources differ');
  const bankBefore = parseBase(bankPath), bankAfter = JSON.parse(fs.readFileSync(bankPath));
  const oldList = bankBefore.industries.software_guides || [], newList = bankAfter.industries.software_guides || [];
  if (!isDeepStrictEqual(newList.slice(0,oldList.length),oldList) || !isDeepStrictEqual({...bankAfter,industries:{...bankAfter.industries,software_guides:oldList}},bankBefore)) throw Error('unexpected source bank output');
  const added = newList.slice(oldList.length);
  for (const s of added) if (!proposal.sources.some(p=>p.url===s.url && p.name.trim()===s.name && p.context.trim()===s.context) || s.addedBy!=='topic-scout' || s.verified!=='http') throw Error('unexpected bank source');
  const paths = [queuePath, ...(added.length ? [bankPath] : [])];
  const changed = git('diff','--name-only','HEAD').split('\n').filter(Boolean).sort();
  if (!isDeepStrictEqual(changed, [...paths].sort())) throw Error('unexpected changed paths');
  return {base, blobs:Object.fromEntries(paths.map(p=>[p,git('hash-object',p)]))};
}
function verify(snapshot) {
  const head=git('rev-parse','HEAD');
  if (git('rev-parse','HEAD^')!==snapshot.base) throw Error('commit parent changed');
  const changed=git('diff-tree','--no-commit-id','--name-only','-r',head).split('\n').filter(Boolean).sort();
  if (!isDeepStrictEqual(changed,Object.keys(snapshot.blobs).sort())) throw Error('commit paths changed');
  for(const [p,hash] of Object.entries(snapshot.blobs)) if(git('rev-parse',`${head}:${p}`)!==hash) throw Error('commit output changed');
}
module.exports={snapshot,verify};
if (require.main===module) {
  const [op,arg]=process.argv.slice(2);
  if(op==='snapshot') process.stdout.write(JSON.stringify(snapshot(JSON.parse(fs.readFileSync(arg)).guideTopics[0])));
  else if(op==='verify') verify(JSON.parse(fs.readFileSync(arg)));
  else throw Error('unknown operation');
}
