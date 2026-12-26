// The daily reports mailbox providers send about mails in our name (docs/tech/MAIL.md "DMARC"). Anyone can write to that
// address, so a report is only shown, never acted on. Pure: node --test loads it.
import { DAY } from './time.ts';

export type Source = { ip: string; count: number; ok: boolean };
export type Report = { org: string; reportId: string; domain: string; policy: string; from: number; to: number; sources: Source[] };

const SOURCES_MAX = 200;
const tag = (xml: string, name: string) => new RegExp(`<${name}>\\s*([^<]{0,300}?)\\s*</${name}>`).exec(xml)?.[1] ?? '';
const seconds = (s: string) => (/^\d{9,11}$/.test(s) ? Number(s) * 1000 : 0);

/** A report's XML (RFC 7489, appendix C) as what we show of it; null for anything else. A mail counts as ours when SPF or DKIM passed for our domain. */
export function readReport(xml: string): Report | null {
  const [head, ...records] = xml.split('<record>');
  const [org, reportId, domain] = [tag(head, 'org_name'), tag(head, 'report_id'), tag(head, 'domain').toLowerCase()];
  const [from, to] = [seconds(tag(head, 'begin')), seconds(tag(head, 'end'))];
  if (!org || !reportId || !domain || !from || to < from) return null;
  const by = new Map<string, Source>();
  for (const record of records) {
    const judged = record.slice(record.indexOf('<policy_evaluated>'), record.indexOf('</policy_evaluated>'));
    const n = tag(record, 'count');
    const source = { ip: tag(record, 'source_ip').slice(0, 45), count: /^\d{1,9}$/.test(n) ? Number(n) : 0, ok: tag(judged, 'dkim') === 'pass' || tag(judged, 'spf') === 'pass' };
    if (!source.ip || !source.count) continue;
    const key = `${source.ip}|${source.ok}`;
    const seen = by.get(key);
    if (seen) seen.count += source.count;
    else if (by.size < SOURCES_MAX) by.set(key, source);
  }
  return { org, reportId, domain, policy: tag(head, 'p') || 'none', from, to, sources: [...by.values()] };
}

const DAYS = 14; // of reports before the policy may get stricter
const MAILS = 20; // fewer say nothing
const SHARE = 0.98; // a forwarded mail fails now and then; everything else of ours must pass
const NEXT: Record<string, 'quarantine' | 'reject'> = { none: 'quarantine', quarantine: 'reject' };

/** Where we stand: no report yet, too little to say, too much fails (`check`), ready for the next step, or all done. */
export function standing(reports: readonly Pick<Report, 'policy' | 'from' | 'to' | 'sources'>[]) {
  const all = reports.flatMap((r) => r.sources);
  const total = all.reduce((n, s) => n + s.count, 0);
  const ours = all.reduce((n, s) => n + (s.ok ? s.count : 0), 0);
  const latest = Math.max(0, ...reports.map((r) => r.to));
  const policy = reports.find((r) => r.to === latest)?.policy ?? null;
  // Days under the policy in force now: after a step, only its own reports count.
  const days = policy ? (latest - Math.min(...reports.filter((r) => r.policy === policy).map((r) => r.from))) / DAY : 0;
  const next = policy ? (NEXT[policy] ?? null) : null;
  const enough = total >= MAILS;
  const state: 'none' | 'check' | 'done' | 'raise' | 'wait' = !policy ? 'none' : enough && ours / total < SHARE ? 'check' : !next ? 'done' : enough && days >= DAYS ? 'raise' : 'wait';
  const failing = new Map<string, number>();
  for (const s of all) if (!s.ok) failing.set(s.ip, (failing.get(s.ip) ?? 0) + s.count);
  return { state, policy, next, total, ours, days: Math.floor(days), failing: [...failing].map(([ip, count]) => ({ ip, count })).sort((a, b) => b.count - a.count).slice(0, 10) };
}
