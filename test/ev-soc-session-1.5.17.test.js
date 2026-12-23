'use strict';

const assert = require('node:assert/strict');
const { fixture } = require('./ev-work-harness');
const { installVirtualClearTimeout } = require('./pv-source-harness');
const { installVirtualDate } = require('./helpers/virtual-date.cjs');

const restoreTimers = installVirtualClearTimeout();
const restoreDate = installVirtualDate();
const originalNow = Date.now;
const controls = ['current', 'mode', 'hybrid'];
const slots = [0, 1, 2, 3];
const stem = i => i ? `ev${i + 1}` : 'ev';
const card = (h, i, name, input = {}) => h.cards.get(`set_ev${i + 1}_${name}`).listener(input);
const status = (h, i, connected) => card(h, i, 'status', { connected: connected ? 'yes' : 'no', charge_current: 0 });
const soc = (h, i, value) => card(h, i, 'soc', { soc: value });
const session = (h, i) => h.app.getEvSessionDetectionRuntime(i);
const advance = (h, ms = 8000) => h.setNow(h.now() + ms);

async function apply(h) {
  await h.grid(623);
  await h.start();
  await h.flush();
}

async function setup(type) {
  const h = await fixture({ type, evs:4, batteries:0, batteryEnabled:false, chargeAllowed:true });
  for (const i of slots) {
    await h.setExternalSetting(stem(i) + 'TargetSoc', 30);
    await h.setExternalSetting(stem(i) + 'TargetTime', '07:00');
    await h.setExternalSetting(stem(i) + 'Phases', 1);
    await soc(h, i, 40);
  }
  await apply(h);
  for (const i of slots) assert.equal(session(h, i).endedReason, 'soc_target');
  return h;
}

function assertNoStart(h) {
  for (const { id, tokens } of h.flexible) {
    if (id.endsWith('_charging_allowed_updated')) assert.equal(tokens.allowed_value, 0, id);
    if (id.endsWith('_charge_current_updated')) assert.equal(tokens.charge_current, 0, id);
    if (id.endsWith('_charge_mode_updated')) assert.equal(tokens.charge_mode, 'stop', id);
  }
}

async function invalidSamples(h) {
  const prior = slots.map(i => h.app.getEvInputSnapshot(i).updatedAt.soc);
  for (const value of [[], [0], {}, false, null, '', '  ', 'invalid', -1, 101]) {
    for (const i of slots) assert.equal(await soc(h, i, value), false);
    await require('../api').setInput({ homey: { app: h.app }, body: apiFrame(slots.map(() => ({ soc: value }))) });
  }
  await apply(h);
  for (const i of slots) {
    const input = h.app.getEvInputSnapshot(i);
    assert.equal(input.updatedAt.soc, prior[i]);
    assert.equal(input.soc, 40);
  }
  assertNoStart(h);
}

async function fred(type) {
  const h = await setup(type);
  h.flexible.length = 0;
  advance(h);
  await invalidSamples(h);
  advance(h);
  for (const i of slots) {
    await status(h, i, false);
    assert.equal(session(h, i).endedLatched, false, `EV ${i+1} disconnected`);
    assert.equal(session(h, i).endedReason, 'disconnected');
  }
  h.flexible.length = 0;
  const old = h.now();
  advance(h);
  for (const i of slots) await status(h, i, true);
  await apply(h);
  assertNoStart(h);
  advance(h);
  await invalidSamples(h);
  for (const i of slots) {
    const s = h.app.getEvInstanceSettings(i);
    assert.equal(s.evSocTargetCompletionFresh, false, `EV ${i+1} previous 40% is old`);
    assert.equal(s.evTargetSoc, 30);
    assert.equal(s.evTargetTime, '07:00');
    assert(session(h, i).connectedAt > old);
    assert.equal(session(h, i).endedLatched, false, `EV ${i+1} ${type}: old 40% cannot finish the new 30% goal`);
  }
  advance(h);
  // Only one EV may start per evaluation.
  for (const i of slots) {
    await soc(h, i, 22);
    await apply(h);
    advance(h);
  }
  const report = h.app.getPublicStatus(h.app.getSettings()).evs;
  for (const i of slots) {
    const d = report[i];
    assert.equal(d.soc, 22, `EV ${i+1} ${type} current SoC`);
    assert.equal(d.targetSoc, 30);
    assert.equal(d.evSocTargetCompletionFresh, true);
    assert.equal(d.outputAllowed, true, `EV ${i+1} ${type}: ${d.reason}`);
    assert(h.flexible.some(e => e.id === `ev${i+1}_charging_allowed_updated` && e.tokens.allowed_value === 1));
    if (type !== 'mode') assert(d.outputCurrentA > 0);
    if (type !== 'current') assert.notEqual(d.outputChargeMode, 'stop');
  }
  for (const i of slots) {
    await card(h, i, 'soc_deadline', { target_soc: 65, time: '08:00', guarantee: 'yes' });
    assert.equal(h.app.getEvInstanceSettings(i).evTargetSoc, 65);
    await h.cards.get(`clear_ev${i+1}_soc_deadline_override`).listener({});
    const settings = h.app.getEvInstanceSettings(i);
    assert.equal(settings.evPlanningSource, 'settings');
    assert.equal(settings.evTargetSoc, 30);
    assert.equal(settings.evTargetTime, '07:00');
    assert.equal(session(h, i).endedLatched, false);
  }
  assert.deepEqual(h.errors, []);
}

function apiFrame(values) {
  return { ev:values[0], evs:values };
}

async function equalSoc(type, inputRoute) {
  const h = await setup(type);
  const a = h.app;
  // Establish a recent 40% receipt, then disconnect and reconnect within that
  // same timestamp. The 40% before the transition must remain ineligible.
  advance(h);
  for (const i of slots) await soc(h, i, 40);
  for (const i of slots) await status(h, i, false);
  for (const i of slots) await status(h, i, true);
  await apply(h);
  for (const i of slots) {
    assert.equal(session(h, i).endedLatched, false, `same-timestamp old SoC EV ${i+1}`);
    assert.equal(a.getEvInstanceSettings(i).evSocTargetCompletionFresh, false);
  }

  const before = slots.map(i => a.evPlanRevision[i]);
  if (inputRoute === 'API') {
    a.setInput(apiFrame(slots.map(() => ({ soc: null }))));
    assert.deepEqual(slots.map(i => a.evPlanRevision[i]), before, 'missing SoC does not count as a session receipt');
    for (const i of slots) assert.equal(a.getEvInstanceSettings(i).evSocTargetCompletionFresh, false);
    a.setInput(apiFrame(slots.map(() => ({ soc: 40 }))));
  } else {
    for (const i of slots) await soc(h, i, 40);
  }
  for (const i of slots) {
    assert.equal(a.evPlanRevision[i], before[i]+1, `first equal SoC via ${inputRoute} EV ${i+1}`);
    assert.equal(a.getEvInstanceSettings(i).evSocTargetCompletionFresh, true);
  }
  await apply(h);
  for (const i of slots) {
    assert.equal(session(h, i).endedLatched, true);
    assert.equal(session(h, i).endedReason, 'soc_target');
  }
  advance(h);
  const after = slots.map(i => a.evPlanRevision[i]);
  if (inputRoute === 'API') a.setInput(apiFrame(slots.map(() => ({ soc: 40 }))));
  else for (const i of slots) await soc(h, i, 40);
  assert.deepEqual(slots.map(i => a.evPlanRevision[i]), after, 'unchanged same-session samples request no extra work');

  for (const i of slots) await status(h, i, false);
  advance(h);
  // An API message can include both connection and SoC feedback.
  a.setInput(apiFrame(slots.map(() => ({ connected: true, soc: 22 }))));
  await apply(h);
  for (const i of slots) {
    assert.equal(session(h, i).endedLatched, false);
    assert.equal(a.getEvInstanceSettings(i).evSocTargetCompletionFresh, true);
    await h.cards.get(`end_ev${i+1}_charging_session`).listener({});
    await h.cards.get(`clear_ev${i+1}_soc_deadline_override`).listener({});
    await soc(h, i, 22);
    assert.equal(session(h, i).endedLatched, true);
    assert.equal(session(h, i).endedReason, 'flow');
  }
  await apply(h);
  const report = a.getPublicStatus(a.getSettings()).evs;
  for (const i of slots) assert.equal(report[i].outputAllowed, false);
  assert.deepEqual(h.errors, []);
}

(async () => {
  for (const type of controls) {
    await fred(type);
    await equalSoc(type, 'Flow');
    await equalSoc(type, 'API');
  }
  console.log('EV SoC session: 4 vehicles × 3 control types. Reconnect at 40% → 22%, default 30% at 07:00, unchanged Flow and API samples, clear override and explicit Flow stop.');

})().catch(error => {
  console.error(error.stack);
  process.exitCode = 1;
}).finally(() => {
  restoreTimers();
  restoreDate();
  Date.now = originalNow;
});
