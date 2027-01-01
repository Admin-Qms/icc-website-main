#!/usr/bin/env node
'use strict';
const x = require('../agents/content/nativeBlogUnattended');
const { spawnSync } = require('node:child_process');
try {
  const [op, fixture, parent] = process.argv.slice(2);
  let result;
  if (op === 'request' && fixture && parent && process.argv.length === 5) {
    result = x.sendRequest({ fixture, expectedParent: parent === 'none' ? null : parent });
    if (result.status === 'awaiting-review') {
      const r = spawnSync(process.execPath, ['team/scripts/native-blog-private-state.js', 'waiting'], { stdio: 'ignore', env: process.env });
      if (r.status !== 0 || r.error) throw new Error('Request sent but private waiting state could not be confirmed');
    }
  }
  else if (op === 'response' && fixture && !parent && process.argv.length === 4) result = x.acceptResponse({ fixture, privateKey: '/workspace/icc-blog-cloud-identities/exchange-private.pem' });
  else if (op === 'corrections' && fixture && process.argv.length === 4) result = x.readCorrections({ fixture, privateKey: '/workspace/icc-blog-cloud-identities/exchange-private.pem' });
  else throw new Error('Usage: request <managed-draft.json> <expected-ref, auto or none> | response|corrections <managed-draft.json>');
  console.log(JSON.stringify(result));
} catch (e) { console.error(`PRIVATE_BLOG_EXCHANGE_FAILED: ${e.message}`); process.exitCode = 1; }
