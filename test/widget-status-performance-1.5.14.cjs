'use strict';
// Separate-process benchmark shared unchanged between 1.5.13 and 1.5.14.
const path=require('path'),assert=require('assert/strict');
const root=path.resolve(process.argv[2]),clients=Number(process.argv[3]||0),periods=120;
const {setup,installVirtualClearTimeout}=require(path.join(root,'test/pv-source-harness'));
const api=require(path.join(root,'widgets/status/api'));
const restore=installVirtualClearTimeout(),originalNow=Date.now;
(async()=>{try{
 const extra={evCount:4,hvacCount:4};for(let i=0;i<4;i++){const hv='hvac'+(i?i+1:''),ev='ev'+(i?i+1:'');extra[hv+'Enabled']=true;extra[hv+'AutomaticControlEnabled']=false;extra[ev+'Enabled']=true;extra[ev+'ControlType']='current'}
 const h=await setup(root,extra),a=h.app;await h.start();await h.flush();
 // All clients poll the same central endpoint, mixed classic/Visual Look.
 let settings=0,publicStatus=0,requests=0;
 const settingsFn=a.getSettings.bind(a),statusFn=a.getPublicStatus.bind(a);
 a.getSettings=(...x)=>{settings++;return settingsFn(...x)};a.getPublicStatus=(...x)=>{publicStatus++;return statusFn(...x)};
 global.gc?.();const before=process.memoryUsage(),cpu=process.cpuUsage(),start=h.now(),timers=h.timers.length,commands=h.flexible.length;
 for(let p=0;p<periods;p++){
  h.setNow(start+p*10000);a.inputUpdatedAt.grid=h.now();a.inputUpdatedAt.pv=h.now();a.state.gridPowerW=500+p%7;
  for(let i=0;i<4;i++){
   // Identical fresh reports have no changed-control side effects.
   const r=i?a.getExtraHvac(i):null;
   if(i){r.state.mode='off';r.seen.mode=true;r.updatedAt.mode=h.now()}
   else {a.state.hvacMode='off';a.inputSeen.hvac.mode=true;a.inputUpdatedAt.hvac.mode=h.now()}
   if(a.hvacPowerFeedback)require(path.join(root,'lib/hvac-feedback')).receive(a,i,h.now());
  }
  if(clients)await Promise.all(Array.from({length:clients},(_,i)=>{requests++;return api.getStatus({homey:{app:a},query:i%2?{}:{visualSavings:'1'}})}));
 }
 const used=process.cpuUsage(cpu);global.gc?.();const after=process.memoryUsage();
 assert.equal(publicStatus,clients?periods:0);assert.equal(h.flexible.length,commands);assert.equal(h.timers.length,timers);assert.deepEqual(h.errors,[]);
 console.log(JSON.stringify({version:require(path.join(root,'package.json')).version,clients,periods,requests,getSettings:settings,getPublicStatus:publicStatus,centralBuilds:publicStatus,cacheHits:requests-publicStatus,cacheMisses:publicStatus,newHvacEvCommands:h.flexible.length-commands,newTimers:h.timers.length-timers,cpuMs:(used.user+used.system)/1000,heapDeltaBytes:after.heapUsed-before.heapUsed,rssDeltaBytes:after.rss-before.rss}));
}finally{restore();Date.now=originalNow;}})().catch(e=>{console.error(e.stack);process.exitCode=1});
