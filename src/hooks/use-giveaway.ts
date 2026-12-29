import { useQueries } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useMemo } from 'react';

import { api } from '@convex/_generated/api';
import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n';
import { useFlag } from '@/utils/flags';
import { formatDeadline } from '@/utils/format';
import { openGiveaway, prizeText, type EventGiveaway } from '@/utils/giveaway';

/** The words of an event's open giveaway for its card (`GiveawayHem`) and, as `short`, its row; null without one, once it is drawn, and while entering is switched off. */
export function useOpenGiveaway(item: { giveaway?: EventGiveaway | null } | null) {
  const on = useFlag('giveaways');
  const now = useNow(60_000, !!item?.giveaway);
  const g = on ? openGiveaway(item?.giveaway, now) : null;
  if (!g) return null;
  const words = { what: prizeText(g.count, g.prize), at: formatDeadline(g.drawAt, now) };
  return { title: t('giveaway.hem.win', words), line: t('giveaway.hem.until', words), short: t('giveaway.hem.line', words) };
}

export type EventEntry = NonNullable<FunctionReturnType<typeof api.giveaways.forEvent>>;
export type MyGiveaway = FunctionReturnType<typeof api.giveaways.mine>[number];

// `useQueries` hands an error back instead of throwing it: a giveaway that cannot be read never takes the event's page
// or Pläne down with it.
/** The giveaway on an event's page, with the viewer's own entry; undefined while loading, null when there is nothing to show. */
export function useEventEntry(eventId: string | undefined): EventEntry | null | undefined {
  const queries = useMemo(() => (eventId ? { g: { query: api.giveaways.forEvent, args: { eventId } } } : {}), [eventId]);
  const g: unknown = (useQueries(queries as Parameters<typeof useQueries>[0]) as Record<string, unknown>).g;
  return g instanceof Error || !eventId ? null : (g as EventEntry | null | undefined);
}

/** What the viewer is in, soonest first; `on` = signed in. undefined while loading. */
export function useMyGiveaways(on: boolean): MyGiveaway[] | undefined {
  const queries = useMemo(() => (on ? { list: { query: api.giveaways.mine, args: {} } } : {}), [on]);
  const list: unknown = (useQueries(queries as Parameters<typeof useQueries>[0]) as Record<string, unknown>).list;
  return list instanceof Error || !on ? [] : (list as MyGiveaway[] | undefined);
}
