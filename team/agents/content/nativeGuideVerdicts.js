'use strict';
// The signed envelope authenticates bytes only. These validators remain separate
// and are not wired to production: deterministic Guide checks must also pass.
const { createHash } = require('node:crypto');
const { chapterResolution } = require('./guideChapterResolution');
const { adjudicateGuideAudit } = require('./guideAudit');
const exact = (o, keys) => o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).length === keys.length && keys.every(k => Object.hasOwn(o,k));
const text = x => typeof x === 'string' && x.trim().length > 0;
const DIMENSIONS = ['claims','scope','readability','links','repetition','faq'];
const FIELDS = [...DIMENSIONS,'findings','summary','glossary','roles','recordNames','decisions'];
function inspectNativeChapter({ verdict, page, research, previous = null }) {
  if (!exact(verdict,['copyedit','review']) || !exact(verdict.copyedit,['cleaner','grammar','bodySha256']) || !['passed','failed'].includes(verdict.copyedit.cleaner) || !['passed','failed'].includes(verdict.copyedit.grammar) || typeof page?.body !== 'string' || verdict.copyedit.bodySha256 !== createHash('sha256').update(page.body).digest('hex')) throw new Error('Native copyedit or grammar verdict is invalid or does not match the page');
  const r=verdict.review, prior=Array.isArray(previous?.findings) && previous.findings.length > 0;
  if (!exact(r,prior?[...FIELDS,'previousFindingDecisions']:FIELDS) || !DIMENSIONS.every(k=>['passed','failed'].includes(r[k])) || !Array.isArray(r.findings) || !r.findings.every(f=>exact(f,['section','reason','action'])&&text(f.section)&&text(f.reason)&&text(f.action)) || typeof r.summary!=='string' || !Array.isArray(r.glossary) || !r.glossary.every(g=>exact(g,['term','definition'])&&text(g.term)&&text(g.definition)) || !['roles','recordNames','decisions'].every(k=>Array.isArray(r[k])&&r[k].every(text))) throw new Error('Native chapter verdict is incomplete or malformed');
  const resolution=prior?chapterResolution(previous,page,research).validate(r):null;
  const unresolved=resolution?resolution.decisions.filter(d=>d.verdict!=='clear'):[];
  const failed=verdict.copyedit.cleaner==='failed'||verdict.copyedit.grammar==='failed'||DIMENSIONS.some(k=>r[k]==='failed')||r.findings.length>0||unresolved.length>0;
  if(failed && !r.findings.length && !unresolved.length)throw new Error('Native chapter failure lacks an actionable finding');
  if(!failed && !text(r.summary))throw new Error('Native passing chapter requires a summary');
  return {pass:!failed, review:r, ...(resolution?{resolution}:{})};
}
function validateNativeChapter(input) {
  const result=inspectNativeChapter(input);
  if(!result.pass)throw new Error('Native chapter verdict is incomplete or not passing');
  return result;
}
async function inspectNativeAudit({ verdict, payload, previousAudit = null }) {
  if (!exact(verdict,['screening','adjudication'])) throw new Error('Native audit verdict is incomplete');
  // Every prior unresolved finding must still be explicitly adjudicated.
  const prior=previousAudit?.unresolvedFindings || [];
  if (!Array.isArray(prior) || !Array.isArray(verdict.screening?.unresolvedFindings) || prior.some((finding,index)=>verdict.screening.unresolvedFindings[index]!==finding)) throw new Error('Native audit omitted previous unresolved findings');
  let called=false;
  const result=await adjudicateGuideAudit(verdict.screening,payload,async()=>{called=true;if(!verdict.adjudication)throw new Error('Native audit requires adjudication');return verdict.adjudication;});
  if (!called && verdict.adjudication!==null) throw new Error('Unexpected native audit adjudication');
  return result;
}
async function validateNativeAudit(input) {
  const result=await inspectNativeAudit(input);
  if (!['claims','consistency','repetition'].every(k=>result[k]==='passed') || !Array.isArray(result.unresolvedFindings) || result.unresolvedFindings.length) throw new Error('Native audit has unresolved findings');
  return result;
}
module.exports={ inspectNativeChapter, validateNativeChapter, inspectNativeAudit, validateNativeAudit };
