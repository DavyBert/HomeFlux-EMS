'use strict';
// One grouped HVAC-only setting. Not part of the hot EMS settings cache.
const KEY='hvacPowerConfig', MAX_W=20000;
const valid=x=>(typeof x==='number'||typeof x==='string')&&x!==''&&Number.isInteger(Number(x))&&Number(x)>=1&&Number(x)<=MAX_W;
function normalize(raw){return {version:1,manual:raw?.manual===true,units:Array.from({length:10},(_,i)=>({heatW:valid(raw?.units?.[i]?.heatW)?Number(raw.units[i].heatW):null,coolW:valid(raw?.units?.[i]?.coolW)?Number(raw.units[i].coolW):null}))};}
function get(app){return app.hvacPowerConfig||normalize(null);}
function load(app,raw=app.homey.settings.get(KEY)){
 const previous=app.hvacPowerConfig;
 const next=normalize(raw);
 if(app.hvacPowerConfig&&JSON.stringify(app.hvacPowerConfig)!==JSON.stringify(next))app.hvacConfigRevision=(app.hvacConfigRevision||0)+1;
 app.hvacPowerConfig=next;
 if(app.hvacPowerConfig.manual){
  // Cancel only HVAC observations. A manual probe keeps the existing safe
  // restore receipt and follows the normal permissioned publication path.
  require('./hvac-permanent').cancel(app,'Handmatig nominaal HVAC-vermogen actief');
  const r=app.hvacPermanentRuntime;
  if(r){for(const u of Object.values(r.units||{}))if(u.manualProbe)u.manualRestore=true;r.manualQueue=[];delete r.learningReference;delete r.learningStep;}
 }
 if(previous?.manual&&!next.manual){
  for(const u of Object.values(app.hvacPermanentRuntime?.units||{})){
   for(const mode of ['heat','cool'])if(u[mode+'Reason']==='Handmatig nominaal HVAC-vermogen actief'){delete u[mode+'Reason'];delete u[mode+'Status'];u[mode+'Phase']=valid(u[mode])?(Number(u[mode+'Samples'])>0&&u[mode+'Samples']<3?'provisional':'reliable'):'waiting';}
   if(u.status==='Handmatig nominaal HVAC-vermogen actief')u.status=valid(u.heat)||valid(u.cool)?'Betrouwbaar':'Nog niet geleerd';
  }
 }
 return app.hvacPowerConfig;
}
function manual(app){return app.hvacPowerConfig?.manual===true;}
function sourceIndex(app,index){const configs=app.settingsCache?.hvacCoordination||[],seen=new Set();let n=index;
 while(configs[n]?.SharedPowerEnabled){if(seen.has(n))return null;seen.add(n);const p=Number(configs[n].SharedPowerWith)-1;if(!Number.isInteger(p)||p<0||p>=10||p===n)return null;n=p;}return n;}
function power(app,index,mode){const root=sourceIndex(app,index),value=root===null?null:get(app).units[root]?.[mode+'W'];return valid(value)?Number(value):null;}
module.exports={KEY,MAX_W,valid,normalize,get,load,manual,power,sourceIndex};
