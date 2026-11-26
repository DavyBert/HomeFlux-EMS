'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),{boot,DEFAULTS}=require('./startup-harness');
const H=require('../lib/hvac-permanent'),L=require('../lib/hvac-learning'),C=require('../lib/hvac-coordination'),P=require('../lib/hvac-power-config');
let now=Date.UTC(2026,10,26,12),original=Date.now;Date.now=()=>now;
const cases=[];async function check(name,fn){await fn();cases.push(name);console.log('PASS',name);}
async function setup(extra={}){
 const values={...DEFAULTS,settingsSchemaVersion:71,hvacCount:3,evCount:1,batteryCount:4,controlEnabled:false,peakShaveEnabled:false,...extra};
 for(let i=0;i<3;i++)for(const [k,v]of Object.entries({Enabled:true,AutomaticControlEnabled:true,PermanentEnabled:true,TariffEnabled:true,Direction:'heat',AllowSetpointControl:true,AllowModeControl:true,AllowPowerControl:true,CheapTargetC:23,NormalTargetC:21,ExpensiveTargetC:19,ComfortMinC:20,ComfortMaxC:24,ControlIntervalMinutes:5}))if(!(('hvac'+(i?i+1:'')+k)in extra))values['hvac'+(i?i+1:'')+k]=v;
 const h=await boot(new Map(Object.entries(values))),a=h.app;assert.deepEqual(h.errors,[]);a.requestContextEvaluate=()=>{};a.requestEvaluate=()=>{};
 Object.assign(a.state,{gridPowerW:400,pvPowerW:0,lastTotalCommandW:0,hvacRoomTemperatureC:21,hvacSetpointC:20,hvacMode:'heat',evConnected:false});
 Object.assign(a.inputSeen,{grid:true,pv:true});Object.assign(a.inputSeen.hvac,{roomTemperature:true,setpoint:true,mode:true});a.inputSeen.ev.connected=true;a.inputUpdatedAt.grid=now;a.inputUpdatedAt.pv=now;
 a.lastPublishedHvacSetpoint=20;a.lastPublishedHvacMode='heat';
 for(let i=1;i<3;i++){const r=a.getExtraHvac(i);Object.assign(r.state,{roomTemperatureC:21,setpointC:20,mode:'heat'});Object.assign(r.seen,{roomTemperature:true,setpoint:true,mode:true});r.lastPublishedSetpoint=20;r.lastPublishedMode='heat';}
 a.latestResult={tariff:{className:'cheap',id:'low',importPrice:.1}};h.events=[];
 for(const k of ['setpoint','power','mode'])h.cards.get(`hvac_${k}_updated_for_configured`).trigger=async(t,s)=>h.events.push({kind:k,instance:s.hvac,...t});
 a.publishEvPortfolio=async()=>({evDecisions:[],adjustedGridW:a.state.gridPowerW,totalActualEvPowerW:0,totalDesiredEvPowerW:0,evStartedThisCycle:false});
 H.runtime(a);return h;
}
const config=(heatW=1000,coolW=700)=>P.normalize({manual:true,units:Array.from({length:10},()=>({heatW,coolW}))});
const feed=(a,load=400,pv=0,battery=0)=>{Object.assign(a.state,{gridPowerW:load-pv-battery,pvPowerW:pv,lastTotalCommandW:battery});a.inputUpdatedAt.grid=now;a.inputUpdatedAt.pv=now;L.batteryFeedback(a,battery,now);H.observe(a,now);};
function reference(a){L.prepare(a,0,now);for(let j=0;j<5;j++){now+=10000;feed(a);}}
function observe(a,seconds=120,load=1400){for(let j=0;j<seconds/10;j++){now+=10000;feed(a,load);}H.slowTick(a,now);}
async function main(){
 await check('Upgrade defaults OFF; no migration/config writes; RAM cache shape preserved',async()=>{
  const h=await setup(),a=h.app;assert.equal(P.manual(a),false);assert(!h.store.has(P.KEY));assert(!Object.hasOwn(a.getSettings(),P.KEY));assert(!Object.hasOwn(DEFAULTS,P.KEY));const cache=a.settingsCache;const count=h.timers.length;const learned={heat:910,cool:700,heatEvidence:[{power:910,at:now,startAt:now-10000}]};Object.assign(H.unit(a,0),learned);
  const before=new Map(h.store);a.setSetting(P.KEY,config());assert.equal(a.settingsCache,cache);assert.equal(h.timers.length,count);for(const [key,value]of before)if(key!=='_hvacPermanent')assert.deepEqual(h.store.get(key),value,key);assert.equal(H.unit(a,0).heat,910);assert.deepEqual(H.unit(a,0).heatEvidence,learned.heatEvidence);
 });
 await check('Multiple nominal powers drive full shared HVAC budget with existing 20% margin',async()=>{
  const h=await setup({hvacExtraGridBudgetEnabled:true,hvacExtraGridBudgetW:2500}),a=h.app;a.setSetting(P.KEY,config());
  await a.publishFlexibleLoads(a.latestResult,0,0);assert.equal(h.events.filter(e=>e.kind==='setpoint').length,2);assert.equal(H.runtime(a).budgetGuard.watts,2400);assert.equal(H.runtime(a).observation,null);
  assert.equal(H.status(a,0).powerSource,'manual');assert.equal(H.status(a,0).heatW,1000);assert.equal(C.trusted(a,0,'cool'),700);
 });
 await check('Invalid/missing powers never mean zero; diagnostics and admission name incomplete direction',async()=>{
  for(const invalid of [null,'',0,-1,NaN,Infinity,20001,12.5,true,'abc'])assert.equal(P.normalize({manual:true,units:[{heatW:invalid}]}).units[0].heatW,null);
  const h=await setup(),a=h.app;a.setSetting(P.KEY,config(null,700));const p=C.prepare(a,a.getSettings(),a.latestResult);assert.equal(C.estimate(a,p,0,'heat').watts,24000);assert.equal(C.trusted(a,0,'heat'),null);
  await a.publishFlexibleLoads(a.latestResult,0,0);assert.equal(h.events.filter(e=>e.kind==='setpoint').length,0);assert.match(H.status(a,0).heatReason,/ontbreekt/);assert.equal(H.status(a,0).coolW,700);
 });
 await check('Switching during automatic/manual probe cancels only HVAC and preserves restoration plus EV state',async()=>{
  const h=await setup(),a=h.app;reference(a);H.begin(a,0,{direction:'heat',manualLearning:true,manualOriginalTarget:20},now);assert(H.runtime(a).observation);H.runtime(a).manualQueue=[{index:0}];
  const ev=a.evSessionDetection,evJson=JSON.stringify(ev),timers=h.timers.length;Object.assign(H.unit(a,0),{heat:900,cool:600,setpoint:23,mode:'heat'});a.lastPublishedHvacSetpoint=23;a.setSetting(P.KEY,config());assert.equal(H.runtime(a).observation,null);assert.equal(H.unit(a,0).manualRestore,true);assert.equal(H.runtime(a).manualQueue.length,0);assert.equal(a.evSessionDetection,ev);assert.equal(JSON.stringify(ev),evJson);assert.equal(h.timers.length,timers);
  assert.throws(()=>C.manualRequest(a,0),/uitgeschakeld/);assert.throws(()=>H.recheck(a,0,'both'),/uitgeschakeld/);H.begin(a,0,{direction:'heat'},now);assert.equal(H.runtime(a).observation,null);
  await a.publishFlexibleLoads(a.latestResult,0,0);assert.equal(H.unit(a,0).manualProbe,false);assert.equal(a.lastPublishedHvacSetpoint,20);assert.equal(H.unit(a,0).heat,900);
  a.setSetting(P.KEY,{...config(),manual:false});assert.equal(C.trusted(a,0,'heat'),900);assert.equal(C.manualRequest(a,0).manualPending,true);assert.equal(H.status(a,0).powerSource,'learned');
 });
 await check('Restart restores manual grouped config and retains automatically learned powers',async()=>{
  const h=await setup(),a=h.app;Object.assign(H.unit(a,0),{heat:850,cool:620});H.persist(a);a.setSetting(P.KEY,config(1300,900));const r=await boot(new Map(h.store));assert.deepEqual(r.errors,[]);assert.equal(P.manual(r.app),true);assert.equal(C.trusted(r.app,0,'heat'),1300);assert.equal(H.unit(r.app,0).heat,850);r.app.setSetting(P.KEY,{...config(),manual:false});assert.equal(C.trusted(r.app,0,'heat'),850);
 });
 await check('Direct control learns first safe power after two minutes; independent starts refine three samples',async()=>{
  const h=await setup(),a=h.app;a.setSetting('evCount',0);const groups=structuredClone(a.getSettings().hvacCoordination);groups[0].DirectTariffEnabled=true;groups[0].DirectPvEnabled=true;a.setSetting('hvacCoordination',groups);
  for(let i=1;i<=3;i++){reference(a);H.begin(a,0,{direction:'heat'},now);assert(H.runtime(a).observation);observe(a,120,[1420,1380,1400][i-1]);assert.equal(H.unit(a,0).heat,i===1?1020:1000);assert.equal(H.unit(a,0).heatSamples,i);assert.equal(H.status(a,0).heatPhase,i===3?'reliable':'provisional');assert.equal(H.unit(a,0).cool,null);}
 });
 await check('Second shared HVAC starts without a separate measurement or resetting root observation; source counts once',async()=>{
  const h=await setup(),a=h.app;a.setSetting('evCount',0);const g=structuredClone(a.getSettings().hvacCoordination);g[1].SharedPowerEnabled=true;g[1].SharedPowerWith=1;a.setSetting('hvacCoordination',g);
  reference(a);H.begin(a,0,{direction:'heat'},now);const o=H.runtime(a).observation;assert(o);now+=40000;feed(a,1400);H.inputChanged(a,1,'mode','heat');H.inputChanged(a,1,'setpoint',23);H.inputChanged(a,1,'fan',3);
  H.beforePublish(a,1,{direction:'heat',setpointCommand:23,permanent:false},now);assert.equal(H.runtime(a).observation,o);assert.equal(o.invalidReason,undefined);H.begin(a,1,{direction:'heat'},now);assert.equal(H.runtime(a).observation,o);
  observe(a,120);assert.equal(H.unit(a,0).heat,1000);assert.equal(H.unit(a,1).heat,null);assert.equal(H.unit(a,0).heatSamples,1);
  a.setSetting(P.KEY,config());Object.assign(H.unit(a,0),{setpoint:23,mode:'heat'});Object.assign(H.unit(a,1),{setpoint:23,mode:'heat'});const p=C.prepare(a,a.getSettings(),a.latestResult);assert.equal(p.totalReservedW,1200);assert.equal(C.trusted(a,1,'heat'),1000);assert.throws(()=>C.manualRequest(a,1),/uitgeschakeld/);
 });

 await check('Actual coordinator admits shared secondary during source measurement without a learning hold',async()=>{
  const h=await setup({evCount:0,batteryCount:0,hvac3AutomaticControlEnabled:false}),a=h.app;a.boilerState.lastPublishedOutput=false;
  const g=structuredClone(a.getSettings().hvacCoordination);g[1].SharedPowerEnabled=true;g[1].SharedPowerWith=1;a.setSetting('hvacCoordination',g);
  Object.assign(H.unit(a,0),{heat:1000,heatPhase:'provisional',heatSamples:1,heatProvisionalActive:true});reference(a);H.begin(a,0,{direction:'heat'},now);const observation=H.runtime(a).observation;assert(observation);
  Object.assign(H.unit(a,0),{setpoint:23,mode:'heat'});a.lastPublishedHvacSetpoint=23;a.flexiblePriorityState.nextEvaluationAt=0;
  await a.publishFlexibleLoads(a.latestResult,0,0);assert(h.events.some(e=>e.instance===2&&e.kind==='setpoint'));assert.equal(H.runtime(a).observation,observation,JSON.stringify({events:h.events,unit:H.unit(a,0),decision:a.latestHvacDecision}));assert.equal(observation.invalidReason,undefined);assert.equal(H.runtime(a).budgetGuard.watts,1200);
 });
 await check('Independent HVAC interference rejected; clean partial window retained without counting twice',async()=>{
  for(const sec of [40,100]){const h=await setup(),a=h.app;a.setSetting('evCount',0);reference(a);H.begin(a,0,{direction:'heat'},now);for(let t=10;t<=sec;t+=10){now+=10000;feed(a,1400);}H.inputChanged(a,2,'fan',3);const interruptedAt=H.runtime(a).observation.interruptedAt;now+=10000;feed(a,9400);H.inputChanged(a,2,'mode','cool');assert.equal(H.runtime(a).observation.interruptedAt,interruptedAt);H.slowTick(a,now);assert.equal(H.runtime(a).observation,null);assert.equal(H.unit(a,0).heatSamples||0,sec===100?1:0);if(sec===100){H.slowTick(a,now);assert.equal(H.unit(a,0).heatSamples,1);}}
 });
 await check('Shared source already demanding before root start cannot become a false full-power estimate',async()=>{
  const h=await setup(),a=h.app;const g=structuredClone(a.getSettings().hvacCoordination);g[1].SharedPowerEnabled=true;g[1].SharedPowerWith=1;a.setSetting('hvacCoordination',g);Object.assign(H.unit(a,1),{setpoint:24,mode:'heat'});reference(a);H.begin(a,0,{direction:'heat'},now);assert.equal(H.runtime(a).observation,null);assert.equal(H.status(a,0).heatReason,L.reasons.step);
 });
 fs.writeFileSync('validation/hvac-power-1.5.13.json',JSON.stringify({passed:cases.length,cases},null,2));
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>Date.now=original);
