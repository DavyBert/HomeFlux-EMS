'use strict';
const assert=require('node:assert/strict'),E=require('../lib/ems-engine');
const {settings,state,at}=require('./dynamic-import-avoidance-1.5.14.test');
const cases=[];
for(const type of ['dynamic_hour','dynamic_quarter'])for(const forecast of [1,40]){
 const s=settings(type,{dynamicNormalChargeEnabled:false,lowForecastDynamicNormalEnabled:false,
 highForecastDynamicPolicy:{...E.DEFAULTS.highForecastDynamicPolicy,highForecastDynamicNormalBatterySave:false},
 dynamicNormalAvoidGridImport:false,dynamicExpensiveAvoidGridImport:false,peakReserveTargetSoc:0,
 sunChanceReserveEnabled:false});
 const st=state({forecastDailyMaxKwh:forecast,forecastRemainingKwh:forecast,forecastTomorrowKwh:forecast});const r=E.evaluate(st,s,at);
 cases.push({type,forecast,mode:r.baseMode,floor:r.ordinaryDischargeFloorSoc,batteryW:r.totalCommandW});
}
console.log(JSON.stringify(cases,null,2));
for(const r of cases){assert.equal(r.floor,20,'no battery saving: no implicit dynamic reserve');assert.equal(r.batteryW,1500)}
for(const type of ['dynamic_hour','dynamic_quarter']){
 const s=settings(type,{dynamicNormalChargeEnabled:false,lowForecastDynamicNormalEnabled:true,lowForecastDynamicNormalDischargeToTarget:true,
 highForecastDynamicPolicy:{...E.DEFAULTS.highForecastDynamicPolicy,highForecastDynamicNormalBatterySave:false}});
 const low=E.evaluate(state({forecastTomorrowKwh:1}),s,at),high=E.evaluate(state({forecastTomorrowKwh:40}),s,at);
 assert(low.lowForecastBatterySaveActive);assert(low.ordinaryDischargeFloorSoc>=65);assert.equal(low.totalCommandW,0);
 assert(!high.highForecastBatterySaveActive);assert.equal(high.ordinaryDischargeFloorSoc,20);assert.equal(high.totalCommandW,1500);
 const monthly=E.evaluate(state({forecastTomorrowKwh:1}),{...s,lowForecastDynamicNormalEnabled:false,peakReserveNightEnabled:true,peakReserveMonth11:true,peakReserveTargetSoc:80},at);
 assert(monthly.ordinaryDischargeFloorSoc>=80,'explicit monthly reserve remains protected');
}
console.log('PASS 4 no-save hour/quarter high/low cases, low-PV save/high-PV release, explicit monthly reserve retained');
