// Round live surface: labels, device storage and the Android spec (docs/tech/SOCIAL.md, server: convex/lib/roundLive.ts).
// No app imports here, so `node --test src/live/round-core.test.ts` runs it directly.
import { liveEndsAt, parseRoundPush, type RoundLiveState } from '../../convex/lib/roundLive.ts';
import { KEEP, pushData, type AndroidSpec } from './heimweg-core.ts';

export { LIVE_NAME, liveEndsAt, liveWindow, type RoundLiveState } from '../../convex/lib/roundLive.ts';

/** The strings the native layouts need, by key under `live.round` in src/i18n/live.ts. */
const ROUND_LABEL_KEYS = ['name', 'meetIn', 'meetNow', 'entrance', 'bar', 'preDrink', 'hereOf', 'allHere', 'onWay', 'here', 'late', 'where', 'cantMake', 'home'] as const;
export type RoundLabels = Record<(typeof ROUND_LABEL_KEYS)[number], string>;
export const roundLabels = (t: (key: string, vars?: Record<string, string>) => string): RoundLabels =>
  Object.fromEntries(ROUND_LABEL_KEYS.map((k) => [k, t(`live.round.${k}`, KEEP)])) as RoundLabels;

/**
 * The last round this device showed. Kept after it ends: a round starts its surface once, so one the user
 * swiped away stays away. `id` is the iOS activity id ('' on Android).
 */
export type RoundSaved = { roundId: string; id: string; title: string; state: RoundLiveState };
export const ROUND_STORE_KEY = 'mitda.round';

export function parseRoundSaved(raw: string | null): RoundSaved | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<RoundSaved>;
    if (typeof v.roundId !== 'string' || typeof v.id !== 'string' || typeof v.title !== 'string' || !validState(v.state)) return null;
    return { roundId: v.roundId, id: v.id, title: v.title, state: v.state };
  } catch {
    return null;
  }
}

/** Trust boundary (push data, storage): the fields every layout reads, with their types. */
function validState(s: unknown): s is RoundLiveState {
  if (!s || typeof s !== 'object') return false;
  const o = s as Record<string, unknown>;
  return (
    typeof o.meetAt === 'number' &&
    Number.isFinite(o.meetAt) &&
    typeof o.spot === 'string' &&
    (o.spotName === undefined || typeof o.spotName === 'string') &&
    Array.isArray(o.here) &&
    o.here.every((n) => typeof n === 'string') &&
    typeof o.total === 'number' &&
    (o.last === undefined || (!!o.last && typeof (o.last as { name?: unknown }).name === 'string' && typeof (o.last as { say?: unknown }).say === 'string')) &&
    (o.status === 'on' || o.status === 'off')
  );
}

/** The Android push data `{ type: 'round', roundId, state }`, unwrapped by `pushData`, with the full state check. */
export function parseRoundData(data: unknown): { roundId: string; state: RoundLiveState } | null {
  const msg = parseRoundPush(pushData(data));
  return msg && validState(msg.state) ? msg : null;
}

type T = (key: string, vars?: Record<string, string | number>) => string;

/** "Am Eingang" / "Drinnen an der Bar" / "Vorglühen: Atomino". The iOS layout repeats this inline (widget runtime). */
const spotLine = (t: T, s: RoundLiveState) =>
  s.spot === 'bar' ? t('live.round.bar') : s.spot === 'place' ? (s.spotName ? `${t('live.round.preDrink')}: ${s.spotName}` : t('live.round.preDrink')) : t('live.round.entrance');

/** "3 von 5 da" and the newest message ("Lena ist da"). */
const hereLine = (t: T, s: RoundLiveState) => t('live.round.hereOf', { n: s.here.length, total: s.total });
const SAYS: readonly string[] = ['onWay', 'here', 'late', 'where', 'cantMake', 'home'];
const sayLine = (t: T, s: RoundLiveState) => (s.last && SAYS.includes(s.last.say) ? t(`live.round.${s.last.say}`, { name: s.last.name }) : '');

/**
 * Android content: before meetAt "Am Eingang · 22:30", header "Treffen in" + the system countdown; an alarm at meetAt
 * swaps to "Treffpunkt jetzt · Am Eingang" with who's here. Removed by the system when the window ends.
 */
export function roundAndroidSpec(
  roundId: string,
  title: string,
  s: RoundLiveState,
  o: { t: T; hm: (ms: number) => string; now: number; scheme: string; color: string },
): AndroidSpec & { slot: 'round' } {
  const { t } = o;
  const spot = spotLine(t, s);
  const base = { color: o.color, channel: t('live.round.channel'), url: `${o.scheme}r/${encodeURIComponent(roundId)}`, ongoing: true, timeoutAt: liveEndsAt(s), slot: 'round' as const };
  const now = {
    ...base,
    title: t('live.round.meetNowTitle', { spot }),
    text: [s.here.length ? s.here.join(', ') : '', hereLine(t, s), title].filter(Boolean).join(' · '),
  };
  if (o.now >= s.meetAt) return now;
  return {
    ...base,
    title: `${spot} · ${o.hm(s.meetAt)}`,
    text: [hereLine(t, s), sayLine(t, s), title].filter(Boolean).join(' · '),
    sub: t('live.round.meetIn'),
    when: s.meetAt,
    next: now,
    nextAt: s.meetAt,
  };
}
