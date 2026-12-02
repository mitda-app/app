import { v } from 'convex/values';

import { internalQuery } from './_generated/server';

/**
 * What a round's story sticker may say (docs/tech/SHARING.md "Story"): how many are in and how many seats are left, where
 * they meet when it is a spot at the event. Never a name. Null for an unknown round and for a crew round (it is not
 * open to the people who'd see a story). No viewer: the image is fetched without an account.
 */
export const round = internalQuery({
  args: { id: v.string() },
  handler: async (ctx, { id }) => {
    const roundId = ctx.db.normalizeId('rounds', id);
    const round = roundId ? await ctx.db.get(roundId) : null;
    if (!round || round.crewOnly) return null;
    const accepted = await ctx.db
      .query('roundMembers')
      .withIndex('by_round_status', (q) => q.eq('roundId', round._id).eq('status', 'accepted'))
      .take(round.spots);
    return {
      eventId: round.eventId,
      adult: round.adult,
      people: round.groupSize + accepted.length,
      spotsLeft: Math.max(0, round.spots - accepted.length),
      // A pre-drink place is the round's own business: only the spots at the event go on a story.
      meet: (round.meet ?? 'entrance') === 'place' ? null : ((round.meet ?? 'entrance') as 'entrance' | 'bar'),
    };
  },
});
