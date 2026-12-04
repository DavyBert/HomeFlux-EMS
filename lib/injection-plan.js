'use strict';

const { prepareEvPriceCurve } = require('./ev-deadline-planner');
const { localParts } = require('./homey-energy');
const { batteryCapacityKwh, batteryPowerLimits, computeAverageSoc } = require('./ems-engine');
const economics = require('./injection-economics');
const HOUR = 3600000;
const EPS = 1e-6;

function available(app, settings, targetW) {
  const count = app.getBatteryCount(settings);
  const floor = Math.max(Number(settings.injectionStopSoc), Number(settings.safetySoc) || 0, Number(settings.minSoc) || 0);
  let capacity = 0, energy = 0, watts = 0;
  const batteries = [];
  const socs = app.state.batterySoc.slice(0, count);
  for (let index = 0; index < count; index++) {
    const soc = socs[index];
    if (soc == null || !Number.isFinite(Number(soc)) || soc < 0 || soc > 100) return { energy: 0, powerW: 0, socs };
    const kwh = batteryCapacityKwh(settings, index);
    capacity += kwh;
    if (soc <= floor) continue;
    const usable = kwh * (soc - floor) / 100;
    const maxW = batteryPowerLimits(settings, index).maxDischarge;
    energy += usable;
    watts += maxW;
    batteries.push({ kwh: usable, maxW });
  }
  // The actual injector also stops on the capacity-weighted group SoC.
  energy = Math.max(0, Math.min(energy, capacity * (computeAverageSoc(app.state, settings) - floor) / 100));
  watts = Math.min(watts, Math.max(0, Number(settings.maxTotalDischargeW ?? watts)));
  // Estimate demand with the same signed-command correction used for battery
  // charge planning. It estimates headroom only, never delivered energy.
  const baseline = Number(app.state.gridPowerW) + (Number(app.state.lastTotalCommandW) || 0);
  const powerW = Math.max(0, Math.floor(Math.min(targetW, watts - Math.max(0, baseline || 0))));
  return { energy, powerW, socs, batteries, houseW: Math.max(0, baseline || 0) };
}

function prepare(r, selection, timezone) {
  const minutes = Number(selection.analysis?.intervalMinutes);
  const previous = r.priceIndex;
  if (previous?.source === selection.source && previous.sourceRows === selection.slots
    && previous.minutes === minutes && previous.timezone === timezone) return previous;
  const curve = prepareEvPriceCurve(selection.slots, timezone, minutes);
  const same = previous?.fingerprint === curve.fingerprint && previous.timezone === timezone;
  if (!same) r.priceRankBuilds = (r.priceRankBuilds || 0) + 1;
  const ranked = same ? previous.ranked : curve.intervals.slice().sort((a, b) => b.price - a.price || a.startAt - b.startAt);
  return r.priceIndex = { ranked, minutes, timezone, source: selection.source,
    sourceRows: selection.slots, intervals: same ? previous.intervals : curve.intervals, fingerprint: curve.fingerprint };
}

// The normal live price gates can use the same validated intervals during
// planned export, without scanning the day on every P1 receipt.
function currentPrice(index, selection, now) {
  if (!index || index.sourceRows !== selection.slots || index.source !== selection.source) return undefined;
  const rows = index.intervals;
  let low = 0, high = rows.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (rows[middle].endAt <= now) low = middle + 1;
    else high = middle;
  }
  return rows[low]?.startAt <= now ? rows[low].price : null;
}

function observe(r, app, now) {
  const session = r.runningBlock;
  if (!session?.outputLive) return;
  const at = Number(app.inputUpdatedAt?.grid);
  const watts = Number(app.state.gridPowerW);
  if (!Number.isFinite(watts) || !(at > session.at && at <= now)) return;
  const end = Math.min(at, session.endAt);
  const elapsed = Math.max(0, end - session.at);
  // Only measured P1 export above the pre-injection export baseline may
  // consume the estimate. Never turn an old sample or a command into energy.
  if (elapsed > 0 && at - session.at <= 30000) {
    const pvIncrease = Math.max(0, (Number(app.state.pvPowerW) || 0) - session.baselinePvW);
    const exported = Math.max(0, -watts - session.baselineExportW - pvIncrease);
    const energy = exported * elapsed / (1000 * HOUR);
    session.window.exported += energy;
    session.window.used.set(session.startAt, (session.window.used.get(session.startAt) || 0) + energy);
  }
  session.at = at;
}

function updateEnergy(window, input) {
  const previous = window.socs;
  const changed = !previous || previous.length !== input.socs.length
    || previous.some((value, i) => value !== input.socs[i]);
  if (changed) {
    const estimate = previous
      ? Math.max(0, window.energy - (window.exported - window.anchorExported)) : input.energy;
    // A lower SoC and meter records can describe the same discharge. Use
    // the tighter estimate instead of subtracting the same energy twice.
    const realIncrease = previous && input.socs.some((value, i) => Number(value) > Number(previous[i]))
      && input.energy > window.observedEnergy + EPS;
    window.energy = realIncrease ? input.energy : Math.min(input.energy, estimate);
    window.observedEnergy = input.energy;
    window.anchorExported = window.exported;
    window.socs = input.socs;
  }
  return { changed, energy: Math.max(0, Math.min(input.energy,
    window.energy - (window.exported - window.anchorExported))) };
}

function build(r, app, settings, selection, now, hours, targetW, canAnchor) {
  const timezone = app.homey?.clock?.getTimezone?.() || settings.timezone || 'UTC';
  const index = prepare(r, selection, timezone);
  let window = r.saleWindow;
  if (window && now >= window.endAt && r.runningBlock) return;
  if (window && window.hours !== hours) {
    window.hours = hours;
    window.endAt = window.startAt + hours * HOUR;
  }
  if (!window || now >= window.endAt) {
    if (!canAnchor || targetW <= 0) return;
    window = { hours, startAt: now, endAt: now + hours * HOUR, exported: 0, used: new Map() };
    r.saleWindow = window;
  }

  const input = available(app, settings, targetW);
  const budget = updateEnergy(window, input);
  const key = [index, targetW, settings.injectionMinimumPrice, settings.injectionExportCost,
    settings.injectionPriceDifferenceEnabled, settings.injectionMinimumPriceDifference,
    settings.injectionSolarOverrideEnabled, settings.injectionMinimumSolarSharePercent,
    settings.injectionStopSoc, settings.safetySoc, settings.minSoc];
  const old = window.plan;
  if (old && !budget.changed && key.every((value, i) => value === old.key[i])
    && (input.powerW === old.powerW || targetW === old.key[1] && Math.abs(input.powerW - old.powerW) < 100
      && input.powerW > 0 && old.powerW > 0)) return;

  let remaining = budget.energy;
  const slots = [];
  const economicsByDate = new Map();
  const solarShare = settings.injectionPriceDifferenceEnabled && settings.injectionSolarOverrideEnabled
    ? economics.solarShare(app, settings, now) : null;
  const solarAllowed = solarShare !== null
    && solarShare - Number(settings.injectionMinimumSolarSharePercent ?? economics.defaults.injectionMinimumSolarSharePercent) > 1e-9;
  for (const row of index.ranked) {
    if (remaining <= EPS || input.powerW <= 0) break;
    const startAt = Math.max(now, row.startAt);
    const endAt = Math.min(window.endAt, row.endAt);
    if (endAt <= startAt || row.price < Number(settings.injectionMinimumPrice)) continue;
    const price = row.price - Number(settings.injectionExportCost ?? 0);
    if (settings.injectionPriceDifferenceEnabled) {
      const day = localParts(new Date(startAt), timezone).dateKey;
      let condition = economicsByDate.get(day);
      if (!economicsByDate.has(day)) {
        condition = economics.lowestImportToday(app, settings, startAt, selection);
        economicsByDate.set(day, condition);
      }
      const margin = Number(settings.injectionMinimumPriceDifference ?? economics.defaults.injectionMinimumPriceDifference);
      if (!solarAllowed && (condition === null || price - condition - margin <= 1e-9)) continue;
    }
    const used = window.used.get(row.startAt) || 0;
    const duration = (endAt - startAt) / HOUR;
    const grossKwh = input.batteries.reduce((sum, battery) =>
      sum + Math.min(battery.kwh, battery.maxW * duration / 1000), 0);
    // A unit close to its floor cannot maintain its nominal output for the
    // whole block, even when the other units still have energy available.
    const blockW = Math.min(input.powerW, Math.floor(1000 * grossKwh / duration - input.houseW + EPS));
    if (blockW < 1) continue;
    const deliverable = blockW * duration / 1000;
    const kwh = Math.min(remaining, deliverable);
    if (kwh <= EPS) continue;
    slots.push({ startAt, endAt: Math.min(endAt, startAt + kwh * 1000 * HOUR / blockW),
      price, key: row.startAt, kwh, maxKwh: used + kwh, powerW: blockW });
    remaining -= kwh;
  }
  slots.sort((a, b) => a.startAt - b.startAt);
  for (let i = 0; i < slots.length; i++) {
    const current = slots[i];
    current.reserveKwh = 0;
    for (let j = i + 1; j < slots.length; j++) {
      if (slots[j].price > current.price) current.reserveKwh += slots[j].kwh;
    }
  }
  r.planBuilds = (r.planBuilds || 0) + 1;
  window.plan = { key, slots, powerW: input.powerW, energyKwh: budget.energy, plannedKwh: budget.energy - remaining };
}

function upcoming(r, now) {
  const slots = r?.saleWindow?.plan?.slots;
  if (!slots?.length) return null;
  let low = 0, high = slots.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    const slot = slots[middle];
    if (slot.endAt <= now || slot.maxKwh - (r.saleWindow.used.get(slot.key) || 0) <= EPS) low = middle + 1;
    else high = middle;
  }
  return slots[low] || null;
}

function hasUnreservedEnergy(r, app, settings, slot) {
  if (slot.reserveKwh <= EPS) return true;
  const window = r.saleWindow;
  if (window.energy - (window.exported - window.anchorExported) - slot.reserveKwh <= EPS) return false;
  // A new physical SoC can arrive before the next slow evaluation. Prevent
  // a stale earlier slot from consuming the energy reserved for a better slot.
  const currentSoc = app.state.batterySoc;
  const unchanged = window.socs.every((value, i) => value === currentSoc[i]);
  return unchanged || available(app, settings, slot.powerW).energy - slot.reserveKwh > EPS;
}

module.exports = { build, currentPrice, observe, upcoming, hasUnreservedEnergy };
