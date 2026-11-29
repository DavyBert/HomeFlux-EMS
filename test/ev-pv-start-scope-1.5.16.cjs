'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const base=path.resolve(process.argv[2]);
const {boot,DEFAULTS}=require('./startup-harness');
const old=require(base+'/test/startup-harness');
(async()=>{
 assert.deepEqual(DEFAULTS,old.DEFAULTS);
 const a=(await boot()).app,b=(await old.boot()).app;
 const changed=[];
 for(const name of Object.getOwnPropertyNames(Object.getPrototypeOf(a))){
  if(name!=='constructor'&&typeof a[name]==='function'&&a[name].toString()!==b[name].toString())changed.push(name);
 }
 assert.deepEqual(changed,['calculateEvPortfolioDecisions']);
 let modules=0;
 for(const name of fs.readdirSync(path.join(__dirname,'../lib'))){
  const file=path.join(__dirname,'../lib',name);
  if(fs.statSync(file).isFile()){assert.equal(fs.readFileSync(file,'utf8'),fs.readFileSync(base+'/lib/'+name,'utf8'),name);modules++;}
 }
 for(const name of ['app.json','.homeycompose/app.json','package.json','package-lock.json']){
  const current=JSON.parse(fs.readFileSync(path.join(__dirname,'..',name))),before=JSON.parse(fs.readFileSync(base+'/'+name));
  assert.equal(current.version,'1.5.16');current.version=before.version;
  if(name==='package-lock.json')current.packages[''].version=before.packages[''].version;
  assert.deepEqual(current,before);
 }
 const manifest=JSON.parse(fs.readFileSync(path.join(__dirname,'../app.json')));
 const flowCards=Object.values(manifest.flow).reduce((total,rows)=>total+rows.length,0);
 assert.equal(fs.readFileSync(path.join(__dirname,'../README.md'),'utf8').split('\n')[2],fs.readFileSync(base+'/README.md','utf8').split('\n')[2]);
 console.log(JSON.stringify({changedMethods:changed,identicalModules:modules,defaultsIdentical:true,flowCards,manifestOnlyVersionChanged:true,sloganPreserved:true}));
})().catch(e=>{console.error(e.stack);process.exitCode=1});
