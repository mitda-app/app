// Where an event's entry comes from, as a guest may read it (the event page's footer). Pure.

/**
 * `events.source` is an internal value: 'sample', 'manual' (our team typed it in), 'organizer' (the venue did), or the
 * name of the source it was found at. A guest reads a role, a name, or for a hand-typed entry the site it links to;
 * nothing where none of these says anything.
 */
export function sourceOf(source: string, url?: string | null): { kind: 'sample' | 'organizer' } | { name: string } | null {
  if (source === 'sample' || source === 'organizer') return { kind: source };
  if (source !== 'manual') return source ? { name: source } : null;
  try {
    return url ? { name: new URL(url).hostname.replace(/^www\./, '') } : null;
  } catch {
    return null;
  }
}
