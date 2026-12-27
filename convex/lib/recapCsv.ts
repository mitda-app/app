// The month as a file (docs/tech/MANAGE.md "The month as a file"): one row per activated group redemption, for the
// Vorstand or the accountant. Nothing about a person. Pure, so it runs in node tests.
import { monthOf, weekdayOf } from './recap.ts';
import { wallClock } from './time.ts';

/** One activated redemption as the export shows it. `at`: when staff saw it activated; `day`: the night it counts for. */
export type ExportRow = { at: number; day: string; place: string; deal: string | null; tier: string | null; groupSize: number; perk: string; trial: boolean; /** The Place objected and we did not overrule it (lib/redeem.ts `struck`). */ struck: boolean };

/** The months that have counted groups, newest first. */
export function monthsOf(rows: readonly { day: string; groupSize: number }[]) {
  const by = new Map<string, { month: string; groups: number; people: number }>();
  for (const r of rows) {
    const month = monthOf(r.day);
    const m = by.get(month) ?? { month, groups: 0, people: 0 };
    m.groups++;
    m.people += r.groupSize;
    by.set(month, m);
  }
  return [...by.values()].sort((a, b) => (a.month < b.month ? 1 : -1));
}

/** What the file says in the reader's language (src/i18n/manage/sign.ts `export`). */
export type ExportLabels = {
  title: string;
  place: string;
  month: string;
  groups: string;
  people: string;
  weeknights: string;
  trials: string;
  struck: string;
  columns: { date: string; time: string; night: string; site: string; deal: string; tier: string; groupSize: string; perk: string; trial: string; struck: string };
  yes: string;
  deletedDeal: string;
  /** "Dezember 2026" for '2026-12'. */
  monthName: (month: string) => string;
  /** "Fr." for an ISO weekday (1 = Mon). */
  weekday: (isoDay: number) => string;
  /** German dates (07.12.2026) or ISO ones (2026-12-07). */
  german: boolean;
};

const two = (n: number) => String(n).padStart(2, '0');

/**
 * The month as a table: a header block (the Place, the month, the totals) and a row per redemption, oldest first.
 * The totals are the recap's (lib/recap.ts `summarize`): trial runs by the venue's own team
 * and groups it objected to are listed, marked, and left out.
 * `several`: the venue has more than one Place, so each row names its own.
 */
export function exportTable(data: { venue: string; month: string; timezone: string; several: boolean; rows: readonly ExportRow[] }, l: ExportLabels) {
  const rows = [...data.rows].sort((a, b) => a.at - b.at);
  const real = rows.filter((r) => !r.trial && !r.struck);
  const head: [string, string][] = [
    [l.place, data.venue],
    [l.month, l.monthName(data.month)],
    [l.groups, String(real.length)],
    [l.people, String(real.reduce((n, r) => n + r.groupSize, 0))],
    [l.weeknights, String(real.filter((r) => weekdayOf(r.day) <= 4).length)],
    [l.trials, String(rows.filter((r) => r.trial).length)],
    [l.struck, String(rows.filter((r) => r.struck && !r.trial).length)],
  ];
  const c = l.columns;
  const columns = [c.date, c.time, c.night, ...(data.several ? [c.site] : []), c.deal, c.tier, c.groupSize, c.perk, c.trial, c.struck];
  const body = rows.map((r) => {
    const w = wallClock(r.at, data.timezone);
    return [
      l.german ? `${two(w.d)}.${two(w.m)}.${w.y}` : `${w.y}-${two(w.m)}-${two(w.d)}`,
      `${two(w.h)}:${two(w.min)}`,
      l.weekday(weekdayOf(r.day)),
      ...(data.several ? [r.place] : []),
      r.deal ?? l.deletedDeal,
      r.tier ?? '',
      String(r.groupSize),
      r.perk,
      r.trial ? l.yes : '',
      r.struck ? l.yes : '',
    ];
  });
  // The list separator of the reader's spreadsheet: a semicolon on a German system (the comma is its decimal mark), a comma on an English one.
  return { title: l.title, head, columns, body, separator: l.german ? ';' : ',' };
}
export type ExportTable = ReturnType<typeof exportTable>;

/** A cell a spreadsheet would run as a formula (a deal called "=…") gets an apostrophe; quotes, the separator and line breaks are quoted. */
function cell(value: string, separator: string) {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return safe.includes(separator) || /["\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/**
 * The table as CSV for Excel and Numbers: the table's separator (semicolons for German, commas for English), CRLF, and
 * a byte order mark, without which Excel reads UTF-8 umlauts as Windows-1252.
 */
export function toCsv(t: ExportTable) {
  const lines = [[t.title], ...t.head, [], t.columns, ...t.body];
  return '\uFEFF' + lines.map((line) => line.map((value) => cell(value, t.separator)).join(t.separator)).join('\r\n') + '\r\n';
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The table as a plain page for the browser's print dialog (which saves it as a PDF): black on white, A4. */
export function toHtml(t: ExportTable) {
  const row = (cells: string[], tag: string) => `<tr>${cells.map((x) => `<${tag}>${esc(x)}</${tag}>`).join('')}</tr>`;
  return (
    `<!doctype html><html><head><meta charset="utf-8"><title>${esc(t.title)}</title><style>` +
    '@page{size:A4;margin:16mm}body{font:11pt/1.4 system-ui,sans-serif;color:#000}h1{font-size:15pt;margin:0 0 8pt}' +
    'table{border-collapse:collapse;width:100%}dl{display:grid;grid-template-columns:max-content 1fr;gap:2pt 12pt;margin:0 0 14pt}dd{margin:0}' +
    'th,td{text-align:left;padding:3pt 6pt 3pt 0;border-bottom:.5pt solid #999;vertical-align:top}thead{display:table-header-group}tr{break-inside:avoid}' +
    `</style></head><body><h1>${esc(t.title)}</h1><dl>${t.head.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` +
    `<table><thead>${row(t.columns, 'th')}</thead><tbody>${t.body.map((r) => row(r, 'td')).join('')}</tbody></table></body></html>`
  );
}
