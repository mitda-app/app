// Every mail mitda sends, in one look (docs/design/BRAND.md): a flamingo poster with the wordmark and an Unbounded
// headline, ink text on white, one blue pill for the one action. Pure (node:test loads it). Fonts are a bonus: Apple
// Mail loads them, Gmail and Outlook fall back to Arial Black / Helvetica, which keep the same loud-vs-quiet split.

export type Mail = {
  /** The inbox preview line: says what the mail is for before it is opened. */
  preheader: string;
  title: string;
  lines: string[];
  /** A login code, set big and spaced so it reads at a glance and copies cleanly. */
  code?: string;
  /** Text right above the code ("Oder gib diesen Code ein:"). */
  codeLabel?: string;
  cta?: { label: string; url: string };
  /** Small print under the button: limits, the second way, what happens next. */
  after?: string[];
  /** Why this mail came, and what to do if it shouldn't have. */
  footer: string;
};

const C = { flamingo: '#FAC7E1', plum: '#A5467C', ink: '#2A0A1E', blue: '#004AFD', canvas: '#F8F3F5', muted: '#6E5A66' };
const DISPLAY = "Unbounded,'Arial Black',Arial,sans-serif";
const BODY = "'DM Sans',Helvetica,Arial,sans-serif";

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const safeUrl = (u: string) => (/^https?:\/\//.test(u) ? u : '#');

export function render(m: Mail): { html: string; text: string } {
  const p = (s: string, size = 16, color = C.ink) => `<p style="margin:0 0 16px;font:${size}px/1.5 ${BODY};color:${color}">${esc(s)}</p>`;
  const button = m.cta
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 28px"><tr><td bgcolor="${C.blue}" style="border-radius:999px">` +
      `<a href="${esc(safeUrl(m.cta.url))}" style="display:inline-block;padding:14px 28px;font:bold 16px/1 ${BODY};color:#FFFFFF;text-decoration:none;border-radius:999px">${esc(m.cta.label)}</a></td></tr></table>`
    : '';
  const code = m.code
    ? (m.codeLabel ? p(m.codeLabel, 14, C.muted) : '') +
      `<div style="margin:0 0 24px;padding:16px;background:${C.canvas};border-radius:16px;text-align:center;font:800 34px/1 ${DISPLAY};letter-spacing:8px;color:${C.ink}">${esc(m.code)}</div>`
    : '';
  const html = `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${esc(m.title)}</title>
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;700&family=Unbounded:wght@800&display=swap" rel="stylesheet"></head>
<body style="margin:0;padding:0;background:${C.canvas}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(m.preheader)}${'&#847;&zwnj;&nbsp;'.repeat(40)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${C.canvas}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FFFFFF;border-radius:24px;overflow:hidden">
<tr><td bgcolor="${C.flamingo}" style="padding:28px 28px 32px;background:${C.flamingo};background-image:radial-gradient(circle at 100% 100%,${C.plum} 0%,${C.flamingo} 70%)">
<div style="font:800 20px/1 ${DISPLAY};color:${C.ink};margin:0 0 36px">mitda</div>
<h1 style="margin:0;font:800 30px/1.15 ${DISPLAY};color:${C.ink}">${esc(m.title)}</h1></td></tr>
<tr><td style="padding:28px">${m.lines.map((l) => p(l)).join('')}${button}${code}${(m.after ?? []).map((l) => p(l, 14, C.muted)).join('')}</td></tr>
</table>
<p style="max-width:520px;margin:20px auto 0;font:12px/1.5 ${BODY};color:${C.muted}">${esc(m.footer)}</p>
<p style="margin:12px 0 0;font:800 12px/1 ${DISPLAY};color:${C.ink}">Bist du mitda?</p>
</td></tr></table></body></html>`;
  const text = [
    m.title,
    ...m.lines,
    ...(m.cta ? [`${m.cta.label.replace(/\s*›$/, '')}: ${m.cta.url}`] : []),
    ...(m.code ? [m.codeLabel ? `${m.codeLabel} ${m.code}` : m.code] : []),
    ...(m.after ?? []),
    `--\n${m.footer}\n\nmitda · Bist du mitda?`,
  ].join('\n\n');
  return { html, text };
}
