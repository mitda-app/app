// app.json holds the whole config; this adds what depends on the build's environment.
// Android push in store builds needs Firebase's google-services.json (docs/LAUNCH.md §5 "Android push"):
// the path in GOOGLE_SERVICES_JSON, else the file beside this one. Without either the build works as before, without push.
// Updates come from our own server (docs/tech/RELEASE.md §3) on the channel in UPDATE_CHANNEL; BUILD_NUMBER is set by the
// release workflows. Both URL and channel are part of the native fingerprint: scripts/publish-update.mjs sets them the same way.
/* global __dirname */
const { existsSync } = require('node:fs');
const { join } = require('node:path');

module.exports = ({ config }) => {
  const file = process.env.GOOGLE_SERVICES_JSON || (existsSync(join(__dirname, 'google-services.json')) ? './google-services.json' : undefined);
  // Store builds only: a dev client and the web need no Firebase, and must not be told off on every start.
  if (!file && process.env.UPDATE_CHANNEL === 'production') console.warn('\n!!! No google-services.json: this Android build gets NO push. docs/LAUNCH.md §5 "Android push"\n');
  const site = process.env.EXPO_PUBLIC_CONVEX_SITE_URL;
  const build = process.env.BUILD_NUMBER;
  return {
    ...config,
    // No site URL (a local dev build): no update server, the build runs only its own bundle.
    ...(site && { updates: { ...config.updates, url: `${site}/updates`, requestHeaders: { 'expo-channel-name': process.env.UPDATE_CHANNEL || 'production' } } }),
    ios: { ...config.ios, ...(build && { buildNumber: build }) },
    android: { ...config.android, ...(file && { googleServicesFile: file }), ...(build && { versionCode: Number(build) }) },
  };
};
