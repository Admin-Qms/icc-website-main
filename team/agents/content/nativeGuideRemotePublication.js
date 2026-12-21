'use strict';
const {spawnSync}=require('node:child_process');const {hashValue}=require('../../../lib/guide-contract.cjs');
function makeVerifier(repo,{requireCanonicalOrigin=true}={}){
 function git(...args){const r=spawnSync('git',args,{cwd:repo,encoding:'utf8',stdio:['ignore','pipe','ignore'],env:{...process.env,GIT_TERMINAL_PROMPT:'0'},maxBuffer:8*1024*1024});if(r.status!==0||r.error)throw Error('Guide remote publication unavailable');return r.stdout.trim();}
 return ({commit,manifest})=>{
  if(!/^[a-f0-9]{40,64}$/.test(commit||'')||!manifest||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(manifest.slug||'')||typeof manifest.topicId!=='string'||typeof manifest.productionSlotId!=='string')throw Error('Invalid published Guide identity');
  if(requireCanonicalOrigin&&!/(?:github\.com[:/])Admin-Qms\/icc-website-main(?:\.git)?$/i.test(git('remote','get-url','origin')))throw Error('Guide origin mismatch');
  const ref=git('ls-remote','--exit-code','--heads','origin','refs/heads/main').split(/\s+/)[0];if(!/^[a-f0-9]{40,64}$/.test(ref))throw Error('Guide main unavailable');git('fetch','-q','--no-tags','origin','main');if(git('rev-parse','FETCH_HEAD')!==ref)throw Error('Guide main changed');git('merge-base','--is-ancestor',commit,ref);
  const pathname=`content/guides/${manifest.slug}/guide.json`;let committed,current;try{committed=JSON.parse(git('show',`${commit}:${pathname}`));current=JSON.parse(git('show',`${ref}:${pathname}`));}catch{throw Error('Published Guide manifest unavailable');}
  if(hashValue(committed)!==hashValue(manifest)||hashValue(current)!==hashValue(manifest))throw Error('Published Guide manifest mismatch');
  const paths=git('ls-tree','-r','--name-only',ref,'--','content/guides').split('\n').filter(p=>/^content\/guides\/[a-z0-9]+(?:-[a-z0-9]+)*\/guide\.json$/.test(p));let matches=0;
  for(const p of paths){let v;try{v=JSON.parse(git('show',`${ref}:${p}`));}catch{throw Error('Published Guide corpus unavailable');}if(v.topicId===manifest.topicId||v.productionSlotId===manifest.productionSlotId||v.slug===manifest.slug){if(p!==pathname||hashValue(v)!==hashValue(manifest))throw Error('Conflicting published Guide');matches++;}}
  if(matches!==1||git('ls-remote','--exit-code','--heads','origin','refs/heads/main').split(/\s+/)[0]!==ref)throw Error('Guide publication ambiguous or moved');return {revision:ref};
 };
}
function productionVerifier(repo){return makeVerifier(repo);}
module.exports={makeVerifier,productionVerifier};
