'use strict';
const assert = require('node:assert/strict');
const { setup, installVirtualClearTimeout } = require('./pv-source-harness');
const api = require('../widgets/status/api');
const NativeDate = Date, originalNow = Date.now;
const START = NativeDate.parse('2026-11-17T12:00:00+01:00');
const PERIOD = 10000;
const visual = { visualSavings: '1' };
const request = (app, query = visual) => api.getStatus({ homey: { app }, query });
const restore = installVirtualClearTimeout();
global.Date = class extends NativeDate { constructor(...args) { super(...(args.length ? args : [Date.now()])); } };

async function fixture() {
  const h = await setup(undefined, { evCount: 4, evEnabled: true, ev2Enabled: true, ev3Enabled: true, ev4Enabled: true,
    hvacCount: 4, hvacEnabled: true, hvac2Enabled: true, hvac3Enabled: true, hvac4Enabled: true,
    boilerCount: 1, boilerEnabled: true }, START, 1000);
  await h.start(); await h.flush();
  const app = h.app;
  const counts = { status: 0, settings: 0, savings: 0 };
  for (const [method, key] of [['getPublicStatus', 'status'], ['getSettings', 'settings'], ['getSavingsStatus', 'savings']]) {
    const original = app[method].bind(app);
    app[method] = (...args) => { counts[key]++; return original(...args); };
  }
  return { ...h, counts };
}

async function scaling(count, staggered = false) {
  const h = await fixture(), { app, counts } = h;
  const timers = h.timers.length, settingsBefore = JSON.stringify([...h.store]);
  const commandsBefore = JSON.stringify(app.lastEmittedCommands), planBefore = app.planningCache.value.plan;
  const start = h.now();
  for (const method of ['evaluateFastNow', 'refreshControlContext', 'requestContextEvaluate'])
    app[method] = () => { throw new Error('Widget attempted control work: ' + method); };
  for (let period = 0; period < 12; period++) {
    h.setNow(start + period * PERIOD);
    app.inputUpdatedAt.grid = h.now();
    if (!count) continue;
    const queries = Array.from({ length: count }, (_, i) => ({ ...visual, planRevision: i ? 0 : -1 }));
    const before = counts.status;
    if (staggered) {
      for (let i = 0; i < count; i++) {
        h.setNow(start + period * PERIOD + i * Math.floor(PERIOD / count));
        // High-frequency P1 changes and replacement tariff Date objects must
        // not become cache-invalidating dependencies.
        app.state.gridPowerW = 500 + i;
        app.inputUpdatedAt.grid = h.now();
        if (app.latestResult?.tariff?.nextAt)
          app.latestResult.tariff = { ...app.latestResult.tariff, nextAt: new Date(app.latestResult.tariff.nextAt) };
        const reply = await request(app, queries[i]);
        assert.ok(reply.visualPlanner);
      }
    } else {
      const replies = await Promise.all(queries.map(query => request(app, query)));
      for (const [index, reply] of replies.entries()) {
        if (index) assert.notStrictEqual(reply, replies[0]);
        assert.strictEqual(reply.inputs, replies[0].inputs);
        assert.strictEqual(reply.visualPlanner, replies[0].visualPlanner);
      }
    }
    assert.equal(counts.status - before, 1, 'one shared build per expired interval');
  }
  assert.equal(counts.status, count ? 12 : 0);
  assert.equal(JSON.stringify([...h.store]), settingsBefore, 'no persistent settings writes from widgets');
  assert.equal(JSON.stringify(app.lastEmittedCommands), commandsBefore);
  assert.strictEqual(app.planningCache.value.plan, planBefore);
  assert.equal(h.timers.length, timers, 'no scheduled work from widgets');
  assert.deepEqual(h.errors, []);
  return { ...counts };
}

async function protocol() {
  const h = await fixture(), { app, counts } = h;
  const date = app.getSavingsDateKey(h.now());
  const t = h.now() - 600000;
  app.savings.today.date = date;
  app.savings.today.houseLoadHistory = [[t, 1000, t + 300000, 300000], [t + 300000, 2000, t + 600000, 300000]];
  const full = await api.getHouseLoadHistory({ homey: { app } });
  assert.equal(full.rows.length, 2);
  const [first, other, classic] = await Promise.all([
    request(app, { ...visual, historyDate: date, historyAfter: 0 }),
    request(app, { ...visual, historyDate: date, historyAfter: t }), request(app, {})]);
  assert.equal(counts.status, 1);
  assert.equal(first.visualHouseHistory.rows.length, 2);
  assert.equal(other.visualHouseHistory.rows.length, 1);
  assert.equal(classic.visualHouseHistory, undefined);
  assert.equal(classic.visualPlanner, undefined);
  assert.equal(classic.visualSavings, undefined);
  assert.strictEqual(first.inputs, classic.inputs);
  const untouched = first.inputs.gridPowerW;
  assert.throws(() => { first.inputs.gridPowerW = 99999; }, TypeError);
  first.visualSocPlan = null; first.visualHouseHistory.rows[0].powerW = 99999;
  const matching = await request(app, { ...visual, planRevision: other.visualSocPlanRevision, historyDate: date, historyAfter: t + 300000 });
  assert.equal(matching.visualSocPlan, undefined);
  assert.equal(matching.visualHouseHistory.rows.length, 0);
  assert.equal((await request(app, { ...visual, historyDate: 'old-date', historyAfter: t + 300000 })).visualHouseHistory.rows[0].powerW, 1000);
  assert.equal((await request(app)).inputs.gridPowerW, untouched);
  // Mutating the live runtime cannot change a published snapshot.
  app.state.gridPowerW = 777; app.inputUpdatedAt.grid = h.now();
  assert.equal((await request(app)).inputs.gridPowerW, untouched);
  const beforeGuard = counts.status;
  app.planningCache.wafPresentation = { active: false, peakGuardBlocked: true, guardRevision: h.now() + 1 };
  assert.equal((await request(app)).wafPresentation.peakGuardBlocked, true);
  assert.equal(counts.status, beforeGuard, 'WAF push/revision does not rebuild core status');
  app.planningCache.wafPresentation = { active: true, peakGuardBlocked: false, guardRevision: h.now() + 2 };
  assert.equal((await request(app)).wafPresentation.peakGuardBlocked, false);
  assert.equal(counts.status, beforeGuard);
  // Heartbeat event unchanged; real event immediately invalidates once.
  app.notifyEvDashboard(true); await request(app); assert.equal(counts.status, beforeGuard);
  app.notifyEvDashboard(); await Promise.all([request(app), request(app), request(app)]);
  assert.equal(counts.status, beforeGuard + 1);
  app.setSetting('dayPlanningMaxSoc', 67);
  const changed = await Promise.all([request(app), request(app)]);
  assert.equal(changed[0].visualPlanner.dayPlanningMaxSoc, 67);
  assert.equal(counts.status, beforeGuard + 2);
  const rev = changed[0].visualSocPlanRevision;
  app.planningCache.value.plan = { ...app.planningCache.value.plan, rows: [] };
  const updated = await request(app, { ...visual, planRevision: rev });
  assert.ok(updated.visualSocPlanRevision > rev); assert.deepEqual(updated.visualSocPlan.rows, []);
  assert.equal(counts.status, beforeGuard + 3);
  // No background refresh after closing all widgets; a new client receives
  // the full latest plan and history even if all old clients had cursors.
  const beforeClose = counts.status;
  h.setNow(h.now() + 3 * PERIOD); app.inputUpdatedAt.grid = h.now();
  assert.equal(counts.status, beforeClose);
  const reopened = await request(app, { ...visual, historyDate: date, historyAfter: 0 });
  assert.ok(reopened.visualSocPlan); assert.equal(reopened.visualHouseHistory.rows.length, 2);
  assert.equal(reopened.inputs.gridPowerW, 777);
  assert.equal(counts.status, beforeClose + 1);
  // Non-widget status remains live and never returns the shared snapshot.
  app.state.gridPowerW = 888;
  assert.equal(app.getPublicStatus().inputs.gridPowerW, 888);
  assert.equal((await request(app)).inputs.gridPowerW, 777);
}

async function failedBuild() {
  let fail = true, calls = 0;
  const app = { getSettings: () => ({}), getPublicStatus: () => { calls++; if (fail) throw new Error('fixture'); return {}; } };
  await assert.rejects(request(app, {}), /fixture/);
  fail = false;
  await Promise.all([request(app, {}), request(app, {})]);
  assert.equal(calls, 2, 'failed build not published; retry is shared');
}

(async () => {
  try {
    const zero = await scaling(0), one = await scaling(1), three = await scaling(3), ten = await scaling(10);
    const staggered = await scaling(10, true);
    assert.deepEqual(zero, { status: 0, settings: 0, savings: 0 });
    assert.deepEqual(three, one); assert.deepEqual(ten, one); assert.deepEqual(staggered, one);
    await protocol(); await failedBuild();
    console.log('PASS shared widget status: ' + JSON.stringify({ zero, one, three, ten, staggered }));
    console.log('PASS mixed classic/Visual, cursor isolation, immutable snapshots, EV/WAF/settings/plan invalidation, reopen, live non-widget status and failure recovery');
  } finally { restore(); global.Date = NativeDate; Date.now = originalNow; }
})().catch(error => { console.error(error.stack); process.exitCode = 1; });
