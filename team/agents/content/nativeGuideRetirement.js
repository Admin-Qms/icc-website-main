'use strict';
// Retire only a checkpointed, published job. The caller serializes this with
// other lifecycle operations and verifies the remotely owned Guide lease.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const state=require('./nativeGuidePrivateState');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
function createRetirement({privateDir,draftRoot,assertLease,verifyRemote,readMarker,writeMarker}){
 if(![assertLease,verifyRemote,readMarker,writeMarker].every(f=>typeof f==='function'))throw Error('Retirement verification unavailable');
 const inside=(p)=>{const s=fs.lstatSync(p);if(!s.isFile()||s.isSymbolicLink()||(s.mode&0o077)||s.uid!==process.getuid())throw Error('Unsafe retirement record');return fs.readFileSync(p);};
 function matches(dir,entries){const st=fs.lstatSync(dir);if(!st.isDirectory()||st.isSymbolicLink()||fs.realpathSync(dir)!==path.resolve(dir))throw Error('Unsafe Guide archive');const actual=state.collect(dir);if(JSON.stringify(actual)!==JSON.stringify(entries))throw Error('Guide job changed since checkpoint');}
 function savedState(snapshot,job){const item=snapshot.entries.find(x=>x.path==='state.json');if(!item)throw Error('Guide state missing');const saved=JSON.parse(Buffer.from(item.data,'base64')),manifest=saved.publishedManifest;const expected=[`${saved.topic?.id}.json`,`${saved.productionSlotId}.json`].sort();const names=snapshot.reservations.map(r=>r.name).sort();if(snapshot.job!==job||snapshot.slot!==saved.productionSlotId||saved.id!==job||saved.stage!=='locally-published'||!manifest||manifest.topicId!==saved.topic?.id||manifest.productionSlotId!==saved.productionSlotId||manifest.slug!==saved.manifest?.slug||JSON.stringify(names)!==JSON.stringify(expected))throw Error('Guide is not the completed assignment');return saved;}
 function retire(job,commit){
  if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(job||'')||!/^[a-f0-9]{40,64}$/.test(commit||''))throw Error('Guide job and publication commit required');
  assertLease();let m=readMarker();if(m.status==='empty'&&m.retiredJob===job&&m.commit===commit){if(!/^[a-f0-9]{64}$/.test(m.checksum||'')||m.archive!==`retired-${job}-${m.checksum}`)throw Error('Invalid retirement record');const parent=path.join(privateDir,m.archive),st=fs.lstatSync(parent);if(!st.isDirectory()||st.isSymbolicLink()||(st.mode&0o077)||st.uid!==process.getuid())throw Error('Unsafe retirement archive');const bytes=inside(path.join(parent,'snapshot.json'));if(hash(bytes)!==m.checksum)throw Error('Retirement archive changed');const saved=JSON.parse(bytes),record=savedState(saved,job);verifyRemote({commit,manifest:record.publishedManifest});assertLease();return {status:'already-retired',job};}
  if(!['active','retiring'].includes(m.status)||m.job!==job||(m.status==='retiring'&&m.commit!==commit))throw Error('Different or unfinished Guide lifecycle');
  const current=path.join(privateDir,'current.json');let bytes,snapshot,archive;
  if(m.status==='active'){
   snapshot=state.read(privateDir);bytes=inside(current);if(snapshot.job!==job)throw Error('Guide checkpoint identity mismatch');
   const saved=savedState(snapshot,job),manifest=saved.publishedManifest;
   verifyRemote({commit,manifest});assertLease();
   const checksum=hash(bytes),name=`retired-${job}-${checksum}`,dir=path.join(privateDir,name);try{fs.mkdirSync(dir,{mode:0o700});}catch(e){if(e.code!=='EEXIST')throw e;const st=fs.lstatSync(dir);if(!st.isDirectory()||st.isSymbolicLink()||(st.mode&0o077)||st.uid!==process.getuid())throw Error('Unsafe retirement archive');}
   archive=path.join(dir,'snapshot.json');try{fs.linkSync(current,archive);}catch(e){if(e.code!=='EEXIST'||!inside(archive).equals(bytes))throw Error('Retirement archive mismatch');}
   m={version:1,status:'retiring',job,commit,archive:name,checksum};writeMarker(m);
  }else{
   if(!/^[a-f0-9]{64}$/.test(m.checksum||'')||m.archive!==`retired-${job}-${m.checksum}`)throw Error('Invalid retirement record');const parent=path.join(privateDir,m.archive),st=fs.lstatSync(parent);if(!st.isDirectory()||st.isSymbolicLink()||(st.mode&0o077)||st.uid!==process.getuid())throw Error('Unsafe retirement archive');archive=path.join(parent,'snapshot.json');bytes=inside(archive);if(hash(bytes)!==m.checksum)throw Error('Retirement archive changed');
   // Reuse the same full checkpoint validation without changing the current file.
   if(fs.existsSync(current)){if(!inside(current).equals(bytes))throw Error('Guide checkpoint changed');snapshot=state.read(privateDir);}else {const temp=path.join(privateDir,`.retire-${crypto.randomUUID()}`);fs.mkdirSync(temp,{mode:0o700});try{fs.linkSync(archive,path.join(temp,'current.json'));snapshot=state.read(temp);}finally{fs.rmSync(temp,{recursive:true,force:true});}}
   const saved=savedState(snapshot,job);verifyRemote({commit,manifest:saved.publishedManifest});assertLease();
  }
  const dir=path.dirname(archive),source=path.join(draftRoot,job),target=path.join(dir,'job');
  const res=path.join(draftRoot,'reservations'),dest=path.join(dir,'reservations');
  if(fs.existsSync(res)&&(fs.lstatSync(res).isSymbolicLink()||fs.realpathSync(res)!==path.resolve(res)))throw Error('Unsafe reservation directory');
  if(fs.existsSync(dest)&&(fs.lstatSync(dest).isSymbolicLink()||fs.realpathSync(dest)!==path.resolve(dest)))throw Error('Unsafe archived reservations');
  for(const r of snapshot.reservations){const a=path.join(res,r.name),b=path.join(dest,r.name);if(fs.existsSync(a)&&fs.existsSync(b))throw Error('Conflicting Guide reservation');const p=fs.existsSync(a)?a:b;if(!fs.existsSync(p)||fs.lstatSync(p).isSymbolicLink()||!fs.lstatSync(p).isFile()||hash(fs.readFileSync(p))!==r.hash)throw Error('Guide reservation changed');}
  if(fs.existsSync(source)&&fs.existsSync(target))throw Error('Conflicting Guide archive');
  if(fs.existsSync(source)){matches(source,snapshot.entries);assertLease();fs.renameSync(source,target);}else if(fs.existsSync(target)){matches(target,snapshot.entries);}else throw Error('Guide job missing during retirement');
  fs.mkdirSync(dest,{mode:0o700,recursive:true});if(fs.lstatSync(dest).isSymbolicLink()||fs.realpathSync(dest)!==path.resolve(dest))throw Error('Unsafe archived reservations');
  for(const r of snapshot.reservations){const a=path.join(res,r.name),b=path.join(dest,r.name);if(fs.existsSync(a)&&fs.existsSync(b))throw Error('Conflicting Guide reservation');const p=fs.existsSync(a)?a:b;if(!fs.existsSync(p)||fs.lstatSync(p).isSymbolicLink()||!fs.lstatSync(p).isFile()||hash(fs.readFileSync(p))!==r.hash)throw Error('Guide reservation changed');if(p===a){assertLease();fs.renameSync(a,b);}}
  const finalState=JSON.parse(Buffer.from(snapshot.entries.find(x=>x.path==='state.json').data,'base64'));verifyRemote({commit,manifest:finalState.publishedManifest});assertLease();if(fs.existsSync(current)){if(!inside(current).equals(bytes))throw Error('Guide checkpoint changed');fs.unlinkSync(current);}writeMarker({version:1,status:'empty',retiredJob:job,commit,archive:m.archive,checksum:m.checksum});return {status:'retired',job,archive:m.archive};
 }
 return {retire};
}
module.exports={createRetirement};
