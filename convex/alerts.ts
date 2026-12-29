// Hourly fraud/abuse check: pushes admins (users.isAdmin), never venue staff. Rules and thresholds: convex/lib/alerts.ts,
// docs/tech/SECURITY.md. Internal only.
import { internal } from './_generated/api';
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
  LIMITS,
  LOCATION_MS,
  mailBudget,
  mailTrouble,
  sharedDevice,
  spike,
  SPIKE_MIN,
  SPIKE_WEEKS,
} from './lib/alerts';
import { retryStuck } from './inbound';
import { markLost } from './mails';
import { locksOut } from './lib/mailState';
import { tellAdmins } from './lib/notify';
import { tryHit } from './lib/rateLimit';
import { MAIL_DAY, MAIL_KEPT, mailDayKey } from './lib/send';
import { DAY, HOUR } from './lib/time';

const WEEK = 7 * DAY;
const KEEP_EVENTS = 90 * DAY;
// shortcut: one page per source; a run that hits a cap misses the rest, page through when traffic gets there.
const CAP = 5000;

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
      const names = await Promise.all(candidates.map(([placeId]) => placeName(ctx, placeId)));
      candidates.forEach(([placeId, n], i) => {
        const a = spike(placeId, names[i], n, weeks.map((w) => w.get(placeId) ?? 0));
        if (a) alerts.push(a);
      });
    }

    // Shared devices: a new (key, user) pair is a new row, so only keys that got one since the last run need a look.
    const fresh = await ctx.db
      .query('devices')
      .withIndex('by_creation_time', (q) => q.gt('_creationTime', now - HOUR))
      .take(CAP);
    const keys = [...new Set(fresh.map((d) => d.key))];
    const perKey = await Promise.all(
      keys.map((key) =>
        ctx.db
          .query('devices')
          .withIndex('by_key_user', (q) => q.eq('key', key))
          .take(100),
      ),
    );
    keys.forEach((key, i) => {
      const a = sharedDevice(key, new Set(perKey[i].filter((d) => now - d.lastSeen <= DEVICE_MS).map((d) => d.userId)).size);
      if (a) alerts.push(a);
    });

    // Location, attestation and ban evasion.
    const events = await ctx.db
      .query('securityEvents')
      .withIndex('by_at', (q) => q.gt('at', now - LOCATION_MS))
      .take(CAP);
    const ids = [...new Set(events.flatMap((e) => (e.placeId ? [e.placeId] : [])))];
    const names = Object.fromEntries(await Promise.all(ids.map(async (id) => [id, await placeName(ctx, id)] as const)));
    alerts.push(...eventAlerts(events, now, names));

    // Rate-limit pressure: a throwing hit() rolls back, so read the deal counters instead (`atLimit` picks the open windows).
    const limits = await Promise.all(
      Object.keys(LIMITS).map((prefix) =>
        ctx.db
          .query('rateLimits')
          .withIndex('by_key', (q) => q.gte('key', prefix).lt('key', prefix.replace(':', ';'))) // ';' comes right after ':'
          .take(CAP),
      ),
    );
    alerts.push(...atLimit(limits.flat(), now));

    const mails = await ctx.db
      .query('rateLimits')
      .withIndex('by_key', (q) => q.eq('key', mailDayKey(now)))
      .unique();
    alerts.push(...mailBudget(mails?.count ?? 0, MAIL_DAY - MAIL_KEPT, MAIL_DAY));
    await markLost(ctx, now);
    await retryStuck(ctx, now);
    // Without the sign-in codes, which push at once (convex/mails.ts `move`).
    const lost = await ctx.db
      .query('mails')
      .withIndex('by_open', (q) => q.eq('open', true).gt('stateAt', now - HOUR))
      .take(100);
    alerts.push(...mailTrouble(lost.filter((m) => !locksOut(m.kind, m.state, m.reason)).length));

    const fresh6h: Alert[] = [];
    for (const a of alerts) if (await tryHit(ctx, 'alert:' + a.key, 1, DEDUPE_MS)) fresh6h.push(a);
    const push = bundle(fresh6h);
    if (!push) return;
    // Ids stay out of the push; they are in the logs (and in securityEvents) for the admin who follows up.
    console.warn('alerts', fresh6h.map((a) => a.key).join(', '));
    await tellAdmins(ctx, { title: push.title, body: push.body }, push.url);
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
    if (old.length === 500) await ctx.scheduler.runAfter(0, internal.alerts.cleanup, {});
  },
});
