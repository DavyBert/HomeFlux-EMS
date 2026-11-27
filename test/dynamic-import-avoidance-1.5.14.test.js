'use strict';
const assert=require('node:assert/strict');
const E=require('../lib/ems-engine');
const at=new Date('2026-11-27T12:00:00Z'),HOUR=3600000;
function settings(type='dynamic_hour',extra={}){
 const step=type==='dynamic_hour'?60:15;
 return {...E.DEFAULTS,timezone:'UTC',contractType:type,batteryCount:1,totalCapacityKwh:10,
  minSoc:10,safetySoc:20,maxSoc:100,dayPlanningMaxSoc:95,nightPlanningMaxSoc:95,controlProfile:'exact',
  gridZeroMinW:0,gridZeroMaxW:0,batteryCommandStepW:1,commandDeadbandW:0,
  maxTotalDischargeW:3000,maxDischargePerBatteryW:3000,maxTotalChargeW:3000,maxChargePerBatteryW:3000,
  peakShaveEnabled:false,sunChanceReserveEnabled:false,dynamicPriceDataReady:true,cheapHours:1,expensiveHours:1,
  dynamicNormalChargeEnabled:true,dynamicNormalChargeMaxSoc:90,
  dynamicSlots:Array.from({length:1440/step},(_,i)=>({time:String(Math.floor(i*step/60)).padStart(2,'0')+':'+String(i*step%60).padStart(2,'0'),price:i*step<60?.1:i*step>=23*60?.9:.3})),
  dynamicChargeDeferral:{active:true,preloadTargetSoc:65,originalTargetSoc:70,deadlineAt:at.getTime()+5*HOUR},...extra};
}
function state(extra={}){return {batterySoc:[50],gridPowerW:1500,pvPowerW:0,lastTotalCommandW:0,
 forecastDailyMaxKwh:1,forecastRemainingKwh:0,forecastTomorrowKwh:1,nightPlanningActive:true,planningForecastDay:'tomorrow',targetSocOverride:70,...extra};}
const checks=[];
for(const type of ['dynamic_hour','dynamic_quarter']){
 const s=settings(type,{dynamicNormalAvoidGridImport:true}),r=E.evaluate(state(),s,at);
 checks.push({type,baseMode:r.baseMode,batteryW:r.totalCommandW,floor:r.ordinaryDischargeFloorSoc,nightTarget:r.planningChargeTargetSoc});
}
console.log(JSON.stringify(checks,null,2));
for(const r of checks){assert.equal(r.baseMode,'avoid_import',r.type);assert.equal(r.floor,20);assert.equal(r.batteryW,1500)}
console.log('PASS 50% SoC, 70% night goal, active 65% deferral reserve and 1500 W household load');
module.exports={settings,state,at};
