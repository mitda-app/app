// Every mail mitda sends, in one look (docs/design/BRAND.md, docs/tech/MAIL.md): a flamingo poster with the wordmark
// and a short Unbounded headline, one line, one blue pill with its link spelled out under it, small print, then the
// footer. Pure (node:test loads it). Fonts are a bonus: Apple Mail loads them, Gmail and Outlook fall back to Arial
// Black / Helvetica. The wordmark is a PNG from the site: Gmail and Outlook drop SVG; blocked images show "mitda" as text.
import { env } from './env.ts';
import type { Block } from './mailHtml.ts';
import type { Lang } from './notify.ts';
import { SOCIALS } from './profiles.ts';

/** A line of small print, or one that ends in a link ("Doch nicht? Adresse löschen"). */
export type Fine = string | { text: string; link: { label: string; url: string } };

export type Mail = {
  /** The inbox preview line: says what the mail is for before it is opened. */
  preheader: string;
  /** Short, ends in a full stop: "Fast mitda.", "Steht fest.". */
  title: string;
  lines: string[];
  /** The first line with its formatting (lib/marks.ts): drawn in its place in the HTML; the text part keeps the line. */
  rich?: Block[];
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
  /** The language the mail is written in, so the frame's own lines match. Unset = German. */
  lang?: Lang;
};

/** Where people reach us: the one place the address is typed. */
export const CONTACT = 'hallo@mitda.de';

const C = { flamingo: '#FAC7E1', plum: '#A5467C', ink: '#2A0A1E', blue: '#004AFD', canvas: '#F8F3F5', muted: '#6E5A66', line: '#E9DEE4' };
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
      if (b.kind === 'quote') return para(`<span style="display:block;border-left:3px solid ${C.line};padding-left:12px;color:${C.muted}">${words}</span>`);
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

export function render(m: Mail, site: string = env.SITE_URL): { html: string; text: string } {
  if (m.plain) return plainOf(m, site);
  const en = m.lang === 'en';
  const LEGAL = legalOf(m);
  const claim = en ? 'Are you mitda?' : m.formal ? 'Sind Sie mitda?' : 'Bist du mitda?';
  const ask = en ? 'Questions? Just reply to this mail or write to' : m.formal ? 'Fragen? Antworten Sie einfach auf diese Mail oder schreiben Sie an' : 'Fragen? Antworte einfach auf diese Mail oder schreib an';
  const open = en ? 'Button not working? Open' : `Button klappt nicht? ${m.formal ? 'Öffnen Sie' : 'Öffne'}`;
  const p = (inner: string, size = 16, color = C.ink, margin = 16) => `<p style="margin:0 0 ${margin}px;font:${size}px/1.5 ${BODY};color:${color}">${inner}</p>`;
  const fine = (f: Fine) => p(typeof f === 'string' ? esc(f) : `${esc(f.text)} ${a(f.link.label, f.link.url)}`, 14, C.muted);
  const button = m.cta
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 12px"><tr><td bgcolor="${C.blue}" style="border-radius:999px">` +
      `<a href="${esc(safeUrl(m.cta.url))}" style="display:inline-block;padding:14px 28px;font:bold 16px/1 ${BODY};color:#FFFFFF;text-decoration:none;border-radius:999px">${esc(m.cta.label)}</a></td></tr></table>` +
      p(`${open} ${a(m.cta.url, m.cta.url)}`, 13, C.muted, 28)
    : '';
  const code = m.code
    ? (m.codeLabel ? p(esc(m.codeLabel), 14, C.muted) : '') +
      `<div style="margin:0 0 24px;padding:16px;background:${C.canvas};border-radius:16px;text-align:center;font:800 34px/1 ${DISPLAY};letter-spacing:8px;color:${C.ink}">${esc(m.code)}</div>`
    : '';
  const legal = LEGAL.map(([label, path]) => a(label, `${site}${path}`, C.muted)).join(' &nbsp;·&nbsp; ');
  const html = `<!DOCTYPE html><html lang="${m.lang ?? 'de'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${esc(m.title)}</title>
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;700&family=Unbounded:wght@800&display=swap" rel="stylesheet"></head>
<body style="margin:0;padding:0;background:${C.canvas}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(m.preheader)}${'&#847;&zwnj;&nbsp;'.repeat(40)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${C.canvas}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FFFFFF;border-radius:24px;overflow:hidden">
<tr><td bgcolor="${C.flamingo}" style="padding:28px 28px 32px;background:${C.flamingo};background-image:radial-gradient(circle at 100% 100%,${C.plum} 0%,${C.flamingo} 70%)">
<a href="${esc(safeUrl(site))}" style="text-decoration:none"><img src="${esc(site)}/mail/wordmark.png" width="88" height="24" alt="mitda" style="display:block;border:0;margin:0 0 36px;font:800 20px/24px ${DISPLAY};color:${C.ink}"></a>
<h1 style="margin:0;font:800 30px/1.15 ${DISPLAY};color:${C.ink}">${esc(m.title)}</h1></td></tr>
<tr><td style="padding:28px 28px 12px">${m.rich ? richHtml(m.rich, (inner, tight) => p(inner, 16, C.ink, tight ? 4 : 16)) : ''}${m.lines.slice(m.rich ? 1 : 0).map((l) => p(esc(l).replace(/\n/g, '<br>'))).join('')}${button}${code}${(m.after ?? []).map(fine).join('')}</td></tr>
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px"><tr><td align="center" style="padding:28px 20px 8px">
<p style="margin:0 0 16px;font:800 14px/1 ${DISPLAY};color:${C.ink}">${claim}</p>
${p(esc(m.footer), 12, C.muted)}
<div style="height:1px;background:${C.line};margin:4px 0 16px"></div>
${p(`${ask} ${a(CONTACT, `mailto:${CONTACT}`, C.muted)}.`, 12, C.muted, 8)}
${p(legal, 12, C.muted, 16)}
${p(SOCIALS.map((s) => `<a href="${s.url}" style="text-decoration:none"><img src="${esc(site)}/mail/${s.name.toLowerCase()}.png" width="24" height="24" alt="${s.name}" style="border:0;margin:0 8px;font:12px/24px ${BODY};color:${C.muted}"></a>`).join(''), 12, C.muted, 0)}
</td></tr></table>
</td></tr></table></body></html>`;
  const text = [
    m.title,
    ...m.lines,
    ...(m.cta ? [`${m.cta.label.replace(/\s*›$/, '')}: ${m.cta.url}`] : []),
    ...(m.code ? [m.codeLabel ? `${m.codeLabel} ${m.code}` : m.code] : []),
    ...(m.after ?? []).map((f) => (typeof f === 'string' ? f : `${f.text} ${f.link.url}`)),
    `--\n${claim}\n\n${m.footer}\n${ask} ${CONTACT}.\n\n${LEGAL.map(([label, path]) => `${label}: ${site}${path}`).join('\n')}\n${SOCIALS.map((s) => `${s.name}: ${s.url}`).join('\n')}`,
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

/** A venue's activity notice as a mail: the push title is the subject and the headline. */
export const noticeMail = (title: string, body: string, url: string, lang: Lang): Out => ({
  subject: title,
  mail: {
    lang,
    preheader: body,
    title: /[.!?]$/.test(title) ? title : `${title}.`,
    lines: [body],
    cta: { label: by(lang, 'In Mein Place öffnen ›', 'Open in My Place ›'), url },
    footer: by(lang, 'Du bekommst diese Mail, weil du einen Place bei mitda verwaltest.', 'You get this mail because you manage a Place on mitda.'),
  },
});

/** Double opt-in for the waitlist: the one promise (one mail, then gone) is the whole pitch, so it is said before the button. */
export const waitlistMail = (link: string, site: string, lang: Lang): Out => ({
  subject: by(lang, 'Ein Klick noch, dann sagen wir dir Bescheid', 'One more click and we’ll let you know'),
  mail: {
    lang,
    preheader: by(lang, 'Bestätig kurz, dann schreiben wir dir genau eine Mail: wenn die App da ist.', 'Confirm, and we send you exactly one mail: when the app is out.'),
    title: by(lang, 'Ein Klick noch.', 'One more click.'),
    lines: [
      by(
        lang,
        'Sobald mitda im App Store und bei Google Play ist, schreiben wir dir genau eine Mail. Danach ist deine Adresse weg. Kein Newsletter, versprochen.',
        'As soon as mitda is in the App Store and on Google Play, we send you exactly one mail. After that your address is gone. No newsletter, promise.',
      ),
    ],
    cta: { label: by(lang, 'Ja, sag mir Bescheid ›', 'Yes, let me know ›'), url: link },
    after: [
      {
        text: by(lang, 'Du kennst einen Place, der rein sollte? Je mehr Places dabei sind, desto mehr ist los, wenn’s losgeht.', 'Know a Place that should be in? The more Places join, the more is on when it starts.'),
        link: { label: by(lang, 'Schick ihm diese Seite', 'Send them this page'), url: `${site}/for-places` },
      },
      { text: by(lang, 'Doch nicht?', 'Changed your mind?'), link: { label: by(lang, 'Adresse sofort löschen', 'Delete the address now'), url: `${link}&stop=1` } },
    ],
    footer: by(lang, 'Du hast dich nicht eingetragen? Dann ignorier die Mail. Ohne Klick ist die Adresse in 48 Stunden gelöscht.', 'Didn’t sign up? Then ignore this mail. Without a click the address is deleted in 48 hours.'),
  },
});

/** DSA Art. 16(4): the receipt for a report. The note isn't quoted: the address is unverified. */
export const reportReceiptMail = (title: string, lang: Lang): Out => ({
  subject: by(lang, 'Deine Meldung ist angekommen', 'Your report has arrived'),
  mail: {
    lang,
    preheader: by(lang, `Zu „${title}“. Wir schauen es uns an und melden uns.`, `About “${title}”. We’ll look at it and get back to you.`),
    title: by(lang, 'Danke. Ist angekommen.', 'Thanks. Got it.'),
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
    lines: [by(lang, 'Danke für deine Nachricht. Sie ist bei uns, und wir antworten dir so bald wie möglich.', 'Thanks for your message. It’s with us, and we’ll answer as soon as we can.')],
    after: [by(lang, 'Willst du noch etwas ergänzen? Antworte einfach auf diese Mail.', 'Want to add something? Just reply to this mail.')],
    footer: by(lang, 'Du bekommst diese Mail, weil du uns geschrieben hast.', 'You get this mail because you wrote to us.'),
  },
});

// A venue's request (convex/requests.ts, convex/admin.ts). German says Sie: the venue has no account yet (BRAND.md "Address").
/** `venue` empty: an organizer who has not named an event yet (`requests.organizer`). */
export const requestReceivedMail = (venue: string, site: string, lang: Lang): Out => ({
  subject: by(lang, 'Ihre Anfrage ist da', 'Your request is in'),
  mail: {
    lang,
    formal: true,
    preheader: by(lang, `Wir melden uns${venue && ` zu ${venue}`}, meist innerhalb von zwei Werktagen.`, `We’ll get back to you${venue && ` about ${venue}`}, usually within two working days.`),
    title: by(lang, 'Danke. Ist angekommen.', 'Thanks. Got it.'),
    lines: [
      by(
        lang,
        `Wir schauen uns ${venue || 'Ihre Anfrage'} an und melden uns, meist innerhalb von zwei Werktagen. Passt alles, kommt von uns ein Link, mit dem Sie Ihr Konto anlegen und loslegen.`,
        `We’ll look at ${venue || 'your request'} and get back to you, usually within two working days. If everything fits, we send a link to set up your account and get started.`,
      ),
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
    lines: [`Wir schauen uns Ihre Anfrage${brand ? ` für ${brand}` : ''} an und melden uns mit einem Vorschlag, meist innerhalb von zwei Werktagen.`],
    after: ['Möchten Sie etwas ergänzen? Antworten Sie einfach auf diese Mail.'],
    footer: 'Sie haben nichts angefragt? Dann antworten Sie kurz auf diese Mail, wir löschen die Anfrage.',
  },
});

/** `noPlace`: an organizer without a Place; it gets an account for its events, no Place. */
export const requestApprovedMail = (venue: string, url: string, lang: Lang, noPlace = false): Out => ({
  subject: by(lang, `${venue} ist bei mitda`, `${venue} is on mitda`),
  mail: {
    lang,
    formal: true,
    preheader: noPlace
      ? by(lang, 'Legen Sie Ihr Konto an und stellen Sie Ihr erstes Event ein.', 'Set up your account and post your first event.')
      : by(lang, 'Legen Sie Ihr Konto an, dann gehört der Place Ihnen.', 'Set up your account and the Place is yours.'),
    title: by(lang, 'Willkommen bei mitda.', 'Welcome to mitda.'),
    lines: [
      noPlace
        ? by(
            lang,
            `${venue} ist jetzt bei mitda dabei. Mit dem Link legen Sie Ihr Konto an (eine E-Mail-Adresse reicht) und stellen Ihre Events ab dann selbst ein, egal an welchem Place.`,
            `${venue} is now on mitda. With the link you create your account (an email address is enough) and post your events yourself from then on, at any Place.`,
          )
        : by(
            lang,
            `Wir haben ${venue} angelegt. Mit dem Link legen Sie Ihr Konto an (eine E-Mail-Adresse reicht) und verwalten den Place ab dann selbst: Deals, Events, Öffnungszeiten.`,
            `We set up ${venue}. With the link you create your account (an email address is enough) and manage the Place yourself from then on: deals, events, opening hours.`,
          ),
    ],
    cta: { label: by(lang, 'Konto anlegen ›', 'Create account ›'), url },
    after: [by(lang, 'Der Link gilt 14 Tage und nur einmal. Abgelaufen? Antworten Sie auf diese Mail, wir schicken einen neuen.', 'The link is valid for 14 days and only once. Expired? Reply to this mail and we send a new one.')],
    footer: by(lang, `Sie bekommen diese Mail, weil Sie ${venue} bei mitda angefragt haben.`, `You get this mail because you requested ${venue} on mitda.`),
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
      by(lang, `Wir können ${venue} gerade nicht aufnehmen.${reason ? ` Grund: ${reason}` : ''}`, `We can’t take ${venue} in right now.${reason ? ` Reason: ${reason}` : ''}`),
      by(lang, 'Wenn sich etwas ändert oder wir etwas falsch verstanden haben: Antworten Sie einfach auf diese Mail.', 'If something changes or we got something wrong: just reply to this mail.'),
    ],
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
