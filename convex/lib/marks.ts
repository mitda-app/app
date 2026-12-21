// The formatting of what we write (docs/tech/MAIL.md "Formatting"): marks typed into the text, read into the same
// blocks a received mail has (lib/mailHtml.ts), so the conversation and the mail draw both alike. **bold**, *italic*,
// [text](address), lines starting "- " or "1. " (a list), "# " (a heading), "> " (a quote). Pure: node:test loads it,
// and the composer reads the same blocks for its preview.
import type { Block, Span } from './mailHtml.ts';

// shortcut: marks do not nest (bold inside a link stays as typed); a real parser once someone needs it.
const INLINE = /\[([^\]\n]+)\]\(((?:https?:\/\/|mailto:)[^\s)]+)\)|\*\*([^*\n]+)\*\*|\*([^*\s](?:[^*\n]*[^*\s])?)\*/g;

function spansOf(text: string): Span[] {
  const spans: Span[] = [];
  const push = (s: Span) => void (s.text && spans.push(s));
  let at = 0;
  for (const m of text.matchAll(INLINE)) {
    push({ text: text.slice(at, m.index) });
    push(m[1] ? { text: m[1], href: m[2] } : m[3] ? { text: m[3], b: true } : { text: m[4], i: true });
    at = m.index + m[0].length;
  }
  push({ text: text.slice(at) });
  return spans;
}

/** The text as blocks: a blank line ends a paragraph, a line break inside one stays. */
export function blocksOf(text: string): Block[] {
  const out: Block[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) out.push({ kind: 'p', spans: spansOf(para.join('\n')) });
    para = [];
  };
  for (const line of text.replace(/\r\n?/g, '\n').split('\n')) {
    const li = line.match(/^\s*(-|\d{1,3}\.)\s+(\S.*)$/);
    const h = line.match(/^#{1,3}\s+(\S.*)$/);
    const q = line.match(/^>\s?(\S.*)$/);
    if (li || h || q) flush();
    if (li) out.push({ kind: 'li', spans: spansOf(li[2]), ...(li[1] !== '-' && { ordered: parseInt(li[1], 10) }) });
    else if (h) out.push({ kind: 'h', spans: spansOf(h[1]) });
    else if (q) out.push({ kind: 'quote', spans: spansOf(q[1]) });
    else if (line.trim()) para.push(line.trim());
    else flush();
  }
  flush();
  return out;
}

/** Whether the blocks say more than the plain text does: only then a message keeps them. */
export const formatted = (blocks: Block[]) => blocks.some((b) => b.kind !== 'p' || b.spans.some((s) => s.b || s.i || s.href));

/**
 * The blocks without their marks: a message's `body`, the mail's text part, a notice. A link is its words with the
 * address after them; a list keeps its bullets and numbers, its entries one under the other.
 */
export function textOf(blocks: Block[]) {
  let out = '';
  blocks.forEach((b, i) => {
    const words = b.spans.map((s) => (s.href && s.href !== s.text ? `${s.text} (${s.href})` : s.text)).join('');
    const line = b.kind === 'li' ? `${b.ordered ? `${b.ordered}.` : '-'} ${words}` : b.kind === 'quote' ? `> ${words}` : words;
    out += (i === 0 ? '' : b.kind === 'li' && blocks[i - 1].kind === 'li' ? '\n' : '\n\n') + line;
  });
  return out;
}

export type Selection = { start: number; end: number };
export type Mark = 'bold' | 'italic' | 'link' | 'list' | 'numbered' | 'heading' | 'quote';
const AROUND: Partial<Record<Mark, [string, string]>> = { bold: ['**', '**'], italic: ['*', '*'], link: ['[', '](https://)'] };
const BEFORE: Partial<Record<Mark, string>> = { list: '- ', heading: '# ', quote: '> ' };

/**
 * A press on the composer's toolbar: the mark goes around the selection (or around `word`, when nothing is selected),
 * a list, heading or quote in front of every line the selection touches. Returns the new text and what is selected
 * after: the words, so the next key writes over a placeholder or the next mark stacks.
 */
export function mark(text: string, sel: Selection, kind: Mark, word = 'Text'): { text: string; selection: Selection } {
  const around = AROUND[kind];
  if (around) {
    const inner = text.slice(sel.start, sel.end) || word;
    const start = sel.start + around[0].length;
    return { text: text.slice(0, sel.start) + around[0] + inner + around[1] + text.slice(sel.end), selection: { start, end: start + inner.length } };
  }
  const from = text.lastIndexOf('\n', sel.start - 1) + 1;
  const lines = (text.slice(from, sel.end) || word).split('\n').map((l, i) => (kind === 'numbered' ? `${i + 1}. ` : BEFORE[kind]) + l);
  const put = lines.join('\n');
  return { text: text.slice(0, from) + put + text.slice(sel.end), selection: { start: from + put.length, end: from + put.length } };
}
