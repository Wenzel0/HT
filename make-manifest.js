// Run inside your game folder: node make-manifest.js
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const files=[];
(function walk(d){for(const e of fs.readdirSync(d||'.',{withFileTypes:true})){
 const p=d?d+'/'+e.name:e.name;
 if(e.name.startsWith('.')||e.name==='node_modules'||['manifest.json','make-manifest.js','server.js','package.json','package-lock.json'].includes(p))continue;
 if(e.isDirectory())walk(p);else if(e.isFile()){const b=fs.readFileSync(p);
  files.push({path:p,size:b.length,sha256:crypto.createHash('sha256').update(b).digest('hex')});}}})('');
fs.writeFileSync('manifest.json',JSON.stringify({files}));
console.log(files.length+' files listed');
