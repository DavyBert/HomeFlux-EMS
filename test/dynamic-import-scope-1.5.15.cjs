'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {boot,DEFAULTS}=require('./startup-harness');
(async()=>{
 const base=process.env.HOMEFLUX_IMPORT_BASELINE;assert(base);
 const old=require(path.join(base,'test/startup-harness'));
 assert.deepEqual(DEFAULTS,old.DEFAULTS,'all legacy default keys and values');
 const a=(await boot()).app,b=(await old.boot()).app,counts={ev:0,hvac:0,boiler:0,guard:0};
 for(const name of Object.getOwnPropertyNames(Object.getPrototypeOf(a))){
 const group=/hvac/i.test(name)?'hvac':/boiler/i.test(name)?'boiler':/peakGuard|phaseGuard/i.test(name)?'guard':/ev/i.test(name)?'ev':null;
 if(group&&typeof a[name]==='function'){assert.equal(a[name].toString(),b[name].toString(),name);counts[group]++;}
 }
 const files=fs.readdirSync('lib').filter(n=>/^(ev[-.]|hvac[-.]|boiler[-.]|phase-guard)/.test(n));
 for(const name of files)assert.equal(fs.readFileSync('lib/'+name,'utf8'),fs.readFileSync(path.join(base,'lib',name),'utf8'),name);
 for(const name of ['app.json','.homeycompose/app.json','package.json','package-lock.json']){
 const current=JSON.parse(fs.readFileSync(name)),before=JSON.parse(fs.readFileSync(path.join(base,name)));
 assert.equal(current.version,'1.5.15');current.version=before.version;
 if(name==='package-lock.json')current.packages[''].version=before.packages[''].version;
 assert.deepEqual(current,before,name+' may only change its version');
 }
 const manifest=JSON.parse(fs.readFileSync('app.json'));const flowCount=Object.values(manifest.flow).reduce((n,rows)=>n+rows.length,0);
 const readme=fs.readFileSync('README.md','utf8'),before=fs.readFileSync(path.join(base,'README.md'),'utf8');assert.equal(readme.split('\n')[2],before.split('\n')[2]);
 assert(!fs.readFileSync('lib/ems-engine.js','utf8').includes('dynamicUseBatteryNormalHours'));
 assert.strictEqual(a.configurationCache.legacy,a.settingsCache);assert.equal(Object.keys(a.settingsCache).length,1020);
 console.log(JSON.stringify({baseline:old.DEFAULTS.contractType,legacyDefaultsUnchanged:true,identicalControlMethods:counts,identicalControlModules:files.length,flowCardsPreserved:flowCount,manifestOnlyVersionChanged:true,sloganUnchanged:true,legacyCacheKeys:1020,obsoleteLargeBatteryNotUsed:true},null,2));
})().catch(e=>{console.error(e.stack);process.exitCode=1});
