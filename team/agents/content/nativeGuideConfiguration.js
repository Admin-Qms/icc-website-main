'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
function verifyConfiguration({environment,expectedEnvironment,identityDir,privateDir,guidesCertPin,blogCertPin,signerPin}){
 if(environment!==expectedEnvironment)throw Error('Guide Cloud identity mismatch');
 for(const dir of [identityDir,privateDir]){const s=fs.lstatSync(dir);if(!s.isDirectory()||s.isSymbolicLink()||(s.mode&0o077)||s.uid!==process.getuid()||fs.realpathSync(dir)!==path.resolve(dir))throw Error('Unsafe Guide private directory');}
 function read(name,secret=false){const f=path.join(identityDir,name),s=fs.lstatSync(f);if(!s.isFile()||s.isSymbolicLink()||s.uid!==process.getuid()||(secret&&(s.mode&0o077)))throw Error('Unsafe Guide identity file');return fs.readFileSync(f);}
 const guides=new crypto.X509Certificate(read('exchange-cert.pem')),blog=new crypto.X509Certificate(read('blogs-exchange-cert.pem'));
 if(sha(guides.raw)!==guidesCertPin||sha(blog.raw)!==blogCertPin)throw Error('Guide certificate pin mismatch');
 const decrypt=crypto.createPrivateKey(read('exchange-private.pem',true));if(!crypto.createPublicKey(decrypt).equals(guides.publicKey))throw Error('Guide decryption key mismatch');
 const signer=crypto.createPrivateKey(read('reviewer-private.pem',true));if(signer.asymmetricKeyType!=='ed25519'||sha(crypto.createPublicKey(signer).export({type:'spki',format:'der'}))!==signerPin)throw Error('Guide sender key mismatch');
 const marker=path.join(privateDir,'lifecycle.json'),m=fs.lstatSync(marker);if(!m.isFile()||m.isSymbolicLink()||(m.mode&0o077)||m.uid!==process.getuid())throw Error('Guide checkpoint marker unavailable');
 const data=JSON.parse(fs.readFileSync(marker));if(data.version!==1||!['empty','active'].includes(data.status))throw Error('Invalid Guide checkpoint marker');if(data.status==='active'){const p=path.join(privateDir,'current.json'),s=fs.lstatSync(p);if(!s.isFile()||s.isSymbolicLink()||(s.mode&0o077)||s.uid!==process.getuid())throw Error('Guide checkpoint unavailable');}
 return true;
}
module.exports={verifyConfiguration};
