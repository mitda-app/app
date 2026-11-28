// Hourly fraud/abuse check: pushes admins (users.isAdmin), never venue staff. Rules and thresholds: convex/lib/alerts.ts,
// docs/tech/SECURITY.md. Internal only.
import { makeFunctionReference } from 'convex/server';

import type { Id } from './_generated/dataModel';
import type { MutationCtx } from './_generated/server';
import { internalMutation } from './_generated/server';
import {
  type Activation,
  type Alert,
  atLimit,
  bundle,
  DEDUPE_MS,
  DEVICE_MS,
  eventAlerts,
  hoppers,
  HOP_MS,
  LOCATION_MS,
  sharedDevice,
  spike,
  SPIKE_MIN,
  SPIKE_WEEKS,
} from './lib/alerts';
import { pushTo } from './lib/notify';
import { tryHit } from './lib/rateLimit';

const HOUR = 3600_000;
const WEEK = 7 * 24 * HOUR;
const KEEP_EVENTS = 90 * 24 * HOUR;
// shortcut: one page per source; a run that hits a cap misses the rest, page through when traffic gets there.
const CAP = 5000;

// By name, so this module needs no entry in the generated api before the next codegen.
const self = {
  check: makeFunctionReference<'mutation'>('alerts:check'),
  cleanup: makeFunctionReference<'mutation'>('alerts:cleanup'),
};

/** Activations with activatedAt in (from, to]. */
async function activations(ctx: MutationCtx, from: number, to: number): Promise<Activation[]> {
  const rows = await ctx.db
    .query('redemptions')
    .withIndex('by_activated', (q) => q.gt('activatedAt', from).lte('activatedAt', to))
    .take(CAP);
  return rows.flatMap((r) => (r.userId ? [{ userId: r.userId, placeId: r.placeId, at: r.activatedAt! }] : [])); // no user: anonymized
}

const perPlace = (rows: Activation[]) => {
  const m = new Map<string, number>();
  for (const r of rows) m.set(r.placeId, (m.get(r.placeId) ?? 0) + 1);
  return m;
};

const placeName = async (ctx: MutationCtx, id: string) => (await ctx.db.get(id as Id<'places'>))?.name ?? 'Ein Place';

export const check = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const alerts: Alert[] = [];

    // Redemptions: one look back of 1 h + HOP_MS, so a hop across the hour boundary is still seen.
    const recent = await activations(ctx, now - HOUR - HOP_MS, now);
    alerts.push(...hoppers(recent));
    const candidates = [...perPlace(recent.filter((r) => r.at > now - HOUR))].filter(([, n]) => n > SPIKE_MIN);
    if (candidates.length) {
      const weeks = await Promise.all(
        Array.from({ length: SPIKE_WEEKS }, (_, i) => activations(ctx, now - (i + 1) * WEEK - HOUR, now - (i + 1) * WEEK).then(perPlace)),
      );
      for (const [placeId, n] of candidates) {
        const a = spike(placeId, await placeName(ctx, placeId), n, weeks.map((w) => w.get(placeId) ?? 0));
        if (a) alerts.push(a);
      }
    }

    // Shared devices: a new (key, user) pair is a new row, so only keys that got one since the last run need a look.
    const fresh = await ctx.db
      .query('devices')
      .withIndex('by_creation_time', (q) => q.gt('_creationTime', now - HOUR))
      .take(CAP);
    for (const key of new Set(fresh.map((d) => d.key))) {
      const rows = await ctx.db
        .query('devices')
        .withIndex('by_key', (q) => q.eq('key', key))
        .take(100);
      const a = sharedDevice(key, new Set(rows.filter((d) => now - d.lastSeen <= DEVICE_MS).map((d) => d.userId)).size);
      if (a) alerts.push(a);
    }

    // Location, attestation and ban evasion.
    const events = await ctx.db
      .query('securityEvents')
      .withIndex('by_at', (q) => q.gt('at', now - LOCATION_MS))
      .take(CAP);
    const names: Record<string, string> = {};
    for (const id of new Set(events.flatMap((e) => (e.placeId ? [e.placeId] : [])))) names[id] = await placeName(ctx, id);
    alerts.push(...eventAlerts(events, now, names));

    // Rate-limit pressure: a throwing hit() rolls back, so read the counters instead (rows of the last hour).
    const limits = await ctx.db
      .query('rateLimits')
      .withIndex('by_window', (q) => q.gt('windowStart', now - HOUR))
      .take(CAP);
    alerts.push(...atLimit(limits, now));

    const fresh6h: Alert[] = [];
    for (const a of alerts) if (await tryHit(ctx, 'alert:' + a.key, 1, DEDUPE_MS)) fresh6h.push(a);
    const push = bundle(fresh6h);
    if (!push) return;
    // Ids stay out of the push; they are in the logs (and in securityEvents) for the admin who follows up.
    console.warn('alerts', fresh6h.map((a) => a.key).join(', '));
    const admins = await ctx.db
      .query('users')
      .withIndex('by_admin', (q) => q.eq('isAdmin', true))
      .take(50);
    await pushTo(
      ctx,
      admins.map((u) => u._id),
      push.title,
      push.body,
      push.url,
    );
  },
});

/** GDPR minimisation: securityEvents go after 90 days, 500 per pass. */
export const cleanup = internalMutation({
  args: {},
  handler: async (ctx) => {
    const old = await ctx.db
      .query('securityEvents')
      .withIndex('by_at', (q) => q.lt('at', Date.now() - KEEP_EVENTS))
      .take(500);
    await Promise.all(old.map((e) => ctx.db.delete(e._id)));
    if (old.length === 500) await ctx.scheduler.runAfter(0, self.cleanup, {});
  },
});
