import { v } from 'convex/values';

import { internalMutation, mutation } from './_generated/server';
import { authUserId } from './lib/access';
import { deviceKey } from './lib/device';
import { env } from './lib/env';
import { hit } from './lib/rateLimit';
import { logSecurity } from './lib/security';
import { DAY, HOUR, MIN } from './lib/time';

// Device attestation (docs/tech/SECURITY.md): proves a device row belongs to our genuine app on a real device, so a
// modded client can't mint device ids to farm deals. Flow: challenge (here) -> App Attest / Play Integrity on the
// device -> verify (attestNode.ts, Node runtime for X.509) -> record (here) sets devices.attested.
// shortcut: iOS attests one key per device and never sends per-request assertions, so a device that passed once is
// trusted for REATTEST_MS; add generateAssertionAsync on deal claims if farms start replaying a genuine device.

const CHALLENGE_TTL_MS = 5 * MIN;
const REATTEST_MS = 30 * DAY;

const enabled = (platform: string) =>
  platform === 'ios' ? !!env.ATTEST_IOS_APP_ID : !!(env.PLAY_INTEGRITY_SERVICE_ACCOUNT && env.PLAY_CLOUD_PROJECT_NUMBER);

/** A one-time nonce for this user + device, or null when there's nothing to do (not configured, recently attested). */
export const challenge = mutation({
  args: { deviceId: v.string(), platform: v.union(v.literal('ios'), v.literal('android')) },
  handler: async (ctx, { deviceId, platform }) => {
    const userId = await authUserId(ctx);
    if (!userId || !enabled(platform)) return null;
    const key = await deviceKey(deviceId);
    const row = await ctx.db
      .query('devices')
      .withIndex('by_key_user', (q) => q.eq('key', key).eq('userId', userId))
      .unique();
    if (row?.attested && Date.now() - (row.attestedAt ?? 0) < REATTEST_MS) return null;
    await hit(ctx, `attest:${userId}`, 5, HOUR);
    // One open challenge per user: a new one replaces the old.
    const old = await ctx.db.query('attestChallenges').withIndex('by_user', (q) => q.eq('userId', userId)).take(20);
    await Promise.all(old.map((c) => ctx.db.delete(c._id)));
    const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24))))
      .replace(/\+/g, '-')
      .replace(/\//g, '_');
    await ctx.db.insert('attestChallenges', { nonce, userId, key, platform, expiresAt: Date.now() + CHALLENGE_TTL_MS });
    return { nonce, cloudProjectNumber: platform === 'android' ? env.PLAY_CLOUD_PROJECT_NUMBER : undefined };
  },
});

/** Uses up a challenge before anything is verified against it, so a token can't be replayed. */
export const consume = internalMutation({
  args: { nonce: v.string(), userId: v.id('users') },
  handler: async (ctx, { nonce, userId }) => {
    const c = await ctx.db
      .query('attestChallenges')
      .withIndex('by_nonce', (q) => q.eq('nonce', nonce))
      .unique();
    if (!c || c.userId !== userId) return null;
    await ctx.db.delete(c._id);
    return c.expiresAt > Date.now() ? { key: c.key, platform: c.platform } : null;
  },
});

/** Stores the outcome: attested on the (device, user) row, or a security event (and the row loses its standing). */
export const record = internalMutation({
  args: { userId: v.id('users'), key: v.string(), platform: v.string(), reason: v.optional(v.string()) },
  handler: async (ctx, { userId, key, platform, reason }) => {
    const row = await ctx.db
      .query('devices')
      .withIndex('by_key_user', (q) => q.eq('key', key).eq('userId', userId))
      .unique();
    const now = Date.now();
    if (!reason) {
      if (row) await ctx.db.patch(row._id, { attested: true, attestedAt: now, lastSeen: now });
      else await ctx.db.insert('devices', { key, userId, platform, lastSeen: now, attested: true, attestedAt: now });
      return;
    }
    if (row?.attested) await ctx.db.patch(row._id, { attested: false });
    await logSecurity(ctx, { kind: 'attest.failed', userId, deviceKey: key, detail: `${platform}: ${reason}` });
  },
});
