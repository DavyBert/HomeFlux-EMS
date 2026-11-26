'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {boot,DEFAULTS}=require('./startup-harness');
(async()=>{
 const baseline=process.env.HOMEFLUX_BASELINE;
 if(!baseline){console.log('EV source isolation: set HOMEFLUX_BASELINE to the supplied 1.5.13 source for comparison');return;}
 const old=require(path.join(baseline,'test/startup-harness'));
 const a=(await boot(new Map(Object.entries({...DEFAULTS,settingsSchemaVersion:71})))).app,b=(await old.boot(new Map(Object.entries({...old.DEFAULTS,settingsSchemaVersion:71})))).app;
 const names=Object.getOwnPropertyNames(Object.getPrototypeOf(a));let methods=0,modules=0;
 for(const n of names)if(/ev/i.test(n)&&!/hvac/i.test(n)&&typeof a[n]==='function'){assert.equal(a[n].toString(),b[n].toString(),n);methods++}
 for(const n of fs.readdirSync('lib').filter(n=>/^ev[-.]/.test(n))){assert.equal(fs.readFileSync('lib/'+n,'utf8'),fs.readFileSync(path.join(baseline,'lib',n),'utf8'),n);modules++}
 // Generic entry points are text-compared outside the HVAC-specific edits.
 for(const n of ['updateEvStatusInput','publishEvDecision','publishAdditionalEvDecision','publishEvPortfolioNow','runEvHeartbeat','getEvControlCurrentA','getEvMeasuredCurrent'])assert.equal(a[n].toString(),b[n].toString(),n);
 console.log(JSON.stringify({baseline:require(path.join(baseline,'package.json')).version,candidate:require('../package.json').version,identicalEvMethods:methods,identicalEvModules:modules}));
})().catch(e=>{console.error(e.stack);process.exitCode=1});
