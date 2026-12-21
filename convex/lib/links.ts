// "Presse & Posts" (docs/tech/LINKS.md): which links we take, and reading a preview from a page's Open Graph tags.
import { fetchableUrl } from './images.ts';

export type Platform = 'instagram' | 'tiktok' | 'web';
export const MAX_LINKS = 10; // per event or place
export const MAX_TITLE = 140;
export const MAX_PAGE_BYTES = 1024 * 1024; // the tags are in <head>; we never read further

const hostOf = (u: URL) => u.hostname.toLowerCase().replace(/^www\.|^m\./, '');

export function platformOf(url: string): Platform {
  const host = hostOf(new URL(url));
  if (host === 'instagram.com' || host === 'instagr.am') return 'instagram';
  if (host === 'tiktok.com' || host.endsWith('.tiktok.com')) return 'tiktok';
  return 'web';
}

/**
 * A pasted link we can store and fetch, else undefined. Instagram and TikTok lose their query (share links carry
 * tracking ids like ?igsh=); other sites lose only utm_* and the fragment.
 */
export function cleanLink(raw: string | undefined) {
  const text = raw?.trim();
  if (!text || text.length > 500 || !fetchableUrl(text)) return undefined;
  const u = new URL(text);
  u.hash = '';
  if (platformOf(text) !== 'web') u.search = '';
  else for (const key of [...u.searchParams.keys()]) if (key.startsWith('utm_')) u.searchParams.delete(key);
  return u.toString();
}

const ENTITIES: Record<string, string> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' };
export function decodeEntities(s: string) {
  return s.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] !== '#') return ENTITIES[e.toLowerCase()] ?? m;
    const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : m;
  });
}

/** The <meta> tags of a page as name → content (property= or name=, attributes in any order). First one wins. */
export function metaTags(html: string) {
  const out = new Map<string, string>();
  // Up to the last '>' only: past it no tag closes, and the pattern would rescan that rest from every '<meta'.
  for (const [tag] of html.slice(0, html.lastIndexOf('>') + 1).matchAll(/<meta\b[^>]*>/gi)) {
    const key = /\b(?:property|name)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1]?.toLowerCase();
    const content = /\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(tag);
    if (key && content && !out.has(key)) out.set(key, decodeEntities(content[1] ?? content[2]).trim());
  }
  return out;
}

const shorten = (s: string) => {
  const one = s.replace(/\s+/g, ' ').trim();
  return one.length > MAX_TITLE ? one.slice(0, MAX_TITLE - 1).trimEnd() + '…' : one;
};

/** '@handle' from an Instagram or TikTok address (/name/p/…, /@name/video/…), if it carries one. */
function handleOf(url: string) {
  let first: string | undefined;
  try {
    first = new URL(url).pathname.split('/').filter(Boolean)[0];
  } catch {
    return undefined; // a page's og:url can be relative or broken
  }
  if (platformOf(url) === 'tiktok') return first?.startsWith('@') ? first : undefined; // vm.tiktok.com/ZM… is a short code
  if (!first || ['p', 'reel', 'reels', 'tv', 'stories', 'explore'].includes(first)) return undefined;
  return '@' + first;
}

export type Preview = { title?: string; source: string; image?: string };

/**
 * What a link card shows, from the page's HTML. Press: the headline only (German press publishers' right allows no
 * more than very short extracts). Instagram: the caption from `NAME on Instagram: "…"`. TikTok: its description, if any.
 */
export function readPreview(html: string, url: string): Preview {
  const meta = metaTags(html);
  const platform = platformOf(url);
  const ogTitle = meta.get('og:title') ?? meta.get('twitter:title');
  const raw = meta.get('og:image') ?? meta.get('og:image:url') ?? meta.get('twitter:image');
  const image = raw && raw.length <= 2000 && fetchableUrl(raw) ? raw : undefined;
  const handle = handleOf(meta.get('og:url') ?? url) ?? handleOf(url);

  if (platform === 'instagram') {
    const m = ogTitle && /^(.*?) (?:on|auf) Instagram(?:: ["“](.*)["”])?/s.exec(ogTitle);
    const caption = m?.[2] ? shorten(m[2]) : undefined;
    return { title: caption || undefined, source: handle ?? (m?.[1] ? shorten(m[1]) : 'Instagram'), image };
  }
  if (platform === 'tiktok') {
    const description = meta.get('og:description');
    const author = ogTitle?.replace(/^TikTok\s*·\s*/, '');
    return { title: description ? shorten(description) : undefined, source: handle ?? (author ? shorten(author) : 'TikTok'), image };
  }
  const headline = ogTitle ?? /<title[^<>]*>([^<]*)<\/title>/i.exec(html)?.[1];
  const title = headline ? shorten(decodeEntities(headline)) : undefined;
  return { title: title || undefined, source: shorten(meta.get('og:site_name') ?? hostOf(new URL(url))), image };
}
