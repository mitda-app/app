// The help centre's articles (docs/tech/SITE.md "Help"): plain data, so the page, the search, the sitemap and the test read
// one list. The texts are in topics/, one file per topic, their shape in types.ts. Every step names the button as the app
// does: change the app, change the line. `*…*` is a button or a place to tap. Guests are "du".
import { account } from './topics/account.ts';
import { deals } from './topics/deals.ts';
import { out } from './topics/out.ts';
import { partners } from './topics/partners.ts';
import { plan } from './topics/plan.ts';
import { start } from './topics/start.ts';
import type { HelpArticle, HelpTopic } from './types.ts';

export const HELP_TOPICS: readonly HelpTopic[] = ['start', 'plan', 'deals', 'out', 'account', 'partners'];
/** What stands under "Oft gefragt". */
export const HELP_TOP = ['no-account', 'start-a-vote', 'redeem-a-deal', 'no-sign-in-mail', 'last-ride-home', 'delete-account'] as const;

export const HELP: readonly HelpArticle[] = [...start, ...plan, ...deals, ...out, ...account, ...partners];

export const helpPath = (slug: string) => `/help/${slug}`;
export const isTopic = (slug: string): slug is HelpTopic => (HELP_TOPICS as readonly string[]).includes(slug);
export const articleOf = (slug: string) => HELP.find((a) => a.slug === slug);
export const inTopic = (topic: HelpTopic) => HELP.filter((a) => a.topic === topic);

/** What is no text in the data: names of blocks and icons, paths. */
const NOT_TEXT = new Set(['kind', 'icon', 'to']);
/** Every line a reader sees in an article's body, without the icons and a table's checks and dashes. */
export function linesOf(node: unknown): string[] {
  if (typeof node === 'string') return node === '+' || node === '-' ? [] : [node];
  if (Array.isArray(node)) return node.flatMap(linesOf);
  return node && typeof node === 'object' ? Object.entries(node).flatMap(([key, v]) => (NOT_TEXT.has(key) ? [] : linesOf(v))) : [];
}
/** A text without its marks, for the search. */
export const plain = (s: string) => s.replace(/\*/g, '');
