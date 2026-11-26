// Test-only release contract: feature suites survive later releases while all
// shipped version declarations and five-language release notes stay checked.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
module.exports=function(){
 const root=path.resolve(__dirname,'../..'),read=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
 const version=read('package.json').version;assert.match(version,/^\d+\.\d+\.\d+$/);
 for(const file of ['app.json','.homeycompose/app.json','package-lock.json'])assert.equal(read(file).version,version,file);
 assert.equal(read('package-lock.json').packages[''].version,version);
 const notes=read('.homeychangelog.json')[version];assert(notes,'current release notes missing');
 for(const language of ['nl','en','de','fr','es'])assert(typeof notes[language]==='string'&&notes[language].trim(),language+' release note missing');
 return version;
};
