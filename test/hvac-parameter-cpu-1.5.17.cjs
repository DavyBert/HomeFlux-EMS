'use strict';
const path=require('node:path');
const root=path.resolve(process.argv[2]);
const {setup,cycle,clock}=require(root+'/test/hvac-coordination-1.2.15.test');
const H=require(root+'/lib/hvac-permanent');
(async()=>{
 const h=await setup(10),a=h.app;
 for(let i=0;i<10;i++){
  const r=i?a.getExtraHvac(i):null;
  if(r){r.state.setpointC=23;r.lastPublishedSetpoint=23;}
  else{a.state.hvacSetpointC=23;a.lastPublishedHvacSetpoint=23;}
  Object.assign(H.unit(a,i),{heat:1000,mode:'heat',setpoint:23});
 }
 for(let i=0;i<5;i++)await cycle(h);
 let reads=0,writes=0,settingsCalls=0;
 const get=a.homey.settings.get,set=a.homey.settings.set,settings=a.getSettings.bind(a);
 a.homey.settings.get=(...args)=>{reads++;return get(...args)};
 a.homey.settings.set=(...args)=>{writes++;return set(...args)};
 a.getSettings=(...args)=>{settingsCalls++;return settings(...args)};
 const timers=h.timers.length,events=h.events.length,cpu=process.cpuUsage();
 for(let i=0;i<100;i++){a.state.gridPowerW=400+i%10;await cycle(h);}
 const used=process.cpuUsage(cpu);
 console.log(JSON.stringify({version:require(root+'/package.json').version,node:process.version,
  instances:10,cycles:100,cpuMs:(used.user+used.system)/1000,persistentReads:reads,
  persistentWrites:writes,settingsCalls,extraTimers:h.timers.length-timers,
  commands:h.events.length-events}));
})().catch(e=>{console.error(e.stack);process.exitCode=1});
