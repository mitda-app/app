// Instagram as a source (docs/tech/FINDS.md "Instagram"): a venue's latest posts, read through Meta's official API
// (Business Discovery) and turned into a small page, so the same reader and the same check as for a website apply.
// Meta's terms: we keep the facts and the link to the post; captions and pictures are read and never stored.
import type Anthropic from '@anthropic-ai/sdk';

import { env } from './env.ts';
import { fetchChecked } from './fetchChecked.ts';
import { claude, type Meter } from './reader.ts';
import { DAY } from './time.ts';

const RECENT = 30 * DAY; // older posts announce nothing that is still ahead
const MAX_POSTS = 12;
const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // 5.3 MB as base64: Claude takes up to 10 MB a picture
// Claude takes 128 MB a request; this is for memory, as the posts are read side by side (convex/finder.ts).
const MAX_POST_BASE64 = 16 * 1024 * 1024;
// Over 20 pictures in one request, each must stay under a smaller size (Claude's "many-image" limit): never ask with more.
const MAX_POST_IMAGES = 20;
const TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']; // what Claude reads

export const isInstagram = (url: string) => /^https?:\/\/(www\.)?instagram\.com\//i.test(url.trim());
/** The account a source's address names: instagram.com/clubatomino → clubatomino. A post's or reel's address names none. */
export const instagramHandle = (url: string) => /^https?:\/\/(?:www\.)?instagram\.com\/([a-z0-9._]{1,30})\/?(?:[?#].*)?$/i.exec(url.trim())?.[1];

export type Post = { id: string; caption: string; permalink: string; images: string[] };
type Media = { id: string; caption?: string; media_type?: string; media_url?: string; permalink: string; timestamp: string; children?: { data?: Media[] } };

/** What the editors would say about every Instagram source, put in front of their own notes. */
export const INSTAGRAM_NOTE = `This is not a web page: these are the latest Instagram posts of one venue, each with its caption and the text that stands on its pictures. Take an event only when its post states a calendar date (a day and a month); "this Saturday" alone is not enough. An event's link is the link of its post. A post that looks back at a past night is no event.`;

/** The account's posts of the last 30 days, newest first. Throws `no instagram key` and `instagram <code>` (Meta's error code). */
export const instagramPosts = async (handle: string, now: number) => (await instagramAccount(handle, now)).posts;

/** The same with what the account says about itself: its bio and the website it links (convex/draftPage.ts). */
export async function instagramAccount(handle: string, now: number): Promise<{ bio: string; website?: string; posts: Post[] }> {
  if (!env.INSTAGRAM_TOKEN || !env.INSTAGRAM_USER_ID) throw new Error('no instagram key');
  const fields = `business_discovery.username(${handle}){biography,website,media.limit(${MAX_POSTS}){id,caption,media_type,media_url,permalink,timestamp,children{media_type,media_url}}}`;
  const res = await fetch(`https://graph.facebook.com/v27.0/${env.INSTAGRAM_USER_ID}?fields=${encodeURIComponent(fields)}`, {
    headers: { Authorization: `Bearer ${env.INSTAGRAM_TOKEN}` },
    signal: AbortSignal.timeout(30_000),
  });
  const body = (await res.json().catch(() => null)) as { business_discovery?: { biography?: string; website?: string; media?: { data?: Media[] } }; error?: { code?: number } } | null;
  if (!res.ok || !body?.business_discovery) throw new Error(`instagram ${body?.error?.code ?? res.status}`);
  const posts = (body.business_discovery.media?.data ?? [])
    .filter((m) => Date.parse(m.timestamp) > now - RECENT)
    .map((m) => ({
      id: m.id,
      caption: m.caption ?? '',
      permalink: m.permalink,
      // A video carries no picture address; a carousel's pictures are its slides.
      images: [m, ...(m.children?.data ?? [])].flatMap((x) => (x.media_type === 'IMAGE' && x.media_url ? [x.media_url] : [])),
    }));
  return { bio: body.business_discovery.biography ?? '', website: body.business_discovery.website, posts };
}

const FLYER_PROMPT = `You are given the pictures of one Instagram post of a venue, often event flyers. Write down every piece of text that stands on them, exactly as written, in reading order, one line per line of text. Keep dates, times, prices and names character for character. Add nothing, explain nothing, guess nothing: text you cannot read is left out. No text at all: an empty string.`;
const FLYER_SCHEMA = { type: 'object', properties: { text: { type: 'string' } }, required: ['text'], additionalProperties: false };

/** The body, null once it passes `max` bytes: read piece by piece, so a huge picture is never held whole. */
async function readUpTo(res: Response, max: number) {
  if (Number(res.headers.get('content-length') ?? 0) > max || !res.body) return null;
  const parts: Uint8Array[] = [];
  let size = 0;
  const reader = res.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      return null;
    }
    parts.push(value);
  }
  const out = new Uint8Array(size);
  parts.reduce((at, p) => (out.set(p, at), at + p.byteLength), 0);
  return out;
}

/** A file as the model takes it (inline, base64); [] for a type it does not know. */
export function imagePart(bytes: Uint8Array, type: string): Anthropic.ImageBlockParam[] {
  if (!TYPES.includes(type)) return [];
  let raw = '';
  for (let i = 0; i < bytes.length; i += 0x8000) raw += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); // in pieces: one call cannot take them all
  return [{ type: 'image', source: { type: 'base64', media_type: type as Anthropic.Base64ImageSource['media_type'], data: btoa(raw) } }];
}

/** A picture on the web for the model; [] when it cannot be had. Also convex/maps.ts `bestPhoto`. */
export async function picture(url: string, max = MAX_IMAGE_BYTES): Promise<Anthropic.ImageBlockParam[]> {
  const got = await fetchChecked(url, {});
  const type = (got?.res.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
  if (!got?.res.ok || !TYPES.includes(type)) return [];
  const bytes = await readUpTo(got.res, max).catch(() => null);
  return bytes ? imagePart(bytes, type) : [];
}

/** The text on a post's pictures, as the model reads it ('' for none). What it says is then checked like a page's text. */
export async function flyerText(images: string[], meter: Meter) {
  // One picture at a time, up to what one request may carry: the posts are read side by side (convex/finder.ts), so
  // all their pictures at once would be ~120 held in memory.
  const parts: Anthropic.ImageBlockParam[] = [];
  let size = 0;
  for (const url of images.slice(0, MAX_POST_IMAGES)) {
    const [part] = await picture(url);
    if (part?.source.type !== 'base64') continue;
    if ((size += part.source.data.length) > MAX_POST_BASE64) break;
    parts.push(part);
  }
  if (parts.length === 0) return '';
  const said = await claude<{ text?: unknown }>('flyer', FLYER_PROMPT, [{ type: 'text', text: 'The pictures of one post:' }, ...parts], FLYER_SCHEMA, { meter });
  return typeof said.text === 'string' ? said.text : '';
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** The posts as a page the reader takes: per post its link, its caption and the text on its pictures (`flyers`, same order). */
export const postsHtml = (posts: Post[], flyers: string[]) =>
  posts.map((p, i) => `<article><p><a href="${esc(p.permalink)}">Instagram-Post</a></p><p>${esc(p.caption)}</p><p>${esc(flyers[i] ?? '')}</p></article>`).join('\n');
