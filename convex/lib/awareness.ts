// Awareness and safe-space signals on places and events: the fixed list and the approval rule (docs/tech/MANAGE.md).
// Pure, shared with the client. Our users are 14–27: a false "safe" claim does real harm, so a venue's claim waits for an admin.
import { ConvexError } from 'convex/values';

/** The only claims there are; no free text. Copy: src/i18n/awareness.ts. */
export const AWARENESS = ['awareness_team', 'awareness_concept', 'queer_friendly', 'approachable', 'free_water', 'quiet_room'] as const;
export type AwarenessKey = (typeof AWARENESS)[number];

type List = readonly string[] | null | undefined;

/** The known keys found in any of the lists, each once, in the list's order. */
export const signals = (...lists: List[]): AwarenessKey[] => AWARENESS.filter((k) => lists.some((l) => l?.includes(k)));

/** Whether a card gets the "Awareness" badge: the event's own signals or its place's. */
export const hasSignal = (...docs: ({ awareness?: string[] } | null | undefined)[]) => docs.some((d) => signals(d?.awareness).length > 0);

const some = (keys: AwarenessKey[]) => (keys.length > 0 ? keys : undefined);

/**
 * What a save does with the ticked signals. Ticks that are in `approved` (already live, or checked before) stay or go
 * live; anything new waits in `awarenessPending`; an unticked signal is gone at once. Admins publish everything.
 * Empty lists are stored as unset (the queue's index relies on that), and a new save drops the last rejection's reason.
 */
export function claim(wanted: string[], approved: List[], asAdmin: boolean) {
  if (wanted.some((k) => !(AWARENESS as readonly string[]).includes(k))) throw new ConvexError('bad awareness');
  const all = signals(wanted);
  const ok = signals(...approved);
  const live = asAdmin ? all : all.filter((k) => ok.includes(k));
  return { awareness: some(live), awarenessPending: some(all.filter((k) => !live.includes(k))), awarenessNote: undefined };
}

/** For the venue's forms: `awareness` = every tick (live and waiting), `awarenessPending` = the part that waits. */
export const formState = (doc: { awareness?: string[]; awarenessPending?: string[]; awarenessNote?: string }) => ({
  awareness: signals(doc.awareness, doc.awarenessPending),
  awarenessPending: signals(doc.awarenessPending),
  awarenessNote: doc.awarenessNote ?? null,
});

/** An admin's decision on the waiting signals: approval adds them to the live ones, a rejection only keeps its reason. */
export function decided(doc: { awareness?: string[]; awarenessPending?: string[] }, approve: boolean, reason?: string) {
  return {
    awareness: some(signals(doc.awareness, approve ? doc.awarenessPending : undefined)),
    awarenessPending: undefined,
    awarenessNote: approve ? undefined : reason,
  };
}
