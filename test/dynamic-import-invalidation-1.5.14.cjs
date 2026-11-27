'use strict';
const assert=require('node:assert/strict');
const {boot,DEFAULTS}=require('./startup-harness'),api=require('../widgets/status/api'),P=require('../settings/supplementary-settings');
(async()=>{
 let checks=0;
 for(const type of ['dynamic_hour','dynamic_quarter']){
 const h=await boot(new Map(Object.entries({...DEFAULTS,settingsSchemaVersion:71,contractType:type}))),a=h.app;
 const initial=await api.getStatus({homey:{app:a},query:{visualSavings:1}});
 assert.equal(initial.settings.dynamicNormalAvoidGridImport,false);
 let requests=0;a.requestContextEvaluate=()=>{requests++};
 const signature=a.getChargeTestSignature();
 for(const name of ['avoidGridImportNormal','avoidGridImportPeak'])for(const on of [true,false]){
 const generation=a.planningCache.generation,revision=a.widgetStatusSettingsRevision;
 a.controlContextDirty=false;a.contextDirty=false;a.planningCache.dirty=false;a.planningCache.nextAllowedAt=Date.now()+300000;
 const config=P.normalize(P.get(a));config.dynamic[name]=on;config.battery.futureOption={value:42};
 await h.setExternalSetting(P.KEY,config);
 assert(a.controlContextDirty);assert(a.contextDirty);assert(a.planningCache.dirty);
 assert(a.planningCache.generation>generation);assert.equal(a.planningCache.nextAllowedAt,0);assert(a.widgetStatusSettingsRevision>revision);
 const [visual,classic]=await Promise.all([api.getStatus({homey:{app:a},query:{visualSavings:1}}),api.getStatus({homey:{app:a},query:{}})]);
 const key=name==='avoidGridImportNormal'?'dynamicNormalAvoidGridImport':'dynamicExpensiveAvoidGridImport';
 assert.equal(visual.settings[key],on);assert.equal(classic.settings[key],on);
 assert.equal(a.getSettingsSnapshot().supplementarySettings.dynamic[name],on);
 assert.equal(a.getChargeTestSignature(),signature);
 assert.strictEqual(a.configurationCache.legacy,a.settingsCache);assert.strictEqual(a.configurationCache.additional,P.get(a));assert(!Object.hasOwn(a.settingsCache,P.KEY));assert.equal(Object.keys(a.settingsCache).length,1020);
 const before=requests,rev=a.widgetStatusSettingsRevision,gen=a.planningCache.generation;
 await h.setExternalSetting(P.KEY,config);assert.equal(requests,before);assert.equal(a.widgetStatusSettingsRevision,rev);assert.equal(a.planningCache.generation,gen);
 assert.equal(P.get(a).battery.futureOption.value,42);checks++;
 }
 assert.deepEqual(h.errors,[]);
 }
 console.log(JSON.stringify({externalSettingChanges:checks,planningInvalidated:true,batteryContextInvalidated:true,classicAndVisualSnapshotFresh:true,unchangedWritesIgnored:true,unknownCategoryOptionsPreserved:true,signatureUnchanged:true,legacyCacheKeys:1020}));
})().catch(e=>{console.error(e.stack);process.exitCode=1});
