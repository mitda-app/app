// Walk matrix (convex/walks.ts): pure parts, tested in walks.test.ts.
import { metersBetween } from '../../src/utils/near.ts';

type Spot = { id: string; lat: number; lng: number };
export type Near = { id: string; min: number };

/** Straight line first: only these get routed. */
export const NEAR_M = 2_000;
/** Longer walks aren't stored: the engine estimates (or takes transit) beyond that. */
export const MAX_WALK_S = 30 * 60;
/** MOTIS' default `onetomany_max_many`. */
export const MAX_MANY = 128;

/** The other spots within `NEAR_M` of `from`, nearest first, at most `MAX_MANY`. */
export const nearby = <T extends Spot>(from: Spot, all: T[]): T[] =>
  all
    .filter((p) => p.id !== from.id)
    .map((p) => ({ p, m: metersBetween(from, p) }))
    .filter((x) => x.m <= NEAR_M)
    .sort((a, b) => a.m - b.m)
    .slice(0, MAX_MANY)
    .map((x) => x.p);

/** MOTIS v1 one-to-many, walking on OSM paths ("latitude;longitude", many comma-separated). */
export function oneToManyUrl(base: string, one: Spot, many: Spot[]) {
  const q = new URLSearchParams({
    one: `${one.lat};${one.lng}`,
    many: many.map((p) => `${p.lat};${p.lng}`).join(','),
    mode: 'WALK',
    max: String(MAX_WALK_S),
    maxMatchingDistance: '250',
    arriveBy: 'false',
  });
  return `${base.replace(/\/$/, '')}/api/v1/one-to-many?${q}`;
}

/** Durations (same order as `many`, `{}` = no path) as whole minutes, rounded up; unreachable ones dropped. */
export const toNear = <T extends Spot>(many: T[], durations: { duration?: number }[]): { id: T['id']; min: number }[] =>
  many.flatMap((p, i) => {
    const s = durations[i]?.duration;
    return s !== undefined && s <= MAX_WALK_S ? [{ id: p.id, min: Math.max(1, Math.ceil(s / 60)) }] : [];
  });

/** Lookup over stored rows, both ways round (a row may lack a pair its partner has). */
export function lookup(rows: { placeId: string; near: Near[] }[]) {
  const m = new Map<string, number>();
  for (const r of rows) for (const n of r.near) m.set(`${r.placeId}|${n.id}`, n.min);
  return (a: string, b: string): number | undefined => m.get(`${a}|${b}`) ?? m.get(`${b}|${a}`);
}
