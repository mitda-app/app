// app.json holds the whole config; this adds the one thing that depends on a file the repo may not have.
// Android push in store builds needs Firebase's google-services.json (docs/LAUNCH.md §5 "Android push"):
// the EAS file variable GOOGLE_SERVICES_JSON, else the file beside this one. Without either the build works as before, without push.
/* global __dirname */
const { existsSync } = require('node:fs');
const { join } = require('node:path');

module.exports = ({ config }) => {
  const file = process.env.GOOGLE_SERVICES_JSON || (existsSync(join(__dirname, 'google-services.json')) ? './google-services.json' : undefined);
  if (!file) {
    // Store builds only: a dev client and the web need no Firebase, and must not be told off on every start.
    if (process.env.EAS_BUILD_PROFILE === 'production') console.warn('\n!!! No google-services.json: this Android build gets NO push. docs/LAUNCH.md §5 "Android push"\n');
    return config;
  }
  return { ...config, android: { ...config.android, googleServicesFile: file } };
};
