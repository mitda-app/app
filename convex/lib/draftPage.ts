// A Place's page drafted from its own website or Instagram (convex/draftPage.ts, docs/tech/MANAGE.md "The page in one
// go"): which pages are read, which pictures come into question, and what the model is asked. Pure, so node:test loads it.
import { marks } from './extract.ts';
import { cleanImageUrl, fetchableUrl } from './images.ts';
import { VOICE_KEYS } from './profile.ts';
import { DAY } from './time.ts';

/** The cells of the draft, in the order the sheet shows them: a cell appears once it and all before it are settled. */
/** What the site states besides (lib/extract.ts `siteSaid`): shown only where it says something. */
export const MORE_FACTS = ['setting', 'priceLevel', 'tags', 'age', 'booking', 'phone', 'awareness'] as const;
export type MoreFact = (typeof MORE_FACTS)[number];
export const DRAFT_FACTS = ['hours', 'categories', ...MORE_FACTS, 'description', 'picture', 'events'] as const;
export type DraftFact = (typeof DRAFT_FACTS)[number];

/** Whether the draft has a value for a fact. */
export function draftHas(d: { [K in 'hours' | 'categories' | 'description' | 'pictures' | 'events' | 'setting' | 'priceLevel' | 'tags' | 'ageMin' | 'ageMax' | 'bookingUrl' | 'phone' | 'awareness']?: unknown }, f: DraftFact) {
  if (f === 'age') return (d.ageMin ?? d.ageMax ?? null) !== null;
  const value = f === 'picture' ? d.pictures : f === 'booking' ? d.bookingUrl : d[f];
  return Array.isArray(value) ? value.length > 0 : f === 'priceLevel' ? typeof value === 'number' : !!value;
}

export type Source = { url: string; label: string; handle?: string };

/** What was typed into "Website oder Instagram-Name", or null when it is neither. A single word without a dot is a name on Instagram. */
export function sourceOf(raw: string): Source | null {
  const s = raw.trim();
  const handle = (/^(?:https?:\/\/)?(?:www\.)?instagram\.com\/([a-z0-9._]{1,30})\/?(?:[?#].*)?$/i.exec(s) ?? /^@([a-z0-9._]{2,30})$/i.exec(s) ?? /^([a-z0-9_]{2,30})$/i.exec(s))?.[1]?.toLowerCase();
  if (handle) return { url: `https://www.instagram.com/${handle}/`, label: `@${handle}`, handle };
  if (/\s/.test(s) || /instagram\.com/i.test(s)) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(s) ? s.replace(/^http:/i, 'https:') : `https://${s}`);
    return fetchableUrl(url.href) && url.href.length <= 500 ? { url: url.href, label: labelOf(url.href) } : null;
  } catch {
    return null;
  }
}

/** "https://www.bar-ostwind.de/kontakt/" → "bar-ostwind.de/kontakt": a page as the sheet names it. */
export const labelOf = (url: string) => {
  const u = new URL(url);
  return (u.hostname.replace(/^www\./, '') + decodeURI(u.pathname).replace(/\/$/, '')).slice(0, 60);
};

// Which of a site's pages say what we are after, by the words of the link or of its address.
const PAGES = {
  contact: /kontakt|contact|öffnungszeit|oeffnungszeit|opening|hours|anfahrt|besuch/i,
  about: /über uns|ueber-?uns|\babout\b|wer wir|die bar|der laden|das haus|konzept|story/i,
  gallery: /galerie|gallery|fotos|bilder|impressionen/i,
} as const;

/** The page's own subpages worth reading, at most one per kind, on the same host. */
export function subPages(markup: string, base: string): Partial<Record<keyof typeof PAGES, string>> {
  const host = new URL(base).hostname.replace(/^www\./, '');
  const links = [...markup.matchAll(/(?<!!)\[([^[\]]{0,80})\]\(([^)]+)\)/g)].map((m) => ({ text: m[1].trim(), url: m[2].replace(/#.*$/, '') }));
  const own = links.filter((l) => {
    try {
      const u = new URL(l.url);
      return u.hostname.replace(/^www\./, '') === host && u.href !== base && !/\.(pdf|jpe?g|png|webp|zip)$/i.test(u.pathname);
    } catch {
      return false;
    }
  });
  const out: Partial<Record<keyof typeof PAGES, string>> = {};
  for (const kind of ['contact', 'about', 'gallery'] as const) {
    const hit = own.find((l) => (PAGES[kind].test(l.text) || PAGES[kind].test(decodeURI(new URL(l.url).pathname))) && !Object.values(out).includes(l.url));
    if (hit) out[kind] = hit.url;
  }
  return out;
}

export const CANDIDATES = 8; // pictures judged: each is loaded and sent
const NOT_A_PHOTO = /logo|icon|favicon|sprite|avatar|badge|banner-?cookie|placeholder|pixel|payment|sponsor|partner/i;

/** The pictures of the pages that may show the Place, the site's own preview picture first; small thumbnails are left out. */
export function pictureCandidates(pages: readonly { markup: string; preview?: string }[]): string[] {
  const all = [...pages.map((p) => p.preview), ...pages.flatMap((p) => [...marks(p.markup).images])];
  const big = (u: string) => !/-(\d{2,4})x(\d{2,4})\.\w+$/.test(u) || +/-(\d+)x/.exec(u.slice(u.lastIndexOf('/')))![1] >= 400; // WordPress names its thumbnails by size
  return [...new Set(all.flatMap((u) => cleanImageUrl(u) ?? []))].filter((u) => fetchableUrl(u) && !NOT_A_PHOTO.test(u.slice(u.lastIndexOf('/'))) && big(u)).slice(0, CANDIDATES);
}

export type Coming = { title: string; startsAt: number; weekly?: true };

/** What the draft shows of the events a page lists: each once, at its next date, the soonest first. */
export function comingUp(events: readonly { name?: string; title: string; startsAt: number }[]): Coming[] {
  return [...Map.groupBy(events, (e) => (e.name ?? e.title).toLowerCase()).values()]
    .map((list): Coming => {
      const dates = [...list].sort((a, b) => a.startsAt - b.startsAt);
      const weekly = dates.length >= 3 && dates.slice(1).every((e, i) => Math.abs(e.startsAt - dates[i].startsAt - 7 * DAY) < DAY / 2);
      return { title: (dates[0].name ?? dates[0].title).slice(0, 80), startsAt: dates[0].startsAt, ...(weekly && { weekly }) };
    })
    .sort((a, b) => a.startsAt - b.startsAt)
    .slice(0, 20);
}

// --- How the Place writes (read along with its hours and kind) ---

/** Added to the prompt that reads a venue's website (convex/finder.ts `WEBSITE_PROMPT`). "" = not plain from the text. */
export const VOICE_RULE = `- address: how the text speaks to its guests: "du", "ihr" or "sie" (the polite form). "" when it speaks to nobody or mixes them.
- voice: how it writes, only when several sentences of its own show it, else "": "knapp" (short, plain, facts first), "herzlich" (warm, inviting), "frech" (cheeky, jokes).`;
export const VOICE_PROPS = { address: { type: 'string', enum: ['du', 'ihr', 'sie', ''] }, voice: { type: 'string', enum: [...VOICE_KEYS, ''] } };
