// The way through the admin's things as the address holds it (./thing.tsx, docs/tech/ADMIN.md "Rework v6"): `via=place:abc,source:def`.
// Pure, tested.
import type { RelKind as Known } from '../../../../convex/relations.ts';

/** Everything the panel can open. The first ones have relations of their own (convex/relations.ts). */
export type RelKind = Known | 'announcement' | 'legal' | 'miss' | 'log';
export type Thing = { kind: RelKind; id: string };

const KINDS: Record<RelKind, true> = { event: true, place: true, venue: true, deal: true, series: true, source: true, user: true, guide: true, drop: true, link: true, campaign: true, thread: true, job: true, flag: true, mail: true, announcement: true, legal: true, miss: true, log: true };

/** `event:abc`. A job or a searched word may have a space, a comma or a colon in its id. */
export const thingKey = ({ kind, id }: Thing) => `${kind}:${encodeURIComponent(id)}`;

const decoded = (id: string) => {
  try {
    return decodeURIComponent(id);
  } catch {
    return id; // typed by hand: a lone "%"
  }
};

/** The things of an address, unknown kinds and halves left out. */
export function parseTrail(via: string | undefined): Thing[] {
  return (via ?? '').split(',').flatMap((part) => {
    const at = part.indexOf(':');
    const [kind, id] = [part.slice(0, at), part.slice(at + 1)];
    return at > 0 && id && Object.hasOwn(KINDS, kind) ? [{ kind: kind as RelKind, id: decoded(id) }] : [];
  });
}

/** One step further. A thing already on the way: back to it, not round in circles. */
export function stepTo(trail: readonly Thing[], next: Thing): Thing[] {
  const at = trail.findIndex((step) => thingKey(step) === thingKey(next));
  return at >= 0 ? trail.slice(0, at + 1) : [...trail, { kind: next.kind, id: next.id }];
}
