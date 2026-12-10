/**
 * Which of a page's quick actions show (`DetailActions`): what is there, in the page's fixed order (Route · Folgen ·
 * the one of its kind · Teilen), so a missing one closes up and the others keep their place. One alone is no row: the
 * page keeps that action in its bar.
 */
export function pickActions<T>(all: (T | null | undefined | false | '')[]): T[] {
  const have = all.filter(Boolean) as T[];
  return have.length < 2 ? [] : have;
}
