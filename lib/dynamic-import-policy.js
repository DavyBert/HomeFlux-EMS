'use strict';
// Shared battery/forecast policy. No timers, I/O, settings reads or EV rules.
function enabled(settings, category) {
 if (!String(settings.contractType || '').startsWith('dynamic')) return false;
 return category==='normal' ? settings.dynamicNormalAvoidGridImport===true
  : category==='expensive' && settings.dynamicExpensiveAvoidGridImport===true;
}
function configured(settings) { return enabled(settings,'normal') || enabled(settings,'expensive'); }
function normalCharging(settings) { return Boolean(settings.dynamicNormalChargeEnabled) && !enabled(settings,'normal'); }
const curves=new WeakMap();
function filterRows(rows,settings,timeline=settings.dynamicTariffTimeline) {
 if(!configured(settings))return rows;
 const known=Array.isArray(timeline)?timeline:[];
 const out=[];let index=0;
 for(const row of rows||[]){
  const start=Number(row.startAt??row.startMs),end=Number(row.endAt??row.endMs);
  while(index<known.length&&Number(known[index].endMs??known[index].endAt)<=start)index++;
  let matched=false;
  for(let i=index;i<known.length;i++){
   const t=known[i],a=Math.max(start,Number(t.startMs??t.startAt)),b=Math.min(end,Number(t.endMs??t.endAt));
   if(Number(t.startMs??t.startAt)>=end)break;
   if(b<=a)continue;matched=true;
   if(!enabled(settings,t.className))out.push({...row,startAt:a,endAt:b,className:t.className});
  }
  // Unknown future categories cannot certify an allowed charging interval.
  if(!matched&&['cheap','normal','expensive'].includes(row.className)&&!enabled(settings,row.className))out.push(row);
 }
 return out;
}
function filterCurve(curve,settings) {
 if(!curve||!configured(settings))return curve;
 const timeline=settings.dynamicTariffTimeline,normal=enabled(settings,'normal'),expensive=enabled(settings,'expensive');
 const saved=curves.get(curve);
 if(saved&&saved.timeline===timeline&&saved.normal===normal&&saved.expensive===expensive)return saved.value;
 const value={...curve,intervals:filterRows(curve.intervals,settings),fingerprint:String(curve.fingerprint||'')+'|avoid:'+normal+':'+expensive};
 curves.set(curve,{timeline,normal,expensive,value});return value;
}
module.exports={enabled,configured,normalCharging,filterRows,filterCurve};
