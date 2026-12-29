import { getAuthUserId } from '@convex-dev/auth/server';
import { ConvexError } from 'convex/values';

import type { ActionCtx, MutationCtx, QueryCtx } from '../_generated/server';
import { env } from './env.ts';

/** Pure fixed-window step: the new counter, or null when the limit is hit. */
export function step(prev: { windowStart: number; count: number } | null, now: number, limit: number, windowMs: number) {
  if (!prev || now - prev.windowStart >= windowMs) return { windowStart: now, count: 1 };
  return prev.count >= limit ? null : { windowStart: prev.windowStart, count: prev.count + 1 };
}

/** Counts a hit on `key`; false (and nothing counted) once it was hit `limit` times within `windowMs`. */
export async function tryHit(ctx: MutationCtx, key: string, limit: number, windowMs: number) {
  const row = await ctx.db
    .query('rateLimits')
    .withIndex('by_key', (q) => q.eq('key', key))
    .unique();
  const next = step(row, Date.now(), limit, windowMs);
  if (!next) return false;
  const kept = { ...next, until: next.windowStart + windowMs };
  if (row) await ctx.db.patch(row._id, kept);
  else await ctx.db.insert('rateLimits', { key, ...kept });
  return true;
}

/** Throws ConvexError('rate limited') once `key` was hit `limit` times within `windowMs`. */
export async function hit(ctx: MutationCtx, key: string, limit: number, windowMs: number) {
  if (!(await tryHit(ctx, key, limit, windowMs))) throw new ConvexError('rate limited');
}

export type Counter = { key: string; limit: number };

/**
 * The counters a call counts against: the account when signed in; a guest by its device (`guestToken`, hashed like the
 * IP: the token owns plans) and by its IP with a much bigger cap. A crowd behind one IP (festival Wi-Fi, eduroam, a
 * mobile carrier's NAT) then doesn't share one small limit, and a script minting device tokens still meets the IP cap.
 * Without a token (builds from before they sent one) only the IP cap counts.
 */
export async function countersOf(who: { key: string; user: boolean }, name: string, guestToken: string | undefined, perUser: number, perDevice: number, perIp: number): Promise<Counter[]> {
  if (who.user) return [{ key: `${name}:${who.key}`, limit: perUser }];
  const ip = { key: `${name}:${who.key}`, limit: perIp };
  return guestToken ? [{ key: `${name}:g:${await saltedHash(guestToken.slice(0, 200))}`, limit: perDevice }, ip] : [ip];
}

/** tryHit on each counter in order; false (and the rest not counted) at the first one used up. */
export async function tryHits(ctx: MutationCtx, counters: Counter[], windowMs: number) {
  for (const c of counters) if (!(await tryHit(ctx, c.key, c.limit, windowMs))) return false;
  return true;
}

/** Salted SHA-256 of the client IP, so counters never hold a raw IP (GDPR). */
export async function ipHash(ip: string, salt: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${ip}`));
  return btoa(String.fromCharCode(...new Uint8Array(digest))).slice(0, 22);
}

/** `ipHash` with our salt: the one way to store an IP, install id, email or identity without the raw value. */
export const saltedHash = (s: string) => ipHash(s, env.IP_HASH_SALT);

/**
 * Client IP as our reverse proxy saw it: the rightmost X-Forwarded-For entry is the hop the proxy appended
 * (anything left of it came from the client and is spoofable), else X-Real-IP. Only sound because the backend
 * ports are bound to 127.0.0.1 (docker-compose.yml), so every request comes through the proxy (docs/tech/SHARING.md).
 */
export function clientIp(headers: Headers) {
  return headers.get('x-forwarded-for')?.split(',').pop()?.trim() || headers.get('x-real-ip')?.trim() || 'unknown';
}

/**
 * Who a limit in a public function counts against: the account when signed in, else the salted hash of the IP the
 * backend saw (ctx.meta: the first X-Forwarded-For hop, else the socket peer, so the proxy must overwrite that header,
 * docs/tech/SHARING.md). `user` lets callers give a shared IP (a café's Wi-Fi) the bigger limit.
 * The account comes from `getAuthUserId`: the token's subject is the session, and a new sign-in would start every limit over.
 */
export async function caller(ctx: (Pick<QueryCtx, 'auth' | 'runQuery'> | Pick<ActionCtx, 'auth' | 'runQuery'>) & { meta: { getRequestMetadata(): Promise<{ ip: string | null }> } }) {
  const userId = await getAuthUserId(ctx as unknown as QueryCtx);
  if (userId) return { key: userId as string, user: true };
  const { ip } = await ctx.meta.getRequestMetadata();
  return { key: `ip:${await saltedHash(ip ?? 'unknown')}`, user: false };
}
