// Which devices an account is used on, for device bans (docs/tech/SECURITY.md). Called by src/components/device-sync.tsx.
import { getAuthUserId } from '@convex-dev/auth/server';
import { v } from 'convex/values';

import { mutation, query } from './_generated/server';
import { addBan, banUser, isBanned, spreadFrom } from './lib/bans';
import { deviceKey } from './lib/device';
import { logSecurity } from './lib/security';
import { hit } from './lib/rateLimit';

/**
 * Once per app start and sign-in. A banned device bans the account on it (ban evasion); a banned account bans every new
 * device it shows up on. Returns instead of throwing, so the bans and the security event stay written.
 */
export const register = mutation({
  args: { deviceId: v.string(), platform: v.string() },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    const user = userId && (await ctx.db.get(userId));
    if (!user) return;
    await hit(ctx, `device:${user._id}`, 30, 3_600_000);
    const key = await deviceKey(args.deviceId);
    const platform = args.platform.slice(0, 20);
    const row = await ctx.db
      .query('devices')
      .withIndex('by_key_user', (q) => q.eq('key', key).eq('userId', user._id))
      .unique();
    if (row) await ctx.db.patch(row._id, { platform, lastSeen: Date.now() });
    else await ctx.db.insert('devices', { key, userId: user._id, platform, lastSeen: Date.now() });

    if (user.bannedAt) return addBan(ctx, 'device', key, spreadFrom(user._id), undefined, user.banFull);
    // Caught on a banned device: the account loses its account functions only; a full device ban blocks the app anyway.
    if (await isBanned(ctx, key)) {
      await banUser(ctx, user._id, `device:${key}`, undefined, false);
      await logSecurity(ctx, { kind: 'ban.evaded', userId: user._id, deviceKey: key });
    }
  },
});

/** Whether this device is fully banned: then the app shows only src/app/blocked.tsx, signed in or not. */
export const blocked = query({
  args: { deviceId: v.string() },
  handler: async (ctx, { deviceId }) => !!(await isBanned(ctx, await deviceKey(deviceId)))?.full,
});
