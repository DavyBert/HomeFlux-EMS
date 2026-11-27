'use strict';
const assert=require('node:assert/strict'),{setup,installVirtualClearTimeout}=require('./pv-source-harness'),{localParts}=require('../lib/homey-energy');
const P=require('../settings/supplementary-settings'),api=require('../widgets/status/api');
const NativeDate=Date,restore=installVirtualClearTimeout();
global.Date=class extends NativeDate{constructor(...args){super(...(args.length?args:[Date.now()]))}};
(async()=>{let cases=0;try{
 for(const type of ['dynamic_hour','dynamic_quarter'])for(const category of ['normal','expensive'])for(const enabled of [false,true]){
 const start=NativeDate.parse('2026-11-27T00:00:00+01:00'),now=start+(category==='normal'?13:23)*3600000;
 const h=await setup(undefined,{contractType:type,dynamicPriceSources:['external'],cheapHours:1,expensiveHours:1,
 minSoc:10,safetySoc:20,peakShaveEnabled:false,phaseGuard:{enabled:false},sunChanceReserveEnabled:false,peakReserveNightEnabled:false,
 dynamicNormalChargeEnabled:false,gridZeroMinW:0,gridZeroMaxW:0,highForecastDynamicPolicy:{highForecastDynamicCheapBatterySave:false,highForecastDynamicNormalBatterySave:false,highForecastDynamicCheapDischargeToTarget:false,highForecastDynamicNormalDischargeToTarget:false},
 [P.KEY]:P.normalize({dynamic:{avoidGridImportNormal:enabled,avoidGridImportPeak:enabled}})},now,0);
 const a=h.app,step=type==='dynamic_hour'?3600000:900000;
 const slots=[];for(let t=start;t<start+48*3600000;t+=step){const l=localParts(new Date(t),'Europe/Brussels');slots.push({startMs:t,dateKey:l.dateKey,minute:l.minuteOfDay,price:l.hour===0?.1:l.hour===23?.9:.3});}
 a.externalEnergy={...a.externalEnergy,slots,curveUpdatedAt:now,currentUpdatedAt:now,currentPrice:category==='normal'?.3:.9};a.externalEnergyResampleCache=null;
 Object.assign(a.state,{batterySoc:[50,50,50,50],targetSocOverride:70,nightPlanningActive:true,planningForecastDay:'tomorrow',forecastDailyMaxKwh:1,forecastTomorrowKwh:1,pvPowerW:0,gridPowerW:1500});
 await h.start();await h.flush();
 assert.equal(a.latestResult.tariff.className,category);assert.equal(a.latestResult.baseMode,enabled||category==='expensive'?'avoid_import':'self_consumption');assert.equal(a.latestResult.ordinaryDischargeFloorSoc,20);assert.equal(a.latestResult.totalCommandW,1500);
 assert(h.traces.some(t=>t.total===1500),'real Flow publication');
 const status=await api.getStatus({homey:{app:a},query:{visualSavings:1}});assert.equal(Boolean(status.dynamicImportAvoidanceActive),enabled);assert.equal(status.ordinaryDischargeFloorSoc,20);assert.equal(status.settings.dynamicNormalAvoidGridImport,enabled);
 const runtime=a.controlRuntimeSettings;assert.equal(Boolean(runtime.dynamicNormalAvoidGridImport),enabled);assert.equal(Object.keys(a.settingsCache).length,1020);assert(!Object.hasOwn(a.settingsCache,P.KEY));
 if(enabled&&type==='dynamic_hour'&&category==='normal') {
  const fs=require('node:fs'),{JSDOM,VirtualConsole}=require('jsdom'),html=fs.readFileSync('widgets/status/public/visual.html','utf8');
  for(const lang of ['nl','en','de','fr','es']){
   const catalog=JSON.parse(JSON.parse(fs.readFileSync('locales/'+lang+'.json')).widget.visual.catalog),errors=[],vc=new VirtualConsole();vc.on('jsdomError',e=>{if(e.type!=='css-parsing')errors.push(e.message)});
   const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://widget.test/',virtualConsole:vc,beforeParse(w){w.Date=global.Date}});
   try{const w=dom.window,send=data=>w.dispatchEvent(new w.MessageEvent('message',{source:w.parent,data}));send({type:'homeflux.visual.widgetConfig',translations:catalog,configured:true});send({type:'homeflux.visual.status',status});
    assert(w.document.querySelector('#socSub').textContent.startsWith(catalog.exact['Ontlaadondergrens']));assert(w.document.querySelector('#socSub').textContent.includes('20'));assert.deepEqual(errors,[]);
   }finally{dom.window.close();}
  }
 }
 assert.deepEqual(h.errors,[]);console.log('PASS real app/context/Flow/widget',type,category,enabled?'avoid':'saving off',1500);cases++;
 }
 console.log(JSON.stringify({realAppCases:cases,actualBatteryFlowPublication:true,runtimeFlagsFromGroupedStorage:true,sharedWidgetStatus:true}));
}finally{restore();global.Date=NativeDate;}})().catch(e=>{console.error(e.stack);process.exitCode=1});
