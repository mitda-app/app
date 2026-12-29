// What a page lists on the web and in the app alike, by the keys of its texts: a new one here shows in both.
export const PRESS_TEXTS = ['short', 'middle', 'long'] as const;
export const PRESS_FACTS = ['name', 'what', 'stage', 'where', 'who', 'price', 'money', 'languages'] as const;

/** The company's small facts on /about. */
export const FIRM = [
  { key: 'founded', icon: 'person' },
  { key: 'built', icon: 'settings' },
  { key: 'server', icon: 'shield' },
  { key: 'reply', icon: 'mail' },
] as const;

/** The questions under each partner page. */
export const PARTNER_FAQ = {
  brand: ['cost', 'goods', 'age', 'ad'],
  org: ['cost', 'place', 'change'],
  places: ['bound', 'staff', 'bargain', 'age', 'plain'],
} as const;
