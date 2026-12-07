// Every mail mitda sends, in one look (docs/design/BRAND.md, docs/tech/MAIL.md): a flamingo poster with the wordmark
// and a short Unbounded headline, one line, one blue pill with its link spelled out under it, small print, then the
// footer. Pure (node:test loads it). Fonts are a bonus: Apple Mail loads them, Gmail and Outlook fall back to Arial
// Black / Helvetica. The wordmark is a PNG from the site: Gmail and Outlook drop SVG; blocked images show "mitda" as text.
import { env } from './env.ts';

/** A line of small print, or one that ends in a link ("Doch nicht? Adresse löschen"). */
export type Fine = string | { text: string; link: { label: string; url: string } };

export type Mail = {
  /** The inbox preview line: says what the mail is for before it is opened. */
  preheader: string;
  /** Short, ends in a full stop: "Fast mitda.", "Steht fest.". */
  title: string;
  lines: string[];
  cta?: { label: string; url: string };
  /** A login code, set big and spaced so it reads at a glance and copies cleanly. */
  code?: string;
  /** Text right above the code ("Oder gib diesen Code ein:"). */
  codeLabel?: string;
  /** Small print under the button: limits, the second way, what happens next. */
  after?: Fine[];
  /** Why this mail came, and what to do if it shouldn't have. */
  footer: string;
  /** A personal answer as a plain letter (`plainOf`): no poster or button, links in the text, then the signature. */
  plain?: boolean;
  /** Plain only: "Viele Grüße\nFelix von mitda". */
  signature?: string;
  /** A mail written in Sie (a venue before its account exists): the frame's own lines say Sie too. */
  formal?: boolean;
};

/** Where people reach us: the one place the address is typed. */
export const CONTACT = 'hallo@mitda.de';

const C = { flamingo: '#FAC7E1', plum: '#A5467C', ink: '#2A0A1E', blue: '#004AFD', canvas: '#F8F3F5', muted: '#6E5A66', line: '#E9DEE4' };
const DISPLAY = "Unbounded,'Arial Black',Arial,sans-serif";
const BODY = "'DM Sans',Helvetica,Arial,sans-serif";
const LEGAL = [
  ['Impressum', '/legal/imprint'],
  ['Datenschutz', '/legal/privacy'],
  ['Nutzungsbedingungen', '/legal/terms'],
] as const;

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const safeUrl = (u: string) => (/^(https?:\/\/|mailto:)/.test(u) ? u : '#');
const a = (label: string, url: string, color: string = C.blue) =>
  `<a href="${esc(safeUrl(url))}" style="color:${color};text-decoration:underline${label.length > 30 ? ';word-break:break-all' : ''}">${esc(label)}</a>`; // only long links may break mid-word

/** Bare URLs in already escaped text as links; a trailing full stop or bracket stays text. */
const linkify = (escaped: string) => escaped.replace(/https?:\/\/[^\s<]*[^\s<.,;:!?)]/g, (u) => `<a href="${u}" style="color:${C.blue}">${u}</a>`);

/**
 * The plain letter: what a person would write from their own mail program. System font, left-aligned, no poster, no
 * button, no preheader; the text, the signature, then a thin footer with the address and the legal links.
 */
function plainOf(m: Mail, site: string): { html: string; text: string } {
  const p = (inner: string, size = 15, color = C.ink, margin = 14) => `<p style="margin:0 0 ${margin}px;font:${size}px/1.55 -apple-system,'Segoe UI',Helvetica,Arial,sans-serif;color:${color}">${inner}</p>`;
  const inline = (s: string) => linkify(esc(s)).replace(/\n/g, '<br>');
  const cta = m.cta ? [`${m.cta.label.replace(/\s*›$/, '')}: ${m.cta.url}`] : [];
  const after = (m.after ?? []).map((f) => (typeof f === 'string' ? f : `${f.text} ${f.link.url}`));
  const host = site.replace(/^https?:\/\//, '').replace(/\/$/, '');
  const legal = LEGAL.map(([label, path]) => a(label, `${site}${path}`, C.muted)).join(' &nbsp;·&nbsp; ');
  const html = `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(m.title)}</title></head>
<body style="margin:0;padding:0;background:#FFFFFF"><div style="max-width:600px;padding:20px 16px">
${[...m.lines, ...cta].map((l) => p(inline(l))).join('')}${after.map((l) => p(inline(l), 14, C.muted)).join('')}${m.signature ? p(inline(m.signature), 15, C.ink, 28) : ''}
<div style="border-top:1px solid ${C.line};padding-top:12px">
${p(`mitda · ${a(host, site, C.muted)} · ${a(CONTACT, `mailto:${CONTACT}`, C.muted)}`, 12, C.muted, 6)}
${p(legal, 12, C.muted, 0)}
</div></div></body></html>`;
  const text = [...m.lines, ...cta, ...after, ...(m.signature ? [m.signature] : []), `--\nmitda · ${host} · ${CONTACT}\n${LEGAL.map(([label, path]) => `${label}: ${site}${path}`).join('\n')}`].join('\n\n');
  return { html, text };
}

export function render(m: Mail, site: string = env.SITE_URL): { html: string; text: string } {
  if (m.plain) return plainOf(m, site);
  const claim = m.formal ? 'Sind Sie mitda?' : 'Bist du mitda?';
  const ask = m.formal ? 'Fragen? Antworten Sie einfach auf diese Mail oder schreiben Sie an' : 'Fragen? Antworte einfach auf diese Mail oder schreib an';
  const p = (inner: string, size = 16, color = C.ink, margin = 16) => `<p style="margin:0 0 ${margin}px;font:${size}px/1.5 ${BODY};color:${color}">${inner}</p>`;
  const fine = (f: Fine) => p(typeof f === 'string' ? esc(f) : `${esc(f.text)} ${a(f.link.label, f.link.url)}`, 14, C.muted);
  const button = m.cta
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 12px"><tr><td bgcolor="${C.blue}" style="border-radius:999px">` +
      `<a href="${esc(safeUrl(m.cta.url))}" style="display:inline-block;padding:14px 28px;font:bold 16px/1 ${BODY};color:#FFFFFF;text-decoration:none;border-radius:999px">${esc(m.cta.label)}</a></td></tr></table>` +
      p(`Button klappt nicht? ${m.formal ? 'Öffnen Sie' : 'Öffne'} ${a(m.cta.url, m.cta.url)}`, 13, C.muted, 28)
    : '';
  const code = m.code
    ? (m.codeLabel ? p(esc(m.codeLabel), 14, C.muted) : '') +
      `<div style="margin:0 0 24px;padding:16px;background:${C.canvas};border-radius:16px;text-align:center;font:800 34px/1 ${DISPLAY};letter-spacing:8px;color:${C.ink}">${esc(m.code)}</div>`
    : '';
  const legal = LEGAL.map(([label, path]) => a(label, `${site}${path}`, C.muted)).join(' &nbsp;·&nbsp; ');
  const html = `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${esc(m.title)}</title>
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;700&family=Unbounded:wght@800&display=swap" rel="stylesheet"></head>
<body style="margin:0;padding:0;background:${C.canvas}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(m.preheader)}${'&#847;&zwnj;&nbsp;'.repeat(40)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${C.canvas}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FFFFFF;border-radius:24px;overflow:hidden">
<tr><td bgcolor="${C.flamingo}" style="padding:28px 28px 32px;background:${C.flamingo};background-image:radial-gradient(circle at 100% 100%,${C.plum} 0%,${C.flamingo} 70%)">
<a href="${esc(safeUrl(site))}" style="text-decoration:none"><img src="${esc(site)}/mail/wordmark.png" width="88" height="24" alt="mitda" style="display:block;border:0;margin:0 0 36px;font:800 20px/24px ${DISPLAY};color:${C.ink}"></a>
<h1 style="margin:0;font:800 30px/1.15 ${DISPLAY};color:${C.ink}">${esc(m.title)}</h1></td></tr>
<tr><td style="padding:28px 28px 12px">${m.lines.map((l) => p(esc(l).replace(/\n/g, '<br>'))).join('')}${button}${code}${(m.after ?? []).map(fine).join('')}</td></tr>
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px"><tr><td align="center" style="padding:28px 20px 8px">
<p style="margin:0 0 16px;font:800 14px/1 ${DISPLAY};color:${C.ink}">${claim}</p>
${p(esc(m.footer), 12, C.muted)}
<div style="height:1px;background:${C.line};margin:4px 0 16px"></div>
${p(`${ask} ${a(CONTACT, `mailto:${CONTACT}`, C.muted)}.`, 12, C.muted, 8)}
${p(legal, 12, C.muted, 0)}
</td></tr></table>
</td></tr></table></body></html>`;
  const text = [
    m.title,
    ...m.lines,
    ...(m.cta ? [`${m.cta.label.replace(/\s*›$/, '')}: ${m.cta.url}`] : []),
    ...(m.code ? [m.codeLabel ? `${m.codeLabel} ${m.code}` : m.code] : []),
    ...(m.after ?? []).map((f) => (typeof f === 'string' ? f : `${f.text} ${f.link.url}`)),
    `--\n${claim}\n\n${m.footer}\n${ask} ${CONTACT}.\n\n${LEGAL.map(([label, path]) => `${label}: ${site}${path}`).join('\n')}`,
  ].join('\n\n');
  return { html, text };
}
