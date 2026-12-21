#!/usr/bin/env node
'use strict';
try{if(process.argv.length>3)throw Error('Usage: native-guide-private-init.js [existing-job-id]');const result=require('../agents/content/nativeGuidePrivateLifecycle').productionLifecycle().bootstrap(process.argv[2]||null);console.log(`GUIDE_PRIVATE_${result.toUpperCase()}`);}catch(e){console.error(`GUIDE_PRIVATE_FAILED: ${e.message}`);process.exitCode=1;}
