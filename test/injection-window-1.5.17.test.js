'use strict';

const assert = require('node:assert/strict');
const { installVirtualDate } = require('./helpers/virtual-date.cjs');
const realNow = Date.now;
const restoreDate = installVirtualDate();
const { setup, installVirtualClearTimeout } = require('./pv-source-harness');
const { boot } = require('./startup-harness');
const injection = require('../lib/active-injection');
const config = require('../settings/injection-settings');
const { localParts } = require('../lib/homey-energy');
const clear = installVirtualClearTimeout();
const H = 3600000, Q = H / 4;
const start = Date.parse('2026-12-03T19:00:00Z');
const near = (a,b) => assert(Math.abs(a-b)<1e-6,`${a} != ${b}`);

async function fixture({ hours, power = 4000, cap, energy = 0.8, minutes = 15, offset = 5 * H, current = 0.72, tied = false, root } = {}) {
  const h = await setup(root, {
    contractType:minutes === 15 ? 'dynamic_quarter' : 'dynamic_hour', dynamicPriceSources:['external'],
    injectionEnabled:true, injectionAutomaticEnabled:true, injectionStopSoc:40, safetySoc:15,
    injectionMinimumPrice:0.70, injectionTargetW:power, exportLimitEnabled:cap != null, minimumExportW:cap,
    peakShaveEnabled:false, ...(hours ? {injectionSettings:{version:1,lookAheadHours:hours,untouched:true}} : {}),
  },start,0);
  const a = h.app;
  a.state.batterySoc.fill(40 + energy / 21.6 * 100);
  a.state.gridPowerW = 0;
  a.state.lastTotalCommandW = 0;
  const rows = Array.from({length: 48*60/minutes}, (_, i) => {
    const startMs = start - 12*H + i*minutes*60000, parts = localParts(new Date(startMs),'Europe/Brussels');
    return {startMs,dateKey:parts.dateKey,minute:parts.minuteOfDay,price:startMs===start+offset||tied&&startMs===start+offset+minutes*60000?0.91:startMs===start?current:0.30};
  });
  const seed = selected => {
    Object.assign(a.externalEnergy,{slots:selected,available:true,curveUpdatedAt:h.now()});
    a.externalEnergyResampleCache=null;
    a.getEffectiveDynamicSlots(a.getSettings(),new Date(h.now()));
  };
  seed(rows);
  await h.start();
  await h.flush();
  assert.deepEqual(h.errors,[]);
  return { ...h, rows, seed };
}

async function sample(h, at, power, soc) {
  h.setNow(at);
  if(soc != null)h.app.state.batterySoc.fill(soc);
  h.app.inputUpdatedAt.batterySoc.fill(at);
  await h.grid(power);
  await h.flush();
}

(async () => {
  try {
    let h = await fixture(), a = h.app;
    assert.equal(config.get(a).lookAheadHours,8);
    assert.equal(h.store.has('injectionSettings'),false);
    assert.equal(a.getSettings().lookAheadHours,undefined);
    assert.equal(a.getPublicStatus().injection.plan.startAt,start+5*H);
    assert.equal(a.injectionRuntime.active,false);
    assert(!h.traces.some(row=>row.mode==='injection' && row.total>0));
    const deadline=a.injectionRuntime.saleWindow.endAt;
    await sample(h,start+4*H,0);
    assert.equal(a.injectionRuntime.saleWindow.endAt,deadline);
    await sample(h,start+5*H,0);
    assert(a.injectionRuntime.active);
    await sample(h,h.now()+8000,0);
    assert(h.traces.some(row=>row.mode==='injection' && row.total>0 && row.at>=start+5*H));
    const stale={...a.latestResult};
    await sample(h,start+5*H+Q,0);
    assert.equal(a.injectionRuntime.active,false);
    assert.equal(injection.validPublication(a,stale,a.getSettings()),false);
    assert(!h.traces.some(row=>row.mode==='injection' && row.total>0 && row.at>=start+5*H+Q));
    console.log('Default 8h: actual P1 start after midnight, publication and expiry passed.');

    h=await fixture({hours:4});a=h.app;
    assert(a.injectionRuntime.active);
    await sample(h,h.now()+8000,0);
    assert(h.traces.some(row=>row.mode==='injection' && row.total>0));
    assert.equal(a.injectionRuntime.saleWindow.endAt,start+4*H);
    await sample(h,start+9000,-a.state.lastTotalCommandW);
    a.setSetting('injectionSettings',{lookAheadHours:6});
    await h.drain();await h.flush();
    assert.deepEqual(h.store.get('injectionSettings'),{version:1,lookAheadHours:6,untouched:true});
    assert.equal(a.getSettingsSnapshot().injectionSettings.lookAheadHours,6);
    assert.equal(a.injectionRuntime.saleWindow.endAt,start+6*H);
    assert.equal(a.injectionRuntime.active,false);
    const restart=await boot(new Map(h.store));
    assert.equal(config.get(restart.app).lookAheadHours,6);
    assert.equal(restart.app.getSettings().lookAheadHours,undefined);
    console.log('4h starts now, 6h edit retains anchor and changes future allocation; persistence and reboot passed.');

    h=await fixture({energy:1.2,offset:H});a=h.app;
    let [early,late]=a.injectionRuntime.saleWindow.plan.slots;
    near(early.kwh,0.2);near(late.kwh,1);
    const ranked=a.injectionRuntime.priceIndex.ranked;
    h=await fixture({energy:0.8,cap:2000,offset:H});a=h.app;
    [early,late]=a.injectionRuntime.saleWindow.plan.slots;
    near(early.kwh,0.3);near(late.kwh,0.5);
    await sample(h,start+8000,0);
    assert(h.traces.some(row=>row.mode==='injection' && row.total>0));
    const end=early.endAt;
    for(let t=10*1000;t<end-start;t+=10*1000) await sample(h,start+t,-2000);
    const exported=a.injectionRuntime.saleWindow.exported;
    assert(exported>0.2&&exported<0.31);
    await sample(h,end,0);
    assert.equal(a.injectionRuntime.active,false);
    assert(!h.traces.some(row=>row.mode==='injection' && row.total>0 && row.at>=end));
    await sample(h,start+H,0,42.4);
    assert(a.injectionRuntime.active);
    assert.equal(injection.status(a).plan.active,true);
    await sample(h,h.now()+8000,0);
    assert(h.traces.some(row=>row.mode==='injection' && row.total>0 && row.at>=start+H));
    const lateEnd=a.injectionRuntime.runningBlock.endAt;
    for(let t=start+H+18000;t<lateEnd;t+=10000) await sample(h,t,-2000);
    await sample(h,lateEnd,-2000);
    assert.equal(a.injectionRuntime.active,false);
    const used=a.injectionRuntime.saleWindow.used;
    console.log(JSON.stringify({earlyAllocatedKwh:early.kwh,lateAllocatedKwh:late.kwh,
      earlyMeasuredKwh:used.get(start),lateMeasuredKwh:used.get(start+H)}));
    console.log('4000W quarter: 1.00 kWh; 2000W quarter: 0.50 kWh. Partial export, measured budget, pause and restart passed.');

    h=await fixture({minutes:60,offset:H});a=h.app;
    assert.equal(injection.status(a).plan.startAt,start+H);
    await sample(h,start+H,0,40);
    assert.equal(a.injectionRuntime.active,false);
    assert(!h.traces.some(row=>row.mode==='injection'&&row.total>0));
    await sample(h,start+H+1000,0,48);
    await h.start();await h.flush();
    assert(a.injectionRuntime.active);
    h.seed(h.rows.map(row=>({...row,price:0.50})));
    await h.start();await h.flush();
    assert.equal(a.injectionRuntime.active,false);
    console.log('Hourly curve, changed curve, lower price and SoC floor passed.');

    h=await fixture({offset:0});a=h.app;
    assert(a.injectionRuntime.active);
    a.externalEnergy.slots=[];
    await sample(h,start+1000,0);
    assert.equal(a.injectionRuntime.active,false);

    h=await fixture();a=h.app;
    injection.feed(a,{price:0.75},h.now());
    await h.start();await h.flush();
    assert(a.injectionRuntime.active);
    assert.equal(injection.status(a).plan,null);
    await sample(h,h.now()+8000,0);
    assert(h.traces.some(row=>row.mode==='injection' && row.total>0));
    assert.deepEqual(config.normalize({lookAheadHours:25,unknown:1}),{lookAheadHours:8,unknown:1,version:1});
    console.log('Missing dynamic source, actual Flow path, invalid setting fallback passed.');

    h=await fixture({tied:true,offset:H,current:0.70});a=h.app;
    assert.equal(injection.status(a).plan.startAt,start+H);
    assert.equal(a.injectionRuntime.saleWindow.plan.slots.length,1);
    const rank=a.injectionRuntime.priceIndex.ranked;
    a.setSetting('injectionTargetW',3200);
    await h.start();await h.flush();
    assert.equal(a.injectionRuntime.priceIndex.ranked,rank);
    assert.equal(a.injectionRuntime.saleWindow.plan.powerW,3200);
    h=await fixture({offset:-H,current:0.70});a=h.app;
    assert(a.injectionRuntime.active);
    console.log('Equal peaks choose the first block; settings power change reuses ranking; exact threshold allows a start.');

    h=await fixture();a=h.app;
    const before=[a.diagnostics.counters.fastEvaluations||0,h.contexts.length,a.injectionRuntime.planBuilds,a.injectionRuntime.priceRankBuilds];
    let reads=0;
    const read=a.homey.settings.get.bind(a.homey.settings);
    a.homey.settings.get=(key)=>{if(key===config.KEY)reads++;return read(key);};
    for(let i=1;i<=200;i++)await sample(h,start+i*1000,0);
    assert.equal(h.contexts.length,before[1]);
    assert.equal(a.injectionRuntime.planBuilds,before[2]);
    assert.equal(a.injectionRuntime.priceRankBuilds,before[3]);
    assert.equal(reads,0);
    assert(ranked.length>0);
    for(const group of [h])assert.deepEqual(group.errors,[]);
    const current = { fast:(a.diagnostics.counters.fastEvaluations||0)-before[0], context:h.contexts.length-before[1] };
    let baseline;
    if(process.env.HOMEFLUX_INJECTION_BASELINE){
      const base=await fixture({root:process.env.HOMEFLUX_INJECTION_BASELINE});
      const bf=base.app.diagnostics.counters.fastEvaluations||0, bc=base.contexts.length;
      for(let i=1;i<=200;i++)await sample(base,start+i*1000,0);
      baseline={fast:(base.app.diagnostics.counters.fastEvaluations||0)-bf,context:base.contexts.length-bc};
    }
    console.log(JSON.stringify({p1Samples:200,baseline,current,allocationRebuilds:0,rankingRebuilds:0,storageReads:reads}));
  } finally { clear(); restoreDate(); Date.now=realNow; }
})().catch(error=>{ console.error(error.stack); process.exitCode=1; });
