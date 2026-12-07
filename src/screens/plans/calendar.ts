import { optionPath, optionWhere } from '@/screens/vote/options';
import { mapsQuery } from '@/utils/entry';
import { formatTime } from '@/utils/format';

type Kind = 'event' | 'place';
type Where = { kind: Kind; title: string | null; placeName: string | null; address?: string | null };
type Winner = Where & { _id: string; title: string; startsAt: number; endsAt?: number | null };
export type CalendarStop = Where & { at: number; gone: boolean };

/**
 * What `AddToCalendar` gets for something that stands (docs/tech/SHARING.md "Calendar"): the winner of a fixed plan,
 * or a round's event (`token` null). The Place with its address is the location, and the notes link back to the plan.
 * An evening plan (`stops`) is one entry from its first stop to its last, the stops in the notes, at the first stop.
 * `city`: the region's name, for a location without an address (a backend from before 1.45).
 */
export function planEntry(token: string | null, winner: Winner, stops?: readonly CalendarStop[] | null, city?: string) {
  const on = stops?.filter((s) => !s.gone);
  const at = on?.[0] ?? winner;
  const where = at.title ? optionWhere({ ...at, title: at.title }) : null;
  return {
    // An evening is the plan's own entry. One winner keeps the event's id: a second "In den Kalender" on its page updates the entry.
    id: stops && token ? token : winner._id,
    path: token ? `/v/${token}` : optionPath(winner),
    title: winner.title,
    startsAt: winner.startsAt,
    endsAt: winner.endsAt,
    location: where ? (at.address ? `${where}, ${at.address}` : mapsQuery(where, null, city)) : undefined,
    description: on?.map((s) => `${formatTime(s.at)} ${s.title}`).join('\n'),
  };
}
