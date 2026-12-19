// Deal live surface: state, labels, device storage and the Android spec (docs/design/SYSTEM_INTEGRATION.md "Deal").
// It gets the guest to the bar and into the redeem screen in time. It is not the proof: no live code, no sign of the night.
// No app imports here, so `node --test src/live/deal-core.test.ts` runs it directly.
import type { AndroidSpec } from './heimweg-core.ts';
import { perkText } from '../../convex/lib/perk.ts';

export const DEAL_LIVE_NAME = 'Deal';
/** "Eingelöst." / "Abgelaufen." stays this long, then the surface goes. */
export const END_SHOW_MS = 8000;

/**
 * What the surface shows. `until` is the one deadline: `claimedUntil` while secured, `showUntil` once activated, the
 * same number the in-app time ring runs to. Past it the layouts say the end by themselves (`endOf`), without the app.
 */
export type DealLiveState = {
  mark: string; // "4+"
  perk: string; // the row's own: the alcohol-free wording for a guest under 18
  checkId: boolean;
  trial: boolean;
  until: number;
  from?: number; // when this countdown began (secured, then activated): where the ring and the bar start
  at?: string; // "21:14", set once activated
  end?: 'done' | 'expired';
};

/** The redemption as `redemptions.get` returns it, with the screen's own state (it moves on at a deadline before the server answers). */
type Row = { claimedUntil: number | null; showUntil: number; time: number; perk: string; checkId: boolean; trial: boolean };
type ScreenState = 'claimed' | 'live' | 'done' | 'expired';

/** The deadline the redeem screen's ring and the surface both count to; null when nothing runs. */
export const redeemDeadline = (r: Pick<Row, 'claimedUntil' | 'showUntil'>, state: ScreenState | null): number | null =>
  state === 'claimed' ? r.claimedUntil : state === 'live' ? r.showUntil : null;

export function dealLiveState(r: Row, state: ScreenState, o: { mark: string; hm: (ms: number) => string }): DealLiveState {
  const on = state === 'live' || state === 'done';
  return {
    mark: o.mark,
    perk: perkText(r.perk),
    checkId: r.checkId,
    trial: r.trial,
    until: on ? r.showUntil : (r.claimedUntil ?? 0),
    ...(on && { from: r.time }),
    ...(on && { at: o.hm(r.time) }),
    ...((state === 'done' || state === 'expired') && { end: state }),
  };
}

/** The end a surface shows: told by the app, or reached by the clock. The iOS layout repeats this inline (widget runtime). */
export const endOf = (s: DealLiveState, now: number): DealLiveState['end'] => s.end ?? (now >= s.until ? (s.at ? 'done' : 'expired') : undefined);

/** The strings the native layouts need, by key under `live.deal` in src/i18n/live.ts. */
const DEAL_LABEL_KEYS = ['secured', 'left', 'activated', 'activate', 'checkId', 'show', 'showSay', 'done', 'expired', 'trial'] as const;
export type DealLabels = Record<(typeof DEAL_LABEL_KEYS)[number], string>;
export const dealLabels = (t: (key: string) => string): DealLabels =>
  Object.fromEntries(DEAL_LABEL_KEYS.map((k) => [k, t(`live.deal.${k}`)])) as DealLabels;

/** The last deal this device showed. Kept after it ends: a surface the user swiped away stays away. `id`: the iOS activity id ('' on Android). */
export type DealSaved = { redemptionId: string; id: string; title: string; state: DealLiveState };
export const DEAL_STORE_KEY = 'mitda.deal';

/** Trust boundary (device storage). */
export function parseDealSaved(raw: string | null): DealSaved | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<DealSaved>;
    const s = v.state as Partial<DealLiveState> | undefined;
    if (typeof v.redemptionId !== 'string' || typeof v.id !== 'string' || typeof v.title !== 'string' || !s) return null;
    if (typeof s.mark !== 'string' || typeof s.perk !== 'string' || typeof s.until !== 'number' || !Number.isFinite(s.until)) return null;
    if ((s.at !== undefined && typeof s.at !== 'string') || (s.end !== undefined && s.end !== 'done' && s.end !== 'expired')) return null;
    return {
      redemptionId: v.redemptionId,
      id: v.id,
      title: v.title,
      state: { mark: s.mark, perk: s.perk, checkId: s.checkId === true, trial: s.trial === true, until: s.until, ...(typeof s.from === 'number' && Number.isFinite(s.from) && { from: s.from }), ...(s.at !== undefined && { at: s.at }), ...(s.end && { end: s.end }) },
    };
  } catch {
    return null;
  }
}

type T = (key: string, vars?: Record<string, string | number>) => string;

/** "Weltecho", a trial run by the venue's own team "Weltecho · Probelauf". The iOS layout repeats this inline. */
const placeLine = (t: T, title: string, s: DealLiveState) => (s.trial ? `${title} · ${t('live.deal.trial')}` : title);

/**
 * Android content: title the Place, text the perk, header "Gesichert" or "Aktiviert 21:14" and the system countdown.
 * The system removes it at the deadline (no alarm, so nothing false stays). An end told by the app shows for a moment.
 */
export function dealAndroidSpec(
  redemptionId: string,
  title: string,
  s: DealLiveState,
  o: { t: T; now: number; scheme: string; color: string },
): AndroidSpec & { slot: 'deal' } {
  const { t } = o;
  const base = { color: o.color, channel: t('live.deal.channel'), url: `${o.scheme}redeem/${encodeURIComponent(redemptionId)}`, slot: 'deal' as const, title: placeLine(t, title, s) };
  const perk = `${s.mark} ${s.perk}`;
  const end = endOf(s, o.now);
  if (end) return { ...base, text: `${t(`live.deal.${end}`)} ${perk}`, ongoing: false, timeoutAt: o.now + END_SHOW_MS };
  const live = { ...base, ongoing: true, when: s.until, timeoutAt: s.until };
  if (!s.at) return { ...live, text: perk, sub: t('live.deal.secured') };
  return {
    ...live,
    text: `${[perk, s.checkId ? t('live.deal.checkId') : ''].filter(Boolean).join(' · ')}\n${t('live.deal.show')}`,
    sub: `${t('live.deal.activated')} ${s.at}`,
  };
}
