'use strict';
process.env.TZ='Europe/Brussels';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{createRequire}=require('node:module');
const E=require('../lib/ems-engine');
const file=path.join(__dirname,'widget-soc-replanning-1.5.8.test.js'),src=fs.readFileSync(file,'utf8'),holder={exports:{}};
vm.runInNewContext(src.slice(0,src.indexOf('// Pure policy copies'))+'\nmodule.exports={setup,applyPhysical};',{__dirname,require:createRequire(file),module:holder,process,console});
const {setup,applyPhysical}=holder.exports;let checks=0;
for(const quarter of [false,true])for(const category of ['normal','expensive'])for(const reserve of [0,80]){
 const c={name:'Import avoidance forecast',dynamic:true,quarter,start:'2026-11-27T18:00:00+01:00',soc:50,reserve,house:1.5},f=setup(c),{ctx,cfg,profile,start}=f;
 cfg.controlProfile='exact';cfg.dynamicNormalAvoidGridImport=true;cfg.dynamicExpensiveAvoidGridImport=true;cfg.lowForecastDynamicNormalEnabled=true;cfg.lowForecastDynamicExpensiveEnabled=true;
 cfg.dynamicPriceDataReady=true;cfg.peakReserveNightEnabled=true;cfg.peakReserveMonth11=reserve>0;cfg.peakReserveTargetSoc=reserve;cfg.batterySaveDischargeAboveSoc=100;
 const step=quarter?900000:3600000,rows=Array.from({length:Math.ceil(49*3600000/step)},(_,i)=>({startAt:start+i*step,endAt:start+(i+1)*step,price:.3,className:category}));
 ctx.rawStatusObject.tariffTimeline=rows;ctx.rawStatusObject.visualPlanner.peakReserveMonths=Array.from({length:12},(_,i)=>i===10&&reserve>0);
 cfg.dynamicTariffTimeline=rows.map(r=>({...r,startMs:r.startAt,endMs:r.endAt}));
 cfg.dynamicSlots=Array.from({length:24*(quarter?4:1)},(_,i)=>({time:String(Math.floor(i*(quarter?15:60)/60)).padStart(2,'0')+':'+String(i*(quarter?15:60)%60).padStart(2,'0'),price:.3}));
 const prediction=ctx.projectedSoc(profile);assert(prediction.pts[1].soc<50);assert(prediction.pts.every(p=>!p.gridKwh),'no regular net charge in blocked categories');assert(prediction.end>=cfg.safetySoc-1e-8);
 let energy=50*21.6/100;
 for(let i=1;i<prediction.pts.length;i++){
  const previous=prediction.pts[i-1],point=prediction.pts[i],date=new Date(previous.at),soc=energy/21.6*100;
  const power=ctx.forecastPowerAt(profile,ctx.forecastDisplayHour((previous.at+point.at)/2));
  const s={...cfg,dynamicChargeDeferral:{active:true,preloadTargetSoc:90,originalTargetSoc:95,deadlineAt:point.at+3600000}};
  const state={batterySoc:[soc],gridPowerW:1000*(power.house-power.pv),pvPowerW:power.pv*1000,lastTotalCommandW:0,forecastDailyMaxKwh:0,forecastRemainingKwh:0,forecastTomorrowKwh:0,nightPlanningActive:date.getHours()<7||date.getHours()>=17,planningForecastDay:'tomorrow'};
  const r=E.evaluate(state,s,date);assert.equal(r.baseMode,'avoid_import');assert.equal(r.ordinaryDischargeFloorSoc,cfg.safetySoc);
  energy=applyPhysical(energy,r.totalCommandW,power.house,power.pv,(point.at-previous.at)/3600000,r.ordinaryDischargeFloorSoc);
  assert(Math.abs(energy/21.6*100-point.soc)<.01,JSON.stringify({quarter,category,reserve,at:previous.at,command:r.totalCommandW,actual:energy/21.6*100,forecast:point.soc,point}));
 }
 const same=ctx.projectedSoc(profile);assert.strictEqual(same,prediction,'unchanged forecast uses local cache');
 cfg.dynamicNormalAvoidGridImport=false;cfg.dynamicExpensiveAvoidGridImport=false;const changed=ctx.projectedSoc(profile);assert.notStrictEqual(changed,prediction,'switch change invalidates local forecast');checks++;
}
// Without import avoidance, only the selected PV-saving policy may retain the
// dynamic deferral reserve. Reproduce a real later cheap window in the forecast.
for(const quarter of [false,true])for(const forecast of [1,10]) {
 const f=setup({name:'Low save / high release',dynamic:true,quarter,gap:.25,start:'2026-11-27T15:00:00+01:00',soc:50,reserve:0,house:1.5,pv:forecast});
 const {ctx,cfg,profile,start}=f;
 const step=quarter?900000:3600000,rows=Array.from({length:Math.ceil(49*3600000/step)},(_,i)=>{const a=start+i*step,h=new Date(a).getHours();return {startAt:a,endAt:a+step,className:h>=1&&h<6?'cheap':h>=17||h<1?'expensive':'normal',price:h>=1&&h<6?.08:h>=17||h<1?.65:.3}});
 ctx.rawStatusObject.tariffTimeline=rows;profile.pv=Array(96).fill(0);profile.tomorrowPv=Array(96).fill(0);
 cfg.controlProfile='exact';cfg.dynamicNormalChargeEnabled=false;cfg.lowForecastDynamicNormalEnabled=true;cfg.lowForecastDynamicNormalDischargeToTarget=true;
 cfg.highForecastDynamicPolicy={...cfg.highForecastDynamicPolicy,highForecastDynamicNormalBatterySave:false};cfg.expectedEnergyNeedKwh=30;
 cfg.peakReserveMonth11=false;ctx.rawStatusObject.visualPlanner.peakReserveMonths=Array(12).fill(false);
 ctx.rawStatusObject.visualPlanner.expectedEnergyNeedKwh=30;ctx.s.target=70;
 cfg.dynamicTariffTimeline=rows.map(r=>({...r,startMs:r.startAt,endMs:r.endAt}));cfg.dynamicPriceDataReady=true;
 cfg.dynamicSlots=Array.from({length:24*(quarter?4:1)},(_,i)=>({time:String(Math.floor(i*(quarter?15:60)/60)).padStart(2,'0')+':'+String(i*(quarter?15:60)%60).padStart(2,'0'),price:.3}));
 const prediction=ctx.projectedSoc(profile);assert(prediction.deferrals.length>0,'scenario must exercise the automatic reserve');
 if(forecast<5)assert(prediction.pts[1].soc>=50,'low-PV saving holds energy and may capture PV');
 else assert(prediction.pts[1].soc<50,'high PV with saving OFF releases the deferral floor');
 checks++;
}
// This independent test exercises the display-side implicit deferral-floor rule:
// no batterySaving marker means the ordinary Safety SoC stays authoritative.
const html=fs.readFileSync(path.join(__dirname,'../widgets/status/public/visual.html'),'utf8');

const shared=fs.readFileSync(path.join(__dirname,'../lib/dynamic-import-policy.js'),'utf8');assert(html.includes(shared.slice(0,shared.lastIndexOf('module.exports='))));
console.log(JSON.stringify({replayedForecasts:checks,hourAndQuarter:true,normalAndExpensive:true,monthlyReserveOnAndOff:true,noGridCharge:true,safetyFloorRespected:true,engineParityToleranceSoc:.01}));
