'use strict';
// Read-only widget projection; the EMS never imports this module.
const hvacFeedback=require('./hvac-feedback');
const semanticReason=value=>String(value||'').replace(/[-+]?\d+(?:[.,]\d+)?(\s*(?:kWh|kW|W\b|A\b|%|°C|seconds\b|seconden\b|s\b|minutes\b|minuten\b|min\b))/g,'#$1').replace(/\b\d{1,2}:\d{2}\b/g,'#time');
function hvac(h) {
 const reported=h.received?.mode?String(h.reportedMode??h.mode??'').toLowerCase():'';
 const mode=h.actualMode??(reported||(h.outputPowerOn===false?'off':h.outputMode||h.currentMode||h.mode||''));
 const target=h.desiredSetpointC??h.outputSetpointC??h.setpointC;
 const demand=h.roomTemperatureC!=null&&target!=null&&(mode==='heat'?h.roomTemperatureC<target-.25:mode==='cool'?h.roomTemperatureC>target+.25:false);
 const published=h.learning?.publishedSetpointC??h.outputSetpointC;
 const waiting=Boolean(h.waiting||h.permanent&&h.desiredSetpointC!=null&&(published==null||Math.abs(h.desiredSetpointC-published)>.1));
 const active=Boolean(mode&&!['off','standby'].includes(mode));
 const reached=h.roomTemperatureC!=null&&target!=null&&(mode==='heat'?h.roomTemperatureC>=target-.25:mode==='cool'?h.roomTemperatureC<=target+.25:Math.abs(h.roomTemperatureC-target)<=.25);
 return {mode,active,demand,reached,waiting,target,pv:active&&demand&&!waiting&&h.energySource==='pv'&&h.enabled&&h.automaticControlEnabled!==false&&!h.powerCommandPending};
}
function ev(e) {
 const active=Boolean(e.connected&&(e.controlType==='mode'?Number(e.measuredPowerW)>0:e.actualCurrentFresh===true&&Number(e.actualCurrentA)>.5));
 const allowed=Boolean(e.outputAllowed??e.allowed);
 const pendingStop=active&&(!allowed||e.outputChargeMode==='stop'&&e.controlType!=='current');
 const pendingCurrent=active&&e.controlType!=='mode'&&allowed&&Number(e.actualCurrentA)>Number(e.outputCurrentA)+.5;
 const pendingStart=Boolean(e.connected&&allowed&&!active&&!e.session?.socTargetReached&&!e.centralPlan?.completed);
 const source=String(e.source||'off');
 const pv=active&&source==='pv'&&!pendingStop;
 const limited=Boolean(e.peakLimited||e.phaseLimited||e.wafLimited||e.energyBudgetLimited||e.evHouseLoadHold);
 return {active,allowed,pendingStop,pendingCurrent,pendingStart,pv,limited,
  energy:pv?'pv':active&&source.includes('pv')?'mixed':active?'grid':'off'};
}
function project(status) {
 return {...status,hvacs:(status.hvacs||[]).map(h=>({...h,presentation:hvac(h)})),evs:(status.evs||[]).map(e=>({...e,presentation:ev(e)}))};
}
function signals(app,now=Date.now()) {
 const out=[];
 const settings=app.settingsCache||{};
 const count=Math.min(10,Math.max(0,Number(settings.hvacCount)||0));
 for(let i=0;i<count;i++){
  const extra=i?app.extraHvacInstances?.[i-1]:null,d=i?extra?.latestDecision:app.latestHvacDecision;
  const input=app.getHvacInputSnapshot?.(i),v=app.getHvacInputSnapshot?hvacFeedback.view(app,i,now):{};
  const target=d?.desiredSetpointC??(i?extra?.lastPublishedSetpoint:app.lastPublishedHvacSetpoint);
  const room=input?.seen?.roomTemperature?input.roomTemperatureC:null;
  const reached=room!=null&&target!=null&&(v.actualMode==='heat'?room>=target-.25:v.actualMode==='cool'?room<=target+.25:Math.abs(room-target)<=.25);
  out.push(v.actualMode,v.modeFeedbackFresh,v.powerCommandPending,v.powerCommandConfirmed,v.powerCommandExhausted,
   d?.energySource,d?.waiting,d?.desiredSetpointC,semanticReason(d?.reason),d?.permanent,d?.periodicHeating,d?.copTargetActive,reached,Boolean(input?.seen?.setpoint&&target!=null&&input.setpointC!=null&&Math.abs(Number(input.setpointC)-Number(target))<=.11));
 }
 for(let i=0;i<Math.min(4,Math.max(0,Number(settings.evCount)||0));i++){
  const extra=i?app.extraEvInstances?.[i-1]:null,d=i?extra?.latestDecision:app.latestEvDecision;
  const v=app.getEvInputSnapshot?.(i),session=app.getEvSessionDetectionRuntime?.(i);
  const at=Number(v?.updatedAt?.chargeCurrent)||0,fresh=at>0&&at<=now&&now-at<=60000;
  const allowed=i?extra?.lastPublishedAllowed:app.lastPublishedEvAllowed;
  const amps=i?extra?.lastPublishedCurrentA:app.lastPublishedEvCurrentA;
  out.push(v?.connected,Boolean(fresh&&Number(v?.chargeCurrentA)>.5),Boolean(fresh&&allowed&&Number(v?.chargeCurrentA)>Number(amps)+.5),
   allowed,i?extra?.lastPublishedChargeMode:app.lastPublishedEvChargeMode,d?.mode,d?.source,semanticReason(d?.reason),d?.allowed,
   d?.peakLimited,d?.phaseLimited,d?.wafLimited,d?.energyBudgetLimited,d?.evHouseLoadHold,
   session?.state,session?.loadAbsent,session?.socTargetReached,session?.endedLatched,Boolean(Number(session?.observedModePowerW)>0),
   d?.targetSoc,d?.nextOutputPending,d?.nextOutputWaitingForInterval);
 }
 return out;
}
module.exports={hvac,ev,project,signals};
