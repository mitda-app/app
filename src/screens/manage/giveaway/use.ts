// What the pages of Mein Place read about giveaways (convex/giveaways.ts).
import { useQueries } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useMemo } from 'react';

import { api } from '@convex/_generated/api';
import { DAY } from '@convex/lib/time';
import { t } from '@/i18n';
import { formatDay, formatDayMonth, formatTime } from '@/utils/format';
import { errorCode, errorText } from '@/utils/manage-error';

export type VenueGiveaway = FunctionReturnType<typeof api.giveaways.forVenue>;
export type Giveaway = NonNullable<VenueGiveaway['giveaway']>;
export type Door = NonNullable<FunctionReturnType<typeof api.giveaways.door>>;

type Queries = Parameters<typeof useQueries>[0];

/** "Mi. 18:00" within the week, "Mi. 6.1. · 18:00" further out. */
export const whenText = (ms: number, now: number) => (Math.abs(ms - now) < 6 * DAY ? `${formatDay(ms)} ${formatTime(ms)}` : `${formatDay(ms)} ${formatDayMonth(ms)} · ${formatTime(ms)}`);

/** 'exists' means a source elsewhere in the dashboard. */
export const giveawayError = (e: unknown) => (errorCode(e) === 'exists' ? t('manage.giveaway.exists') : errorText(e));

/**
 * The giveaway of an event, for a row on a page that is about something else: `useQueries` hands an error back instead
 * of throwing, so the event's form never breaks over it. Undefined while loading, null when it can't be read.
 */
export function useGiveaway(org: string, eventId: string): VenueGiveaway | null | undefined {
  // Not compiled: `useQueries` needs the same object on every render (see src/screens/plans/items.tsx).
  'use no memo';
  const queries = useMemo((): Queries => ({ g: { query: api.giveaways.forVenue, args: { organizerId: org, eventId } } }), [org, eventId]);
  const g: VenueGiveaway | Error | undefined = useQueries(queries).g;
  return g instanceof Error ? null : g;
}

/** Tonight's door lists, by event. Read beside "Heute", so it must not break the page either. */
export function useDoors(org: string, now: number): ReadonlyMap<string, Door> {
  'use no memo';
  const queries = useMemo((): Queries => ({ doors: { query: api.giveaways.tonight, args: { organizerId: org, now } } }), [org, now]);
  const doors: FunctionReturnType<typeof api.giveaways.tonight> | undefined | Error = useQueries(queries).doors;
  return new Map(doors && !(doors instanceof Error) ? doors.map((d) => [d.eventId, d.door]) : []);
}
