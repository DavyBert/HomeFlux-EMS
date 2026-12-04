'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),base=path.resolve(process.argv[2]);
const old=require(base+'/test/startup-harness'),current=require('./startup-harness');
(async()=>{
 assert.deepEqual(current.DEFAULTS,old.DEFAULTS);
 const a=(await current.boot()).app,b=(await old.boot()).app;
 const changed=[];
 for(const name of Object.getOwnPropertyNames(Object.getPrototypeOf(a))){
  if(name!=='constructor'&&typeof a[name]==='function'&&a[name].toString()!==b[name].toString())changed.push(name);
 }
 for(const name of ['calculateHvacControl','calculateHvacControlFor','calculateEvPortfolioDecisions','publishFlexibleLoads','runContextEvaluation','refreshControlContext'])
  assert.equal(a[name].toString(),b[name].toString(),name);
 const hp=require('../lib/hvac-permanent'),prior=require(base+'/lib/hvac-permanent');
 assert.equal(hp.calculate.toString(),prior.calculate.toString());
 let modules=0;
 for(const name of fs.readdirSync(root+'/lib')){
  if(name==='hvac-parameter-feedback.js'||name==='hvac-permanent.js')continue;
  const file=root+'/lib/'+name;
  if(fs.statSync(file).isFile()){assert.equal(fs.readFileSync(file,'utf8'),fs.readFileSync(base+'/lib/'+name,'utf8'),name);modules++;}
 }
 for(const name of ['app.json','.homeycompose/app.json','package.json','package-lock.json']){
  const now=JSON.parse(fs.readFileSync(root+'/'+name)),before=JSON.parse(fs.readFileSync(base+'/'+name));
  assert.equal(now.version,'1.5.17');now.version=before.version;
  if(name==='package-lock.json')now.packages[''].version=before.packages[''].version;
  assert.deepEqual(now,before);
 }
 const manifest=JSON.parse(fs.readFileSync(root+'/app.json'));
 console.log(JSON.stringify({changedAppMethods:changed,identicalExistingModules:modules,decisionCalculationsIdentical:true,
 defaultsIdentical:true,flowCards:Object.values(manifest.flow).reduce((n,v)=>n+v.length,0),manifestOnlyVersionChanged:true}));
})().catch(e=>{console.error(e.stack);process.exitCode=1});
