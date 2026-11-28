// Device keys and their standing (docs/tech/SECURITY.md). The client sends its install id (src/utils/device.ts);
// the server only ever stores this salted hash of it.
import type { QueryCtx } from '../_generated/server';
import { env } from './env';
import { ipHash } from './rateLimit';

/** Salted hash of a raw install id. Same salt as the IP hashes, so no new secret. */
export async function deviceKey(rawId: string) {
  return 'd' + (await ipHash(rawId.slice(0, 200), env.IP_HASH_SALT ?? ''));
}

/** Is this device banned, and has it passed App Attest / Play Integrity (for any account)? */
export async function deviceStatus(ctx: QueryCtx, key: string) {
  const ban = await ctx.db
    .query('bans')
    .withIndex('by_value', (q) => q.eq('value', key))
    .first();
  const rows = await ctx.db
    .query('devices')
    .withIndex('by_key', (q) => q.eq('key', key))
    .take(50);
  return { banned: ban !== null, attested: rows.some((r) => r.attested) };
}
