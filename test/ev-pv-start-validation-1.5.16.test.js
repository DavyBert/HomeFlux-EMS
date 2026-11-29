'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const {createRequire} = require('node:module');
const root = path.resolve(process.env.HF_EV_BASELINE || path.join(__dirname, '..'));
const req = createRequire(path.join(root, 'package.json'));
const {setup, installVirtualClearTimeout} = req('./test/pv-source-harness');
const NativeDate = Date;
const restore = installVirtualClearTimeout();
global.Date = class extends NativeDate {
  constructor(...args) { super(...(args.length ? args : [Date.now()])); }
};
const start = NativeDate.parse('2026-11-29T12:00:00Z');
let cases = 0;
const results = [];
async function fixture(extra = {}, count = 1) {
  const config = {
    contractType: 'dynamic_hour', evCount: count, evSocEnabled: false,
    peakShaveEnabled: false, exportLimitEnabled: false,
    evDynamicCheapEnabled: false, evDynamicNormalEnabled: false,
    evDynamicExpensiveEnabled: false, evDynamicNormalMaxGridImportW: 10000,
    evPvSharePercent: 90, evCommandIntervalSeconds: 0,
  };
  for (let i = 0; i < count; i++) {
    const prefix = i ? 'ev' + (i + 1) : 'ev';
    for (const [key, value] of Object.entries({
      Enabled: true, SocEnabled: false, Mode: 'smart', ControlType: 'current',
      Phases: 1, Voltage: 230, MinCurrentA: 6, MaxCurrentA: 16,
      StandardCurrentA: 16, ModeSmartCurrentA: 6, ModeStandardCurrentA: 16,
      NightSurplusChargeEnabled: false, PeakGuardBatteryAssistNormal: false,
      PeakGuardBatteryAssistEmergency: false, GuaranteeTarget: false,
      PvGridTopUpMode: 'off', PvStartSurplusW: 1000, PvStopDelaySeconds: 60,
    })) config[prefix + key] = value;
  }
  Object.assign(config, extra);
  const h = await setup(root, config, start, 0);
  for (const [id, card] of h.cards) {
    if (/^ev[1-4]_(charge_current|charging_allowed|charge_mode)_updated$/.test(id))
      card.trigger = async tokens => h.flexible.push({at: h.now(), id, tokens});
  }
  for (let i = 0; i < count; i++) h.app.updateEvStatusInput(i, true, 0, start);
  h.app.evBatteryHouseReferenceW = 500;
  h.app.state.lastTotalCommandW = 0;
  return h;
}
async function publish(h, pv, grid, battery = 0, route = {}) {
  const a = h.app;
  a.state.pvPowerW = pv; a.state.gridPowerW = grid;
  a.state.lastTotalCommandW = battery;
  a.inputUpdatedAt.grid = h.now();
  const result = h.batteryResult || {
    tariff: h.tariff || {kind: 'dynamic', className: h.category || 'normal', price: .3, label: 'Normaal'},
    pvChargeW: 0, gridChargeAssistW: 0, candidateTotalCommandW: battery,
  };
  await a.publishFlexibleLoads(result, battery, battery, {evOnly: true, ...route});
  await h.drain();
  assert.deepEqual(h.errors, []);
  return a.latestEvDecision;
}
function assertNoStart(h) {
  for (const event of h.flexible) {
    if (event.id.includes('charging_allowed')) assert.notEqual(event.tokens.allowed_value, 1);
    if (event.id.includes('charge_current')) assert(!(event.tokens.charge_current > 0));
    if (event.id.includes('charge_mode')) assert(!['smart','standard'].includes(event.tokens.charge_mode));
  }
}
(async () => {
  try {
    for (const contractType of ['dynamic_hour', 'dynamic_quarter']) {
      for (const control of ['current', 'hybrid', 'mode']) {
        for (const phases of [1, 3]) {
          const h = await fixture({contractType, evControlType: control,
            evPhases: phases, evVoltage: phases === 1 ? 230 : 400, evVoltageReference: phases === 1 ? 'phase' : 'line'});
          const d = await publish(h, 0, -2000);
          if (process.env.HF_EV_EXPECT_BUG) {
            if (phases === 1 && control === 'current') assert(h.flexible.some(e => e.tokens.allowed_value === 1));
          } else {
            assertNoStart(h); assert.equal(d.pvPoolBudgetW, 0);
          }
          results.push({contractType, control, phases, pv: 0, grid: -2000,
            battery: 0, attributedPvW: d.pvPoolBudgetW, source: d.source,
            outputs: h.flexible});
          cases++;
        }
      }
    }
    if (process.env.HF_EV_EXPECT_BUG) {
      console.log(JSON.stringify({baselineReproductions: cases, results}, null, 2)); return;
    }
    for (const type of ['dynamic_hour','dynamic_quarter']) {
      for (const category of ['normal','expensive']) {
        for (const avoid of [false,true]) {
          for (const reverse of [false,true]) {
            const h = await fixture({contractType:type,
              supplementarySettings:{dynamic:{avoidGridImportNormal:avoid,avoidGridImportPeak:avoid}}});
            h.category = category;
            const sequence = reverse ? [[0,0],[0,-2000],[2000,-2000],[0,0]]
              : [[2000,0],[0,-2000],[0,-1500],[0,0]];
            for (const [battery,grid] of sequence) {
              h.setNow(h.now()+8000);h.app.inputUpdatedAt.pv=h.now();
              await publish(h,0,grid,battery,{heartbeatEv:true});
            }
            assertNoStart(h);cases++;
          }
        }
      }
    }
    for (const route of [{},{}]) {
      const h=await fixture();
      await publish(h,1000,-5000,0,route); assertNoStart(h);
      h.setNow(h.now()+8000);h.app.inputUpdatedAt.pv=h.now();
      await publish(h,3000,-2500,0,route);
      assert(h.flexible.some(e=>e.tokens.allowed_value===1));cases++;
    }
    for (const condition of ['missing','stale','invalid']) {
      const h=await fixture();
      if(condition==='missing')h.app.inputSeen.pv=false;
      if(condition==='stale')h.app.inputUpdatedAt.pv=start-300001;
      await publish(h,condition==='invalid'?null:0,-2000);
      assert(h.flexible.some(e=>e.tokens.allowed_value===1),'P1 compatibility fallback');cases++;
    }
    const noBattery=await fixture({batteryCount:0,controlEnabled:false});
    await publish(noBattery,3000,-2500);assert(noBattery.flexible.some(e=>e.tokens.allowed_value===1));cases++;
    const tariff=await fixture({evDynamicNormalEnabled:true});
    await publish(tariff,0,500);assert(tariff.flexible.some(e=>e.tokens.allowed_value===1));cases++;
    const emergency=await fixture({evMode:'emergency'});
    await publish(emergency,0,500);assert(emergency.flexible.some(e=>e.tokens.allowed_value===1));cases++;
    const stopped=await fixture({evMode:'emergency'});
    await publish(stopped,0,500);
    await stopped.cards.get('end_ev1_charging_session').listener({});
    await stopped.drain();
    stopped.flexible.length=0;
    stopped.app.updateEvStatusInput(0,true,1.6667,stopped.now());
    await publish(stopped,0,1685);
    assertNoStart(stopped);cases++;
    const tou=await fixture({contractType:'tou',touRates:[{id:'normal',name:'Normal',
      avoidGridImport:true,evChargeAllowed:true,evPvChargeAllowed:true}]});
    tou.tariff={kind:'tou',rateId:'normal',className:'normal',price:.3};
    await publish(tou,0,500);assertNoStart(tou);
    tou.setNow(tou.now()+8000);tou.app.inputUpdatedAt.pv=tou.now();
    await publish(tou,3000,-2500);
    assert(tou.flexible.some(e=>e.tokens.allowed_value===1));cases++;
    const fleet=await fixture({},2);
    await publish(fleet,3000,-2500);
    const decisions=[fleet.app.latestEvDecision,fleet.app.getExtraEv(1).latestDecision];
    assert(decisions.reduce((n,d)=>n+(d?.desiredPowerW||0),0)<=2500);
    cases++;
    const unknownHouse = await fixture();
    unknownHouse.app.evBatteryHouseReferenceW = null;
    unknownHouse.app.evSessionDetection.portfolioBaselineW = null;
    await publish(unknownHouse,2000,-5000);assertNoStart(unknownHouse);cases++;
    const curtailed = await fixture();
    curtailed.app.state.batterySoc = [99,99,99,99];
    curtailed.app.lastPublishedPvLimitPercent = 50;
    await publish(curtailed,2000,-1500);
    assert(curtailed.flexible.some(e=>e.tokens.allowed_value===1));cases++;
    const engine = req('./lib/ems-engine');
    const originalFixture = req('./test/dynamic-import-avoidance-1.5.14.test');
    const battery = engine.evaluate(originalFixture.state(),
      originalFixture.settings('dynamic_hour',{dynamicNormalAvoidGridImport:true,
        dynamicChargeDeferral:{active:true,preloadTargetSoc:70,originalTargetSoc:70,
          deadlineAt:originalFixture.at.getTime()+3600000}}),originalFixture.at);
    assert.equal(battery.totalCommandW,1500);assert.equal(battery.ordinaryDischargeFloorSoc,20);
    const withEv = await fixture();
    withEv.app.state.batterySoc=[50,50,50,50];
    withEv.batteryResult=battery;
    await publish(withEv,0,1500);
    assert.equal(battery.totalCommandW,1500);
    assertNoStart(withEv);cases++;
    console.log(JSON.stringify({cases,results},null,2));
  } finally { restore();global.Date=NativeDate; }
})().catch(error=>{console.error(error.stack);process.exitCode=1;});
