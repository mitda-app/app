// The help centre's search (docs/tech/SITE.md "Help"): in the browser, over the articles the page already has.
import { hayOf, holds, wordsOf } from '../../../../convex/lib/search.ts';
import { HELP, linesOf, plain } from './articles.ts';
import type { HelpArticle } from './types.ts';

/** More answers than this are none. */
const MOST = 8;
/** Words of a question that say nothing about what is asked. */
const FILLER = new Set('wie was wo wann warum wieso ich mein meine meinen meinem mir mich man kann nicht und oder der die das den dem ist ein eine einen mit bei für fuer auf zu es geht how do does did my the can cant not what why where when and or is are with for on to of it get'.split(' '));

/**
 * The articles that answer `query`, best first: how many of its words they hold, then where (the title counts most, the
 * search words next). Whole questions work: filler is left out. An article that
 * holds every word wins; only when none does, half of them are enough.
 */
export function searchHelp(query: string, language: 'de' | 'en'): HelpArticle[] {
  const all = wordsOf(query);
  const telling = all.filter((w) => w[0].replace(/\W/g, '').length > 1 && !FILLER.has(w[0].replace(/\W/g, '')));
  const words = (telling.length ? telling : all).map(([a, b]) => [a.replace(/[?!.,]+$/, ''), b.replace(/[?!.,]+$/, '')] as const).filter((w) => w[0]);
  if (!words.length) return [];
  const found = HELP.map((article) => {
    const text = article[language];
    const [title, extra, body] = [hayOf([text.title]), hayOf([article.words]), hayOf([text.short, ...linesOf(text.body)].map(plain))];
    const points = words.map((w) => (holds(title, w) ? 3 : holds(extra, w) ? 2 : holds(body, w) ? 1 : 0));
    return { article, hits: points.filter(Boolean).length, score: points.reduce<number>((a, b) => a + b, 0) };
  })
    .filter((r) => r.hits * 2 >= words.length && r.hits > 0)
    .sort((a, b) => b.hits - a.hits || b.score - a.score);
  const whole = found.filter((r) => r.hits === words.length);
  return (whole.length ? whole : found).slice(0, MOST).map((r) => r.article);
}
