// What a place or an event is like, on its page (src/components/facts.tsx): the chapters of the page, the facts as
// chips and tiles, and the sheet a tap opens. Keys of `tag`: the place tags we have words for (convex/schema.ts `tags`).
export const de = {
  // The page in four parts, each named by the question it answers (owner, 2026-12-01).
  chapter: {
    about: 'Worum geht’s?',
    fit: 'Passt das zu mir?',
    where: 'Wann und wo',
    more: 'Mehr',
  },
  // On the awareness block: it opens the sheet with what each signal means.
  more: 'Was heißt das?',
  // The glance chip when there is an awareness team; else it says `awareness.badge`.
  awarenessTeam: 'Awareness-Team',
  tag: {
    solo: { label: 'Auch solo gut', hint: 'Hier kommt man leicht ins Gespräch: Wer allein kommt, bleibt nicht lange allein.' },
    alcohol_free_friendly: { label: 'Alkoholfreie Drinks', hint: 'Mehr als Cola und Wasser: Es gibt eine gute Auswahl ohne Alkohol.' },
    student: { label: 'Studi-freundlich', hint: 'Preise und Stimmung passen zu einem Studi-Budget.' },
    free: { label: 'Eintritt frei', hint: 'Rein kommst du ohne Eintritt. Du zahlst nur, was du trinkst oder isst.' },
  },
};

export const en: typeof de = {
  chapter: {
    about: 'What’s it about?',
    fit: 'Is it for me?',
    where: 'When and where',
    more: 'More',
  },
  more: 'What does that mean?',
  awarenessTeam: 'Awareness team',
  tag: {
    solo: { label: 'Good on your own', hint: 'Easy to get talking here: come alone and you won’t stay alone for long.' },
    alcohol_free_friendly: { label: 'Alcohol-free drinks', hint: 'More than cola and water: a good choice of drinks without alcohol.' },
    student: { label: 'Student-friendly', hint: 'Prices and vibe fit a student budget.' },
    free: { label: 'Free entry', hint: 'Getting in costs nothing. You only pay for what you drink or eat.' },
  },
};
