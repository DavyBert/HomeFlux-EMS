'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{JSDOM}=require('jsdom');
const D=require('../lib/widget-device-status'),api=require('../widgets/status/api');
const originalNow=Date.now;let now=1800000000000;Date.now=()=>now;
const outer=fs.readFileSync('widgets/status/public/index.html','utf8');
const inner=fs.readFileSync('widgets/status/public/visual.html','utf8');
const dom=new JSDOM('<div></div>'),ctx=vm.createContext({document:dom.window.document,Date,console});
vm.runInContext([...outer.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n'),ctx);
let checks=0;const assertCheck=(name,fn)=>{fn();checks++;console.log('PASS',name)};
(async()=>{try{
 const on={enabled:true,connected:true,controlType:'current',actualCurrentFresh:true,actualCurrentA:10,measuredPowerW:2300,outputAllowed:true,outputCurrentA:10,source:'pv'};
 assertCheck('EV measured-only activity, source colors and simultaneous guard/stop states',()=>{
  assert(D.ev(on).active);assert(D.ev(on).pv);assert(D.ev({...on,actualCurrentA:0,measuredPowerW:0}).pendingStart);
  assert(!D.ev({...on,actualCurrentA:0,measuredPowerW:0}).active);
  assert(D.ev({...on,outputAllowed:false,outputCurrentA:0}).pendingStop);
  assert(!D.ev({...on,outputAllowed:false,outputCurrentA:0}).pv);
  assert(D.ev({...on,outputCurrentA:6}).pendingCurrent);assert(D.ev({...on,phaseLimited:true}).pv);assert(D.ev({...on,phaseLimited:true}).limited);
  assert.equal(D.ev({...on,source:'pv_tariff'}).energy,'mixed');assert.equal(D.ev({...on,source:'tariff'}).energy,'grid');
  assert(!D.ev({...on,actualCurrentFresh:false}).active);assert(!D.ev({...on,connected:false}).active);
  assert(D.ev({...on,controlType:'mode',actualCurrentA:0,actualCurrentFresh:false}).active);
 });
 const hvac={enabled:true,automaticControlEnabled:true,permanentControlEnabled:true,permanent:true,received:{mode:true,setpoint:true},reportedMode:'heat',actualMode:'heat',actualPowerOn:true,roomTemperatureC:18,desiredSetpointC:23,outputSetpointC:23,setpointC:23,energySource:'pv',outputPowerOn:true,reason:'PV-overschot',learning:{}};
 assertCheck('HVAC feedback, PV+permanent, target reached and waiting use the same predicates',()=>{
  assert(D.hvac(hvac).pv);assert(D.hvac(hvac).active);assert(!D.hvac({...hvac,roomTemperatureC:23}).demand);
  for(const patch of [{energySource:'tariff'},{waiting:true},{powerCommandPending:true},{actualMode:'off'},{automaticControlEnabled:false}])assert(!D.hvac({...hvac,...patch}).pv,JSON.stringify(patch));
 });
 for(const language of ['nl','en','de','fr','es']){
  const locale=require('../locales/'+language+'.json'),Homey={__:key=>key.split('.').reduce((v,k)=>v?.[k],locale)??key};
  assertCheck(language+': classic explanations shared with Visual details, commands distinguished',()=>{
   const e={...on,presentation:D.ev(on),name:'EV <script>',mode:'smart',received:{connected:true},session:{state:'charging'},reason:'Laden op PV',nextOutputReason:'Laden op PV',centralPlan:{type:'soc',value:80,time:'17:00',guaranteed:true},planningTargetSoc:80};
   const h={...hvac,presentation:D.hvac(hvac)};const out=ctx.widgetDeviceDetails({hvacs:[h],evs:[e],tariff:{label:'Test'}},Homey);
   assert.equal(out.evs[0].widgetStateText,ctx.evState(e,Homey));assert.equal(out.hvacs[0].widgetStateText,ctx.hvacState(h,Homey));
   for(const method of ['evPlanningTargetText','evNextDecisionText','evSessionText','evBatteryCoordinationText']){
    const text=ctx[method](e,Homey);if(text)assert(out.evs[0].widgetDetails.includes(text),method);
   }
   assert(out.hvacs[0].widgetDetails.some(t=>t.startsWith(locale.widget.status.deviceDetail.permanent+': ')));
   assert(!out.evs[0].widgetDetails.some(t=>t.includes('widget.status.deviceDetail')));
   const waiting={...e,actualCurrentA:0,measuredPowerW:0,session:{state:'charging'},presentation:D.ev({...e,actualCurrentA:0,measuredPowerW:0})};
   assert.notEqual(ctx.evState(waiting,Homey),ctx.evState(e,Homey));
  });
 }
 // Live cache test: same engine objects, no feedback/timestamp revision in key.
 const input={mode:'heat',roomTemperatureC:18,seen:{mode:true,roomTemperature:true},updatedAt:{mode:now}},evInput={connected:true,chargeCurrentA:10,seen:{connected:true,chargeCurrent:true},updatedAt:{chargeCurrent:now}};
 let builds=0,reads=0;const app={settingsCache:{hvacCount:1,evCount:1},inputSeen:{},inputUpdatedAt:{},latestHvacDecision:{energySource:'pv',desiredSetpointC:23},latestEvDecision:{source:'pv'},
  lastPublishedHvacPower:true,lastPublishedHvacMode:'heat',lastPublishedHvacSetpoint:23,lastPublishedEvAllowed:true,lastPublishedEvCurrentA:10,
  getHvacInputSnapshot:()=>input,getEvInputSnapshot:()=>evInput,getEvSessionDetectionRuntime:()=>({state:'charging'}),
  getGridFreshness:()=>({fresh:true}),getSettings(){reads++;return this.settingsCache},getPublicStatus(){builds++;return {hvacs:[hvac],evs:[on]}}};
 const get=()=>api.getStatus({homey:{app}});
 await get();assert.equal(builds,1);for(let i=0;i<20;i++){input.updatedAt.mode=++now;evInput.updatedAt.chargeCurrent=now;input.roomTemperatureC=18+i*.1;evInput.chargeCurrentA=10+i*.01;await get()}
 assert.equal(builds,1,'telemetry and identical renewed feedback keep cache');
 input.mode='cool';await get();assert.equal(builds,2,'HVAC mode invalidates immediately');
 await Promise.all(Array.from({length:10},get));assert.equal(builds,2,'shared snapshot for ten clients');
 app.latestHvacDecision.energySource='tariff';await get();assert.equal(builds,3);
 app.latestEvDecision.phaseLimited=true;await get();assert.equal(builds,4);
 evInput.chargeCurrentA=0;await get();assert.equal(builds,5,'actual EV stop invalidates');
 app.latestEvDecision.reason='PV 123 W';await get();const n=builds;app.latestEvDecision.reason='PV 321 W';await get();assert.equal(builds,n,'numeric reason telemetry respects TTL');
 now+=10001;input.updatedAt.mode=now;evInput.updatedAt.chargeCurrent=now;await get();assert.equal(builds,n+1,'normal telemetry refreshes at TTL');
 assert.equal(reads,builds,'no settings reads on cache hits');checks++;
 console.log('PASS meaningful cache transitions, numeric telemetry, identical feedback, ten simultaneous clients, TTL and no settings reads on hits');
 console.log(JSON.stringify({passed:checks}));
}finally{Date.now=originalNow;dom.window.close()}})().catch(e=>{console.error(e.stack);process.exitCode=1});
