'use strict';
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict'),{createRequire}=require('node:module');
const root=path.resolve(process.argv[2]||'.'),req=createRequire(root+'/package.json'),{boot,DEFAULTS}=req('./test/startup-harness');
(async()=>{
 const measurements=[];for(const manual of [false,true]){
  const config={version:1,manual,units:Array.from({length:10},()=>({heatW:1000,coolW:800}))};const h=await boot(new Map(Object.entries({...DEFAULTS,settingsSchemaVersion:71,hvacCount:4,batteryCount:4,evCount:1,evEnabled:true,hvacPowerConfig:config}))),a=h.app;
  a.requestContextEvaluate=()=>{};a.requestEvaluate=()=>{};a.state.batterySoc=[50,51,49,50];a.inputSeen.batterySoc=[true,true,true,true];Object.assign(a.inputSeen,{pv:true,grid:true});a.inputSeen.ev.connected=true;a.state.evConnected=false;
  const start=Date.UTC(2026,10,26,12),nativeNow=Date.now;let now=start;Date.now=()=>now;
  let reads=0,writes=0;const get=a.homey.settings.get,set=a.homey.settings.set;a.homey.settings.get=k=>{reads++;return get(k);};a.homey.settings.set=(...v)=>{writes++;return set(...v);};const timers=h.timers.length;
  const run=async(n)=>{for(let i=0;i<n;i++){now=start+i*2000;a.inputUpdatedAt.pv=now;a.state.pvPowerW=1500+i%50;await h.cards.get('set_grid_power').listener({power:700+i%30});}};
  await run(2000);reads=0;writes=0;global.gc?.();const before=process.memoryUsage().heapUsed,cpu=process.cpuUsage(),wall=performance.now();await run(15000);const used=process.cpuUsage(cpu),elapsed=performance.now()-wall;global.gc?.();
  assert.equal(reads,0);assert.equal(h.timers.length,timers);assert.equal(writes,0);measurements.push({manual,calls:15000,cpuMs:(used.user+used.system)/1000,wallMs:elapsed,retainedHeapBytes:process.memoryUsage().heapUsed-before,settingsReads:reads,settingsWrites:writes,newTimers:h.timers.length-timers,learningConfigBytes:JSON.stringify(a.hvacPowerConfig||{}).length});Date.now=nativeNow;
 }
 console.log(JSON.stringify({node:process.version,root,physicalHomeyMeasured:false,measurements},null,2));
})().catch(e=>{console.error(e);process.exitCode=1;});
