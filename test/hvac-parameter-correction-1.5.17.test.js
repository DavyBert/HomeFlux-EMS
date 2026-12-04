'use strict';
const assert=require('node:assert/strict');
const {setup,cycle,clock}=require('./hvac-coordination-1.2.15.test');
const H=require('../lib/hvac-permanent');
const nativeNow=Date.now;
let checks=0;
function advance(h,ms=311000){
 clock.set(clock.now()+ms);
 h.app.inputUpdatedAt.grid=clock.now();h.app.inputUpdatedAt.pv=clock.now();
}
async function feedback(h,index,setpoint,mode){
 const hvac={kind:'hvac',id:String(index+1)};
 if(setpoint!==undefined)await h.cards.get('set_hvac_setpoint_for_configured').listener({hvac,setpoint});
 if(mode!==undefined)await h.cards.get('set_hvac_mode_for_configured').listener({hvac,mode});
}
async function fixture(direction='cool',options={}){
 const extra={...options};
 for(let i=0;i<10;i++){
  const stem='hvac'+(i?i+1:'');
  Object.assign(extra,{[stem+'Direction']:direction,[stem+'CheapTargetC']:17,
    [stem+'ComfortMinC']:10,[stem+'ComfortMaxC']:30});
 }
 const h=await setup(10,extra),a=h.app;
 for(let i=0;i<10;i++){
  const room=direction==='cool'?26:12;
  const r=i?a.getExtraHvac(i):null;
  if(r){r.state.roomTemperatureC=room;r.state.mode=direction;r.state.setpointC=17;r.lastPublishedMode=direction;r.lastPublishedSetpoint=17;r.lastPublishedPower=true;}
  else{a.state.hvacRoomTemperatureC=room;a.state.hvacMode=direction;a.state.hvacSetpointC=17;a.lastPublishedHvacMode=direction;a.lastPublishedHvacSetpoint=17;a.lastPublishedHvacPower=true;}
  Object.assign(H.unit(a,i),{setpoint:17,mode:direction,heat:1000,cool:1000,powerOff:false});
 }
 await cycle(h);h.events.length=0;advance(h);
 return h;
}
(async()=>{try{
 for(const direction of ['cool','heat']){
  for(const changed of ['setpoint','mode','both','none']){
   const h=await fixture(direction),a=h.app;
   let requests=0;a.requestContextEvaluate=()=>{requests++};
   for(let i=0;i<10;i++)await feedback(h,i,changed==='mode'||changed==='none'?17:21,changed==='setpoint'||changed==='none'?direction:direction==='cool'?'heat':'cool');
   assert.equal(h.events.length,0);assert.equal(requests,0,'feedback must not request a control pass');
   const timers=h.timers.length;
   await cycle(h);
   for(let i=1;i<=10;i++){
    const events=h.events.filter(e=>e.instance===i);
    assert.equal(events.filter(e=>e.kind==='setpoint').length,changed==='setpoint'||changed==='both'?1:0,JSON.stringify({direction,changed,i,events}));
    assert.equal(events.filter(e=>e.kind==='mode').length,changed==='mode'||changed==='both'?1:0);
    if(changed==='both')assert.deepEqual(events.map(e=>e.kind),['mode','setpoint']);
   }
   const count=h.events.length;
   for(let n=0;n<10;n++){advance(h,100);await cycle(h);}
   assert.equal(h.events.length,count,'delayed unchanged feedback must not spam');
   assert.equal(h.timers.length,timers);
   assert.deepEqual(h.errors,[]);checks+=10;
  }
 }
 for(const config of [{hvacPermanentEnabled:false,hvacUsePvSurplus:false},
   {hvacPermanentEnabled:false,hvacUsePvSurplus:true},
   {hvacAutomaticControlEnabled:false}]){
  const h=await fixture('cool',config),a=h.app;
  // Settings are per instance; apply the same external-control scenario to all.
  for(let i=0;i<10;i++){
   for(const [key,value]of Object.entries(config))a.setSetting('hvac'+(i?i+1:'')+key.slice(4),value);
   await feedback(h,i,21,'heat');
  }
  h.events.length=0;await cycle(h);
  assert.equal(h.events.filter(e=>e.kind==='mode'||e.kind==='setpoint').length,0);
  checks+=10;
 }
 const separate=await fixture();
 for(let i=0;i<10;i++)await feedback(separate,i,i%2?17:21,i%2?'heat':'cool');
 await cycle(separate);
 assert.deepEqual(separate.events.filter(e=>e.kind==='setpoint').map(e=>e.instance),[1,3,5,7,9]);
 assert.deepEqual(separate.events.filter(e=>e.kind==='mode').map(e=>e.instance),[2,4,6,8,10]);checks+=10;
 const missing=await fixture();
 for(let i=0;i<10;i++){
  const a=missing.app,r=i?a.getExtraHvac(i):null;
  if(r){r.seen.mode=false;r.seen.setpoint=false;}else{a.inputSeen.hvac.mode=false;a.inputSeen.hvac.setpoint=false;}
 }
 await cycle(missing);assert.equal(missing.events.length,0);checks+=10;

 const solar=await fixture();
 for(let i=0;i<10;i++){
  const stem='hvac'+(i?i+1:'');
  solar.app.setSetting(stem+'PermanentEnabled',false);
  solar.app.setSetting(stem+'UsePvSurplus',true);
  solar.app.setSetting(stem+'ComfortMaxC',17);
  await feedback(solar,i,21,'heat');
 }
 solar.app.state.gridPowerW=-25000;solar.app.state.pvPowerW=26000;
 await cycle(solar);
 assert.equal(solar.events.filter(e=>e.kind==='setpoint').length,10,JSON.stringify(solar.events));checks+=10;
 const restart=await fixture();
 for(let i=0;i<10;i++)await feedback(restart,i,21,'off');
 await cycle(restart);
 for(let i=1;i<=10;i++)assert.deepEqual(restart.events.filter(e=>e.instance===i).map(e=>e.kind),['power','mode','setpoint']);
 checks+=10;
 const off=await fixture();
 for(let i=0;i<10;i++){
  const stem='hvac'+(i?i+1:'');
  off.app.setSetting(stem+'OutdoorOffEnabled',true);
  off.app.setSetting(stem+'OutdoorOffBelowC',5);
  await feedback(off,i,21,'heat');
 }
 off.app.state.hvacOutdoorTemperatureC=0;off.app.inputSeen.hvac.outdoorTemperature=true;
 await cycle(off);
 assert.equal(off.events.filter(e=>e.kind==='mode'||e.kind==='setpoint').length,0);
 assert.equal(off.events.filter(e=>e.kind==='power').length,10);checks+=10;
 const stale=await fixture();
 for(let i=0;i<10;i++)await feedback(stale,i,21,'heat');
 advance(stale,301000);
 await cycle(stale);assert.equal(stale.events.filter(e=>e.kind==='setpoint').length,10);
 assert.equal(stale.events.filter(e=>e.kind==='mode').length,10);checks+=10;
 const interval=await fixture();
 for(let i=0;i<10;i++){
  H.unit(interval.app,i).controlChangedAt=clock.now();
  await feedback(interval,i,21,'heat');
 }
 advance(interval,15000);await cycle(interval);assert.equal(interval.events.length,0);checks+=10;
 advance(interval,296000);
 for(let i=0;i<10;i++)await feedback(interval,i,21,'heat');
 await cycle(interval);assert.equal(interval.events.filter(e=>e.kind==='setpoint').length,10);checks+=10;
 const acknowledged=await fixture();
 for(let i=0;i<10;i++)await feedback(acknowledged,i,21,'heat');
 await cycle(acknowledged);advance(acknowledged,1000);
 for(let i=0;i<10;i++)await feedback(acknowledged,i,17,'cool');
 const sentCount=acknowledged.events.length;
 advance(acknowledged,311000);await cycle(acknowledged);assert.equal(acknowledged.events.length,sentCount);
 for(let i=0;i<10;i++)await feedback(acknowledged,i,21,'heat');
 await cycle(acknowledged);assert.equal(acknowledged.events.length,sentCount+20);checks+=10;

 const bounded=await fixture();
 for(let n=0;n<8;n++){
  for(let i=0;i<10;i++)await feedback(bounded,i,21,'heat');
  await cycle(bounded);advance(bounded);
 }
 assert.equal(bounded.events.filter(e=>e.kind==='setpoint').length,40);
 assert.equal(bounded.events.filter(e=>e.kind==='mode').length,40);checks+=10;
 const generic=await fixture();
 let genericRequests=0;generic.app.requestContextEvaluate=()=>{genericRequests++};
 generic.app.setInput({hvac:{mode:'heat',setpointC:21}});
 assert.equal(genericRequests,0);assert.equal(generic.events.length,0);checks++;
 const invalid=await fixture();
 for(let i=0;i<10;i++){
  const r=i?invalid.app.getExtraHvac(i):null;
  if(r){r.state.mode='invalid';r.state.setpointC=0;r.updatedAt.mode=clock.now();r.updatedAt.setpoint=clock.now();}
  else{invalid.app.state.hvacMode='invalid';invalid.app.state.hvacSetpointC=0;invalid.app.inputUpdatedAt.hvac.mode=clock.now();invalid.app.inputUpdatedAt.hvac.setpoint=clock.now();}
 }
 await cycle(invalid);assert.equal(invalid.events.length,0);checks+=10;
 console.log(JSON.stringify({instanceChecks:checks,instances:10,feedbackSchedulesControl:false,delayedFeedbackSpam:false}));
}finally{Date.now=nativeNow;}})().catch(e=>{console.error(e.stack);process.exitCode=1});
