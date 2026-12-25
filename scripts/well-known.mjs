// Writes the universal-link / App Link verification files that https://mitda.de must serve.
// Run before `expo export`: APPLE_TEAM_ID=… ANDROID_CERT_SHA256=… node scripts/well-known.mjs [outDir]
// Both values are public identifiers, not secrets. Serve the Apple file as application/json (no extension).
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const APPLE_TEAM_ID = process.env.APPLE_TEAM_ID || 'BBXW459564';
const ANDROID_CERT_SHA256 = process.env.ANDROID_CERT_SHA256;
const ID = 'de.mitda.app';
const PATHS = ['/v/*', '/a/*', '/e/*', '/p/*', '/auth/*', '/invite/*', '/l/*', '/r/*', '/c/*', '/giveaway/*', '/lists', '/lists/*', '/by/*', '/listen', '/listen/*', '/von/*', '/@*'];
// /listen and /von: renamed 2026-12-14 (app.json "redirects"); links already out there still open the app.
const dir = join(process.argv[2] ?? 'public', '.well-known');
mkdirSync(dir, { recursive: true });

if (APPLE_TEAM_ID) {
  const details = [{ appIDs: [`${APPLE_TEAM_ID}.${ID}`], components: PATHS.map((p) => ({ '/': p })) }];
  writeFileSync(join(dir, 'apple-app-site-association'), JSON.stringify({ applinks: { details } }, null, 2));
} else console.warn('APPLE_TEAM_ID not set: skipped apple-app-site-association');

if (ANDROID_CERT_SHA256) {
  // One or more fingerprints, comma-separated (Play's app signing key; add the build service's key for builds installed outside Play).
  const prints = ANDROID_CERT_SHA256.split(',').map((p) => p.trim().toUpperCase());
  const bad = prints.find((p) => !/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(p));
  if (bad !== undefined) {
    // A wrong value would be served and Android would silently refuse it: stop the build instead.
    console.error(`ANDROID_CERT_SHA256: "${bad}" is not a SHA-256 fingerprint (32 hex pairs with colons, e.g. 14:6D:E9:…). See docs/LAUNCH.md §5 "Android app links".`);
    process.exit(1);
  }
  const target = { namespace: 'android_app', package_name: ID, sha256_cert_fingerprints: prints };
  writeFileSync(join(dir, 'assetlinks.json'), JSON.stringify([{ relation: ['delegate_permission/common.handle_all_urls'], target }], null, 2));
} else {
  // Not fatal: the web app must deploy before the store key exists. The web server repeats this at every start.
  console.error(
    [
      '',
      '!!! ANDROID_CERT_SHA256 is not set: NO assetlinks.json written.',
      '!!! On Android every mitda.de link opens the browser, also with the app installed (sign-in links fail there).',
      '!!! Fix: docs/LAUNCH.md §5 "Android app links" (one build variable of the web app, then redeploy).',
      '',
    ].join('\n'),
  );
}
