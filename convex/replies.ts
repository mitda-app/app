// Saved replies (docs/tech/ADMIN.md "Conversations"): an admin's canned texts, `return` for "Zurückgeben", `message` for
// anything else. Placeholders {venue} and {title} are filled by the client with lib/reply.ts `fill` before sending.
import { ConvexError, v } from 'convex/values';

import { mutation, query } from './_generated/server';
import { audit, requireAdmin } from './lib/access';
import { binItem } from './lib/bin';
import { BODY_MAX } from './lib/reply';

const kind = v.union(v.literal('return'), v.literal('message'));

/** All saved replies (or those of one kind), by title. */
export const list = query({
  args: { kind: v.optional(kind) },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const rows = await ctx.db.query('savedReplies').take(500);
    return rows
      .filter((r) => !r.binnedAt && (!args.kind || r.kind === args.kind))
      .sort((a, b) => a.title.localeCompare(b.title, 'de'))
      .map(({ _id, title, body, kind }) => ({ _id, title, body, kind }));
  },
});

/** Creates (no `id`) or updates one. Title 1–80, body 1–4000 characters. */
export const save = mutation({
  args: { id: v.optional(v.id('savedReplies')), title: v.string(), body: v.string(), kind },
  handler: async (ctx, args) => {
    const user = await requireAdmin(ctx);
    const title = args.title.trim();
    const body = args.body.replace(/\r\n?/g, '\n').trim();
    if (!title || title.length > 80 || !body || body.length > BODY_MAX) throw new ConvexError('bad input');
    if (args.id && !(await ctx.db.get(args.id).then((r) => r && !r.binnedAt))) throw new ConvexError('not found');
    const id = args.id ?? (await ctx.db.insert('savedReplies', { title, body, kind: args.kind }));
    if (args.id) await ctx.db.patch(id, { title, body, kind: args.kind });
    await audit(ctx, { user, asAdmin: true }, 'admin.reply.save', { target: id, detail: title });
    return id;
  },
});

/** Into the bin (convex/bin.ts). null: it was not there (any more). */
export const remove = mutation({
  args: { id: v.id('savedReplies') },
  returns: v.union(v.null(), v.object({ binId: v.id('bin'), purgeAt: v.number() })),
  handler: async (ctx, { id }) => {
    const user = await requireAdmin(ctx);
    const r = await ctx.db.get(id);
    return r && !r.binnedAt ? binItem(ctx, { user, asAdmin: true }, 'savedReply', r) : null;
  },
});
