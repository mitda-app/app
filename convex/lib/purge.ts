// What the bin's purge leaves behind in rows that hold ids in arrays or without an index (docs/tech/BIN.md "The sweep"):
// the same for every table, so it is pure and node:test loads it. convex/purge.ts pages through the tables with it.
import { metersBetween } from '../../src/utils/near.ts';
import { NEARBY_M, placeMatch } from './match.ts';

/** The tables the sweep pages through: their ids sit in arrays or fields no index reaches. */
export const SWEEP = [
  'places',
  'plans',
  'lists',
  'evenings',
  'guides',
  'drops',
  'guideIdeas',
  'walks',
  'users',
  'followNews',
  'gatherings',
  'rounds',
  'crewOut',
  'roundMates',
  'visits',
  'notifications',
  'securityEvents',
  'requests',
] as const;
export type SweepTable = (typeof SWEEP)[number];

type Row = Record<string, unknown>;
type Patch = Record<string, unknown>;
/** 'delete': the row means nothing without what went; a patch: the ids taken out; null: nothing of it went. */
export type Stripped = 'delete' | Patch | null;

const ids = <T extends string | { id: string }>(xs: T[] | undefined, gone: Set<string>) => {
  const kept = (xs ?? []).filter((x) => !gone.has(typeof x === 'string' ? x : x.id));
  return kept.length === (xs ?? []).length ? null : kept;
};

/** One array field without the gone ids; an emptied optional array is unset. */
function arrays(row: Row, fields: string[], gone: Set<string>, unsetEmpty = false): Patch | null {
  const patch: Patch = {};
  for (const f of fields) {
    const kept = ids(row[f] as string[] | undefined, gone);
    if (kept) patch[f] = unsetEmpty && kept.length === 0 ? undefined : kept;
  }
  return Object.keys(patch).length ? patch : null;
}

const any = (row: Row, fields: string[], gone: Set<string>) => fields.some((f) => typeof row[f] === 'string' && gone.has(row[f] as string));

/**
 * One row of a sweep table with the gone ids (purged Places, events, series, deals) taken out. `names`: a gone Place's
 * name, for an invitation that was at it (it keeps the name as a spot).
 */
export function stripped(table: SweepTable, row: Row, gone: Set<string>, names: Record<string, string> = {}): Stripped {
  switch (table) {
    case 'places':
      return arrays(row, ['like', 'also'], gone, true);
    case 'plans': {
      // A plan whose winner went, or with no option left, is over: nothing to vote on or go to.
      if (any(row, ['winnerId', 'winnerPlaceId'], gone)) return 'delete';
      const patch = arrays(row, ['eventIds', 'placeIds', 'stops'], gone);
      if (!patch) return null;
      const left = ((patch.eventIds ?? row.eventIds) as unknown[]).length + (((patch.placeIds ?? row.placeIds) as unknown[] | undefined)?.length ?? 0);
      return left === 0 ? 'delete' : patch;
    }
    case 'evenings': {
      const patch = arrays(row, ['stops'], gone);
      return patch && (patch.stops as unknown[]).length === 0 ? 'delete' : patch;
    }
    case 'lists':
    case 'guides':
    case 'drops':
    case 'guideIdeas':
      return arrays(row, ['items'], gone);
    case 'walks':
      return arrays(row, ['near'], gone);
    case 'users': {
      const less = row.less as { places: string[]; series: string[] } | undefined;
      const patch = less && arrays(less, ['places', 'series'], gone);
      return patch ? { less: { ...less, ...patch } } : null;
    }
    case 'followNews': {
      const items = row.items as { id: string; placeId?: string }[];
      const kept = items.filter((i) => !gone.has(i.id) && !(i.placeId && gone.has(i.placeId)));
      return kept.length === items.length ? null : kept.length === 0 ? 'delete' : { items: kept };
    }
    case 'gatherings': {
      const where = row.where as { kind: string; placeId?: string };
      return where.kind === 'place' && gone.has(where.placeId!) ? { where: { kind: 'spot', label: names[where.placeId!] ?? '?' } } : null;
    }
    case 'rounds':
      return any(row, ['meetPlaceId'], gone) ? { meetPlaceId: undefined, meet: undefined } : null; // meets at the entrance again
    case 'crewOut':
      return any(row, ['eventId'], gone) ? { eventId: undefined } : null;
    case 'roundMates':
      return any(row, ['eventId'], gone) ? 'delete' : null;
    case 'visits':
      return any(row, ['eventId', 'placeId', 'seriesId'], gone) ? 'delete' : null;
    case 'notifications':
      return any(row, ['target'], gone) ? 'delete' : null;
    case 'securityEvents':
      return any(row, ['placeId'], gone) ? { placeId: undefined } : null;
    case 'requests':
      // A claim of a Place that is gone: nothing left to claim.
      return any(row, ['placeId'], gone) ? { placeId: undefined, ...(row.status === 'pending' && { status: 'rejected', rejectReason: 'Place gelöscht' }) } : null;
  }
}

type Pin = { name: string; lat: number; lng: number };

/**
 * A spot a place source lists (Google Maps, OpenStreetMap) that is a Place we deleted for good: a `purged` tombstone
 * with its name, close by. Such a spot is kept as a quiet find and never asked about as new.
 */
export const wasPurged = (spot: Pin, tombs: { name: string; lat?: number; lng?: number }[]) =>
  tombs.some((t) => t.lat !== undefined && t.lng !== undefined && placeMatch(spot, t as Pin) !== null && metersBetween(spot, t as Pin) <= NEARBY_M);
