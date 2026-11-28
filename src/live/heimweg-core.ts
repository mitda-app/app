// Heimweg live surface: shared types and pure rules (docs/tech/TRANSIT.md "Live surface (native)").
// No app imports here, so `node --test src/live/heimweg-core.test.ts` runs it directly.

export type HeimwegState = {
  departs: number; // ms epoch: the first vehicle leaves
  leaveAt: number; // ms epoch: when to leave the venue (departs - walk)
  stop: string; // "Bf Mitte"
  lines: string; // "RB30 › RB2" (already joined)
  walkMin: number;
  status: 'ok' | 'changed' | 'gone'; // gone: nothing tonight; departs/leaveAt are then the first morning connection
  live: boolean; // uses real-time data
};
export type HeimwegAttributes = { title: string /* event or place name */; home: string /* home label, stays on device */ };

/** What the device keeps so `activeHeimweg()` survives a restart. */
export type Saved = { id: string; attrs: HeimwegAttributes; state: HeimwegState };

export const STORE_KEY = 'mitda.heimweg';
/** The surface stays this long after the departure, then it ends itself. */
export const END_AFTER_MS = 2 * 60_000;

/**
 * Brand accent (BRAND.md "Colour": blue = action), light and dark. Mirrors `brandPalette.accent` in
 * src/constants/theme.ts, which isn't exported and is hook-only; the native layouts need plain hex.
 * shortcut: a copy of two theme values, replace with a theme export when theme.ts exposes the palette.
 */
export const LIVE_TINT = { light: '#004AFD', dark: '#3A67FF' } as const;

/** The strings the native layouts need, by key in src/i18n/live.ts. */
export const LABEL_KEYS = ['name', 'leaveIn', 'leaveNow', 'departsIn', 'from', 'walk', 'live', 'changed', 'gone', 'firstMorning'] as const;
export type Labels = Record<(typeof LABEL_KEYS)[number], string>;
export const labels = (t: (key: string) => string): Labels =>
  Object.fromEntries(LABEL_KEYS.map((k) => [k, t(`live.${k}`)])) as Labels;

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
  return { departs: s.departs as number, leaveAt: s.leaveAt as number, stop: s.stop, lines: s.lines, walkMin: s.walkMin as number, status: s.status, live: s.live };
}

export function parseSaved(raw: string | null): Saved | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<Saved>;
    const state = parseState(v.state);
    if (!state || typeof v.id !== 'string' || typeof v.attrs?.title !== 'string' || typeof v.attrs?.home !== 'string') return null;
    return { id: v.id, attrs: { title: v.attrs.title, home: v.attrs.home }, state };
  } catch {
    return null;
  }
}

/**
 * The Android push data `{ type: 'heimweg', state }` (or `{ type: 'heimweg', end: true }`).
 * Expo delivers `data` as a JSON string (`dataString`, older builds `body`) or as the object itself.
 */
export function parseHeimwegPush(data: unknown): { end: true } | { state: HeimwegState } | null {
  let d: unknown = data;
  if (d && typeof d === 'object') {
    const o = d as Record<string, unknown>;
    const json = typeof o.dataString === 'string' ? o.dataString : typeof o.body === 'string' ? o.body : null;
    if (json) {
      try {
        d = JSON.parse(json);
      } catch {
        return null;
      }
    }
  }
  if (!d || typeof d !== 'object' || (d as { type?: unknown }).type !== 'heimweg') return null;
  if ((d as { end?: unknown }).end === true) return { end: true };
  const state = parseState((d as { state?: unknown }).state);
  return state ? { state } : null;
}

/** One phase of the Android notification, as the native module (modules/heimweg-live) reads it. */
export type NotificationSpec = {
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
  o: { t: (key: string, vars?: Record<string, string | number>) => string; hm: (ms: number) => string; now: number; url: string },
): AndroidSpec {
  const { t, hm, now } = o;
  const dep = `${hm(s.departs)} ${t('live.from')} ${s.stop}`;
  const base = { color: LIVE_TINT.light, channel: t('live.channel'), url: o.url };
  if (s.status === 'gone') {
    return {
      ...base,
      title: t('live.gone'),
      text: `${t('live.firstMorning')} ${dep}`,
      ongoing: false,
      timeoutAt: Math.min(endsAt(s), now + 60 * 60_000),
    };
  }
  const text = [s.lines, t('live.walk', { min: s.walkMin }), s.live ? t('live.live') : '', attrs.title].filter(Boolean).join(' · ');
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
