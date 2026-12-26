// What mailbox providers report about mails in our name (docs/tech/MAIL.md "DMARC"): kept 90 days, shown in Zahlen.
import { v } from 'convex/values';

import { internalMutation, type QueryCtx } from './_generated/server';
import { standing } from './lib/dmarc';
import { env } from './lib/env';
import { DAY } from './lib/time';
import { dmarcReport } from './schema';

export const keep = internalMutation({
  args: { report: v.object(dmarcReport) },
  returns: v.null(),
  handler: async (ctx, { report }) => {
    const now = Date.now();
    const ours = /@([^>\s]+)/.exec(env.AUTH_EMAIL_FROM)?.[1]?.toLowerCase();
    if (report.domain !== ours || report.to < now - 90 * DAY || report.to > now + 2 * DAY) return null;
    const seen = await ctx.db.query('dmarcReports').withIndex('by_report', (q) => q.eq('reportId', report.reportId).eq('org', report.org)).first();
    if (!seen) await ctx.db.insert('dmarcReports', report);
    return null;
  },
});

/** Where we stand over the last 30 days, and who failed. */
export const dmarcNow = async (ctx: QueryCtx, now: number) => standing(await ctx.db.query('dmarcReports').withIndex('by_to', (q) => q.gt('to', now - 30 * DAY)).take(1000));
