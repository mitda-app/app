// A received mail's HTML as plain blocks the app draws itself (docs/tech/ADMIN.md "Conversations"): headings,
// paragraphs, lists, quotes; bold, italic and links inside. Nothing else of a stranger's HTML ever reaches a screen:
// no styles, scripts, pictures or tracking pixels. The quoted history of a reply is left out.
import { v } from 'convex/values';

import { replaceComments, replaceElements } from './html.ts';

export type Span = { text: string; b?: boolean; i?: boolean; href?: string };
export type Block = { kind: 'p' | 'h' | 'li' | 'quote'; spans: Span[]; ordered?: number };

const MAX_BLOCKS = 300;
const MAX_TEXT = 20_000;
const BLOCK_TAGS = new Set(['p', 'div', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'li', 'ul', 'ol', 'tr', 'table', 'blockquote', 'hr', 'pre', 'section', 'article', 'header', 'footer']);
const VOID = new Set(['br', 'hr', 'img', 'meta', 'link', 'input', 'col', 'wbr']);

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', shy: '', zwnj: '', zwj: '', ndash: '–', mdash: '—', hellip: '…', laquo: '«', raquo: '»', bdquo: '„', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', euro: '€', auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß', copy: '©' };

export function decode(s: string) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '';
    }
    return ENTITIES[e] ?? m;
  });
}

/** An attribute's value, read attribute by attribute: `class=` inside another one's value ("data-x", a title) is no class. */
function attr(attrs: string, name: string) {
  for (const m of attrs.matchAll(/([^\s"'=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) if (m[1].toLowerCase() === name) return decode(m[2] ?? m[3] ?? m[4] ?? '');
  return '';
}

/** Where the quoted history of a reply starts (Gmail, Apple Mail, Outlook, Thunderbird). */
function startsHistory(tag: string, attrs: string) {
  const cls = attr(attrs, 'class');
  const id = attr(attrs, 'id');
  return (
    (tag === 'blockquote' && /cite/i.test(attr(attrs, 'type'))) ||
    /\b(gmail_quote|gmail_attr|moz-cite-prefix|yahoo_quoted|protonmail_quote)\b/.test(cls) ||
    /^(divRplyFwdMsg|appendonsend|stopSpelling)$/.test(id)
  );
}

/** A link we let through: web and mail addresses only. */
function safeHref(href: string) {
  const h = href.trim();
  return /^(https?:\/\/|mailto:)/i.test(h) && h.length <= 2000 ? h : undefined;
}

/** Tags and texts. Past the last '>' only texts: no tag closes there, and the tag pattern would rescan it from every '<'. */
function* tokens(src: string) {
  const end = src.lastIndexOf('>') + 1;
  yield* src.slice(0, end).matchAll(/<(\/?)([a-zA-Z][a-zA-Z0-9]*)([^>]*)>|([^<]+)/g);
  yield* src.slice(end).matchAll(/()()()([^<]+)/g); // the same groups, text only
}

/** The blocks of a mail's HTML, without its quoted history. */
export function blocksOf(html: string): Block[] {
  // Linear steps only (lib/html.ts): the HTML is a stranger's.
  const src = replaceElements(replaceComments(html, ''), /<(head|style|script|title|template|svg)\b[^>]*>/gi, () => '');
  const blocks: Block[] = [];
  let spans: Span[] = [];
  let kind: Block['kind'] = 'p';
  let ordered: number | undefined;
  let bold = 0;
  let italic = 0;
  const links: (string | undefined)[] = [];
  const lists: { ordered: boolean; n: number }[] = [];
  let quote = 0;
  let pre = 0;
  let size = 0;

  const flush = () => {
    // Outer spaces off; a line break at either end too.
    const out = spans.map((s) => ({ ...s }));
    while (out.length && !out[0].text.replace(/^[ \n]+/, '')) out.shift();
    while (out.length && !out.at(-1)!.text.replace(/[ \n]+$/, '')) out.pop();
    if (out.length) {
      out[0].text = out[0].text.replace(/^[ \n]+/, '');
      out.at(-1)!.text = out.at(-1)!.text.replace(/[ \n]+$/, '');
      blocks.push({ kind: quote > 0 && kind === 'p' ? 'quote' : kind, spans: out, ...(ordered !== undefined && { ordered }) });
    }
    spans = [];
    kind = 'p';
    ordered = undefined;
  };
  const add = (text: string) => {
    if (!text || size >= MAX_TEXT) return;
    const t = text.slice(0, MAX_TEXT - size);
    size += t.length;
    const span: Span = { text: t, ...(bold > 0 && { b: true }), ...(italic > 0 && { i: true }) };
    const href = links.findLast((l) => l !== undefined);
    if (href) span.href = href;
    const last = spans.at(-1);
    if (last && last.b === span.b && last.i === span.i && last.href === span.href) last.text += t;
    else spans.push(span);
  };

  for (const m of tokens(src)) {
    if (blocks.length >= MAX_BLOCKS) break;
    const [, close, rawTag, attrs = '', text] = m;
    if (text !== undefined) {
      const t = decode(text);
      add(pre > 0 ? t : t.replace(/\s+/g, ' '));
      continue;
    }
    const tag = rawTag.toLowerCase();
    if (!close && startsHistory(tag, attrs)) break;
    if (tag === 'br') {
      add('\n');
      continue;
    }
    if (tag === 'b' || tag === 'strong') bold += close ? -1 : 1;
    else if (tag === 'i' || tag === 'em') italic += close ? -1 : 1;
    else if (tag === 'a') {
      if (close) links.pop();
      else links.push(safeHref(attr(attrs, 'href')));
    } else if (BLOCK_TAGS.has(tag)) {
      flush();
      if (tag === 'blockquote') quote += close ? -1 : 1;
      else if (tag === 'pre') pre += close ? -1 : 1;
      else if (tag === 'ul' || tag === 'ol') {
        if (close) lists.pop();
        else lists.push({ ordered: tag === 'ol', n: 0 });
      } else if (!close && /^h[1-6]$/.test(tag)) kind = 'h';
      else if (!close && tag === 'li') {
        kind = 'li';
        const list = lists.at(-1);
        if (list?.ordered) ordered = ++list.n;
      }
    }
    if (VOID.has(tag)) continue;
    bold = Math.max(0, bold);
    italic = Math.max(0, italic);
    quote = Math.max(0, quote);
    pre = Math.max(0, pre);
  }
  flush();
  return blocks.slice(0, MAX_BLOCKS);
}

/** A message's `rich` (convex/schema.ts). */
export const richBlocks = v.array(
  v.object({
    kind: v.union(v.literal('p'), v.literal('h'), v.literal('li'), v.literal('quote')),
    ordered: v.optional(v.number()),
    spans: v.array(v.object({ text: v.string(), b: v.optional(v.boolean()), i: v.optional(v.boolean()), href: v.optional(v.string()) })),
  }),
);

/**
 * The formatted version of a mail, when it says what its plain text says: empty, or far longer than the cut text (its
 * quoted history was not recognised), and the plain text is shown alone.
 */
export function richFor(html: string | undefined, cut: string) {
  if (!html || !cut.trim()) return undefined;
  const blocks = blocksOf(html);
  const words = textOfBlocks(blocks).trim();
  return words && words.length <= cut.length * 1.5 + 200 ? blocks : undefined;
}

/** The blocks' words, to compare with the plain text the mail also sent. */
export const textOfBlocks = (blocks: Block[]) => blocks.map((b) => b.spans.map((s) => s.text).join('')).join('\n');
