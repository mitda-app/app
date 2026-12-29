// Mail in, pure parts (docs/tech/ADMIN.md "Conversations"): the webhook signature, the reply address, the auto-reply
// filter, quote cutting, HTML to text, saved-reply placeholders. node:test loads it: no Convex imports.
import { replaceComments, replaceElements, upToLastTag } from './html.ts';

/** Shown body and kept raw text of a message (schema `messages.body` / `raw`). */
export const BODY_MAX = 4000;
export const RAW_MAX = 20_000;
/** Photos per message. */
export const PHOTOS_MAX = 10;
/** Tap answers a venue gets under our message. */
export const CHOICES_MAX = 4;
const TOLERANCE_S = 5 * 60;

/** `s` cut to `max` characters, the cut marked with an ellipsis. */
export const cap = (s: string, max: number) => (s.length > max ? s.slice(0, max - 1).trimEnd() + '…' : s);

const b64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

/**
 * Svix (Resend webhooks): HMAC-SHA256 over `${id}.${timestamp}.${body}` with the base64-decoded part of `whsec_…`,
 * any `v1,<base64>` entry of the header may match; the timestamp (seconds) must be within 5 minutes of `now` (ms).
 * crypto.subtle.verify compares in constant time.
 */
export async function verifySvix(a: { secret: string; id: string; timestamp: string; signature: string; body: string; now: number }) {
  if (!a.secret.startsWith('whsec_') || !a.id || !/^\d{1,12}$/.test(a.timestamp) || !a.signature) return false;
  if (Math.abs(a.now / 1000 - Number(a.timestamp)) > TOLERANCE_S) return false;
  try {
    const key = await crypto.subtle.importKey('raw', b64(a.secret.slice(6)), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
    const data = new TextEncoder().encode(`${a.id}.${a.timestamp}.${a.body}`);
    for (const entry of a.signature.split(' ').slice(0, 10)) {
      const [version, sig] = entry.split(',');
      if (version === 'v1' && sig && (await crypto.subtle.verify('HMAC', key, b64(sig), data))) return true;
    }
  } catch {
    return false; // bad base64 in the secret or a signature
  }
  return false;
}

/** The bare, lower-cased address of `Name <a@b.de>` or `a@b.de`. */
export function addressOf(s: string) {
  return (s.match(/<([^<>]+)>\s*$/)?.[1] ?? s).trim().toLowerCase();
}

/** The thread token of the first `t-<token>@<domain>` among `addresses` (domain case-insensitive), or null. */
export function replyToken(addresses: readonly string[], domain: string) {
  if (!domain) return null;
  const re = new RegExp(`^t-([A-Za-z0-9_-]+)@${domain.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
  for (const a of addresses) {
    const m = (a.match(/<([^<>]+)>\s*$/)?.[1] ?? a).trim().match(re); // the local part keeps its case: tokens are base64url
    if (m) return m[1];
  }
  return null;
}

/** Sent to `apps@`, the address we sign up to other services with: nobody there waits for an answer, however personal the mail looks. */
export const forSignUps = (to: readonly string[]) => to.some((a) => addressOf(a).startsWith('apps@'));

/** The headers isAutoReply looks at (lower-case): the inbound action passes only these on. */
export const AUTO_HEADERS = ['auto-submitted', 'precedence', 'x-autoreply', 'x-autorespond', 'x-auto-response-suppress', 'list-id', 'list-unsubscribe', 'return-path'];

const AUTO_SENDER = /^(mailer-daemon|postmaster|no-?reply|no_reply|do-?not-?reply)([+.@]|$)/i;
const AUTO_SUBJECT =
  /^\s*(?:(?:re|aw|wg|fw|fwd)\s*:\s*)*(?:automatische antwort|abwesenheit|out of office|autoreply|auto-reply|automatic reply|undeliverable|unzustellbar|delivery status notification|mail delivery failed)/i;

/** Why a mail is an auto-reply, bounce or list mail (RFC 3834 and the usual client habits), or null for a person's mail. */
export function isAutoReply(m: { headers: Record<string, string | undefined>; from: string; subject?: string }): string | null {
  const h = (k: string) => m.headers[k]?.trim();
  const submitted = h('auto-submitted');
  if (submitted && submitted.toLowerCase() !== 'no') return 'auto-submitted';
  if (/^(bulk|junk|list|auto_reply)$/i.test(h('precedence') ?? '')) return 'precedence';
  for (const k of ['x-autoreply', 'x-autorespond', 'x-auto-response-suppress', 'list-id', 'list-unsubscribe']) if (h(k) !== undefined) return k;
  const returnPath = h('return-path');
  if (returnPath !== undefined && /^<?\s*>?$/.test(returnPath)) return 'bounce';
  if (AUTO_SENDER.test(addressOf(m.from))) return 'sender';
  if (AUTO_SUBJECT.test(m.subject ?? '')) return 'subject';
  return null;
}

/**
 * "Am <date> schrieb <who>:" or "On <date> <who> wrote:". Every client writes a date, so a digit must come before the
 * verb: "Am Montag passt es, Lena schrieb mir:" is the reply itself. Scanned, not one backtracking regex: lines are a stranger's.
 */
function isAttribution(s: string) {
  const t = s.trimEnd();
  const start = /^\s*(Am|On)\s/i.exec(t);
  if (!start || !t.endsWith(':')) return false;
  const rest = t.slice(start[0].length);
  const verb = start[1].toLowerCase() === 'am' ? rest.slice(0, -1).search(/schrieb/i) : /wrote:$/i.test(rest) ? rest.length - 6 : -1;
  return verb >= 0 && /\d/.test(rest.slice(0, verb));
}
const SEPARATOR = /^\s*-{2,}\s*(Ursprüngliche Nachricht|Original Message|Weitergeleitete Nachricht|Forwarded message)\s*-{2,}/i;
const OUTLOOK_FROM = /^\s*\*?(Von|From)\s*:\*?\s/i;
const OUTLOOK_NEXT = /^\s*\*?(Gesendet|Sent|Datum|Date)\s*:/i;

function quoteStarts(lines: string[], i: number) {
  const line = lines[i];
  if (/^\s*>/.test(line) || /^\s*_{10,}\s*$/.test(line) || SEPARATOR.test(line)) return true;
  if (/^\s*(Am|On)\s/i.test(line)) {
    // Gmail wraps long attributions: "Am Fr., 27. Nov. 2026 um 14:03 Uhr schrieb mitda <" + "t-…@reply.mitda.de>:"
    const joined = [line, `${line} ${lines[i + 1] ?? ''}`, `${line} ${lines[i + 1] ?? ''} ${lines[i + 2] ?? ''}`];
    if (joined.some(isAttribution)) return true;
  }
  return OUTLOOK_FROM.test(line) && [1, 2].some((d) => OUTLOOK_NEXT.test(lines[i + d] ?? ''));
}

/** The reply without the quoted mail below it and without a `-- ` signature. Empty when the mail was only a quote. */
export function cutQuote(text: string) {
  let lines = text.replace(/\r\n?/g, '\n').split('\n');
  const quote = lines.findIndex((_, i) => quoteStarts(lines, i));
  if (quote >= 0) lines = lines.slice(0, quote);
  const signature = lines.findIndex((l) => /^--\s?$/.test(l));
  if (signature >= 0) lines = lines.slice(0, signature);
  return lines
    .map((l) => l.trimEnd())
    .join('\n')
    .replace(/^\s*\n/, '')
    .trim();
}

const ENTITIES: Record<string, string> = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß', euro: '€', hellip: '…', ndash: '–', mdash: '—' };

/** Plain text of an HTML mail (for mails without a text part): tags out, common entities decoded, line breaks kept. */
export function textOf(html: string) {
  // Linear steps only (lib/html.ts): the HTML is a stranger's and uncapped.
  const tagless = upToLastTag(replaceComments(replaceElements(html, /<(head|style|script|title)\b[^>]*>/gi, () => ''), ''), (s) =>
    s
      .replace(/<blockquote\b[^>]*>/gi, '\n> ') // cutQuote stops at a quoted line
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|li|tr|h[1-6]|blockquote|table)\s*>/gi, '\n')
      .replace(/<[^>]*>/g, ''),
  );
  return tagless
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, e: string) => {
      if (e[0] !== '#') return ENTITIES[e] ?? all;
      const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return code > 0 && code < 0x110000 ? String.fromCodePoint(code) : all;
    })
    .replace(/(?<![ \t])[ \t]+\n/g, '\n') // a run tried once, from its start
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * What a mail to our contact address shows in its conversation: the subject as the first line, unless it only
 * repeats a reply ("Re:", "AW:", "WG:", "Fwd:") or the text already starts with it.
 */
export function contactBody(subject: string | undefined, text: string) {
  const s = subject?.trim();
  if (!s || /^(re|aw|wg|fwd?|antw)\s*:/i.test(s) || text.startsWith(s)) return text;
  return text ? `${s}\n\n${text}` : s;
}

/** "mitda: <first line, cut>": the subject of a conversation mail. */
export function subjectOf(body: string) {
  const first = body.split('\n').find((l) => l.trim())?.trim() ?? '';
  return `mitda: ${cap(first, 60)}`;
}

/** A saved reply with its placeholders filled; a placeholder without a value stays as it is. */
export function fill(body: string, values: { venue?: string; title?: string }) {
  return body.replace(/\{(venue|title)\}/g, (all, k: 'venue' | 'title') => values[k] ?? all);
}
