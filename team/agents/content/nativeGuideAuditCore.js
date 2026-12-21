'use strict';
// Pure audit acceptance. Callers must verify all predecessor signatures,
// authoritative runtime/lease state and then run the normal full Guide QA.
const {hashValue,hashGuideInputs}=require('../../../lib/guide-contract.cjs');
const {auditRequest}=require('./nativeGuidePayload');
const {verifyReceipt}=require('./nativeGuideEnvelope');
const {inspectNativeAudit}=require('./nativeGuideVerdicts');
async function inspectNativeAuditReceipt(args) {
  const {receipt,trust,job,pages,research,outline,previousAudit,checkout,now}=args;
  const expected=auditRequest(args);
  if(!verifyReceipt({request:expected,receipt,trust,...(now===undefined?{}:{now})}))throw new Error('Native Guide audit receipt is invalid, untrusted or stale');
  const payload={research,outline,pages:pages.map(p=>({slug:p.slug,title:p.title,description:p.description,body:p.body}))};
  const reviewed=await inspectNativeAudit({verdict:receipt.verdict,payload,previousAudit});
  const bundle={manifest:job.manifest,introduction:pages[0],chapters:pages.slice(1)};
  const pageHashes=Object.fromEntries(pages.map(p=>[p.slug,hashValue(p.body)]));
  return {...reviewed,inputHash:hashGuideInputs(bundle),reviewContextHash:hashValue({protocol:'native-guide-audit-v1',checkout,payload:expected.payload}),pageHashes,reviewer:receipt.reviewerId,reviewedAt:receipt.issuedAt};
}
async function evaluateNativeAudit(args) {
  const result=await inspectNativeAuditReceipt(args);
  if(!['claims','consistency','repetition'].every(k=>result[k]==='passed')||result.unresolvedFindings.length)throw new Error('Native audit has unresolved findings');
  return result;
}
module.exports={inspectNativeAuditReceipt,evaluateNativeAudit};
