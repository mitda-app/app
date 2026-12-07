/** The search tab's "Zuletzt gesucht": the newest first, kept on this device only and never sent anywhere. */
export const RECENT_MAX = 5;

/** `by`: the account the list was made under (null = signed out), so signing out or another account starts empty. */
export type Recent = { by: string | null; list: readonly string[] };
export const NO_RECENT: Recent = { by: null, list: [] };

/** What the device kept, or nothing when it is missing or not this shape. */
export function parseRecent(raw: unknown): Recent {
  const r = raw as Partial<Recent> | null;
  if (!r || typeof r !== 'object' || !Array.isArray(r.list)) return NO_RECENT;
  return { by: typeof r.by === 'string' ? r.by : null, list: r.list.filter((x) => typeof x === 'string').slice(0, RECENT_MAX) };
}

/** A search goes to the top; the same words again (in any case) move up instead of listing twice. */
export function remember(list: readonly string[], text: string): readonly string[] {
  const words = text.trim();
  if (!words) return list;
  return [words, ...list.filter((x) => x.toLowerCase() !== words.toLowerCase())].slice(0, RECENT_MAX);
}

export const forget = (list: readonly string[], text: string) => list.filter((x) => x !== text);

/**
 * The list for who is here now (`me`: the account's id, null signed out). A guest's list goes along into the account;
 * signing out, or another account on this device, empties it. Returns the same object when nothing changes.
 */
export function ownedBy(recent: Recent, me: string | null): Recent {
  if (recent.by === me) return recent;
  return recent.by === null ? { ...recent, by: me } : { by: me, list: [] };
}
