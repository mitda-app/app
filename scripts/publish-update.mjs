// Publishes a JS update to our own update server (convex/updates.ts, docs/tech/RELEASE.md §3). Runs in the Update
// workflow (.github/workflows/update.yml), which has the environment's EXPO_PUBLIC_* values and the admin key.
//   node scripts/publish-update.mjs --channel production --platform all --message "…"
//   node scripts/publish-update.mjs --rollback --channel production --platform ios
// Needs CONVEX_SELF_HOSTED_URL and CONVEX_SELF_HOSTED_ADMIN_KEY, and the EXPO_PUBLIC_* the store builds were made with.
import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

import { ConvexHttpClient } from 'convex/browser';
import { anyApi } from 'convex/server';

const { values: opt } = parseArgs({
  options: { channel: { type: 'string' }, platform: { type: 'string', default: 'all' }, message: { type: 'string' }, rollback: { type: 'boolean' } },
});
const fail = (why) => {
  console.error(why);
  process.exit(1);
};
const url = process.env.CONVEX_SELF_HOSTED_URL;
const key = process.env.CONVEX_SELF_HOSTED_ADMIN_KEY;
const appUrl = process.env.EXPO_PUBLIC_CONVEX_URL;
const site = process.env.EXPO_PUBLIC_CONVEX_SITE_URL;
if (!['production', 'preview'].includes(opt.channel)) fail('--channel production|preview');
const platforms = opt.platform === 'all' ? ['ios', 'android'] : [opt.platform];
if (!platforms.every((p) => p === 'ios' || p === 'android')) fail('--platform ios|android|all');
if (!url || !key) fail('CONVEX_SELF_HOSTED_URL and CONVEX_SELF_HOSTED_ADMIN_KEY must be set');
// The bundle must talk to the backend that serves it: a dev .env would otherwise ship a test backend to every phone.
if (!opt.rollback && (appUrl !== url || !site)) fail(`EXPO_PUBLIC_CONVEX_URL (${appUrl}) must equal CONVEX_SELF_HOSTED_URL (${url}), and EXPO_PUBLIC_CONVEX_SITE_URL be set`);

const convex = new ConvexHttpClient(url);
convex.setAdminAuth(key);

if (opt.rollback) {
  for (const platform of platforms) console.log(platform, await convex.mutation(anyApi.updates.rollback, { id: randomUUID(), channel: opt.channel, platform }));
  process.exit(0);
}
if (!opt.message) fail('--message "what changed"');

// Same env as the build, so app.config.js gives the same config and the fingerprint matches (UPDATE_CHANNEL is part of it).
// Without the admin key: the bundler runs code of many packages.
const { CONVEX_SELF_HOSTED_ADMIN_KEY: _key, ...rest } = process.env;
const env = { ...rest, UPDATE_CHANNEL: opt.channel };
const npx = (...args) => execFileSync('npx', args, { env, encoding: 'utf8', shell: process.platform === 'win32', stdio: ['ignore', 'pipe', 'inherit'] });

const out = mkdtempSync(join(tmpdir(), 'update-'));
npx('expo', 'export', ...platforms.flatMap((p) => ['--platform', p]), '--output-dir', out);
const { fileMetadata } = JSON.parse(readFileSync(join(out, 'metadata.json'), 'utf8'));
const expoClient = JSON.parse(npx('expo', 'config', '--type', 'public', '--json'));

const TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', ttf: 'font/ttf', otf: 'font/otf', json: 'application/json', xml: 'application/xml' };
/** One file of the export as the manifest names it: sha256 for the build to check, md5 as its key (as Expo's own server does). */
const fileOf = (path, ext, contentType) => {
  const bytes = readFileSync(join(out, path));
  const hash = createHash('sha256').update(bytes).digest('base64url');
  return { bytes, asset: { hash, key: createHash('md5').update(bytes).digest('hex'), contentType, ...(ext && { fileExtension: `.${ext}` }) } };
};

for (const platform of platforms) {
  const { runtimeVersion } = JSON.parse(npx('expo-updates', 'runtimeversion:resolve', '--platform', platform));
  const meta = fileMetadata[platform];
  const launch = fileOf(meta.bundle, undefined, 'application/javascript');
  const assets = meta.assets.map((a) => fileOf(a.path, a.ext, TYPES[a.ext] ?? 'application/octet-stream'));
  const files = [launch, ...assets];
  const missing = new Set(await convex.query(anyApi.updates.missing, { hashes: [...new Set(files.map((f) => f.asset.hash))] }));
  for (const f of files.filter((f) => missing.delete(f.asset.hash))) {
    const res = await fetch(await convex.mutation(anyApi.updates.uploadUrl, {}), { method: 'POST', headers: { 'Content-Type': f.asset.contentType }, body: f.bytes });
    if (!res.ok) fail(`upload failed (${res.status}): ${await res.text()}`);
    await convex.mutation(anyApi.updates.addFile, { hash: f.asset.hash, storageId: (await res.json()).storageId });
  }
  await convex.mutation(anyApi.updates.publish, {
    id: randomUUID(),
    channel: opt.channel,
    platform,
    runtimeVersion,
    message: opt.message,
    launchAsset: launch.asset,
    assets: assets.map((a) => a.asset),
    expoClient,
  });
  console.log(`${platform}: published to ${opt.channel} for native code ${runtimeVersion}`);
}
