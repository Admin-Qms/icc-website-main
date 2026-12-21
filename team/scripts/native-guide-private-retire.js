#!/usr/bin/env node
'use strict';
try{if(process.argv.length!==4)throw Error('Usage: native-guide-private-retire.js <job-id> <published-commit>');const result=require('../agents/content/nativeGuidePrivateLifecycle').productionLifecycle().retire(process.argv[2],process.argv[3]);console.log(`GUIDE_PRIVATE_${result.status.toUpperCase().replace(/-/g,'_')}`);}catch(e){console.error(`GUIDE_PRIVATE_RETIRE_FAILED: ${e.message}`);process.exitCode=1;}
