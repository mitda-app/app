// The answers of the partner pages' form (ask.tsx) as lines of text. Pure, so node:test loads it.

export type AskStep = { id: string; options: readonly string[]; multi?: boolean; /** Short words, several in a row. */ small?: boolean } | { id: string; fields: readonly { id: string; optional?: boolean }[] };
/** Step to picked options. */
export type Answers = Record<string, readonly string[]>;

/** The last step of every form. */
export const CONTACT = { id: 'contact', fields: [{ id: 'name' }, { id: 'email' }, { id: 'phone', optional: true }] } satisfies AskStep;

// These have an argument of their own in the mutations (convex/requests.ts, convex/enquiries.ts).
const OWN = new Set(['give', 'email', 'phone', 'name', 'brand', 'organizer', 'venue', 'where', 'event']);

/** One line per answered question and per typed field without an argument of its own; what was skipped is left out. */
export function note(steps: readonly AskStep[], answers: Answers, form: Record<string, string>, say: { question: (step: string) => string; option: (step: string, option: string) => string; field: (id: string) => string }) {
  return steps
    .flatMap((s) => {
      if (OWN.has(s.id)) return [];
      if ('fields' in s) return s.fields.flatMap(({ id }) => (OWN.has(id) || !form[id]?.trim() ? [] : [`${say.field(id)}: ${form[id].trim()}`]));
      // In the order they were offered, not the order they were tapped.
      const picked = s.options.filter((o) => answers[s.id]?.includes(o));
      return picked.length ? [`${say.question(s.id)} ${picked.map((o) => say.option(s.id, o)).join(', ')}`] : [];
    })
    .join('\n');
}

/** A name from a link we sent (`?brand=`, docs/tech/SITE.md "Personal links"): one line, short enough for a headline. */
export const linkName = (value?: string | string[]) =>
  [value ?? ''].flat()[0].replace(/[\s\p{Cc}]+/gu, ' ').trim().slice(0, 40).trim();
