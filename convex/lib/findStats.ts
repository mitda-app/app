// How often admins had to correct what a source found (docs/tech/FINDS.md "How right a source is"), per source and
// field: the figure an admin looks at before letting a source publish on its own. Pure, except the two ctx helpers.
import type { Doc, Id } from '../_generated/dataModel';
import type { MutationCtx } from '../_generated/server';
import { MIN } from './time.ts';

/** The tallies on `sources.stats`. `fields`: 'time' = corrected (the source gave it), '+age' = filled in (it left it out). */
export type Stats = { since: number; live: number; fixed: number; fields: Record<string, number>; misread: number; discarded: number };

type Shown = Pick<Doc<'events'>, 'title' | 'startsAt' | 'endsAt' | 'placeId' | 'isFree' | 'priceMin' | 'priceMax' | 'ageMin' | 'ticketUrl' | 'categories' | 'imageId' | 'imageUrl'>;
type Said = { noTime?: boolean; categories?: string[] } | undefined;

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const name = (mark: string) => mark.replace('+', '');
export const isFix = (mark: string) => !mark.startsWith('+');

/**
 * What an admin's save changed of a found event, added to what earlier saves did (`marks`, kept on its find). A field
 * the event had is corrected; one it lacked, or had only as our stand-in (a start without a time, the source's default
 * categories), is filled in. A field is marked once: filled in and then changed again stays filled in.
 */
export function edited(before: Shown, after: Shown, fact: Said, marks: string[] = []): string[] {
  // Forms send "8 €" as 8–8 and tidy spaces: not a change.
  const price = (e: Shown) => (e.isFree ? 'free' : e.priceMin === undefined ? undefined : [e.priceMin, e.priceMax ?? e.priceMin]);
  const title = (e: Shown) => e.title.trim().replace(/\s+/g, ' ');
  const picture = (e: Shown) => e.imageId ?? e.imageUrl;
  const fields: [string, boolean, boolean][] = [
    // [field, changed, had a value of the source]
    ['title', title(before) !== title(after), true],
    ['time', Math.abs(before.startsAt - after.startsAt) >= MIN, !fact?.noTime],
    ['end', !same(before.endsAt, after.endsAt), before.endsAt !== undefined],
    ['place', !same(before.placeId, after.placeId), before.placeId !== undefined],
    ['price', !same(price(before), price(after)), price(before) !== undefined],
    ['age', !same(before.ageMin, after.ageMin), before.ageMin !== undefined],
    ['ticket', !same(before.ticketUrl, after.ticketUrl), before.ticketUrl !== undefined],
    ['categories', !same([...before.categories].sort(), [...after.categories].sort()), !!fact?.categories?.length],
    ['picture', !same(picture(before), picture(after)), picture(before) !== undefined],
  ];
  const fresh = fields.filter(([k, changed]) => changed && !marks.some((m) => name(m) === k)).map(([k, , had]) => (had ? k : `+${k}`));
  return [...marks, ...fresh];
}

/**
 * The source's tallies after one found event's fate. `outcome` 'live': approved, or published on its own; `marks`: what
 * admins changed of it, of which `counted` are in the tallies already (an event that went live on its own and was
 * edited later is counted per save, each field once). An event counts as corrected once, however many fields.
 */
export function tally(s: Stats | undefined, now: number, o: { outcome?: 'live' | 'misread' | 'discarded'; marks?: string[]; counted?: string[] }): Stats {
  const { outcome, marks = [], counted = [] } = o;
  const out = { ...(s ?? { since: now, live: 0, fixed: 0, misread: 0, discarded: 0 }), fields: { ...s?.fields } };
  if (outcome) out[outcome]++;
  if (marks.some(isFix) && !counted.some(isFix)) out.fixed++;
  for (const m of marks.filter((m) => !counted.includes(m))) out.fields[m] = (out.fields[m] ?? 0) + 1;
  return out;
}

/** The source that brought an event, and its find: the earliest find of a source (later ones only watch the event). */
async function creatorOf(ctx: MutationCtx, eventId: Id<'events'>) {
  const finds = await ctx.db
    .query('finds')
    .withIndex('by_event', (q) => q.eq('eventId', eventId))
    .take(50);
  const find = finds.find((f) => f.sourceId && f.fact);
  const source = find?.sourceId ? await ctx.db.get(find.sourceId) : null;
  return find && source ? { find, source } : null;
}

/**
 * Call after an admin saved an event (`before`: as it was). A found draft keeps what was changed on its find until it is
 * approved or discarded (`countFind`); one that went live on its own is counted at once.
 */
export async function noteEdit(ctx: MutationCtx, before: Doc<'events'>) {
  const [after, c] = [await ctx.db.get(before._id), await creatorOf(ctx, before._id)];
  if (!after || !c || !(c.find.counted === 'auto' || (!c.find.counted && before.review === 'pending'))) return;
  const counted = c.find.edits ?? [];
  const edits = edited(before, after, c.find.fact, counted);
  if (edits.length === counted.length) return;
  await ctx.db.patch(c.find._id, { edits });
  if (c.find.counted === 'auto') await ctx.db.patch(c.source._id, { stats: tally(c.source.stats, Date.now(), { marks: edits, counted }) });
}

/** A found event's fate, counted once for the source that brought it: approved, published on its own, or discarded. */
export async function countFind(ctx: MutationCtx, eventId: Id<'events'>, outcome: 'review' | 'auto' | 'misread' | 'discarded') {
  const c = await creatorOf(ctx, eventId);
  if (!c || c.find.counted) return;
  const live = outcome === 'review' || outcome === 'auto';
  await ctx.db.patch(c.find._id, { counted: live ? outcome : 'no' });
  await ctx.db.patch(c.source._id, { stats: tally(c.source.stats, Date.now(), live ? { outcome: 'live', marks: outcome === 'review' ? c.find.edits : [] } : { outcome }) });
}
