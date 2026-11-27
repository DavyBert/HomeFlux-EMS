/* Additional settings, grouped by category and kept outside the hot legacy cache. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.HomeFluxSupplementarySettings=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const KEY='supplementarySettings',categories=['dynamic','battery','ev','hvac','boiler','pv'];
 const object=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{};
 function normalize(raw){
  const source=object(raw),result={...source,version:1};
  for(const key of categories)result[key]={...object(source[key])};
  result.dynamic.avoidGridImportNormal=result.dynamic.avoidGridImportNormal===true;
  result.dynamic.avoidGridImportPeak=result.dynamic.avoidGridImportPeak===true;
  return result;
 }
 function freeze(value){if(value&&typeof value==='object'&&!Object.isFrozen(value)){for(const child of Object.values(value))freeze(child);Object.freeze(value);}return value;}
 const defaults=freeze(normalize(null));
 function get(app){return app.configurationCache?.additional||defaults;}
 function load(app,raw=app.homey.settings.get(KEY)){
  const next=normalize(raw),previous=get(app);
  const changed=JSON.stringify(previous)!==JSON.stringify(next);
  if(!app.configurationCache)app.configurationCache={legacy:app.settingsCache||null,additional:defaults};
  if(changed||app.configurationCache.additional===defaults)app.configurationCache.additional=freeze(next);
  return changed;
 }
 // Battery-only runtime flags; no persistent reads, no legacy-cache expansion.
 function runtime(app){const dynamic=get(app).dynamic;return dynamic.avoidGridImportNormal||dynamic.avoidGridImportPeak
  ? {dynamicNormalAvoidGridImport:dynamic.avoidGridImportNormal,dynamicExpensiveAvoidGridImport:dynamic.avoidGridImportPeak}:{};}
 return {KEY,categories,defaults,normalize,get,load,runtime};
});
