'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{boot,DEFAULTS}=require('./startup-harness'),P=require('../lib/hvac-power-config'),H=require('../lib/hvac-permanent');
(async()=>{
 const traces=[];
 for(const type of ['mode','current'])for(const manual of [false,true]){
  const h=await boot(new Map(Object.entries({...DEFAULTS,settingsSchemaVersion:71,hvacCount:2,evCount:1,batteryCount:4,evEnabled:true,evControlType:type,hvacPowerConfig:P.normalize({manual,units:[{heatW:1000,coolW:700}]})}))),a=h.app;
  a.requestContextEvaluate=()=>{};a.requestEvaluate=()=>{};Object.assign(a.inputSeen,{grid:true,pv:true});a.inputSeen.ev.connected=true;a.state.evConnected=false;
  const trace=[];const start=Date.UTC(2026,10,26,11);
  for(let i=0;i<600;i++){const at=start+i*1000;a.inputUpdatedAt.grid=at;a.inputUpdatedAt.pv=at;a.state.gridPowerW=700+Math.sin(i)*30;a.state.pvPowerW=1000+i%20;a.state.lastTotalCommandW=i%2?100:-100;a.recordEvHouseLoadSample(a.state.gridPowerW,at,a.settingsCache);H.observe(a,at);if(i%60===0)trace.push({lock:a.hasEvModeHouseCommandLock(),frozen:a.isEvModeHouseLearningFrozen(),reference:a.getEvStartHouseReference(at),history:structuredClone(a.evSessionDetection.houseHistory),recent:structuredClone(a.evSessionDetection.recentHouseReference)});}
  traces.push({type,manual,trace});assert.deepEqual(h.errors,[]);
 }
 for(const type of ['mode','current'])assert.deepEqual(traces.find(t=>t.type===type&&!t.manual).trace,traces.find(t=>t.type===type&&t.manual).trace,type+' baseline/locks/reference exactly equal');

 // Exercise the actual EV publishers and P1-based power inference while
 // HVAC learning is enabled/disabled, with four controlled batteries.
 const NativeDate=Date,nativeNow=Date.now,{installVirtualClearTimeout}=require('./pv-source-harness'),restore=installVirtualClearTimeout();
 global.Date=class extends NativeDate{constructor(...args){super(...(args.length?args:[Date.now()]));}};
 const live=[];
 try{
  const {fixture}=require('./ev-work-harness'),{evPowerPerAmp}=require('../lib/flexible-loads');
  for(const type of ['mode','current'])for(const manual of [false,true]){
   const h=await fixture({type,evs:1,batteries:4,batteryEnabled:true,chargeAllowed:true,extra:{hvacCount:2,hvacPowerConfig:P.normalize({manual,units:[{heatW:1000,coolW:700}]}),peakShaveEnabled:true,peakLimitW:100000,evIdleHouseLoadW:4000}}),a=h.app;
   a.evSessionDetection.portfolioBaselineW=4000;a.evBatteryHouseReferenceW=4000;a.setEvSessionOverrideFor(0,'emergency','flow');await h.start();await h.flush();
   const samples=[];
   for(let sec=0;sec<90;sec++){
    h.setNow(h.now()+1000);a.state.lastTotalCommandW=sec%2?-500:500;
    if(type==='current')await h.cards.get('set_ev1_status').listener({connected:'yes',charge_current:8});
    await h.pv(1500);await h.grid(4000+8*evPowerPerAmp(a.getEvElectricalSettingsFor(0))-1500-a.state.lastTotalCommandW);a.runContextHeartbeat();await a.runEvHeartbeat();await h.flush();
    if(sec>15&&sec%10===0)samples.push({state:a.getEvSessionDetectionRuntime(0).state,power:a.evSessionDetection.modePowerSnapshot?.watts?.[0]??a.getEvMeasuredCurrent(0).currentA*evPowerPerAmp(a.getEvElectricalSettingsFor(0)),locked:a.hasEvModeHouseCommandLock(),frozen:a.isEvModeHouseLearningFrozen()});
   }
   assert(samples.some(x=>x.state==='charging'),JSON.stringify({type,manual,samples}));assert(samples.every(x=>x.power>1000));assert.deepEqual(h.errors,[]);live.push({type,manual,samples});
  }
  for(const type of ['mode','current'])assert.deepEqual(live.find(t=>t.type===type&&!t.manual).samples,live.find(t=>t.type===type&&t.manual).samples,type+' actual EV measurements changed');
 }finally{global.Date=NativeDate;Date.now=nativeNow;restore();}
 // Development-only comparison against the supplied original source. Omit
 // this part when installed/extracted without a sibling baseline directory.
 const baseline=process.env.HOMEFLUX_BASELINE;
 let identicalMethods=0,identicalModules=0;
 if(baseline){const original=require(path.join(baseline,'test/startup-harness'));const a=(await boot(new Map(Object.entries({...DEFAULTS,settingsSchemaVersion:71})))).app,b=(await original.boot(new Map(Object.entries({...original.DEFAULTS,settingsSchemaVersion:71})))).app;
  for(const name of Object.getOwnPropertyNames(Object.getPrototypeOf(a)))if(/ev/i.test(name)&&typeof a[name]==='function'){assert.equal(a[name].toString(),b[name].toString(),name+' changed');identicalMethods++;}
  for(const name of fs.readdirSync('lib').filter(n=>/^ev[-.]/.test(n))){assert.equal(fs.readFileSync('lib/'+name,'utf8'),fs.readFileSync(path.join(baseline,'lib',name),'utf8'),name);identicalModules++;}
 }
 fs.writeFileSync('validation/hvac-ev-isolation-1.5.13.json',JSON.stringify({modeAndCurrentTraces:4,actualEvMeasurementTraces:4,fourBatteries:true,secondsPerTrace:600,identicalMethods,identicalModules},null,2));console.log('EV isolation: manual ON/OFF traces exactly equal, existing locks/reference/learning intact;',identicalMethods,'EV methods and',identicalModules,'EV modules byte-identical to supplied v1.5.12.');
})().catch(e=>{console.error(e);process.exitCode=1;});
