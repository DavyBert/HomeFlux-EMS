'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const E=require('../lib/ems-engine'),P=require('../lib/dynamic-import-policy'),{BatteryNightPlanner}=require('../lib/battery-night-planner');
const {settings,state,at}=require('./dynamic-import-avoidance-1.5.14.test');
const {boot,DEFAULTS}=require('./startup-harness');
const root=path.resolve(__dirname,'..'),base=process.env.HOMEFLUX_IMPORT_BASELINE;
const B=base?require(path.join(base,'lib/ems-engine')):null;
const nativeNow=Date.now,results=[];let comparisons=0;
function check(name,run){run();results.push(name)}
const snapshot=r=>{const v=structuredClone(r);delete v.dynamicImportAvoidanceActive;return v};
const time=category=>new Date(category==='cheap'?'2026-11-27T00:00:00Z':category==='expensive'?'2026-11-27T23:00:00Z':at);
function input(type,category,forecast=1,extra={}){
 const date=time(category),s=settings(type,{dynamicChargeDeferral:{active:true,originalTargetSoc:90,preloadTargetSoc:70,deadlineAt:date.getTime()+3600000*8},
  peakReserveTargetSoc:80,peakReserveMonth11:true,peakReserveNightEnabled:true,sunChanceReserveEnabled:true,
  sunChanceDynamicNormalEnabled:true,sunChanceDynamicExpensiveEnabled:true,sunChanceBand1MinSoc:85,
  lowForecastDynamicNormalEnabled:true,lowForecastDynamicExpensiveEnabled:true,
  lowForecastDynamicNormalDischargeToTarget:true,lowForecastDynamicExpensiveDischargeToTarget:true,
  batterySaveDischargeAboveSoc:100,nightHysteresisEnabled:true,...extra});
 const st=state({forecastDailyMaxKwh:forecast,forecastTomorrowKwh:forecast,forecastRemainingKwh:forecast,
  sunChanceForecasts:{'2026-11-28':5,'2026-11-27':5}});
 return {s,st,date};
}
(async()=>{try{
 check('Normal and peak, hour and quarter, high/low PV, monthly/sun/deferral reserves and obsolete large-battery values',()=>{
  for(const type of ['dynamic_hour','dynamic_quarter'])for(const category of ['normal','expensive'])for(const forecast of [1,40])for(const large of [false,true])for(const on of [false,true]){
   const {s,st,date}=input(type,category,forecast,{dynamicUseBatteryNormalHours:large,dynamicNormalAvoidGridImport:on,dynamicExpensiveAvoidGridImport:on});
   const r=E.evaluate(st,s,date);
   if(on){assert.equal(r.baseMode,'avoid_import');assert.equal(r.totalCommandW,1500);assert.equal(r.ordinaryDischargeFloorSoc,20);assert(!r.lowForecastBatterySaveActive);assert(!r.highForecastBatterySaveActive);assert(!r.nightChargeHold);assert(!r.sunChanceReserve.active);assert(!r.peakReserveProtected);assert(!r.safetySocRecoveryActive);}
   else if(B)assert.deepEqual(snapshot(r),B.evaluate(st,s,date));comparisons++;
  }
 });
 check('50% battery, actual 70% night goal, active 70% deferral reserve, 1500 W import',()=>{
  for(const type of ['dynamic_hour','dynamic_quarter']){const {s,st,date}=input(type,'normal',1,{dynamicNormalAvoidGridImport:true});const r=E.evaluate(st,s,date);assert.equal(r.planningChargeTargetSoc,70);assert.equal(r.totalCommandW,1500);assert.equal(r.ordinaryDischargeFloorSoc,20);comparisons++;}
 });
 check('An earlier reached night target cannot hold discharge while import avoidance is enabled',()=>{
  for(const type of ['dynamic_hour','dynamic_quarter']){const {s,st,date}=input(type,'normal',1,{dynamicNormalAvoidGridImport:true});
   const curve={intervals:[{startAt:date.getTime()-3600000,endAt:date.getTime()+3600000,price:.3,className:'normal'}]};
   s.batteryNightPlan=new BatteryNightPlanner().evaluate({curve,now:date.getTime(),startAt:date.getTime()-3600000,deadlineAt:date.getTime()+3600000,needKwh:2,targetSoc:70,powerW:3000,cheapHours:1,expensiveHours:1,normalEnabled:true,normalMaxSoc:90});
   st.chargeRestartState={phase:'night',planned:{target:70,reached:true},normal:{target:70,reached:true}};
   const r=E.evaluate(st,s,date);assert.equal(r.baseMode,'avoid_import');assert.equal(r.totalCommandW,1500);assert.equal(r.nightChargeHold,false);comparisons++;}
 });
 check('Safety SoC, PV capture, power limit, EV discharge protection and deliberate manual modes retain priority',()=>{
  for(const type of ['dynamic_hour','dynamic_quarter'])for(const category of ['normal','expensive']){
   const {s,st,date}=input(type,category,1,{dynamicNormalAvoidGridImport:true,dynamicExpensiveAvoidGridImport:true});
   let r=E.evaluate({...st,batterySoc:[20]},s,date);assert.equal(r.totalCommandW,0);assert.equal(r.ordinaryDischargeFloorSoc,20);
   r=E.evaluate({...st,batterySoc:[19]},s,date);assert(r.safetySocRecoveryActive);assert.equal(r.baseMode,'charge');assert(r.totalCommandW<0);
   r=E.evaluate({...st,gridPowerW:-1200,pvPowerW:2000},s,date);assert.equal(r.totalCommandW,-1200);
   r=E.evaluate(st,{...s,maxTotalDischargeW:1000,maxDischargePerBatteryW:1000},date);assert.equal(r.totalCommandW,1000);
   r=E.evaluate({...st,batteryDischargeBlockedByEv:true},s,date);assert.equal(r.totalCommandW,0);assert(r.batteryDischargeBlockedByEv);
   r=E.evaluate(st,{...s,forcedMode:'standby'},date);assert.equal(r.baseMode,'standby');assert.equal(r.totalCommandW,0);
   r=E.evaluate(st,{...s,forcedMode:'manual_charge'},date);assert.equal(r.baseMode,'manual_charge');assert(r.totalCommandW<0);
   r=E.evaluate(st,{...s,dynamicPriceDataReady:false},date);assert.equal(r.baseMode,'solar_capture');assert.equal(r.totalCommandW,0);comparisons+=8;
  }
 });
 check('Cheap-period battery mode/commands are unchanged with both options on; fixed/TOU complete results remain identical',()=>{
  for(const type of ['dynamic_hour','dynamic_quarter']){const {s,st,date}=input(type,'cheap',1);const old=E.evaluate(st,s,date),r=E.evaluate(st,{...s,dynamicNormalAvoidGridImport:true,dynamicExpensiveAvoidGridImport:true},date);assert.deepEqual(r,old);comparisons++;}
  if(B)for(const contractType of ['fixed','tou'])for(const flag of [false,true])for(const forecast of [0,20])for(const soc of [15,20,50,95]){
   const s=settings('dynamic_hour',{contractType,dynamicNormalAvoidGridImport:flag,dynamicExpensiveAvoidGridImport:flag});const st=state({batterySoc:[soc],forecastDailyMaxKwh:forecast});assert.deepEqual(snapshot(E.evaluate(st,s,at)),B.evaluate(st,s,at));comparisons++;
  }
 });
 check('Setting either option independently and changing categories applies only to the selected category',()=>{
  for(const type of ['dynamic_hour','dynamic_quarter'])for(const normal of [false,true])for(const expensive of [false,true])for(const category of ['cheap','normal','expensive']){
   const {s,st,date}=input(type,category,1,{dynamicNormalAvoidGridImport:normal,dynamicExpensiveAvoidGridImport:expensive});const r=E.evaluate(st,s,date);
   assert.equal(Boolean(r.dynamicImportAvoidanceActive),category==='normal'?normal:category==='expensive'?expensive:false);comparisons++;
  }
 });
 check('Maximum strategy and night plans exclude blocked public categories without mutating the shared price curve',()=>{
  for(const type of ['dynamic_hour','dynamic_quarter'])for(const normal of [false,true])for(const expensive of [false,true]){
   const {s,st,date}=input(type,'normal',1,{dynamicNormalAvoidGridImport:normal,dynamicExpensiveAvoidGridImport:expensive});
   const rows=Array.from({length:12},(_,i)=>({startMs:date.getTime()+i*3600000,endMs:date.getTime()+(i+1)*3600000,price:i%3===0?.1:i%3===1?.3:.9,className:['cheap','normal','expensive'][i%3]}));s.dynamicTariffTimeline=rows;
   const curve={fingerprint:'same-public-prices',intervals:rows.map(r=>({startAt:r.startMs,endAt:r.endMs,price:r.price,className:r.className}))},before=JSON.stringify(curve);
   const filtered=P.filterCurve(curve,s);assert.equal(JSON.stringify(curve),before);assert.strictEqual(P.filterCurve(curve,s),filtered);
   for(const row of filtered.intervals)assert(!P.enabled(s,row.className));if(!normal&&!expensive)assert.strictEqual(filtered,curve);
   s.chargeStrategy={year:{night:{mode:'maximum',position:'early'},day:{mode:'maximum',position:'early'}}};
   const plan=E.prepareChargeStrategy(st,s,date,curve);
   if(normal||expensive)for(const block of plan.blocks)for(const row of rows)if(row.startMs<block.endAt&&row.endMs>block.startAt)assert(!P.enabled(s,row.className),'maximum plan includes blocked category');
   const inputs=E.getBatteryNightPlanningInputs(st,s,date);assert.equal(inputs.normalEnabled,s.dynamicNormalChargeEnabled&&!normal);comparisons++;
  }
 });
 if(B)check('1000 deterministic engine replays with new switches off and no active deferral equal the supplied 1.5.14',()=>{
  for(let i=0;i<1000;i++){const type=i%2?'dynamic_hour':'dynamic_quarter',category=['cheap','normal','expensive'][i%3];const {s,st,date}=input(type,category,i%4?1:40,{dynamicUseBatteryNormalHours:Boolean(i%2),dynamicNormalChargeEnabled:Boolean(i%5),dynamicChargeDeferral:null});st.batterySoc=[10+i%90];st.gridPowerW=i%2?1500:-600;st.nightPlanningActive=Boolean(i%3);assert.deepEqual(snapshot(E.evaluate(st,s,date)),B.evaluate(st,s,date));comparisons++;}
 });
 const h=await boot(new Map(Object.entries({...DEFAULTS,settingsSchemaVersion:71,contractType:'dynamic_hour',dynamicUseBatteryNormalHours:true})));assert.deepEqual(h.errors,[]);
 const extra=require('../settings/supplementary-settings');
 assert.equal(extra.get(h.app).dynamic.avoidGridImportNormal,false);
 assert.equal(extra.get(h.app).dynamic.avoidGridImportPeak,false);
 assert(!Object.hasOwn(h.app.settingsCache,extra.KEY));
 h.app.setSetting(extra.KEY,{dynamic:{avoidGridImportNormal:true}});
 const restarted=await boot(new Map(h.store));assert.equal(extra.get(restarted.app).dynamic.avoidGridImportNormal,true);assert.equal(extra.get(restarted.app).dynamic.avoidGridImportPeak,false);assert.equal(restarted.store.get('dynamicUseBatteryNormalHours'),true);
 const fresh=await boot();assert.equal(extra.get(fresh.app).dynamic.avoidGridImportNormal,false);results.push('Separate categorized storage: existing upgrade, obsolete key retained but not activated, defaults and restart');
 console.log(JSON.stringify({groups:results.length,comparisons,tests:results},null,2));
}finally{Date.now=nativeNow}})().catch(e=>{console.error(e.stack);process.exitCode=1});
