'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {setup,cycle,clock}=require('./hvac-coordination-1.2.15.test');
const H=require('../lib/hvac-permanent'),C=require('../lib/hvac-coordination');
const visual=fs.readFileSync('widgets/status/public/visual.html','utf8');
const mapping=visual.slice(visual.indexOf('let eArray=Array.isArray(data.evs)'),visual.indexOf('function importStatus(){'));
const map=data=>vm.runInNewContext('(function(){'+mapping+')()',{data,result:{},baseEvs:[],baseHvacs:[],num:(v,d)=>v==null?d:Number(v),uiText:x=>x});
const tests=[];
const check=async(name,fn)=>{try{await fn();tests.push({name,pass:true});}catch(e){tests.push({name,pass:false,error:e.message});}};
(async()=>{
 await check('Visual HVAC: heat feedback wins over OFF output',()=>assert.equal(map({hvacs:[{received:{mode:true},reportedMode:'heat',outputMode:'off',outputPowerOn:false}]}).mappedHvacs[0].mode,'heat'));
 await check('Visual HVAC: OFF feedback wins over heat output',()=>assert.equal(map({hvacs:[{received:{mode:true},reportedMode:'off',outputMode:'heat',outputPowerOn:true}]}).mappedHvacs[0].mode,'off'));
 await check('Visual EV: permission without measured charging is waiting',()=>assert.notEqual(map({evs:[{enabled:true,connected:true,outputAllowed:true,outputCurrentA:10,measuredPowerW:0,actualCurrentA:0,actualCurrentFresh:true}]}).mappedEvs[0].status,'laden'));
 await check('Visual EV: measured charging survives STOP output',()=>assert.equal(map({evs:[{enabled:true,connected:true,outputAllowed:false,outputCurrentA:0,measuredPowerW:2300,actualCurrentA:10,actualCurrentFresh:true}]}).mappedEvs[0].status,'laden'));
 await check('HVAC: ignored OFF retains power reservation before newer feedback',async()=>{
  const h=await setup(1),a=h.app;const now=clock.now();
  Object.assign(H.unit(a,0),{setpoint:23,mode:'heat',heat:1000,powerOff:true,outputAt:now});
  Object.assign(a,{lastPublishedHvacPower:false,lastPublishedHvacMode:'heat',lastPublishedHvacSetpoint:23});
  a.state.hvacRoomTemperatureC=18;a.state.hvacMode='heat';a.inputUpdatedAt.hvac.mode=now-1000;
  const p=C.prepare(a,a.getSettings(),a.latestResult,now);assert.equal(p.loads.length,1);
 });
 await check('HVAC: ignored OFF retries with identical refreshed feedback',async()=>{
  const h=await setup(1,{hvacOutdoorOffEnabled:true,hvacOutdoorOffBelowC:5}),a=h.app;
  Object.assign(H.unit(a,0),{setpoint:23,mode:'heat',heat:1000,powerOff:false});a.lastPublishedHvacPower=true;
  a.state.hvacOutdoorTemperatureC=0;a.inputSeen.hvac.outdoorTemperature=true;a.inputUpdatedAt.hvac.mode=clock.now();
  await cycle(h);const count=()=>h.events.filter(e=>e.kind==='power'&&e.state_value===0).length;assert.equal(count(),1);
  clock.set(clock.now()+311000);a.inputUpdatedAt.grid=clock.now();a.inputUpdatedAt.hvac.mode=clock.now();
  await cycle(h);assert.equal(count(),2);
 });
 console.log(JSON.stringify(tests,null,2));if(tests.some(t=>!t.pass))process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});
