(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.HomeFluxInjectionSettings = api;
})(typeof globalThis === 'undefined' ? this : globalThis, function () {
  'use strict';
  const KEY = 'injectionSettings';
  const defaults = Object.freeze({ version: 1, lookAheadHours: 8 });

  function normalize(value) {
    const record = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    const hours = typeof record.lookAheadHours === 'number' ? record.lookAheadHours : NaN;
    return {
      ...record, version: record.version ?? defaults.version,
      lookAheadHours: Number.isInteger(hours) && hours >= 1 && hours <= 24 ? hours : defaults.lookAheadHours,
    };
  }

  function get(app) {
    return app.configurationCache?.injection || defaults;
  }

  function load(app, raw = app.homey.settings.get(KEY)) {
    const next = normalize(raw);
    if (!app.configurationCache) app.configurationCache = { legacy: app.settingsCache || null };
    if (JSON.stringify(get(app)) === JSON.stringify(next)) return false;
    app.configurationCache.injection = Object.freeze(next);
    return true;
  }

  return { KEY, defaults, normalize, get, load };
});
