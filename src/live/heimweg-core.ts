// Heimweg live surface: shared types and pure rules (docs/tech/TRANSIT.md "Live surface (native)").
// No app imports here, so `node --test src/live/heimweg-core.test.ts` runs it directly.
import { HOUR, MIN } from '../../convex/lib/time.ts';

export type HeimwegState = {
  departs: number; // ms epoch: the first vehicle leaves
  leaveAt: number; // ms epoch: when to leave the venue (departs - walk)
  stop: string; // "Bf Mitte"
  lines: string; // "RB30 › RB2" (already joined)
  walkMin: number;
  status: 'ok' | 'changed' | 'gone'; // gone: nothing tonight; departs/leaveAt are then the first morning connection
  live: boolean; // uses real-time data
  final?: true; // the night's last one
  was?: number; // ms epoch: the departure shown before the change
};
export type HeimwegAttributes = { title: string /* event or place name */; home: string /* home label, stays on device */ };

/** What the device keeps so `activeHeimweg()` survives a restart. `target`: the page of its reminder ('/e/<id>'), unset on ones started by older builds. */
export type Saved = { id: string; attrs: HeimwegAttributes; state: HeimwegState; target?: string };

/** iOS ends a Live Activity after 8 h: a surface starts only when the departure is closer than that. */
export const LIVE_AHEAD_MS = 8 * HOUR;
/** Worth starting now: the departure is ahead, and near enough. */
export const startable = (s: HeimwegState, now: number) => s.departs >= now && s.departs - now <= LIVE_AHEAD_MS;

/** A state for the reminder `target` belongs in the surface saved for `saved`: the same reminder, or one side unknown (older builds, older backends). */
export const sameReminder = (saved: string | undefined, target: string | undefined) => !saved || !target || saved === target;

const TARGET = /^\/(e|p)\/[A-Za-z0-9_-]+$/;
/**
 * Where a tap on the surface lands: the reminder's page, at its "Wie komm ich heim?" (`heim`: src/screens/home brings
 * itself into view), which has the newest answer, the route in the maps app and the taxi. Without a page: the app.
 */
export const liveUrl = (scheme: string, target?: string) => (target && TARGET.test(target) ? `${scheme}${target.slice(1)}?heim=1` : scheme);

export const STORE_KEY = 'mitda.heimweg';
/** The surface stays this long after the departure, then it ends itself. */
const END_AFTER_MS = 2 * MIN;

/** The strings the native layouts need, by key in src/i18n/live.ts. */
const LABEL_KEYS = ['name', 'leaveIn', 'leaveNow', 'departsIn', 'departure', 'from', 'walk', 'walkTo', 'live', 'final', 'changed', 'gone', 'firstMorning', 'taxi', 'arrive'] as const;
export type Labels = Record<(typeof LABEL_KEYS)[number], string>;
/** The layout fills these in itself, so they pass through the translation untouched (without them i18n writes '[missing ... value]'). */
export const KEEP = { min: '%{min}', stop: '%{stop}', n: '%{n}', total: '%{total}', name: '%{name}' };
export const labels = (t: (key: string, vars?: Record<string, string>) => string): Labels =>
  Object.fromEntries(LABEL_KEYS.map((k) => [k, t(`live.${k}`, KEEP)])) as Labels;

/** When the surface should be gone: shortly after the departure. */
export const endsAt = (s: HeimwegState) => s.departs + END_AFTER_MS;
export const isOver = (s: HeimwegState, now: number) => now >= endsAt(s);

/** Trust boundary: push data and device storage. Returns null for anything that isn't a full, sane state. */
export function parseState(x: unknown): HeimwegState | null {
  if (!x || typeof x !== 'object') return null;
  const s = x as Record<string, unknown>;
  const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
  if (!num(s.departs) || !num(s.leaveAt) || !num(s.walkMin) || (s.leaveAt as number) > (s.departs as number)) return null;
  if (typeof s.stop !== 'string' || typeof s.lines !== 'string' || typeof s.live !== 'boolean') return null;
  if (s.status !== 'ok' && s.status !== 'changed' && s.status !== 'gone') return null;
  return {
    departs: s.departs as number,
    leaveAt: s.leaveAt as number,
    stop: s.stop,
    lines: s.lines,
    walkMin: s.walkMin as number,
    status: s.status,
    live: s.live,
    ...(s.final === true ? { final: true as const } : {}),
    ...(num(s.was) ? { was: s.was as number } : {}),
  };
}

export function parseSaved(raw: string | null): Saved | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<Saved>;
    const state = parseState(v.state);
    if (!state || typeof v.id !== 'string' || typeof v.attrs?.title !== 'string' || typeof v.attrs?.home !== 'string') return null;
    return { id: v.id, attrs: { title: v.attrs.title, home: v.attrs.home }, state, ...(typeof v.target === 'string' && TARGET.test(v.target) ? { target: v.target } : {}) };
  } catch {
    return null;
  }
}

/**
 * An Android push's data object. Expo delivers `data` as a JSON string (`dataString`, older builds `body`) or as the
 * object itself. Null when it isn't an object.
 */
export function pushData(data: unknown): Record<string, unknown> | null {
  if (!data || typeof data !== 'object') return null;
  const o = data as Record<string, unknown>;
  const json = typeof o.dataString === 'string' ? o.dataString : typeof o.body === 'string' ? o.body : null;
  if (!json) return o;
  try {
    const v = JSON.parse(json) as unknown;
    return v && typeof v === 'object' ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/**
 * The Android push data `{ type: 'heimweg', state, target }` (or `{ type: 'heimweg', end: true }`). `target`: the page
 * of the reminder it is for. `go`: it is time to leave, with the "Jetzt los" notification for a phone whose live one is not up.
 */
export function parseHeimwegPush(data: unknown): { end: true } | { state: HeimwegState; target?: string; go?: { title: string; body: string } } | null {
  const d = pushData(data);
  if (d?.type !== 'heimweg') return null;
  if (d.end === true) return { end: true };
  const state = parseState(d.state);
  if (!state) return null;
  const go = d.go as { title?: unknown; body?: unknown } | null | undefined;
  return {
    state,
    ...(typeof d.target === 'string' && TARGET.test(d.target) ? { target: d.target } : {}),
    ...(go && typeof go.title === 'string' && typeof go.body === 'string' ? { go: { title: go.title, body: go.body } } : {}),
  };
}

/** One phase of the Android notification, as the native module (modules/heimweg-live) reads it. */
type NotificationSpec = {
  title: string;
  text: string;
  sub?: string; // header text before the countdown: "mitda • Los in • 12:03"
  when?: number; // ms epoch the chronometer counts down to
  ongoing: boolean; // also asks for promotion to an Android 16 Live Update
  timeoutAt: number; // ms epoch: the system removes it
  color: string;
  channel: string;
  url: string;
};
export type AndroidSpec = NotificationSpec & { next?: NotificationSpec; nextAt?: number };

/**
 * Android content per state. Before `leaveAt` it counts down to leaving, then (switched natively by an alarm)
 * to the departure. `gone` is a plain, dismissible notification without a countdown.
 */
export function androidSpec(
  attrs: HeimwegAttributes,
  s: HeimwegState,
  o: { t: (key: string, vars?: Record<string, string | number>) => string; hm: (ms: number) => string; now: number; url: string; color: string },
): AndroidSpec {
  const { t, hm, now } = o;
  const dep = `${hm(s.departs)} ${t('live.from')} ${s.stop}`;
  const base = { color: o.color, channel: t('live.channel'), url: o.url };
  if (s.status === 'gone') {
    return {
      ...base,
      title: t('live.gone'),
      text: `${t('live.firstMorning')} ${dep}`,
      ongoing: false,
      timeoutAt: Math.min(endsAt(s), now + HOUR),
    };
  }
  const text = [s.lines, t('live.walk', { min: s.walkMin }), s.final ? t('live.final') : '', s.live ? t('live.live') : '', attrs.title].filter(Boolean).join(' · ');
  const go: NotificationSpec = { ...base, title: t('live.leaveNowTitle', { dep }), text, sub: t('live.departsIn'), when: s.departs, ongoing: true, timeoutAt: endsAt(s) };
  if (now >= s.leaveAt) return go;
  return {
    ...go,
    title: s.status === 'changed' ? t('live.changedTitle', { dep }) : dep,
    sub: t('live.leaveIn'),
    when: s.leaveAt,
    next: go,
    nextAt: s.leaveAt,
  };
}
