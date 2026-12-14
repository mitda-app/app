// Curated lists (docs/tech/GUIDES.md): the words of a list's second line and of an author's link. Pure.

/**
 * Which word counts a list's entries: "7 Places" when every entry is a place; with an event among them, or while the
 * card does not say (`events` unknown), the neutral "7 Sachen".
 */
export const countWord = (events: number | undefined) => (events === 0 ? 'places' : 'things');

/** "Mara · Barkeeperin": who wrote a list, on a row. The house has no role and keeps its whole name. */
export const byText = (author: { first: string; role: string }) => [author.first, author.role].filter(Boolean).join(' · ');

/** "instagram.com/mara" → "instagram.com": what an author's one link says on its row. */
export const linkLabel = (url: string) => url.replace(/^https?:\/\/(www\.)?/i, '').split(/[/?#]/)[0];

export const guidePath = (slug: string) => `/lists/${slug}`;
export const authorPath = (slug: string) => `/by/${slug}`;

/**
 * The start page's band: up to three lists, two by locals and one by the house when there are both, else whatever
 * there is. Each group comes newest check first.
 */
export const bandPicks = <T>(lists: { people: readonly T[]; house: readonly T[] }): T[] =>
  [...lists.people.slice(0, 2), ...lists.house.slice(0, 1), ...lists.people.slice(2), ...lists.house.slice(1)].slice(0, 3);
