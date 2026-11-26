'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),{page}=require('./helpers/settings-page-1.2.37.cjs'),{createTranslator}=require('../settings/display-language');
(async()=>{let checks=0;
 for(const lang of ['nl','en','de','fr','es']){
  const h=await page(lang,{snapshot:{hvacCount:3,hvacEnabled:true,hvac2Enabled:true,hvac3Enabled:true}}),q=id=>h.doc.getElementById(id),t=createTranslator(JSON.parse(fs.readFileSync('settings/translations/'+lang+'.json')));
  try{
   assert.deepEqual(h.errors,[]);assert.equal(q('hvacManualNominalEnabled').checked,false);assert(q('hvacNominalPowerGroup').classList.contains('hidden'));
   const budget=q('hvacExtraGridBudgetW'),option=q('hvacManualNominalEnabled'),first=q('hvacInstancePanel1');assert(budget.compareDocumentPosition(option)&4);assert(option.compareDocumentPosition(first)&4);
   option.checked=true;option.dispatchEvent(new h.w.Event('change',{bubbles:true}));assert(!q('hvacManualNominalInfo').classList.contains('hidden'));assert(!q('hvacNominalPowerGroup').classList.contains('hidden'));
   for(let i=1;i<=10;i++){const stem='hvac'+(i===1?'':i);assert(q(stem+'NominalPowerGroup').closest('details'));assert.equal(q(stem+'NominalheatW').min,'1');assert.equal(q(stem+'NominalheatW').max,'20000');assert.equal(q(stem+'LearnNow').disabled,true);}
   assert(q('hvacManualNominalStatus').textContent.includes('HVAC 1'));assert(q('hvacNominalPowerGroup').textContent.includes(t('Nominaal elektrisch vermogen verwarmen (W)')));
   for(let i=1;i<=3;i++)for(const m of ['heat','cool'])q('hvac'+(i===1?'':i)+'Nominal'+m+'W').value=String(m==='heat'?1000*i:600*i);
   q('hvacNominalheatW').value='-1';q('save').click();await new Promise(r=>setTimeout(r,5));assert.equal(h.writes.length,0);assert(h.alerts.some(x=>x.includes('20000')));h.alerts.length=0;
   q('hvacNominalheatW').value='1000';q('hvacNominalheatW').dispatchEvent(new h.w.Event('input',{bubbles:true}));q('save').click();await new Promise(r=>setTimeout(r,20));assert.deepEqual(h.alerts,[]);
   const writes=h.writes.filter(x=>x.key==='hvacPowerConfig');assert.equal(writes.length,1);assert.equal(writes[0].value.manual,true);assert.deepEqual(writes[0].value.units[2],{heatW:3000,coolW:1800});assert(!h.writes.some(x=>/Nominal|ManualNominal/.test(x.key)));
   const config=h.snapshot.hvacPowerConfig,reopen=await page(lang,{snapshot:{...h.snapshot,hvacPowerConfig:config}});assert.equal(reopen.doc.getElementById('hvac3NominalheatW').value,'3000');reopen.close();
   option.checked=false;option.dispatchEvent(new h.w.Event('change',{bubbles:true}));assert(q('hvacNominalPowerGroup').classList.contains('hidden'));assert.equal(q('hvacLearnNow').disabled,false);
   if(lang!=='nl')assert.notEqual(q('hvacManualNominalInfo').textContent,JSON.parse(fs.readFileSync('settings/translations/nl.json')).exact[q('hvacManualNominalInfo').textContent]);checks++;
  }finally{h.close();}
 }
 console.log(`HVAC nominal UI: ${checks} language groups; actual full settings load/save/reopen, validation, budget position, advanced groups and buttons passed.`);
})().catch(e=>{console.error(e);process.exitCode=1;});
