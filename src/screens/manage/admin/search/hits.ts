// Search everywhere (docs/tech/ADMIN.md "Shape"): the hits of `adminSearch.find`, grouped by kind, and where each one leads.
// Pure, so `node --test` runs it (hits.test.ts).

export const KINDS = ['venue', 'place', 'event', 'deal', 'user'] as const;
export type Kind = (typeof KINDS)[number];
export type Hit = { kind: Kind; id: string; title: string; subtitle: string | null; organizerId: string | null; status: string | null };

/** The icon (a key of `icons` in the theme) in front of each kind's rows. */
export const KIND_ICON = { venue: 'store', place: 'place', event: 'calendar', deal: 'deal', user: 'person' } as const satisfies Record<Kind, string>;

/** One group per kind that has hits, in the order of `KINDS`; the server's order within a kind stays. */
export function groupHits(hits: readonly Hit[]) {
  return KINDS.map((kind) => ({ kind, hits: hits.filter((h) => h.kind === kind) })).filter((g) => g.hits.length > 0);
}

/**
 * Where a hit opens. An event or deal opens in its venue's form; an event without one has only its public page.
 * shortcut: a deal without a venue goes to Inhalte (the hit carries no place to open); add `placeId` to the hit when that happens.
 */
export function hitPath(hit: Hit) {
  const org = hit.organizerId;
  switch (hit.kind) {
    case 'venue':
      return `/manage/admin/organizer/${hit.id}`;
    case 'place':
      return `/manage/admin/place/${hit.id}`;
    case 'event':
      return org ? `/manage/${org}/event/${hit.id}` : `/e/${hit.id}`;
    case 'deal':
      return org ? `/manage/${org}/deal/${hit.id}` : '/manage/admin/content';
    case 'user': {
      // The users list searches by name: the name finds the row, the id opens it. A user without a name has '–'.
      const q = hit.title && hit.title !== '–' ? `&q=${encodeURIComponent(hit.title)}` : '';
      return `/manage/admin/users?user=${hit.id}${q}`;
    }
  }
}

/** The status worth a badge, as an i18n key: what waits or is off. Live, active and plain accounts get none. */
export function hitBadge(status: string | null): { key: string; muted: boolean } | undefined {
  if (status === 'pending' || status === 'rejected' || status === 'admin') return { key: `manage.shell.${status}`, muted: false };
  if (status === 'draft' || status === 'paused' || status === 'cancelled' || status === 'hidden') return { key: `manage.shell.${status}`, muted: true };
  if (status === 'suspended' || status === 'banned') return { key: `manage.admin.${status}`, muted: true };
  return undefined;
}
