'use strict';

const assert = require('node:assert/strict');

// Keep seven evidence days in one season, including near month boundaries.
const NativeDate = Date;
const testNow = NativeDate.parse('2026-12-15T12:00:00Z');
global.Date = class extends NativeDate {
  constructor(...args) { super(...(args.length ? args : [testNow])); }
  static now() { return testNow; }
};
process.on('exit', () => { global.Date = NativeDate; });

const Module = require('node:module');
const originalLoad = Module._load;
Module._load = function load(request, parent, isMain) {
  if (request === 'homey') return { App: class App {} };
  if (request === 'homey-api') return { HomeyAPI: {} };
  return originalLoad.call(this, request, parent, isMain);
};
const HomeFluxEmsApp = require('../app');
Module._load = originalLoad;

function appWithSettings(overrides = {}) {
  const app = Object.create(HomeFluxEmsApp.prototype);
  const store = {
    batteryCount: 1,
    totalCapacityKwh: 20,
    minSoc: 10,
    safetySoc: 15,
    maxSoc: 100,
    batterySaveDischargeAboveSoc: 100,
    commandDeadbandW: 25,
    gridZeroMinW: -5,
    gridZeroMaxW: 25,
    gridControlWindowSeconds: 0,
    commandIntervalSeconds: 10,
    adaptiveLiveControlEnabled: true,
    adaptiveSetpointDeltaW: 1000,
    adaptiveSetpointWindowSeconds: 15,
    pvDeltaThresholdW: 100,
    pvCommandIntervalSeconds: 10,
    expectedEnergyNeedKwh: 20,
    lowForecastSelfConsumptionMinKwh: 5,
    lowForecastFixedEnabled: true,
    lowForecastAutoSunnyEnabled: true,
    lowForecastAutoSunnySoc: 90,
    lowForecastAutoSunnyMinutes: 10,
    autoTuneMinConfidencePercent: 95,
    balanceEnabled: false,
    balanceDeadbandPct: 1,
    balanceStrength: 0.2,
    solarTargetTime: '17:00',
    nightTargetTime: '07:00',
    evCount: 1,
    evEnabled: true,
    evName: 'Test EV',
    evControlType: 'current',
    evCommandIntervalSeconds: 10,
    evFeedbackTolerancePercent: 10,
    evSkipFeedbackValidation: false,
    evModeSmartCurrentA: 6,
    evModeStandardCurrentA: 16,
    evMinCurrentA: 6,
    evMaxCurrentA: 32,
    evPhases: 1,
    ...overrides,
  };
  app.settingsCache = { ...store, timezone: 'Europe/Brussels' };
  app.homey = {
    clock: { getTimezone: () => 'Europe/Brussels' },
    settings: {
      get: key => Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null,
      set: (key, value) => { store[key] = value; app.settingsCache[key] = value; },
    },
  };
  app.setSetting = (key, value) => { store[key] = value; app.settingsCache[key] = value; };
  app.getSettings = () => ({ ...app.settingsCache, timezone: 'Europe/Brussels' });
  app.autoTuneRuntime = app.createAutoTuneRuntime();
  app.extraEvInstances = Array.from({ length: 3 }, () => ({ state:{}, seen:{}, updatedAt:{}, lastPublishedChargeMode:'' }));
  app.lastPublishedEvChargeMode = '';
  app.state = {
    gridPowerW: 0,
    pvPowerW: 0,
    forecastDailyMaxKwh: null,
    forecastDailyMaxDate: '',
    batterySoc: [50, null, null, null, null, null, null, null],
    lastTotalCommandW: 0,
    evSoc: null,
    evConnected: false,
    evChargeCurrentA: 0,
  };
  app.inputSeen = {
    grid: false,
    pv: false,
    batterySoc: [true, false, false, false, false, false, false, false],
    ev: { soc: false, connected: false, chargeCurrent: false },
  };
  app.inputUpdatedAt = {
    grid: 0,
    pv: 0,
    batterySoc: Array(8).fill(0),
    ev: { soc: 0, connected: 0, chargeCurrent: 0 },
  };
  app.lowForecastSunnyOverrideDate = '';
  app.error = () => {};
  return { app, store };
}

// v1.2.28 evidence is deliberately explicit. Legacy forecast/SoC-only rows
// must not masquerade as measured PV history. Keep each original scenario,
// supplying seven recent complete days where its updated policy needs them.
function evidenceDays(rows, overrides={}) {
  const today=new Date();today.setUTCHours(12,0,0,0);
  return Array.from({length:Math.max(7,rows.length)},(_,i)=>{
    const row=rows[i%rows.length],date=new Date(today);date.setUTCDate(date.getUTCDate()-Math.max(7,rows.length)+i);
    return {evidenceVersion:2,season:require('../lib/autotune-planning').season(date.toISOString()),reliableHours:24,
      goalSoc:100,pvProductionKwh:row.forecastKwh??8,directPvEstimateKwh:1,exportKwh:0,
      expensiveHours:4,expensiveReliableHours:4,expensiveUncoveredKwh:3,expensiveMinSoc:row.minObservedSoc??29,protectedFloorSoc:15,
      ...row,...overrides,dateKey:date.toISOString().slice(0,10)};
  });
}

// No extra polling structure: recommendations are derived from compact aggregates.
{
  const { app } = appWithSettings();
  assert.equal(app.autoTuneRuntime.grid.samples, 0);
  for (let i = 0; i < 40; i += 1) app.noteAutoTuneGridSample(i % 2 ? 320 : 0, 1_000_000 + i * 1000);
  const recs = app.getAutoTuneRecommendations();
  assert.ok(recs.some(item => item.settingKey === 'commandDeadbandW'), 'noisy P1 should recommend a larger deadband');
  assert.ok(recs.some(item => item.settingKey === 'gridControlWindowSeconds'), 'noisy P1 should recommend smoothing');
}

// Slow EV feedback can recommend a longer non-safety command interval.
{
  const { app } = appWithSettings();
  const ev = app.autoTuneRuntime.ev[0];
  ev.responseSamples = 12;
  ev.responseEwmaMs = 42_000;
  ev.errorSamples = 12;
  ev.errorEwmaPercent = 2;
  const rec = app.getAutoTuneRecommendations().find(item => item.settingKey === 'evCommandIntervalSeconds');
  assert.ok(rec, 'slow EV confirmation should produce a command interval recommendation');
  assert.ok(rec.recommended >= 40);
}

// Mode-only feedback learns the actual Smart mode current estimate.
{
  const { app } = appWithSettings({ evControlType: 'mode', evModeSmartCurrentA: 6, evModeStandardCurrentA: 16 });
  const ev = app.autoTuneRuntime.ev[0];
  ev.smartSamples = 20;
  ev.smartEwmaA = 8.2;
  const rec = app.getAutoTuneRecommendations().find(item => item.settingKey === 'evModeSmartCurrentA');
  assert.ok(rec);
  assert.equal(rec.recommended, 8);
}


// Mode-only learned estimates must never create Smart > Standard, even when
// telemetry from the two modes is noisy or sampled under different loads.
{
  const { app } = appWithSettings({ evControlType: 'mode', evModeSmartCurrentA: 6, evModeStandardCurrentA: 16 });
  const ev = app.autoTuneRuntime.ev[0];
  ev.smartSamples = 20;
  ev.smartEwmaA = 18.4;
  ev.standardSamples = 20;
  ev.standardEwmaA = 8.1;
  const recs = app.getAutoTuneRecommendations();
  const smart = recs.find(item => item.settingKey === 'evModeSmartCurrentA');
  const standard = recs.find(item => item.settingKey === 'evModeStandardCurrentA');
  const nextSmart = smart ? smart.recommended : 6;
  const nextStandard = standard ? standard.recommended : 16;
  assert.ok(nextSmart <= nextStandard, `invalid learned mode pair: Smart ${nextSmart}A > Standard ${nextStandard}A`);
}


// v0.6.4 planning learning: the low-PV threshold is learned from the
// configured daytime goal, adequate coverage and repeated genuine PV shortages.
{
  const { app } = appWithSettings({ lowForecastSelfConsumptionMinKwh: 5, maxSoc: 100 });
  app.autoTuneRuntime.planning.days = evidenceDays([
    { dateKey:'2026-09-01', sampleHours:24, estimatedDemandKwh:13, forecastKwh:5, solarTargetSoc:72, peakSoc:80, nightTargetSoc:16, minObservedSoc:18.5, maxSocLimit:100 },
    { dateKey:'2026-09-02', sampleHours:24, estimatedDemandKwh:13, forecastKwh:6, solarTargetSoc:82, peakSoc:86, nightTargetSoc:17, minObservedSoc:22, maxSocLimit:100 },
    { dateKey:'2026-09-03', sampleHours:24, estimatedDemandKwh:13, forecastKwh:11, solarTargetSoc:94, peakSoc:96, nightTargetSoc:16, minObservedSoc:24, maxSocLimit:100 },
    { dateKey:'2026-09-04', sampleHours:24, estimatedDemandKwh:13, forecastKwh:12, solarTargetSoc:97, peakSoc:99, nightTargetSoc:15, minObservedSoc:25, maxSocLimit:100 },
  ],{minObservedSoc:16,solarTargetSoc:70,pvProductionKwh:8});
  const rec = app.getAutoTuneRecommendations().find(item => item.settingKey === 'lowForecastSelfConsumptionMinKwh');
  assert.ok(rec, 'forecast/outcome history should recommend a low-PV threshold');
  assert.ok(rec.recommended === 5.5, `unexpected learned low-PV threshold ${rec.recommended}`);
}


// v0.7.14: Low-PV may only move upward after a usable learning day showed
// a real shortage below 20% average battery SoC. Exactly 20% does not count.
{
  const { app } = appWithSettings({ lowForecastSelfConsumptionMinKwh: 5, maxSoc: 100 });
  app.autoTuneRuntime.planning.days = evidenceDays([
    { dateKey:'2026-09-01', sampleHours:24, estimatedDemandKwh:13, forecastKwh:5, solarTargetSoc:72, peakSoc:80, nightTargetSoc:20, minObservedSoc:20, maxSocLimit:100 },
    { dateKey:'2026-09-02', sampleHours:24, estimatedDemandKwh:13, forecastKwh:6, solarTargetSoc:82, peakSoc:86, nightTargetSoc:22, minObservedSoc:22, maxSocLimit:100 },
    { dateKey:'2026-09-03', sampleHours:24, estimatedDemandKwh:13, forecastKwh:11, solarTargetSoc:94, peakSoc:96, nightTargetSoc:24, minObservedSoc:24, maxSocLimit:100 },
    { dateKey:'2026-09-04', sampleHours:24, estimatedDemandKwh:13, forecastKwh:12, solarTargetSoc:97, peakSoc:99, nightTargetSoc:25, minObservedSoc:25, maxSocLimit:100 },
  ]);
  const rec = app.getAutoTuneRecommendations().find(item => item.settingKey === 'lowForecastSelfConsumptionMinKwh');
  assert.equal(rec, undefined, 'low-PV threshold must not increase while learned battery SoC stayed at or above 20%');
}

// A Low-PV threshold that is demonstrably too high may still move downward
// without a <20% event; the shortage gate applies only to increases.
{
  const { app } = appWithSettings({ lowForecastSelfConsumptionMinKwh: 15, maxSoc: 100 });
  app.autoTuneRuntime.planning.days = evidenceDays([
    { dateKey:'2026-09-01', sampleHours:24, estimatedDemandKwh:13, forecastKwh:8, solarTargetSoc:95, peakSoc:96, nightTargetSoc:30, minObservedSoc:25, maxSocLimit:100 },
    { dateKey:'2026-09-02', sampleHours:24, estimatedDemandKwh:13, forecastKwh:9, solarTargetSoc:96, peakSoc:97, nightTargetSoc:31, minObservedSoc:26, maxSocLimit:100 },
    { dateKey:'2026-09-03', sampleHours:24, estimatedDemandKwh:13, forecastKwh:10, solarTargetSoc:97, peakSoc:98, nightTargetSoc:32, minObservedSoc:27, maxSocLimit:100 },
  ],{goalSoc:90});
  const rec = app.getAutoTuneRecommendations().find(item => item.settingKey === 'lowForecastSelfConsumptionMinKwh');
  assert.ok(rec && rec.recommended < 15, 'low-PV threshold may still decrease without a <20% shortage');
}


// Low-PV recommendations are only useful when at least one Battery Save policy
// actually uses the low-forecast classification.
{
  const { app } = appWithSettings({
    lowForecastFixedEnabled: false,
    lowForecastDynamicCheapEnabled: false,
    lowForecastDynamicNormalEnabled: false,
    lowForecastDynamicExpensiveEnabled: false,
    touRates: [],
  });
  app.autoTuneRuntime.planning.days = evidenceDays([
    { dateKey:'2026-09-01', sampleHours:24, estimatedDemandKwh:13, forecastKwh:5, solarTargetSoc:70, peakSoc:80, nightTargetSoc:16, maxSocLimit:100 },
    { dateKey:'2026-09-02', sampleHours:24, estimatedDemandKwh:13, forecastKwh:12, solarTargetSoc:96, peakSoc:98, nightTargetSoc:16, maxSocLimit:100 },
  ]);
  const keys = new Set(app.getAutoTuneRecommendations().map(item => item.settingKey));
  assert.equal(keys.has('lowForecastSelfConsumptionMinKwh'), false, 'unused low-PV policy must not create a recommendation');
}

// v0.6.4 planning learning: expected energy need follows learned non-EV daily
// demand instead of keeping an arbitrary generic value.
{
  const { app } = appWithSettings({ expectedEnergyNeedKwh: 20, totalCapacityKwh: 20 });
  app.autoTuneRuntime.planning.days = evidenceDays([
    { dateKey:'2026-09-01', sampleHours:24, estimatedDemandKwh:12, forecastKwh:8, peakSoc:95, solarTargetSoc:93, nightTargetSoc:16, maxSocLimit:100 },
    { dateKey:'2026-09-02', sampleHours:24, estimatedDemandKwh:13, forecastKwh:9, peakSoc:97, solarTargetSoc:96, nightTargetSoc:17, maxSocLimit:100 },
    { dateKey:'2026-09-03', sampleHours:24, estimatedDemandKwh:14, forecastKwh:10, peakSoc:98, solarTargetSoc:97, nightTargetSoc:16, maxSocLimit:100 },
  ]);
  const rec = app.getAutoTuneRecommendations().find(item => item.settingKey === 'expectedEnergyNeedKwh');
  assert.ok(rec, 'daily demand should recommend expected energy need');
  assert.ok(rec.recommended === 19, `unexpected learned demand ${rec.recommended}`);
}

// Expected energy need may only be raised after the battery has demonstrated
// a real shortage by dropping below 20% average SoC on a usable learning day.
{
  const noShortage = appWithSettings({ expectedEnergyNeedKwh: 10, totalCapacityKwh: 20 });
  noShortage.app.autoTuneRuntime.planning.days = evidenceDays([
    { dateKey:'2026-09-01', sampleHours:24, estimatedDemandKwh:14, forecastKwh:7, peakSoc:82, solarTargetSoc:80, nightTargetSoc:22, minObservedSoc:20, maxSocLimit:100 },
    { dateKey:'2026-09-02', sampleHours:24, estimatedDemandKwh:15, forecastKwh:8, peakSoc:84, solarTargetSoc:82, nightTargetSoc:23, minObservedSoc:24, maxSocLimit:100 },
    { dateKey:'2026-09-03', sampleHours:24, estimatedDemandKwh:14, forecastKwh:8, peakSoc:83, solarTargetSoc:81, nightTargetSoc:22, minObservedSoc:26, maxSocLimit:100 },
  ]);
  assert.equal(noShortage.app.getAutoTuneRecommendations().some(item => item.settingKey === 'expectedEnergyNeedKwh'), false,
    'expected energy need must not increase while learned battery SoC stayed at or above 20%');

  const shortage = appWithSettings({ expectedEnergyNeedKwh: 10, totalCapacityKwh: 20 });
  shortage.app.autoTuneRuntime.planning.days = evidenceDays([
    { dateKey:'2026-09-01', sampleHours:24, estimatedDemandKwh:14, forecastKwh:7, peakSoc:82, solarTargetSoc:80, nightTargetSoc:18, minObservedSoc:18.5, maxSocLimit:100 },
    { dateKey:'2026-09-02', sampleHours:24, estimatedDemandKwh:15, forecastKwh:8, peakSoc:84, solarTargetSoc:82, nightTargetSoc:22, minObservedSoc:19, maxSocLimit:100 },
    { dateKey:'2026-09-03', sampleHours:24, estimatedDemandKwh:14, forecastKwh:8, peakSoc:83, solarTargetSoc:81, nightTargetSoc:21, minObservedSoc:18, maxSocLimit:100 },
  ]);
  const rec = shortage.app.getAutoTuneRecommendations().find(item => item.settingKey === 'expectedEnergyNeedKwh');
  assert.ok(rec && rec.recommended > 10, 'a measured SoC below 20% may authorize an increase');
}

// Gross measured household demand is independent of the desired SoC. Keep
// user ranges and target metadata without reclassifying consumption as losses.
{
  const make = targetSoc => {
    const ctx = appWithSettings({ expectedEnergyNeedKwh: 30, totalCapacityKwh: 20 });
    ctx.store._autoTuneLimits = { expectedEnergyNeedKwh: { min:0, max:60, minConfidencePercent:95, userDefined:true, targetSoc } };
    ctx.app.autoTuneRuntime.planning.days = evidenceDays([
      { dateKey:'2026-09-01', sampleHours:24, estimatedDemandKwh:15, forecastKwh:8, peakSoc:86, solarTargetSoc:85, nightTargetSoc:16, minObservedSoc:15, maxSocLimit:100 },
      { dateKey:'2026-09-02', sampleHours:24, estimatedDemandKwh:15, forecastKwh:9, peakSoc:87, solarTargetSoc:85, nightTargetSoc:17, minObservedSoc:16, maxSocLimit:100 },
      { dateKey:'2026-09-03', sampleHours:24, estimatedDemandKwh:15, forecastKwh:9, peakSoc:86, solarTargetSoc:85, nightTargetSoc:16, minObservedSoc:15, maxSocLimit:100 },
    ]);
    return ctx.app.getAutoTuneRecommendations().find(item => item.settingKey === 'expectedEnergyNeedKwh');
  };
  const target80 = make(80);
  const target95 = make(95);
  assert.ok(target80 && target95);
  assert.equal(target80.recommended,target95.recommended,'SoC goals must not distort measured daily gross demand');
  assert.equal(target80.allowedRange.targetSoc, 80);
  assert.equal(target95.allowedRange.targetSoc, 95);
}

// A charged morning must not distort daily energy demand. Daily minima and
// expensive-period evidence govern a small, review-only save-floor suggestion.
{
  const { app } = appWithSettings({ expectedEnergyNeedKwh: 20, totalCapacityKwh: 20, minSoc: 10, safetySoc: 15 });
  app.autoTuneRuntime.planning.days = evidenceDays([
    { dateKey:'2026-09-01', sampleHours:24, estimatedDemandKwh:14, forecastKwh:7, peakSoc:98, solarTargetSoc:97, nightTargetSoc:35, minObservedSoc:29, maxSocLimit:100 },
    { dateKey:'2026-09-02', sampleHours:24, estimatedDemandKwh:14, forecastKwh:8, peakSoc:98, solarTargetSoc:96, nightTargetSoc:36, minObservedSoc:30, maxSocLimit:100 },
    { dateKey:'2026-09-03', sampleHours:24, estimatedDemandKwh:14, forecastKwh:9, peakSoc:99, solarTargetSoc:98, nightTargetSoc:34, minObservedSoc:28, maxSocLimit:100 },
  ]);
  const recs = app.getAutoTuneRecommendations();
  const rec = recs.find(item => item.settingKey === 'expectedEnergyNeedKwh');
  assert.ok(rec);
  assert.equal(rec.recommended,19,'daily gross demand approaches 14 kWh in bounded steps without a morning-charge bias');
  const saveFloor = recs.find(item => item.settingKey === 'batterySaveDischargeAboveSoc');
  assert.ok(saveFloor, 'high daily minimum should recommend a lower Battery Save discharge floor');
  assert.ok(saveFloor.recommended < 100 && saveFloor.recommended >= 15);
  const originalDays = app.autoTuneRuntime.planning.days.map(day => ({...day}));
  for (const day of app.autoTuneRuntime.planning.days) { day.nightTargetSoc = 95; day.minObservedSoc = 16; }
  assert.equal(app.getAutoTuneRecommendations().some(item=>item.settingKey==='batterySaveDischargeAboveSoc'),false,
    'night charging must not hide a low daily SoC');
  app.autoTuneRuntime.planning.days=originalDays.map(({minObservedSoc,...day})=>day);
  assert.equal(app.getAutoTuneRecommendations().some(item=>item.settingKey==='batterySaveDischargeAboveSoc'),false,
    'missing daily minima must not fall back to the charged morning SoC');
  app.autoTuneRuntime.planning.days=originalDays;

  assert.equal(app.getAutoTuneSettingDescriptor('minSoc'), null, 'hard minimum SoC must not be auto-tunable');
  assert.equal(app.getAutoTuneSettingDescriptor('safetySoc'), null, 'hard safety SoC must not be auto-tunable');
  assert.equal(app.getAutoTuneSettingDescriptor('maxSoc'), null, 'hard maximum SoC must not be auto-tunable');
  assert.equal(app.getAutoTuneSettingDescriptor('peakLimitW'), null, 'Peak Guard must not be auto-tunable');
}


// Persisted history from an older setup must not produce battery-planning
// recommendations when the current configuration has no home battery.
{
  const { app } = appWithSettings({ batteryCount: 0, expectedEnergyNeedKwh: 20 });
  app.autoTuneRuntime.planning.days = [
    { dateKey:'2026-09-01', sampleHours:24, estimatedDemandKwh:12, forecastKwh:5, solarTargetSoc:70, peakSoc:80, nightTargetSoc:16, maxSocLimit:100 },
    { dateKey:'2026-09-02', sampleHours:24, estimatedDemandKwh:14, forecastKwh:12, solarTargetSoc:96, peakSoc:98, nightTargetSoc:16, maxSocLimit:100 },
  ];
  const keys = new Set(app.getAutoTuneRecommendations().map(item => item.settingKey));
  assert.equal(keys.has('expectedEnergyNeedKwh'), false);
  assert.equal(keys.has('lowForecastSelfConsumptionMinKwh'), false);
  assert.equal(keys.has('batterySaveDischargeAboveSoc'), false);
}

// Compact planning persistence is bounded. Null optional values must stay null
// instead of silently becoming zero, otherwise low-PV learning would be biased.
{
  const { app, store } = appWithSettings();
  for (let i = 0; i < 18; i += 1) {
    app.finalizeAutoTunePlanningDay({
      dateKey: `2026-08-${String(i + 1).padStart(2,'0')}`,
      sampleMillis: 24 * 3600000,
      estimatedDemandKwh: 12 + (i % 3),
      forecastKwh: i === 17 ? null : 8 + i / 10,
      peakSoc: i === 17 ? null : 95,
      solarTargetSoc: null,
      nightTargetSoc: null,
      maxSocLimit: 100,
    });
  }
  assert.equal(app.autoTuneRuntime.planning.days.length, 14, 'planning history must stay capped at 14 compact days');
  const last = app.autoTuneRuntime.planning.days.at(-1);
  assert.equal(last.forecastKwh, null);
  assert.equal(last.peakSoc, null);
  assert.equal(last.solarTargetSoc, null);
  assert.equal(last.minObservedSoc, null);
  assert.ok(Array.isArray(store._autoTuneLearning.days));
  assert.equal(store._autoTuneLearning.days.length, 14);
}


// Morning residual learning must not be inflated by PV that starts before or
// just after the configured morning target. Keep the latest quiet pre-target SoC.
{
  const { app } = appWithSettings({ nightTargetTime: '07:00' });
  app.inputSeen.pv = true;
  app.state.pvPowerW = 0;
  app.state.batterySoc[0] = 18;
  app.recordAutoTunePlanningSample(Date.parse('2026-09-10T06:30:00+02:00'), app.getSettings());
  app.state.batterySoc[0] = 17;
  app.recordAutoTunePlanningSample(Date.parse('2026-09-10T06:55:00+02:00'), app.getSettings());
  assert.equal(app.autoTuneRuntime.planning.currentDay.nightTargetSoc, 17);
  assert.equal(app.autoTuneRuntime.planning.currentDay.minObservedSoc, 17);
  app.state.pvPowerW = 600;
  app.state.batterySoc[0] = 21;
  app.recordAutoTunePlanningSample(Date.parse('2026-09-10T07:05:00+02:00'), app.getSettings());
  assert.equal(app.autoTuneRuntime.planning.currentDay.nightTargetSoc, 17, 'PV-started SoC must not bias morning residual learning');
}

// Meter/PV cadence and multi-battery spread are tunable behaviour, not hard
// limits. They should create recommendations when observations justify it.
{
  const { app } = appWithSettings({
    commandIntervalSeconds: 10,
    pvCommandIntervalSeconds: 10,
    balanceEnabled: true,
    batteryCount: 2,
    balanceDeadbandPct: 2,
    balanceStrength: 0.05,
  });
  app.autoTuneRuntime.grid.samples = 200;
  app.autoTuneRuntime.grid.ewmaAbsDelta = 120;
  app.autoTuneRuntime.grid.gapSamples = 100;
  app.autoTuneRuntime.grid.ewmaGapMs = 8000;
  app.autoTuneRuntime.pv.samples = 100;
  app.autoTuneRuntime.pv.ewmaAbsDelta = 600;
  app.autoTuneRuntime.pv.gapSamples = 100;
  app.autoTuneRuntime.pv.ewmaGapMs = 7000;
  app.autoTuneRuntime.balance.samples = 100;
  app.autoTuneRuntime.balance.ewmaSpreadPct = 5;
  const recs = app.getAutoTuneRecommendations();
  const keys = new Set(recs.map(item => item.settingKey));
  assert.ok(keys.has('commandIntervalSeconds'));
  assert.ok(keys.has('pvCommandIntervalSeconds'));
  assert.ok(keys.has('balanceDeadbandPct'));
  assert.ok(keys.has('balanceStrength'));
  assert.ok(keys.has('gridZeroMinW'));
  assert.ok(keys.has('gridZeroMaxW'));
  const zeroMin = recs.find(item => item.settingKey === 'gridZeroMinW');
  const zeroMax = recs.find(item => item.settingKey === 'gridZeroMaxW');
  assert.equal((zeroMin.recommended + zeroMax.recommended) / 2, 0, 'autotune proposals must be centred on P1 zero');

  app.setSetting('optimizeMultiBatteryEfficiency', true);
  const optimizedKeys = new Set(app.getAutoTuneRecommendations().map(item => item.settingKey));
  assert.equal(optimizedKeys.has('balanceDeadbandPct'), false);
  assert.equal(optimizedKeys.has('balanceStrength'), false);
  assert.equal(app.getAutoTuneRangeProfile('balanceDeadbandPct').hardMin, 2);
}

// Permission is opt-in, but v0.7.3 only applies automatically when the
// per-parameter confidence threshold is reached. Enabling permission creates a
// persistent parameter-specific realistic allowed range instead of a generic percentage fence.
(async () => {
  const { app, store } = appWithSettings();
  for (let i = 0; i < 40; i += 1) app.noteAutoTuneGridSample(i % 2 ? 320 : 0, 1_000_000 + i * 1000);
  const rec = app.getAutoTuneRecommendations().find(item => item.settingKey === 'commandDeadbandW');
  assert.ok(rec);
  assert.ok(rec.confidence < 95, '40 rapid samples should still be below the default 95% auto threshold');
  const result = await app.setAutoTunePermission({ settingKey: 'commandDeadbandW', allowed: true });
  assert.equal(store._autoTunePermissions.commandDeadbandW, true);
  assert.equal(store.commandDeadbandW, 25, 'permission alone must not apply below confidence threshold');
  assert.deepEqual(store._autoTuneLimits.commandDeadbandW, { min:25, max:250, minConfidencePercent:95, userDefined:false });
  assert.ok(result.managed.some(item => item.settingKey === 'commandDeadbandW' && item.autoManaged));
  assert.ok(!result.recommendations.some(item => item.settingKey === 'commandDeadbandW'));

  // With enough independent observations, the default 95% threshold becomes
  // eligible without the user lowering it. The parameter-specific safety fence still applies.
  const highConfidence = appWithSettings();
  for (let i = 0; i < 220; i += 1) highConfidence.app.noteAutoTuneGridSample(i % 2 ? 320 : 0, 1_500_000 + i * 1000);
  const highRec = highConfidence.app.getAutoTuneRecommendations().find(item => item.settingKey === 'commandDeadbandW');
  assert.ok(highRec && highRec.confidence >= 95, 'enough rapid observations should eventually pass the default 95% threshold');
  await highConfidence.app.setAutoTunePermission({ settingKey: 'commandDeadbandW', allowed: true });
  assert.ok(highConfidence.store.commandDeadbandW > 25, 'default 95% confidence must allow automatic management once confidence is high enough');
  assert.ok(highConfidence.store.commandDeadbandW <= 250, 'automatic change must remain within the realistic default deadband fence');

  // Daily planning confidence grows on a daily timescale rather than as if
  // every day were a rapid P1 sample. Four days stay below the default 95%,
  // while roughly ten usable days can cross it.
  const planningConfidence = appWithSettings({ expectedEnergyNeedKwh: 20, totalCapacityKwh: 20 });
  planningConfidence.app.autoTuneRuntime.planning.days = Array.from({ length: 4 }, (_, i) => ({
    dateKey: `2026-09-${String(i + 1).padStart(2, '0')}`, sampleHours:24,
    estimatedDemandKwh:12 + (i % 2), forecastKwh:8, peakSoc:95,
    solarTargetSoc:94, nightTargetSoc:16, maxSocLimit:100,
  }));
  const fourDayRec = planningConfidence.app.getAutoTuneRecommendations().find(item => item.settingKey === 'expectedEnergyNeedKwh');
  assert.equal(fourDayRec,undefined,'fewer than seven representative days must not produce a proposal');
  planningConfidence.app.autoTuneRuntime.planning.days = evidenceDays(Array.from({ length: 10 }, (_, i) => ({
    dateKey: `2026-09-${String(i + 1).padStart(2, '0')}`, sampleHours:24,
    estimatedDemandKwh:12 + (i % 2), forecastKwh:8, peakSoc:95,
    solarTargetSoc:94, nightTargetSoc:16, maxSocLimit:100,
  })));
  const tenDayRec = planningConfidence.app.getAutoTuneRecommendations().find(item => item.settingKey === 'expectedEnergyNeedKwh');
  assert.ok(tenDayRec && tenDayRec.confidence >= 95, 'about ten usable planning days should be able to reach the default 95% confidence');

  // The user can independently lower/raise the confidence threshold for this
  // parameter and fence the value HomeFlux may choose. The recommendation is
  // clamped to the approved boundary instead of escaping it.
  await app.setAutoTuneLimits({ settingKey:'commandDeadbandW', min:20, max:30, minConfidencePercent:80 });
  const applied = await app.applyAutoTuneRecommendations({ onlyKey:'commandDeadbandW', force:true });
  assert.equal(applied, 1);
  assert.equal(store.commandDeadbandW, 30);
  assert.ok(Array.isArray(store._autoTuneHistory) && store._autoTuneHistory.length >= 1);
  const disabled = await app.setAutoTunePermission({ settingKey: 'commandDeadbandW', allowed: false });
  assert.equal(Boolean(store._autoTunePermissions.commandDeadbandW), false);
  assert.equal(disabled.managed.some(item => item.settingKey === 'commandDeadbandW'), false);

  // v0.6.7: permission is attached to a known tunable parameter, not to the
  // recommendation snapshot that happened to be rendered in the browser.
  // Simulate the recommendation disappearing before the user's click.
  const stale = appWithSettings();
  const staleResult = await stale.app.setAutoTunePermission({ settingKey: 'commandDeadbandW', allowed: true });
  assert.equal(stale.store._autoTunePermissions.commandDeadbandW, true);
  assert.ok(staleResult.managed.some(item => item.settingKey === 'commandDeadbandW'));

  // One-off apply changes the value and records history without granting
  // automatic permission.
  const oneOff = appWithSettings();
  for (let i = 0; i < 40; i += 1) oneOff.app.noteAutoTuneGridSample(i % 2 ? 320 : 0, 2_000_000 + i * 1000);
  const before = oneOff.store.commandDeadbandW;
  const oneOffResult = await oneOff.app.applyAutoTuneRecommendationOnce({ settingKey: 'commandDeadbandW' });
  assert.notEqual(oneOff.store.commandDeadbandW, before);
  assert.equal(Boolean(oneOff.store._autoTunePermissions?.commandDeadbandW), false);
  assert.equal(oneOff.store._autoTuneHistory.at(-1).source, 'manual-once');
  assert.ok(!oneOffResult.recommendations.some(item => item.settingKey === 'commandDeadbandW'));

  // Do-not-check-again suppresses both recommendations and auto-management,
  // keeps the parameter visible in the ignored list, and can be reversed.
  const suppressed = appWithSettings();
  for (let i = 0; i < 40; i += 1) suppressed.app.noteAutoTuneGridSample(i % 2 ? 320 : 0, 3_000_000 + i * 1000);
  await suppressed.app.setAutoTunePermission({ settingKey: 'commandDeadbandW', allowed: true });
  // Recreate a deviation after the automatic apply so the ignore action has a
  // real recommendation to suppress.
  suppressed.store.commandDeadbandW = 25;
  suppressed.app.settingsCache.commandDeadbandW = 25;
  assert.ok(suppressed.app.getAutoTuneRecommendations().some(item => item.settingKey === 'commandDeadbandW'));
  const ignoredStatus = await suppressed.app.setAutoTuneIgnored({ settingKey: 'commandDeadbandW', ignored: true });
  assert.ok(suppressed.store._autoTuneIgnored.commandDeadbandW > 0);
  assert.equal(Boolean(suppressed.store._autoTunePermissions.commandDeadbandW), false);
  assert.equal(ignoredStatus.recommendations.some(item => item.settingKey === 'commandDeadbandW'), false);
  assert.ok(ignoredStatus.ignored.some(item => item.settingKey === 'commandDeadbandW'));
  const resumed = await suppressed.app.setAutoTuneIgnored({ settingKey: 'commandDeadbandW', ignored: false });
  assert.equal(Boolean(suppressed.store._autoTuneIgnored.commandDeadbandW), false);
  assert.ok(resumed.recommendations.some(item => item.settingKey === 'commandDeadbandW'));


  // v0.7.4 realistic default fences: each managed parameter gets a domain-
  // specific range instead of +/-50% around the current value. SoC thresholds
  // are capped by the configured maximum SoC.
  const realistic = appWithSettings({ maxSoc: 85, minSoc: 10, safetySoc: 15, totalCapacityKwh: 20, expectedEnergyNeedKwh: 20 });
  await realistic.app.setAutoTunePermission({ settingKey: 'lowForecastAutoSunnySoc', allowed: true });
  assert.deepEqual(realistic.store._autoTuneLimits.lowForecastAutoSunnySoc, { min:70, max:85, minConfidencePercent:95, userDefined:false });
  await realistic.app.setAutoTunePermission({ settingKey: 'batterySaveDischargeAboveSoc', allowed: true });
  assert.deepEqual(realistic.store._autoTuneLimits.batterySaveDischargeAboveSoc, { min:15, max:85, minConfidencePercent:95, userDefined:false });
  await realistic.app.setAutoTunePermission({ settingKey: 'lowForecastSelfConsumptionMinKwh', allowed: true });
  assert.deepEqual(realistic.store._autoTuneLimits.lowForecastSelfConsumptionMinKwh, { min:0, max:40, minConfidencePercent:95, userDefined:false });
  await realistic.app.setAutoTunePermission({ settingKey: 'expectedEnergyNeedKwh', allowed: true });
  assert.deepEqual(realistic.store._autoTuneLimits.expectedEnergyNeedKwh, { min:0, max:60, minConfidencePercent:95, userDefined:false, targetSoc:85 });
  await realistic.app.setAutoTuneLimits({ settingKey:'expectedEnergyNeedKwh', min:0, max:60, minConfidencePercent:90, targetSoc:80 });
  assert.deepEqual(realistic.store._autoTuneLimits.expectedEnergyNeedKwh, { min:0, max:60, minConfidencePercent:90, userDefined:true, targetSoc:80 });
  const expectedNeedManaged = realistic.app.getAutoTuneStatus().managed.find(item => item.settingKey === 'expectedEnergyNeedKwh');
  assert.ok(expectedNeedManaged);
  assert.equal(expectedNeedManaged.allowedRange.targetSoc, 80);
  assert.equal(expectedNeedManaged.allowedRange.targetSocMax, 85);
  await realistic.app.setAutoTunePermission({ settingKey: 'balanceStrength', allowed: true });
  assert.deepEqual(realistic.store._autoTuneLimits.balanceStrength, { min:0.1, max:0.35, minConfidencePercent:95, userDefined:false });
  await realistic.app.setAutoTunePermission({ settingKey: 'evModeSmartCurrentA', allowed: true });
  assert.deepEqual(realistic.store._autoTuneLimits.evModeSmartCurrentA, { min:6, max:32, minConfidencePercent:95, userDefined:false });
  await realistic.app.setAutoTuneLimits({ settingKey:'lowForecastAutoSunnySoc', min:40, max:135, minConfidencePercent:90 });
  assert.equal(realistic.store._autoTuneLimits.lowForecastAutoSunnySoc.max, 85, 'Sunny-day Autotune fence may never exceed configured Max SoC');
  assert.equal(realistic.store._autoTuneLimits.lowForecastAutoSunnySoc.userDefined, true);

  // v0.7.1: once Autotune is allowed to manage the battery command interval,
  // it may never leave that interval below 4 seconds. Faster automatic
  // steering can introduce oscillation, even when a legacy/manual value was 1 s.
  const intervalFloor = appWithSettings({ commandIntervalSeconds: 1 });
  const floorStatus = await intervalFloor.app.setAutoTunePermission({ settingKey: 'commandIntervalSeconds', allowed: true });
  assert.equal(intervalFloor.store._autoTunePermissions.commandIntervalSeconds, true);
  assert.ok(intervalFloor.store.commandIntervalSeconds >= 4, 'Autotune command interval must never be below 4 seconds');
  assert.ok(intervalFloor.store._autoTuneHistory.some(item => item.settingKey === 'commandIntervalSeconds' && item.to >= 4));
  assert.ok(floorStatus.managed.some(item => item.settingKey === 'commandIntervalSeconds'));

  // v0.7.4: select/dropdown-backed settings may only receive values that the
  // Settings UI can actually represent. The rule is generic through the
  // descriptor so future discrete Autotune parameters can reuse it.
  assert.deepEqual(app.getAutoTuneSettingDescriptor('gridControlWindowSeconds').allowedValues, [0, 3, 5, 7, 10]);
  // Removed ampere matching settings must never be offered/applied by Autotune.
  assert.equal(app.getAutoTuneSettingDescriptor('evFeedbackTolerancePercent'), null);
  assert.equal(app.getAutoTuneSettingDescriptor('ev4FeedbackTolerancePercent'), null);
  const evFeedback = appWithSettings({ evFeedbackTolerancePercent: 10 });
  evFeedback.app.autoTuneRuntime.ev[0].errorSamples = 220;
  evFeedback.app.autoTuneRuntime.ev[0].errorEwmaPercent = 8;
  assert(!evFeedback.app.getAutoTuneRecommendations().some(item => /FeedbackTolerancePercent/.test(item.settingKey)));

  console.log('automatic Autotune tests passed');
})().catch(err => { console.error(err); process.exitCode = 1; });
