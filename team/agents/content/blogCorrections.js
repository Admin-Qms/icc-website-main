'use strict';
// A correction is authenticated by the existing encrypted transport. It is
// intentionally incompatible with a passing native review envelope.
const { articleEvidence } = require('./originalityEvidence');
const { digest } = require('./nativeReviewEnvelope');
const categories = new Set(['source-placement', 'originality', 'claims', 'product-support', 'standards', 'writing']);

function validateCorrections(packet, input) {
  const invalid = () => { throw Error('Invalid Blog correction notice'); };
  if (!packet || Object.keys(packet).sort().join() !== 'findings,inputHash,kind' ||
      packet.kind !== 'blog-corrections-v1' || packet.inputHash !== digest(input) ||
      !Array.isArray(packet.findings) || !packet.findings.length || packet.findings.length > 40) invalid();
  const { catalog } = articleEvidence(input.body);
  for (const item of packet.findings) {
    if (!item || Object.keys(item).sort().join() !== 'category,evidenceId' ||
        !categories.has(item.category) || !catalog.has(item.evidenceId)) invalid();
  }
  return packet;
}
module.exports = { validateCorrections };
