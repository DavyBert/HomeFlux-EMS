'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {setup,cycle,clock}=require('./hvac-coordination-1.2.15.test');
const H=require('../lib/hvac-permanent'),F=require('../lib/hvac-feedback'),C=require('../lib/hvac-coordination');
const nativeNow=Date.now,passed=[];
const check=async(name,fn)=>{await fn();passed.push(name)};
function at(h,ms=311000){clock.set(clock.now()+ms);h.app.inputUpdatedAt.grid=clock.now();h.app.inputUpdatedAt.pv=clock.now()}
function input(a,i,mode,time=clock.now()){
 if(i){const r=a.getExtraHvac(i);r.state.mode=mode;r.seen.mode=true;r.updatedAt.mode=time}
 else {a.state.hvacMode=mode;a.inputSeen.hvac.mode=true;a.inputUpdatedAt.hvac.mode=time}
 F.receive(a,i,clock.now());
}
const offs=(h,i=1)=>h.events.filter(e=>e.kind==='power'&&e.instance===i&&e.state_value===0).length;
async function fixture(count=1){
 const s={};for(let i=0;i<count;i++){const key='hvac'+(i?i+1:'');s[key+'OutdoorOffEnabled']=true;s[key+'OutdoorOffBelowC']=5;}
 const h=await setup(count,s),a=h.app;a.state.hvacOutdoorTemperatureC=0;a.inputSeen.hvac.outdoorTemperature=true;
 for(let i=0;i<count;i++){Object.assign(H.unit(a,i),{setpoint:23,mode:'heat',heat:1000,powerOff:false});input(a,i,'heat');if(i)a.getExtraHvac(i).lastPublishedPower=true;else a.lastPublishedHvacPower=true;}
 return h;
}
(async()=>{try{
 await check('Confirmed OFF: no retry, reservation released, identical valid feedback acknowledges',async()=>{
  const h=await fixture(),a=h.app;await cycle(h);assert(F.view(a,0).pendingOff);at(h,1000);input(a,0,'off');
  assert(F.view(a,0).powerCommandConfirmed);assert(!F.view(a,0).powerCommandPending);at(h);await cycle(h);assert.equal(offs(h),1);assert.equal(C.prepare(a,a.getSettings(),a.latestResult).loads.length,0);
 });
 await check('Delayed/old/out-of-order timestamp cannot confirm or provoke early repeat',async()=>{
  const h=await fixture(),a=h.app;await cycle(h);const sent=F.receipt(a,0).lastAt;
  at(h,1000);input(a,0,'heat',sent-1);await cycle(h);assert.equal(offs(h),1);assert(!F.view(a,0).powerCommandConfirmed);
  input(a,0,'off',sent-2);assert(!F.view(a,0).powerCommandConfirmed);
  input(a,0,'heat',clock.now());await cycle(h);assert.equal(offs(h),1);
 });
 await check('Ignored OFF bounded to three retries per decision episode; no timers or feedback-only Flows',async()=>{
  const h=await fixture(),a=h.app,timers=h.timers.length;await cycle(h);
  for(let n=0;n<10;n++){at(h);for(let k=0;k<10;k++)input(a,0,'heat');await cycle(h);}
  assert.equal(offs(h),4);assert.equal(F.receipt(a,0).retries,3);assert.equal(h.timers.length,timers);assert.equal(F.view(a,0).actualPowerOn,true);
  assert.equal(a.isHvacManagedActiveFor(0),true);assert.equal(C.prepare(a,a.getSettings(),a.latestResult).loads.length,1);
 });
 await check('Unreachable/stale feedback does not retry; feedbackless output retains existing fallback',async()=>{
  const h=await fixture(),a=h.app;await cycle(h);at(h,620000);await cycle(h);assert.equal(offs(h),1);assert(!F.view(a,0).modeFeedbackFresh);
  const x=await fixture(),b=x.app;b.inputSeen.hvac.mode=false;b.inputUpdatedAt.hvac.mode=0;await cycle(x);at(x);await cycle(x);
  assert.equal(offs(x),1);assert.equal(F.view(b,0).actualPowerOn,false);assert(!F.view(b,0).modeFeedbackFresh);
 });
 await check('Newer decision cancels stale OFF: warming above outdoor limit restores permitted heat',async()=>{
  const h=await fixture(),a=h.app;await cycle(h);a.state.hvacOutdoorTemperatureC=15;a.state.hvacRoomTemperatureC=18;
  at(h);input(a,0,'heat');await cycle(h);assert.equal(offs(h),1);assert.equal(a.lastPublishedHvacPower,true);
 });
 await check('Disabling automatic control or power permission cancels retries',async()=>{
  for(const key of ['hvacAutomaticControlEnabled','hvacAllowPowerControl']){
   const h=await fixture(),a=h.app;await cycle(h);a.setSetting(key,false);at(h);input(a,0,'heat');await cycle(h);assert.equal(offs(h),1,key);
  }
 });
 await check('Four zones acknowledge individually; a confirmed zone cannot receive another OFF',async()=>{
  const h=await fixture(4),a=h.app;await cycle(h);at(h,1000);input(a,1,'off');at(h);
  for(const i of [0,2,3])input(a,i,'heat');await cycle(h);
  assert.deepEqual([1,2,3,4].map(i=>offs(h,i)),[2,1,2,2]);
 });
 await check('No extra settings writes or reads from repeated power feedback',async()=>{
  const h=await fixture(),a=h.app;await cycle(h);let reads=0,writes=0;
  const get=a.getSettings.bind(a),set=a.setSetting.bind(a);a.getSettings=(...x)=>{reads++;return get(...x)};a.setSetting=(...x)=>{writes++;return set(...x)};
  const last=clock.now();for(let n=0;n<100;n++)input(a,0,'heat',last);assert.equal(reads,0);assert.equal(writes,0);
 });
 await check('Ignored ON uses the existing restart route, with bounded receipts and successful confirmation',async()=>{
  const h=await setup(1),a=h.app;Object.assign(H.unit(a,0),{setpoint:23,mode:'heat',heat:1000,powerOff:true});a.lastPublishedHvacPower=false;a.lastPublishedHvacMode='heat';a.state.hvacRoomTemperatureC=18;input(a,0,'off');
  await cycle(h);assert.equal(a.lastPublishedHvacPower,true);const count=()=>h.events.filter(e=>e.kind==='power'&&e.state_value===1).length;
  assert.equal(count(),1);at(h,1000);input(a,0,'off');await cycle(h);assert.equal(count(),1);
  at(h);input(a,0,'off');await cycle(h);assert.equal(count(),2);at(h,1000);input(a,0,'heat');assert(F.view(a,0).powerCommandConfirmed);
  at(h);await cycle(h);assert.equal(count(),2);
 });
 await check('Pending physical OFF prevents automatic power learning; no new nominal value',async()=>{
  const h=await fixture(2),a=h.app;await cycle(h);H.canBegin(a,1);assert.equal(H.unit(a,1).learningWaitReason,'HVAC-uitschakeling nog niet bevestigd');assert.equal(H.runtime(a).observation,null);
 });
 await check('Retry counters and timestamps stay in RAM; output receipts are not persisted again for the retry',async()=>{
  const h=await fixture(),a=h.app;await cycle(h);const before=JSON.stringify(a.homey.settings.get('_hvacPermanent'));
  const outputAt=H.unit(a,0).outputAt;at(h);input(a,0,'heat');await cycle(h);
  assert.equal(F.receipt(a,0).retries,1);assert.equal(H.unit(a,0).outputAt,outputAt);
  assert.equal(JSON.stringify(a.homey.settings.get('_hvacPermanent')),before);
 });
 await check('Shared heat source reserves once during ignored OFF, without adding P1 watts',async()=>{
  const h=await fixture(2),a=h.app;const cfg=structuredClone(a.getSettings().hvacCoordination);cfg[1].SharedPowerEnabled=true;cfg[1].SharedPowerWith=1;a.setSetting('hvacCoordination',cfg);await cycle(h);
  const p=C.prepare(a,a.getSettings(),a.latestResult);assert.equal(p.reserved.size,1);assert.equal(p.totalReservedW,1200);assert.equal(p.sampleGridW,a.state.gridPowerW);
 });
 console.log(JSON.stringify({passed:passed.length,tests:passed},null,2));
}finally{Date.now=nativeNow;}})().catch(e=>{console.error(e.stack);process.exitCode=1});
