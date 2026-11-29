// Trust levels of a venue (docs/tech/ADMIN.md "Trust: three levels"). Pure.
import type { Doc } from '../_generated/dataModel';

export const TRUST_LEVELS = ['new', 'trusted', 'partner'] as const;
export type Trust = (typeof TRUST_LEVELS)[number];
/** Items of a new venue are reviewed until this many were approved. */
export const TRUST_AFTER = 3;

type Organizer = Pick<Doc<'organizers'>, 'approvedCount' | 'trusted' | 'trust' | 'isHouse'>;

/**
 * A venue's level: `trust` when set (by hand, or by a demotion), else the old boolean, else the approvals rule.
 * `new`: items wait for review. `trusted`: live at once, shown to admins afterwards. `partner`: live at once.
 */
export function trustOf(o: Organizer): Trust {
  if (o.isHouse) return 'partner';
  if (o.trust) return o.trust;
  if (o.trusted !== undefined) return o.trusted ? 'trusted' : 'new';
  return o.approvedCount >= TRUST_AFTER ? 'trusted' : 'new';
}

/** One level down; `new` stays `new`. */
export const demoted = (level: Trust): Trust => TRUST_LEVELS[Math.max(0, TRUST_LEVELS.indexOf(level) - 1)];

/** The level a demotion leaves, or null when nothing changes: the house organizer stays `partner`, `new` stays `new`. */
export function demotion(o: Organizer): Trust | null {
  const level = trustOf(o);
  return o.isHouse || level === 'new' ? null : demoted(level);
}

/** The level one more approval leads to by the rule, or null when it stays (a set level, or not there yet). */
export function promotion(o: Organizer): Trust | null {
  const next = trustOf({ ...o, approvedCount: o.approvedCount + 1 });
  return next === trustOf(o) ? null : next;
}

/** What the venue reads in its conversation and its notice when its level changes. */
export const LEVEL_LINE: Record<Trust, string> = {
  new: 'Neue Einträge schauen wir uns ab jetzt wieder an, bevor sie live gehen.',
  trusted: 'Neue Einträge gehen ab jetzt sofort live. Wir schauen sie uns danach an.',
  partner: 'Du bist jetzt Partner: Neue Einträge gehen sofort live.',
};
