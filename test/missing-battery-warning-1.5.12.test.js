'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {JSDOM}=require('jsdom'),engine=require('../lib/ems-engine'),{collect}=require('../lib/input-warnings');
const outer=fs.readFileSync(require.resolve('../widgets/status/public/index.html'),'utf8');
const dom=new JSDOM('<div></div>'),ctx=vm.createContext({document:dom.window.document,Date,console});
vm.runInContext([...outer.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map(x=>x[1]).join('\n'),ctx);
const T=Date.parse('2026-11-21T15:00:00Z');let cases=0;
for(let missing=0;missing<4;missing++)for(const optimized of [false,true]){
 const settings={...engine.DEFAULTS,batteryCount:4,controlEnabled:true,optimizeMultiBatteryEfficiency:optimized};
 const soc=[50,50,50,50];soc[missing]=null;
 const seen=soc.map(x=>x!==null);
 const app={appStartedAt:T,state:{gridPowerW:600,pvPowerW:0,batterySoc:soc,targetSocOverride:50},inputSeen:{grid:true,pv:true,forecast:true,forecastTomorrow:true,batterySoc:seen,ev:{},hvac:{}},inputUpdatedAt:{grid:T,pv:T,forecast:T,forecastTomorrow:T,batterySoc:soc.map(x=>x===null?0:T),ev:{},hvac:{}}};
 const status={controlEnabled:true,evs:[],hvacs:[],tariff:{className:'cheap'}};
 const warnings=collect(app,status,settings,T+1000),missingWarning=warnings.find(x=>x.id===`battery${missing+1}:soc`);
 assert.ok(missingWarning,'missing battery visible immediately while other batteries have SOC');
 assert.equal(missingWarning.key,'batterySocMissing');
 for(const power of [-600,600]){const commands=engine.distributeCommand(power,{batterySoc:soc,lastBatteryCommands:[]},settings);assert.equal(Math.abs(commands[missing]),0);assert.equal(commands.reduce((a,b)=>a+b,0),power,'other three batteries still handle power');}
 for(const language of ['nl','en','de','fr','es']){
  const locale=require('../locales/'+language+'.json'),Homey={__:key=>key.split('.').reduce((v,p)=>v?.[p],locale)||key};
  const old=ctx.renderInputWarnings([missingWarning],Homey),text=old.querySelector('.input-warning').textContent.replace(/^⚠ /,'');
  const newer=ctx.widgetDiagnosticMessages({...status,inputWarnings:[missingWarning]}, {},Homey);
  assert.ok(newer.includes(text),'both widgets use identical disabled-battery message');
  if(language==='nl')assert.ok(text.includes(`Batterij ${missing+1} uitgeschakeld wegens ontbrekende SOC`));
  assert.ok(!text.includes('{device}'));cases++;
 }
 app.state.batterySoc[missing]=50;app.inputSeen.batterySoc[missing]=true;app.inputUpdatedAt.batterySoc[missing]=T+2000;
 assert.ok(!collect(app,status,settings,T+2000).some(x=>x.id===`battery${missing+1}:soc`),'valid SOC clears disabled warning');
 app.inputUpdatedAt.batterySoc[missing]=T-11*60000;
 const stale=collect(app,status,settings,T+2000).find(x=>x.id===`battery${missing+1}:soc`);assert.equal(stale.key,'batterySocOld','last known SOC is stale but the unchanged allocator still uses it');
}
dom.window.close();console.log(`Missing battery warnings: ${cases} localized old/new widget comparisons, each of four slots, normal/optimized allocation, 0 W for missing battery, other three unchanged, immediate notice, recovery and stale-input distinction passed.`);
