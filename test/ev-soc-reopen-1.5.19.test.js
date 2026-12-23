'use strict';

const assert = require('node:assert/strict');
const { fixture } = require('./ev-work-harness');
const { installVirtualClearTimeout } = require('./pv-source-harness');
const { installVirtualDate } = require('./helpers/virtual-date.cjs');
const { localParts } = require('../lib/homey-energy');

const restoreTimers = installVirtualClearTimeout();
const restoreDate = installVirtualDate();
const originalNow = Date.now;
const zone = 'Europe/Brussels';
const quarter = 15 * 60 * 1000;
const slots = [0, 1, 2, 3];
const card = (h, slot, id, args = {}) => h.cards.get(id.replace('ev1', `ev${slot + 1}`)).listener(args);
const sendSoc = (h, slot, soc) => card(h, slot, 'set_ev1_soc', { soc });
const session = (h, slot) => h.app.getEvSessionDetectionRuntime(slot);

async function settle(h, elapsed = 10000) {
  h.setNow(h.now() + elapsed);
  await h.grid(623);
  await h.start();
  await h.flush();
}

function setPrices(h, cheapNow) {
  const slots = [];
  for (let startMs = Date.parse('2026-12-22T00:00:00Z'); startMs < Date.parse('2026-12-24T00:00:00Z'); startMs += quarter) {
    const time = localParts(new Date(startMs), zone);
    const price = (time.minuteOfDay < 360) === cheapNow ? 0.1 : 0.4;
    slots.push({ startMs, dateKey: time.dateKey, minute: time.minuteOfDay, price });
  }
  h.app.externalEnergy = { ...h.app.externalEnergy, slots, curveUpdatedAt: h.now() };
  h.app.invalidatePlanningCache();
}

async function setup({type = 'current', evs = 1, dynamic = false} = {}) {
  const h = await fixture({type, evs, connected:false, chargeAllowed:true,
    batteries:dynamic ? 1 : 0, batteryEnabled:dynamic,
    extra:dynamic ? {contractType:'dynamic_quarter', dynamicPriceSource:'external',
      dynamicPriceSources:['external'], cheapHours:6, expensiveHours:6, evDynamicCheapMaxGridImportW:17250,
      evDynamicNormalMaxGridImportW:0, evDynamicExpensiveMaxGridImportW:0} : {}});
  h.setNow(Date.parse('2026-12-23T00:30:00Z'));
  for (let i = 0; i < evs; i++) {
    const stem = i ? `ev${i + 1}` : 'ev';
    await h.setExternalSetting(`${stem}TargetSoc`, 30);
    await h.setExternalSetting(`${stem}TargetTime`, '07:00');
    await h.setExternalSetting(`${stem}BatteryCapacityKwh`, 85.5);
    await card(h, i, 'set_ev1_status', {connected:'yes', charge_current:0});
  }
  if (dynamic) setPrices(h, true);
  await settle(h);
  return h;
}

async function assertStopped(h, slot, reason) {
  await settle(h);
  assert.equal(session(h, slot).endedReason, reason);
  assert.equal(session(h, slot).endedLatched, true);
  assert.equal(h.app.getPublicStatus(h.app.getSettings()).evs[slot].outputAllowed, false);
}

async function fred(type) {
  const h = await setup({type, evs:4, dynamic:true});
  for (const i of slots) await sendSoc(h, i, 40);
  for (const i of slots) await assertStopped(h, i, 'soc_target');

  for (const i of slots) {
    await sendSoc(h, i, null);
    await sendSoc(h, i, -1);
    await sendSoc(h, i, 30);
    await assertStopped(h, i, 'soc_target');
  }
  for (const i of slots) {
    h.flexible.length = 0;
    if (i === 0 && type === 'mode') h.app.setInput({ev:{soc:26}});
    else if (i % 2 === 0) await sendSoc(h, i, 26);
    else {
      const evs = Array(4).fill(null);
      evs[i] = {soc:26};
      h.app.setInput({evs});
    }
    if (i < 3) assert.equal(session(h, i + 1).endedLatched, true, 'another EV stays stopped');
    await settle(h);
    const status = h.app.getPublicStatus(h.app.getSettings()).evs[i];
    const decision = i === 0 ? h.app.latestEvDecision : h.app.getExtraEv(i).latestDecision;
    assert.equal(status.soc, 26);
    assert.equal(status.targetSoc, 30);
    assert.equal(status.planningSource, 'settings');
    assert.equal(localParts(new Date(decision.deadlineAt), zone).minuteOfDay, 420);
    assert.equal(session(h, i).endedLatched, false, `${type} EV ${i + 1}: fresh 26% must reopen the 30% goal`);
    assert.equal(status.outputAllowed, true, status.reason);
    assert(h.flexible.some(e => e.id === `ev${i + 1}_charging_allowed_updated` && e.tokens.allowed_value === 1));
    if (type !== 'mode') assert(status.outputCurrentA > 0);
    if (type !== 'current') assert.notEqual(status.outputChargeMode, 'stop');
    await sendSoc(h, i, 30);
    await assertStopped(h, i, 'soc_target');
    await card(h, i, 'set_ev1_status', {connected:'no', charge_current:0});
    await settle(h);
  }
  assert.deepEqual(h.errors, []);
}

async function tariffStillBlocks() {
  const h = await setup({dynamic:true});
  await sendSoc(h, 0, 40);
  await assertStopped(h, 0, 'soc_target');
  setPrices(h, false);
  h.flexible.length = 0;
  await sendSoc(h, 0, 26);
  await settle(h);
  assert.equal(session(h, 0).endedLatched, false);
  assert.equal(h.app.latestEvDecision.selectedTariff, false);
  assert.equal(h.app.lastPublishedEvAllowed, false);
  assert(!h.flexible.some(e => e.tokens.allowed_value === 1 || e.tokens.charge_current > 0));
}

async function explicitStop({afterGoal = false} = {}) {
  const h = await setup();
  if (afterGoal) {
    await sendSoc(h, 0, 40);
    await assertStopped(h, 0, 'soc_target');
  }
  await card(h, 0, 'end_ev1_charging_session');
  await sendSoc(h, 0, 26);
  await assertStopped(h, 0, 'flow');
}

async function completedEnergy() {
  const h = await setup();
  await card(h, 0, 'set_ev1_energy_deadline', {energy:.01, time:'07:00', guarantee:'yes'});
  await settle(h);
  for (let i = 0; i < 8; i++) {
    h.setNow(h.now() + 1000);
    await card(h, 0, 'set_ev1_status', {connected:'yes', charge_current:16});
    await h.flush();
  }
  await assertStopped(h, 0, 'energy_target');
  const before = h.app.evEnergyPlans[0].remainingKwh;
  await sendSoc(h, 0, 26);
  await assertStopped(h, 0, 'energy_target');
  assert.equal(h.app.evEnergyPlans[0].remainingKwh, before);
}

async function otherSocModes() {
  const h = await setup({evs:3});
  await sendSoc(h, 0, 40);
  await assertStopped(h, 0, 'soc_target');
  await h.setExternalSetting('evSocEnabled', false);
  await settle(h);
  const withoutSoc = h.app.lastPublishedEvAllowed;
  h.app.setInput({ev:{soc:26}});
  await settle(h);
  assert.equal(h.app.getEvSocFreshness(0).fresh, false);
  assert.equal(h.app.lastPublishedEvAllowed, withoutSoc);

  await card(h, 1, 'set_ev1_soc_deadline', {target_soc:30, time:'07:00', guarantee:'yes'});
  await sendSoc(h, 1, 40);
  await assertStopped(h, 1, 'soc_target');
  await sendSoc(h, 1, 26);
  await assertStopped(h, 1, 'soc_target');

  await card(h, 2, 'set_ev1_session_override', {mode:'emergency'});
  await sendSoc(h, 2, 100);
  await assertStopped(h, 2, 'soc_target');
  await sendSoc(h, 2, 26);
  await assertStopped(h, 2, 'soc_target');
}

(async () => {
  for (const type of ['current', 'mode', 'hybrid']) await fred(type);
  await tariffStillBlocks();
  await explicitStop();
  await explicitStop({afterGoal:true});
  await completedEnergy();
  await otherSocModes();
  console.log('EV SoC recovery: 4 slots × 3 control types, 30% by 07:00 and fresh 26%, tariff gates, explicit stop, kWh completion and other SoC modes.');
})().catch(error => {
  console.error(error.stack);
  process.exitCode = 1;
}).finally(() => {
  restoreTimers();
  restoreDate();
  Date.now = originalNow;
});
