// Writes the model's memory (docs/tech/AI.md "Memory"): every point where a person overrules or confirms the machine
// calls one of these, one line each. `by`: who decided, kept as in the audit log and never sent to the model.
import type { Doc, Id } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../_generated/server';
import { changedIn, factText, fixOf, hoursText, mergeFixes, topicOf, VALUE_MAX, type Fix, type Topic } from './memory.ts';
import { fold } from './search.ts';
import { HOUR } from './time.ts';

/** The source that brought an event, and its find: the earliest find of a source (later ones only watch the event). */
export async function creatorOf(ctx: QueryCtx, eventId: Id<'events'>) {
  const finds = await ctx.db
    .query('finds')
    .withIndex('by_event', (q) => q.eq('eventId', eventId))
    .take(50);
  const find = finds.find((f) => f.sourceId && f.fact);
  const source = find?.sourceId ? await ctx.db.get(find.sourceId) : null;
  return find && source ? { find, source } : null;
}

/**
 * One decision. `fields`: what the machine said and what the person made of it; none, or all the same = left as it was.
 * `target`: what it was about; a later decision about the same thing and topic joins the first, so an event edited in
 * three steps and then approved is one decision, a changed one. Left out: always one of its own.
 */
export async function note(ctx: MutationCtx, d: { task: Topic; by: Id<'users'>; title: string; fields?: Fix[]; target?: string; sourceId?: Id<'sources'>; placeId?: Id<'places'>; note?: string }) {
  const at = Date.now();
  const fields = (d.fields ?? []).map((f) => ({ field: f.field, was: f.was.slice(0, VALUE_MAX), now: f.now.slice(0, VALUE_MAX) }));
  const old = d.target
    ? await ctx.db
        .query('aiCorrections')
        .withIndex('by_target', (q) => q.eq('target', d.target).eq('task', d.task))
        .first()
    : null;
  if (!old) return void (await ctx.db.insert('aiCorrections', { ...d, title: d.title.slice(0, 120), note: d.note?.slice(0, 200), fields, changed: changedIn(fields), at }));
  const merged = mergeFixes(old.fields, fields);
  if (JSON.stringify(merged) === JSON.stringify(old.fields)) return;
  await ctx.db.patch(old._id, { fields: merged, changed: changedIn(merged), at, by: d.by, learned: undefined, ...(d.note && { note: d.note.slice(0, 200) }) });
}

/** An event's dates are decided on one card, so together they are one thing (lib/dates.ts). */
const eventTarget = (e: Doc<'events'>) => e.dates ?? e._id;

const nameOf = async (ctx: QueryCtx, id: Id<'places'> | undefined) => (id ? ((await ctx.db.get(id))?.name ?? '') : '');

/** The value of a fact on both sides of a save, as text. */
async function fixFor(ctx: QueryCtx, fact: string, before: Doc<'places'> | Doc<'events'>, after: Doc<'places'> | Doc<'events'>): Promise<Fix> {
  if (fact === 'place' && 'title' in before && 'title' in after) return { field: fact, was: await nameOf(ctx, before.placeId), now: await nameOf(ctx, after.placeId) };
  return fixOf(fact, factText(fact, before), factText(fact, after));
}

/**
 * A person saved or confirmed `facts` of an event or a place (called by lib/facts.ts `noteOrigins`, before it marks them
 * as theirs): those whose value was still the model's are decisions about it. The value is taken from the row, not from
 * the find: its `fact` is what the source says by now.
 * `admin`: one of us changed them. Then a name the source wrote counts too: which words we take out of it is ours to
 * teach, while a venue that renames itself teaches nothing about others.
 */
export async function noteFacts(ctx: MutationCtx, before: Doc<'places'> | Doc<'events'>, after: Doc<'places'> | Doc<'events'>, facts: readonly string[], by: Id<'users'>, admin = false) {
  const ai = (fact: string) => after.origins?.[fact] === 'ai';
  const written = (fact: string) => admin && facts.includes(fact) && after.origins?.[fact] === 'source';
  if ('title' in after) {
    if (written('title')) {
      const fix = await fixFor(ctx, 'title', before, after);
      // The event's own page is where such a title is split (finder.ts `detail`).
      if (changedIn([fix])) await note(ctx, { task: 'detail', by, title: after.title, target: eventTarget(after), fields: [fix], sourceId: (await creatorOf(ctx, after._id))?.source._id, placeId: after.placeId });
    }
    // A draft the form just asked for says more about its text than the summary it replaced.
    const drafted = facts.includes('description') && (await noteWritten(ctx, by, 'draft', after.title, after.description, { placeId: after.placeId }));
    const theirs = facts.filter((f) => ai(f) && !(drafted && f === 'description'));
    if (theirs.length === 0) return;
    const c = await creatorOf(ctx, after._id);
    for (const [task, own] of Map.groupBy(theirs, (f) => topicOf(f, c?.find.fact))) {
      const fields = await Promise.all(own.map((f) => fixFor(ctx, f, before, after)));
      await note(ctx, { task, by, title: after.title, target: eventTarget(after), fields, sourceId: c?.source._id, placeId: after.placeId });
    }
    return;
  }
  const at = { by, title: after.name, placeId: after._id };
  if (written('name') && 'name' in before && before.name !== after.name) await note(ctx, { ...at, task: 'places', target: after._id, fields: [{ field: 'name', was: before.name, now: after.name }] });
  if (facts.includes('description')) await noteWritten(ctx, by, 'draft', after.name, after.description, at);
  if (facts.includes('hours')) await noteWritten(ctx, by, 'hours', '', hoursText(after.hours), at);
  // What its website sounded like is only shown beside the categories (`places.websiteKind`): the first person to decide them answers it.
  const kind = 'websiteKind' in before ? before.websiteKind : undefined;
  const decided = ['admin', 'venue'].includes(after.origins?.categories ?? '');
  const fields = [
    ...(await Promise.all(facts.filter(ai).map((f) => fixFor(ctx, f, before, after)))),
    ...(kind && facts.includes('categories') && !decided ? [{ field: 'kind', was: kind, now: after.categories.includes(kind) ? kind : factText('categories', after) }] : []),
  ];
  if (fields.length > 0) await note(ctx, { ...at, task: 'site', target: after._id, fields });
}

/** A found event's fate, decided by a person (called by lib/findStats.ts `countFind`). Its corrected fields are noted already; approving leaves those standing. */
export async function noteFound(ctx: MutationCtx, eventId: Id<'events'>, c: { find: Doc<'finds'>; source: Doc<'sources'> }, outcome: 'review' | 'misread' | 'discarded', by: Id<'users'>, why?: string) {
  const e = await ctx.db.get(eventId);
  if (!e) return;
  const base = { by, title: e.title, target: eventTarget(e), sourceId: c.source._id, placeId: e.placeId };
  // The gate's word beside the decision (convex/judge.ts). A no without a reason is about this one event, not about its like.
  const { gate } = c.find;
  if (gate?.sure && (gate.doubt || outcome === 'review' || why)) {
    const was = gate.doubt ?? 'none';
    await note(ctx, { ...base, task: 'gate', fields: [{ field: 'doubt', was, now: outcome === 'review' ? 'none' : (gate.doubt ?? 'discarded') }], note: why });
  }
  const read = c.source.reader === 'llm'; // else code read the page: what it lists is the source's, not the model's
  if (outcome !== 'review') {
    if (read) await note(ctx, { ...base, task: 'listing', fields: [{ field: 'event', was: 'new', now: outcome }], note: why });
    return;
  }
  const said = Object.keys(e.origins ?? {}).filter((f) => e.origins![f] === 'ai');
  for (const task of new Set<Topic>([...(read ? ['listing' as const] : []), ...said.map((f) => topicOf(f, c.find.fact))])) {
    const text = task === 'categories' ? factText('categories', e) : '';
    await note(ctx, { ...base, task, ...(text && { fields: [{ field: 'categories', was: text, now: text }] }) });
  }
}

/** "Änderung" answered: the model read new values off the page (`says`) for an event we show as `shown`. */
export async function noteChange(ctx: MutationCtx, source: Doc<'sources'> | null, shown: Doc<'events'>, says: Doc<'events'>, facts: string[], yes: boolean, by: Id<'users'>) {
  if (source?.reader !== 'llm') return;
  const fields = facts.map((f) => fixOf(f, factText(f, says), factText(f, yes ? says : shown)));
  await note(ctx, { task: 'listing', by, title: shown.title, fields, sourceId: source._id, placeId: shown.placeId });
}

/** An admin took a Place a source found out of the app, or put it back: the same word as a no to "Neuer Place", later. A venue's own Place says nothing about found ones. */
export async function noteShown(ctx: MutationCtx, place: Doc<'places'>, shown: boolean, by: Id<'users'>) {
  const finds = await ctx.db
    .query('finds')
    .withIndex('by_place', (q) => q.eq('placeId', place._id))
    .take(20);
  const find = finds.find((f) => f.sourceId && f.spot);
  if (!find) return;
  await note(ctx, { task: 'places', by, title: place.name, target: place._id, fields: [{ field: 'place', was: 'new', now: shown ? 'shown' : 'refused' }], sourceId: find.sourceId, placeId: place._id });
}

/** A "Neuer Place" answered: what the source said beside what the card's editors made of it, and which photo was taken of those the model picked. */
export async function notePlace(ctx: MutationCtx, find: Doc<'finds'>, yes: boolean, by: Id<'users'>, placeId?: Id<'places'>) {
  const { spot, fix = {} } = find;
  // What the source says itself. The rest is its website's, read by the model: `patchPlace` notes that (`noteFacts`).
  const own = Object.keys(fix).filter((k) => ['name', 'address', 'lat', 'lng', 'categories', 'hours', 'website', 'phone'].includes(k));
  if (!spot) return;
  const base = { by, title: spot.name, sourceId: find.sourceId, placeId };
  const spotHours = spot.week ? hoursText({ week: spot.week }) : (spot.hours ?? '');
  const was: Record<string, string> = { categories: spot.category ?? '', hours: spotHours, lat: String(spot.lat), lng: String(spot.lng) };
  const now: Record<string, string> = { categories: (fix.categories ?? []).join(', '), hours: hoursText(fix.hours) };
  const text = (x: unknown) => (x === undefined || x === null ? '' : String(x));
  const fields = own.map((k) => ({ field: k, was: was[k] ?? text(spot[k as keyof typeof spot]), now: now[k] ?? text(fix[k as keyof typeof fix]) }));
  await note(ctx, { ...base, task: 'places', target: placeId, fields: yes ? fields : [{ field: 'place', was: 'new', now: 'refused' }] });
  const taken = spot.photos?.findIndex((p) => p.url === spot.image?.url) ?? -1;
  if (!yes || taken < 0) return;
  // What the two show is what can be learned (the number is for counting); without the source, as the lesson is about photos, not about Maps.
  const [first, picked] = [spot.photos![0].shows, spot.photos![taken].shows];
  await note(ctx, { ...base, sourceId: undefined, task: 'photos', fields: [{ field: 'photo', was: '1', now: String(taken + 1) }, ...(first && picked ? [{ field: 'shows', was: first, now: picked }] : [])] });
}

/** A report was right, about a value that is still the model's: wrong, and what is right is not known here. */
export async function noteReport(ctx: MutationCtx, r: Doc<'reports'>, by: Id<'users'>) {
  const fact = ({ time: 'startsAt', price: 'price', hours: 'hours' } as Record<string, string>)[r.reason];
  const id = r.kind === 'event' ? ctx.db.normalizeId('events', r.targetId) : r.kind === 'place' ? ctx.db.normalizeId('places', r.targetId) : null;
  const doc = fact && id ? await ctx.db.get(id) : null;
  if (!doc || doc.origins?.[fact] !== 'ai') return;
  const fields = [{ field: fact, was: factText(fact, doc), now: '' }];
  if ('title' in doc) {
    const c = await creatorOf(ctx, doc._id);
    await note(ctx, { task: topicOf(fact, c?.find.fact), by, title: doc.title, target: eventTarget(doc), fields, sourceId: c?.source._id, placeId: doc.placeId });
  } else await note(ctx, { task: 'site', by, title: doc.name, target: doc._id, fields, placeId: doc._id });
}

// --- What the model wrote into a form ---

export const WRITTEN_KEEP = 3 * HOUR; // a form open longer than this is another day's work

/** The model wrote into a form that is not saved yet: kept until it is, to see what the person made of it. */
export async function wrote(ctx: MutationCtx, by: Id<'users'>, task: 'draft' | 'hours', title: string, text: string, of?: string) {
  await takeWritten(ctx, by, task, title); // "Anpassen" writes it again: the newest counts
  await ctx.db.insert('aiWritten', { by, task, title: fold(title.trim()), text, ...(of && { of }) });
}

async function takeWritten(ctx: MutationCtx, by: Id<'users'>, task: string, title: string) {
  const row = await ctx.db
    .query('aiWritten')
    .withIndex('by_user', (q) => q.eq('by', by).eq('task', task).eq('title', fold(title.trim())))
    .first();
  if (row) await ctx.db.delete(row._id);
  return row && row._creationTime > Date.now() - WRITTEN_KEEP ? row : null;
}

/** Call when a form with such a field is saved: was it the model's text, and what is it now? False when the model wrote none for it. */
export async function noteWritten(ctx: MutationCtx, by: Id<'users'>, task: 'draft' | 'hours', title: string, now: string | undefined, at: { title?: string; placeId?: Id<'places'> }) {
  const row = await takeWritten(ctx, by, task, title);
  if (row === null) return false;
  const was = row.text;
  // Hours are told under the words they were read from: a week alone does not say what was misread.
  await note(ctx, { task, by, title: row.of ?? at.title ?? title, fields: [{ field: task === 'draft' ? 'description' : 'hours', was, now: now?.trim() ?? '' }], placeId: at.placeId });
  return true;
}
