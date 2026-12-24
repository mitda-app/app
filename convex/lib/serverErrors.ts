// The backend's own errors for GlitchTip (convex/serverErrors.ts, docs/tech/ERRORS.md "The backend"). Pure: what of the
// function log is an error worth a report, what may be in it, and the event the Sentry protocol wants.

/** One line of the backend's function log (`/api/stream_function_logs`), the fields we read. */
export type LogEntry = { identifier?: string; udfType?: string; error?: string | null; timestamp?: number };

/** 'https://<key>@host/1' → where events go; null for anything else. */
export function parseDsn(dsn: string) {
  const m = /^(https?):\/\/([^:@/]+)(?::[^@/]*)?@([^/]+)((?:\/[^/]+)*)\/(\d+)$/.exec(dsn.trim());
  return m && { url: `${m[1]}://${m[3]}${m[4]}/api/${m[5]}/envelope/`, key: m[2] };
}

const MAX_LINE = 300;
/**
 * The first line of an error without what a person may have typed: no quoted text, no mail address, no phone number, no
 * id or token. The lines after it can hold the arguments of the call (`Object: {…}`) and are never kept.
 */
export const errorLine = (raw: string) =>
  raw
    .replace(/^(Uncaught\s+)+/, '')
    .split('\n')[0]
    .replace(/"[^"]*"|“[^”]*”|`[^`]*`|'[^']*'/g, '…')
    .replace(/[^\s@…]+@[^\s@…]+/g, ':mail')
    .replace(/[A-Za-z0-9_-]{24,}/g, ':id')
    .replace(/\+?\d[\d ()/-]{5,}\d/g, ':number')
    .slice(0, MAX_LINE)
    .trim();

/** 'plans.js:cleanup' and 'plans:cleanup' are one function. */
const nameOf = (e: LogEntry) => (e.identifier ?? '?').replace(/\.js(?=:|$)/, '');

/**
 * A real error: not a refusal of ours (a `ConvexError` is an answer the app words), and not the wrapper of a failed job
 * (convex/jobs.ts `run`), whose inner function has a line of its own.
 */
export const isError = (e: LogEntry) => !!e.error && !/^(Uncaught\s+)*ConvexError\b/.test(e.error) && nameOf(e) !== 'jobs:run';

/** The stack as Sentry wants it: the innermost call last. */
export function framesOf(error: string) {
  return [...error.matchAll(/^\s*at (?:async )?(?:(\S+)(?: \[as \S+\])? \()?([^\s()]+):(\d+):(\d+)\)?\s*$/gm)]
    .map(([, fn, filename, line, col]) => ({ function: fn ?? '?', filename, lineno: Number(line), colno: Number(col), in_app: !filename.includes('node_modules') }))
    .reverse();
}

const MAX_EVENTS = 20; // per send: a broken deploy is a handful of kinds many times over

/** The log's errors as events, one per function and message with how often it came. */
export function eventsOf(entries: readonly LogEntry[], environment: string) {
  const kinds = new Map<string, { entry: LogEntry; line: string; times: number }>();
  for (const entry of entries) {
    if (!isError(entry)) continue;
    const line = errorLine(entry.error!);
    const key = `${nameOf(entry)}|${line}`;
    const seen = kinds.get(key);
    if (seen) seen.times++;
    else kinds.set(key, { entry, line, times: 1 });
  }
  return [...kinds.values()].slice(0, MAX_EVENTS).map(({ entry, line, times }) => {
    const typed = /^([A-Z]\w*(?:Error|Exception)): ?(.*)$/.exec(line);
    const frames = framesOf(entry.error!);
    return {
      ...(entry.timestamp && { timestamp: entry.timestamp }),
      platform: 'javascript',
      level: 'error',
      environment,
      transaction: nameOf(entry),
      tags: { part: 'backend', function: nameOf(entry), kind: entry.udfType ?? '?' },
      extra: { times },
      fingerprint: [nameOf(entry), line],
      exception: { values: [{ type: typed?.[1] ?? 'Error', value: typed?.[2] ?? line, ...(frames.length > 0 && { stacktrace: { frames } }) }] },
    };
  });
}

/** One event as the protocol's envelope. */
export const envelope = (event: ReturnType<typeof eventsOf>[number], id: string) => [{ event_id: id }, { type: 'event' }, { event_id: id, ...event }].map((x) => JSON.stringify(x)).join('\n');
