// Search everywhere (docs/tech/ADMIN.md "Shape"): the hits of `adminSearch.find`, grouped by kind, and where each one leads.
// Pure, so `node --test` runs it (hits.test.ts).

export const KINDS = ['page', 'action', 'venue', 'place', 'event', 'deal', 'user', 'source', 'flag'] as const;
export type Kind = (typeof KINDS)[number];
export type Hit = { kind: Kind; id: string; title: string; subtitle: string | null; organizerId: string | null; status: string | null; /** Its photo; undefined from a backend that does not send it yet. */ image?: string | null; categories?: string[]; /** A page's or action's own icon and address (`local`). */ icon?: string; path?: string };

/** The icon (a key of `icons` in the theme) in front of each kind's rows. */
export const KIND_ICON = { venue: 'store', place: 'place', event: 'calendar', deal: 'deal', user: 'person', page: 'list', action: 'add', source: 'language', flag: 'power' } as const satisfies Record<Kind, string>;

/** One group per kind that has hits, in the order of `KINDS`; the server's order within a kind stays. */
export function groupHits(hits: readonly Hit[]) {
  return KINDS.map((kind) => ({ kind, hits: hits.filter((h) => h.kind === kind) })).filter((g) => g.hits.length > 0);
}

/**
 * Where a hit opens: each on its own admin page. A deal has none: it opens in its venue's form.
 * shortcut: a deal without a venue goes to Programm's deals (the hit carries no place to open); add `placeId` to the hit when that happens.
 */
export function hitPath(hit: Hit) {
  if (hit.path) return hit.path;
  const org = hit.organizerId;
  switch (hit.kind) {
    case 'venue':
      return `/manage/admin/organizer/${hit.id}`;
    case 'place':
      return `/manage/admin/place/${hit.id}`;
    case 'event':
      return `/manage/admin/event/${hit.id}`;
    case 'deal':
      return org ? `/manage/${org}/deal/${hit.id}` : '/manage/admin/program?view=deals';
    case 'source':
      return `/manage/admin/source/${hit.id}`;
    case 'flag':
      return '/manage/admin/flags';
    case 'page':
    case 'action':
      return '/manage/admin';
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
