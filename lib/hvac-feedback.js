'use strict';
// RAM-only power command receipts. Never a scheduler or a widget-cache reader.
const FRESH_MS=300000,MAX_RETRIES=3;
const validMode=m=>['off','standby','heat','cool','auto','dry','fan'].includes(m);
const on=m=>!['off','standby'].includes(m);
function reported(app,index,now=Date.now()) {
 const v=app.getHvacInputSnapshot(index),at=Number(v?.updatedAt?.mode)||0,mode=String(v?.mode||'').toLowerCase();
 return {mode,at,fresh:Boolean(v?.seen?.mode&&validMode(mode)&&at>0&&at<=now&&now-at<=FRESH_MS)};
}
function receipt(app,index){return app.hvacPowerFeedback?.[index];}
function view(app,index,now=Date.now()) {
 const r=reported(app,index,now),t=receipt(app,index),extra=index?app.getExtraHvac?.(index):null;
 const power=index?extra?.lastPublishedPower:app.lastPublishedHvacPower;
 const mode=index?extra?.lastPublishedMode:app.lastPublishedHvacMode;
 const decision=index?extra?.latestDecision:app.latestHvacDecision;
 // A received mode can describe reality before it can confirm a newer command.
 const confirmed=Boolean(t&&(r.fresh&&r.at>=t.lastAt?on(r.mode)===t.desired:t.confirmed));
 const pending=Boolean(t&&!confirmed);
 const heldOn=Boolean(pending&&!t.desired&&t.wasOn);
 return {actualMode:r.fresh?r.mode:heldOn?t.previousMode:power===false?'off':mode||r.mode||'',
  actualPowerOn:r.fresh?on(r.mode):heldOn?true:typeof power==='boolean'?power:null,
  modeFeedbackFresh:r.fresh,powerCommandPending:pending,
  desiredPowerOn:typeof decision?.powerCommand==='boolean'?decision.powerCommand:t?.desired??(typeof power==='boolean'?power:null),powerCommandConfirmed:confirmed,
  powerCommandRetries:t?.retries||0,powerCommandAt:t?.lastAt||null,
  powerCommandExhausted:Boolean(pending&&t.retries>=MAX_RETRIES),
  pendingOff:Boolean(pending&&!t.desired&&(heldOn||r.fresh&&on(r.mode)))};
}
function receive(app,index,now=Date.now()) {
 const t=receipt(app,index);if(!t)return;
 const r=reported(app,index,now);
 if(r.fresh&&r.at>=t.lastAt) {
  const matches=on(r.mode)===t.desired;
  if(!t.desired&&on(r.mode)){t.wasOn=true;t.previousMode=r.mode;}
  if(t.confirmed&&!matches){t.firstAt=now;t.retries=0;}
  t.confirmed=matches;
 }
}
function sent(app,index,desired,d,now=Date.now()) {
 const old=receipt(app,index),r=reported(app,index,now),same=old&&!old.confirmed&&old.desired===desired;
 (app.hvacPowerFeedback ||= [])[index]={desired,firstAt:same?old.firstAt:now,lastAt:now,retries:same?old.retries+1:0,confirmed:false,
  revision:app.hvacConfigRevision||0,wasOn:same?old.wasOn:r.fresh&&on(r.mode),previousMode:same?old.previousMode:r.mode,
  stopKind:d.keepOnStop?'keepOn':d.comfortStop?'comfort':d.outdoorStop?'outdoor':d.safetyReduction?'safety':d.hvacBudgetReduction?'budget':'explicit',
  target:d.desiredSetpointC??d.currentSetpointC,direction:d.direction||d.currentMode,reason:d.reason};
 // Feedback can arrive synchronously while awaiting the Flow trigger.
 receive(app,index,now);
}
function retryReady(app,index,desired,s,now=Date.now()) {
 const t=receipt(app,index),r=reported(app,index,now);
 const interval=Math.max(60000,10000+Math.max(1,Number(s.hvacControlIntervalMinutes)||5)*60000);
 return Boolean(t&&!t.confirmed&&t.desired===desired&&t.revision===(app.hvacConfigRevision||0)
  &&s.hvacEnabled&&s.hvacAutomaticControlEnabled!==false&&s.hvacAllowPowerControl
  &&t.retries<MAX_RETRIES&&now>=t.lastAt+interval&&now-t.firstAt<=Math.max(1800000,interval*4)
  &&r.fresh&&r.at>t.lastAt&&on(r.mode)!==desired);
}
function prepare(app,index,d,s,now=Date.now()) {
 const t=receipt(app,index);
 // A fresh decision must still request the same action. Only existing thermal
 // stop latches may carry OFF through their no-change decision; never a guard
 // reduction after the guard has cleared, or an old decision after a takeover.
 if(t&&!t.desired&&!t.confirmed&&d.powerCommand==null&&!d.increase&&!d.startEligible
  &&t.revision===(app.hvacConfigRevision||0)&&s.hvacPermanentEnabled&&s.hvacAutomaticControlEnabled!==false) {
  const room=d.roomTemperatureC,target=Number(t.target),u=app.hvacPermanentRuntime?.units?.[index];
  const reached=room!=null&&Number.isFinite(target)&&(t.direction==='cool'?room<=target:room>=target);
  if(t.stopKind==='comfort'&&reached||t.stopKind==='keepOn'&&u?.keepOnStopped) d.powerCommand=false;
 }
 const explicit=typeof d.powerCommand==='boolean';
 const prior=index?app.getExtraHvac?.(index)?.lastPublishedPower:app.lastPublishedHvacPower;
 if(explicit&&prior===d.powerCommand) {
  const retry=retryReady(app,index,d.powerCommand,s,now);
  d.hvacPowerRetry=retry;
  // Fold the existing restart path into the same bounded receipt mechanism.
  if(d.hvacRestartFromFeedback&&t)d.hvacRestartFromFeedback=retry;
 }
 return d;
}
module.exports={receipt,FRESH_MS,MAX_RETRIES,reported,view,receive,sent,retryReady,prepare};
