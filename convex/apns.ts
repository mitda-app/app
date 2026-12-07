'use node';

import { v } from 'convex/values';
import { createPrivateKey, sign, type KeyObject } from 'node:crypto';
import { connect } from 'node:http2';

import { internalAction } from './_generated/server';
import { env } from './lib/env';
import { MIN } from './lib/time';

// iOS Live Activity pushes for the night reminder (docs/tech/TRANSIT.md "Night reminder (server)"). Straight to APNs:
// Expo's push service can't send the `liveactivity` push type, and APNs only speaks HTTP/2, which the default Convex
// runtime's fetch doesn't, so this file runs in the Node runtime (node:http2). Token auth with a .p8 key (APNS_* env).

let jwt: { token: string; at: number } | undefined;
let key: KeyObject | undefined;

const b64url = (b: Buffer | string) => Buffer.from(b).toString('base64url');

/** ES256 provider token. Apple wants it renewed at most every 20 min and at least every 60: we keep it 50. */
function bearer(now: number) {
  if (jwt && now - jwt.at < 50 * MIN) return jwt.token;
  // Env editors often keep the PEM's newlines as literal "\n".
  key ??= createPrivateKey(env.APNS_KEY_P8.replace(/\\n/g, '\n'));
  const head = b64url(JSON.stringify({ alg: 'ES256', kid: env.APNS_KEY_ID }));
  const claims = b64url(JSON.stringify({ iss: env.APNS_TEAM_ID, iat: Math.floor(now / 1000) }));
  const sig = sign('sha256', Buffer.from(`${head}.${claims}`), { key, dsaEncoding: 'ieee-p1363' });
  jwt = { token: `${head}.${claims}.${b64url(sig)}`, at: now };
  return jwt.token;
}

function post(host: string, path: string, headers: Record<string, string>, body: string) {
  return new Promise<{ status: number; body: string }>((resolve, reject) => {
    const session = connect(`https://${host}`);
    session.on('error', reject);
    const req = session.request({ ':method': 'POST', ':path': path, 'content-type': 'application/json', ...headers });
    let status = 0;
    let data = '';
    req.setTimeout(10_000, () => req.close());
    req.setEncoding('utf8');
    req.on('response', (h) => (status = Number(h[':status'])));
    req.on('data', (c: string) => (data += c));
    req.on('close', () => {
      session.close();
      if (status) resolve({ status, body: data });
      else reject(new Error('APNs: no response'));
    });
    req.on('error', reject);
    req.end(body);
  });
}

/**
 * One Live Activity push. Never throws. 'gone' = the activity token is dead (ended or app removed): forget it.
 * 'off' = APNS_* env not set (iOS live updates are skipped, an error line per push names the missing variables).
 */
export const liveActivity = internalAction({
  args: { activityToken: v.string(), payload: v.any() },
  returns: v.union(v.literal('ok'), v.literal('gone'), v.literal('failed'), v.literal('off')),
  handler: async (_ctx, { activityToken, payload }) => {
    const missing = (['APNS_KEY_ID', 'APNS_TEAM_ID', 'APNS_KEY_P8', 'APNS_BUNDLE_ID'] as const).filter((name) => !env[name]);
    if (missing.length) {
      // An error on every push, not one warning: a lock screen that keeps showing the old train must be findable in the logs.
      console.error(`APNs not configured (${missing.join(', ')} unset): iOS Live Activity update NOT sent. docs/LAUNCH.md §4`);
      return 'off';
    }
    try {
      const host = env.APNS_PRODUCTION === '1' ? 'api.push.apple.com' : 'api.sandbox.push.apple.com';
      const res = await post(
        host,
        `/3/device/${activityToken}`,
        {
          authorization: `bearer ${bearer(Date.now())}`,
          'apns-push-type': 'liveactivity',
          'apns-topic': `${env.APNS_BUNDLE_ID}.push-type.liveactivity`,
          'apns-priority': '10',
        },
        JSON.stringify(payload),
      );
      if (res.status === 200) return 'ok';
      const reason = (JSON.parse(res.body || '{}') as { reason?: string }).reason ?? '';
      if (reason === 'ExpiredProviderToken' || reason === 'InvalidProviderToken') jwt = undefined;
      if (res.status === 410 || reason === 'BadDeviceToken') return 'gone';
      console.error(`APNs ${res.status} ${reason}`);
      return 'failed';
    } catch (e) {
      console.error('APNs failed', (e as Error).message);
      return 'failed';
    }
  },
});
