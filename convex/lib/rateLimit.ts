import { ConvexError } from 'convex/values';

import type { MutationCtx } from '../_generated/server';

/** Pure fixed-window step: the new counter, or null when the limit is hit. */
export function step(prev: { windowStart: number; count: number } | null, now: number, limit: number, windowMs: number) {
  if (!prev || now - prev.windowStart >= windowMs) return { windowStart: now, count: 1 };
  return prev.count >= limit ? null : { windowStart: prev.windowStart, count: prev.count + 1 };
}

/** Throws ConvexError('rate limited') once `key` was hit `limit` times within `windowMs`. */
export async function hit(ctx: MutationCtx, key: string, limit: number, windowMs: number) {
  const row = await ctx.db
    .query('rateLimits')
    .withIndex('by_key', (q) => q.eq('key', key))
    .unique();
  const next = step(row, Date.now(), limit, windowMs);
  if (!next) throw new ConvexError('rate limited');
  if (row) await ctx.db.patch(row._id, next);
  else await ctx.db.insert('rateLimits', { key, ...next });
}

/** Salted SHA-256 of the client IP, so counters never hold a raw IP (GDPR). */
export async function ipHash(ip: string, salt: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${ip}`));
  return btoa(String.fromCharCode(...new Uint8Array(digest))).slice(0, 22);
}

/**
 * Client IP from proxy headers. shortcut: trusts the first X-Forwarded-For hop, which a client can spoof
 * unless the reverse proxy in front of Convex overwrites it; configure the proxy to set it (docs/tech/AUTH.md).
 */
export function clientIp(headers: Headers) {
  return headers.get('x-forwarded-for')?.split(',')[0]?.trim() || headers.get('x-real-ip') || 'unknown';
}
