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

module.exports = config;
