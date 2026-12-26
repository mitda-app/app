'use node';

// A DMARC report arrived (convex/inbound.ts `accept`): its file is read and kept as numbers (convex/dmarc.ts). Node for zlib.
import { v } from 'convex/values';

import { internal } from './_generated/api';
import { internalAction } from './_generated/server';
import { readReport } from './lib/dmarc';
import { env } from './lib/env';
import { unpack } from './lib/unpack';

const FILE_MAX = 1024 * 1024;

export const read = internalAction({
  args: { emailId: v.string() },
  returns: v.null(),
  handler: async (ctx, { emailId }) => {
    const list = await fetch(`https://api.resend.com/emails/receiving/${encodeURIComponent(emailId)}/attachments`, { headers: { Authorization: `Bearer ${env.RESEND_API_KEY}` }, signal: AbortSignal.timeout(10_000) });
    if (!list.ok) throw new Error(`dmarc report not read (${list.status})`);
    const { data = [] } = (await list.json()) as { data?: { download_url?: string; size?: number }[] };
    for (const a of data.filter((x) => (x.size ?? 0) <= FILE_MAX).slice(0, 3)) {
      if (!a.download_url) continue;
      try {
        const file = new Uint8Array(await (await fetch(a.download_url, { signal: AbortSignal.timeout(30_000) })).arrayBuffer());
        const report = file.byteLength <= FILE_MAX ? readReport(unpack(file)) : null;
        if (report) await ctx.runMutation(internal.dmarc.keep, { report });
      } catch (e) {
        console.warn('dmarc: not a report', (e as Error).message); // anyone can write to this address
      }
    }
    return null;
  },
});
