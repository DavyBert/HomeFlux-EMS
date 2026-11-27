'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),{page}=require('./helpers/settings-page-1.2.37.cjs');
(async()=>{let checks=0;
 for(const language of ['nl','en','de','fr','es']){
  const hp={highForecastDynamicCheapBatterySave:false,highForecastDynamicCheapDischargeToTarget:true,highForecastDynamicNormalBatterySave:false,highForecastDynamicNormalDischargeToTarget:true};
  const h=await page(language,{snapshot:{contractType:'dynamic_hour',dynamicNormalChargeEnabled:true,dynamicNormalChargeMaxSoc:73,lowForecastDynamicNormalEnabled:true,lowForecastDynamicNormalDischargeToTarget:true,sunChanceDynamicNormalEnabled:true,highForecastDynamicPolicy:hp}});
  try{const q=id=>h.doc.getElementById(id),bundle=JSON.parse(fs.readFileSync('settings/translations/'+language+'.json'));
   for(const k of ['dynamicNormalAvoidGridImport','dynamicExpensiveAvoidGridImport']){assert(q(k));assert.equal(q(k).checked,false);assert(!q(k).closest('fieldset'))}
   assert(!q('dynamicCheapAvoidGridImport'));assert(!q('dynamicUseBatteryNormalHours'));
   assert.equal(q('dynamicNormalAvoidGridImport').closest('.card').querySelector('input').id,'dynamicNormalAvoidGridImport');
   assert.equal(q('dynamicExpensiveAvoidGridImport').closest('.card').querySelector('input').id,'dynamicExpensiveAvoidGridImport');
   const change=(id,v)=>{q(id).checked=v;q(id).dispatchEvent(new h.w.Event('change',{bubbles:true}))};
   change('dynamicNormalAvoidGridImport',true);assert(q('dynamicNormalConflicts').disabled);assert(q('dynamicNormalChargeEnabled').disabled);assert(q('lowForecastDynamicNormalEnabled').disabled);assert(q('sunChanceDynamicNormalEnabled').disabled);
   assert(!q('cheapHours').disabled);assert(!q('expensiveHours').disabled);assert(!q('lowForecastDynamicCheapEnabled').disabled);
   assert.equal(q('dynamicNormalChargeEnabled').checked,true);assert.equal(q('dynamicNormalChargeMaxSoc').value,'73');assert(q('lowForecastDynamicNormalEnabled').checked);
   q('save').click();for(let i=0;i<80;i++)await Promise.resolve();assert.deepEqual(h.alerts,[]);assert.equal(h.snapshot.supplementarySettings.dynamic.avoidGridImportNormal,true);assert.equal(h.snapshot.dynamicNormalChargeEnabled,true);assert.equal(h.snapshot.dynamicNormalChargeMaxSoc,73);assert.deepEqual(h.snapshot.highForecastDynamicPolicy,hp);
   change('dynamicNormalAvoidGridImport',false);assert(!q('dynamicNormalChargeEnabled').disabled);assert(!q('lowForecastDynamicNormalEnabled').disabled);assert(q('highForecastDynamicNormalDischargeToTarget').disabled,'original parent saving OFF still applies');
   change('dynamicExpensiveAvoidGridImport',true);assert(q('dynamicExpensiveConflicts').disabled);assert(q('lowForecastDynamicExpensiveEnabled').disabled);assert(!q('expensiveHours').disabled);
   const label=q('dynamicNormalAvoidGridImport').parentElement.textContent;assert(label.includes(bundle.exact['Normaal tarief: Netimport vermijden']));
   assert(q('dynamicNormalAvoidGridImport').getAttribute('title').includes(bundle.exact[Object.keys(bundle.exact).find(k=>k.startsWith('Wanneer deze optie actief is, gebruikt HomeFlux'))]));
   for(const contract of ['dynamic_quarter','dynamic_hour']){q('contractType').value=contract;q('contractType').dispatchEvent(new h.w.Event('change',{bubbles:true}));assert(!q('contract-dynamic').classList.contains('hidden'));assert.equal(q('dynamicExpensiveAvoidGridImport').checked,true)}
   assert.deepEqual(h.errors,[]);checks++;console.log('PASS settings UI',language);
  }finally{h.close()}
 }
 console.log(JSON.stringify({languages:checks,defaultOff:true,storedConflictingValuesPreserved:true,cheapUnchanged:true,hourAndQuarter:true}));
})().catch(e=>{console.error(e.stack);process.exitCode=1});
