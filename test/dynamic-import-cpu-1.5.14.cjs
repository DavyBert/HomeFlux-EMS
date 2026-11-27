'use strict';
const path=require('node:path'),root=path.resolve(process.argv[2]),E=require(root+'/lib/ems-engine');
const enabled=process.argv[3]==='on',iterations=12000,now=new Date('2026-11-27T12:00:00Z');
const settings={...E.DEFAULTS,contractType:'dynamic_quarter',timezone:'UTC',batteryCount:4,totalCapacityKwh:21.6,forcedMode:'auto',
 controlProfile:'exact',maxTotalChargeW:6000,maxTotalDischargeW:6000,maxChargePerBatteryW:2400,maxDischargePerBatteryW:2000,
 minSoc:10,safetySoc:20,peakShaveEnabled:false,sunChanceReserveEnabled:false,gridZeroMinW:0,gridZeroMaxW:0,
 dynamicNormalChargeEnabled:false,dynamicNormalAvoidGridImport:enabled,dynamicExpensiveAvoidGridImport:enabled,
 cheapHours:1,expensiveHours:1,dynamicPriceDataReady:true,dynamicSlots:Array.from({length:96},(_,i)=>({time:String(Math.floor(i/4)).padStart(2,'0')+':'+String(i%4*15).padStart(2,'0'),price:i<4?.1:i>=92?.9:.3})),
 lowForecastDynamicNormalEnabled:false,highForecastDynamicPolicy:{...E.DEFAULTS.highForecastDynamicPolicy,highForecastDynamicNormalBatterySave:false}};
const state={gridPowerW:1500,pvPowerW:0,batterySoc:[50,50,50,50],lastTotalCommandW:0,forecastDailyMaxKwh:1,forecastRemainingKwh:0,forecastTomorrowKwh:1,nightPlanningActive:true,planningForecastDay:'tomorrow'};
const context=E.prepareControlContext(state,settings,now);
for(let i=0;i<1500;i++)E.evaluate(state,settings,now,context);
global.gc?.();const before=process.memoryUsage(),start=process.cpuUsage();let checksum=0;
for(let i=0;i<iterations;i++){state.gridPowerW=1000+i%500;const r=E.evaluate(state,settings,now,context);checksum+=r.totalCommandW;}
const used=process.cpuUsage(start);global.gc?.();const after=process.memoryUsage();
console.log(JSON.stringify({node:process.version,version:require(root+'/package.json').version,enabled,iterations,checksum,cpuMs:(used.user+used.system)/1000,heapDeltaBytes:after.heapUsed-before.heapUsed,rssDeltaBytes:after.rss-before.rss,extraTimers:0,extraSettingsReads:0}));
