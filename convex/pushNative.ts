'use node';

import { v } from 'convex/values';
import { connect } from 'node:http2';

import { internalAction } from './_generated/server';
import { apnsHost, apnsMissing, apnsSend } from './apns';
import { serviceToken } from './attestNode';
import { env } from './lib/env';
import { fcmGone, type NativeRequest } from './lib/pushWire';

// The app's pushes straight to APNs and FCM, for builds that register the device's own token (lib/send.ts pushSend
// routes them here, already shaped by lib/pushWire.ts). Node runtime: APNs only speaks HTTP/2.

const requestV = v.object({
  to: v.string(),
  device: v.string(),
  pushType: v.optional(v.union(v.literal('alert'), v.literal('background'))),
  priority: v.optional(v.union(v.literal('10'), v.literal('5'))),
  body: v.string(),
});

/** Sends the requests. Never throws. Returns the stored tokens APNs or FCM says are gone. */
export const send = internalAction({
  args: { requests: v.array(requestV) },
  returns: v.array(v.string()),
  handler: async (_ctx, { requests }) => {
    const dead: string[] = [];
    const ios = requests.filter((r) => r.pushType);
    const android = requests.filter((r) => !r.pushType);
    await Promise.all([
      ios.length && sendApns(ios, dead),
      android.length && sendFcm(android, dead),
    ]);
    return dead;
  },
});

async function sendApns(requests: NativeRequest[], dead: string[]) {
  const missing = apnsMissing();
  if (missing.length) return console.error(`APNs not configured (${missing.join(', ')} unset): ${requests.length} iOS pushes NOT sent. docs/LAUNCH.md`);
  const session = connect(`https://${apnsHost()}`);
  session.on('error', (e) => console.error('APNs connection failed', e.message));
  const one = async (r: NativeRequest) => {
    const headers = { 'apns-push-type': r.pushType!, 'apns-topic': env.APNS_BUNDLE_ID, 'apns-priority': r.priority! };
    if ((await apnsSend(session, r.device, headers, r.body)) === 'gone') dead.push(r.to);
  };
  try {
    // APNs allows one stream until the connection's first request is authorised: the rest go after it, all at once.
    await one(requests[0]);
    await Promise.all(requests.slice(1).map(one));
  } finally {
    session.close();
  }
}

async function sendFcm(requests: NativeRequest[], dead: string[]) {
  if (!env.FCM_SERVICE_ACCOUNT) return console.error(`FCM not configured (FCM_SERVICE_ACCOUNT unset): ${requests.length} Android pushes NOT sent. docs/LAUNCH.md`);
  try {
    const { project_id } = JSON.parse(env.FCM_SERVICE_ACCOUNT) as { project_id: string };
    const auth = `Bearer ${await serviceToken(env.FCM_SERVICE_ACCOUNT, 'https://www.googleapis.com/auth/firebase.messaging')}`;
    const url = `https://fcm.googleapis.com/v1/projects/${project_id}/messages:send`;
    await Promise.all(
      requests.map(async (r) => {
        try {
          const res = await fetch(url, { method: 'POST', headers: { authorization: auth, 'content-type': 'application/json' }, body: r.body, signal: AbortSignal.timeout(10_000) });
          if (res.ok) return;
          const text = await res.text();
          if (fcmGone(res.status, text)) dead.push(r.to);
          else console.error(`FCM ${res.status}: ${text.slice(0, 300)}`);
        } catch (e) {
          console.error('FCM push failed', (e as Error).message);
        }
      }),
    );
  } catch (e) {
    console.error('FCM failed', (e as Error).message);
  }
}
