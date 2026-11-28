// The update gate's question (convex/lib/compat.ts). FROZEN forever: every build ever shipped calls `check` with these
// args and reads this shape, so its name, args and return value never change. Add a new function instead.
import { query } from './_generated/server';
import { MIN_API_LEVEL } from './lib/compat';

/** The oldest client API level the backend still serves. Public: it runs before anyone signs in. */
export const check = query({
  args: {},
  handler: async () => ({ min: MIN_API_LEVEL }),
});
