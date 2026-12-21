// Live signals on cards and pages (docs/tech/HYPE.md "Live signals"): what is true right now, worded by the device's
// clock. The rules and thresholds are convex/lib/live.ts; the strings are i18n/tonight.ts.
import { useConvexAuth, useQuery } from 'convex/react';

import { api } from '@convex/_generated/api';
import { clock } from '@convex/lib/hours';
import { eventPhase } from '@convex/lib/live';
import { isTonight } from '@convex/lib/plan';
import { CITY_TZ, HOUR } from '@convex/lib/time';
import { useKept } from '@/hooks/use-kept';
import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { startsInMin, validNow } from '@/utils/deal-window';
import { nightKey } from '@/utils/format';


type Busy = { tonightUntil?: number | null };

/** "Heute was los", while it is true: the server says until when (the night's or the event's end). */
export const busyLabel = (item: Busy) => (item.tonightUntil != null && item.tonightUntil > Date.now() ? t('tonight.busy') : undefined);

/**
 * The one live label of a card, or undefined: then the card shows its ranking reason or its social proof.
 * Priority: "Runde sucht noch 2" → "Heute was los". The round comes from a query of the viewer's own (rounds are only
 * visible inside one age pool); every card asks the same question, so it is one subscription for the whole list.
 */
export function useLiveLabel(item: Busy & { _id: string }) {
  const { isAuthenticated } = useConvexAuth();
  // The hour, not the minute: the answer stays cached and the cards share it. Ticks every 5 minutes, so a card left on
  // screen moves to the next hour (and "Heute was los" runs out) without a remount.
  const hour = queryClock(useNow(5 * 60_000), HOUR);
  const rounds = useKept(useQuery(api.live.rounds, isAuthenticated ? { now: hour } : 'skip'), isAuthenticated);
  const seats = rounds?.[item._id];
  return seats ? t('tonight.round', { count: seats }) : busyLabel(item);
}

/** "Gleich los" / "Läuft gerade", where a card or page names the event's day. Not for one that is simply on ("bis So"). */
export function phaseLabel(event: { startsAt: number; endsAt?: number | null; runsUntil?: number | null }, now = Date.now()) {
  const phase = event.runsUntil == null ? eventPhase(event, now) : null;
  return phase ? t(`tonight.${phase}`) : undefined;
}

type Window = { validWeekdays: number[]; validFromTime: string | null; validToTime: string | null };

/**
 * The one state in front of a deal, where a deal is shown: "Fast weg" → "Läuft jetzt" → "Heute ab 21 Uhr".
 * Nothing when all are gone (the ticket says that itself) and nothing for a deal that always runs: it has no "now".
 */
export function dealState(deal: Window, left: 'none' | 'few' | 'some', now: number) {
  if (left !== 'some') return left === 'few' ? t('tonight.deal.few') : undefined;
  if (!deal.validFromTime && !deal.validToTime && deal.validWeekdays.length % 7 === 0) return undefined;
  if (validNow(deal, now)) return t('tonight.deal.now');
  if (startsInMin(deal, now) == null) return undefined;
  const [h, m] = deal.validFromTime!.split(':').map(Number);
  return t('tonight.deal.from', { time: m ? clock(h * 60 + m) : t('hours.hour', { h }) });
}

/**
 * `dealState` for the deal line of a card: the window comes with the card's deal, what is left from one shared query
 * (convex/live.ts), by the place the deal belongs to. `startsAt`: the card is an event's, and its deal is the one of
 * its own night, so on another day's card "now" would be wrong.
 */
export function useDealState(deal: Window | null | undefined, placeId: string | undefined, startsAt?: number) {
  // Ticks each minute for "Läuft jetzt"; the query arg is the night, so the subscription stays the same all night.
  const now = useNow();
  const left = useQuery(api.live.deals, deal ? { night: nightKey(now) } : 'skip');
  // By the deal the card shows; a card from a backend before 1.45 has no deal id and reads by its place.
  const key = (deal && '_id' in deal && typeof deal._id === 'string' ? deal._id : placeId) ?? '';
  return deal && (startsAt === undefined || isTonight(startsAt, now, CITY_TZ)) ? dealState(deal, left?.[key] || 'some', now) : undefined;
}
