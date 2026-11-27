'use strict';
const {performance}=require('node:perf_hooks'),assert=require('node:assert/strict'),{boot,DEFAULTS}=require('./startup-harness'),P=require('../settings/supplementary-settings'),E=require('../lib/ems-engine');
(async()=>{
 const h=await boot(new Map(Object.entries({...DEFAULTS,settingsSchemaVersion:71,contractType:'dynamic_hour',[P.KEY]:{dynamic:{avoidGridImportNormal:true,avoidGridImportPeak:true}}}))),a=h.app;
 let reads=0,writes=0;const get=a.homey.settings.get,set=a.homey.settings.set;a.homey.settings.get=(...x)=>{reads++;return get(...x)};a.homey.settings.set=(...x)=>{writes++;return set(...x)};
 const timers=h.timers.length,n=12000;let checksum=0;const before=process.cpuUsage(),start=performance.now();
 for(let i=0;i<n;i++){const s=a.getSettings();checksum+=s.batteryCount+Number(P.get(a).dynamic.avoidGridImportNormal);}
 const elapsedMs=performance.now()-start,cpu=process.cpuUsage(before);
 assert.equal(reads,0);assert.equal(writes,0);assert.equal(h.timers.length,timers);
 assert.strictEqual(a.configurationCache.legacy,a.settingsCache);assert.equal(Object.keys(a.settingsCache).length,1020);
 console.log(JSON.stringify({node:process.version,iterations:n,checksum,elapsedMs,cpuMs:(cpu.user+cpu.system)/1000,persistentReads:reads,persistentWrites:writes,extraTimers:h.timers.length-timers,legacyCacheKeys:1020,additionalStoredKeys:Object.keys(P.get(a).dynamic)},null,2));
})().catch(e=>{console.error(e.stack);process.exitCode=1});
