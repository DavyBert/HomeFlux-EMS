'use strict';
const dynamicImportPolicy = require('./dynamic-import-policy');

const chargeStrategy = require('./charge-strategy');
const { nightPolicy } = require('./battery-night-planner');
const { planDynamicChargeDeferral } = require('./dynamic-charge-deferral');

const sunChance = require('../settings/sun-chance');
const highForecastPolicy = require('../settings/high-forecast-policy');

const DEFAULTS = {
  phaseGuard: require('./phase-guard').defaults,
  ...sunChance.defaults,
  chargeStrategy: chargeStrategy.normalize(),
  batteryCount: 4,
  totalCapacityKwh: 21.6,
  minSoc: 10,
  safetySoc: 10,
  maxSoc: 100,
  maxTotalChargeW: 7500,
  maxTotalDischargeW: 8000,
  maxChargePerBatteryW: 2300,
  maxDischargePerBatteryW: 2400,
  individualBatteryPowerLimitsEnabled: false,
  battery1CapacityKwh: null,
  battery1MaxChargeW: 2300, battery1MaxDischargeW: 2400,
  battery2CapacityKwh: null,
  battery2MaxChargeW: 2300, battery2MaxDischargeW: 2400,
  battery3CapacityKwh: null,
  battery3MaxChargeW: 2300, battery3MaxDischargeW: 2400,
  battery4CapacityKwh: null,
  battery4MaxChargeW: 2300, battery4MaxDischargeW: 2400,
  battery5CapacityKwh: null,
  battery5MaxChargeW: 2300, battery5MaxDischargeW: 2400,
  battery6CapacityKwh: null,
  battery6MaxChargeW: 2300, battery6MaxDischargeW: 2400,
  battery7CapacityKwh: null,
  battery7MaxChargeW: 2300, battery7MaxDischargeW: 2400,
  battery8CapacityKwh: null,
  battery8MaxChargeW: 2300, battery8MaxDischargeW: 2400,
  balanceEnabled: true,
  balanceDeadbandPct: 1,
  balanceStrength: 0.2,
  optimizeMultiBatteryEfficiency: false,
  optimalBatteryPowerW: 1000,
  battery1OptimalPowerW: null, battery2OptimalPowerW: null,
  battery3OptimalPowerW: null, battery4OptimalPowerW: null,
  battery5OptimalPowerW: null, battery6OptimalPowerW: null,
  battery7OptimalPowerW: null, battery8OptimalPowerW: null,
  balanceWarningEnabled: true,
  balanceWarningSpreadPct: 4,
  balanceWarningGrowthPct: 1.5,
  balanceWarningDelayMinutes: 15,
  balanceWarningMinCommandW: 400,
  controlEnabled: false,
  hybridEmsEnabled: false,
  batteryFlowKeepaliveEnabled: false,
  batteryFlowKeepaliveMinutes: 5,
  externalEmsFlowKeepaliveEnabled: false,
  externalEmsFlowKeepaliveMinutes: 5,
  hybridWatchdogMinW: -300,
  hybridWatchdogMaxW: 300,
  chargeTestPassed: false,
  invertBatteryCommand: false,
  batteryCommandStepW: 1,
  peakShaveEnabled: true,
  peakLimitW: 2500,
  peakSoftMarginW: 100,
  commandIntervalSeconds: 10,
  slowControlIntervalSeconds: 60,
  // Optional diagnostics are disabled by default and never influence EMS decisions.
  diagnosticsPlanningEnabled: false,
  diagnosticsCpuEnabled: false,
  diagnosticsErrorsEnabled: false,
  diagnosticsMemoryEnabled: false,
  batteryCommandPauseEnabled: false,
  batteryCommandPauseStart: '23:59',
  batteryCommandPauseEnd: '00:00',
  pvCommandIntervalSeconds: 10,
  commandDeadbandW: 25,
  gridZeroMinW: -5,
  gridZeroMaxW: 25,
  exportLimitEnabled: false,
  minimumExportW: 50,
  pvCurtailMinBatterySoc: 95,
  contractType: 'tou',
  // Presentation only. HomeFlux never converts prices between currencies.
  currencySymbol: '€',
  dynamicPriceSource: 'homey',
  dynamicPriceSources: null,
  externalPrice1Name: 'External Price 1',
  externalPrice2Name: 'External Price 2',
  highForecastDynamicPolicy: highForecastPolicy.defaults,
  dynamicNormalChargeEnabled: false,
  dynamicNormalChargeMaxSoc: 50,
  batterySaveDischargeAboveSoc: 100,
  lowForecastMode: 'self_consumption', // legacy compatibility; category flags are authoritative from v0.2.20
  lowForecastSelfConsumptionMinKwh: 5,
  // Optional v0.4.0 escape hatch: a forecast-classified low-PV day can be
  // promoted to a normal sunny day after the average battery SoC proves that
  // holding stored energy is no longer useful. The app owns the timer/latch.
  lowForecastAutoSunnyEnabled: false,
  lowForecastAutoSunnySoc: 90,
  lowForecastAutoSunnyMinutes: 10,
  autoTuneMinConfidencePercent: 95,
  lowForecastFixedEnabled: false,
  lowForecastFixedDischargeToTarget: false,
  lowForecastDynamicCheapEnabled: false,
  lowForecastDynamicCheapDischargeToTarget: false,
  lowForecastDynamicNormalEnabled: false,
  lowForecastDynamicNormalDischargeToTarget: false,
  lowForecastDynamicExpensiveEnabled: false,
  lowForecastDynamicExpensiveDischargeToTarget: false,
  dynamicPriceDataReady: true,
  fixedImportPrice: 0.30,
  fixedFeedInPrice: 0.03,
  fixedChargeWindowStart: '01:00',
  fixedChargeWindowEnd: '07:00',
  cheapHours: 3,
  expensiveHours: 3,
  expectedEnergyNeedKwh: 20,
  dayPlanningMaxSoc: 100,
  nightPlanningMaxSoc: 100,
  nightHysteresisEnabled: false,
  nightHysteresisSoc: 3,
  nightForecastHoldEnabled: false,
  planningMinIntervalMinutes: 5,
  // Legacy reserve fields are retained for migration/backward-compatible raw engine calls.
  peakReserveKwh: 0,
  peakReservePercent: 0,
  // Absolute minimum SoC requested for selected months. The UI exposes only
  // this value from v0.3.88 onward; the engine converts it to kWh internally.
  peakReserveTargetSoc: null,
  peakReserveSeasonWinter: true,
  peakReserveSeasonSpring: true,
  peakReserveSeasonSummer: false,
  peakReserveSeasonAutumn: true,
  peakReserveMonth1: true,
  peakReserveMonth2: true,
  peakReserveMonth3: true,
  peakReserveMonth4: true,
  peakReserveMonth5: true,
  peakReserveMonth6: false,
  peakReserveMonth7: false,
  peakReserveMonth8: false,
  peakReserveMonth9: true,
  peakReserveMonth10: true,
  peakReserveMonth11: true,
  peakReserveMonth12: true,
  // Optional PV-first minimum for months that are not selected above. This is
  // deliberately disabled on upgrade so existing installations keep exactly
  // the same daytime reserve behaviour until the user opts in.
  sunnyMonthsMinSocEnabled: false,
  sunnyMonthsMinSoc: 20,
  // Optional v0.3.84 behaviour: apply the configured monthly minimum/reserve
  // during night planning as well. Disabled on upgrade to preserve behaviour.
  peakReserveNightEnabled: false,
  chargeDeadline: '07:00',
  // Separate planning deadlines: the night plan only bridges to the configured
  // morning target; the day plan only bridges from that morning target to the
  // configured daytime target. This prevents an evening night plan from
  // planning all the way through the following afternoon.
  nightTargetTime: '07:00',
  solarTargetTime: '17:00',
  touRates: [
    { id: 'superdal', name: 'Superdal', importPrice: 0, feedInPrice: 0, weekdayChargeMode: 'night', weekendChargeMode: 'night', nightChargeAllowed: true, dayChargeAllowed: false, avoidGridImport: false, lowForecastDischargeToTarget: false, evChargeAllowed: true, evPvChargeAllowed: false, evPvGridTopUpAllowed: false, evPvMinSurplusW: 0, evPvStopGridImportW: 1000, evMaxGridImportW: 0 },
    { id: 'dal', name: 'Dal', importPrice: 0, feedInPrice: 0, weekdayChargeMode: 'day', weekendChargeMode: 'day', nightChargeAllowed: false, dayChargeAllowed: true, avoidGridImport: false, lowForecastDischargeToTarget: false, evChargeAllowed: false, evPvChargeAllowed: true, evPvGridTopUpAllowed: false, evPvMinSurplusW: 0, evPvStopGridImportW: 1000, evMaxGridImportW: 0 },
    { id: 'piek', name: 'Piek', importPrice: 0, feedInPrice: 0, weekdayChargeMode: 'never', weekendChargeMode: 'never', nightChargeAllowed: false, dayChargeAllowed: false, avoidGridImport: true, lowForecastDischargeToTarget: false, evChargeAllowed: false, evPvChargeAllowed: true, evPvGridTopUpAllowed: false, evPvMinSurplusW: 0, evPvStopGridImportW: 1000, evMaxGridImportW: 0 },
  ],
  touSchedule: [
    { rateId: 'superdal', start: '01:00', end: '07:00', days: [1, 2, 3, 4, 5, 6, 7] },
    { rateId: 'piek', start: '07:00', end: '11:00', days: [1, 2, 3, 4, 5] },
    { rateId: 'dal', start: '07:00', end: '11:00', days: [6, 7] },
    { rateId: 'dal', start: '11:00', end: '17:00', days: [1, 2, 3, 4, 5, 6, 7] },
    { rateId: 'piek', start: '17:00', end: '22:00', days: [1, 2, 3, 4, 5] },
    { rateId: 'dal', start: '17:00', end: '22:00', days: [6, 7] },
    { rateId: 'dal', start: '22:00', end: '01:00', days: [1, 2, 3, 4, 5, 6, 7] },
  ],
  dynamicSlots: [],
  forcedMode: 'auto',
  forcedModeResumeAt: 0,
  overrideResumeOnTariffChange: true,
  controlProfile: 'normal',
  pvDeltaThresholdW: 100,
  // Legacy setting key retained for upgrades; value is now the number of last
  // received grid inputs to average (0 = direct, supported: 3/5/7/10).
  gridControlWindowSeconds: 5,
  adaptiveLiveControlEnabled: true,
  adaptiveSetpointDeltaW: 1000,
  adaptiveSetpointWindowSeconds: 15,
  // Legacy read compatibility only. Forced manual charging no longer uses a
  // separate power limit; it requests the configured EMS charging maximum.
  manualChargeW: 1500,

  // Optional EV flexible-load module. Disabled by default so existing installs
  // require no extra inputs and Live status stays unchanged until enabled.
  evCount: 0,
  // Settings-only advisory input used to preview EV charging headroom against
  // Peak Guard before a session starts. Live control always uses the real P1.
  evIdleHouseLoadW: 0,
  evBlockBatteryDischargeGridMajority: false,
  evBlockBatteryDischargeAlways: false,
  evName: '',
  evEnabled: false,
  evSocEnabled: true,
  evSocFreshnessMinutes: 15,
  evMode: 'smart',
  evEmergencyDynamicCheapEnabled: true,
  evEmergencyDynamicNormalEnabled: true,
  evEmergencyDynamicExpensiveEnabled: true,
  evEmergencyFixedWindowEnabled: true,
  evEmergencyFixedOutsideWindowEnabled: true,
  evControlType: 'current', // current = ampere setpoint, mode = stop/smart/standard, hybrid = both
  evSmartPvPriority: 'battery_first', // legacy compatibility; global evPvSharePercent is authoritative
  evPvSharePercent: 10,
  evSmartPvExportTargetW: 500,
  evSmartGridPriority: 'battery_first',
  evWeight: 1,
  evBatteryCapacityKwh: 60,
  evTargetSoc: 80,
  evAfterSocTarget: 'stop', // stop | preferences; legacy installations keep session completion
  evTargetTime: '07:00',
  evGuaranteeTarget: true,
  evAllowUnselectedTariffForDeadline: false,
  evPvGridTopUpMode: 'full', // off | minimum | full; full preserves pre-0.6.1 behaviour
  evPvStartSurplusW: 1500,
  evPvStopSurplusW: 800,
  evPvStopDelaySeconds: 60,
  evPhases: 3,
  // Legacy snapshot fallback; migration initializes the phase-specific supply voltage.
  evVoltage: 230,
  evVoltageReference: 'phase',
  evMinCurrentA: 6,
  evMaxCurrentA: 32,
  evStandardCurrentA: 16,
  evModeSmartCurrentA: 6,
  evModeStandardCurrentA: 16,
  evCommandIntervalSeconds: 10,
  evPeakGuardStopHoldSeconds: 60,
  evPeakGuardBatteryAssistNormal: false,
  // Optional night-planning source: EV may consume only home-battery energy
  // above the calculated night target SoC. A per-session start gate in app.js
  // requires >1.0 kWh transferable before the night target time.
  evNightSurplusChargeEnabled: false,
  evPeakGuardBatteryAssistEmergency: false,
  evFixedChargeWindowEnabled: true,
  evDynamicCheapEnabled: true,
  evDynamicNormalEnabled: false,
  evDynamicExpensiveEnabled: false,
  evFixedMaxGridImportW: 0,
  evDynamicCheapMaxGridImportW: 0,
  evDynamicNormalMaxGridImportW: 0,
  evDynamicExpensiveMaxGridImportW: 0,
  evSocDeadlineOverrides: [],

  // Optional HVAC flexible-load module. The default PV thresholds mirror the
  // field-tested -800/-200 W strategy and a five-minute control cadence.
  hvacCount: 0,
  hvacName: '',
  hvacEnabled: false,
  hvacAutomaticControlEnabled: true,
  hvacAllowOnBattery: false,
  hvacUsePvSurplus: true,
  // v0.3.48: room temperature selects heat/cool. Outdoor temperature is no
  // longer a mode gate; it only shapes fan speed while a PV HVAC session runs.
  hvacComfortMinC: 21,
  hvacComfortMaxC: 23,
  hvacEnergyDeviationC: 2,
  hvacHeatingActivationBelowC: 20,
  hvacCoolingActivationAboveC: 24,
  hvacPriority: 'comfort',
  hvacCoolingFanProfile: 'normal',
  hvacHeatingFanProfile: 'normal',
  // Legacy settings are kept in defaults for upgrade/read compatibility only.
  hvacCoolingOutdoorThresholdC: 25,
  hvacHeatingOutdoorThresholdC: 18,
  hvacCoolingMinC: 19,
  hvacCoolingMaxC: 24,
  hvacHeatingMinC: 20,
  hvacHeatingMaxC: 23,
  hvacControlIntervalMinutes: 5,
  hvacSurplusStartW: 800,
  hvacSurplusStopW: 200,
  hvacMinBatterySoc: 90,
  hvacStopBatterySoc: 50,
  hvacFastResetImportW: 1000,
  hvacAllowPowerControl: false,
  hvacAllowModeControl: false,
  hvacAllowSetpointControl: true,
  hvacAllowFanControl: false,
  // Generic fan output scale. Mitsubishi installations can use 100/500/100.
  hvacFanMinValue: 0,
  hvacFanMaxValue: 100,
  hvacFanStepValue: 10,

  // Boiler: one cumulative heating cycle per day. The output itself is a simple
  // boolean Flow trigger; HomeFlux only decides when it may be on.
  boilerCount: 0,
  boilerEnabled: false,
  boilerName: 'Boiler',
  boilerStartSoc: 90,
  boilerStopSoc: 70,
  boilerPowerW: 1800,
  boilerCycleMinutes: 90,
  boilerColdResetTime: '07:00',
  boilerFallbackDays: 3,
  boilerTariffPeriod: 'always', // day | night | always
  boilerDayStartTime: '07:00',
  boilerDayEndTime: '23:00',
  boilerTariffMinBatterySoc: 40,
  boilerTariffStopBatterySoc: 30,
  boilerPeakGuardBatterySupportEnabled: false,
  boilerFixedChargeWindowEnabled: false,
  boilerDynamicCheapEnabled: false,
  boilerDynamicNormalEnabled: false,
  boilerDynamicExpensiveEnabled: false,
  priorityEvaluationMinutes: 5,
  flexibleLoadPriorityOrder: ['boiler', 'hvac1', 'hvac2', 'hvac3', 'hvac4'],

  timezone: 'Europe/Brussels',
};


// Additional EV/HVAC instances use the exact same setting model as instance 1.
// Instance 1 deliberately keeps the historical unnumbered keys so every
// existing installation and Flow remains compatible.
// Presentation-only EV Dashboard preferences; not copied into EV control settings.
for (let instance = 1; instance <= 4; instance += 1) {
  const stem = instance === 1 ? 'ev' : `ev${instance}`;
  for (const [suffix, value] of Object.entries(require('./ev-dashboard-config'))) DEFAULTS[stem + suffix] = value;
}

const EV_INSTANCE_DEFAULT_KEYS = [
  'Enabled','Name','SocEnabled','SocFreshnessMinutes','Mode','EmergencyDynamicCheapEnabled','EmergencyDynamicNormalEnabled','EmergencyDynamicExpensiveEnabled','EmergencyFixedWindowEnabled','EmergencyFixedOutsideWindowEnabled','ControlType','SmartPvPriority','SmartPvExportTargetW',
  'SmartGridPriority','Weight','BatteryCapacityKwh','TargetSoc','AfterSocTarget','TargetTime','GuaranteeTarget','AllowUnselectedTariffForDeadline',
  'PvGridTopUpMode','PvStartSurplusW','PvStopSurplusW','PvStopDelaySeconds','Phases','Voltage','VoltageReference',
  'MinCurrentA','MaxCurrentA','StandardCurrentA','ModeSmartCurrentA','ModeStandardCurrentA','CommandIntervalSeconds','PeakGuardStopHoldSeconds',
  'PeakGuardBatteryAssistNormal','NightSurplusChargeEnabled','PeakGuardBatteryAssistEmergency','FixedChargeWindowEnabled','DynamicCheapEnabled','DynamicNormalEnabled','DynamicExpensiveEnabled',
];
const EV_INSTANCE_DEFAULT_SOURCE = {
  Enabled: DEFAULTS.evEnabled,
  Name: '',
  SocEnabled: DEFAULTS.evSocEnabled,
  SocFreshnessMinutes: DEFAULTS.evSocFreshnessMinutes,
  Mode: DEFAULTS.evMode,
  EmergencyDynamicCheapEnabled: DEFAULTS.evEmergencyDynamicCheapEnabled,
  EmergencyDynamicNormalEnabled: DEFAULTS.evEmergencyDynamicNormalEnabled,
  EmergencyDynamicExpensiveEnabled: DEFAULTS.evEmergencyDynamicExpensiveEnabled,
  EmergencyFixedWindowEnabled: DEFAULTS.evEmergencyFixedWindowEnabled,
  EmergencyFixedOutsideWindowEnabled: DEFAULTS.evEmergencyFixedOutsideWindowEnabled,
  ControlType: DEFAULTS.evControlType,
  SmartPvPriority: DEFAULTS.evSmartPvPriority,
  SmartPvExportTargetW: DEFAULTS.evSmartPvExportTargetW,
  SmartGridPriority: DEFAULTS.evSmartGridPriority,
  Weight: DEFAULTS.evWeight,
  BatteryCapacityKwh: DEFAULTS.evBatteryCapacityKwh,
  TargetSoc: DEFAULTS.evTargetSoc,
  AfterSocTarget: DEFAULTS.evAfterSocTarget,
  TargetTime: DEFAULTS.evTargetTime,
  GuaranteeTarget: DEFAULTS.evGuaranteeTarget,
  AllowUnselectedTariffForDeadline: DEFAULTS.evAllowUnselectedTariffForDeadline,
  PvGridTopUpMode: DEFAULTS.evPvGridTopUpMode,
  PvStartSurplusW: DEFAULTS.evPvStartSurplusW,
  PvStopSurplusW: DEFAULTS.evPvStopSurplusW,
  PvStopDelaySeconds: DEFAULTS.evPvStopDelaySeconds,
  Phases: DEFAULTS.evPhases,
  Voltage: DEFAULTS.evVoltage,
  VoltageReference: DEFAULTS.evVoltageReference,
  MinCurrentA: DEFAULTS.evMinCurrentA,
  MaxCurrentA: DEFAULTS.evMaxCurrentA,
  StandardCurrentA: DEFAULTS.evStandardCurrentA,
  ModeSmartCurrentA: DEFAULTS.evModeSmartCurrentA,
  ModeStandardCurrentA: DEFAULTS.evModeStandardCurrentA,
  CommandIntervalSeconds: DEFAULTS.evCommandIntervalSeconds,
  PeakGuardStopHoldSeconds: DEFAULTS.evPeakGuardStopHoldSeconds,
  PeakGuardBatteryAssistNormal: DEFAULTS.evPeakGuardBatteryAssistNormal,
  NightSurplusChargeEnabled: DEFAULTS.evNightSurplusChargeEnabled,
  PeakGuardBatteryAssistEmergency: DEFAULTS.evPeakGuardBatteryAssistEmergency,
  FixedChargeWindowEnabled: DEFAULTS.evFixedChargeWindowEnabled,
  DynamicCheapEnabled: DEFAULTS.evDynamicCheapEnabled,
  DynamicNormalEnabled: DEFAULTS.evDynamicNormalEnabled,
  DynamicExpensiveEnabled: DEFAULTS.evDynamicExpensiveEnabled,
};
for (let instance = 2; instance <= 4; instance += 1) {
  for (const suffix of EV_INSTANCE_DEFAULT_KEYS) DEFAULTS[`ev${instance}${suffix}`] = EV_INSTANCE_DEFAULT_SOURCE[suffix];
}

const HVAC_INSTANCE_DEFAULT_KEYS = [
  'Enabled','Name','AutomaticControlEnabled','AllowOnBattery','UsePvSurplus','ComfortMinC','ComfortMaxC','EnergyDeviationC',
  'HeatingActivationBelowC','CoolingActivationAboveC','Priority','CoolingFanProfile','HeatingFanProfile',
  'ControlIntervalMinutes','SurplusStartW','SurplusStopW','MinBatterySoc','StopBatterySoc','FastResetImportW',
  'AllowPowerControl','AllowModeControl','AllowSetpointControl','AllowFanControl','FanMinValue','FanMaxValue','FanStepValue',
];
const HVAC_INSTANCE_DEFAULT_SOURCE = {
  Enabled: DEFAULTS.hvacEnabled,
  Name: '',
  AutomaticControlEnabled: DEFAULTS.hvacAutomaticControlEnabled,
  AllowOnBattery: DEFAULTS.hvacAllowOnBattery,
  UsePvSurplus: DEFAULTS.hvacUsePvSurplus,
  ComfortMinC: DEFAULTS.hvacComfortMinC,
  ComfortMaxC: DEFAULTS.hvacComfortMaxC,
  EnergyDeviationC: DEFAULTS.hvacEnergyDeviationC,
  HeatingActivationBelowC: DEFAULTS.hvacHeatingActivationBelowC,
  CoolingActivationAboveC: DEFAULTS.hvacCoolingActivationAboveC,
  Priority: DEFAULTS.hvacPriority,
  CoolingFanProfile: DEFAULTS.hvacCoolingFanProfile,
  HeatingFanProfile: DEFAULTS.hvacHeatingFanProfile,
  ControlIntervalMinutes: DEFAULTS.hvacControlIntervalMinutes,
  SurplusStartW: DEFAULTS.hvacSurplusStartW,
  SurplusStopW: DEFAULTS.hvacSurplusStopW,
  MinBatterySoc: DEFAULTS.hvacMinBatterySoc,
  StopBatterySoc: DEFAULTS.hvacStopBatterySoc,
  FastResetImportW: DEFAULTS.hvacFastResetImportW,
  AllowPowerControl: DEFAULTS.hvacAllowPowerControl,
  AllowModeControl: DEFAULTS.hvacAllowModeControl,
  AllowSetpointControl: DEFAULTS.hvacAllowSetpointControl,
  AllowFanControl: DEFAULTS.hvacAllowFanControl,
  FanMinValue: DEFAULTS.hvacFanMinValue,
  FanMaxValue: DEFAULTS.hvacFanMaxValue,
  FanStepValue: DEFAULTS.hvacFanStepValue,
};
Object.assign(DEFAULTS, require('./hvac-permanent').defaults());
for (let instance = 2; instance <= 10; instance += 1) {
  for (const suffix of HVAC_INSTANCE_DEFAULT_KEYS) DEFAULTS[`hvac${instance}${suffix}`] = HVAC_INSTANCE_DEFAULT_SOURCE[suffix];
}

for (const rate of DEFAULTS.touRates) {
  rate.boilerChargeAllowed = false;
  rate.evPvGridTopUpAllowed = Boolean(rate.evChargeAllowed);
  for (let instance = 2; instance <= 4; instance += 1) {
    rate[`ev${instance}ChargeAllowed`] = false;
    rate[`ev${instance}PvChargeAllowed`] = true;
    rate[`ev${instance}PvMinSurplusW`] = 0;
    rate[`ev${instance}PvStopGridImportW`] = 1000;
    rate[`ev${instance}PvGridTopUpAllowed`] = false;
  }
}

// Per-battery split command output for batteries that require separate working
// modes and power registers (for example Huawei LUNA). Disabled by default so
// existing installations keep the original single-command behaviour.
for (let battery = 1; battery <= 8; battery += 1) {
  DEFAULTS[`splitCommandBattery${battery}Enabled`] = false;
  DEFAULTS[`splitCommandBattery${battery}ChargePowerPositive`] = false;
  DEFAULTS[`splitCommandBattery${battery}KeepMinimumPower`] = true;
  DEFAULTS[`splitCommandBattery${battery}MinimumPowerW`] = 100;
  DEFAULTS[`splitCommandBattery${battery}ZeroMode`] = 'discharge';
  DEFAULTS[`splitCommandBattery${battery}ChargeMinSwitchSeconds`] = 60;
  DEFAULTS[`splitCommandBattery${battery}DischargeMinSwitchSeconds`] = 60;
  DEFAULTS[`splitCommandBattery${battery}MinBetweenSwitchSeconds`] = 60;
  DEFAULTS[`splitCommandBattery${battery}DirectionConfirmSeconds`] = 15;
  DEFAULTS[`splitCommandBattery${battery}SafetyModeResendEnabled`] = false;
  DEFAULTS[`splitCommandBattery${battery}SafetyModeResendSeconds`] = 600;
}

// HVAC owns its settings in the app/controller. Battery calculations need
// neither those defaults nor their stored values, including during startup.
// Keep exported DEFAULTS complete for migrations and existing integrations.
const BATTERY_DEFAULTS = Object.fromEntries(Object.entries(DEFAULTS).filter(([key]) => !key.startsWith('hvac')));

function batterySettings(input = {}) {
  const settings = { ...BATTERY_DEFAULTS };
  for (const key in input) {
    if (!key.startsWith('hvac') && Object.prototype.hasOwnProperty.call(input, key)) {
      if (key === '__proto__') Object.defineProperty(settings, key, { value: input[key], enumerable: true, writable: true, configurable: true });
      else settings[key] = input[key];
    }
  }
  return settings;
}

function clamp(value, min, max) {
  const n = Number(value);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function asNumber(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function normalizedBatteryCount(settings = {}) {
  const raw = settings?.batteryCount;
  const configured = raw === null || raw === undefined || raw === ''
    ? Number(DEFAULTS.batteryCount)
    : Number(raw);
  const fallback = Number.isFinite(Number(DEFAULTS.batteryCount)) ? Number(DEFAULTS.batteryCount) : 0;
  return Math.round(clamp(Number.isFinite(configured) ? configured : fallback, 0, 8));
}

function batteryCommandStep(settings) {
  const configured = Math.round(asNumber(settings.batteryCommandStepW, 1));
  return [1, 10, 100].includes(configured) ? configured : 1;
}

function roundBatteryCommand(value, settings) {
  const step = batteryCommandStep(settings);
  if (step <= 1) return Math.round(asNumber(value, 0));
  const numeric = asNumber(value, 0);
  if (numeric === 0) return 0;
  return Math.sign(numeric) * Math.floor(Math.abs(numeric) / step) * step;
}


function gridZeroBand(settings) {
  let min = asNumber(settings.gridZeroMinW, -5);
  let max = asNumber(settings.gridZeroMaxW, 25);
  if (min > max) [min, max] = [max, min];
  if (Number.isFinite(settings._injectionNetTargetW)) {
    const half=(max-min)/2;return {min:settings._injectionNetTargetW-half,max:settings._injectionNetTargetW+half};
  }
  return { min, max };
}

function gridControlErrorW(gridPowerW, settings, averageBatterySoc = null) {
  const grid = asNumber(gridPowerW, 0);
  const band = gridZeroBand(settings);
  const target = (band.min + band.max) / 2;

  // With zero-export/PV control enabled, keep the configured export buffer
  // ONLY once the battery is above the same SoC threshold that allows PV
  // curtailment. Below that threshold all available solar should first remain
  // available to charge the home battery, so normal regulation aims at the
  // configured zero-band centre instead of deliberately holding export.
  if (!Number.isFinite(settings._injectionNetTargetW) && Boolean(settings.exportLimitEnabled)) {
    const minimumExportW = Math.max(0, asNumber(settings.minimumExportW, 50));
    const configuredCurtailSoc = asNumber(settings.pvCurtailMinBatterySoc, 95);
    const minCurtailSoc = clamp(configuredCurtailSoc, 0, 100);
    const exportBufferAllowed = averageBatterySoc !== null
      && Number.isFinite(Number(averageBatterySoc))
      && Number(averageBatterySoc) >= minCurtailSoc;
    if (exportBufferAllowed && grid <= -minimumExportW) return grid + minimumExportW;
  }

  // Inside the configured zero band we keep the last real battery setpoint.
  // Once regulation is needed again, aim for the CENTER of that band instead
  // of 0 W. Example: a 5..25 W band targets 15 W. This creates equal room on
  // both sides before another correction is needed and therefore reduces
  // needless setpoint chatter.
  return grid >= band.min && grid <= band.max ? 0 : grid - target;
}

function isDynamicContract(settingsOrType) {
  const type = typeof settingsOrType === 'string'
    ? settingsOrType
    : String(settingsOrType?.contractType || '');
  return type === 'dynamic' || type === 'dynamic_quarter' || type === 'dynamic_hour';
}

function currencyDisplay(settings) {
  const value = String(settings?.currencySymbol ?? '€').trim();
  return value || '€';
}

function priceDisplay(value, settings, decimals = 3) {
  const currency = currencyDisplay(settings);
  const separator = /^[\p{L}\p{N}]+$/u.test(currency) ? ' ' : '';
  return `${currency}${separator}${Number(value).toFixed(decimals)}`;
}

function tariffClassLabel(className) {
  if (className === 'cheap') return 'Goedkoop';
  if (className === 'expensive') return 'Duur';
  return 'Normaal';
}

function controlGain(settings) {
  const profile = String(settings.controlProfile || 'normal');
  const profiles = {
    quiet: 0.65,
    normal: 0.85,
    exact: 1.00,
    // Legacy alias from <= v0.2.26. migrateSettings() converts saved values,
    // but keeping this alias makes the engine safe for previews/tests during upgrade.
    aggressive: 1.00,
  };
  // PV delta is a signal to select LIVE grid input in app.js. It must never
  // multiply the correction itself; measured grid power remains authoritative.
  return profiles[profile] || profiles.normal;
}

function parseTime(value) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(value || ''));
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return (hour * 60) + minute;
}

const ZONED_FORMATTERS = new Map();

function getZonedFormatter(timezone = 'UTC') {
  const key = String(timezone || 'UTC');
  let formatter = ZONED_FORMATTERS.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: key,
      weekday: 'short',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    ZONED_FORMATTERS.set(key, formatter);
  }
  return formatter;
}

function zonedParts(date, timezone = 'UTC') {
  const parts = getZonedFormatter(timezone).formatToParts(date);
  let year = 1970;
  let month = 1;
  let day = 1;
  let hour = 0;
  let minute = 0;
  let weekday = 1;
  for (const part of parts) {
    if (part.type === 'year') year = Number(part.value) || 1970;
    else if (part.type === 'month') month = Number(part.value) || 1;
    else if (part.type === 'day') day = Number(part.value) || 1;
    else if (part.type === 'hour') hour = Number(part.value) || 0;
    else if (part.type === 'minute') minute = Number(part.value) || 0;
    else if (part.type === 'weekday') weekday = ({ Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 })[part.value] || 1;
  }
  return {
    year,
    month,
    day,
    hour,
    minute,
    minuteOfDay: (hour * 60) + minute,
    weekday,
    dateKey: `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
  };
}


function seasonForDate(date, timezone = 'UTC') {
  const month = zonedParts(date, timezone).month;
  if (month === 12 || month <= 2) return 'winter';
  if (month <= 5) return 'spring';
  if (month <= 8) return 'summer';
  return 'autumn';
}

function peakReserveMonthEnabled(settings, month) {
  const normalizedMonth = Math.max(1, Math.min(12, Math.round(Number(month) || 1)));
  return Boolean(settings[`peakReserveMonth${normalizedMonth}`]);
}

function minuteOfDay(date, timezone = 'UTC') {
  return zonedParts(date, timezone).minuteOfDay;
}

function inWindow(nowMinute, startMinute, endMinute) {
  if (startMinute === null || endMinute === null) return false;
  if (startMinute === endMinute) return true;
  if (startMinute < endMinute) return nowMinute >= startMinute && nowMinute < endMinute;
  return nowMinute >= startMinute || nowMinute < endMinute;
}

function localDateAfterMinutes(now, deltaMinutes, targetMinute, timezone = 'UTC') {
  const base = Math.floor(now.getTime() / 60000) * 60000;
  let candidate = new Date(base + (deltaMinutes * 60000));
  // Normally local minutes map 1:1 to elapsed minutes. Around DST switches they
  // can differ by an hour; correct that with at most one extra formatter call.
  const actualMinute = minuteOfDay(candidate, timezone);
  if (actualMinute !== targetMinute) {
    let correction = targetMinute - actualMinute;
    if (correction > 720) correction -= 1440;
    if (correction < -720) correction += 1440;
    candidate = new Date(candidate.getTime() + (correction * 60000));
  }
  return candidate;
}

function nextOccurrence(now, minute, timezone = 'UTC') {
  const local = zonedParts(now, timezone);
  let delta = minute - local.minuteOfDay;
  if (delta <= 0) delta += 1440;
  return localDateAfterMinutes(now, delta, minute, timezone);
}

function formatDuration(ms) {
  const minutes = Math.max(0, Math.round(ms / 60000));
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours > 0 && mins > 0) return `${hours}u ${String(mins).padStart(2, '0')}m`;
  if (hours > 0) return `${hours}u`;
  return `${mins}m`;
}

function formatHours(hours) {
  if (!Number.isFinite(hours) || hours < 0) return '';
  return formatDuration(hours * 60 * 60 * 1000);
}

function zonedWeekday(date, timezone = 'UTC') {
  return zonedParts(date, timezone).weekday;
}

function normalizeDays(days) {
  if (!Array.isArray(days)) return [1, 2, 3, 4, 5, 6, 7];
  return [...new Set(days.map(Number).filter(day => day >= 1 && day <= 7))].sort((a, b) => a - b);
}

function legacyTouChargeMode(nightValue, dayValue) {
  if (nightValue === null || nightValue === undefined) {
    if (dayValue === null || dayValue === undefined) return null;
  }
  const night = Boolean(nightValue);
  const day = Boolean(dayValue);
  if (night && day) return 'always';
  if (night) return 'night';
  if (day) return 'day';
  return 'never';
}

function normalizeTouChargeMode(value, nightValue, dayValue) {
  const normalized = String(value || '').toLowerCase();
  if (['never', 'night', 'day', 'always'].includes(normalized)) return normalized;
  return legacyTouChargeMode(nightValue, dayValue);
}

function touChargeModeForWeekday(tariff, weekday) {
  if (!tariff) return null;
  const weekend = Number(weekday) === 6 || Number(weekday) === 7;
  const explicit = weekend ? tariff.weekendChargeMode : tariff.weekdayChargeMode;
  return normalizeTouChargeMode(explicit, tariff.nightChargeAllowed, tariff.dayChargeAllowed);
}

function sanitizeTariffs(settings) {
  const rates = Array.isArray(settings.touRates) ? settings.touRates : [];
  const schedule = Array.isArray(settings.touSchedule) ? settings.touSchedule : [];

  if (rates.length > 0 && schedule.length > 0) {
    const rateMap = new Map(rates.map((rate, index) => {
      const id = String(rate.id || `rate-${index + 1}`);
      return [id, {
        id,
        name: String(rate.name || `Tarief ${index + 1}`),
        importPrice: asNumber(rate.importPrice, 0),
        feedInPrice: asNumber(rate.feedInPrice, 0),
        weekdayChargeMode: normalizeTouChargeMode(rate.weekdayChargeMode, rate.nightChargeAllowed, rate.dayChargeAllowed),
        weekendChargeMode: normalizeTouChargeMode(rate.weekendChargeMode, rate.nightChargeAllowed, rate.dayChargeAllowed),
        nightChargeAllowed: rate.nightChargeAllowed === undefined ? null : Boolean(rate.nightChargeAllowed),
        dayChargeAllowed: rate.dayChargeAllowed === undefined ? null : Boolean(rate.dayChargeAllowed),
        avoidGridImport: rate.avoidGridImport === undefined ? null : Boolean(rate.avoidGridImport),
        sunChanceReserveAllowed: typeof rate.sunChanceReserveAllowed === 'boolean' ? rate.sunChanceReserveAllowed : null,
        lowForecastBatterySave: Boolean(rate.lowForecastBatterySave),
        lowForecastDischargeToTarget: Boolean(rate.lowForecastDischargeToTarget),
        highForecastBatterySave: Boolean(rate.highForecastBatterySave),
        highForecastDischargeToTarget: Boolean(rate.highForecastDischargeToTarget),
      }];
    }));

    return schedule
      .map((block, index) => {
        const rate = rateMap.get(String(block.rateId || ''));
        return {
          id: `schedule-${index + 1}`,
          rateId: rate ? rate.id : '',
          name: rate ? rate.name : 'Onbekend tarief',
          start: String(block.start || '00:00'),
          end: String(block.end || '00:00'),
          days: normalizeDays(block.days),
          importPrice: rate ? rate.importPrice : 0,
          feedInPrice: rate ? rate.feedInPrice : 0,
          weekdayChargeMode: rate ? rate.weekdayChargeMode : null,
          weekendChargeMode: rate ? rate.weekendChargeMode : null,
          nightChargeAllowed: rate ? rate.nightChargeAllowed : null,
          dayChargeAllowed: rate ? rate.dayChargeAllowed : null,
          avoidGridImport: rate ? rate.avoidGridImport : null,
          sunChanceReserveAllowed: rate ? rate.sunChanceReserveAllowed : null,
          lowForecastBatterySave: rate ? Boolean(rate.lowForecastBatterySave) : false,
          lowForecastDischargeToTarget: rate ? Boolean(rate.lowForecastDischargeToTarget) : false,
          highForecastBatterySave: rate ? Boolean(rate.highForecastBatterySave) : false,
          highForecastDischargeToTarget: rate ? Boolean(rate.highForecastDischargeToTarget) : false,
          startMinute: parseTime(block.start),
          endMinute: parseTime(block.end),
        };
      })
      .filter(t => t.rateId && t.startMinute !== null && t.endMinute !== null && t.days.length > 0);
  }

  // Backward compatibility with the earliest v0.1.0 test build.
  const legacy = Array.isArray(settings.touTariffs) ? settings.touTariffs : [];
  return legacy
    .map((t, index) => ({
      id: `legacy-${index + 1}`,
      rateId: `legacy-${index + 1}`,
      name: String(t.name || `Tarief ${index + 1}`),
      start: String(t.start || '00:00'),
      end: String(t.end || '00:00'),
      days: normalizeDays(t.days),
      importPrice: asNumber(t.importPrice, 0),
      feedInPrice: asNumber(t.feedInPrice, 0),
      weekdayChargeMode: normalizeTouChargeMode(t.weekdayChargeMode, t.nightChargeAllowed, t.dayChargeAllowed),
      weekendChargeMode: normalizeTouChargeMode(t.weekendChargeMode, t.nightChargeAllowed, t.dayChargeAllowed),
      nightChargeAllowed: t.nightChargeAllowed === undefined ? null : Boolean(t.nightChargeAllowed),
      dayChargeAllowed: t.dayChargeAllowed === undefined ? null : Boolean(t.dayChargeAllowed),
      avoidGridImport: t.avoidGridImport === undefined ? null : Boolean(t.avoidGridImport),
      sunChanceReserveAllowed: typeof t.sunChanceReserveAllowed === 'boolean' ? t.sunChanceReserveAllowed : null,
      lowForecastBatterySave: Boolean(t.lowForecastBatterySave),
      lowForecastDischargeToTarget: Boolean(t.lowForecastDischargeToTarget),
      highForecastBatterySave: Boolean(t.highForecastBatterySave),
      highForecastDischargeToTarget: Boolean(t.highForecastDischargeToTarget),
      startMinute: parseTime(t.start),
      endMinute: parseTime(t.end),
    }))
    .filter(t => t.startMinute !== null && t.endMinute !== null && t.days.length > 0);
}

function tariffMatchesLocal(tariff, minute, today) {
  if (tariff.startMinute === tariff.endMinute) return tariff.days.includes(today);
  if (tariff.startMinute < tariff.endMinute) {
    return tariff.days.includes(today) && minute >= tariff.startMinute && minute < tariff.endMinute;
  }
  if (minute >= tariff.startMinute) return tariff.days.includes(today);
  if (minute < tariff.endMinute) {
    const previousLocalDay = today === 1 ? 7 : today - 1;
    return tariff.days.includes(previousLocalDay);
  }
  return false;
}

function tariffMatchesAt(tariff, date, timezone) {
  const local = zonedParts(date, timezone);
  return tariffMatchesLocal(tariff, local.minuteOfDay, local.weekday);
}

function tariffClass(tariff, tariffs) {
  if (!tariff || tariffs.length === 0) return 'normal';
  const prices = tariffs.map(t => t.importPrice);
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  if (maxPrice <= minPrice) return 'normal';
  if (tariff.importPrice === minPrice) return 'cheap';
  if (tariff.importPrice === maxPrice) return 'expensive';
  return 'normal';
}

function touAvoidGridImport(tariff, className = 'normal') {
  if (!tariff) return false;
  // Missing fields mean pre-v0.3.85 settings/test fixtures. Explicit
  // import-avoidance is then considered unset; determineBaseMode preserves the
  // legacy expensive-price behaviour after Battery Save has had its old priority.
  if (tariff.avoidGridImport === null || tariff.avoidGridImport === undefined) return false;
  return Boolean(tariff.avoidGridImport);
}

function touChargeAllowed(tariff, className = 'normal', nightPlanning = false, weekday = null) {
  if (!tariff || touAvoidGridImport(tariff, className)) return false;
  const mode = weekday === null || weekday === undefined ? null : touChargeModeForWeekday(tariff, weekday);
  if (mode !== null) {
    if (mode === 'always') return true;
    if (mode === 'night') return Boolean(nightPlanning);
    if (mode === 'day') return !nightPlanning;
    return false;
  }
  const value = nightPlanning ? tariff.nightChargeAllowed : tariff.dayChargeAllowed;
  if (value === null || value === undefined) return className === 'cheap';
  return Boolean(value);
}

function remainingCurrentTariffMinutes(now, tariff, timezone = 'UTC') {
  if (!tariff) return 0;
  const local = zonedParts(now, timezone);
  const start = Number(tariff.startMinute);
  const end = Number(tariff.endMinute);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return 0;
  if (start === end) return 1440;
  let delta;
  if (start < end) delta = end - local.minuteOfDay;
  else if (local.minuteOfDay >= start) delta = (1440 - local.minuteOfDay) + end;
  else delta = end - local.minuteOfDay;
  return Math.max(1, Math.ceil(delta));
}

function findTouBlockAt(date, tariffs, timezone) {
  const local = zonedParts(date, timezone);
  return tariffs.find(tariff => tariffMatchesLocal(tariff, local.minuteOfDay, local.weekday)) || null;
}

function sameTariffState(a, b, weekdayA = null, weekdayB = null) {
  if (!a && !b) return true;
  if (!a || !b) return false;
  const policyA = weekdayA === null ? null : touChargeModeForWeekday(a, weekdayA);
  const policyB = weekdayB === null ? null : touChargeModeForWeekday(b, weekdayB);
  return String(a.rateId || a.id || '') === String(b.rateId || b.id || '')
    && a.importPrice === b.importPrice
    && a.feedInPrice === b.feedInPrice
    && (weekdayA === null || weekdayB === null ? (
      a.nightChargeAllowed === b.nightChargeAllowed
      && a.dayChargeAllowed === b.dayChargeAllowed
      && a.weekdayChargeMode === b.weekdayChargeMode
      && a.weekendChargeMode === b.weekendChargeMode
    ) : policyA === policyB)
    && a.avoidGridImport === b.avoidGridImport;
}

function findNextTouTransition(now, current, tariffs, timezone) {
  if (!tariffs.length) return { at: null, tariff: null };
  const local = zonedParts(now, timezone);
  const boundaries = [...new Set([0, ...tariffs.flatMap(t => [t.startMinute, t.endMinute])])]
    .filter(Number.isFinite)
    .sort((a, b) => a - b);

  let best = null;
  for (let dayOffset = 0; dayOffset <= 8; dayOffset += 1) {
    const weekday = ((local.weekday - 1 + dayOffset) % 7) + 1;
    for (const minute of boundaries) {
      const delta = (dayOffset * 1440) + minute - local.minuteOfDay;
      if (delta <= 0) continue;
      if (best && delta >= best.delta) continue;
      const candidate = tariffs.find(tariff => tariffMatchesLocal(tariff, minute, weekday)) || null;
      if (!sameTariffState(candidate, current, weekday, local.weekday)) {
        best = {
          delta,
          at: localDateAfterMinutes(now, delta, minute, timezone),
          tariff: candidate,
        };
      }
    }
    if (best && best.delta < ((dayOffset + 1) * 1440)) break;
  }
  return best ? { at: best.at, tariff: best.tariff } : { at: null, tariff: null };
}

function countRemainingCheapMinutes(now, currentClass, tariffs, timezone) {
  if (currentClass !== 'cheap') return 0;
  const current = findTouBlockAt(now, tariffs, timezone);
  const transition = findNextTouTransition(now, current, tariffs, timezone);
  if (!transition.at) return 0;
  return Math.max(1, Math.ceil((transition.at.getTime() - now.getTime()) / 60000));
}

function sanitizeDynamicSlots(settings) {
  const slots = Array.isArray(settings.dynamicSlots) ? settings.dynamicSlots : [];
  return slots
    .map(s => ({
      time: String(s.time || ''),
      minute: parseTime(s.time),
      price: asNumber(s.price, NaN),
    }))
    .filter(s => s.minute !== null && Number.isFinite(s.price))
    .sort((a, b) => a.minute - b.minute);
}

function inferDynamicInterval(slots) {
  if (!Array.isArray(slots) || slots.length < 2) return 15;
  const diffs = [];
  for (let i = 1; i < slots.length; i += 1) {
    const diff = slots[i].minute - slots[i - 1].minute;
    if (diff > 0 && diff <= 180) diffs.push(diff);
  }
  if (!diffs.length) return 15;
  diffs.sort((a, b) => a - b);
  return diffs[Math.floor(diffs.length / 2)] || 15;
}


function addCalendarDays(parts, dayOffset) {
  const date = new Date(Date.UTC(
    Number(parts.year) || 1970,
    Math.max(0, (Number(parts.month) || 1) - 1),
    (Number(parts.day) || 1) + Number(dayOffset || 0),
    12,
    0,
    0,
    0,
  ));
  const weekday = date.getUTCDay() === 0 ? 7 : date.getUTCDay();
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
    weekday,
    dateKey: `${String(date.getUTCFullYear()).padStart(4, '0')}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`,
  };
}

function localDateAtMinute(dateParts, minuteInput, timezone = 'UTC') {
  const rawMinute = Number(minuteInput) || 0;
  const dayOffset = Math.floor(rawMinute / 1440);
  const minute = ((rawMinute % 1440) + 1440) % 1440;
  const target = addCalendarDays(dateParts, dayOffset);
  const targetHour = Math.floor(minute / 60);
  const targetMinute = minute % 60;
  const desiredPseudo = Date.UTC(target.year, target.month - 1, target.day, targetHour, targetMinute, 0, 0);
  let timestamp = desiredPseudo;

  // Convert a local calendar minute to UTC without assuming a fixed offset.
  // Iterating on the formatted local calendar value is DST-safe for ordinary
  // and fall-back days. The bounded scan handles an ambiguous/non-existent
  // boundary as predictably as possible without adding a timezone dependency.
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const actual = zonedParts(new Date(timestamp), timezone);
    const actualPseudo = Date.UTC(actual.year, actual.month - 1, actual.day, actual.hour, actual.minute, 0, 0);
    const delta = desiredPseudo - actualPseudo;
    if (Math.abs(delta) < 60000) return new Date(timestamp);
    timestamp += delta;
  }

  for (let offset = -180; offset <= 180; offset += 1) {
    const candidate = new Date(timestamp + (offset * 60000));
    const actual = zonedParts(candidate, timezone);
    if (actual.dateKey === target.dateKey && actual.minuteOfDay === minute) return candidate;
  }
  return new Date(timestamp);
}

function mergePlanningBlocks(blocks) {
  const sorted = (Array.isArray(blocks) ? blocks : [])
    .filter(block => Number(block?.endAt) > Number(block?.startAt))
    .sort((a, b) => Number(a.startAt) - Number(b.startAt));
  const merged = [];
  for (const block of sorted) {
    const previous = merged[merged.length - 1];
    const sameLabel = previous
      && String(previous.tariffLabel || '') === String(block.tariffLabel || '')
      && Number(previous.price) === Number(block.price);
    if (sameLabel && Number(block.startAt) <= Number(previous.endAt) + 1000) {
      previous.endAt = Math.max(Number(previous.endAt), Number(block.endAt));
    } else {
      merged.push({ ...block, startAt: Number(block.startAt), endAt: Number(block.endAt) });
    }
  }
  return merged;
}

function buildTouPlanningOccurrences(settings, targetDate, timezone) {
  const tariffs = sanitizeTariffs(settings);
  const occurrences = [];
  for (let dateOffset = -2; dateOffset <= 1; dateOffset += 1) {
    const date = addCalendarDays(targetDate, dateOffset);
    for (const tariff of tariffs) {
      if (!tariff.days.includes(date.weekday)) continue;
      const crossesMidnight = tariff.startMinute === tariff.endMinute || tariff.endMinute < tariff.startMinute;
      const startAt = localDateAtMinute(date, tariff.startMinute, timezone).getTime();
      const endAt = localDateAtMinute(addCalendarDays(date, crossesMidnight ? 1 : 0), tariff.endMinute, timezone).getTime();
      if (endAt <= startAt) continue;
      const className = tariffClass(tariff, tariffs);
      let segmentStartAt = startAt;
      while (segmentStartAt < endAt) {
        const segmentLocal = zonedParts(new Date(segmentStartAt), timezone);
        const nextLocalMidnight = localDateAtMinute(addCalendarDays(segmentLocal, 1), 0, timezone).getTime();
        const segmentEndAt = Math.min(endAt, nextLocalMidnight);
        occurrences.push({
          startAt: segmentStartAt,
          endAt: segmentEndAt,
          tariffLabel: tariff.name,
          price: tariff.importPrice,
          className,
          weekdayChargeMode: tariff.weekdayChargeMode,
          weekendChargeMode: tariff.weekendChargeMode,
          nightChargeAllowed: touChargeAllowed(tariff, className, true, segmentLocal.weekday),
          dayChargeAllowed: touChargeAllowed(tariff, className, false, segmentLocal.weekday),
          avoidGridImport: touAvoidGridImport(tariff, className),
        });
        segmentStartAt = segmentEndAt;
      }
    }
  }
  return occurrences.sort((a, b) => a.startAt - b.startAt);
}

function findAnchoredPeak(occurrences, dateParts, anchorMinute, timezone) {
  const anchorAt = localDateAtMinute(dateParts, anchorMinute, timezone).getTime();
  const targetEnd = localDateAtMinute(addCalendarDays(dateParts, 1), 0, timezone).getTime();
  const peaks = occurrences
    .filter(item => item.className === 'expensive' && item.endAt > anchorAt - 1 && item.startAt < targetEnd + (12 * 60 * 60 * 1000))
    .sort((a, b) => a.startAt - b.startAt);
  const containing = peaks.find(item => item.startAt <= anchorAt && item.endAt > anchorAt);
  const following = peaks.find(item => item.startAt >= anchorAt);
  return {
    anchorAt,
    peak: containing || following || null,
  };
}

function buildFixedPlanningOccurrences(settings, targetDate, timezone) {
  const startMinute = parseTime(settings.fixedChargeWindowStart);
  const endMinute = parseTime(settings.fixedChargeWindowEnd);
  if (startMinute === null || endMinute === null) return [];
  const blocks = [];
  for (let dateOffset = -2; dateOffset <= 1; dateOffset += 1) {
    const date = addCalendarDays(targetDate, dateOffset);
    const crossesMidnight = startMinute === endMinute || endMinute < startMinute;
    const startAt = localDateAtMinute(date, startMinute, timezone).getTime();
    const endAt = localDateAtMinute(addCalendarDays(date, crossesMidnight ? 1 : 0), endMinute, timezone).getTime();
    if (endAt > startAt) {
      blocks.push({
        startAt,
        endAt,
        tariffLabel: 'Laadvenster',
        price: asNumber(settings.fixedImportPrice, 0),
        className: 'cheap',
      });
    }
  }
  return blocks.sort((a, b) => a.startAt - b.startAt);
}

function resolvePlanningPhaseBounds(inputState = {}, settings = {}, nowInput = new Date()) {
  const now = nowInput instanceof Date ? nowInput : new Date(nowInput);
  const timezone = settings.timezone || 'UTC';
  const nightPlanning = Boolean(inputState.nightPlanningActive);
  const targetDayOffset = String(inputState.planningForecastDay || 'today') === 'tomorrow' ? 1 : 0;
  const targetDate = addCalendarDays(zonedParts(now, timezone), targetDayOffset);
  const previousDate = addCalendarDays(targetDate, -1);
  const dayTargetMinute = parseTime(settings.solarTargetTime);
  const nightTargetMinute = parseTime(settings.nightTargetTime);
  const dayMinute = dayTargetMinute === null ? 17 * 60 : dayTargetMinute;
  const nightMinute = nightTargetMinute === null ? 7 * 60 : nightTargetMinute;

  // The two configured target times deliberately split the planning day:
  // night: previous daytime target -> morning target
  // day:   morning target -> daytime target
  // Availability calculations still use max(now, block start), so elapsed
  // parts of a phase are display context only and can never be charged again.
  const startAt = nightPlanning
    ? localDateAtMinute(previousDate, dayMinute, timezone).getTime()
    : localDateAtMinute(targetDate, nightMinute, timezone).getTime();
  const targetAt = localDateAtMinute(targetDate, nightPlanning ? nightMinute : dayMinute, timezone).getTime();

  return {
    nightPlanning,
    phase: nightPlanning ? 'night' : 'day',
    targetDate,
    previousDate,
    targetDateKey: targetDate.dateKey,
    startAt,
    targetAt,
    targetLabel: nightPlanning ? 'Nacht-doelmoment' : 'Dag-doelmoment',
  };
}

function resolvePlanningCycle(inputState = {}, settings = {}, nowInput = new Date()) {
  const now = nowInput instanceof Date ? nowInput : new Date(nowInput);
  const timezone = settings.timezone || 'UTC';
  const phase = resolvePlanningPhaseBounds(inputState, settings, now);
  const { targetDate, startAt: phaseStartAt, targetAt, nightPlanning } = phase;

  if (settings.contractType === 'tou') {
    const occurrences = buildTouPlanningOccurrences(settings, targetDate, timezone);
    const cheapBlocks = mergePlanningBlocks(occurrences
      .filter(item => (nightPlanning ? item.nightChargeAllowed : item.dayChargeAllowed)
        && item.endAt > phaseStartAt && item.startAt < targetAt)
      .map(item => ({
        startAt: Math.max(item.startAt, phaseStartAt),
        endAt: Math.min(item.endAt, targetAt),
        tariffLabel: item.tariffLabel,
        price: item.price,
      })));
    return {
      type: 'tou',
      planningPhase: phase.phase,
      targetDateKey: phase.targetDateKey,
      startAt: phaseStartAt,
      chargeDeadlineAt: targetAt,
      peakStartAt: targetAt,
      peakEndAt: targetAt,
      peakLabel: phase.targetLabel,
      endAt: targetAt,
      cheapBlocks,
    };
  }

  if (!isDynamicContract(settings)) {
    const cheapBlocks = mergePlanningBlocks(buildFixedPlanningOccurrences(settings, targetDate, timezone)
      .filter(item => item.endAt > phaseStartAt && item.startAt < targetAt)
      .map(item => ({
        startAt: Math.max(item.startAt, phaseStartAt),
        endAt: Math.min(item.endAt, targetAt),
        tariffLabel: item.tariffLabel,
        price: item.price,
      })));
    return {
      type: 'fixed',
      planningPhase: phase.phase,
      targetDateKey: phase.targetDateKey,
      startAt: phaseStartAt,
      chargeDeadlineAt: targetAt,
      peakStartAt: targetAt,
      peakEndAt: targetAt,
      peakLabel: phase.targetLabel,
      endAt: targetAt,
      cheapBlocks,
    };
  }

  return null;
}

function planningChargeAvailability(cycle, nowInput = new Date()) {
  if (!cycle || !Array.isArray(cycle.cheapBlocks)) return { eligibleNow: false, minutes: 0 };
  const now = nowInput instanceof Date ? nowInput.getTime() : Number(nowInput);
  const eligibleNow = cycle.cheapBlocks.some(block => now >= block.startAt && now < block.endAt);
  if (!eligibleNow) return { eligibleNow: false, minutes: 0 };
  const deadline = Number(cycle.chargeDeadlineAt) || Number.MAX_SAFE_INTEGER;
  const milliseconds = cycle.cheapBlocks.reduce((total, block) => {
    const startAt = Math.max(now, Number(block.startAt));
    const endAt = Math.min(deadline, Number(block.endAt));
    return total + Math.max(0, endAt - startAt);
  }, 0);
  return { eligibleNow: true, minutes: Math.max(0, Math.ceil(milliseconds / 60000)) };
}

function findCurrentTariff(now, settings, planningState = null) {
  const timezone = settings.timezone || 'UTC';
  const nowMinute = minuteOfDay(now, timezone);
  const planningCycle = planningState && !isDynamicContract(settings)
    ? resolvePlanningCycle(planningState, settings, now)
    : null;

  if (settings.contractType === 'tou') {
    const tariffs = sanitizeTariffs(settings);
    const current = findTouBlockAt(now, tariffs, timezone);
    if (!current || tariffs.length === 0) {
      const next = findNextTouTransition(now, null, tariffs, timezone);
      return {
        kind: 'tou',
        label: 'Geen tarief',
        price: null,
        className: 'normal',
        nextAt: next.at,
        nextLabel: next.tariff ? next.tariff.name : null,
        selectedChargeMinutes: 0,
        rateId: null,
        nightChargeAllowed: false,
        dayChargeAllowed: false,
        avoidGridImport: false,
        lowForecastBatterySave: false,
        lowForecastDischargeToTarget: false,
      };
    }

    const className = tariffClass(current, tariffs);
    const transition = findNextTouTransition(now, current, tariffs, timezone);
    const nightPlanning = Boolean(planningState?.nightPlanningActive);
    const currentWeekday = zonedParts(now, timezone).weekday;
    const avoidGridImportConfigured = current.avoidGridImport !== null && current.avoidGridImport !== undefined;
    const avoidGridImport = touAvoidGridImport(current, className);
    const nightChargeAllowed = touChargeAllowed(current, className, true, currentWeekday);
    const dayChargeAllowed = touChargeAllowed(current, className, false, currentWeekday);
    const currentChargeAllowed = nightPlanning ? nightChargeAllowed : dayChargeAllowed;
    const cycleAvailability = planningCycle
      ? planningChargeAvailability(planningCycle, now)
      : null;
    const selectedChargeMinutes = cycleAvailability
      ? cycleAvailability.minutes
      : (currentChargeAllowed ? remainingCurrentTariffMinutes(now, current, timezone) : 0);

    return {
      kind: 'tou',
      label: current.name,
      price: current.importPrice,
      className,
      nextAt: transition.at,
      nextLabel: transition.tariff ? transition.tariff.name : 'Geen tarief',
      selectedChargeMinutes,
      planningWindowEligibleNow: cycleAvailability ? cycleAvailability.eligibleNow : currentChargeAllowed,
      planningScopeStartAt: planningCycle?.startAt || null,
      planningChargeDeadlineAt: planningCycle?.chargeDeadlineAt || null,
      planningPeakStartAt: planningCycle?.peakStartAt || null,
      planningPeakEndAt: planningCycle?.peakEndAt || null,
      days: current.days,
      rateId: current.rateId,
      weekdayChargeMode: current.weekdayChargeMode,
      weekendChargeMode: current.weekendChargeMode,
      activeChargeMode: touChargeModeForWeekday(current, currentWeekday),
      nightChargeAllowed,
      dayChargeAllowed,
      avoidGridImport,
      sunChanceReserveAllowed: current.sunChanceReserveAllowed,
      legacyPriceClassPolicy: !avoidGridImportConfigured,
      lowForecastBatterySave: avoidGridImport ? false : Boolean(current.lowForecastBatterySave),
      lowForecastDischargeToTarget: avoidGridImport ? false : Boolean(current.lowForecastDischargeToTarget),
      highForecastBatterySave: avoidGridImport ? false : Boolean(current.highForecastBatterySave),
      highForecastDischargeToTarget: avoidGridImport ? false : Boolean(current.highForecastDischargeToTarget),
    };
  }

  if (isDynamicContract(settings)) {
    const slots = sanitizeDynamicSlots(settings);
    if (slots.length === 0) {
      return {
        kind: 'dynamic',
        label: 'Dynamisch',
        price: null,
        className: 'normal',
        nextAt: null,
        nextLabel: null,
        selectedChargeMinutes: 0,
        lowForecastBatterySave: Boolean(settings.lowForecastDynamicNormalEnabled),
        lowForecastDischargeToTarget: Boolean(settings.lowForecastDynamicNormalDischargeToTarget),
        highForecastBatterySave: (settings.highForecastDynamicPolicy?.highForecastDynamicNormalBatterySave !== false),
        highForecastDischargeToTarget: (settings.highForecastDynamicPolicy?.highForecastDynamicNormalDischargeToTarget !== false),
      };
    }

    const intervalMinutes = inferDynamicInterval(slots);
    // Only the slow context receives this absolute, preclassified timeline.
    // The legacy day slots remain unchanged for existing charging plans.
    const timeline = Array.isArray(settings.dynamicTariffTimeline)
      ? settings.dynamicTariffTimeline : [];
    const nowMs = now.getTime();
    const timelineCurrent = timeline.find(slot => nowMs >= slot.startMs && nowMs < slot.endMs);
    let current = slots.find(s => nowMinute >= s.minute && nowMinute < s.minute + intervalMinutes);
    if (!current) {
      current = slots.filter(s => s.minute <= nowMinute).slice(-1)[0] || slots[0];
    }

    const cheapCount = Math.max(1, Math.round((clamp(settings.cheapHours, 0.25, 12) * 60) / intervalMinutes));
    const expensiveCount = Math.max(1, Math.round((clamp(settings.expensiveHours, 0.25, 12) * 60) / intervalMinutes));
    const byPrice = slots.slice().sort((a, b) => a.price - b.price || a.minute - b.minute);
    const cheap = new Set(byPrice.slice(0, cheapCount).map(s => s.minute));
    const expensive = new Set(byPrice.slice(-expensiveCount).map(s => s.minute));

    const className = timelineCurrent?.className || (cheap.has(current.minute)
      ? 'cheap'
      : expensive.has(current.minute)
        ? 'expensive'
        : 'normal');

    // The next event is a REAL change in tariff class, not every price tick.
    // Walk forward across dated slots, including tomorrow. Never wrap today's
    // slots around and present today's first price as tomorrow's first price.
    let next = null, nextAt = null;
    if (timelineCurrent) {
      let coveredUntil = timelineCurrent.endMs;
      for (const candidate of timeline) {
        if (candidate.startMs <= nowMs) continue;
        if (candidate.startMs > nowMs + 24 * 3600000) break;
        // An incomplete price source cannot certify a tariff after a gap.
        if (candidate.startMs > coveredUntil) break;
        if (candidate.className !== className) {
          next = candidate;
          nextAt = new Date(candidate.startMs);
          break;
        }
        coveredUntil = Math.max(coveredUntil, candidate.endMs);
      }
    } else {
      // Legacy direct engine callers only supply one day. A missing future day
      // is unknown: it is not a license to repeat today's price after midnight.
      const currentIndex = slots.findIndex(s => s.minute === current.minute);
      for (let index = currentIndex + 1; index < slots.length; index += 1) {
        const candidate = slots[index];
        const candidateClass = cheap.has(candidate.minute) ? 'cheap'
          : expensive.has(candidate.minute) ? 'expensive' : 'normal';
        if (candidateClass !== className) {
          next = { ...candidate, className: candidateClass };
          nextAt = nextOccurrence(now, candidate.minute, timezone);
          break;
        }
      }
    }
    const nextLabel = next
      ? `${tariffClassLabel(next.className)} ${priceDisplay(next.price, settings)}/kWh`
      : null;

    let selectedChargeMinutes = 0;
    for (const slot of slots) {
      if (!cheap.has(slot.minute)) continue;
      let delta = slot.minute - nowMinute;
      // The current cheap hour/quarter remains usable after its first minute.
      // Wrapping it to tomorrow used to discard its remaining time entirely;
      // in the final cheap slot that fell back to a fictitious one-hour rate.
      if (delta < 0 && nowMinute < slot.minute + intervalMinutes) {
        selectedChargeMinutes += slot.minute + intervalMinutes - nowMinute;
        continue;
      }
      if (delta < 0) delta += 1440;
      if (delta < 12 * 60) selectedChargeMinutes += intervalMinutes;
    }

    if (settings.dynamicNormalChargeEnabled && className === 'normal') {
      const bounds = resolvePlanningPhaseBounds(planningState || {}, settings, now);
      selectedChargeMinutes = slots.reduce((sum, slot) => {
        if (cheap.has(slot.minute) || expensive.has(slot.minute)) return sum;
        const startAt = localDateAtMinute(zonedParts(now, timezone), slot.minute, timezone).getTime();
        return sum + Math.max(0, Math.min(startAt + intervalMinutes * 60000, bounds.targetAt)
          - Math.max(startAt, now.getTime())) / 60000;
      }, 0);
    }

    return {
      kind: 'dynamic',
      label: `${tariffClassLabel(className)} ${priceDisplay(timelineCurrent?.price ?? current.price, settings)}/kWh`,
      price: timelineCurrent?.price ?? current.price,
      className,
      nextAt,
      nextLabel,
      selectedChargeMinutes,
      intervalMinutes,
      highForecastBatterySave: className === 'cheap'
        ? (settings.highForecastDynamicPolicy?.highForecastDynamicCheapBatterySave !== false)
        : className === 'normal' && (settings.highForecastDynamicPolicy?.highForecastDynamicNormalBatterySave !== false),
      highForecastDischargeToTarget: className === 'cheap'
        ? (settings.highForecastDynamicPolicy?.highForecastDynamicCheapDischargeToTarget !== false)
        : className === 'normal' && (settings.highForecastDynamicPolicy?.highForecastDynamicNormalDischargeToTarget !== false),
      lowForecastBatterySave: className === 'cheap'
        ? Boolean(settings.lowForecastDynamicCheapEnabled)
        : className === 'expensive'
          ? Boolean(settings.lowForecastDynamicExpensiveEnabled)
          : Boolean(settings.lowForecastDynamicNormalEnabled),
      lowForecastDischargeToTarget: className === 'cheap'
        ? Boolean(settings.lowForecastDynamicCheapDischargeToTarget)
        : className === 'expensive'
          ? Boolean(settings.lowForecastDynamicExpensiveDischargeToTarget)
          : Boolean(settings.lowForecastDynamicNormalDischargeToTarget),
    };
  }

  const start = parseTime(settings.fixedChargeWindowStart);
  const end = parseTime(settings.fixedChargeWindowEnd);
  const cheap = inWindow(nowMinute, start, end);
  let selectedChargeMinutes = 0;
  let planningWindowEligibleNow = cheap;
  if (cheap && start !== null && end !== null) {
    if (planningCycle) {
      const availability = planningChargeAvailability(planningCycle, now);
      selectedChargeMinutes = availability.minutes;
      planningWindowEligibleNow = availability.eligibleNow;
    } else {
      selectedChargeMinutes = end > nowMinute ? end - nowMinute : (1440 - nowMinute) + end;
    }
  }

  return {
    kind: 'fixed',
    label: 'Vast tarief',
    price: asNumber(settings.fixedImportPrice, 0),
    className: cheap ? 'cheap' : 'normal',
    nextAt: nextOccurrence(now, cheap ? end : start, timezone),
    nextLabel: cheap ? 'Einde laadvenster' : 'Laadvenster',
    selectedChargeMinutes,
    planningWindowEligibleNow,
    planningScopeStartAt: planningCycle?.startAt || null,
    planningChargeDeadlineAt: planningCycle?.chargeDeadlineAt || null,
    planningPeakStartAt: planningCycle?.peakStartAt || null,
    planningPeakEndAt: planningCycle?.peakEndAt || null,
    lowForecastBatterySave: Boolean(settings.lowForecastFixedEnabled),
    lowForecastDischargeToTarget: Boolean(settings.lowForecastFixedDischargeToTarget),
  };
}

function validBatterySocValues(state, settings) {
  const count = normalizedBatteryCount(settings);
  const values = Array.isArray(state.batterySoc) ? state.batterySoc.slice(0, count) : [];
  return values
    .filter(v => v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v)))
    .map(Number);
}

function validBatterySocIndices(state, settings) {
  const count = normalizedBatteryCount(settings);
  const values = Array.isArray(state.batterySoc) ? state.batterySoc : [];
  const indices = [];
  for (let index = 0; index < count; index += 1) {
    const value = values[index];
    if (value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value))) indices.push(index);
  }
  return indices;
}

function batteryPowerLimits(settings, index) {
  const globalMaxCharge = Math.max(0, asNumber(settings.maxChargePerBatteryW, 2300));
  const globalMaxDischarge = Math.max(0, asNumber(settings.maxDischargePerBatteryW, 2400));
  if (!Boolean(settings.individualBatteryPowerLimitsEnabled)) {
    return { minCharge: 0, maxCharge: globalMaxCharge, minDischarge: 0, maxDischarge: globalMaxDischarge };
  }
  const battery = Math.max(1, Math.min(8, Number(index) + 1));
  const maxCharge = Math.max(0, asNumber(settings[`battery${battery}MaxChargeW`], globalMaxCharge));
  const maxDischarge = Math.max(0, asNumber(settings[`battery${battery}MaxDischargeW`], globalMaxDischarge));
  // General heterogeneous-battery settings define maxima only. Hardware-specific
  // minimum power belongs to Split Command and is applied at publication time.
  return { minCharge: 0, maxCharge, minDischarge: 0, maxDischarge };
}

function aggregateBatteryPowerLimits(settings, indices = null) {
  const count = normalizedBatteryCount(settings);
  const selected = Array.isArray(indices) ? indices : Array.from({ length: count }, (_, index) => index);
  let maxCharge = 0;
  let maxDischarge = 0;
  for (const index of selected) {
    if (index < 0 || index >= count) continue;
    const limits = batteryPowerLimits(settings, index);
    maxCharge += limits.maxCharge;
    maxDischarge += limits.maxDischarge;
  }
  return { maxCharge, maxDischarge };
}

function batteryCapacityKwh(settings, index) {
  const count = normalizedBatteryCount(settings);
  const shared = count > 0 ? Math.max(0, asNumber(settings.totalCapacityKwh, 21.6)) / count : 0;
  const individual = Number(settings[`battery${index + 1}CapacityKwh`]);
  return settings.individualBatteryPowerLimitsEnabled && Number.isFinite(individual) && individual > 0
    ? individual : shared;
}

function configuredBatteryCapacityKwh(settings) {
  return Array.from({ length: normalizedBatteryCount(settings) }, (_, index) => batteryCapacityKwh(settings, index))
    .reduce((sum, capacity) => sum + capacity, 0);
}

function computeAverageSoc(state, settings) {
  const valid = validBatterySocValues(state, settings);
  if (valid.length === 0) return null;
  if (!settings.individualBatteryPowerLimitsEnabled) return valid.reduce((sum, value) => sum + value, 0) / valid.length;
  const indices = validBatterySocIndices(state, settings);
  const capacity = indices.reduce((sum, index) => sum + batteryCapacityKwh(settings, index), 0);
  return capacity > 0
    ? indices.reduce((sum, index) => sum + Number(state.batterySoc[index]) * batteryCapacityKwh(settings, index), 0) / capacity
    : valid.reduce((sum, value) => sum + value, 0) / valid.length;
}

function computeEffectiveCapacityKwh(state, settings) {
  return validBatterySocIndices(state, settings).reduce((sum, index) => sum + batteryCapacityKwh(settings, index), 0);
}

function optionalNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function getForecastPlanningContext(state, settings, now = new Date()) {
  const todayRemainingForecast = optionalNumber(state.forecastRemainingKwh);
  const todayFullForecast = optionalNumber(state.forecastDailyMaxKwh);
  const tomorrowForecast = optionalNumber(state.forecastTomorrowKwh);
  const remainingAllowed = settings.forecastDataReady !== false;
  const todayFullAllowed = settings.forecastDailyDataReady === undefined ? settings.forecastDataReady !== false : settings.forecastDailyDataReady !== false;
  const tomorrowAllowed = settings.forecastTomorrowDataReady !== false;
  const todayRemainingReady = remainingAllowed && todayRemainingForecast !== null;
  const todayFullReady = todayFullAllowed && todayFullForecast !== null;
  const tomorrowReady = tomorrowAllowed && tomorrowForecast !== null;

  // Forward energy planning uses only energy that can still arrive from NOW.
  // During the solar day that is the remaining-today forecast. Once PV has
  // ended, planning switches to tomorrow. The full-day forecast is retained as
  // a fallback only when no remaining forecast has been received.
  const wantsTomorrow = String(state.planningForecastDay || 'today') === 'tomorrow';
  if (wantsTomorrow) {
    return {
      day: 'tomorrow',
      source: tomorrowReady ? 'tomorrow' : 'none',
      ready: tomorrowReady,
      forecastKwh: tomorrowReady ? Math.max(0, tomorrowForecast) : null,
      todayForecastKwh: todayFullReady ? Math.max(0, todayFullForecast) : null,
      todayRemainingForecastKwh: todayRemainingReady ? Math.max(0, todayRemainingForecast) : null,
      tomorrowForecastKwh: tomorrowReady ? Math.max(0, tomorrowForecast) : null,
    };
  }

  const todayEnergyForecast = todayRemainingReady ? todayRemainingForecast : (todayFullReady ? todayFullForecast : null);
  return {
    day: 'today',
    source: todayRemainingReady ? 'today_remaining' : (todayFullReady ? 'today_full_fallback' : 'none'),
    ready: todayEnergyForecast !== null,
    forecastKwh: todayEnergyForecast === null ? null : Math.max(0, todayEnergyForecast),
    todayForecastKwh: todayFullReady ? Math.max(0, todayFullForecast) : null,
    todayRemainingForecastKwh: todayRemainingReady ? Math.max(0, todayRemainingForecast) : null,
    tomorrowForecastKwh: tomorrowReady ? Math.max(0, tomorrowForecast) : null,
  };
}

function getForecastStrategyContext(state, settings, now = new Date()) {
  const todayFullForecast = optionalNumber(state.forecastDailyMaxKwh);
  const todayRemainingForecast = optionalNumber(state.forecastRemainingKwh);
  const tomorrowForecast = optionalNumber(state.forecastTomorrowKwh);
  const todayFullAllowed = settings.forecastDailyDataReady === undefined ? settings.forecastDataReady !== false : settings.forecastDailyDataReady !== false;
  const remainingAllowed = settings.forecastDataReady !== false;
  const tomorrowAllowed = settings.forecastTomorrowDataReady !== false;
  const todayFullReady = todayFullAllowed && todayFullForecast !== null;
  const todayRemainingReady = remainingAllowed && todayRemainingForecast !== null;
  const tomorrowReady = tomorrowAllowed && tomorrowForecast !== null;
  const wantsTomorrow = String(state.planningForecastDay || 'today') === 'tomorrow';

  // Day classification / Battery Save must not become more pessimistic merely
  // because the day advances. It therefore uses the full-day forecast for the
  // active solar day, and tomorrow's full forecast once night planning starts.
  if (wantsTomorrow) {
    return {
      day: 'tomorrow',
      source: tomorrowReady ? 'tomorrow' : 'none',
      ready: tomorrowReady,
      forecastKwh: tomorrowReady ? Math.max(0, tomorrowForecast) : null,
    };
  }

  const strategyForecast = todayFullReady ? todayFullForecast : (todayRemainingReady ? todayRemainingForecast : null);
  return {
    day: 'today',
    source: todayFullReady ? 'today_full' : (todayRemainingReady ? 'today_remaining_fallback' : 'none'),
    ready: strategyForecast !== null,
    forecastKwh: strategyForecast === null ? null : Math.max(0, strategyForecast),
  };
}

function computePeakReserveDetails(state, settings, forecastContext = null, now = new Date()) {
  const capacity = computeEffectiveCapacityKwh(state, settings);
  const minSoc = clamp(settings.minSoc, 0, 100);
  const maxSoc = clamp(settings.maxSoc, minSoc, 100);
  const safetySoc = clamp(settings.safetySoc, minSoc, maxSoc);

  // v0.3.88: selected months use one absolute SoC setting. Legacy kWh/%
  // settings remain supported when the new key is absent, which keeps direct
  // engine callers and pre-migration data backward compatible.
  const configuredSelectedTargetRaw = optionalNumber(settings.peakReserveTargetSoc);
  const legacyConfiguredReserveKwh = Math.max(0, asNumber(settings.peakReserveKwh, 0));
  const maxUsableReserveKwh = capacity > 0 ? capacity * ((maxSoc - minSoc) / 100) : 0;
  const legacyReserveKwh = capacity > 0 ? Math.min(legacyConfiguredReserveKwh, maxUsableReserveKwh) : 0;
  const legacyReservePercent = capacity > 0
    ? (legacyReserveKwh / capacity) * 100
    : Math.max(0, asNumber(settings.peakReservePercent, 0));
  const legacyTargetSoc = capacity > 0
    ? clamp(minSoc + ((legacyReserveKwh / capacity) * 100), minSoc, maxSoc)
    : clamp(minSoc + legacyReservePercent, minSoc, maxSoc);

  const selectedConfiguredTargetSoc = configuredSelectedTargetRaw === null
    ? legacyTargetSoc
    : clamp(configuredSelectedTargetRaw, 0, 100);
  const selectedOperationalTargetSoc = clamp(selectedConfiguredTargetSoc, minSoc, maxSoc);
  const selectedReserveKwh = capacity > 0
    ? Math.max(0, capacity * ((selectedOperationalTargetSoc - minSoc) / 100))
    : 0;
  const selectedReservePercent = capacity > 0
    ? (selectedReserveKwh / capacity) * 100
    : Math.max(0, selectedOperationalTargetSoc - minSoc);

  // Non-selected months may use their own absolute minimum SoC. During the
  // solar day both monthly strategies stay PV-first. The optional night switch
  // can extend that same minimum to the night plan for the next solar day/peak.
  const context = forecastContext || getForecastPlanningContext(state, settings, now);
  const timezone = settings.timezone || 'UTC';
  const currentParts = zonedParts(now, timezone);
  const reserveDateParts = String(context?.day || 'today') === 'tomorrow'
    ? addCalendarDays(currentParts, 1)
    : currentParts;
  const month = reserveDateParts.month;
  const season = month === 12 || month <= 2 ? 'winter' : month <= 5 ? 'spring' : month <= 8 ? 'summer' : 'autumn';
  const monthEnabled = peakReserveMonthEnabled(settings, month);
  const sunnyMonthsMinSocEnabled = Boolean(settings.sunnyMonthsMinSocEnabled);
  const sunnyMonthsMinSoc = clamp(settings.sunnyMonthsMinSoc, 0, 100);
  const sunnyOperationalTargetSoc = clamp(sunnyMonthsMinSoc, minSoc, maxSoc);
  const sunnyConfiguredTargetSoc = Math.max(safetySoc, sunnyOperationalTargetSoc);
  const sunnyReserveKwh = capacity > 0
    ? Math.max(0, capacity * ((sunnyOperationalTargetSoc - minSoc) / 100))
    : 0;
  const strategy = monthEnabled
    ? 'selected_month_min_soc'
    : (sunnyMonthsMinSocEnabled ? 'sunny_month_min_soc' : 'none');
  const strategyReserveKwh = strategy === 'selected_month_min_soc' ? selectedReserveKwh
    : strategy === 'sunny_month_min_soc' ? sunnyReserveKwh
      : 0;
  const strategyConfiguredTargetSoc = strategy === 'selected_month_min_soc'
    ? Math.max(safetySoc, selectedOperationalTargetSoc)
    : strategy === 'sunny_month_min_soc' ? sunnyConfiguredTargetSoc
      : safetySoc;

  const nightPlanningPhase = Boolean(state.nightPlanningActive);
  const solarDayPhase = !nightPlanningPhase && String(context?.day || 'today') === 'today';
  const nightMinimumsEnabled = Boolean(settings.peakReserveNightEnabled);
  const nightReservePhase = nightPlanningPhase && nightMinimumsEnabled;
  const strategyConfigured = strategy === 'selected_month_min_soc'
    ? selectedOperationalTargetSoc > safetySoc + 0.001
    : strategy === 'sunny_month_min_soc'
      ? sunnyOperationalTargetSoc > safetySoc + 0.001
      : false;
  const active = strategyConfigured && (solarDayPhase || nightReservePhase);
  const forecastKwh = context && context.ready && context.forecastKwh !== null
    ? Math.max(0, Number(context.forecastKwh))
    : null;
  const expectedEnergyNeedKwh = Math.max(0, asNumber(settings.expectedEnergyNeedKwh, 0));

  // v0.6.2: the applicable monthly minimum is an absolute planning floor.
  // Selected months use the selected-month minimum only when that calendar
  // month is enabled. Non-selected months use the separate sunny-month minimum
  // only when sunnyMonthsMinSocEnabled is enabled. During day planning the
  // applicable minimum may no longer be reduced by a PV forecast: forecast PV
  // is expected energy, not SoC that is already present. During night planning
  // the same floor is applied only when peakReserveNightEnabled is enabled.
  // Keep the PV-credit diagnostics for visibility, but they no longer lower
  // the minimum SoC target itself.
  const pvAvailableForReserveKwh = active && forecastKwh !== null
    ? (nightReservePhase ? 0 : forecastKwh)
    : 0;
  const pvCreditKwh = active ? Math.min(strategyReserveKwh, pvAvailableForReserveKwh) : 0;
  const reserveShortfallAfterPvKwh = active ? Math.max(0, strategyReserveKwh - pvCreditKwh) : 0;
  const daytimeReserveTargetSoc = active
    ? strategyConfiguredTargetSoc
    : safetySoc;

  // v0.7.13: monthly minimums are floors, never an extra energy requirement.
  // The ordinary forecast target is calculated separately from the technical
  // Minimum SoC. Day and night planning then apply the applicable seasonal
  // minimum only as a lower bound, so it is not added on top of forecast need.
  const nightCombinedGapKwh = 0;
  const nightReserveTargetSoc = active && nightReservePhase
    ? strategyConfiguredTargetSoc
    : safetySoc;
  const effectiveReserveTargetSoc = nightReservePhase ? nightReserveTargetSoc : daytimeReserveTargetSoc;

  let inactiveReason = '';
  if (nightPlanningPhase && !nightMinimumsEnabled) inactiveReason = 'night_planning';
  else if (!solarDayPhase && !nightReservePhase) inactiveReason = 'night_planning';
  else if (strategy === 'none') inactiveReason = 'month_disabled';
  else if (strategy === 'selected_month_min_soc' && selectedOperationalTargetSoc <= safetySoc + 0.001) inactiveReason = 'not_configured';
  else if (strategy === 'sunny_month_min_soc' && sunnyOperationalTargetSoc <= safetySoc + 0.001) inactiveReason = 'sunny_min_soc_not_configured';

  return {
    active,
    strategy,
    month,
    monthEnabled,
    season,
    seasonEnabled: monthEnabled,
    solarDayPhase,
    nightPlanningPhase,
    nightMinimumsEnabled,
    nightReservePhase: active && nightReservePhase,
    inactiveReason,
    // Legacy-compatible reporting: these now describe the internally derived
    // energy above Minimum SoC for the selected-month absolute SoC target.
    reserveKwh: selectedReserveKwh,
    reservePercent: selectedReservePercent,
    selectedMonthsMinSoc: selectedConfiguredTargetSoc,
    strategyReserveKwh,
    strategyReservePercent: capacity > 0 ? (strategyReserveKwh / capacity) * 100 : 0,
    configuredReserveTargetSoc: strategyConfiguredTargetSoc,
    reserveTargetSoc: Math.max(safetySoc, effectiveReserveTargetSoc),
    sunnyMonthsMinSocEnabled,
    sunnyMonthsMinSoc,
    sunnyMonthsMinSocActive: active && strategy === 'sunny_month_min_soc',
    forecastKwh,
    expectedEnergyNeedKwh,
    pvAvailableForReserveKwh,
    pvCreditKwh,
    reserveShortfallAfterPvKwh,
    nightCombinedGapKwh,
    nightReserveTargetSoc: Math.max(safetySoc, nightReserveTargetSoc),
    pvFullyCoversReserve: active && forecastKwh !== null && reserveShortfallAfterPvKwh <= 0.001,
  };
}

function computeForecastTargetDetails(state, settings, now = new Date()) {
  const expected = Math.max(0, asNumber(settings.expectedEnergyNeedKwh, 20));
  const capacity = computeEffectiveCapacityKwh(state, settings);
  const minSoc = clamp(settings.minSoc, 0, 100);
  const maxSoc = clamp(settings.maxSoc, minSoc, 100);
  const safetySoc = clamp(settings.safetySoc, minSoc, maxSoc);
  const context = getForecastPlanningContext(state, settings, now);
  const peakReserve = computePeakReserveDetails(state, settings, context, now);
  const explicitTargetSoc = optionalNumber(state.targetSocOverride);
  let gapKwh = null;
  let forecastTargetSoc = safetySoc;

  if (explicitTargetSoc !== null) {
    // Read-only planning simulations may provide the final target directly.
    // Real EMS operation never sets this field and therefore remains entirely
    // forecast-driven. The hard Safety/Min/Max boundaries still apply.
    forecastTargetSoc = clamp(explicitTargetSoc, minSoc, maxSoc);
  } else if (context.ready && capacity > 0) {
    const usable = capacity * ((maxSoc - minSoc) / 100);
    if (usable > 0) {
      gapKwh = Math.max(0, expected - Math.max(0, context.forecastKwh));
      forecastTargetSoc = clamp(minSoc + ((gapKwh / usable) * (maxSoc - minSoc)), minSoc, maxSoc);
    }
  }

  const targetSoc = explicitTargetSoc !== null
    ? Math.max(safetySoc, forecastTargetSoc)
    : Math.max(safetySoc, forecastTargetSoc, peakReserve.reserveTargetSoc);
  return {
    targetSoc,
    forecastTargetSoc: Math.max(safetySoc, forecastTargetSoc),
    safetySoc,
    gapKwh,
    targetOverridden: explicitTargetSoc !== null,
    context,
    peakReserve,
  };
}

// Apply planned grid-charge caps and optional night target stability. Safety
// recovery, discharge reserves and live PV capture keep their independent paths.
function planningChargeTargetDetails(state, settings, targetDetails, at = Date.now()) {
  const phase = state.nightPlanningActive ? 'night' : 'day';
  const key = phase === 'night' ? 'nightPlanningMaxSoc' : 'dayPlanningMaxSoc';
  const maximumSoc = clamp(optionalNumber(settings[key]) ?? 100, 0, 100);
  let targetSoc = Math.min(targetDetails.targetSoc, maximumSoc);
  const anchor = optionalNumber(state.chargeRestartState?.planned?.target);
  // Optional night-only target anchor: small forecast movements do not reverse
  // the battery strategy. Explicit overrides and safety/maximum limits win.
  if (phase === 'night' && settings.nightHysteresisEnabled && !targetDetails.targetOverridden
    && state.chargeRestartState?.phase === 'night' && anchor !== null
    && Math.abs(targetSoc - anchor) < clamp(asNumber(settings.nightHysteresisSoc, 3), 0.5, 20)) {
    targetSoc = Math.min(maximumSoc, Math.max(targetDetails.safetySoc, anchor));
  }
  // Dynamic 1.5.5 postponement is only valid during the same planning phase,
  // while the published future price window and its timestamp are still valid.
  // Never change fixed or TOU targets; never suppress an explicit manual mode.
  const deferral = settings.dynamicChargeDeferral;
  if (isDynamicContract(settings) && String(settings.forcedMode || 'auto') === 'auto'
    && deferral?.active && deferral.deadlineAt > Number(at)
    && deferral.originalTargetSoc >= targetSoc - 0.01
    && deferral.preloadTargetSoc < targetSoc) {
    targetSoc = Math.min(targetSoc, Math.max(targetDetails.safetySoc, deferral.preloadTargetSoc));
  }
  return {
    planningPhase: phase,
    planningMaxSoc: maximumSoc,
    planningChargeTargetSoc: targetSoc,
    planningSocLimitActive: targetSoc < targetDetails.targetSoc - 0.001,
    calculatedTargetSoc: targetDetails.targetSoc,
  };
}

function computeForecastTargetSoc(state, settings, now = new Date()) {
  return computeForecastTargetDetails(state, settings, now).targetSoc;
}

function lowForecastBatterySaveApplies(state, settings, tariff, forecastContext = null) {
  if (String(settings.forcedMode || 'auto') !== 'auto') return false;
  if (!Boolean(tariff?.lowForecastBatterySave)) return false;
  const thresholdKwh = Math.max(0, asNumber(settings.lowForecastSelfConsumptionMinKwh, 5));
  if (thresholdKwh <= 0) return false;

  // Strategy classification deliberately differs from forward energy planning.
  // During the active solar day Battery Save uses today's full-day forecast so
  // the day does not become 'poor' merely because time has passed. Night
  // planning uses tomorrow. Missing strategy data never activates Battery Save.
  const context = forecastContext || getForecastStrategyContext(state, settings);
  if (!context.ready || context.forecastKwh === null) return false;
  // v0.4.0: a proven high-SoC solar day is latched as a sunny day by the app.
  // This override is deliberately valid only for today's solar-day strategy;
  // night planning for tomorrow keeps using tomorrow's own forecast.
  if (context.day === 'today' && Boolean(state.lowForecastSunnyOverrideActive)) return false;
  return Math.max(0, Number(context.forecastKwh)) < thresholdKwh;
}

// Same full-day/next-day classification and sunny-day override as low-PV saving.
// Only tariff policy is added; targets, control cadence and output stay unchanged.
function highForecastBatterySaveApplies(state, settings, tariff, forecastContext) {
  if (!tariff?.highForecastBatterySave || String(settings.forcedMode || 'auto') !== 'auto') return false;
  if (!forecastContext.ready || forecastContext.forecastKwh === null) return false;
  return (forecastContext.day === 'today' && Boolean(state.lowForecastSunnyOverrideActive))
    || Math.max(0, Number(forecastContext.forecastKwh)) >= Math.max(0, asNumber(settings.lowForecastSelfConsumptionMinKwh, 5));
}

function normalChargeTarget(settings, targetSoc) {
  return Math.min(targetSoc, clamp(asNumber(settings.dynamicNormalChargeMaxSoc, 50), 0, 100));
}

// Remember a reached target separately from the current charge command: PV,
// Peak Guard and output timers must not accidentally reset the restart band.
function updateChargeRestartState(previous, state, settings, avgSoc, targetSoc) {
  const phase = state.nightPlanningActive ? 'night' : 'day';
  const old = previous && previous.phase === phase ? previous : {};
  const margin = phase === 'night' && settings.nightHysteresisEnabled
    ? clamp(asNumber(settings.nightHysteresisSoc, 3), 0.5, 20) : 2;
  const update = (band, target) => {
    if (avgSoc === null) return band || { target, reached: false };
    const anchor = optionalNumber(band?.target);
    let reached = Boolean(band?.reached);
    // A materially changed plan starts a new cycle. Keep an anchor so many
    // small forecast changes cannot indefinitely hide a significant change.
    if (anchor === null || Math.abs(target - anchor) >= margin - 1e-9) reached = false;
    if (avgSoc + 0.25 >= target) reached = true;
    else if (avgSoc <= target - margin + 1e-9) reached = false;
    return { target: anchor === null || Math.abs(target - anchor) >= margin - 1e-9 ? target : anchor, reached };
  };
  return {
    phase,
    planned: update(old.planned, targetSoc),
    normal: update(old.normal, normalChargeTarget(settings, targetSoc)),
  };
}

function determineBaseMode(state, settings, tariff, avgSoc, targetSoc, forecastContext = null) {
  const forced = String(settings.forcedMode || 'auto');
  if (state.injectionActive && !state.safetySocRecoveryActive && ['auto','solar_capture','self_consumption','avoid_import'].includes(forced)) return 'injection';
  if (forced !== 'auto') return forced;
  if (avgSoc === null) return 'standby';

  // Safety reserve recovery is independent of prices and restart hysteresis.
  if (state.safetySocRecoveryActive) return 'charge';

  // Missing dynamic price data must never cause planned grid charging or price-driven
  // discharge. Battery-save remains safe: PV export may still be captured and
  // Peak Guard can still override when required.
  if (isDynamicContract(settings) && settings.dynamicPriceDataReady === false) return 'solar_capture';

  // Explicit TOU import avoidance is authoritative even while a future
  // maximum-power charge window is pending. Safety recovery above still wins.
  if (tariff?.kind === 'tou' && Boolean(tariff?.avoidGridImport)
    || tariff?.kind === 'dynamic' && dynamicImportPolicy.enabled(settings,tariff.className)) return 'avoid_import';

  const strategy = tariff.chargeStrategy;
  // Waiting for a later block must not suppress the current expensive-price
  // discharge policy. A deliberately active dynamic charge block is retained;
  // the explicit low-PV choice for expensive dynamic prices also remains valid.
  if (strategy?.mode === 'maximum' && !strategy.active
    && isDynamicContract(settings) && tariff.className === 'expensive') {
    if (lowForecastBatterySaveApplies(state, settings, tariff, forecastContext)) return 'solar_capture';
    if (avgSoc > settings.minSoc + 1) return 'avoid_import';
  }
  if (strategy?.mode === 'maximum' && !state.chargeRestartState?.planned?.reached && avgSoc + 0.25 < targetSoc) return 'charge';

  const night = tariff.batteryNight;
  if (night?.eligibleNow) {
    const normal = night.className === 'normal';
    const goal = normal ? normalChargeTarget(settings, targetSoc) : targetSoc;
    if (!state.chargeRestartState?.[normal ? 'normal' : 'planned']?.reached && avgSoc + 0.25 < goal) return 'charge';
  }

  // Planned cheap-window charging keeps priority. Once charging is no longer
  // needed, the low-forecast choice for the CURRENT price category may preserve
  // the battery. This works for any number of TOU tariff categories and for the
  // dynamic Low/Normal/High classes.
  const chargeWindowAvailable = !night && tariff?.planningWindowEligibleNow !== false;
  const plannedChargeTariff = tariff?.kind === 'tou'
    ? Boolean(tariff?.planningWindowEligibleNow)
    : tariff.className === 'cheap' && chargeWindowAvailable;
  if (plannedChargeTariff && !state.chargeRestartState?.planned?.reached && avgSoc + 0.25 < targetSoc) return 'charge';
  if (!night && isDynamicContract(settings) && tariff.className === 'normal'
    && settings.dynamicNormalChargeEnabled && tariff.selectedChargeMinutes > 0
    && !state.chargeRestartState?.normal?.reached
    && avgSoc + 0.25 < normalChargeTarget(settings, targetSoc)) return 'charge';
  if (lowForecastBatterySaveApplies(state, settings, tariff, forecastContext)
    || highForecastBatterySaveApplies(state, settings, tariff, forecastContext)) return 'solar_capture';
  if (tariff.className === 'expensive'
    && (tariff?.kind !== 'tou' || Boolean(tariff?.legacyPriceClassPolicy))
    && avgSoc > settings.minSoc + 1) return 'avoid_import';

  return 'self_consumption';
}

function computeChargePlanW(state, settings, tariff, avgSoc, targetSoc) {
  const night = tariff.batteryNight;
  if (tariff.chargeStrategy?.mode !== 'maximum' && (night ? night.className === 'normal' : isDynamicContract(settings) && tariff.className === 'normal')) targetSoc = normalChargeTarget(settings, targetSoc);
  const strategy = tariff.chargeStrategy;
  if (strategy?.mode === 'maximum') {
    if (avgSoc === null || avgSoc + 0.25 >= Math.min(targetSoc, strategy.targetSoc)) return 0;
    return strategy.active ? strategy.gridPowerW : 0;
  }
  if (avgSoc === null || avgSoc >= targetSoc) return 0;
  const factor = 1 + (strategy?.extraPercent || 0) / 100;
  const capacity = computeEffectiveCapacityKwh(state, settings);
  if (capacity <= 0) return 0;
  const energyNeed = capacity * ((targetSoc - avgSoc) / 100);
  if (night) {
    if (!night.eligibleNow || night.remainingHours <= 0) return 0;
    const limit = aggregateBatteryPowerLimits(settings, validBatterySocIndices(state, settings)).maxCharge;
    return clamp(energyNeed * 1000 / night.remainingHours * factor, 0, Math.min(limit,
      Math.max(0, asNumber(settings.maxTotalChargeW, limit)), Math.max(0, settings.batteryNightPlan.powerW)));
  }
  if (tariff?.planningWindowEligibleNow === false) return 0;
  const selectedMinutes = Number(tariff?.selectedChargeMinutes);
  let hours = Number.isFinite(selectedMinutes) ? selectedMinutes / 60 : 1;
  if (!Number.isFinite(hours) || hours <= 0.05) hours = 1;
  const perBatteryMax = aggregateBatteryPowerLimits(settings, validBatterySocIndices(state, settings)).maxCharge;
  const configuredTotalMax = Math.max(0, asNumber(settings.maxTotalChargeW, perBatteryMax));
  const totalMaxCharge = Math.min(perBatteryMax, configuredTotalMax);
  return clamp((energyNeed * 1000) / hours * factor, 0, totalMaxCharge);
}

function strategyTariff(tariff, state, settings, now) {
  const policy = chargeStrategy.policy(settings.batteryChargeStrategyPlan, now, state.nightPlanningActive);
  if (policy) return { ...tariff, chargeStrategy: policy };
  if (!tariff.chargeStrategy) return tariff;
  const { chargeStrategy: old, ...rest } = tariff;
  return rest;
}

function strategyChargeHours(needKwh, gridPowerW, inputState, settings) {
  if (needKwh <= 0) return 0;
  if (gridPowerW <= 0) return Infinity;
  const state = { ...inputState, batterySoc: inputState.batterySoc.slice() };
  let left = needKwh, hours = 0;
  // At most one event per battery becoming full. Reuse the production
  // allocator instead of assuming all batteries sustain their initial power.
  for (let event = 0; event <= normalizedBatteryCount(settings) && left > 1e-9; event++) {
    const commands = distributeCommand(-gridPowerW, state, settings);
    const power = Math.max(0, -commands.reduce((sum, value) => sum + value, 0));
    if (power <= 0) return Infinity;
    let step = left * 1000 / power;
    for (let i = 0; i < commands.length; i++) if (commands[i] < 0) {
      const room = Math.max(0, settings.maxSoc - Number(state.batterySoc[i])) / 100 * batteryCapacityKwh(settings, i);
      step = Math.min(step, room * 1000 / -commands[i]);
    }
    if (step <= 1e-12) return Infinity;
    for (let i = 0; i < commands.length; i++) if (commands[i] < 0) {
      state.batterySoc[i] = Math.min(settings.maxSoc, Number(state.batterySoc[i])
        + -commands[i] / 1000 * step / batteryCapacityKwh(settings, i) * 100);
      if (settings.maxSoc - state.batterySoc[i] < 1e-8) state.batterySoc[i] = settings.maxSoc;
    }
    hours += step; left -= power / 1000 * step;
    state.lastBatteryCommands = commands;
    state.lastTotalCommandW = -power;
  }
  return left > 1e-6 ? Infinity : hours;
}

function prepareChargeStrategy(state, settings, nowInput, curve = null, preparedTarget = null, previous = null) {
  const now = nowInput instanceof Date ? nowInput : new Date(nowInput);
  const choice = chargeStrategy.select(settings, now.getTime(), state.nightPlanningActive);
  if (choice.mode === 'standard' && choice.extraPercent === 0) return null;
  const phase = resolvePlanningPhaseBounds(state, settings, now);
  const details = preparedTarget || computeForecastTargetDetails(state, settings, now);
  const targetSoc = planningChargeTargetDetails(state, settings, details, now.getTime()).planningChargeTargetSoc;
  const soc = computeAverageSoc(state, settings), capacity = computeEffectiveCapacityKwh(state, settings);
  const limits = aggregateBatteryPowerLimits(settings, validBatterySocIndices(state, settings));
  const maximum = Math.min(limits.maxCharge, Math.max(0, asNumber(settings.maxTotalChargeW, limits.maxCharge)));
  // Reuse the real allocator: missing/full batteries, per-battery limits and
  // efficiency/heterogeneous distribution cannot inflate the planning budget.
  const allocation = distributeCommand(-maximum, state, settings);
  const batteryPowerW = Math.max(0, -allocation.reduce((sum, value) => sum + value, 0));
  // Commands are negative when charging. Raw P1 already contains that load;
  // adding the signed last command removes it exactly once (also for discharge).
  const baselineW = asNumber(state.gridPowerW, 0) + asNumber(state.lastTotalCommandW, 0);
  const pvPowerW = Math.max(0, -baselineW);
  let gridPowerW = Math.max(0, batteryPowerW - pvPowerW);
  if (optionalNumber(state.plannedBatteryGridLimitW) !== null) gridPowerW = Math.min(gridPowerW, Math.max(0, Number(state.plannedBatteryGridLimitW)));
  if (settings.peakShaveEnabled) gridPowerW = Math.min(gridPowerW, Math.max(0, asNumber(settings.peakLimitW, 0)
    - Math.max(0, asNumber(settings.peakSoftMarginW, 0)) - Math.max(0, baselineW)
    - Math.max(0, asNumber(state.peakGuardExtraLoadW, 0))));
  const dynamic = isDynamicContract(settings);
  const cycle = dynamic ? null : resolvePlanningCycle(state, settings, now);
  const chargingCurve=dynamic?dynamicImportPolicy.filterCurve(curve,settings):curve;
  const rows = dynamic ? (settings.dynamicPriceDataReady === false ? [] : chargingCurve?.intervals || []) : cycle?.cheapBlocks || [];
  const needKwh = soc === null ? 0 : Math.max(0, capacity * (targetSoc - soc) / 100);
  const plan = chargeStrategy.build({ now: now.getTime(), startAt: phase.startAt, deadlineAt: phase.targetAt,
    choice, targetSoc, needKwh,
    // Reserve extra time only; actual SoC targets and live charge limits are unchanged.
    requiredHours: choice.mode === 'maximum' ? strategyChargeHours(needKwh, gridPowerW, state, settings) * (1 + choice.planningMarginPercent / 100) : 0,
    gridPowerW, batteryPowerW, pvPowerW, baselineW, rows, dynamic,
    priceKey: dynamic ? chargingCurve?.fingerprint : JSON.stringify(rows),
    contextMs: 300000 }, previous);
  if (choice.mode === 'maximum' && choice.position === 'center' && (dynamic || settings.contractType === 'tou') && needKwh > 0) {
    // Compare the entire block, not merely its cheapest quarter. Reuse the
    // existing spread planner with the same safe grid budget and energy need.
    // This is a slow-context estimate; no second live controller is created.
    const reference = buildSocPlan(state, { ...settings, batteryChargeStrategyPlan: null,
      maxTotalChargeW: Math.min(asNumber(settings.maxTotalChargeW, gridPowerW), gridPowerW) }, now);
    let referenceEnergy = 0, referenceCost = 0;
    for (const row of reference.rows || []) {
      if (!row.plannedNetCharge || !Number.isFinite(row.price)) continue;
      const energy = Math.min(Math.max(0, needKwh - referenceEnergy),
        Math.max(0, row.plannedEndAt - row.plannedStartAt) / 3600000 * row.plannedChargeW / 1000);
      referenceEnergy += energy; referenceCost += energy * row.price;
    }
    const duration = plan.blocks.reduce((sum, b) => sum + b.endAt - b.startAt, 0);
    const centeredCost = duration > 0 ? plan.blocks.reduce((sum, b) => sum
      + (b.endAt - b.startAt) / duration * b.price * needKwh, 0) : null;
    const comparable = referenceEnergy >= needKwh - 0.005 && plan.missingKwh < 0.000001 && centeredCost !== null;
    const standardCost = referenceEnergy > 0 ? referenceCost / referenceEnergy * needKwh : null;
    plan.costComparison = { energyKwh: needKwh, centeredCost, standardCost,
      advantage: comparable && centeredCost < standardCost - 0.000001 };
    if (!plan.costComparison.advantage) {
      plan.mode = 'standard';
      plan.extraPercent = 0;
      plan.reason = 'standard_no_price_advantage';
      plan.blocks = [];
    }
  }
  return plan;
}

// Evaluate only on the slow context with the already published price classes.
// Neither fast P1 control nor read-only widget status recalculates this choice.
function prepareDynamicChargeDeferral(state, settings, nowInput = new Date(), preparedTarget = null) {
  const now = nowInput instanceof Date ? nowInput : new Date(nowInput);
  if (!isDynamicContract(settings) || settings.dynamicPriceDataReady === false
    || String(settings.forcedMode || 'auto') !== 'auto') return null;
  const phase = resolvePlanningPhaseBounds(state, settings, now);
  if (!(now.getTime() < phase.targetAt)) return null;
  const targetDate = phase.nightPlanning ? phase.targetDate : addCalendarDays(phase.targetDate, 1);
  const nextMinute = parseTime(phase.nightPlanning ? settings.solarTargetTime : settings.nightTargetTime);
  const nextTargetAt = localDateAtMinute(targetDate, nextMinute === null
    ? (phase.nightPlanning ? 17 * 60 : 7 * 60) : nextMinute, settings.timezone || 'UTC').getTime();
  const soc = computeAverageSoc(state, settings);
  const capacityKwh = computeEffectiveCapacityKwh(state, settings);
  if (soc === null || capacityKwh <= 0) return null;
  const goal = planningChargeTargetDetails(state, settings, preparedTarget || computeForecastTargetDetails(state, settings, now), now.getTime())
    .planningChargeTargetSoc;
  const limits = aggregateBatteryPowerLimits(settings, validBatterySocIndices(state, settings));
  let powerW = Math.min(limits.maxCharge, Math.max(0, asNumber(settings.maxTotalChargeW, limits.maxCharge)));
  if (optionalNumber(state.plannedBatteryGridLimitW) !== null) powerW = Math.min(powerW, Math.max(0, Number(state.plannedBatteryGridLimitW)));
  if (settings.peakShaveEnabled) {
    const baseline = Math.max(0, asNumber(state.gridPowerW, 0) + asNumber(state.lastTotalCommandW, 0));
    powerW = Math.min(powerW, Math.max(0, asNumber(settings.peakLimitW, 0)
      - Math.max(0, asNumber(settings.peakSoftMarginW, 0)) - baseline
      - Math.max(0, asNumber(state.peakGuardExtraLoadW, 0))));
  }
  const safetySoc = clamp(settings.safetySoc, clamp(settings.minSoc, 0, 100), clamp(settings.maxSoc, 0, 100));
  return planDynamicChargeDeferral({ rows: settings.dynamicTariffTimeline, now: now.getTime(),
    targetAt: phase.targetAt, nextTargetAt, targetSoc: goal, soc, safetySoc, capacityKwh,
    powerW, expectedDailyKwh: settings.expectedEnergyNeedKwh,
    normalChargeEnabled: dynamicImportPolicy.normalCharging(settings),
    normalMaxSoc: asNumber(settings.dynamicNormalChargeMaxSoc, 50) });
}

function getBatteryNightPlanningInputs(state, settings, now, preparedTarget = null) {
  if (!isDynamicContract(settings) || !state.nightPlanningActive || normalizedBatteryCount(settings) === 0) return null;
  const phase = resolvePlanningPhaseBounds(state, settings, now);
  const details = preparedTarget || computeForecastTargetDetails(state, settings, now);
  const targetSoc = planningChargeTargetDetails(state, settings, details, now.getTime()).planningChargeTargetSoc;
  const soc = computeAverageSoc(state, settings), capacity = computeEffectiveCapacityKwh(state, settings);
  const limits = aggregateBatteryPowerLimits(settings, validBatterySocIndices(state, settings));
  let powerW = Math.min(limits.maxCharge, Math.max(0, asNumber(settings.maxTotalChargeW, limits.maxCharge)));
  if (optionalNumber(state.plannedBatteryGridLimitW) !== null) powerW = Math.min(powerW, Math.max(0, Number(state.plannedBatteryGridLimitW)));
  if (settings.peakShaveEnabled) {
    const baseline = Math.max(0, asNumber(state.gridPowerW, 0) + asNumber(state.lastTotalCommandW, 0));
    powerW = Math.min(powerW, Math.max(0, asNumber(settings.peakLimitW, 0)
      - Math.max(0, asNumber(settings.peakSoftMarginW, 0)) - baseline - Math.max(0, asNumber(state.peakGuardExtraLoadW, 0))));
  }
  return { now: now.getTime(), startAt: phase.startAt, deadlineAt: phase.targetAt,
    needKwh: soc === null ? 0 : Math.max(0, capacity * (targetSoc - soc) / 100), targetSoc, powerW,
    cheapHours: asNumber(settings.cheapHours, 3), expensiveHours: asNumber(settings.expensiveHours, 3),
    normalEnabled: dynamicImportPolicy.normalCharging(settings), normalMaxSoc: asNumber(settings.dynamicNormalChargeMaxSoc, 50) };
}

function batteryNightTariff(tariff, state, settings, now) {
  if (!isDynamicContract(settings) || !state.nightPlanningActive || !settings.batteryNightPlan) {
    if (!tariff.batteryNight) return tariff;
    const { batteryNight, ...daily } = tariff;
    return daily;
  }
  return { ...tariff, batteryNight: nightPolicy(settings.batteryNightPlan, now.getTime()) };
}

function dynamicNightPowerLimit(state, settings) {
  return isDynamicContract(settings) && state.nightPlanningActive && settings.batteryNightPlan
    ? Math.max(0, settings.batteryNightPlan.powerW) : Infinity;
}

function buildSocPlan(inputState = {}, rawSettings = {}, now = new Date()) {
  const settings = batterySettings(rawSettings);
  const rawForecastRemainingKwh = optionalNumber(inputState.forecastRemainingKwh);
  const rawForecastDailyMaxKwh = optionalNumber(inputState.forecastDailyMaxKwh);
  const rawForecastTomorrowKwh = optionalNumber(inputState.forecastTomorrowKwh);
  const state = {
    forecastRemainingKwh: rawForecastRemainingKwh === null ? 0 : Math.max(0, rawForecastRemainingKwh),
    forecastDailyMaxKwh: optionalNumber(inputState.forecastDailyMaxKwh),
    forecastTomorrowKwh: optionalNumber(inputState.forecastTomorrowKwh),
    batterySoc: Array.isArray(inputState.batterySoc) ? inputState.batterySoc : [],
    sunChanceForecasts: inputState.sunChanceForecasts || {},
    planningForecastDay: String(inputState.planningForecastDay || 'today') === 'tomorrow' ? 'tomorrow' : 'today',
    planningDecisionSource: String(inputState.planningDecisionSource || ''),
    nightPlanningActive: Boolean(inputState.nightPlanningActive),
    chargeRestartState: inputState.chargeRestartState || null,
    targetSocOverride: optionalNumber(inputState.targetSocOverride),
    lowForecastSunnyOverrideActive: Boolean(inputState.lowForecastSunnyOverrideActive),
    peakGuardExtraLoadW: Math.max(0, asNumber(inputState.peakGuardExtraLoadW, 0)),
  };
  const avgSoc = computeAverageSoc(state, settings);
  const forecastContext = getForecastPlanningContext(state, settings, now);
  const strategyForecastContext = getForecastStrategyContext(state, settings, now);
  const forecastUsedSource = forecastContext.source || 'none';
  const forecastDisplay = {
    forecastTodayFullKwh: rawForecastDailyMaxKwh === null ? null : Math.max(0, rawForecastDailyMaxKwh),
    forecastRemainingTodayKwh: rawForecastRemainingKwh === null ? null : Math.max(0, rawForecastRemainingKwh),
    forecastTomorrowKwh: rawForecastTomorrowKwh === null ? null : Math.max(0, rawForecastTomorrowKwh),
    forecastUsedSource,
    forecastUsedKwh: forecastContext.forecastKwh,
    strategyForecastSource: strategyForecastContext.source || 'none',
    strategyForecastKwh: strategyForecastContext.forecastKwh,
  };
  const targetDetails = computeForecastTargetDetails(state, settings, now);
  const chargeTarget = planningChargeTargetDetails(state, settings, targetDetails, now.getTime());
  const targetSoc = chargeTarget.planningChargeTargetSoc;
  const safetySoc = clamp(settings.safetySoc, clamp(settings.minSoc, 0, 100), clamp(settings.maxSoc, clamp(settings.minSoc, 0, 100), 100));
  const capacityKwh = computeEffectiveCapacityKwh(state, settings);
  const forecastReady = forecastContext.ready;
  const dynamicReady = !isDynamicContract(settings) || settings.dynamicPriceDataReady !== false;
  const batteryCount = normalizedBatteryCount(settings);
  const validCount = validBatterySocValues(state, settings).length;
  const perBatteryMax = aggregateBatteryPowerLimits(settings, validBatterySocIndices(state, settings)).maxCharge;
  const maxChargeW = Math.min(perBatteryMax, Math.max(0, asNumber(settings.maxTotalChargeW, perBatteryMax)),
    dynamicNightPowerLimit(state, settings));
  const energyNeedKwh = avgSoc === null || capacityKwh <= 0
    ? null
    : Math.max(0, capacityKwh * ((targetSoc - avgSoc) / 100));
  const timezone = settings.timezone || 'UTC';
  const dynamic = isDynamicContract(settings);
  const nowMinute = minuteOfDay(now, timezone);
  const horizonMinutes = Math.max(1, 1440 - nowMinute);
  // v0.3.81: fixed/TOU planning is no longer a rolling 24-hour slice. Both the
  // production plan and the simulator use the same tariff cycle: from the first
  // usable charge window after the previous peak through the end of the target
  // peak. The charge deadline remains the START of that peak.
  const planningCycle = dynamic ? null : resolvePlanningCycle(state, settings, now);
  const phaseBounds = resolvePlanningPhaseBounds(state, settings, now);
  const dynamicScopeEndAt = phaseBounds.targetAt || (now.getTime() + (horizonMinutes * 60000));
  const planningScope = {
    ...chargeTarget,
    planningReferenceAt: now.getTime(),
    planningPhase: planningCycle?.planningPhase || phaseBounds.phase,
    planningTargetDateKey: planningCycle?.targetDateKey || phaseBounds.targetDateKey,
    planningScopeStartAt: planningCycle?.startAt || (state.nightPlanningActive && settings.batteryNightPlan
      ? Math.min(phaseBounds.startAt, settings.batteryNightPlan.createdAt) : phaseBounds.startAt),
    planningChargeDeadlineAt: planningCycle?.chargeDeadlineAt || dynamicScopeEndAt,
    planningPeakStartAt: planningCycle?.peakStartAt || dynamicScopeEndAt,
    planningPeakEndAt: planningCycle?.peakEndAt || dynamicScopeEndAt,
    planningPeakLabel: planningCycle?.peakLabel || phaseBounds.targetLabel,
    planningScopeEndAt: planningCycle?.endAt || dynamicScopeEndAt,
  };
  const scopeLabel = phaseBounds.nightPlanning
    ? 'Nachtplanning tot ingesteld ochtenddoel'
    : 'Dagplanning tot ingesteld dagdoel';
  const rows = [];

  if (avgSoc === null) {
    return {
      ready: false,
      forecastReady,
      forecastDay: forecastContext.day,
      ...forecastDisplay,
      forecastKwh: forecastContext.forecastKwh,
      forecastTodayKwh: forecastContext.todayForecastKwh,
      forecastTomorrowKwh: forecastContext.tomorrowForecastKwh,
      safetySoc: Math.round(safetySoc * 10) / 10,
      forecastEnergyTargetSoc: Math.round(targetDetails.forecastTargetSoc * 10) / 10,
      targetOverridden: Boolean(targetDetails.targetOverridden),
      peakReserveTargetSoc: Math.round(targetDetails.peakReserve.reserveTargetSoc * 10) / 10,
      peakReserveConfiguredTargetSoc: Math.round(targetDetails.peakReserve.configuredReserveTargetSoc * 10) / 10,
      selectedMonthsMinSoc: Math.round(targetDetails.peakReserve.selectedMonthsMinSoc * 10) / 10,
      peakReserveKwh: Math.round(targetDetails.peakReserve.reserveKwh * 100) / 100,
      peakReservePercent: Math.round(targetDetails.peakReserve.reservePercent * 10) / 10,
      peakReserveStrategy: targetDetails.peakReserve.strategy,
      peakReserveStrategyKwh: Math.round(targetDetails.peakReserve.strategyReserveKwh * 100) / 100,
      peakReserveStrategyPercent: Math.round(targetDetails.peakReserve.strategyReservePercent * 10) / 10,
      sunnyMonthsMinSocEnabled: Boolean(targetDetails.peakReserve.sunnyMonthsMinSocEnabled),
      sunnyMonthsMinSoc: Math.round(targetDetails.peakReserve.sunnyMonthsMinSoc * 10) / 10,
      sunnyMonthsMinSocActive: Boolean(targetDetails.peakReserve.sunnyMonthsMinSocActive),
      peakReserveNightEnabled: Boolean(targetDetails.peakReserve.nightMinimumsEnabled),
      peakReserveNightActive: Boolean(targetDetails.peakReserve.nightReservePhase),
      peakReserveNightTargetSoc: Math.round(targetDetails.peakReserve.nightReserveTargetSoc * 10) / 10,
      peakReserveNightCombinedGapKwh: Math.round(targetDetails.peakReserve.nightCombinedGapKwh * 100) / 100,
      peakReservePvCreditKwh: Math.round(targetDetails.peakReserve.pvCreditKwh * 100) / 100,
      peakReserveShortfallAfterPvKwh: Math.round(targetDetails.peakReserve.reserveShortfallAfterPvKwh * 100) / 100,
      peakReservePvFullyCovers: Boolean(targetDetails.peakReserve.pvFullyCoversReserve),
      peakReserveActive: Boolean(targetDetails.peakReserve.active),
      peakReserveMonth: targetDetails.peakReserve.month,
      peakReserveSeason: targetDetails.peakReserve.season,
      peakReserveInactiveReason: targetDetails.peakReserve.inactiveReason,
      forecastEnergyGapKwh: targetDetails.gapKwh === null ? null : Math.round(targetDetails.gapKwh * 100) / 100,
      dynamicPriceReady: dynamicReady,
      currentSoc: null,
      targetSoc: Math.round(targetSoc * 10) / 10,
      energyNeedKwh: null,
      maxChargeW: Math.round(maxChargeW),
      ...planningScope,
      rows,
      nextNetChargeAt: null,
      scopeLabel,
      message: batteryCount === 0 ? 'Geen thuisbatterij geconfigureerd.' : 'Wachten op minstens één geldige batterij-SoC.',
    };
  }

  if (!dynamicReady) {
    return {
      ready: true,
      forecastReady,
      forecastDay: forecastContext.day,
      ...forecastDisplay,
      forecastKwh: forecastContext.forecastKwh,
      forecastTodayKwh: forecastContext.todayForecastKwh,
      forecastTomorrowKwh: forecastContext.tomorrowForecastKwh,
      safetySoc: Math.round(safetySoc * 10) / 10,
      forecastEnergyTargetSoc: Math.round(targetDetails.forecastTargetSoc * 10) / 10,
      targetOverridden: Boolean(targetDetails.targetOverridden),
      peakReserveTargetSoc: Math.round(targetDetails.peakReserve.reserveTargetSoc * 10) / 10,
      peakReserveConfiguredTargetSoc: Math.round(targetDetails.peakReserve.configuredReserveTargetSoc * 10) / 10,
      selectedMonthsMinSoc: Math.round(targetDetails.peakReserve.selectedMonthsMinSoc * 10) / 10,
      peakReserveKwh: Math.round(targetDetails.peakReserve.reserveKwh * 100) / 100,
      peakReservePercent: Math.round(targetDetails.peakReserve.reservePercent * 10) / 10,
      peakReserveStrategy: targetDetails.peakReserve.strategy,
      peakReserveStrategyKwh: Math.round(targetDetails.peakReserve.strategyReserveKwh * 100) / 100,
      peakReserveStrategyPercent: Math.round(targetDetails.peakReserve.strategyReservePercent * 10) / 10,
      sunnyMonthsMinSocEnabled: Boolean(targetDetails.peakReserve.sunnyMonthsMinSocEnabled),
      sunnyMonthsMinSoc: Math.round(targetDetails.peakReserve.sunnyMonthsMinSoc * 10) / 10,
      sunnyMonthsMinSocActive: Boolean(targetDetails.peakReserve.sunnyMonthsMinSocActive),
      peakReserveNightEnabled: Boolean(targetDetails.peakReserve.nightMinimumsEnabled),
      peakReserveNightActive: Boolean(targetDetails.peakReserve.nightReservePhase),
      peakReserveNightTargetSoc: Math.round(targetDetails.peakReserve.nightReserveTargetSoc * 10) / 10,
      peakReserveNightCombinedGapKwh: Math.round(targetDetails.peakReserve.nightCombinedGapKwh * 100) / 100,
      peakReservePvCreditKwh: Math.round(targetDetails.peakReserve.pvCreditKwh * 100) / 100,
      peakReserveShortfallAfterPvKwh: Math.round(targetDetails.peakReserve.reserveShortfallAfterPvKwh * 100) / 100,
      peakReservePvFullyCovers: Boolean(targetDetails.peakReserve.pvFullyCoversReserve),
      peakReserveActive: Boolean(targetDetails.peakReserve.active),
      peakReserveMonth: targetDetails.peakReserve.month,
      peakReserveSeason: targetDetails.peakReserve.season,
      peakReserveInactiveReason: targetDetails.peakReserve.inactiveReason,
      forecastEnergyGapKwh: targetDetails.gapKwh === null ? null : Math.round(targetDetails.gapKwh * 100) / 100,
      dynamicPriceReady: false,
      currentSoc: Math.round(avgSoc * 10) / 10,
      targetSoc: Math.round(targetSoc * 10) / 10,
      energyNeedKwh: energyNeedKwh === null ? null : Math.round(energyNeedKwh * 100) / 100,
      maxChargeW: Math.round(maxChargeW),
      ...planningScope,
      rows,
      nextNetChargeAt: null,
      scopeLabel,
      message: 'Geen bruikbare dynamische prijsdata: netladen wordt niet gepland.',
    };
  }

  // Planning is only requested explicitly by the settings page. It never polls
  // devices. Dynamic plans are built directly from the known price slots.
  // Fixed/TOU plans reuse the same peak-aligned tariff cycle as production, so
  // the display and real charging calculation cannot drift apart.
  const cheapBlocks = [];
  const strategy = chargeStrategy.policy(settings.batteryChargeStrategyPlan, now.getTime(), state.nightPlanningActive);
  if (strategy?.mode === 'maximum') {
    cheapBlocks.push(...strategy.blocks.map(block => ({ ...block, tariffLabel: 'Laadstrategie' })));
  } else if (dynamic && state.nightPlanningActive && settings.batteryNightPlan) {
    cheapBlocks.push(...settings.batteryNightPlan.rows.map(row => ({
      startAt: row.startAt, endAt: row.endAt, price: row.price,
      tariffLabel: row.className === 'normal' ? 'Normaal' : 'Goedkoop', normal: row.className === 'normal',
    })));
  } else if (dynamic) {
    const slots = sanitizeDynamicSlots(settings);
    const intervalMinutes = inferDynamicInterval(slots);
    const cheapCount = Math.max(1, Math.round((clamp(settings.cheapHours, 0.25, 12) * 60) / intervalMinutes));
    const byPrice = slots.slice().sort((a, b) => a.price - b.price || a.minute - b.minute);
    const cheapMinutes = new Set(byPrice.slice(0, cheapCount).map(slot => slot.minute));
    const expensiveCount = Math.max(1, Math.round((clamp(settings.expensiveHours, 0.25, 12) * 60) / intervalMinutes));
    const expensiveMinutes = new Set(byPrice.slice(-expensiveCount).map(slot => slot.minute));
    let active = null;
    for (const slot of slots) {
      const normal = !cheapMinutes.has(slot.minute) && !expensiveMinutes.has(slot.minute);
      if (!cheapMinutes.has(slot.minute) && !(dynamicImportPolicy.normalCharging(settings) && normal)) continue;
      const tariffLabel = normal ? 'Normaal' : 'Goedkoop';
      const slotEndMinute = slot.minute + intervalMinutes;
      if (slotEndMinute <= nowMinute) continue;
      const startMinute = Math.max(slot.minute, nowMinute);
      const startDelta = Math.max(0, startMinute - nowMinute);
      const endDelta = Math.max(startDelta + 1, Math.min(1440, slotEndMinute) - nowMinute);
      const startAt = now.getTime() + (startDelta * 60000);
      const endAt = Math.min(now.getTime() + (endDelta * 60000), Number(planningScope.planningChargeDeadlineAt));
      if (endAt <= startAt) continue;
      const label = `Goedkoop ${priceDisplay(slot.price, settings)}/kWh`;
      if (active && active.tariffLabel === tariffLabel && startAt <= active.endAt + 1000) {
        active.endAt = Math.max(active.endAt, endAt);
        active.prices.push(slot.price);
      } else {
        if (active) cheapBlocks.push(active);
        active = { startAt, endAt, tariffLabel, price: slot.price, prices: [slot.price], normal };
      }
    }
    if (active) cheapBlocks.push(active);
    cheapBlocks.forEach(block => {
      if (block.prices.length > 1) block.price = block.prices.reduce((a, b) => a + b, 0) / block.prices.length;
      delete block.prices;
    });
  } else {
    cheapBlocks.push(...(planningCycle?.cheapBlocks || []));
  }

  if(dynamic&&dynamicImportPolicy.configured(settings)) {
    const allowed=dynamicImportPolicy.filterRows(cheapBlocks.map(b=>({...b,className:b.className||(b.normal?'normal':b.tariffLabel==='Goedkoop'?'cheap':undefined)})),settings);cheapBlocks.splice(0,cheapBlocks.length,...allowed);
  }
  const targetReady = forecastReady || targetSoc > clamp(settings.minSoc, 0, 100);
  let remainingKwh = targetReady && energyNeedKwh !== null ? energyNeedKwh : 0;
  const nowAt = now.getTime();
  const deadlineAt = Number(planningScope.planningChargeDeadlineAt) || Number.MAX_SAFE_INTEGER;
  const planBlocks = cheapBlocks.map(block => {
    const startAt = Number(block.startAt);
    const endAt = Number(block.endAt);
    const availableStartAt = Math.max(nowAt, startAt);
    const availableEndAt = Math.min(deadlineAt, endAt);
    const availableMilliseconds = Math.max(0, availableEndAt - availableStartAt);
    const windowState = endAt <= nowAt ? 'past' : (startAt <= nowAt ? 'active' : 'future');
    return {
      ...block,
      startAt,
      endAt,
      availableStartAt: availableMilliseconds > 0 ? availableStartAt : null,
      availableEndAt: availableMilliseconds > 0 ? availableEndAt : null,
      availableMilliseconds,
      availableHours: availableMilliseconds / 3600000,
      availableMinutes: Math.round(availableMilliseconds / 60000),
      elapsedMinutes: windowState === 'active' ? Math.max(0, Math.round((nowAt - startAt) / 60000)) : (windowState === 'past' ? Math.max(0, Math.round((endAt - startAt) / 60000)) : 0),
      windowState,
    };
  });
  const totalAvailableHours = planBlocks.reduce((sum, block) => sum + block.availableHours, 0);
  const cycleChargeW = !dynamic && targetReady && remainingKwh > 0.001 && totalAvailableHours > 0 && maxChargeW > 0
    ? clamp((remainingKwh * 1000) / totalAvailableHours, 0, maxChargeW)
    : 0;

  for (const block of planBlocks) {
    const durationHours = block.availableHours;
    const blockTargetSoc = block.normal ? normalChargeTarget(settings, targetSoc) : targetSoc;
    const alreadyPlannedKwh = (energyNeedKwh || 0) - remainingKwh;
    const blockNeedKwh = Math.min(remainingKwh, Math.max(0, capacityKwh * (blockTargetSoc - avgSoc) / 100 - alreadyPlannedKwh));
    let plannedChargeW = 0;
    let chargeKwh = 0;
    let plannedEndAt = null;
    if (targetReady && blockNeedKwh > 0.001 && durationHours > 0 && maxChargeW > 0) {
      if (dynamic) {
        const planUntil = settings.batteryNightPlan && state.nightPlanningActive ? deadlineAt
          : Number(block.availableStartAt) + (12 * 60 * 60 * 1000);
        const availableHours = planBlocks.reduce((sum, candidate) => {
          if (Boolean(candidate.normal) !== Boolean(block.normal)) return sum;
          if (!candidate.availableStartAt || !candidate.availableEndAt) return sum;
          const overlapStart = Math.max(Number(block.availableStartAt), Number(candidate.availableStartAt));
          const overlapEnd = Math.min(planUntil, Number(candidate.availableEndAt));
          return sum + Math.max(0, overlapEnd - overlapStart) / 3600000;
        }, 0);
        plannedChargeW = availableHours > 0
          ? clamp((blockNeedKwh * 1000) / availableHours, 0, maxChargeW)
          : 0;
      } else {
        plannedChargeW = cycleChargeW;
      }
      if (strategy?.mode === 'maximum') plannedChargeW = strategy.gridPowerW;
      else if (strategy?.extraPercent) plannedChargeW = Math.min(maxChargeW, plannedChargeW * (1 + strategy.extraPercent / 100));
      chargeKwh = Math.min(blockNeedKwh, (plannedChargeW / 1000) * durationHours);
      remainingKwh = Math.max(0, remainingKwh - chargeKwh);
      if (plannedChargeW > 0 && block.availableStartAt) {
        // Latest plans already account for unequal battery SoC and tapering.
        // Display their scheduled boundary rather than a constant-power estimate.
        plannedEndAt = strategy?.mode === 'maximum' && strategy.position === 'latest'
          ? Number(block.availableEndAt) : Math.min(
          Number(block.availableEndAt),
          Number(block.availableStartAt) + ((chargeKwh / (plannedChargeW / 1000)) * 3600000),
        );
      }
    }

    rows.push({
      startAt: block.startAt,
      endAt: block.endAt,
      availableStartAt: block.availableStartAt,
      availableEndAt: block.availableEndAt,
      availableMinutes: block.availableMinutes,
      elapsedMinutes: block.elapsedMinutes,
      windowState: block.windowState,
      plannedStartAt: chargeKwh > 0.001 ? block.availableStartAt : null,
      plannedEndAt: chargeKwh > 0.001 ? plannedEndAt : null,
      tariffLabel: block.tariffLabel,
      price: block.price,
      plannedNetCharge: chargeKwh > 0.001,
      plannedChargeW: Math.round(plannedChargeW),
      plannedEnergyKwh: Math.round(chargeKwh * 100) / 100,
      // This is the required SoC goal for the window, not a projection of the
      // current SoC. Past windows remain visible for context, but their elapsed
      // time is never counted as still available charging time.
      socTarget: Math.round(blockTargetSoc * 10) / 10,
    });
  }

  const next = rows.find(row => row.plannedNetCharge && row.availableStartAt);
  const hasRemainingChargeWindow = rows.some(row => Number(row.availableMinutes) > 0);
  let message = '';
  if (!forecastReady && targetSoc > clamp(settings.minSoc, 0, 100)) {
    const activeReserveKwh = Math.max(0, Number(targetDetails.peakReserve.strategyReserveKwh) || 0);
    const reserveText = targetDetails.peakReserve.active && activeReserveKwh > 0.001
      ? ` en de actieve minimumreserve van ${activeReserveKwh.toFixed(1)} kWh omdat geen PV kan worden meegerekend`
      : '';
    message = `${forecastContext.day === 'tomorrow' ? 'PV-voorspelling morgen' : 'Resterende PV-voorspelling vandaag'} ontbreekt: planning gebruikt de Veiligheids-SoC van ${safetySoc.toFixed(1)}%${reserveText}.`;
  } else if (!forecastReady) message = `${forecastContext.day === 'tomorrow' ? 'PV-voorspelling morgen' : 'Resterende PV-voorspelling vandaag'} ontbreekt: er wordt geen forecast-netladen gepland.`;
  else if ((energyNeedKwh || 0) <= 0.001) message = 'Forecast-doel is al bereikt; momenteel geen netladen nodig.';
  else if (!rows.length) message = 'Geen toegestaan laadvenster gevonden vóór het doelmoment.';
  else if (!hasRemainingChargeWindow) message = 'Alle laadvensters vóór het doelmoment zijn al voorbij; er is geen resterende laadtijd.';
  else if (!next) message = 'Geen netladen nodig in de resterende goedkope laadvensters.';
  else if (remainingKwh > 0.01) message = `Doel kan met de huidige laadlimieten niet volledig binnen de getoonde laadvensters worden gehaald; nog ${remainingKwh.toFixed(2)} kWh tekort.`;
  else message = 'Geplande SoC-doelen zijn indicatief en worden opnieuw berekend zodra SoC, forecast of prijzen wijzigen.';

  if (strategy?.reason === 'standard_no_price_advantage') message = 'Laadstrategie: standaardspreiding blijft actief omdat het volledige gecentreerde laadblok geen aantoonbaar prijsvoordeel heeft.';
  else if (strategy?.mode === 'maximum' && strategy.missingKwh > 0.000001) message = `Laadstrategie: onvoldoende laadcapaciteit; ${strategy.missingKwh.toFixed(2)} kWh tekort. Veiligheidslimieten blijven actief.`;
  else if (strategy?.reserveMissed) message = 'Laadstrategie: de tijdreserve van 15 minuten is niet haalbaar met het beschikbare vermogen.';

  return {
    ready: true,
    ...(strategy ? { chargeStrategy: strategy } : {}),
    forecastReady,
    forecastDay: forecastContext.day,
    ...forecastDisplay,
    forecastKwh: forecastContext.forecastKwh,
    forecastTodayKwh: forecastContext.todayForecastKwh,
    forecastTomorrowKwh: forecastContext.tomorrowForecastKwh,
    planningDecisionSource: state.planningDecisionSource,
    safetySoc: Math.round(safetySoc * 10) / 10,
    forecastEnergyTargetSoc: Math.round(targetDetails.forecastTargetSoc * 10) / 10,
    targetOverridden: Boolean(targetDetails.targetOverridden),
    peakReserveTargetSoc: Math.round(targetDetails.peakReserve.reserveTargetSoc * 10) / 10,
    peakReserveConfiguredTargetSoc: Math.round(targetDetails.peakReserve.configuredReserveTargetSoc * 10) / 10,
    selectedMonthsMinSoc: Math.round(targetDetails.peakReserve.selectedMonthsMinSoc * 10) / 10,
    peakReserveKwh: Math.round(targetDetails.peakReserve.reserveKwh * 100) / 100,
    peakReservePercent: Math.round(targetDetails.peakReserve.reservePercent * 10) / 10,
    peakReserveStrategy: targetDetails.peakReserve.strategy,
    peakReserveStrategyKwh: Math.round(targetDetails.peakReserve.strategyReserveKwh * 100) / 100,
    peakReserveStrategyPercent: Math.round(targetDetails.peakReserve.strategyReservePercent * 10) / 10,
    sunnyMonthsMinSocEnabled: Boolean(targetDetails.peakReserve.sunnyMonthsMinSocEnabled),
    sunnyMonthsMinSoc: Math.round(targetDetails.peakReserve.sunnyMonthsMinSoc * 10) / 10,
    sunnyMonthsMinSocActive: Boolean(targetDetails.peakReserve.sunnyMonthsMinSocActive),
    peakReserveNightEnabled: Boolean(targetDetails.peakReserve.nightMinimumsEnabled),
    peakReserveNightActive: Boolean(targetDetails.peakReserve.nightReservePhase),
    peakReserveNightTargetSoc: Math.round(targetDetails.peakReserve.nightReserveTargetSoc * 10) / 10,
    peakReserveNightCombinedGapKwh: Math.round(targetDetails.peakReserve.nightCombinedGapKwh * 100) / 100,
    peakReservePvCreditKwh: Math.round(targetDetails.peakReserve.pvCreditKwh * 100) / 100,
    peakReserveShortfallAfterPvKwh: Math.round(targetDetails.peakReserve.reserveShortfallAfterPvKwh * 100) / 100,
    peakReservePvFullyCovers: Boolean(targetDetails.peakReserve.pvFullyCoversReserve),
    peakReserveActive: Boolean(targetDetails.peakReserve.active),
    peakReserveMonth: targetDetails.peakReserve.month,
    peakReserveSeason: targetDetails.peakReserve.season,
    peakReserveInactiveReason: targetDetails.peakReserve.inactiveReason,
    forecastEnergyGapKwh: targetDetails.gapKwh === null ? null : Math.round(targetDetails.gapKwh * 100) / 100,
    dynamicPriceReady: dynamicReady,
    currentSoc: Math.round(avgSoc * 10) / 10,
    targetSoc: Math.round(targetSoc * 10) / 10,
    energyNeedKwh: energyNeedKwh === null ? null : Math.round(energyNeedKwh * 100) / 100,
    remainingUnplannedKwh: Math.round(remainingKwh * 100) / 100,
    maxChargeW: Math.round(maxChargeW),
    ...planningScope,
    rows,
    nextNetChargeAt: next ? (next.plannedStartAt || next.availableStartAt || next.startAt) : null,
    scopeLabel,
    message,
  };
}

function applySocLimits(commandW, avgSoc, settings) {
  if (avgSoc === null) return 0;
  const minSoc = clamp(settings.minSoc, 0, 100);
  const maxSoc = clamp(settings.maxSoc, minSoc, 100);
  if (avgSoc <= minSoc && commandW > 0) return 0;
  if (avgSoc >= maxSoc && commandW < 0) return 0;
  return commandW;
}

function applyPeakGuard(desiredW, state, settings, lastTotalCommandW) {
  if (!settings.peakShaveEnabled) return { commandW: desiredW, active: false, predictedGridW: null };

  const grid = asNumber(state.gridPowerW, 0) + Math.max(0, asNumber(state.peakGuardExtraLoadW, 0));
  const softTarget = Math.max(0, asNumber(settings.peakLimitW, 2500) - Math.max(0, asNumber(settings.peakSoftMarginW, 100)));
  const predicted = grid + asNumber(lastTotalCommandW, 0) - desiredW;
  if (predicted <= softTarget) return { commandW: desiredW, active: false, predictedGridW: predicted };

  const correction = predicted - softTarget;
  return {
    commandW: desiredW + correction,
    active: true,
    predictedGridW: softTarget,
  };
}

function smoothBatteryEfficiencyTransition(idealCommands, requested, direction, limits, previous, settings) {
  const ideal = idealCommands.map(value => Math.max(0, Math.round((Number(value) || 0) * direction)));
  const previousMagnitude = ideal.map((value, index) => Math.max(0, Math.round((Number(previous[index]) || 0) * direction)));
  const previousOppositeDirection = previous.some(value => (Number(value) || 0) * direction < 0);
  const previousTotal = previousMagnitude.reduce((sum, value) => sum + value, 0);

  // A direction change, start from idle, or a battery that became unavailable
  // is a safety/control event rather than an efficiency rotation. Apply the
  // freshly calculated target immediately in those cases.
  if (!requested || !previousTotal || previousOppositeDirection
    || previousMagnitude.some((value, index) => value > 0 && limits[index] < 1)) {
    return { commands: idealCommands.slice(), pending: false, applied: false, transitionStepW: 0, idealCommands: idealCommands.slice() };
  }

  // First reshape the previous allocation to the NEW requested total. This lets
  // P1/Peak Guard change total battery power immediately while keeping the old
  // battery mix as the starting point for the efficiency handover.
  const baseline = Array(ideal.length).fill(0);
  const safeLimits = limits.map(value => Math.max(0, Math.floor(Number(value) || 0)));
  const scale = requested / previousTotal;
  for (let index = 0; index < baseline.length; index += 1) {
    if (previousMagnitude[index] <= 0 || safeLimits[index] <= 0) continue;
    baseline[index] = Math.min(safeLimits[index], Math.floor(previousMagnitude[index] * scale));
  }

  let residual = requested - baseline.reduce((sum, value) => sum + value, 0);
  const fill = indexes => {
    for (const index of indexes) {
      if (residual <= 0) break;
      const room = Math.max(0, safeLimits[index] - baseline[index]);
      if (!room) continue;
      const add = Math.min(room, residual);
      baseline[index] += add;
      residual -= add;
    }
  };
  // Prefer batteries that were already carrying power. If their limits cannot
  // absorb the new total, use batteries needed by the ideal distribution.
  fill(previousMagnitude.map((value, index) => ({ value, index }))
    .filter(item => item.value > 0)
    .sort((a, b) => b.value - a.value || a.index - b.index)
    .map(item => item.index));
  fill(ideal.map((value, index) => ({ value, index }))
    .filter(item => item.value > 0)
    .sort((a, b) => b.value - a.value || a.index - b.index)
    .map(item => item.index));
  fill(ideal.map((value, index) => index));

  // The ideal allocator already proved the requested total feasible. Falling
  // short here can therefore only mean a defensive edge case; do not smooth it.
  if (residual > 0) {
    return { commands: idealCommands.slice(), pending: false, applied: false, transitionStepW: 0, idealCommands: idealCommands.slice() };
  }

  const donors = baseline.map((value, index) => ({ index, watts: Math.max(0, value - ideal[index]) }))
    .filter(item => item.watts > 0)
    .sort((a, b) => b.watts - a.watts || a.index - b.index);
  const receivers = baseline.map((value, index) => ({ index, watts: Math.max(0, ideal[index] - value) }))
    .filter(item => item.watts > 0)
    .sort((a, b) => b.watts - a.watts || a.index - b.index);
  const transferNeeded = Math.min(
    donors.reduce((sum, item) => sum + item.watts, 0),
    receivers.reduce((sum, item) => sum + item.watts, 0),
  );
  if (transferNeeded <= 0) {
    return { commands: idealCommands.slice(), pending: false, applied: false, transitionStepW: 0, idealCommands: idealCommands.slice() };
  }

  // A full handover therefore takes about four command publications. This is a
  // redistribution at an unchanged total battery setpoint, so the normal TOTAL
  // command deadband must not enlarge the handover step. Only hardware command
  // quantisation applies here; publication explicitly allows efficiency
  // redistribution steps through its own path.
  const commandStepW = batteryCommandStep(settings);
  const quarterStepW = Math.ceil((requested / 4) / commandStepW) * commandStepW;
  const transitionStepW = Math.max(commandStepW, quarterStepW);
  let transferRemaining = Math.min(transferNeeded, transitionStepW);
  const smoothed = baseline.slice();
  let donorPos = 0;
  let receiverPos = 0;
  while (transferRemaining > 0 && donorPos < donors.length && receiverPos < receivers.length) {
    const donor = donors[donorPos];
    const receiver = receivers[receiverPos];
    const move = Math.min(donor.watts, receiver.watts, transferRemaining);
    smoothed[donor.index] -= move;
    smoothed[receiver.index] += move;
    donor.watts -= move;
    receiver.watts -= move;
    transferRemaining -= move;
    if (donor.watts <= 0) donorPos += 1;
    if (receiver.watts <= 0) receiverPos += 1;
  }

  const commands = smoothed.map(value => value > 0 ? value * direction : 0);
  const pending = commands.some((value, index) => value !== idealCommands[index]);
  return { commands, pending, applied: true, transitionStepW, idealCommands: idealCommands.slice() };
}

function optimizeBatteryDistribution(totalW, soc, eligibleWeights, state, settings, options) {
  const charging = totalW < 0;
  const direction = charging ? -1 : 1;
  const requested = Math.round(Math.abs(totalW));
  const optimalW = clamp(asNumber(settings.optimalBatteryPowerW, 1000), 50, 10000);
  // Unconfigured batteries inherit the previous shared target, including on upgrade.
  const optimalPerBatteryW = soc.map((value, index) => {
    const raw = settings[`battery${index + 1}OptimalPowerW`];
    return raw === null || raw === undefined || raw === ''
      ? optimalW : clamp(asNumber(raw, optimalW), 50, 10000);
  });
  const previous = Array.isArray(state.lastBatteryCommands) ? state.lastBatteryCommands : [];
  const previousActive = previous.map((value, index) => Number(value) * direction > 0 ? index : -1).filter(index => index >= 0);
  const limits = soc.map((value, index) => {
    const power = batteryPowerLimits(settings, index);
    return eligibleWeights[index] > 0 ? (charging ? power.maxCharge : power.maxDischarge) : 0;
  });
  const available = soc.map((value, index) => index).filter(index => limits[index] >= 1);
  const commands = Array(soc.length).fill(0);
  const diagnostic = options.diagnostics;
  const setDiagnostic = (selected, reason) => {
    if (!diagnostic) return;
    Object.assign(diagnostic, {
      enabled: true, optimalW, optimalPerBatteryW, requestedTotalW: totalW,
      availableCount: available.length, activeCount: selected.length,
      availableSoc: available.map(index => ({ battery: index + 1, soc: soc[index] })),
      selectedBatteries: selected.map(index => index + 1),
      targetsW: commands.slice(), reason,
    });
  };
  if (!requested || !available.length) {
    setDiagnostic([], requested ? 'no_available_battery' : 'idle');
    return commands;
  }

  // Retain an active battery while SoC is within the balance deadband of the
  // best candidate. Beyond it, charging favors low SoC and discharging high SoC.
  //
  // Efficiency handovers temporarily make two batteries active. A boolean
  // `previousActive` check alone then loses which battery was the incumbent and
  // can reverse the preferred battery around nearly equal SoCs. Keep an
  // explicit incumbent per direction from the real output layer. It remains
  // preferred within the deadband below the highest SoC when discharging, or
  // above the lowest SoC when charging. With efficiency optimization enabled the
  // deadband is at least 2 percentage points, and the boundary is inclusive.
  const remaining = available.slice();
  const ranked = [];
  const socDeadband = Math.max(2, asNumber(settings.balanceDeadbandPct, 2));
  const stickyRaw = charging ? state.efficiencyChargeStickyIndex : state.efficiencyDischargeStickyIndex;
  const stickyNumber = stickyRaw === null || stickyRaw === undefined || stickyRaw === ''
    ? NaN : Number(stickyRaw);
  const stickyIndex = Number.isInteger(stickyNumber)
    && stickyNumber >= 0 && stickyNumber < soc.length ? stickyNumber : null;
  const previousMagnitude = previous.map(value => Math.max(0, (Number(value) || 0) * direction));
  while (remaining.length) {
    const bestSoc = charging
      ? Math.min(...remaining.map(index => soc[index]))
      : Math.max(...remaining.map(index => soc[index]));
    const nearBest = remaining.filter(index => charging
      ? (soc[index] - bestSoc) <= socDeadband + 1e-9
      : (bestSoc - soc[index]) <= socDeadband + 1e-9);
    nearBest.sort((a, b) => {
      const stickyA = a === stickyIndex ? 1 : 0;
      const stickyB = b === stickyIndex ? 1 : 0;
      if (stickyA !== stickyB) return stickyB - stickyA;
      if (previousMagnitude[a] !== previousMagnitude[b]) return previousMagnitude[b] - previousMagnitude[a];
      return Number(previousActive.includes(b)) - Number(previousActive.includes(a))
        || limits[b] - limits[a] || a - b;
    });
    const chosen = nearBest[0];
    ranked.push(chosen);
    remaining.splice(remaining.indexOf(chosen), 1);
  }

  // Compare the cumulative targets in SoC order. Equal targets retain the
  // existing activation thresholds; different targets use their actual watts.
  const cumulativeTargets = [];
  let targetSum = 0;
  for (const index of ranked) {
    targetSum += optimalPerBatteryW[index];
    cumulativeTargets.push(targetSum);
  }
  let activeCount = 1;
  for (let index = 1; index < cumulativeTargets.length; index += 1) {
    if (Math.abs(requested - cumulativeTargets[index]) <= Math.abs(requested - cumulativeTargets[activeCount - 1])) activeCount = index + 1;
  }
  // Keep the requested number of active batteries sticky around the midpoint
  // between efficiency targets. P1 reacts to a battery-count change and can
  // briefly move the requested power back across that midpoint; without a
  // sufficiently wide hysteresis this can cause 1 -> 2 -> 1 chatter. The
  // desired count from the last actually published efficiency decision stays
  // authoritative through an in-progress gradual handover.
  const stickyCountRaw = state.efficiencyActiveCountSticky;
  const stickyCountNumber = stickyCountRaw === null || stickyCountRaw === undefined || stickyCountRaw === ''
    ? NaN : Number(stickyCountRaw);
  const stickyCount = previousActive.length && Number.isInteger(stickyCountNumber)
    && stickyCountNumber >= 1 && stickyCountNumber <= ranked.length
    ? stickyCountNumber : previousActive.length;
  if (stickyCount && stickyCount <= ranked.length && Math.abs(activeCount - stickyCount) === 1) {
    const lower = Math.min(activeCount, stickyCount) - 1;
    const boundary = (cumulativeTargets[lower] + cumulativeTargets[lower + 1]) / 2;
    // 20% of the additional battery's efficiency target on either side. With
    // equal 1000 W targets, 1 -> 2 therefore needs >1700 W while 2 -> 1 needs
    // <1300 W. The boundary values themselves remain sticky.
    const hysteresis = (cumulativeTargets[lower + 1] - cumulativeTargets[lower]) * 0.2;
    const lowerThreshold = boundary - hysteresis;
    const upperThreshold = boundary + hysteresis;
    if ((activeCount > stickyCount && requested <= upperThreshold + 1e-9)
      || (activeCount < stickyCount && requested >= lowerThreshold - 1e-9)) activeCount = stickyCount;
  }
  let selected = ranked.slice(0, activeCount);
  while (selected.length < ranked.length && selected.reduce((sum, index) => sum + Math.floor(limits[index]), 0) < requested) {
    selected.push(ranked[selected.length]);
  }
  const feasible = Math.min(requested, selected.reduce((sum, index) => sum + Math.floor(limits[index]), 0));
  const allocation = Array(soc.length).fill(0);
  let remainingW = feasible;
  let open = selected.slice();
  while (open.length && remainingW > 0) {
    const openTargetW = open.reduce((sum, index) => sum + optimalPerBatteryW[index], 0);
    const share = index => remainingW * optimalPerBatteryW[index] / openTargetW;
    const capped = open.filter(index => limits[index] - allocation[index] <= share(index) + 1e-9);
    if (!capped.length) {
      for (const index of open) allocation[index] += share(index);
      break;
    }
    for (const index of capped) {
      const watts = Math.max(0, limits[index] - allocation[index]);
      allocation[index] += watts;
      remainingW -= watts;
    }
    open = open.filter(index => !capped.includes(index));
  }
  let remainder = feasible;
  for (const index of selected) {
    commands[index] = Math.floor(allocation[index]);
    remainder -= commands[index];
  }
  for (const index of selected.slice().sort((a, b) => (allocation[b] % 1) - (allocation[a] % 1) || a - b)) {
    if (remainder <= 0) break;
    if (commands[index] + 1 <= limits[index]) { commands[index] += 1; remainder -= 1; }
  }
  for (const index of selected) commands[index] *= direction;
  const idealCommands = commands.slice();
  const idealSelected = selected.filter(index => idealCommands[index] !== 0);
  if (diagnostic) diagnostic.desiredActiveCount = idealSelected.length;
  const sameSelection = idealSelected.length === previousActive.length && idealSelected.every(index => previousActive.includes(index));
  const baseReason = sameSelection ? 'held_selection'
    : idealSelected.length !== previousActive.length ? 'power_or_capacity'
      : 'soc_rotation';
  const transition = smoothBatteryEfficiencyTransition(idealCommands, feasible, direction, limits, previous, settings);
  if (transition.applied) {
    for (let index = 0; index < commands.length; index += 1) commands[index] = transition.commands[index];
  }
  selected = commands.map((value, index) => value !== 0 ? index : -1).filter(index => index >= 0);
  setDiagnostic(selected, transition.pending ? `gradual_${baseReason}` : baseReason);
  if (diagnostic && transition.applied) {
    Object.assign(diagnostic, {
      transitionPending: transition.pending,
      transitionStepW: transition.transitionStepW,
      idealTargetsW: transition.idealCommands,
    });
  }
  return commands;
}

function distributeCommand(totalCommandW, state, settings, options = {}) {
  // A user-selected EV discharge restriction also applies to Peak Guard.
  // Negative commands still use the unchanged PV/SoC/charge-limit path.
  if (state.batteryDischargeBlockedByEv && totalCommandW > 0) totalCommandW = 0;
  const count = normalizedBatteryCount(settings);
  const soc = Array.from({ length: count }, (_, i) => {
    const raw = Array.isArray(state.batterySoc) ? state.batterySoc[i] : null;
    if (raw === null || raw === undefined || raw === '') return null;
    const value = Number(raw);
    return Number.isFinite(value) ? value : null;
  });
  const avg = computeAverageSoc(state, settings);
  const deadband = Math.max(0, asNumber(settings.balanceDeadbandPct, 1));
  const strength = clamp(settings.balanceStrength, 0, 0.5);
  const minSoc = clamp(settings.minSoc, 0, 100);
  const maxSoc = clamp(settings.maxSoc, minSoc, 100);
  const dischargeFloorSoc = Math.max(minSoc, clamp(
    options.dischargeFloorSoc === undefined ? minSoc : options.dischargeFloorSoc,
    minSoc,
    100,
  ));

  const weights = soc.map((value, index) => {
    // Missing SoC is excluded completely. Min/max SoC and the optional
    // battery-save floor are enforced per battery, never via the pack average.
    if (value === null) return 0;
    if (totalCommandW > 0 && value <= dischargeFloorSoc) return 0;
    if (totalCommandW < 0 && value >= maxSoc) return 0;
    const capacityWeight = settings.individualBatteryPowerLimitsEnabled ? batteryCapacityKwh(settings, index) : 1;
    if (!settings.balanceEnabled || avg === null) return capacityWeight;
    const delta = value - avg;
    if (Math.abs(delta) <= deadband) return capacityWeight;
    if (totalCommandW < 0) return capacityWeight * (delta < 0 ? 1 + strength : 1 - strength);
    if (totalCommandW > 0) return capacityWeight * (delta > 0 ? 1 + strength : 1 - strength);
    return capacityWeight;
  });

  if (settings.optimizeMultiBatteryEfficiency && count >= 2) {
    return optimizeBatteryDistribution(totalCommandW, soc, weights, state, settings, options);
  }

  const sumWeights = weights.reduce((a, b) => a + b, 0);
  if (sumWeights <= 0) return Array(count).fill(0);

  // Keep the legacy allocator byte-for-byte in behaviour unless the user
  // explicitly enables heterogeneous battery limits.
  if (!Boolean(settings.individualBatteryPowerLimitsEnabled)) {
    const maxCharge = Math.max(0, asNumber(settings.maxChargePerBatteryW, 2300));
    const maxDischarge = Math.max(0, asNumber(settings.maxDischargePerBatteryW, 2400));
    let commands = weights.map(weight => totalCommandW * (weight / sumWeights));
    commands = commands.map(value => clamp(value, -maxCharge, maxDischarge));
    for (let pass = 0; pass < 4; pass += 1) {
      const actual = commands.reduce((a, b) => a + b, 0);
      const residual = totalCommandW - actual;
      if (Math.abs(residual) < 1) break;
      const eligible = commands
        .map((value, index) => ({ value, index }))
        .filter(item => weights[item.index] > 0)
        .filter(item => residual > 0 ? item.value < maxDischarge - 1 : item.value > -maxCharge + 1);
      if (!eligible.length) break;
      const share = residual / eligible.length;
      for (const item of eligible) commands[item.index] = clamp(commands[item.index] + share, -maxCharge, maxDischarge);
    }
    return commands.map(value => Math.round(value));
  }

  const charging = totalCommandW < 0;
  const requested = Math.abs(totalCommandW);
  const limits = Array.from({ length: count }, (_, index) => batteryPowerLimits(settings, index));
  const mins = limits.map(item => charging ? item.minCharge : item.minDischarge);
  const maxes = limits.map(item => charging ? item.maxCharge : item.maxDischarge);
  const allocation = weights.map((weight, index) => clamp(requested * (weight / sumWeights), 0, maxes[index]));

  const redistribute = () => {
    for (let pass = 0; pass < count * 3; pass += 1) {
      const actual = allocation.reduce((a, b) => a + b, 0);
      let residual = requested - actual;
      if (residual < 1) break;
      let eligible = allocation
        .map((value, index) => ({ value, index }))
        .filter(item => weights[item.index] > 0 && item.value > 0 && item.value < maxes[item.index] - 0.5);
      if (!eligible.length) {
        const candidate = allocation
          .map((value, index) => ({ value, index, weight: weights[index], min: mins[index], max: maxes[index] }))
          .filter(item => item.weight > 0 && item.value <= 0 && item.max > 0 && residual + 0.001 >= item.min)
          .sort((a, b) => b.weight - a.weight || a.min - b.min)[0];
        if (!candidate) break;
        const startValue = candidate.min > 0 ? candidate.min : Math.min(residual, candidate.max);
        if (startValue <= 0 || startValue > residual + 0.001) break;
        allocation[candidate.index] = Math.min(candidate.max, startValue);
        continue;
      }
      const eligibleWeight = eligible.reduce((sum, item) => sum + Math.max(0.001, weights[item.index]), 0);
      let changed = false;
      for (const item of eligible) {
        const share = residual * (Math.max(0.001, weights[item.index]) / eligibleWeight);
        const next = Math.min(maxes[item.index], allocation[item.index] + share);
        if (next > allocation[item.index] + 0.001) changed = true;
        allocation[item.index] = next;
      }
      if (!changed) break;
    }
  };

  redistribute();
  // Never round a small request up to a battery's hardware minimum. A command
  // below that minimum becomes 0 W; any remaining demand is then offered to
  // other batteries that can satisfy it safely.
  for (let index = 0; index < allocation.length; index += 1) {
    if (allocation[index] > 0 && allocation[index] + 0.001 < mins[index]) allocation[index] = 0;
  }
  redistribute();

  return allocation.map(value => Math.round(charging ? -value : value) || 0);
}

// Shared final hardware limits/rounding for full evaluation and feedback preflight.
function finalizeBatteryCommands(commands, settings) {
  const commandStepW = batteryCommandStep(settings);
  return commands.map((value, index) => {
    const rounded = roundBatteryCommand(value, settings);
    const limits = batteryPowerLimits(settings, index);
    if (rounded < 0) {
      const quantizedMaxCharge = Math.floor(limits.maxCharge / commandStepW) * commandStepW;
      const quantizedMinCharge = Math.ceil(limits.minCharge / commandStepW) * commandStepW;
      const magnitude = Math.min(Math.abs(rounded), quantizedMaxCharge);
      if (Boolean(settings.individualBatteryPowerLimitsEnabled) && magnitude > 0 && magnitude < quantizedMinCharge) return 0;
      return -magnitude;
    }
    const quantizedMaxDischarge = Math.floor(limits.maxDischarge / commandStepW) * commandStepW;
    const quantizedMinDischarge = Math.ceil(limits.minDischarge / commandStepW) * commandStepW;
    const magnitude = Math.min(rounded, quantizedMaxDischarge);
    if (Boolean(settings.individualBatteryPowerLimitsEnabled) && magnitude > 0 && magnitude < quantizedMinDischarge) return 0;
    return magnitude;
  });
}

function batteryChargeSources(totalCommandW, state) {
  const finalChargeW = Math.max(0, -totalCommandW);
  let gridChargeW = 0;
  let pvChargeW = 0;
  if (finalChargeW > 0) {
    // Classify the physical energy source from raw P1, not from the strategy
    // name or the EV-adjusted control target. Residual charging while a prior
    // command is being reduced can still draw from the grid in solar_capture.
    const availableSolarW = Math.max(0, -state.gridPowerW - state.lastTotalCommandW);
    pvChargeW = Math.min(finalChargeW, availableSolarW);
    gridChargeW = Math.max(0, finalChargeW - pvChargeW);
  }
  return { gridChargeW, pvChargeW };
}

function plannedChargeFeedback(state, settings, tariff, avgSoc, plannedTargetSoc, totalMaxCharge, observeChargeTarget = null) {
  // Fill the missing safety reserve over approximately ten minutes, with a
  // small floor. Allocation and Peak Guard retain their existing final caps.
  const recoveryTargetSoc = state.safetySocRecoveryActive
    ? clamp(settings.safetySoc, clamp(settings.minSoc, 0, 100), clamp(settings.maxSoc, settings.minSoc, 100)) : 0;
  let plannedChargeW = state.safetySocRecoveryActive
    ? Math.min(totalMaxCharge, Math.max(250,
      computeEffectiveCapacityKwh(state, settings) * Math.max(0, recoveryTargetSoc - avgSoc) / 100 * 6000))
    : (observeChargeTarget
      ? observeChargeTarget(() => computeChargePlanW(state, settings, tariff, avgSoc, plannedTargetSoc))
      : computeChargePlanW(state, settings, tariff, avgSoc, plannedTargetSoc));
  // The plan is a charging floor, not a ceiling for live PV capture. Keep
  // the P1 feedback path active at zero as well: resetting to the plan when
  // export stops would undo the previous correction and create export again.
  // A cloud or extra household load reduces capture through the same meter
  // feedback, down to the planned charge power (subject to Peak Guard).
  const meterChargeTargetW = feedbackDesiredW(state, settings, avgSoc);
  // Reconstruct the net surplus from P1 and the last applied battery command.
  // A separate, delayed inverter reading must not cap real measured export.
  const pvSurplusW = Math.max(0, -state.gridPowerW - state.lastTotalCommandW);
  if (!state.safetySocRecoveryActive && tariff.chargeStrategy?.mode === 'maximum' && plannedChargeW > 0) {
    plannedChargeW = Math.min(totalMaxCharge, plannedChargeW + pvSurplusW);
  }
  const allowedPlanW = state.safetySocRecoveryActive || state.plannedBatteryGridLimitW === null
    ? plannedChargeW
    : Math.min(plannedChargeW, Math.max(0, state.plannedBatteryGridLimitW) + pvSurplusW);
  const desired = Math.min(-allowedPlanW, meterChargeTargetW);
  const gridChargeAssistW = Math.max(0, -desired - pvSurplusW);
  return { desired, plannedChargeW, gridChargeAssistW };
}

// This only checks a previously established feedback strategy. The caller must
// invalidate its cached strategy on input/context/time changes. Peak Guard uses
// raw P1 and the predicted load, exactly as in the full evaluator.
function previewBatteryFeedback(state, settings, dischargeFloorSoc, chargeStrategy = null, observeChargeTarget = null) {
  // Use the same normalized engine state for planned charging. This preserves
  // 1.0.7 allocation semantics, including its treatment of runtime hold inputs.
  if (chargeStrategy) state = batteryControlState(state);
  if (chargeStrategy && settings.batteryNightPlan) chargeStrategy = { ...chargeStrategy,
    tariff: batteryNightTariff(chargeStrategy.tariff, state, settings, new Date(Date.now())) };
  if (chargeStrategy && settings.batteryChargeStrategyPlan) chargeStrategy = { ...chargeStrategy,
    tariff: strategyTariff(chargeStrategy.tariff, state, settings, Date.now()) };
  const limits = aggregateBatteryPowerLimits(settings);
  const maxCharge = Math.min(limits.maxCharge, Math.max(0, asNumber(settings.maxTotalChargeW, limits.maxCharge)));
  const maxDischarge = Math.min(limits.maxDischarge, Math.max(0, asNumber(settings.maxTotalDischargeW, limits.maxDischarge)));
  const charge = chargeStrategy ? plannedChargeFeedback(state, settings, chargeStrategy.tariff,
    computeAverageSoc(state, settings), chargeStrategy.planningChargeTargetSoc, maxCharge, observeChargeTarget) : null;
  const desired = clamp(charge ? charge.desired : feedbackDesiredW(state, settings), -maxCharge, maxDischarge);
  const ordinary = distributeCommand(desired, state, settings, { dischargeFloorSoc });
  const peak = applyPeakGuard(ordinary.reduce((sum, value) => sum + value, 0), state, settings, state.lastTotalCommandW);
  const commands = finalizeBatteryCommands(ordinary, settings);
  if (!charge) return { peakActive: peak.active, commands };
  const total = commands.reduce((sum, value) => sum + value, 0);
  const sources = batteryChargeSources(total, state);
  return { peakActive: peak.active, commands, plannedChargeW: Math.round(charge.plannedChargeW),
    gridChargeAssistW: Math.round(sources.gridChargeW), pvChargeW: Math.round(sources.pvChargeW) };
}

function feedbackDesiredW(state, settings, avgSoc = computeAverageSoc(state, settings)) {
  return state.lastTotalCommandW
    + gridControlErrorW(state.controlGridPowerW, settings, avgSoc) * controlGain(settings);
}

function prepareControlContext(inputState = {}, inputSettings = {}, nowInput = new Date()) {
  const settings = batterySettings(inputSettings);
  const now = nowInput instanceof Date ? nowInput : new Date(nowInput);
  const liveGridPowerW = asNumber(inputState.gridPowerW, 0);
  const state = {
    gridPowerW: liveGridPowerW,
    controlGridPowerW: asNumber(inputState.controlGridPowerW, liveGridPowerW),
    gridAverage5sW: asNumber(inputState.gridAverage5sW, liveGridPowerW),
    controlGridSource: String(inputState.controlGridSource || 'live'),
    plannedBatteryGridLimitW: optionalNumber(inputState.plannedBatteryGridLimitW),
    batteryDischargeBlockedByEv: Boolean(inputState.batteryDischargeBlockedByEv),
    pvPowerW: Math.max(0, asNumber(inputState.pvPowerW, 0)),
    forecastRemainingKwh: Math.max(0, asNumber(inputState.forecastRemainingKwh, 0)),
    forecastDailyMaxKwh: optionalNumber(inputState.forecastDailyMaxKwh),
    forecastTomorrowKwh: optionalNumber(inputState.forecastTomorrowKwh),
    batterySoc: Array.isArray(inputState.batterySoc) ? inputState.batterySoc : [],
    lastBatteryCommands: Array.isArray(inputState.lastBatteryCommands) ? inputState.lastBatteryCommands : [],
    lastTotalCommandW: asNumber(inputState.lastTotalCommandW, 0),
    pvDeltaW: asNumber(inputState.pvDeltaW, 0),
    sunChanceForecasts: inputState.sunChanceForecasts || {},
    planningForecastDay: String(inputState.planningForecastDay || 'today') === 'tomorrow' ? 'tomorrow' : 'today',
    planningDecisionSource: String(inputState.planningDecisionSource || ''),
    nightPlanningActive: Boolean(inputState.nightPlanningActive),
    chargeRestartState: inputState.chargeRestartState || null,
    targetSocOverride: optionalNumber(inputState.targetSocOverride),
    lowForecastSunnyOverrideActive: Boolean(inputState.lowForecastSunnyOverrideActive),
    peakGuardExtraLoadW: Math.max(0, asNumber(inputState.peakGuardExtraLoadW, 0)),
  };
  const forecastContext = getForecastPlanningContext(state, settings, now);
  const strategyForecastContext = getForecastStrategyContext(state, settings, now);
  const targetDetails = computeForecastTargetDetails(state, settings, now);
  const tariff = batteryNightTariff(findCurrentTariff(now, settings, state), state, settings, now);
  return {
    createdAt: now.getTime(),
    forecastContext,
    strategyForecastContext,
    targetDetails,
    tariff,
    tariffValidUntil: tariff?.nextAt ? tariff.nextAt.getTime() : 0,
  };
}

function batteryControlState(inputState) {
  const liveGridPowerW = asNumber(inputState.gridPowerW, 0);
  return {
    injectionActive: Boolean(inputState.injectionActive),
    injectionTargetW: Math.max(0,asNumber(inputState.injectionTargetW,0)),
    injectionStopSoc: Math.max(0,asNumber(inputState.injectionStopSoc,0)),
    gridPowerW: liveGridPowerW,
    controlGridPowerW: asNumber(inputState.controlGridPowerW, liveGridPowerW),
    gridAverage5sW: asNumber(inputState.gridAverage5sW, liveGridPowerW),
    controlGridSource: String(inputState.controlGridSource || 'live'),
    plannedBatteryGridLimitW: optionalNumber(inputState.plannedBatteryGridLimitW),
    batteryDischargeBlockedByEv: Boolean(inputState.batteryDischargeBlockedByEv),
    pvPowerW: Math.max(0, asNumber(inputState.pvPowerW, 0)),
    forecastRemainingKwh: Math.max(0, asNumber(inputState.forecastRemainingKwh, 0)),
    forecastDailyMaxKwh: optionalNumber(inputState.forecastDailyMaxKwh),
    forecastTomorrowKwh: optionalNumber(inputState.forecastTomorrowKwh),
    batterySoc: Array.isArray(inputState.batterySoc) ? inputState.batterySoc : [],
    lastTotalCommandW: asNumber(inputState.lastTotalCommandW, 0),
    pvDeltaW: asNumber(inputState.pvDeltaW, 0),
    sunChanceForecasts: inputState.sunChanceForecasts || {},
    planningForecastDay: String(inputState.planningForecastDay || 'today') === 'tomorrow' ? 'tomorrow' : 'today',
    planningDecisionSource: String(inputState.planningDecisionSource || ''),
    nightPlanningActive: Boolean(inputState.nightPlanningActive),
    chargeRestartState: inputState.chargeRestartState || null,
    targetSocOverride: optionalNumber(inputState.targetSocOverride),
    lowForecastSunnyOverrideActive: Boolean(inputState.lowForecastSunnyOverrideActive),
    peakGuardExtraLoadW: Math.max(0, asNumber(inputState.peakGuardExtraLoadW, 0)),
  };
}

function evaluate(inputState = {}, inputSettings = {}, nowInput = new Date(), preparedContext = null, observeChargeTarget = null) {
  const settings = batterySettings(inputSettings);
  const now = nowInput instanceof Date ? nowInput : new Date(nowInput);
  const state = batteryControlState(inputState);

  const avgSoc = computeAverageSoc(state, settings);
  if(state.injectionActive && state.injectionTargetW>0 && avgSoc!==null
    && avgSoc>Math.max(state.injectionStopSoc,Number(settings.safetySoc)||0,Number(settings.minSoc)||0)) {
    settings._injectionNetTargetW=-state.injectionTargetW;
    state.batteryDischargeBlockedByEv=false;
  } else state.injectionActive=false;
  // v0.3.57: forecast/target/tariff context can be prepared by the slow loop.
  // The fast battery path still uses the newest meter, SoC, PV and last-command
  // values, but avoids re-sorting tariffs and rebuilding forecast targets on
  // every meter-driven control pass.
  const contextUsable = preparedContext && typeof preparedContext === 'object'
    && (!Number(preparedContext.tariffValidUntil) || now.getTime() < Number(preparedContext.tariffValidUntil) + 1000);
  const forecastContext = contextUsable && preparedContext.forecastContext
    ? preparedContext.forecastContext
    : getForecastPlanningContext(state, settings, now);
  const strategyForecastContext = contextUsable && preparedContext.strategyForecastContext
    ? preparedContext.strategyForecastContext
    : getForecastStrategyContext(state, settings, now);
  const targetDetails = contextUsable && preparedContext.targetDetails
    ? preparedContext.targetDetails
    : computeForecastTargetDetails(state, settings, now);
  const chargeTarget = planningChargeTargetDetails(state, settings, targetDetails, now.getTime());
  const targetSoc = targetDetails.targetSoc;
  const plannedTargetSoc = chargeTarget.planningChargeTargetSoc;
  const baseTariff = contextUsable && preparedContext.tariff
    ? preparedContext.tariff
    : findCurrentTariff(now, settings, state);
  const tariff = strategyTariff(batteryNightTariff(baseTariff, state, settings, now), state, settings, now.getTime());
  state.chargeRestartState = updateChargeRestartState(inputState.chargeRestartState, state, settings, avgSoc, plannedTargetSoc);
  const safetyTargetSoc = clamp(settings.safetySoc, clamp(settings.minSoc, 0, 100), clamp(settings.maxSoc, settings.minSoc, 100));
  state.safetySocRecoveryActive = String(settings.forcedMode || 'auto') === 'auto'
    && avgSoc !== null && avgSoc < safetyTargetSoc;
  const baseMode = determineBaseMode(state, settings, tariff, avgSoc, plannedTargetSoc, strategyForecastContext);
  const dynamicImportAvoidanceActive = baseMode==='avoid_import'
    && String(settings.forcedMode||'auto')==='auto' && tariff.kind==='dynamic'
    && dynamicImportPolicy.enabled(settings,tariff.className);
  const lowForecastBatterySaveActive = baseMode === 'solar_capture'
    && lowForecastBatterySaveApplies(state, settings, tariff, strategyForecastContext)
    && !(isDynamicContract(settings) && settings.dynamicPriceDataReady === false);
  const highForecastBatterySaveActive = baseMode === 'solar_capture'
    && highForecastBatterySaveApplies(state, settings, tariff, strategyForecastContext)
    && !(isDynamicContract(settings) && settings.dynamicPriceDataReady === false);
  const count = normalizedBatteryCount(settings);
  const configuredBatteryLimits = aggregateBatteryPowerLimits(settings);
  const perBatteryTotalCharge = configuredBatteryLimits.maxCharge;
  const perBatteryTotalDischarge = configuredBatteryLimits.maxDischarge;
  const totalMaxCharge = Math.min(perBatteryTotalCharge, Math.max(0, asNumber(settings.maxTotalChargeW, perBatteryTotalCharge)));
  const totalMaxDischarge = Math.min(perBatteryTotalDischarge, Math.max(0, asNumber(settings.maxTotalDischargeW, perBatteryTotalDischarge)));
  const last = state.lastTotalCommandW;
  const responseGain = controlGain(settings);
  const gridErrorW = gridControlErrorW(state.controlGridPowerW, settings, avgSoc);
  const zeroBand = gridZeroBand(settings);

  let desired = 0;
  let plannedChargeW = 0;
  let gridChargeAssistW = 0;

  if (baseMode === 'solar_capture') {
    // Battery-save is enforced later PER battery. The normal controller still
    // calculates from the measured grid; batteries at/below the save floor are
    // simply not eligible to discharge unless Peak Guard really needs them.
    desired = feedbackDesiredW(state, settings, avgSoc);
  } else if (baseMode === 'injection' || baseMode === 'self_consumption' || baseMode === 'avoid_import') {
    // Target ~0 W grid import/export.
    desired = feedbackDesiredW(state, settings, avgSoc);
  } else if (baseMode === 'charge') {
    ({ desired, plannedChargeW, gridChargeAssistW } = plannedChargeFeedback(
      state, settings, tariff, avgSoc, plannedTargetSoc, totalMaxCharge, observeChargeTarget,
    ));
  } else if (baseMode === 'manual_charge') {
    // v0.3.80: a forced charge override means full available EMS charging
    // power. The configured group/per-battery limits and Peak Guard below are
    // still authoritative, so this can never bypass the installation limits.
    plannedChargeW = totalMaxCharge;
    desired = -plannedChargeW;
  } else if (baseMode === 'standby') {
    desired = 0;
  } else {
    desired = feedbackDesiredW(state, settings, avgSoc);
  }

  // Universal export-capture rule: in every ACTIVE operating mode a negative
  // grid meter is proof of real export. Never throw that energy away merely
  // because a price/save strategy would otherwise hold the battery. Stand-by
  // remains a true zero-output mode. Forced/planned charging may charge harder,
  // but never less than required to absorb the measured export.
  if (baseMode !== 'standby' && state.controlGridPowerW < zeroBand.min) {
    const exportCaptureTargetW = last + (gridErrorW * responseGain);
    desired = Math.min(desired, exportCaptureTargetW);
  }

  // Once full in an eligible night charge window, do not immediately spend
  // that energy on the house and then buy it back within the same window.
  // PV capture, safety recovery and the later Peak Guard override stay active.
  const nightWindow = tariff.batteryNight;
  const nightWindowEligible = nightWindow ? nightWindow.eligibleNow
    : (tariff?.kind === 'tou' ? Boolean(tariff.planningWindowEligibleNow)
      : tariff.className === 'cheap' && tariff?.planningWindowEligibleNow !== false)
      || !nightWindow && isDynamicContract(settings) && tariff.className === 'normal'
        && settings.dynamicNormalChargeEnabled && tariff.selectedChargeMinutes > 0;
  const normalNightWindow = nightWindow ? nightWindow.className === 'normal'
    : isDynamicContract(settings) && tariff.className === 'normal';
  const nightBand = normalNightWindow ? 'normal' : 'planned';
  const nightChargeHold = Boolean(!dynamicImportAvoidanceActive && baseMode!=='injection' && settings.nightHysteresisEnabled && state.nightPlanningActive
    && String(settings.forcedMode || 'auto') === 'auto' && nightWindowEligible
    && state.chargeRestartState?.[nightBand]?.reached && !state.safetySocRecoveryActive);
  if (nightChargeHold) desired = Math.min(0, desired);
  desired = clamp(desired, -totalMaxCharge, totalMaxDischarge);

  const minSoc = clamp(settings.minSoc, 0, 100);
  const safetySoc = clamp(settings.safetySoc, minSoc, clamp(settings.maxSoc, minSoc, 100));
  const saveFloor = Math.max(safetySoc, clamp(settings.batterySaveDischargeAboveSoc, 0, 100));
  // v0.3.11: a tariff can explicitly allow use of stored energy down to the
  // forecast target even while low-PV Battery Save is active. This lets e.g.
  // Dal consume only the reserve that planning says is not needed tomorrow.
  const lowForecastDischargeToTargetActive = lowForecastBatterySaveActive
    && Boolean(tariff?.lowForecastDischargeToTarget)
    && avgSoc !== null
    && avgSoc > targetSoc + 0.05;
  const highForecastDischargeToTargetActive = highForecastBatterySaveActive
    && Boolean(tariff.highForecastDischargeToTarget)
    && avgSoc !== null && avgSoc > targetSoc + 0.05;
  const forecastDischargeFloor = Math.max(safetySoc, targetSoc);
  // The PV-adjusted peak reserve is protected before/after expensive periods,
  // but becomes usable during the expensive price category itself. Remaining
  // PV is credited first, so this floor only protects the part that forecast PV
  // can no longer be expected to supply before the upcoming peak.
  const manualOverrideActive = String(settings.forcedMode || 'auto') !== 'auto';
  const peakReserveProtected = !manualOverrideActive
    && Boolean(targetDetails.peakReserve.active)
    && targetDetails.peakReserve.reserveShortfallAfterPvKwh > 0.001
    && tariff.className !== 'expensive'
    && !Boolean(tariff?.avoidGridImport) && !dynamicImportAvoidanceActive;
  const peakReserveDischargeFloor = peakReserveProtected
    ? Math.max(safetySoc, targetDetails.peakReserve.reserveTargetSoc)
    : safetySoc;
  const configuredSunChanceReserve = sunChance.reserve(state, settings, zonedParts(now, settings.timezone || 'UTC').dateKey, tariff);
  const sunChanceReserve = dynamicImportAvoidanceActive
    ? {...configuredSunChanceReserve,active:false,appliesToTariff:false,floorSoc:0,statusText:'Netimport vermijden'}
    : configuredSunChanceReserve;
  const strategyDischargeFloor = baseMode === 'solar_capture'
    ? (lowForecastDischargeToTargetActive ? forecastDischargeFloor
      : highForecastDischargeToTargetActive ? Math.max(forecastDischargeFloor, peakReserveDischargeFloor)
        : Math.max(saveFloor, peakReserveDischargeFloor))
    : peakReserveDischargeFloor;
  // While a normal-price grid charge is deliberately postponed, preserve the
  // estimated reserve only while saving is active for the current PV category.
  // Disabling saving must also release this implicit reserve. The
  // expensive tariff itself may spend that reserve; forced modes and Peak Guard
  // retain their existing precedence. This check is constant-time in P1.
  const deferralSavingApplies = !dynamicImportAvoidanceActive && tariff.className === 'normal'
    && (!isDynamicContract(settings) || lowForecastBatterySaveApplies(state,settings,tariff,strategyForecastContext)
      || highForecastBatterySaveApplies(state,settings,tariff,strategyForecastContext));
  const deferredReserveFloor = !dynamicImportAvoidanceActive && !manualOverrideActive && tariff.className === 'normal'
    && deferralSavingApplies
    && settings.dynamicChargeDeferral?.active && settings.dynamicChargeDeferral.deadlineAt > now.getTime()
    ? Math.max(safetySoc, settings.dynamicChargeDeferral.preloadTargetSoc) : safetySoc;
  const ordinaryDischargeFloor = dynamicImportAvoidanceActive ? safetySoc : baseMode==='injection' ? Math.max(safetySoc,state.injectionStopSoc)
    : Math.max(strategyDischargeFloor, manualOverrideActive ? 0 : sunChanceReserve.floorSoc, deferredReserveFloor);

  // First apply all per-battery limits to the ordinary strategy. Peak Guard is
  // then calculated from what those batteries can REALLY deliver. If the peak
  // still needs help, it may use batteries below the save floor down to minSoc.
  let efficiencyOptimization = {};
  const ordinaryCommands = distributeCommand(desired, state, settings, { dischargeFloorSoc: ordinaryDischargeFloor, diagnostics: efficiencyOptimization });
  const ordinaryTotalW = ordinaryCommands.reduce((sum, value) => sum + value, 0);
  const peak = count > 0
    ? applyPeakGuard(ordinaryTotalW, state, settings, last)
    : { commandW: 0, active: false, predictedGridW: null };

  let commands = ordinaryCommands;
  if (peak.active) {
    const peakDesired = clamp(peak.commandW, -totalMaxCharge, totalMaxDischarge);
    efficiencyOptimization = {};
    commands = distributeCommand(peakDesired, state, settings, { dischargeFloorSoc: minSoc, diagnostics: efficiencyOptimization });
  }

  // Some battery APIs (for example certain LUNA control paths) only accept
  // coarse power steps. Quantize the FINAL per-battery command so every other
  // safety, SoC and balancing decision has already been applied. The controller
  // feeds back the actually published rounded total on the next cycle.
  commands = finalizeBatteryCommands(commands, settings);
  const totalCommandW = commands.reduce((sum, value) => sum + value, 0);
  if (efficiencyOptimization.enabled) efficiencyOptimization.targetsW = commands.slice();

  let modeLabel = baseMode==='injection' ? 'Actieve injectie' : baseMode === 'solar_capture'
    ? (lowForecastDischargeToTargetActive || highForecastDischargeToTargetActive
      ? `Batterij sparen · ontladen tot forecast-doel ${targetSoc.toFixed(1)}%`
      : (lowForecastBatterySaveActive ? 'Batterij sparen · lage PV-voorspelling' : 'Batterij sparen'))
    : 'Zelfconsumptie';
  if (baseMode === 'charge') modeLabel = state.safetySocRecoveryActive
    ? `Netladen · herstel Safety SoC ${safetyTargetSoc.toFixed(1)}%` : 'Netladen';
  if (baseMode === 'charge' && !state.safetySocRecoveryActive && tariff.chargeStrategy?.mode === 'maximum') {
    const plan = tariff.chargeStrategy;
    modeLabel = plan.missingKwh > 0.000001 ? 'Laadstrategie · onvoldoende laadcapaciteit'
      : plan.reserveMissed ? 'Laadstrategie · 15 min reserve niet haalbaar'
      : plan.active ? 'Netladen · maximaal toegestaan' : 'Laadstrategie · netladen uitgesteld, PV-opvang actief';
  }
  if (baseMode === 'manual_charge') modeLabel = 'Handmatig laden';
  if (baseMode === 'avoid_import') modeLabel = 'Netimport vermijden';
  if (baseMode === 'standby') modeLabel = 'Stand-by';
  if (nightChargeHold && totalCommandW === 0 && !peak.active) modeLabel = 'Nachtplanning · laaddoel bereikt';

  const override = peak.active ? 'peak_shave' : null;
  const overrideLabel = peak.active ? `Peak shave ${Math.round(settings.peakLimitW)} W` : '';

  const finalChargeW = Math.max(0, -totalCommandW);
  const finalDischargeW = Math.max(0, totalCommandW);
  const { gridChargeW, pvChargeW } = batteryChargeSources(totalCommandW, state);

  const actionThresholdW = Math.max(25, Math.max(0, asNumber(settings.commandDeadbandW, 25)));
  let action = 'idle';
  let actionLabel = 'Rust';
  if (peak.active && finalDischargeW > 0) {
    action = 'peak_shave';
    actionLabel = `Afvlakken ${Math.round(finalDischargeW)} W`;
  } else if (gridChargeW > actionThresholdW && pvChargeW > actionThresholdW) {
    action = 'grid_and_pv_charge';
    actionLabel = `Netladen ${Math.round(gridChargeW)} W + Laden uit zon ${Math.round(pvChargeW)} W`;
  } else if (gridChargeW > actionThresholdW) {
    action = 'grid_charge';
    actionLabel = `Netladen ${Math.round(gridChargeW)} W`;
  } else if (pvChargeW > actionThresholdW) {
    action = 'pv_charge';
    actionLabel = `Laden uit zon ${Math.round(pvChargeW)} W`;
  } else if (finalDischargeW > actionThresholdW) {
    action = baseMode === 'avoid_import' ? 'avoid_grid_import' : 'discharge';
    actionLabel = baseMode === 'avoid_import'
      ? `Netimport vermijden ${Math.round(finalDischargeW)} W`
      : `Ontladen ${Math.round(finalDischargeW)} W`;
  }

  let nextEventLabel = tariff.nextLabel;
  let nextEventAt = tariff.nextAt;
  if (tariff.batteryNight?.nextAt > now.getTime() && (!nextEventAt || tariff.batteryNight.nextAt < nextEventAt.getTime())) {
    nextEventAt = new Date(tariff.batteryNight.nextAt);
    nextEventLabel = tariff.batteryNight.eligibleNow ? 'Einde batterijlaadvenster' : 'Batterijlaadvenster';
  }
  let nextEventText = '';
  if (nextEventAt && nextEventLabel) {
    nextEventText = `${nextEventLabel} over ${formatDuration(nextEventAt - now)}`;
  }

  let batteryPauseReason = state.batteryDischargeBlockedByEv ? 'Ontladen geblokkeerd tijdens EV-laden' : '';
  let batteryPauseCode = state.batteryDischargeBlockedByEv ? 'ev_discharge_block' : '';
  if (!state.batteryDischargeBlockedByEv && action === 'idle' && finalDischargeW <= actionThresholdW && desired > actionThresholdW) {
    const validSoc = validBatterySocValues(state, settings);
    const allAtFloor = validSoc.length > 0 && validSoc.every(value => value <= ordinaryDischargeFloor + 0.05);
    if (allAtFloor) {
      if (!manualOverrideActive && sunChanceReserve.active && sunChanceReserve.floorSoc >= strategyDischargeFloor) {
        batteryPauseCode = 'sun_chance_floor';
        batteryPauseReason = `Ontladen gepauzeerd · zonkansreserve ${ordinaryDischargeFloor.toFixed(1)}% bereikt`;
      } else if (peakReserveProtected && ordinaryDischargeFloor > safetySoc + 0.05) {
        batteryPauseCode = 'planning_floor';
        batteryPauseReason = `Ontladen gepauzeerd · beschermd planningsdoel ${ordinaryDischargeFloor.toFixed(1)}% bereikt`;
      } else if (ordinaryDischargeFloor > minSoc + 0.05) {
        batteryPauseCode = 'discharge_floor';
        batteryPauseReason = `Ontladen gepauzeerd · minimum ontlaad-SoC ${ordinaryDischargeFloor.toFixed(1)}% bereikt`;
      } else {
        batteryPauseCode = 'minimum_soc';
        batteryPauseReason = `Ontladen gepauzeerd · minimum SoC ${ordinaryDischargeFloor.toFixed(1)}% bereikt`;
      }
    }
  }

  const workingModeLabel = actionLabel === 'Rust' ? modeLabel : actionLabel;
  if (nightChargeHold && action === 'idle' && !peak.active && !state.batteryDischargeBlockedByEv) {
    batteryPauseCode = 'night_hysteresis';
    batteryPauseReason = 'Nachthysterese · batterij behouden binnen laadvenster';
  }
  const statusParts = [tariff.label || 'Geen tarief', workingModeLabel];
  if (isDynamicContract(settings) && tariff.className === 'normal'
    && !dynamicImportAvoidanceActive && deferralSavingApplies && settings.dynamicChargeDeferral?.active
    && settings.dynamicChargeDeferral.deadlineAt > now.getTime()
    && plannedTargetSoc < settings.dynamicChargeDeferral.originalTargetSoc - 0.5) {
    statusParts.push(`Netladen deels uitgesteld · reserve ${plannedTargetSoc.toFixed(1)}% voor goedkoper tarief`);
  }
  if (baseMode === 'charge' && tariff.chargeStrategy?.mode === 'maximum' && !state.safetySocRecoveryActive
    && (tariff.chargeStrategy.missingKwh > 0.000001 || tariff.chargeStrategy.reserveMissed || !tariff.chargeStrategy.active)
    && workingModeLabel !== modeLabel) statusParts.push(modeLabel);
  if (String(settings.forcedMode || 'auto') === 'auto' && tariff.chargeStrategy?.reason === 'standard_no_price_advantage') {
    statusParts.push('Laadstrategie · standaardspreiding: geen aantoonbaar prijsvoordeel voor centreren');
  }
  if (state.batteryDischargeBlockedByEv) statusParts.push(batteryPauseReason);
  if (nextEventText) statusParts.push(nextEventText);

  const capacityKwh = computeEffectiveCapacityKwh(state, settings);
  const saveFloorSoc = baseMode === 'solar_capture' ? ordinaryDischargeFloor : saveFloor;
  const energyToMinKwh = avgSoc === null ? null : Math.max(0, capacityKwh * ((avgSoc - minSoc) / 100));
  const energyToSaveFloorKwh = avgSoc === null ? null : Math.max(0, capacityKwh * ((avgSoc - saveFloorSoc) / 100));
  const energyToTargetKwh = avgSoc === null ? null : Math.max(0, capacityKwh * ((plannedTargetSoc - avgSoc) / 100));

  // Residual demand after PV: the power the battery would need to supply to hold
  // the grid around zero, based on the actual output setpoint used as feedback.
  const residualDemandW = Math.max(0, state.gridPowerW + last);
  const dischargeHoursToMin = energyToMinKwh !== null && residualDemandW > actionThresholdW
    ? energyToMinKwh / (residualDemandW / 1000)
    : null;
  const dischargeHoursToSaveFloor = energyToSaveFloorKwh !== null && residualDemandW > actionThresholdW
    ? energyToSaveFloorKwh / (residualDemandW / 1000)
    : null;
  const chargeReferenceW = plannedChargeW > actionThresholdW ? plannedChargeW : totalMaxCharge;
  const chargeHoursToTarget = energyToTargetKwh !== null && energyToTargetKwh > 0 && chargeReferenceW > actionThresholdW
    ? energyToTargetKwh / (chargeReferenceW / 1000)
    : 0;

  return {
    now: now.toISOString(),
    ...(tariff.chargeStrategy ? { chargeStrategy: tariff.chargeStrategy } : {}),
    sunChanceReserve,
    ordinaryDischargeFloorSoc: ordinaryDischargeFloor,
    ...(dynamicImportAvoidanceActive ? {dynamicImportAvoidanceActive:true} : {}),
    ...chargeTarget,
    chargeRestartState: state.chargeRestartState,
    nightChargeHold,
    safetySocRecoveryActive: state.safetySocRecoveryActive,
    batteryDischargeBlockedByEv: state.batteryDischargeBlockedByEv,
    injectionActive:baseMode==='injection',
    injectionTargetW:baseMode==='injection'?state.injectionTargetW:0,
    baseMode,
    modeLabel,
    action,
    actionLabel,
    workingModeLabel,
    override,
    overrideLabel,
    statusText: statusParts.join(' · '),
    nextEventLabel: nextEventLabel || '',
    nextEventAt: nextEventAt ? nextEventAt.getTime() : null,
    nextEventText,
    tariff,
    avgSoc: avgSoc === null ? null : Math.round(avgSoc * 10) / 10,
    targetSoc: Math.round(targetSoc * 10) / 10,
    forecastEnergyTargetSoc: Math.round(targetDetails.forecastTargetSoc * 10) / 10,
    targetOverridden: Boolean(targetDetails.targetOverridden),
    peakReserveTargetSoc: Math.round(targetDetails.peakReserve.reserveTargetSoc * 10) / 10,
    peakReserveConfiguredTargetSoc: Math.round(targetDetails.peakReserve.configuredReserveTargetSoc * 10) / 10,
    selectedMonthsMinSoc: Math.round(targetDetails.peakReserve.selectedMonthsMinSoc * 10) / 10,
    peakReserveKwh: Math.round(targetDetails.peakReserve.reserveKwh * 100) / 100,
    peakReservePercent: Math.round(targetDetails.peakReserve.reservePercent * 10) / 10,
    peakReserveStrategy: targetDetails.peakReserve.strategy,
    peakReserveStrategyKwh: Math.round(targetDetails.peakReserve.strategyReserveKwh * 100) / 100,
    peakReserveStrategyPercent: Math.round(targetDetails.peakReserve.strategyReservePercent * 10) / 10,
    sunnyMonthsMinSocEnabled: Boolean(targetDetails.peakReserve.sunnyMonthsMinSocEnabled),
    sunnyMonthsMinSoc: Math.round(targetDetails.peakReserve.sunnyMonthsMinSoc * 10) / 10,
    sunnyMonthsMinSocActive: Boolean(targetDetails.peakReserve.sunnyMonthsMinSocActive),
    peakReserveNightEnabled: Boolean(targetDetails.peakReserve.nightMinimumsEnabled),
    peakReserveNightActive: Boolean(targetDetails.peakReserve.nightReservePhase),
    peakReserveNightTargetSoc: Math.round(targetDetails.peakReserve.nightReserveTargetSoc * 10) / 10,
    peakReserveNightCombinedGapKwh: Math.round(targetDetails.peakReserve.nightCombinedGapKwh * 100) / 100,
    peakReservePvCreditKwh: Math.round(targetDetails.peakReserve.pvCreditKwh * 100) / 100,
    peakReserveShortfallAfterPvKwh: Math.round(targetDetails.peakReserve.reserveShortfallAfterPvKwh * 100) / 100,
    peakReservePvFullyCovers: Boolean(targetDetails.peakReserve.pvFullyCoversReserve),
    peakReserveActive: Boolean(targetDetails.peakReserve.active),
    peakReserveMonth: targetDetails.peakReserve.month,
    peakReserveSeason: targetDetails.peakReserve.season,
    peakReserveInactiveReason: targetDetails.peakReserve.inactiveReason,
    peakReserveProtected,
    forecastEnergyGapKwh: targetDetails.gapKwh === null ? null : Math.round(targetDetails.gapKwh * 100) / 100,
    safetySoc: Math.round(safetySoc * 10) / 10,
    forecastPlanningDay: forecastContext.day,
    forecastPlanningKwh: forecastContext.forecastKwh === null ? null : Math.round(forecastContext.forecastKwh * 100) / 100,
    forecastTomorrowKwh: forecastContext.tomorrowForecastKwh === null ? null : Math.round(forecastContext.tomorrowForecastKwh * 100) / 100,
    plannedChargeW: Math.round(plannedChargeW),
    gridChargeAssistW: Math.round(gridChargeW),
    pvChargeW: Math.round(pvChargeW),
    totalCommandW,
    commands,
    efficiencyOptimization: efficiencyOptimization.enabled ? efficiencyOptimization : null,
    predictedGridW: peak.predictedGridW === null ? null : Math.round(state.batteryDischargeBlockedByEv
      ? state.gridPowerW + state.peakGuardExtraLoadW + last - totalCommandW : peak.predictedGridW),
    batterySaveFloorSoc: Math.round(saveFloorSoc * 10) / 10,
    lowForecastBatterySaveActive,
    lowForecastDischargeToTargetActive,
    highForecastBatterySaveActive,
    highForecastDischargeToTargetActive,
    lowForecastSelfConsumptionMinKwh: Math.max(0, asNumber(settings.lowForecastSelfConsumptionMinKwh, 5)),
    lowForecastReferenceDay: strategyForecastContext.day,
    lowForecastReferenceKwh: strategyForecastContext.forecastKwh === null ? null : Math.round(strategyForecastContext.forecastKwh * 100) / 100,
    lowForecastReferenceSource: strategyForecastContext.source,
    lowForecastSunnyOverrideActive: Boolean(state.lowForecastSunnyOverrideActive) && strategyForecastContext.day === 'today',
    forecastDailyMaxKwh: state.forecastDailyMaxKwh === null ? null : Math.round(state.forecastDailyMaxKwh * 100) / 100,
    effectiveCapacityKwh: Math.round(capacityKwh * 100) / 100,
    validBatteryCount: validBatterySocValues(state, settings).length,
    energyToMinKwh: energyToMinKwh === null ? null : Math.round(energyToMinKwh * 100) / 100,
    energyToSaveFloorKwh: energyToSaveFloorKwh === null ? null : Math.round(energyToSaveFloorKwh * 100) / 100,
    energyToTargetKwh: energyToTargetKwh === null ? null : Math.round(energyToTargetKwh * 100) / 100,
    residualDemandW: Math.round(residualDemandW),
    dischargeHoursToMin: dischargeHoursToMin === null ? null : Math.round(dischargeHoursToMin * 100) / 100,
    dischargeHoursToSaveFloor: dischargeHoursToSaveFloor === null ? null : Math.round(dischargeHoursToSaveFloor * 100) / 100,
    chargeHoursToTarget: Math.round(chargeHoursToTarget * 100) / 100,
    dischargeTimeToMinText: dischargeHoursToMin === null ? '' : formatHours(dischargeHoursToMin),
    dischargeTimeToSaveFloorText: dischargeHoursToSaveFloor === null ? '' : formatHours(dischargeHoursToSaveFloor),
    chargeTimeToTargetText: energyToTargetKwh !== null && energyToTargetKwh > 0 ? formatHours(chargeHoursToTarget) : 'doel bereikt',
    responseGain: Math.round(responseGain * 100) / 100,
    pvDeltaW: Math.round(state.pvDeltaW),
    liveGridPowerW: Math.round(state.gridPowerW),
    controlGridPowerW: Math.round(state.controlGridPowerW),
    gridAverage5sW: Math.round(state.gridAverage5sW),
    controlGridSource: state.controlGridSource,
    gridControlErrorW: Math.round(gridErrorW),
    gridZeroMinW: zeroBand.min,
    gridZeroMaxW: zeroBand.max,
    batteryCommandStepW: batteryCommandStep(settings),
    batteryPauseReason,
    batteryPauseCode,
    batteryDischargeFloorSoc: Math.round(ordinaryDischargeFloor * 10) / 10,
    peakGuardExtraLoadW: Math.round(state.peakGuardExtraLoadW),
  };
}

module.exports = {
  batteryPowerLimits,
  DEFAULTS,
  evaluate,
  prepareControlContext,
  previewBatteryFeedback,
  findCurrentTariff,
  computeForecastTargetSoc,
  computeForecastTargetDetails,
  getForecastPlanningContext,
  getForecastStrategyContext,
  distributeCommand,
  batteryCapacityKwh,
  configuredBatteryCapacityKwh,
  computeAverageSoc,
  computeEffectiveCapacityKwh,
  roundBatteryCommand,
  parseTime,
  inWindow,
  inferDynamicInterval,
  isDynamicContract,
  tariffClassLabel,
  buildSocPlan,
  getBatteryNightPlanningInputs,
  prepareDynamicChargeDeferral,
  batteryNightTariff,
  prepareChargeStrategy,
};
