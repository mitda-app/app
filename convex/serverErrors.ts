// The backend's own errors to our GlitchTip (docs/tech/ERRORS.md "The backend"). A failed query or mutation cannot
// report itself (it has no network, and what it wrote is rolled back), so this reads the backend's function log as
// `npx convex logs` does and sends what is an error. Off without SENTRY_DSN and CONVEX_LOG_KEY.
import { v } from 'convex/values';

import { internal } from './_generated/api';
import { internalAction, internalMutation, internalQuery } from './_generated/server';
import { env } from './lib/env';
import { envelope, eventsOf, parseDsn, type LogEntry } from './lib/serverErrors';

const WAIT_MS = 20_000; // the log answers at once when it has something new, else it waits for the next line

export const cursor = internalQuery({
  args: {},
  returns: v.number(),
  handler: async (ctx) => (await ctx.db.query('errorLog').first())?.cursor ?? 0,
});

export const setCursor = internalMutation({
  args: { cursor: v.number() },
  returns: v.null(),
  handler: async (ctx, { cursor }) => {
    const row = await ctx.db.query('errorLog').first();
    if (row) await ctx.db.patch(row._id, { cursor });
    else await ctx.db.insert('errorLog', { cursor });
    return null;
  },
});

/**
 * Every two minutes: what the log says since the last time. The cursor moves on only once all of it is sent, so nothing
 * is lost while GlitchTip is down (what the backend still holds of its log then; it keeps it in memory).
 */
export const send = internalAction({
  args: {},
  returns: v.null(),
  handler: async (ctx): Promise<null> => {
    const dsn = parseDsn(env.SENTRY_DSN);
    if (!dsn || !env.CONVEX_LOG_KEY) return null;
    const from = await ctx.runQuery(internal.serverErrors.cursor, {});
    const log = async () => {
      const res = await fetch(`${env.CONVEX_CLOUD_URL}/api/stream_function_logs?cursor=${from}`, { headers: { Authorization: `Convex ${env.CONVEX_LOG_KEY}` }, signal: AbortSignal.timeout(WAIT_MS) });
      if (!res.ok) throw new Error(`function log ${res.status}`);
      return (await res.json()) as { entries: LogEntry[]; newCursor: number };
    };
    const read = await log().catch((e: unknown) => {
      if (e instanceof Error && e.name === 'TimeoutError') return null; // nothing new
      throw e;
    });
    if (!read) return null;
    for (const event of eventsOf(read.entries, env.SITE_URL.startsWith('https://') ? 'production' : 'development')) {
      const res = await fetch(dsn.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-sentry-envelope', 'X-Sentry-Auth': `Sentry sentry_version=7, sentry_key=${dsn.key}, sentry_client=mitda-backend/1.0` },
        body: envelope(event, crypto.randomUUID().replaceAll('-', '')),
        signal: AbortSignal.timeout(WAIT_MS),
      });
      if (!res.ok) throw new Error(`error reports ${res.status}`);
    }
    await ctx.runMutation(internal.serverErrors.setCursor, { cursor: read.newCursor });
    return null;
  },
});
