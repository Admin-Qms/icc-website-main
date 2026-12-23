'use strict';
// Select source bytes only for reconstructing an existing signed request.
// New requests always use the live identity and code supplied by the caller.
const {hashValue}=require('../../../lib/guide-contract.cjs');
function historicalBinding({request,job,checkout,reviewCode,legacyBinding}) {
  if(!request?.payload || request.jobId!==job?.id)throw new Error('Native historical binding is invalid');
  if(request.checkout===checkout && hashValue(request.payload.reviewCode)===hashValue(reviewCode))return {checkout,reviewCode};
  if(!legacyBinding || job.id!==legacyBinding.jobId || job.productionSlotId!==legacyBinding.slot || job.topic?.id!==legacyBinding.topicId || request.checkout!==legacyBinding.checkout || hashValue(request.payload.reviewCode)!==legacyBinding.codeHash || hashValue(legacyBinding.reviewCode)!==legacyBinding.codeHash)throw new Error('Native historical source binding is invalid');
  return {checkout:legacyBinding.checkout,reviewCode:legacyBinding.reviewCode};
}
module.exports={historicalBinding};
