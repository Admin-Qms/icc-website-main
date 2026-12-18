'use strict';
// The managed runtime derives input locally and supplies keys from a static registry.
// A signature authenticates the reviewer, not the native model or underlying claims.
const crypto = require('node:crypto');
const VERSION = 'icc-native-blog-review-v1';
const keys = (value, expected) => value && typeof value === 'object' && !Array.isArray(value) &&
  Object.keys(value).length === expected.length && expected.every(k => Object.hasOwn(value, k));
const text = value => typeof value === 'string' && value.trim().length > 0;
const canonical = value => {
  if (value === null || typeof value === 'boolean' || typeof value === 'string') return JSON.stringify(value);
  if (typeof value === 'number' && Number.isFinite(value)) return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) return `{${Object.keys(value).sort().map(k => `${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`;
  throw new Error('Non-JSON value in review envelope');
};
const digest = value => crypto.createHash('sha256').update(canonical(value)).digest('hex');
function validInput(input) {
  return keys(input, ['assignment', 'slot', 'checkout', 'run', 'title', 'meta', 'body', 'normalizedBody', 'comparisons', 'rubric', 'facts', 'capabilities']) &&
    input.assignment && typeof input.assignment === 'object' && !Array.isArray(input.assignment) &&
    /^\d{4}-\d{2}-\d{2}$/.test(input.slot || '') && /^[a-f0-9]{40,64}$/.test(input.checkout || '') &&
    /^[a-f0-9]{64}$/.test(input.run || '') && [input.title, input.meta, input.body, input.normalizedBody, input.rubric, input.facts, input.capabilities].every(text) &&
    Array.isArray(input.comparisons) && input.comparisons.length <= 15 && input.comparisons.every(p => keys(p, ['slug', 'title', 'body', 'raw']) && text(p.slug) && text(p.title) && text(p.body) && text(p.raw));
}
function validVerdict(v, input) {
  if (!keys(v, ['completion', 'trace', 'originality', 'claims', 'productClaims']) || v.completion !== 'completed' ||
      !keys(v.trace, ['reviewer', 'nativeEvidence']) || !text(v.trace.reviewer) || !text(v.trace.nativeEvidence)) return false;
  const o = v.originality;
  if (!keys(o, ['pass', 'score', 'flaggedSentences', 'selfPlagiarismFlags', 'aiClicheCount', 'genericParagraphCount', 'overallAssessment', 'rewriteInstructions']) ||
      o.pass !== true || typeof o.score !== 'number' || !Number.isFinite(o.score) || o.score < 85 || o.score > 100 ||
      !Array.isArray(o.flaggedSentences) || !Array.isArray(o.selfPlagiarismFlags) ||
      !Number.isInteger(o.aiClicheCount) || o.aiClicheCount < 0 || !Number.isInteger(o.genericParagraphCount) || o.genericParagraphCount < 0 ||
      !text(o.overallAssessment) || !(o.rewriteInstructions === null || typeof o.rewriteInstructions === 'string')) return false;
  const titles = new Set(input.comparisons.map(p => p.title));
  const catalog = require('./originalityEvidence').articleEvidence(input.body).catalog;
  if (!o.flaggedSentences.every(f => keys(f, ['evidenceId', 'reason', 'suggestion']) && catalog.has(f.evidenceId) && text(f.reason) && typeof f.suggestion === 'string') ||
      !o.selfPlagiarismFlags.every(f => keys(f, ['evidenceId', 'similarTo', 'similarity']) && catalog.has(f.evidenceId) && titles.has(f.similarTo) && typeof f.similarity === 'number' && Number.isFinite(f.similarity) && f.similarity >= 0 && f.similarity <= 1)) return false;
  const c = v.claims;
  if (!keys(c, ['screening', 'adjudication']) || !keys(c.screening, ['findings']) || !Array.isArray(c.screening.findings) ||
      !keys(c.adjudication, ['decisions']) || !Array.isArray(c.adjudication.decisions) || c.adjudication.decisions.length !== c.screening.findings.length) return false;
  const allowed = new Set(['NAMED ENTITIES', 'QUOTES', 'STATISTICS', 'EXAMPLES', 'TRACK RECORD', 'STANDARD ACCURACY']);
  const seen = new Set();
  if (!c.screening.findings.every(f => keys(f, ['rule', 'text', 'reason']) && allowed.has(f.rule) && text(f.text) && text(f.reason) && [input.title, input.meta, input.body].some(s => s.includes(f.text)))) return false;
  if (!c.adjudication.decisions.every(d => keys(d, ['index', 'verdict', 'reason']) && Number.isInteger(d.index) && d.index >= 0 && d.index < c.screening.findings.length && !seen.has(d.index) && seen.add(d.index) && d.verdict === 'clear' && text(d.reason))) return false;
  const p = v.productClaims;
  return keys(p, ['reviewed', 'pass', 'assessments']) && p.reviewed === true && p.pass === true && Array.isArray(p.assessments) &&
    p.assessments.every(a => keys(a, ['claim', 'evidence', 'verdict']) && text(a.claim) && [input.title, input.meta, input.body].some(part => part.includes(a.claim)) && text(a.evidence) && input.capabilities.includes(a.evidence) && a.verdict === 'supported');
}
function verifyEnvelope({ envelope, expectedInput, pinnedPublicKey }) {
  try {
    if (!validInput(expectedInput) || !keys(envelope, ['version', 'inputHash', 'verdict', 'signature']) || envelope.version !== VERSION ||
        envelope.inputHash !== digest(expectedInput) || !validVerdict(envelope.verdict, expectedInput) ||
        !text(envelope.signature) || !text(pinnedPublicKey)) return false;
    const publicKey = crypto.createPublicKey(pinnedPublicKey);
    if (publicKey.asymmetricKeyType !== 'ed25519') return false;
    const sig = Buffer.from(envelope.signature, 'base64');
    if (sig.length !== 64 || sig.toString('base64') !== envelope.signature) return false;
    const message = Buffer.from(canonical({ version: envelope.version, inputHash: envelope.inputHash, verdict: envelope.verdict }));
    return crypto.verify(null, message, publicKey, sig);
  } catch { return false; }
}
module.exports = { VERSION, canonical, digest, validInput, verifyEnvelope };
