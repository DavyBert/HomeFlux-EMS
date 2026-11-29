'use strict';
const path = require('node:path');
const root = path.resolve(process.argv[2]);
const {DEFAULTS} = require(root+'/test/startup-harness');
(async()=>{
  const settings={...DEFAULTS,settingsSchemaVersion:71,contractType:'dynamic_quarter',
    evCount:4,controlEnabled:false};
  for(let i=1;i<=4;i++){
    const p=i===1?'ev':'ev'+i;
    settings[p+'Enabled']=true;settings[p+'SocEnabled']=false;
    settings[p+'Mode']='smart';settings[p+'ControlType']='current';
    settings[p+'DynamicNormalEnabled']=false;
  }
  const {setup}=require(root+'/test/pv-source-harness');
  const h=await setup(root,settings,Date.now(),0),a=h.app;
  const now=Date.now();
  Object.assign(a.state,{gridPowerW:-2000,pvPowerW:0,lastTotalCommandW:0});
  a.inputSeen.grid=true;a.inputSeen.pv=true;a.inputUpdatedAt.grid=now;a.inputUpdatedAt.pv=now;
  for(let i=0;i<4;i++)a.updateEvStatusInput(i,true,0,now);
  const result={tariff:{kind:'dynamic',className:'normal',price:.3},pvChargeW:0,gridChargeAssistW:0};
  const run=()=>a.calculateEvPortfolioDecisions(result,0,0,settings);
  a.getRuntimeSettings = stored => stored; // Prepared context, as used by the EV allocator.
  for(let i=0;i<20;i++)run();
  let reads=0,writes=0;const get=a.homey.settings.get,set=a.homey.settings.set;
  a.homey.settings.get=(...args)=>{reads++;return get(...args)};
  a.homey.settings.set=(...args)=>{writes++;return set(...args)};
  const timers=h.timers.length,cpu=process.cpuUsage();
  for(let i=0;i<100;i++){a.state.gridPowerW=-2000-(i%100);run();}
  const used=process.cpuUsage(cpu);
  console.log(JSON.stringify({version:require(root+'/package.json').version,node:process.version,
    iterations:100,evs:4,cpuMs:(used.user+used.system)/1000,settingsReads:reads,
    settingsWrites:writes,extraTimers:h.timers.length-timers}));
})().catch(e=>{console.error(e);process.exitCode=1});
