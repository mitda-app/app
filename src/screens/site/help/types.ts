// The shape of a help article (docs/tech/SITE.md "Help"). Plain data: the page, the search, the sitemap and the test read it.
import type { icons } from '@/constants/theme';

export type HelpTopic = 'start' | 'plan' | 'deals' | 'out' | 'account' | 'partners';
type IconName = keyof typeof icons;

/**
 * What a step shows under its text: the one thing to press or to hold up, never a rebuilt screen, and only where it helps
 * (owner, 2026-12-29). `to`: once the app is out the button really leads there; without it, it is a picture.
 */
export type See = { kind: 'button'; label: string; icon?: IconName; to?: string } | { kind: 'hold'; label: string } | { kind: 'sign'; word: string; name: string };
export type HelpBlock =
  /** The whole thing as one line of two or three stretches: what stands big, its name, one sentence. `span`: how long each is. */
  | { kind: 'time'; title: string; parts: readonly (readonly [string, string, string])[]; span?: readonly number[] }
  | { kind: 'steps'; title?: string; steps: readonly { title: string; text: string; see?: See }[] }
  /** What the screen says, what it means, what to do. */
  | { kind: 'look'; title: string; rows: readonly (readonly [string, string, string])[] }
  /** `rows`: the label, then one cell per head; '+' is a check, '-' a dash. `best`: the lit column. */
  | { kind: 'table'; title: string; heads: readonly string[]; rows: readonly (readonly string[])[]; best?: number }
  /** The one thing that costs something when it is missed. At most one per article. */
  | { kind: 'watch'; icon: IconName; title: string; text: string }
  /** The monthly cap as bars, without a number: nothing here knows a price (docs/PRODUCT.md §12.1). */
  | { kind: 'cap'; title: string; label: string; cap: string; none: string; many: string; foot: string }
  /** What else can matter, each under its own short question. */
  | { kind: 'notes'; notes: readonly (readonly [string, string])[] };

/** `short` answers the question by itself. `cta`: the one action at the end. */
export type HelpText = { title: string; short: string; needs?: readonly (readonly [IconName, string])[]; body: readonly HelpBlock[]; cta?: { title: string; line: string; label: string } };
export type HelpArticle = {
  slug: string;
  topic: HelpTopic;
  /** Words people search with that the text does not say, in both languages. */
  words?: string;
  /** Where the action leads. Before the app is out the site offers the waitlist in its place, unless `early`. */
  to?: string;
  /** `to` is a public page, or something an account needs at any time: it is linked before the launch too. */
  early?: true;
  /** A page of the public site to read on. */
  read?: '/legal/partners' | '/legal/privacy' | '/for-places' | '/for-organizers';
  /** The two articles that come next. */
  next: readonly string[];
  de: HelpText;
  en: HelpText;
};
