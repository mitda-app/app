/** Shorter queries match nearly everything. */
export const MIN_QUERY = 2;

/** Lowercase, no accents, ß → ss: "cafe" finds "Café", "strasse" finds "Straße". */
export const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss');

/** Every word of the query appears somewhere in the fields. Word parts count ("garten" finds "Biergarten"). An empty query matches. */
export function matches(query: string, fields: (string | undefined)[]) {
  const hay = fold(fields.filter(Boolean).join(' '));
  return fold(query)
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => hay.includes(word));
}
