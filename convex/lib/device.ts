// Device keys and their standing (docs/tech/SECURITY.md). The client sends its install id (src/utils/device.ts);
// the server only ever stores this salted hash of it.
import type { QueryCtx } from '../_generated/server';
import { isBanned } from './bans';
import { saltedHash } from './rateLimit';

/** Salted hash of a raw install id. Same salt as the IP hashes, so no new secret. */
export async function deviceKey(rawId: string) {
  return 'd' + (await saltedHash(rawId.slice(0, 200)));
}

/** Is this device banned, and has it passed App Attest / Play Integrity (for any account)? */
export async function deviceStatus(ctx: QueryCtx, key: string) {
  const [ban, rows] = await Promise.all([
    isBanned(ctx, key),
    ctx.db
      .query('devices')
      .withIndex('by_key_user', (q) => q.eq('key', key))
      .take(50),
  ]);
  return { banned: ban !== null, attested: rows.some((r) => r.attested) };
}
