'use strict';

const { localDateTimeUtcMs, inferIntervalMinutes } = require('../../lib/homey-energy');
const inputWarnings = require('../../lib/input-warnings');
const deviceStatus = require('../../lib/widget-device-status');
const { batteryPowerLimits } = require('../../lib/ems-engine');
const { buildWidgetTouTimeline, widgetTouSignature } = require('../../lib/widget-tou-timeline');
const { shiftKey, createHistoryCache } = require('../../lib/savings-history');
const { calibrateEnergy, addDays } = require('../../lib/savings');
const { rollingRange, readCategory } = require('../../lib/savings-flow');

// One application-wide, demand-driven status snapshot, independent of clients.
// All builders below are synchronous: no await/yield can interleave two builds
// in Node's event loop (single-flight). No work is scheduled on a cache miss.
const STATUS_TTL_MS = 10_000;
const widgetStatusCache = new WeakMap();

function freezeOwned(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) freezeOwned(child);
  }
  return value;
}
function immutableCopy(value) {
  // getPublicStatus can contain references to mutable EMS/guard/runtime objects.
  // Detach once per shared build, never freeze an object owned by the engine.
  return freezeOwned(structuredClone(value));
}

// Structural changes are rare relative to P1. Never use latestResult, the
// P1 timestamp, the planning dirty generation or a live power as a cache key.
function statusSignals(app) {
  const plan = app.planningCache?.value?.plan;
  const tariff = app.latestResult?.tariff;
  return [app.settingsCache, app.widgetStatusSettingsRevision, app.widgetStatusEvRevision,
    app.hvacConfigRevision,
    app.evDeadlineGoalRevision?.[0], app.evDeadlineGoalRevision?.[1],
    app.evDeadlineGoalRevision?.[2], app.evDeadlineGoalRevision?.[3],
    app.evSessionOverride?.mode, app.extraEvInstances?.[0]?.sessionOverride?.mode,
    app.extraEvInstances?.[1]?.sessionOverride?.mode, app.extraEvInstances?.[2]?.sessionOverride?.mode,
    app.displayLanguage?.(), app.homey?.clock?.getTimezone?.(),
    app.homeyEnergy?.slots, app.homeyEnergy?.lastUpdatedAt,
    app.externalEnergy?.slots, app.externalEnergy?.curveUpdatedAt,
    app.externalEnergy2?.slots, app.externalEnergy2?.curveUpdatedAt,
    plan, plan?.rows, app.planningCache?.lastCalculatedAt,
    tariff?.rateId, tariff?.className, Number(tariff?.nextAt) || 0,
    Boolean(app.latestResult?.safetySocRecoveryActive), Boolean(app.balanceMonitor?.warningActive), ...deviceStatus.signals(app)];
}

// Only watch receipts for warnings that were actually present in the snapshot.
// A valid recovery clears a stale/missing diagnostic promptly; ordinary P1,
// SOC and temperature updates never invalidate an otherwise healthy cache.
function warningReceipt(app, id) {
  const times = app.inputUpdatedAt || {};
  if (['grid', 'pv', 'forecast', 'forecastTomorrow'].includes(id)) return times[id];
  if (id === 'hvac:outdoor') return times.hvac?.outdoorTemperature;
  const battery = /^battery([1-8]):soc$/.exec(id);
  if (battery) return times.batterySoc?.[Number(battery[1]) - 1];
  const device = /^(ev|hvac)([1-9]|10):(soc|current|room|mode|setpoint)$/.exec(id);
  if (!device) return undefined; // e.g. prices: covered by source revisions
  const [, type, number, field] = device;
  const index = Number(number) - 1;
  const extra = index ? (type === 'ev' ? app.extraEvInstances : app.extraHvacInstances)?.[index - 1] : null;
  const updatedAt = index ? extra?.updatedAt : times[type];
  const seen = index ? extra?.seen : app.inputSeen?.[type];
  if (field === 'mode' || field === 'setpoint') return Boolean(seen?.[field]);
  return updatedAt?.[field === 'current' ? 'chargeCurrent' : field === 'room' ? 'roomTemperature' : field];
}

function getSharedStatus(app, now) {
  const saved = widgetStatusCache.get(app);
  // Set these RAM-only revisions on first use, not at app startup. Existing
  // settings and EV notification paths can then signal genuine changes.
  app.widgetStatusSettingsRevision ??= 0;
  app.widgetStatusEvRevision ??= 0;
  const signals = statusSignals(app);
  // Grid readiness is the only hard input prerequisite. Reuse the existing
  // lightweight, read-only freshness check with the saved settings snapshot.
  if (saved && now >= saved.at && now - saved.at < STATUS_TTL_MS
    && signals.every((value, index) => Object.is(value, saved.signals[index]))
    && app.getGridFreshness?.(saved.settings, now)?.fresh === saved.gridFresh
    && !saved.warningReceipts.some(([id, receipt]) => !Object.is(receipt, warningReceipt(app, id)))) return saved;
  const settings = app.getSettings();
  const status = deviceStatus.project(app.getPublicStatus(settings));
  status.inputWarnings = inputWarnings.collect(app, status, settings, now);
  const next = { at: now, settings, status: immutableCopy(status),
    signals: statusSignals(app), gridFresh: app.getGridFreshness?.(settings, now)?.fresh,
    warningReceipts: status.inputWarnings.map(warning => [warning.id, warningReceipt(app, warning.id)]),
    visual: null, classic: null };
  // Publish only a completely built snapshot. A thrown build is retried by
  // the next request rather than leaving a partially published cache entry.
  widgetStatusCache.set(app, next);
  return next;
}

// Share the last display calculation across widget instances. This cache is
// read only and is never used by the EMS or the P1 control loop.
const widgetTouCache = new WeakMap();
function getWidgetTouTimeline(app, settings, now) {
  const signature = widgetTouSignature(settings);
  const saved = widgetTouCache.get(app);
  if (saved && saved.signature === signature && now >= saved.at && now - saved.at < 60_000) return saved.rows;
  const rows = buildWidgetTouTimeline(settings, now, 49);
  // Keep the exact resolved permissions in the existing minute cache as well.
  // Forecast context must not depend on optional display-row properties.
  const policies = rows.map(row => ({ startAt: row.startAt, endAt: row.endAt,
    rateId: row.rateId, className: row.className,
    avoidGridImport: row.avoidGridImport,
    nightChargeAllowed: row.nightChargeAllowed, dayChargeAllowed: row.dayChargeAllowed,
    lowForecastBatterySave: row.lowForecastBatterySave,
    lowForecastDischargeToTarget: row.lowForecastDischargeToTarget,
    highForecastBatterySave: row.highForecastBatterySave,
    highForecastDischargeToTarget: row.highForecastDischargeToTarget }));
  widgetTouCache.set(app, { signature, at: now, rows: freezeOwned(rows), policies: freezeOwned(policies) });
  return rows;
}

// Cache only the *presentation* price curves. The EMS planner never reads
// this cache. A fresh source-array reference/revision or source selection
// invalidates immediately, while unchanged arrays are converted at most once
// a minute. This also avoids allocating hundreds of display points on each
// 10-second status request (classic and Visual Look widgets share the cache).
const widgetPriceCurveCache = new WeakMap();
function getWidgetPriceCurves(app, sources, settings, now) {
  const timezone = settings.timezone || 'UTC';
  const inputs = (Array.isArray(sources) ? sources : []).map(item => {
    const state = item.source === 'homey' ? app.homeyEnergy
      : item.source === 'external2' ? app.externalEnergy2 : app.externalEnergy;
    return { source: item.source, name: item.name, slots: state?.slots || [],
      revision: item.source === 'homey' ? state?.lastUpdatedAt : state?.curveUpdatedAt };
  });
  const previous = widgetPriceCurveCache.get(app);
  if (previous && previous.timezone === timezone && now >= previous.at && now - previous.at < 60_000
    && previous.inputs.length === inputs.length && inputs.every((item, index) => {
      const saved = previous.inputs[index];
      return item.source === saved.source && item.name === saved.name
        && item.slots === saved.slots && item.revision === saved.revision
        && item.slots.length === saved.length;
    })) return previous.curves;

  const curves = inputs.map(item => {
    // Graph the received prices only: no resampling, re-ranking or planner work.
    const rows = item.slots;
    const intervalMinutes = inferIntervalMinutes(rows, 15);
    const points = [];
    for (const row of rows) {
      const start = row.startMs ?? localDateTimeUtcMs(row.dateKey,
        `${Math.floor(row.minute / 60)}:${String(row.minute % 60).padStart(2, '0')}`, timezone);
      const at = Number(start);
      if (start != null && at + intervalMinutes * 60_000 > now && at < now + 120 * 3_600_000)
        points.push([at, Number(row.price)]);
    }
    return { source: item.source, name: item.name, intervalMinutes, normalized: false, points };
  }).filter(curve => curve.points.length);
  widgetPriceCurveCache.set(app, { at: now, timezone,
    inputs: inputs.map(item => ({ source: item.source, name: item.name, slots: item.slots,
      revision: item.revision, length: item.slots.length })), curves: freezeOwned(curves) });
  return curves;
}

// Visual Look uses the same existing Savings ledger as the original Savings widget.
// Deliver lightweight snapshots with /status as a fallback for dashboards where
// separately requested historic widget endpoints do not reach the iframe.
// No new P1 listener, settings field, scheduler, or controller work is introduced.
const visualSavingsSnapshots = new WeakMap();
const VISUAL_SAVINGS_PERIODS = Object.freeze({ day: 1, week: 7, month: 30, year: 365, total: 1827 });
function getVisualEvSavingsPeriod(app, settings, today, days, count) {
  const records = {};
  if (count === 0) return records;
  // One shared daily-ledger aggregate per period, for all configured EVs.
  // No selected-period query, live charger connection or separate EV request.
  const range = rollingRange(today, days, 'days');
  app.savingsHistoryCache ||= createHistoryCache();
  const aggregate = app.savingsHistoryCache.sum(app.savings?.history || {}, range, today);
  if (app.savings?.today && today >= range.startKey && today < range.endKey)
    addDays(aggregate, calibrateEnergy(app.savings.today));
  for (const ev of ['all', ...Array.from({ length: count }, (_, i) => String(i + 1))]) {
    const solar = readCategory(aggregate, 'ev_savings', { ev, settings });
    const grid = readCategory(aggregate, 'ev_grid', { ev, settings });
    records[ev] = { ...solar, pvKwh: solar.kwh, gridKwh: grid.kwh,
      gridCost: grid.value_available ? grid.value : null,
      grid_value_available: grid.value_available };
  }
  return records;
}

function getVisualSavingsSnapshot(app, now, settings) {
  const today = typeof app.getSavingsDateKey === 'function' ? app.getSavingsDateKey(now) : new Date(now).toISOString().slice(0, 10);
  const count = Math.max(0, Math.min(4, typeof app.getEvCount === 'function' ? app.getEvCount(settings) : Number(settings.evCount) || 0));
  const signature = JSON.stringify([count, settings.evConsumptionKwhPer100Km, settings.ev2ConsumptionKwhPer100Km,
    settings.ev3ConsumptionKwhPer100Km, settings.ev4ConsumptionKwhPer100Km]);
  const cached = visualSavingsSnapshots.get(app);
  if (cached && cached.date === today && cached.signature === signature
    && now - cached.at >= 0 && now - cached.at < 60000) return cached.value;
  const periods = {}, evPeriods = {}, evErrors = {};
  // getSavingsStatus uses the existing RAM history cache; never re-read a
  // persisted ledger from the Homey settings API and never compute on P1.
  for (const [name, days] of Object.entries(VISUAL_SAVINGS_PERIODS)) {
    const row = app.getSavingsStatus({ period: days === 1 ? 'day' : 'rolling', days });
    // Keep the status reply small. These are precisely the fields consumed by
    // the Visual Look savings amounts, costs and per-category breakdown.
    periods[name] = {
      period: row.period, startDate: row.startDate, endDate: row.endDate,
      currencySymbol: row.currencySymbol, periodSavings: row.periodSavings,
      actualCost: row.actualCost, grossImportCost: row.grossImportCost,
      directPv: row.directPv, pvBatteryHome: row.pvBatteryHome,
      pvExport: row.pvExport, loadShift: row.loadShift,
      directGrid: row.directGrid, unattributedGrid: row.unattributedGrid,
      batteryCharging: row.batteryCharging,
      importedEnergyToday: row.importedEnergyToday,
    };
    try {
      evPeriods[name] = getVisualEvSavingsPeriod(app, settings, today, days, count);
    } catch (error) {
      // Keep the independently valid house snapshot and normal EMS status.
      evErrors[name] = String(error?.message || error);
    }
  }
  // Closed *previous calendar day* from the SAME already-loaded Savings ledger.
  // Category totals are a historical demand proxy, not 24-hour P1 house samples.
  // In particular, battery *charging* kWh must not count as household usage.
  const yesterdayKey = shiftKey(today, -1);
  const closedDay = app.savings?.history?.[yesterdayKey];
  let yesterdayHouseDemand = null;
  if (closedDay && typeof closedDay === 'object') {
    const calibrated = calibrateEnergy(closedDay);
    const buckets = ['directGridKwh', 'unattributedGridKwh', 'directPvKwh', 'pvBatteryHomeKwh'];
    const allFinite = buckets.every(key => Number.isFinite(Number(calibrated[key])));
    const kwh = buckets.reduce((sum, key) => sum + Math.max(0, Number(calibrated[key]) || 0), 0);
    if (allFinite && kwh >= 0.25 && kwh < 300) {
      yesterdayHouseDemand = { date: yesterdayKey, kwh: Math.round(kwh * 100) / 100,
        source: 'savings-categories', approximate: true };
    }
  }
  const value = immutableCopy({ updatedAt: now, periods, evPeriods, yesterdayHouseDemand,
    ...(Object.keys(evErrors).length ? { evErrors } : {}) });
  visualSavingsSnapshots.set(app, { at: now, date: today, signature, value });
  return value;
}

// One compact snapshot per actual cached plan; never invoke the planner here.
const visualPlans = new WeakMap();
function getVisualSocPlanSnapshot(app) {
  const plan = app.planningCache?.value?.plan;
  const previous = visualPlans.get(app);
  const calculatedAt = app.planningCache?.lastCalculatedAt;
  if (previous && previous.plan === plan && previous.rows === plan?.rows && previous.calculatedAt === calculatedAt)
    return previous.snapshot;
  const revision = Math.max(Date.now(), (previous?.snapshot.revision || 0) + 1);
  const snapshot = { revision, rows: (plan?.rows || []).filter(row => row?.plannedNetCharge).map(row => ({
    startAt: Number(row.plannedStartAt ?? row.startAt), endAt: Number(row.plannedEndAt ?? row.endAt),
    plannedChargeW: Number(row.plannedChargeW) || 0, plannedEnergyKwh: Number(row.plannedEnergyKwh) || 0,
    targetSoc: plan.targetSoc, plannedNetCharge: true,
  })) };
  freezeOwned(snapshot);
  visualPlans.set(app, { plan, rows: plan?.rows, calculatedAt, snapshot });
  return snapshot;
}

function buildPresentation(app, base, settings, now, visualRequest) {
  const status = {};
  if (visualRequest) {
    try {
      status.visualSavings = getVisualSavingsSnapshot(app, now, settings);
    } catch (error) {
      // This is optional presentation data. A ledger failure must never
      // prevent /status or HomeFlux's core battery controls from responding.
      status.visualSavingsError = String(error?.message || error);
    }
  }
  // Visual Look: use the exact cached planner classification for every
  // available 15/60-minute interval. Never infer the color from a different
  // price source, re-rank prices, or change the actual EMS control logic.
  // The classic widget does not request this optional presentation payload.
  const contract = String(settings.contractType || '');
  if (visualRequest) {
    const knownSocs=base.inputs?.batterySoc;
    const batteryLimits = Array.from({length:Math.max(0,Math.min(8,Number(settings.batteryCount)||0))}, (_,i)=>i)
      .filter(i=>!Array.isArray(knownSocs)||(knownSocs[i]!==null&&knownSocs[i]!==undefined
        &&Number.isFinite(Number(knownSocs[i]))&&Number(knownSocs[i])>=0&&Number(knownSocs[i])<=100))
      .map(i=>batteryPowerLimits(settings,i));
    // Presentation-only planner context, reusing the already-read settings.
    // These fields are intentionally not part of the classic status widget.
    status.visualPlanner = structuredClone({
      forecastSettings: Object.fromEntries(["timezone", "expectedEnergyNeedKwh", "peakReserveTargetSoc", "peakReserveKwh", "peakReservePercent", "peakReserveNightEnabled", "sunnyMonthsMinSocEnabled", "sunnyMonthsMinSoc", "cheapHours", "expensiveHours", "peakSoftMarginW", "fixedChargeWindowStart", "fixedChargeWindowEnd", "peakReserveMonth1", "peakReserveMonth2", "peakReserveMonth3", "peakReserveMonth4", "peakReserveMonth5", "peakReserveMonth6", "peakReserveMonth7", "peakReserveMonth8", "peakReserveMonth9", "peakReserveMonth10", "peakReserveMonth11", "peakReserveMonth12"].map(key=>[key,settings[key]])),
      solarTargetTime: String(settings.solarTargetTime || '17:00'),
      nightTargetTime: String(settings.nightTargetTime || '07:00'),
      dayPlanningMaxSoc: Number(settings.dayPlanningMaxSoc ?? settings.maxSoc ?? 100),
      nightPlanningMaxSoc: Number(settings.nightPlanningMaxSoc ?? settings.maxSoc ?? 100),
      maxSoc: Number(settings.maxSoc ?? 100),
      // Read-only policy context, only in Visual Look's optional status.
      // Never used by the controller, planning or the classic widget.
      forcedMode: String(settings.forcedMode || 'auto'),
      maxTotalChargeW: Math.min(Number(settings.maxTotalChargeW ?? 6000),
        batteryLimits.reduce((sum,item)=>sum+item.maxCharge,0)),
      batteryNightPlan: settings.batteryNightPlan === true,
      chargeStrategy: settings.chargeStrategy,
      expectedEnergyNeedKwh: settings.expectedEnergyNeedKwh,
      peakReserveMonths: Array.from({length:12}, (_,i) => Boolean(settings['peakReserveMonth'+(i+1)])),
      sunnyOverrideDate: String(app.lowForecastSunnyOverrideDate || ''),
      maxTotalDischargeW: Math.min(Number(settings.maxTotalDischargeW ?? 2500),batteryLimits.reduce((sum,item)=>sum+item.maxDischarge,0)),
      nightHysteresisEnabled: settings.nightHysteresisEnabled !== false,
    });
  }
  if (visualRequest && contract === 'fixed') {
    // An actual fixed contract has a known constant future rate.
    const startAt=Math.floor(now / 86400000) * 86400000;
    status.tariffTimeline=[{startAt,endAt:startAt+3*86400000,className:'normal',
      label:String(base.tariff?.label || 'Vast tarief'),price:Number(settings.fixedImportPrice),
      nightChargeAllowed:true,dayChargeAllowed:true}];
    status.tariffTimelineSource='configured-fixed';
  }
  if (visualRequest && contract === 'tou') {
    try {
      // Fixed multi-rate contracts: the same engine that decides the live
      // tariff also supplies every upcoming transition. A hard-coded
      // weekday/weekend schedule would be incorrect for user customizations.
      status.tariffTimeline = getWidgetTouTimeline(app, settings, now);
      status.visualPlanner.tariffPolicies = widgetTouCache.get(app).policies;
      status.tariffTimelineSource = 'configured-tou';
    } catch (error) {
      status.tariffTimeline = [];
      status.tariffTimelineError = String(error?.message || error);
    }
  }
  if (visualRequest && ['dynamic','dynamic_quarter','dynamic_hour'].includes(contract)) {
    try {
      const rows = app.getHomeyEngineTariffTimeline(settings, new Date(now));
      status.tariffTimeline = Array.isArray(rows) ? rows.map(row => ({
        startAt: row.startMs, endAt: row.endMs,
        className: row.className, price: row.price,
        intervalMinutes: row.intervalMinutes,
      })) : [];
      status.tariffTimelineSource = app.getPriceSelectionSnapshot()?.selection?.source || 'none';
    } catch (error) {
      // A missing price selection must never block /status or the EMS.
      status.tariffTimeline = [];
      status.tariffTimelineError = String(error?.message || error);
    }
  }
  // A selected source may contain future prices without covering the current
  // slot. Keep its available curve visible; planning readiness stays unchanged.
  if (visualRequest) {
    status.priceCurves = getWidgetPriceCurves(app, base.priceData?.sources, settings, now);
  } else {
    // Preserve the classic curve calculation and payload; cache it once per
    // shared status period rather than allocating it per client.
    status.priceCurves = (base.priceData?.sources || []).map(item => {
      // Graph the received rows, never resampled or aligned planning rows.
      const rows = (item.source === 'homey' ? app.homeyEnergy : item.source === 'external2' ? app.externalEnergy2 : app.externalEnergy)?.slots || [];
      const intervalMinutes = inferIntervalMinutes(rows, 15);
      const timedRows = rows.map(row => ({...row, startMs: row.startMs ?? localDateTimeUtcMs(row.dateKey, `${Math.floor(row.minute/60)}:${String(row.minute%60).padStart(2,'0')}`, settings.timezone || 'UTC')}));
      return { source: item.source, name: item.name, intervalMinutes, normalized: false, points: timedRows
        .filter(row => row.startMs != null && Number(row.startMs) + intervalMinutes * 60000 > now && Number(row.startMs) < now + 120 * 3600000)
        .map(row => [Number(row.startMs), Number(row.price)]) };
    }).filter(curve => curve.points.length);
  }
  return freezeOwned(status);
}

module.exports = {
  async getVisualWidgetProfile({ homey, query }) {
    return require('../../lib/visual-widget-profiles').get(homey,String(query?.name||'medium'));
  },
  async getHouseLoadHistory({ homey }) {
    // Purely read-only, already sampled in the standard P1/Savings path.
    return homey.app.getVisualHouseLoadHistory();
  },
  // Savings is demand-driven by Visual Look and cached in the widget browser.
  // These read-only endpoints do not run the EMS controller or change settings.
  async getSavings({ homey, query }) {
    const days = [1, 7, 30, 365, 1827].includes(Number(query?.days)) ? Number(query.days) : 1;
    const requestedPeriod = String(query?.period || '');
    // Exactly the same period contract as the original Savings widget:
    // a rolling range is always requested explicitly for 7/30/365 days.
    const period = requestedPeriod === 'rolling' || days !== 1 ? 'rolling' : 'day';
    return homey.app.localizeDisplay(homey.app.getSavingsStatus({ period, days }));
  },
  async getEvSavings({ homey, query }) {
    const days = [1, 7, 30, 365, 1827].includes(Number(query?.days)) ? Number(query.days) : 1;
    const ev = ['all', '1', '2', '3', '4'].includes(String(query?.ev)) ? String(query.ev) : 'all';
    const category = query?.category === 'ev_grid' ? 'ev_grid' : 'ev_savings';
    return homey.app.localizeDisplay(homey.app.getSavingsCategory({ category, ev, count: days, unit: 'days', format: 'kwh_price' }));
  },
  async getStatus({ homey, query }) {
    const app = homey.app;
    const now = Date.now();
    const shared = getSharedStatus(app, now);
    const visualRequest = query?.visualSavings === '1' || query?.visualSavings === 1 || query?.visualSavings === true;
    // Lazily build the requested representation. Classic-only dashboards do
    // not cause Visual Look ledger or forecast-context calculations.
    const kind = visualRequest ? 'visual' : 'classic';
    shared[kind] ||= buildPresentation(app, shared.status, shared.settings, now, visualRequest);
    const status = { ...shared.status, ...shared[kind] };
    // WAF has an existing immediate push event. Also honour the current guard
    // revision on a GET (including new clients and missed events), without
    // rebuilding the full snapshot on every P1 room update.
    const liveWaf = app.planningCache?.wafPresentation;
    if (liveWaf && (liveWaf.guardRevision !== status.wafPresentation?.guardRevision
      || liveWaf.peakGuardBlocked !== status.wafPresentation?.peakGuardBlocked)) {
      if (!shared.waf || shared.waf.guardRevision !== liveWaf.guardRevision
        || shared.waf.peakGuardBlocked !== liveWaf.peakGuardBlocked)
        shared.waf = immutableCopy(liveWaf);
      status.wafPresentation = shared.waf;
    }
    if (visualRequest) {
      // The plan cache already has its own revision. Check it independently,
      // and never store a client's revision or history cursor in shared state.
      const plan = getVisualSocPlanSnapshot(app);
      status.visualSocPlanRevision = plan.revision;
      if (Number(query?.planRevision) !== plan.revision) status.visualSocPlan = plan;
      if (query?.historyAfter !== undefined && typeof app.getVisualHouseLoadHistory === 'function')
        status.visualHouseHistory = app.getVisualHouseLoadHistory({ date: query.historyDate, after: query.historyAfter });
    } else {
      // A small request-owned array preserves the classic endpoint's envelope.
      status.priceCurves = status.priceCurves.slice();
    }
    return status;
  },
};
