'use strict';
// Learning-only residuals, never raw P1/PV/battery histories. One reference
// buffer and at most one observation; no scheduler, device access or commands.
const MINUTE=60000, MAX_POINTS=40, SAMPLE_MS=10000, SETTLE_MS=30000;
const powerConfig=require('./hvac-power-config');
const finite=x=>x!==null&&x!==undefined&&x!==''&&Number.isFinite(Number(x));
const median=xs=>{const a=xs.slice().sort((a,b)=>a-b),n=a.length;return n?(a[(n-1)>>1]+a[n>>1])/2:null;};
const stats=xs=>{const value=median(xs);return {value,sigma:xs.length?1.4826*median(xs.map(x=>Math.abs(x-value))):0};};
const reasons={grid:'Wachten op verse netmeting',battery:'Batterijvermogen onvoldoende betrouwbaar',pv:'PV-correctie onvoldoende betrouwbaar',ev:'EV-laadactiviteit verstoorde de meting',boiler:'Boilervermogen niet veilig uit te sluiten',reference:'Onvoldoende referentiemetingen',noise:'HVAC-vermogensverschil te klein tegenover achtergrondruis',points:'Onvoldoende geldige meetpunten',modulation:'Compressorvermogen nog onvoldoende representatief',other:'Andere HVAC gewijzigd tijdens meting',own:'HVAC-sturing gewijzigd tijdens meting',wait:'Wachten op geschikt HVAC-stuurmoment',shared:'Gedeeld HVAC-vermogen niet afzonderlijk meetbaar',interval:'Meetvenster korter dan vijf minuten',step:'Geen afzonderlijke HVAC-start meetbaar',building:'Meting geslaagd, betrouwbaarheid wordt opgebouwd',done:'Vermogen betrouwbaar aangeleerd'};
// The learner corrects every P1/PV sample with the latest available battery
// power estimate. A setpoint change is not itself grounds to reject an HVAC
// observation; residual noise and HVAC/EV/boiler controls still apply.
function resetBatteryRest(app) {
 delete app.hvacLearningRest;
}
function evFree(app,now=Date.now(),s=app.settingsCache||app.getSettings()) {
 for(let i=0;i<app.getEvCount(s);i++){
  const key=app.getEvSettingKey?.(i,'Enabled')||`ev${i?i+1:''}Enabled`;
  if(s[key]===false)continue;
  const v=app.getEvInputSnapshot(i);
  if(!v?.seen?.connected)return false;
  if(v.connected===false)continue;
  const m=app.getEvMeasuredCurrent?.(i,v,now);
  if(!m?.fresh||m.updatedAt>now||m.currentA>.5)return false;
 }
 return true;
}
function batteryFeedback(app,power,now=Date.now()) {
 // The optional external Flow reports aggregate battery power in HomeFlux'
 // internal sign convention: positive discharge, negative charge.
 if(!finite(power)||Math.abs(Number(power))>50000||!finite(now))return;
 app.hvacLearningBattery={powerW:Number(power),at:Number(now)};
}
function meter(app,now) {
 const s=app.settingsCache||app.getSettings(),gridAt=Number(app.inputUpdatedAt?.grid),pvAt=Number(app.inputUpdatedAt?.pv);
 if(!app.getGridFreshness(s,now).fresh||!finite(app.state.gridPowerW)||!(gridAt>0&&gridAt<=now))return {reason:reasons.grid};
 if(!app.inputSeen.pv||!finite(app.state.pvPowerW)||Number(app.state.pvPowerW)<0||!(pvAt>0&&pvAt<=now&&now-pvAt<=60000))return {reason:reasons.pv};
 if(!evFree(app,now,s))return {reason:reasons.ev};
 // There is no actual boiler power input in this app. Its nominal wattage
 // cannot certify a stable load, so an active boiler remains excluded.
 if(app.boilerState?.outputOn)return {reason:reasons.boiler};
 let battery=0,batteryAt=gridAt,batterySource='none';
 if(app.getBatteryCount(s)>0){
  const reported=app.hvacLearningBattery;
  if(reported&&finite(reported.powerW)&&reported.at>0&&reported.at<=now&&now-reported.at<=15000){
   battery=reported.powerW;batteryAt=reported.at;batterySource='measured';
  }else if(app.hybridEmsRuntime?.delegated&&!app.hybridEmsRuntime.takeover
   &&finite(app.hybridEmsRuntime.externalSetpointW)){
   // Hybrid EMS: use the last reported value, also when it changes while
   // learning. Its separate watchdog handles lack of external response.
   battery=Number(app.hybridEmsRuntime.externalSetpointW);
   batterySource='external_setpoint';
  }else{
   // HomeFlux: use the last completed command. A command is an estimate,
   // not a physical power measurement; existing residual checks still
   // reject uncertain learning events rather than vetoing all changes.
   battery=Number(app.state.lastTotalCommandW)||0;
   batterySource='commanded';
  }
 }
 return {watts:Number(app.state.gridPowerW)+Number(app.state.pvPowerW)+battery,pv:Number(app.state.pvPowerW),pvAt,battery,batteryAt,batterySource,batteryError:0,gridAt};
}
function needsLearning(u,mode,now=Date.now()){return !u||!finite(u[mode])||u[mode+'Review']||u[mode+'Phase']==='provisional'||Number(u[mode+'Samples'])>0&&Number(u[mode+'Samples'])<3||Number(u[mode+'LastValidAt']||u.learnedAt)>0&&now-Number(u[mode+'LastValidAt']||u.learnedAt)>=24*60*MINUTE;}
function eligible(app,index,instance) {
 if(powerConfig.manual(app))return false;
 const source=app.settingsCache,stem=`hvac${index?index+1:''}`;
 const s=instance||(source?{hvacEnabled:source[stem+'Enabled'],hvacAutomaticControlEnabled:source[stem+'AutomaticControlEnabled'],hvacDirection:source[stem+'Direction'],hvacCoordination:source.hvacCoordination?.[index]}:app.getHvacInstanceSettings(index));
 const u=app.hvacPermanentRuntime?.units?.[index];
 const manual=app.hvacPermanentRuntime?.manualQueue?.some(x=>x.index===index);
 return s.hvacEnabled&&s.hvacAutomaticControlEnabled!==false&&!s.hvacCoordination?.SharedPowerEnabled&&
  (manual||['heat','cool'].some(m=>(s.hvacDirection==='auto'||s.hvacDirection===m)&&needsLearning(u,m)));
}
function prepare(app,index,now,instance) {
 const r=app.hvacPermanentRuntime;
 if(!r||r.observation||!eligible(app,index,instance))return;
 const ref=r.learningReference ||= {points:[],lastAt:0};
 ref.until=now+10*MINUTE;
}
function sample(app,now) {
 if(powerConfig.manual(app))return;
 const r=app.hvacPermanentRuntime,o=r?.observation,ref=r?.learningReference;
 const target=o||ref;if(!target||o?.invalidReason)return;
 if(!o&&now>ref.until){delete r.learningReference;return;}
 if(o&&now<o.startAt+SETTLE_MS)return;
 const spacing=o?o.spacing:SAMPLE_MS;
 if(now<target.lastAt){if(o)o.invalidReason=reasons.points;else ref.points=[];return;}
 if(now-target.lastAt<spacing)return;
 target.lastAt=now;
 const v=meter(app,now);
 if(o){
  if(now<o.startAt+SETTLE_MS||now>o.endAt)return; // exclude compressor start
  o.attempted++;
 }
 if(v.reason){target.lastReason=v.reason;if(o&&(v.reason===reasons.ev||v.reason===reasons.boiler)){o.invalidReason=v.reason;o.interruptedAt=now;}return;}
 if(v.gridAt<=Number(target.lastGridAt||0))return;
 target.lastGridAt=v.gridAt;
 // Age alone is not a correction. Account for sensor skew using the observed
 // rate since the preceding sensor update; reject residual uncertainty later.
 let error=v.batteryError||0;
 for(const [key,atKey] of [['pv','pvAt'],['battery','batteryAt']]){
  const previous=target[key+'Last'];
  if(previous&&v[atKey]>previous.at){
   target[key+'Rate']=Math.abs(v[key]-previous.value)/Math.max(1,(v[atKey]-previous.at)/1000);
  }
  if(!previous||v[atKey]!==previous.at)target[key+'Last']={value:v[key],at:v[atKey]};
  error+=(target[key+'Rate']||0)*Math.abs(v.gridAt-v[atKey])/1000;
 }
 target.points.push({at:now,watts:v.watts,error,batterySource:v.batterySource});
 if(target.points.length>MAX_POINTS)target.points.shift();
}
function baseline(app,now) {
 const r=app.hvacPermanentRuntime,ref=r?.learningReference;
 let points=(ref?.points||[]).filter(p=>p.at>=Math.max(now-3*MINUTE,r.referenceBarrier||0)&&p.at<=now);
 if(points.length>=4&&points.at(-1).at>=now-20000&&points.at(-1).at-points[0].at>=30000){
  const b=stats(points.map(p=>p.watts));return {base:b.value,baseSigma:b.sigma,baseError:median(points.map(p=>p.error)),batterySource:points.every(p=>p.batterySource===points[0].batterySource)?points[0].batterySource:'mixed'};
 }
 // Reuse existing, completed EV reference buckets only when there cannot be
 // any battery-command correction in them. No copied meter history is kept.
 if(app.getBatteryCount(app.settingsCache||app.getSettings())===0&&Number(app.state.lastTotalCommandW)===0){
  const bins=(app.evSessionDetection?.houseHistory||[]).filter(b=>b.samples>=2&&b.minuteAt>=Math.max(now-4*MINUTE,r?.referenceBarrier||0)&&b.minuteAt+MINUTE<=now);
  if(bins.length>=3&&bins.at(-1).minuteAt+MINUTE>=now-MINUTE){
   const b=stats(bins.map(x=>x.sumW/x.samples));return {base:b.value,baseSigma:b.sigma,baseError:0};
  }
 }
 return null;
}
function source(app,index){const configs=app.settingsCache?.hvacCoordination;if(configs)return powerConfig.sourceIndex(app,index);const list=Array.from({length:app.getHvacCount()},(_,i)=>app.getHvacInstanceSettings(i));return require('./hvac-coordination').rootFor(list,index);}
function sameSource(app,a,b){const root=source(app,a);return root!==null&&root===source(app,b);}
function command(app,index,now) {
 if(powerConfig.manual(app)||source(app,index)!==index)return;
 const r=app.hvacPermanentRuntime;if(!r)return;
 if(eligible(app,index))r.learningStep={index,at:now,baseline:baseline(app,now),beforeW:meter(app,now).watts};
 else delete r.learningStep;
 r.referenceBarrier=now;
 delete r.learningReference;
}
function inputChanged(app,index,field,value) {
 const o=app.hvacPermanentRuntime?.observation;if(!o||o.invalidReason)return;
 if(index!==o.index&&sameSource(app,index,o.index))return;
 const u=app.hvacPermanentRuntime.units[o.index];
 if(index===o.index&&(field==='setpoint'&&finite(u?.setpoint)&&Math.abs(Number(value)-u.setpoint)<.11||field==='mode'&&value===o.mode))return;
 o.invalidReason=index===o.index?reasons.own:reasons.other;o.interruptedAt=Date.now();
}
function estimate(o) {
 if(o.invalidReason)return {reason:o.invalidReason};
 const expected=Math.floor((o.interval-SETTLE_MS)/o.spacing)+1;
 if(o.points.length<6||o.points.length<Math.min(MAX_POINTS,expected)*.65||o.points.at(-1).at<o.endAt-Math.max(30000,o.spacing*1.5)||o.points.at(-1).at-o.points[0].at<60000)return {reason:o.lastReason||reasons.points};
 const first=stats(o.points.map(p=>p.watts)),cut=Math.max(150,first.sigma*3);
 const points=o.points.filter(p=>Math.abs(p.watts-first.value)<=cut);
 if(points.length<6||points.length<o.points.length*.7)return {reason:reasons.points};
 const measured=stats(points.map(p=>p.watts)),power=measured.value-o.base;
 const middle=(o.startAt+SETTLE_MS+o.endAt)/2;
 const early=median(points.filter(p=>p.at<middle).map(p=>p.watts)),late=median(points.filter(p=>p.at>=middle).map(p=>p.watts));
 if(early===null||late===null)return {reason:reasons.points};
 const drift=Math.abs(late-early),error=(o.baseError||0)+median(points.map(p=>p.error));
 const uncertainty=Math.hypot(o.baseSigma,measured.sigma)/Math.sqrt(Math.min(12,points.length))+error+drift*.25;
 if(power<Math.max(100,3*o.baseSigma,2*error)||power>20000||uncertainty>power*.25)return {reason:reasons.noise};
 if(measured.sigma>Math.max(250,power*.6)||drift>Math.max(300,power*.6))return {reason:reasons.modulation};
 return {power:Math.round(power/10)*10,uncertainty:Math.ceil(uncertainty),points:points.length};
}
function accept(u,mode,result,now,startAt,wasProvisional=false) {
 const evidence=u[mode+'Evidence'] ||= [];
 // A single switching event contributes once, never once per P1/evaluation.
 if(evidence.some(x=>x.startAt===startAt))return false;
 evidence.push({power:result.power,uncertainty:result.uncertainty,at:now,startAt});
 if(evidence.length>5)evidence.shift();
 u[mode+'LastValidAt']=now;
 const candidates=evidence.filter(x=>now-x.at<=30*24*60*MINUTE);
 const center=median(candidates.map(x=>x.power));
 const consistent=candidates.filter(x=>Math.abs(x.power-center)<=Math.max(50,center*.25));
 u[mode+'Samples']=consistent.length;
 u[mode+'ProvisionalW']=consistent.length?median(consistent.map(x=>x.power)):null;
 if(!consistent.length)return false;
 const established=finite(u[mode])&&!wasProvisional&&u[mode+'Phase']!=='provisional';
 if(consistent.length<3){
  if(!established&&!u[mode+'Review']){u[mode]=Math.round(median(consistent.map(x=>x.power))/10)*10;u[mode+'ProvisionalActive']=true;u.learnedAt=now;}
  return false;
 }
 const learned=Math.round(median(consistent.map(x=>x.power))/10)*10;
 // An existing trusted estimate needs a corroborated replacement cluster.
 u[mode]=learned;u[mode+'ProvisionalActive']=false;u[mode+'Review']=false;u.learnedAt=now;return true;
}
function waitReason(app,index){
 if(powerConfig.manual(app))return 'Handmatig nominaal HVAC-vermogen actief';
 const cached=app.settingsCache,stem=`hvac${index?index+1:''}`,s=cached?{hvacEnabled:cached[stem+'Enabled'],hvacAutomaticControlEnabled:cached[stem+'AutomaticControlEnabled'],hvacCoordination:cached.hvacCoordination?.[index]}:app.getHvacInstanceSettings(index),r=app.hvacPermanentRuntime;
 if(!s.hvacEnabled||s.hvacAutomaticControlEnabled===false)return 'HVAC-sturing niet actief';
 if(s.hvacCoordination?.SharedPowerEnabled)return reasons.shared;
 if(r?.observation&&r.observation.index!==index)return 'Andere HVAC-leermeting is actief';
 if(r?.manualQueue?.length&&r.manualQueue[0].index!==index)return 'Andere HVAC wacht op handmatige leermeting';
 const m=meter(app,Date.now());if(m.reason)return m.reason;
 if(!baseline(app,Date.now()))return reasons.reference;
 const v=app.getHvacInputSnapshot?.(index);
 if(!v?.seen?.roomTemperature||!v?.seen?.mode)return 'HVAC-modus of ruimtetemperatuur ontbreekt';
 return 'Wachten op afzonderlijke HVAC-start zonder bestaande warmtevraag of koelvraag';
}
module.exports={sameSource,source,needsLearning,waitReason,reasons,median,stats,meter,evFree,batteryFeedback,resetBatteryRest,prepare,sample,baseline,command,inputChanged,estimate,accept,MAX_POINTS};
