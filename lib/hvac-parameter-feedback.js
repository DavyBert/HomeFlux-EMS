'use strict';
// Execution receipts only. Feedback never schedules an evaluation.
const {MAX_RETRIES} = require('./hvac-feedback');
const finite = value => value !== null && value !== undefined && value !== ''
  && Number.isFinite(Number(value));
// Setpoint and mode are event-driven settings, not expiring power samples.
function reported(app, index, field, now = Date.now()) {
  const input = app.getHvacInputSnapshot(index);
  const at = Number(input?.updatedAt?.[field]) || 0;
  const value = field === 'setpoint' ? input?.setpointC : input?.mode;
  const valid = field === 'setpoint' ? finite(value) && Number(value) >= 5 && Number(value) <= 99
    : ['off', 'standby', 'heat', 'cool', 'auto', 'dry', 'fan'].includes(value);
  return {value, at, valid: Boolean(input?.seen?.[field] && valid
    && at > 0 && at <= now)};
}
function matches(field, actual, desired) {
  return field === 'setpoint' ? Math.abs(Number(actual) - Number(desired)) < 0.1
    : actual === desired;
}
function receive(app, index, field) {
  const receipt = app.hvacParameterRequests?.[index]?.[field];
  if (!receipt) return;
  const feedback = reported(app, index, field);
  if (feedback.valid && feedback.at >= receipt.at && matches(field, feedback.value, receipt.value))
    receipt.confirmed = true;
}
function ready(app, index, field, desired, settings, now) {
  const feedback = reported(app, index, field, now);
  if (!feedback.valid || matches(field, feedback.value, desired)) return false;
  const receipt = app.hvacParameterRequests?.[index]?.[field];
  if (!receipt || !matches(field, receipt.value, desired) || receipt.confirmed) return true;
  const interval = 10000 + Math.max(1, Number(settings.hvacControlIntervalMinutes) || 5) * 60000;
  return feedback.at > receipt.at && now >= receipt.at + interval
    && receipt.retries < MAX_RETRIES;
}
function prepare(app, index, decision) {
  delete decision.hvacRepeatSetpoint;
  delete decision.hvacRepeatMode;
  delete decision.hvacParameterCorrectionSent;
  if (decision.waiting || decision.powerCommand === false) return;
  const last = index ? app.getExtraHvac(index) : app;
  const priorSetpoint = index ? last.lastPublishedSetpoint : last.lastPublishedHvacSetpoint;
  const priorMode = index ? last.lastPublishedMode : last.lastPublishedHvacMode;
  const stableDemand = decision.permanent && decision.reason === 'HVAC-doel ongewijzigd'
    && decision.hvacBypassInterval && finite(decision.desiredSetpointC);
  const legacyDemand = !decision.permanent && decision.boostActive
    && ['pv','battery'].includes(decision.energySource)
    && finite(decision.roomTemperatureC)
    && (decision.boostMode === 'cool'
      ? decision.roomTemperatureC > decision.coolingTargetC
      : decision.boostMode === 'heat' && decision.roomTemperatureC < decision.heatingTargetC);
  const target = finite(decision.setpointCommand) ? decision.setpointCommand
    : stableDemand ? decision.desiredSetpointC : legacyDemand ? priorSetpoint : null;
  const mode = decision.modeCommand || (stableDemand ? decision.direction
    : legacyDemand ? decision.boostMode : null);
  // Reuse the decision snapshot on the ordinary, already-correct path.
  if ((!finite(target) || matches('setpoint', decision.currentSetpointC, target))
    && (!mode || decision.currentMode === mode)) return;
  const settings = app.getHvacInstanceSettings(index);
  const now = Date.now();
  const intervalReady = require('./hvac-permanent').controlIntervalReady(app,index,settings,now);
  if (!intervalReady) return;
  if (settings.hvacAllowSetpointControl && finite(target)
    && matches('setpoint', priorSetpoint, target)
    && ready(app,index,'setpoint',target,settings,now)) {
    decision.setpointCommand = Number(target);
    decision.hvacRepeatSetpoint = true;
  }
  if (settings.hvacAllowModeControl && ['heat','cool'].includes(mode)
    && priorMode === mode && ready(app,index,'mode',mode,settings,now)) {
    decision.modeCommand = mode;
    decision.hvacRepeatMode = true;
  }
}
function sent(app, index, field, value, at, decision) {
  const requests = (app.hvacParameterRequests ||= [])[index] ||= {};
  const old = requests[field];
  const retry = old && !old.confirmed && matches(field, old.value, value);
  requests[field] = {value, at, confirmed:false, retries:retry ? old.retries + 1 : 0};
  receive(app,index,field);
  if (field === 'setpoint' ? decision.hvacRepeatSetpoint : decision.hvacRepeatMode)
    decision.hvacParameterCorrectionSent = true;
}
module.exports = {prepare, sent, receive};
