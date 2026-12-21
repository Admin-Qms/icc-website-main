'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
function createCheckpoint(root){
 const dir=fs.lstatSync(root);if(!dir.isDirectory()||dir.isSymbolicLink()||(dir.mode&0o077)||dir.uid!==process.getuid())throw Error('Unsafe checkpoint directory');
 function target(r){if(!/^[a-f0-9]{64}$/.test(r.inputHash||'')||!/^[a-f0-9]{40,64}$/.test(r.revision||''))throw Error('Invalid checkpoint identity');return path.join(root,r.inputHash);}
 function read(r){let p=target(r),st=fs.lstatSync(p);if(!st.isDirectory()||st.isSymbolicLink()||(st.mode&0o077)||st.uid!==process.getuid())throw Error('Unsafe checkpoint');let f=path.join(p,'record.json'),s=fs.lstatSync(f);if(!s.isFile()||s.isSymbolicLink()||(s.mode&0o077)||s.uid!==process.getuid())throw Error('Unsafe checkpoint');let v=JSON.parse(fs.readFileSync(f));if(v.role!=='guides-blog-review' || v.hash!==r.inputHash || v.revision!==r.revision || !/^[a-f0-9]{64}$/.test(v.claim||'') || !(v.receipt===null || (v.receipt && typeof v.receipt==='object')))throw Error('Invalid checkpoint');return v;}
 function write(r,v,initial=false){let p=target(r),f=path.join(p,'record.json'),tmp=path.join(p,crypto.randomUUID()+'.tmp');if(initial){fs.writeFileSync(f,JSON.stringify(v),{mode:0o600,flag:'wx'});return;}fs.writeFileSync(tmp,JSON.stringify(v),{mode:0o600,flag:'wx'});fs.renameSync(tmp,f);}
 function claim(r){let p=target(r);try{fs.mkdirSync(p,{mode:0o700});}catch(e){if(e.code!=='EEXIST')throw e;let v=read(r);if(v.receipt)return {status:'reviewed',receipt:v.receipt};throw Error('Review already claimed');}let v={role:'guides-blog-review',hash:r.inputHash,revision:r.revision,claim:crypto.randomBytes(32).toString('hex'),receipt:null};write(r,v,true);return {status:'claimed',claim:v.claim};}
 function save(r,claim,receipt){const lock=path.join(target(r),'save.lock');const fd=fs.openSync(lock,'wx',0o600);try{let v=read(r);if(v.claim!==claim||!receipt||typeof receipt!=='object')throw Error('Invalid checkpoint owner');if(v.receipt){if(JSON.stringify(v.receipt)!==JSON.stringify(receipt))throw Error('Receipt differs from saved outcome');return v.receipt;}v.receipt=receipt;write(r,v);return receipt;}finally{fs.closeSync(fd);fs.unlinkSync(lock);}}
 return {claim,save,read};
}
module.exports={createCheckpoint};
