import type { Doc } from '../_generated/dataModel';
import type { MutationCtx } from '../_generated/server';

type Event = Omit<Doc<'securityEvents'>, '_id' | '_creationTime' | 'at'>;

/** Records a security signal for the admin alerts. Rolled back if the mutation throws afterwards: return instead. */
export function logSecurity(ctx: MutationCtx, event: Event) {
  return ctx.db.insert('securityEvents', { ...event, at: Date.now() });
}
