// Every mail mitda sends, in one look (docs/design/BRAND.md, docs/tech/MAIL.md): a flamingo poster with the wordmark,
// one picture and a short Unbounded headline, one line, the facts or steps in a box, one blue pill, small print, then
// the footer. Pure (node:test loads it). Tables and inline styles carry the whole look; what sits in <style> (fonts,
// gradient, dark mode, phone sizes) is a bonus a client may drop. Pictures are PNGs from the site: Gmail and Outlook
// drop SVG; blocked, the wordmark reads "mitda" as text and the art is simply gone.
import { env } from './env.ts';
import { pointsOf } from './legalGist.ts';
import type { Block } from './mailHtml.ts';
import type { Lang } from './notify.ts';
import { SOCIALS } from './profiles.ts';
import { comma, longDate } from './terms.ts';

/** A line of small print, or one that ends in a link ("Doch nicht? Adresse löschen"). */
export type Fine = string | { text: string; link: { label: string; url: string } };

/** The poster's picture (`public/mail/art-<name>.png`, scripts/brand-assets.mjs). Friendly moments only: none on a refusal, a cancellation or a decision. Never the hand: it is our logo, and the wordmark beside it has it already. */
export const ART = ['clock', 'bottle', 'shop', 'blob', 'friend', 'map'] as const;
/** What the mail is about, at a glance: the thing's name, then label over value ("Wann", "Wo"). */
export type Facts = { title?: string; rows: [label: string, value: string][] };

export type Mail = {
  /** The inbox preview line: says what the mail is for before it is opened. */
  preheader: string;
  /** Short, ends in a full stop: "Fast mitda.", "Steht fest.". */
  title: string;
  lines: string[];
  /** The first line with its formatting (lib/marks.ts): drawn in its place in the HTML; the text part keeps the line. */
  rich?: Block[];
  art?: (typeof ART)[number];
  facts?: Facts;
  /** What happens next, as numbered steps. */
  steps?: string[];
  cta?: { label: string; url: string };
  /** A login code, set big and spaced so it reads at a glance and copies cleanly. */
  code?: string;
  /** Text right above the code ("Oder gib diesen Code ein:"). */
  codeLabel?: string;
  /** Small print under the button: limits, the second way, what happens next. */
  after?: Fine[];
  /** A whole text that must stay with the reader, small, under the card ("## " starts a section, lib/terms.ts). */
  appendix?: { title: string; text: string };
  /** Why this mail came, and what to do if it shouldn't have. */
  footer: string;
  /** The page that unsubscribes from mails of this kind (lib/mailOff.ts), linked after the footer. */
  off?: string;
  /** A personal answer as a plain letter (`plainOf`): no poster or button, links in the text, then the signature. */
  plain?: boolean;
  /** Plain only: "Viele Grüße\nFelix von mitda". */
  signature?: string;
  /** A mail written in Sie (a venue before its account exists): the frame's own lines say Sie too. */
  formal?: boolean;
  /** The language the mail is written in, so the frame's own lines match. Unset = German. */
  lang?: Lang;
};

/** Where people reach us: the one place the address is typed. */
export const CONTACT = 'hallo@mitda.de';

const C = { flamingo: '#FAC7E1', plum: '#A5467C', ink: '#2A0A1E', blue: '#004AFD', canvas: '#F8F3F5', muted: '#6E5A66', line: '#E9DEE4' };
// Dark mode (clients that read it, Apple Mail first): the app's dark canvas and cards (src/constants/palette.ts).
const DARK = { canvas: '#070506', card: '#1C1619', box: '#2A2227', ink: '#FFF5FA', muted: '#B7A9B1', line: '#3A3035', blue: '#3A67FF', link: '#9DB2FF' };
// No web font: loading one from Google's servers would hand them the reader's IP address (privacy text § 11).
const DISPLAY = "Unbounded,'Arial Black',Arial,sans-serif";
const BODY = "'DM Sans',Helvetica,Arial,sans-serif";
const LEGAL_DE = [
  ['Impressum', '/legal/imprint'],
  ['Datenschutz', '/legal/privacy'],
  ['Nutzungsbedingungen', '/legal/terms'],
] as const;
const LEGAL_EN = [
  ['Imprint', '/legal/imprint'],
  ['Privacy', '/legal/privacy'],
  ['Terms of use', '/legal/terms'],
] as const;
const legalOf = (m: Mail) => (m.lang === 'en' ? LEGAL_EN : LEGAL_DE);

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const safeUrl = (u: string) => (/^(https?:\/\/|mailto:)/.test(u) ? u : '#');
const a = (label: string, url: string, color: string = C.blue) =>
  `<a href="${esc(safeUrl(url))}" style="color:${color};text-decoration:underline${label.length > 30 ? ';word-break:break-all' : ''}">${esc(label)}</a>`; // only long links may break mid-word

/** Bare URLs in already escaped text as links; a trailing full stop or bracket stays text. */
const linkify = (escaped: string) => escaped.replace(/https?:\/\/[^\s<]*[^\s<.,;:!?)]/g, (u) => `<a href="${u}" style="color:${C.blue}">${u}</a>`);

/**
 * A formatted message (lib/marks.ts) as the mail's paragraphs. `para` draws one; `tight`: the next line belongs to the
 * same list. A list is lines with a bullet or a number, not <ul>: every mail program indents that differently.
 */
const richHtml = (blocks: Block[], para: (inner: string, tight?: boolean) => string) =>
  blocks
    .map((b, i) => {
      const words = b.spans
        .map((s) => {
          const t = esc(s.text).replace(/\n/g, '<br>');
          const linked = s.href ? `<a href="${esc(safeUrl(s.href))}" style="color:${C.blue}">${t}</a>` : linkify(t);
          return s.b ? `<b>${linked}</b>` : s.i ? `<i>${linked}</i>` : linked;
        })
        .join('');
      if (b.kind === 'h') return para(`<b style="font-size:1.15em">${words}</b>`);
      if (b.kind === 'quote') return para(`<span class="m" style="display:block;border-left:3px solid ${C.line};padding-left:12px;color:${C.muted}">${words}</span>`);
      if (b.kind === 'li') return para(`${b.ordered ? `${b.ordered}.` : '•'}&nbsp; ${words}`, blocks[i + 1]?.kind === 'li');
      return para(words);
    })
    .join('');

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
  const LEGAL = legalOf(m);
  const legal = LEGAL.map(([label, path]) => a(label, `${site}${path}`, C.muted)).join(' &nbsp;·&nbsp; ');
  const html = `<!DOCTYPE html><html lang="${m.lang ?? 'de'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(m.title)}</title></head>
<body style="margin:0;padding:0;background:#FFFFFF"><div style="max-width:600px;padding:20px 16px">
${m.rich ? richHtml(m.rich, (inner, tight) => p(inner, 15, C.ink, tight ? 4 : 14)) : ''}${[...m.lines, ...cta].slice(m.rich ? 1 : 0).map((l) => p(inline(l))).join('')}${after.map((l) => p(inline(l), 14, C.muted)).join('')}${m.signature ? p(inline(m.signature), 15, C.ink, 28) : ''}
<div style="border-top:1px solid ${C.line};padding-top:12px">
${p(`mitda · ${a(host, site, C.muted)} · ${a(CONTACT, `mailto:${CONTACT}`, C.muted)}`, 12, C.muted, 6)}
${p(legal, 12, C.muted, 0)}
</div></div></body></html>`;
  const text = [...m.lines, ...cta, ...after, ...(m.signature ? [m.signature] : []), `--\nmitda · ${host} · ${CONTACT}\n${LEGAL.map(([label, path]) => `${label}: ${site}${path}`).join('\n')}`].join('\n\n');
  return { html, text };
}

/**
 * Several blocks on purpose: Gmail drops a whole <style> it can't read. Fonts come from our own site, never Google's
 * (the reader's address would go there). The gradient sits behind prefers-color-scheme, which Gmail does not know: its
 * dark mode recolours a flat ground together with its text, but would leave a gradient pink under text it turned light.
 */
const GLOW = `background-image:radial-gradient(110% 100% at 100% 100%,#BE6D9A 0%,#D98BB5 40%,${C.flamingo} 80%) !important`;
const styles = (site: string) => `<!--[if !mso]><!--><style>
@font-face{font-family:Unbounded;font-weight:800;src:url(${site}/mail/unbounded.woff) format('woff')}
@font-face{font-family:'DM Sans';font-weight:400;src:url(${site}/mail/dm-sans-400.woff) format('woff')}
@font-face{font-family:'DM Sans';font-weight:700;src:url(${site}/mail/dm-sans-700.woff) format('woff')}
</style><!--<![endif]-->
<!--[if mso]><style>body,table,td,p,a,h1{font-family:Arial,sans-serif !important}</style><![endif]-->
<style>
@media (max-width:480px){.pad{padding-left:22px !important;padding-right:22px !important}.btn,.btn a{width:100% !important;box-sizing:border-box}.h1{font-size:26px !important}}
</style>
<style>
@media (prefers-color-scheme:light){.poster{${GLOW}}}
@media (prefers-color-scheme:dark){.poster{${GLOW}}.bg{background:${DARK.canvas} !important}.card{background:${DARK.card} !important}.box{background:${DARK.box} !important}.t{color:${DARK.ink} !important}.m,.foot a{color:${DARK.muted} !important}.line{background:${DARK.line} !important}.card a{color:${DARK.link} !important}.card .btn{background:${DARK.blue} !important}.card .btn a{color:#FFFFFF !important}}
</style>`;

export function render(m: Mail, site: string = env.SITE_URL): { html: string; text: string } {
  if (m.plain) return plainOf(m, site);
  const en = m.lang === 'en';
  const LEGAL = legalOf(m);
  const offLabel = en ? 'Unsubscribe from these mails' : 'Diese Mails abbestellen';
  const claim = en ? 'Are you mitda?' : m.formal ? 'Sind Sie mitda?' : 'Bist du mitda?';
  const ask = en ? 'Questions? Just reply to this mail or write to' : m.formal ? 'Fragen? Antworten Sie einfach auf diese Mail oder schreiben Sie an' : 'Fragen? Antworte einfach auf diese Mail oder schreib an';
  const open = en ? 'Button not working? Open' : `Button klappt nicht? ${m.formal ? 'Öffnen Sie' : 'Öffne'}`;
  const p = (inner: string, size = 16, color = C.ink, margin = 16) => `<p class="${color === C.ink ? 't' : 'm'}" style="margin:0 0 ${margin}px;font:${size}px/1.5 ${BODY};color:${color}">${inner}</p>`;
  const broken = (s: string) => esc(s).replace(/\n/g, '<br>');
  const fine = (f: Fine) => p(typeof f === 'string' ? esc(f) : `${esc(f.text)} ${a(f.link.label, f.link.url)}`, 14, C.muted, 12);
  const box = (inner: string, align = 'left') =>
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 24px"><tr><td class="box" align="${align}" bgcolor="${C.canvas}" style="padding:20px;background:${C.canvas};border-radius:16px">${inner}</td></tr></table>`;
  const facts =
    m.facts && (m.facts.title || m.facts.rows.length)
      ? box(
          (m.facts.title ? `<p class="t" style="margin:0;font:bold 20px/1.3 ${BODY};color:${C.ink}">${broken(m.facts.title)}</p>` : '') +
            m.facts.rows
              .map(([label, value], i) => `<p class="m" style="margin:${i || m.facts?.title ? 12 : 0}px 0 0;font:13px/1.4 ${BODY};color:${C.muted}">${esc(label)}</p><p class="t" style="margin:0;font:16px/1.45 ${BODY};color:${C.ink}">${broken(value)}</p>`)
              .join(''),
        )
      : '';
  const steps = m.steps?.length
    ? box(
        `<table role="presentation" cellpadding="0" cellspacing="0">${m.steps
          .map(
            (s, i) =>
              `<tr><td valign="top" style="padding:${i ? 14 : 0}px 14px 0 0"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td width="28" height="28" align="center" bgcolor="${C.flamingo}" style="min-width:28px;border-radius:14px;font:bold 14px/28px ${BODY};color:${C.ink}">${i + 1}</td></tr></table></td>` +
              `<td class="t" valign="top" style="padding:${i ? 16 : 2}px 0 0;font:16px/1.5 ${BODY};color:${C.ink}">${broken(s)}</td></tr>`,
          )
          .join('')}</table>`,
      )
    : '';
  // Outlook on Windows ignores an <a>'s padding, so there the cell carries it (mso-padding-alt).
  const button = m.cta
    ? `<table role="presentation" class="btn" cellpadding="0" cellspacing="0" style="margin:4px 0 28px;border-radius:999px"><tr><td class="btn" align="center" bgcolor="${C.blue}" style="border-radius:999px;mso-padding-alt:17px 32px">` +
      `<a href="${esc(safeUrl(m.cta.url))}" style="display:inline-block;padding:17px 32px;font:bold 17px/20px ${BODY};color:#FFFFFF;text-decoration:none;border-radius:999px">${esc(m.cta.label)}</a></td></tr></table>`
    : '';
  // Last in the card: a long address between the button and the code or the small print stops the reading.
  const spelled = m.cta ? p(`${open} ${a(m.cta.url, m.cta.url)}`, 12, C.muted, 12) : '';
  const code = m.code
    ? (m.codeLabel ? p(esc(m.codeLabel), 14, C.muted, 8) : '') +
      box(`<span class="t" style="font:800 34px/1.1 ${DISPLAY};letter-spacing:6px;padding-left:6px;white-space:nowrap;color:${C.ink}">${esc(m.code)}</span>`, 'center')
    : '';
  const words = (m.rich ? richHtml(m.rich, (inner, tight) => p(inner, 16, C.ink, tight ? 4 : 16)) : '') + m.lines.slice(m.rich ? 1 : 0).map((l) => p(broken(l))).join('');
  const appendix = m.appendix
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px"><tr><td class="pad" style="padding:32px 28px 0">${p(`<b>${esc(m.appendix.title)}</b>`)}${m.appendix.text
        .split('\n\n')
        .map((x) => (x.startsWith('## ') ? p(`<b>${esc(x.slice(3))}</b>`, 13, C.ink, 6) : p(broken(x), 13, C.muted, 12)))
        .join('')}</td></tr></table>`
    : '';
  const legal = LEGAL.map(([label, path]) => a(label, `${site}${path}`, C.muted)).join(' &nbsp;·&nbsp; ');
  // The wordmark's PNG carries the poster's ground: where a client darkens the poster, ink on pink stays readable.
  const wordmark = `<a href="${esc(safeUrl(site))}" style="text-decoration:none"><img src="${esc(site)}/mail/wordmark-tile.png" width="104" height="40" alt="mitda" style="display:block;border:0;margin-left:-8px;font:800 20px/40px ${DISPLAY};color:${C.ink}"></a>`;
  const art = m.art ? `<td align="right" valign="top"><img src="${esc(site)}/mail/art-${m.art}.png" width="112" height="112" alt="" style="display:block;border:0"></td>` : '';
  const html = `<!DOCTYPE html><html lang="${m.lang ?? 'de'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><meta name="format-detection" content="telephone=no,date=no,address=no,email=no"><title>${esc(m.title)}</title>
${styles(site)}</head>
<body class="bg" style="margin:0;padding:0;background:${C.canvas};-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all">${esc(m.preheader)}${'&#847;&zwnj;&nbsp;'.repeat(40)}</div>
<table role="presentation" class="bg" width="100%" cellpadding="0" cellspacing="0" bgcolor="${C.canvas}"><tr><td align="center" style="padding:24px 12px">
<!--[if mso]><table role="presentation" width="560" cellpadding="0" cellspacing="0"><tr><td><![endif]-->
<table role="presentation" class="card" width="100%" cellpadding="0" cellspacing="0" bgcolor="#FFFFFF" style="max-width:560px;background:#FFFFFF;border-radius:24px;overflow:hidden">
<tr><td class="poster pad" bgcolor="${C.flamingo}" style="padding:24px 28px 28px;background-color:${C.flamingo};border-radius:24px 24px 0 0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td valign="top"${m.art ? '' : ' style="padding-bottom:28px"'}>${wordmark}</td>${art}</tr></table>
<h1 class="h1" style="margin:${m.art ? 8 : 0}px 0 0;font:800 30px/1.15 ${DISPLAY};color:${C.ink}">${esc(m.title)}</h1></td></tr>
<tr><td class="pad" style="padding:28px 28px 16px">${words}${facts}${steps}${button}${code}${(m.after ?? []).map(fine).join('')}${spelled}</td></tr>
</table>
${appendix}<table role="presentation" class="foot" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px"><tr><td align="center" style="padding:28px 20px 8px">
<p class="t" style="margin:0 0 16px;font:800 14px/1 ${DISPLAY};color:${C.ink}">${claim}</p>
${p(`${esc(m.footer)}${m.off ? ` ${a(offLabel, m.off, C.muted)}` : ''}`, 12, C.muted)}
<div class="line" style="height:1px;line-height:1px;font-size:1px;background:${C.line};margin:4px 0 16px">&nbsp;</div>
${p(`${ask} ${a(CONTACT, `mailto:${CONTACT}`, C.muted)}.`, 12, C.muted, 8)}
${p(legal, 12, C.muted, 16)}
${p(SOCIALS.map((s) => `<a href="${s.url}" style="text-decoration:none"><img src="${esc(site)}/mail/${s.name.toLowerCase()}.png" width="24" height="24" alt="${s.name}" style="border:0;margin:0 8px;font:12px/24px ${BODY};color:${C.muted}"></a>`).join(''), 12, C.muted, 0)}
</td></tr></table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table></body></html>`;
  const text = [
    m.title,
    ...m.lines,
    ...(facts ? [[m.facts?.title, ...(m.facts?.rows ?? []).map(([label, value]) => `${label}: ${value}`)].filter(Boolean).join('\n')] : []),
    ...(m.steps?.length ? [m.steps.map((s, i) => `${i + 1}. ${s}`).join('\n')] : []),
    ...(m.cta ? [`${m.cta.label.replace(/\s*›$/, '')}: ${m.cta.url}`] : []),
    ...(m.code ? [m.codeLabel ? `${m.codeLabel} ${m.code}` : m.code] : []),
    ...(m.after ?? []).map((f) => (typeof f === 'string' ? f : `${f.text} ${f.link.url}`)),
    ...(m.appendix ? [m.appendix.title, m.appendix.text.replace(/^## /gm, '')] : []),
    `--\n${claim}\n\n${m.footer}${m.off ? `\n${offLabel}: ${m.off}` : ''}\n${ask} ${CONTACT}.\n\n${LEGAL.map(([label, path]) => `${label}: ${site}${path}`).join('\n')}\n${SOCIALS.map((s) => `${s.name}: ${s.url}`).join('\n')}`,
  ].join('\n\n');
  return { html, text };
}

// --- The mails' words, German and English (docs/tech/MAIL.md) ---
// An account gets its language (`users.lang`); an address without an account gets German, except the receipt for a
// mail that was written to us in English (`guessLang`).

type Out = { subject: string; mail: Mail };
const by = <T,>(lang: Lang, de: T, en: T) => (lang === 'en' ? en : de);

/**
 * English or German, from the words of a mail someone wrote us: counts a few very common words of each. German unless
 * English clearly leads. shortcut: a word count, not a language model; fine for "which of our two receipts".
 */
export function guessLang(text: string): Lang {
  const words = text.toLowerCase().match(/[a-zäöüß]+/g) ?? [];
  const count = (list: string) => words.filter((w) => list.split(' ').includes(w)).length;
  const en = count('the and is are you your we our have with this that for please hello hi thanks regards would');
  const de = count('der die das und ist sind ich du sie wir ihr euch mit für nicht bitte hallo danke grüße eine einen');
  return en >= 3 && en > 2 * de ? 'en' : 'de';
}

/** The sign-in mail: the code leads (subject and preview show it, so most never open the mail). The device rule is said once, with the way around it. */
export const loginMail = (code: string, link: string, lang: Lang): Out => ({
  subject: by(lang, `${code} ist dein Code für mitda`, `${code} is your code for mitda`),
  mail: {
    lang,
    preheader: by(lang, 'Gilt 10 Minuten. Tippen oder Code eingeben, beides geht.', 'Valid for 10 minutes. Tap or type the code, both work.'),
    title: by(lang, 'Fast mitda.', 'Almost mitda.'),
    lines: [by(lang, 'Ein Tipp, und du bist drin.', 'One tap and you are in.')],
    cta: { label: by(lang, 'Anmelden ›', 'Sign in ›'), url: link },
    codeLabel: by(lang, 'Oder gib diesen Code dort ein, wo du dich gerade anmeldest:', 'Or type this code where you are signing in:'),
    code,
    after: [
      by(
        lang,
        'Gilt 10 Minuten und nur einmal. Der Button klappt nur auf dem Gerät, auf dem du die Mail angefordert hast. Liest du sie woanders, nimm einfach den Code.',
        'Valid for 10 minutes and only once. The button only works on the device you asked for the mail on. Reading it elsewhere? Just use the code.',
      ),
    ],
    footer: by(lang, 'Du wolltest dich nicht anmelden? Dann ignorier die Mail. Ohne den Code kommt niemand in dein Konto.', 'Didn’t try to sign in? Then ignore this mail. Nobody gets into your account without the code.'),
  },
});

// The poster says it in two or three words; the push title, which names the entry, is the first line. A kind not listed is "Neues in Mein Place.".
type Head = { de: string; en: string; art?: Mail['art']; cta?: { de: string; en: string } };
const LIVE: Head = { de: 'Geschafft.', en: 'Done.', art: 'shop' };
const CHANGE: Head = { de: 'Fast live.', en: 'Almost live.', cta: { de: 'In Mein Place anpassen ›', en: 'Adjust in My Place ›' } };
const HEADS: Record<string, Head> = {
  'item.approved': LIVE,
  'item.approvedEdited': LIVE,
  'item.scheduled': LIVE,
  'place.published': LIVE,
  'place.changeApproved': LIVE,
  'awareness.approved': LIVE,
  'item.rejected': CHANGE,
  'place.changeRejected': CHANGE,
  'request.approved': { de: 'Willkommen bei mitda.', en: 'Welcome to mitda.', art: 'blob', cta: { de: 'Jetzt loslegen ›', en: 'Get started ›' } },
  'request.rejected': { de: 'Diesmal leider nicht.', en: 'Not this time, sorry.' },
};

/** A venue's activity notice as a mail: the push title is the subject and the first line. */
export const noticeMail = (kind: string, title: string, body: string, url: string, lang: Lang): Out => {
  const head: Head = (Object.hasOwn(HEADS, kind) && HEADS[kind]) || { de: 'Neues in Mein Place.', en: 'News in My Place.' };
  return {
    subject: title,
    mail: {
      lang,
      preheader: body,
      title: head[lang],
      art: head.art,
      lines: [/[.!?]$/.test(title) ? title : `${title}.`, body],
      cta: { label: head.cta?.[lang] ?? by(lang, 'In Mein Place öffnen ›', 'Open in My Place ›'), url },
      footer: by(lang, 'Du bekommst diese Mail, weil du einen Place bei mitda verwaltest.', 'You get this mail because you manage a Place on mitda.'),
    },
  };
};

/**
 * Double opt-in for the waitlist: the one promise (one mail, then gone) is the whole pitch, so it is said before the
 * button. Nothing else is offered: a second ask costs confirmations, and promotion does not belong in a mail that
 * goes out before the consent.
 */
export const waitlistMail = (link: string, lang: Lang): Out => ({
  subject: by(lang, 'Ein Klick noch, dann sagen wir dir Bescheid', 'One more click and we’ll let you know'),
  mail: {
    lang,
    preheader: by(lang, 'Bestätig kurz, dann schreiben wir dir genau eine Mail: wenn die App da ist.', 'Confirm, and we send you exactly one mail: when the app is out.'),
    title: by(lang, 'Ein Klick noch.', 'One more click.'),
    art: 'clock',
    lines: [
      by(
        lang,
        'Sobald mitda im App Store und bei Google Play ist, schreiben wir dir genau eine Mail. Danach ist deine Adresse weg. Kein Newsletter, versprochen.',
        'As soon as mitda is in the App Store and on Google Play, we send you exactly one mail. After that your address is gone. No newsletter, promise.',
      ),
    ],
    cta: { label: by(lang, 'Ja, sag mir Bescheid ›', 'Yes, let me know ›'), url: link },
    after: [
      { text: by(lang, 'Doch nicht?', 'Changed your mind?'), link: { label: by(lang, 'Adresse sofort löschen', 'Delete the address now'), url: `${link}&stop=1` } },
    ],
    footer: by(lang, 'Du hast dich nicht eingetragen? Dann ignorier die Mail. Ohne Klick ist die Adresse in 48 Stunden gelöscht.', 'Didn’t sign up? Then ignore this mail. Without a click the address is deleted in 48 hours.'),
  },
});

/**
 * The one mail the waitlist was promised (convex/waitlist.ts `launch`). No leave link: the address is off the list the
 * moment this goes out, and the footer says so. `/get` sends a phone to its store and shows a desktop the code.
 */
export const launchMail = (site: string, lang: Lang): Out => ({
  subject: by(lang, 'mitda ist da', 'mitda is here'),
  mail: {
    lang,
    preheader: by(lang, 'Ab jetzt im App Store und bei Google Play. Du wolltest Bescheid wissen.', 'Now in the App Store and on Google Play. You asked us to let you know.'),
    title: by(lang, 'Es geht los.', 'Here we go.'),
    art: 'friend',
    lines: [
      by(
        lang,
        'mitda gibt es jetzt im App Store und bei Google Play, kostenlos. Schau, was heute geht, und hol deine Leute dazu.',
        'mitda is now in the App Store and on Google Play, for free. See what’s on tonight and bring your people.',
      ),
    ],
    cta: { label: by(lang, 'App holen ›', 'Get the app ›'), url: `${site}/get` },
    after: [by(lang, 'Du liest das am Computer? Dann zeigt dir die Seite einen Code zum Scannen.', 'Reading this on a computer? The page shows you a code to scan.')],
    footer: by(
      lang,
      'Du bekommst diese Mail, weil du dich auf mitda.de dafür eingetragen hast. Das war die eine, mehr kommt nicht: Von der Liste haben wir dich gelöscht.',
      'You get this mail because you signed up for it on mitda.de. This was the one, no more will follow: we have deleted you from the list.',
    ),
  },
});

/** DSA Art. 16(4): the receipt for a report. The note isn't quoted: the address is unverified. */
export const reportReceiptMail = (title: string, lang: Lang): Out => ({
  subject: by(lang, 'Deine Meldung ist angekommen', 'Your report has arrived'),
  mail: {
    lang,
    preheader: by(lang, `Zu „${title}“. Wir schauen es uns an und melden uns.`, `About “${title}”. We’ll look at it and get back to you.`),
    title: by(lang, 'Danke. Ist angekommen.', 'Thanks. Got it.'),
    art: 'bottle',
    lines: [
      by(lang, `Deine Meldung zu „${title}“ liegt jetzt bei uns. Ein Mensch schaut sie sich an, nichts wird automatisch entschieden.`, `Your report about “${title}” is with us now. A person looks at it; nothing is decided automatically.`),
      by(lang, 'Was wir entschieden haben, schreiben wir dir an diese Adresse.', 'We’ll write what we decided to this address.'),
    ],
    footer: by(lang, 'Du hast nichts gemeldet? Dann ignorier die Mail einfach. Jemand hat deine Adresse ins Meldeformular getippt.', 'Didn’t report anything? Then just ignore this mail. Someone typed your address into the report form.'),
  },
});

/** The receipt for a mail a person wrote to our contact address. */
export const receivedMail = (lang: Lang): Out => ({
  subject: by(lang, 'Deine Nachricht ist angekommen', 'Your message has arrived'),
  mail: {
    lang,
    preheader: by(lang, 'Wir melden uns, sobald wir sie gelesen haben.', 'We’ll get back to you once we’ve read it.'),
    title: by(lang, 'Angekommen.', 'Got it.'),
    art: 'bottle',
    lines: [by(lang, 'Danke für deine Nachricht. Sie ist bei uns, und wir antworten dir so bald wie möglich.', 'Thanks for your message. It’s with us, and we’ll answer as soon as we can.')],
    after: [by(lang, 'Willst du noch etwas ergänzen? Antworte einfach auf diese Mail.', 'Want to add something? Just reply to this mail.')],
    footer: by(lang, 'Du bekommst diese Mail, weil du uns geschrieben hast.', 'You get this mail because you wrote to us.'),
  },
});

type TermsNews = { name?: string; changed: string; /** Lines of "Kurz gesagt" that did not change (lib/legalGist.ts `newsOf`). */ kept: string[]; from: number; url: string; text: string; soon: boolean };
const termsTitle = (o: TermsNews, lang: Lang) => (o.soon ? by(lang, `Dein Okay fehlt noch${comma(o.name)}.`, `We still need your okay${comma(o.name)}.`) : by(lang, `Kurz dein Okay${comma(o.name)}.`, `Your quick okay${comma(o.name)}.`));
const termsFacts = (o: TermsNews, lang: Lang): Facts => ({
  rows: [
    [by(lang, 'Neu', 'New'), o.changed],
    ...(o.kept.length ? [[by(lang, 'Das bleibt', 'What stays'), pointsOf(o.kept.join('\n')).map((p) => p.text ?? p.title).join('\n')] as [string, string]] : []),
  ],
});

/**
 * Changed Partnerbedingungen (convex/legal.ts `tell`), the whole text under the mail. `from`: when they apply to this
 * venue. `soon`: the reminder a week before.
 */
export const termsMail = (o: TermsNews & { venue: string }, lang: Lang): Out => {
  const { venue, changed, from, url, text, soon } = o;
  const day = longDate(from, lang);
  return {
    subject: soon ? by(lang, `Noch offen: neue Partnerbedingungen ab ${day}`, `Still open: new partner terms from ${day}`) : by(lang, `Kurz dein Okay: neue Partnerbedingungen ab ${day}`, `Your quick okay: new partner terms from ${day}`),
    mail: {
      lang,
      preheader: changed,
      title: termsTitle(o, lang),
      lines: [
        soon
          ? by(lang, `Ab dem ${day} gelten unsere neuen Partnerbedingungen, und für ${venue} hat noch niemand zugestimmt.`, `Our new partner terms apply from ${day}, and nobody has accepted them for ${venue} yet.`)
          : by(lang, `Wir haben unsere Partnerbedingungen geändert. Sie gelten ab dem ${day}. Bis dahin bleibt für ${venue} alles, wie es ist.`, `We changed our partner terms. They apply from ${day}. Until then nothing changes for ${venue}.`),
      ],
      facts: termsFacts(o, lang),
      cta: { label: by(lang, 'Ansehen und zustimmen ›', 'Read and accept ›'), url },
      after: [
        by(
          lang,
          'Ab dem Stichtag geht es in Mein Place erst weiter, wenn du zugestimmt hast. Dein Place bleibt sichtbar, und dein Team kann Deals weiter einlösen.',
          'From that date on, My Place waits until you have accepted. Your Place stays visible, and your team can still redeem deals.',
        ),
        by(lang, 'Nicht einverstanden? Du kannst bis dahin ohne Frist kündigen. Antworte einfach auf diese Mail.', 'Don’t agree? You can end the contract until then without notice. Just reply to this mail.'),
        by(lang, 'Der ganze Text steht unten in dieser Mail.', 'The full text is at the end of this mail, in German.'),
      ],
      appendix: { title: `Partnerbedingungen, neu ab ${longDate(from, 'de')}`, text },
      footer: by(lang, 'Du bekommst diese Mail, weil dir bei mitda ein Place gehört.', 'You get this mail because you own a Place on mitda.'),
    },
  };
};

/**
 * Changed Nutzungsbedingungen (convex/legal.ts `tellAccounts`), to an account that did not open the app since the push.
 * It ends the contract for who does not agree (§§ 10 and 13), so it says that plainly, in the text itself and never in the small print.
 */
export const accountTermsMail = (o: TermsNews, lang: Lang): Out => {
  const { changed, from, url, text, soon } = o;
  const day = longDate(from, lang);
  return {
    subject: soon ? by(lang, `Noch offen: neue Nutzungsbedingungen ab ${day}`, `Still open: new terms of use from ${day}`) : by(lang, `Kurz dein Okay: neue Nutzungsbedingungen ab ${day}`, `Your quick okay: new terms of use from ${day}`),
    mail: {
      lang,
      preheader: changed,
      title: termsTitle(o, lang),
      lines: [
        by(lang, `Ab dem ${day} gelten bei mitda neue Nutzungsbedingungen. Stimm ihnen vorher zu, dann läuft dein Konto einfach weiter.`, `From ${day} on, mitda has new terms of use. Agree to them before that and your account simply goes on.`),
        by(lang, 'Stimmst du nicht zu, kündigen wir den Nutzungsvertrag zu deinem Konto zu diesem Tag.', 'If you don’t agree, we end the contract for your account on that day.'),
      ],
      facts: termsFacts(o, lang),
      cta: { label: by(lang, 'Ansehen und zustimmen ›', 'Read and agree ›'), url },
      after: [
        by(
          lang,
          'Gelöscht wird dabei nichts: Dein Konto pausiert, und du kannst auch später noch zustimmen, deine Daten holen oder es löschen. Ohne Konto geht mitda weiter wie immer.',
          'Nothing gets deleted: your account pauses, and you can still agree later, get your data or delete it. Without an account mitda works as ever.',
        ),
        by(lang, 'Der ganze Text steht unten in dieser Mail.', 'The full text is at the end of this mail, in German.'),
      ],
      appendix: { title: `Nutzungsbedingungen, neu ab ${longDate(from, 'de')}`, text },
      footer: by(lang, 'Du bekommst diese Mail, weil du ein Konto bei mitda hast.', 'You get this mail because you have an account with mitda.'),
    },
  };
};

// A venue's request (convex/requests.ts, convex/admin.ts). German says Sie: the venue has no account yet (BRAND.md "Address").
/** `venue` empty: an organizer who has not named an event yet (`requests.organizer`). */
export const requestReceivedMail = (venue: string, site: string, lang: Lang): Out => ({
  subject: by(lang, 'Ihre Anfrage ist da', 'Your request is in'),
  mail: {
    lang,
    formal: true,
    preheader: by(lang, `Wir melden uns${venue && ` zu ${venue}`}, meist innerhalb von zwei Werktagen.`, `We’ll get back to you${venue && ` about ${venue}`}, usually within two working days.`),
    title: by(lang, 'Danke. Ist angekommen.', 'Thanks. Got it.'),
    art: 'bottle',
    lines: [by(lang, 'So geht es weiter:', 'What happens next:')],
    steps: [
      by(lang, `Wir schauen uns ${venue || 'Ihre Anfrage'} an und melden uns, meist innerhalb von zwei Werktagen.`, `We look at ${venue || 'your request'} and get back to you, usually within two working days.`),
      by(lang, 'Passt alles, kommt von uns ein Link für Ihr Konto.', 'If everything fits, we send a link for your account.'),
      by(lang, 'Sie legen das Konto an und können sofort loslegen.', 'You create the account and can start right away.'),
    ],
    after: [{ text: by(lang, 'Was mitda für Places kostet und was nicht:', 'What mitda costs Places and what it doesn’t:'), link: { label: by(lang, 'Partnerbedingungen', 'Partner terms'), url: `${site}/legal/partners` } }],
    footer: by(lang, 'Sie haben nichts angefragt? Dann antworten Sie kurz auf diese Mail, wir löschen die Anfrage.', 'Didn’t request anything? Reply to this mail and we delete the request.'),
  },
});

/** The receipt for a brand's enquiry (convex/enquiries.ts): no account and no Place come of it, a person answers. */
export const enquiryReceivedMail = (brand: string): Out => ({
  subject: 'Ihre Anfrage ist da',
  mail: {
    lang: 'de',
    formal: true,
    preheader: 'Wir melden uns, meist innerhalb von zwei Werktagen.',
    title: 'Danke. Ist angekommen.',
    art: 'bottle',
    lines: [`Wir schauen uns Ihre Anfrage${brand ? ` für ${brand}` : ''} an und melden uns mit einem Vorschlag, meist innerhalb von zwei Werktagen.`],
    after: ['Möchten Sie etwas ergänzen? Antworten Sie einfach auf diese Mail.'],
    footer: 'Sie haben nichts angefragt? Dann antworten Sie kurz auf diese Mail, wir löschen die Anfrage.',
  },
});

/** `noPlace`: an organizer without a Place; it gets an account for its events, no Place. */
export const requestApprovedMail = (venue: string, url: string, lang: Lang, noPlace = false): Out => ({
  subject: by(lang, `${venue} ist dabei: jetzt Konto anlegen`, `${venue} is in: create your account now`),
  mail: {
    lang,
    formal: true,
    preheader: noPlace
      ? by(lang, 'Legen Sie Ihr Konto an und stellen Sie Ihr erstes Event ein.', 'Set up your account and post your first event.')
      : by(lang, 'Legen Sie Ihr Konto an, dann gehört der Place Ihnen.', 'Set up your account and the Place is yours.'),
    title: by(lang, 'Willkommen bei mitda.', 'Welcome to mitda.'),
    art: 'blob',
    lines: [
      noPlace
        ? by(lang, `${venue} ist jetzt bei mitda dabei. Ihre Events stellen Sie ab sofort selbst ein, egal an welchem Place.`, `${venue} is now on mitda. From now on you post your events yourself, at any Place.`)
        : by(lang, `Wir haben ${venue} angelegt. Ab jetzt verwalten Sie den Place selbst.`, `We set up ${venue}. From now on you manage the Place yourself.`),
    ],
    steps: [
      by(lang, 'Konto anlegen. Eine E-Mail-Adresse reicht.', 'Create your account. An email address is enough.'),
      ...(noPlace ? [] : [by(lang, 'Öffnungszeiten prüfen.', 'Check your opening hours.')]),
      noPlace ? by(lang, 'Das erste Event einstellen.', 'Post your first event.') : by(lang, 'Das erste Event oder den ersten Deal einstellen.', 'Post your first event or deal.'),
    ],
    cta: { label: by(lang, 'Konto anlegen ›', 'Create account ›'), url },
    after: [by(lang, 'Der Link gilt 14 Tage und nur einmal. Abgelaufen? Antworten Sie auf diese Mail, wir schicken einen neuen.', 'The link is valid for 14 days and only once. Expired? Reply to this mail and we send a new one.')],
    footer: by(lang, `Sie bekommen diese Mail, weil Sie ${venue} bei mitda angefragt haben.`, `You get this mail because you requested ${venue} on mitda.`),
  },
});

// --- Team (convex/team.ts, convex/adminContent.ts): an admin helps a Place's people in ---

/** An invite an admin mails. German says Sie: we don't know who reads it (BRAND.md "Address"). `moved`: they had access, with an account they can't get into any more. */
export const teamInviteMail = (venue: string, url: string, lang: Lang, moved: boolean): Out => ({
  subject: moved ? by(lang, `Ihr neuer Zugang zu ${venue}`, `Your new access to ${venue}`) : by(lang, `Ihr Zugang zu ${venue} bei mitda`, `Your access to ${venue} on mitda`),
  mail: {
    lang,
    formal: true,
    preheader: by(lang, 'Link öffnen, anmelden, fertig.', 'Open the link, sign in, done.'),
    title: by(lang, moved ? 'Hier geht es wieder rein.' : 'Kommen Sie ins Team.', moved ? 'Your way back in.' : 'Join the team.'),
    art: 'shop',
    lines: [
      moved
        ? by(lang, `Mit diesem Link bekommen Sie wieder Zugang zu ${venue}. Der alte Zugang endet, sobald Sie annehmen.`, `This link gives you access to ${venue} again. The old access ends once you accept.`)
        : by(lang, `Mit diesem Link verwalten Sie ${venue} bei mitda mit.`, `With this link you help manage ${venue} on mitda.`),
    ],
    steps: [
      by(lang, 'Link öffnen.', 'Open the link.'),
      by(lang, 'Anmelden, wie Sie mögen: mit Apple, mit Google oder mit einer E-Mail-Adresse. Ein Passwort gibt es nicht.', 'Sign in however you like: with Apple, Google or an email address. There is no password.'),
      by(lang, 'Einladung annehmen.', 'Accept the invite.'),
    ],
    cta: { label: by(lang, 'Zugang annehmen ›', 'Accept access ›'), url },
    after: [by(lang, 'Der Link gilt 7 Tage und nur einmal. Bitte leiten Sie ihn nicht weiter: Wer ihn öffnet, bekommt den Zugang.', 'The link is valid for 7 days and only once. Please don’t forward it: whoever opens it gets the access.')],
    footer: by(lang, `Sie haben mit ${venue} nichts zu tun? Dann antworten Sie kurz auf diese Mail.`, `Nothing to do with ${venue}? Then reply to this mail.`),
  },
});

/** To the account whose seat an admin is moving: the one who would notice if a stranger had talked us into it. */
export const seatAskedMail = (venue: string, lang: Lang): Out => ({
  subject: by(lang, `Dein Zugang zu ${venue} zieht um`, `Your access to ${venue} is moving`),
  mail: {
    lang,
    preheader: by(lang, 'Warst du das nicht? Dann antworte uns.', 'Wasn’t you? Then reply to us.'),
    title: by(lang, 'Dein Zugang zieht um.', 'Your access is moving.'),
    lines: [
      by(lang, `Für deinen Zugang zu ${venue} haben wir einen neuen Link verschickt. Sobald ihn jemand annimmt, kommst du mit diesem Konto nicht mehr in Mein Place.`, `We sent a new link for your access to ${venue}. Once someone accepts it, this account no longer gets into My Place.`),
      by(lang, 'Hast du darum gebeten, ist alles gut. Wenn nicht: Antworte gleich auf diese Mail, dann stoppen wir das.', 'If you asked for this, all is well. If not, reply to this mail right away and we stop it.'),
    ],
    footer: by(lang, 'Du bekommst diese Mail, weil dein Konto einen Place bei mitda verwaltet.', 'You get this mail because your account manages a Place on mitda.'),
  },
});

/** "Ich komm nicht rein": how this account signs in. There is no password to reset, so this says which way was theirs. */
export const signInHelpMail = (ways: readonly { method: 'apple' | 'google' | 'email'; email: string | null }[], url: string, lang: Lang): Out => ({
  subject: by(lang, 'So kommst du wieder rein', 'How to get back in'),
  mail: {
    lang,
    preheader: by(lang, 'Ein Passwort brauchst du nicht.', 'You don’t need a password.'),
    title: by(lang, 'So kommst du rein.', 'Here’s how you get in.'),
    lines: [by(lang, 'Bei mitda gibt es kein Passwort, also kannst du auch keins vergessen haben. Dein Konto öffnest du so:', 'mitda has no passwords, so there is none to forget. This is how you open your account:')],
    steps: ways.map(({ method, email }) =>
      method === 'email'
        ? by(lang, `Mit deiner E-Mail-Adresse ${email}: Wir schicken dir einen Link und einen Code.`, `With your email address ${email}: we send you a link and a code.`)
        : by(lang, `Mit ${method === 'apple' ? 'Apple' : 'Google'}${email ? `, und zwar mit ${email}` : ''}.`, `With ${method === 'apple' ? 'Apple' : 'Google'}${email ? `, using ${email}` : ''}.`),
    ),
    cta: { label: by(lang, 'Anmelden ›', 'Sign in ›'), url },
    after: [by(lang, 'Klappt es trotzdem nicht? Antworte einfach auf diese Mail.', 'Still stuck? Just reply to this mail.')],
    footer: by(lang, 'Du bekommst diese Mail, weil du uns um Hilfe beim Anmelden gebeten hast.', 'You get this mail because you asked us for help signing in.'),
  },
});

export const requestRejectedMail = (venue: string, reason: string | undefined, lang: Lang): Out => ({
  subject: by(lang, `Ihre Anfrage für ${venue}`, `Your request for ${venue}`),
  mail: {
    lang,
    formal: true,
    preheader: by(lang, 'Diesmal hat es leider nicht gepasst.', 'Sadly it didn’t fit this time.'),
    title: by(lang, 'Diesmal leider nicht.', 'Not this time, sorry.'),
    lines: [
      by(lang, `Wir können ${venue} gerade nicht aufnehmen.`, `We can’t take ${venue} in right now.`),
    ],
    facts: reason ? { rows: [[by(lang, 'Grund', 'Reason'), reason]] } : undefined,
    after: [by(lang, 'Wenn sich etwas ändert oder wir etwas falsch verstanden haben: Antworten Sie einfach auf diese Mail.', 'If something changes or we got something wrong: just reply to this mail.')],
    footer: by(lang, `Sie bekommen diese Mail, weil Sie ${venue} bei mitda angefragt haben.`, `You get this mail because you requested ${venue} on mitda.`),
  },
});

/**
 * Our message in a conversation (convex/threads.ts): to a venue's team or a requester with the way into Mein Place, to
 * a mail contact (`contact`) as an answer, or as our first word (`first`: "Neue Mail", Akquise). The message itself is
 * as we wrote it, `rich` with its formatting. `writer`: who signs a plain letter.
 */
export function conversationMail(
  o: { body: string; summary: string; photos: number; about?: string; url?: string; replyByMail: boolean; contact: boolean; venue: boolean; plain: boolean; writer?: string; rich?: Block[]; first?: boolean },
  lang: Lang,
): Mail {
  const photoLine = o.photos
    ? [o.photos === 1 ? by(lang, 'Dazu ein Foto, in Mein Place zu sehen.', 'With one photo, to be seen in My Place.') : by(lang, `Dazu ${o.photos} Fotos, in Mein Place zu sehen.`, `With ${o.photos} photos, to be seen in My Place.`)]
    : [];
  const mail: Mail = o.contact
    ? {
        lang,
        preheader: o.summary,
        title: o.first ? by(lang, 'Nachricht von mitda.', 'A message from mitda.') : by(lang, 'Antwort von mitda.', 'An answer from mitda.'),
        lines: [o.body || o.summary],
        after: [by(lang, 'Antworte einfach auf diese Mail.', 'Just reply to this mail.')],
        // We wrote first: "because you wrote to us" would not be true.
        footer: o.first
          ? by(lang, 'Du bekommst diese Mail, weil wir dir persönlich schreiben wollten.', 'You get this mail because we wanted to write to you personally.')
          : by(lang, 'Du bekommst diese Mail, weil du uns geschrieben hast.', 'You get this mail because you wrote to us.'),
      }
    : {
        lang,
        preheader: o.summary,
        title: by(lang, 'Neue Nachricht von mitda.', 'New message from mitda.'),
        lines: [...(o.body ? [o.body] : []), ...photoLine, ...(o.about ? [by(lang, `Es geht um: ${o.about}`, `It’s about: ${o.about}`)] : [])],
        cta: o.url ? { label: by(lang, 'In Mein Place öffnen ›', 'Open in My Place ›'), url: o.url } : undefined,
        after: [o.replyByMail ? by(lang, 'Antworte einfach auf diese Mail oder in Mein Place.', 'Just reply to this mail or in My Place.') : by(lang, 'Antworte in Mein Place.', 'Reply in My Place.')],
        footer: o.venue
          ? by(lang, 'Du bekommst diese Mail, weil du einen Place bei mitda verwaltest.', 'You get this mail because you manage a Place on mitda.')
          : by(lang, 'Du bekommst diese Mail, weil du bei mitda einen Place angefragt hast.', 'You get this mail because you requested a Place on mitda.'),
      };
  if (o.rich && o.body) mail.rich = o.rich;
  if (!o.plain) return mail;
  // A plain letter: the same words without the poster, signed by the one of us who wrote. A contact needs no "answer to this mail" line: it is one.
  const signature = o.writer ? by(lang, `Viele Grüße\n${o.writer} von mitda`, `Best regards\n${o.writer} from mitda`) : by(lang, 'Viele Grüße\ndein mitda-Team', 'Best regards\nyour mitda team');
  return { ...mail, plain: true, signature, ...(o.contact && { after: [] }) };
}
