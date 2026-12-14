const { getSentryExpoConfig } = require('@sentry/react-native/metro');

// Expo's config plus debug ids in the bundles, so GlitchTip can match source maps (docs/tech/ERRORS.md).
const config = getSentryExpoConfig(__dirname);

// With a warm cache Metro reads every module's cache file at once, with no limit, and
// Windows gives a process about 8k file handles: the dev server died with EMFILE.
const MAX_READS = 256;
let reading = 0;
const waiting = [];
for (const store of config.cacheStores) {
  const get = store.get.bind(store);
  store.get = async (key) => {
    if (reading >= MAX_READS) await new Promise((go) => waiting.push(go));
    else reading++;
    try {
      return await get(key);
    } finally {
      // Hand the slot straight to the next waiter, so the count never passes the limit.
      if (waiting.length) waiting.shift()();
      else reading--;
    }
  };
}

// A server-rendered page in dev evaluates the whole app bundle again with its source map, and Node (22.19) never
// lets go of a parsed map, about 215 MB a page: the dev server ran out of memory after ten pages. Expo names the
// map (a temp file, require-utils-<pid>-...) in the bundle's last line, so that line is cut before Node compiles it.
// The price: a server-render stack trace points into the bundle.
const { Module } = require('node:module');
const compile = Module.prototype._compile;
Module.prototype._compile = function (code, ...rest) {
  const at = code.lastIndexOf('\n//# sourceMappingURL=');
  return compile.call(this, at > 0 && code.includes('require-utils-', at) ? code.slice(0, at) : code, ...rest);
};

module.exports = config;
