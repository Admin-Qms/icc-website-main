#!/usr/bin/env node
'use strict';
const x = require('../agents/content/nativeBlogUnattended');
try {
  const [op, fixture, parent] = process.argv.slice(2);
  let result;
  if (op === 'request' && fixture && parent && process.argv.length === 5) result = x.sendRequest({ fixture, expectedParent: parent === 'none' ? null : parent });
  else if (op === 'response' && fixture && !parent && process.argv.length === 4) result = x.acceptResponse({ fixture, privateKey: '/workspace/icc-blog-cloud-identities/exchange-private.pem' });
  else throw new Error('Usage: request <managed-draft.json> <expected-ref-or-none> | response <managed-draft.json>');
  console.log(JSON.stringify(result));
} catch (e) { console.error(`PRIVATE_BLOG_EXCHANGE_FAILED: ${e.message}`); process.exitCode = 1; }
