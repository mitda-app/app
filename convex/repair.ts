// Sources that repair themselves (docs/tech/FINDS.md "Repair"). A source whose page is gone, moved or empty has its own
// site searched for the new one: start page, menu and sitemap by code, one ask to choose among the links, and the page
// read like any source's. Only what really lists upcoming events is proposed, and only an admin's yes changes the source.
import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import type { Id } from './_generated/dataModel';
import { internalAction, internalMutation, internalQuery, mutation, query, type MutationCtx } from './_generated/server';
import { ask, metered, nextDay } from './ai';
import { BROWSER, htmlOf } from './finder';
import { tellAdmins } from './finds';
import { audit, requireAdmin } from './lib/access';
import { isIcal, listsEvents, uniqueFacts } from './lib/extract';
import { fetchChecked } from './lib/fetchChecked';
import { imageFor } from './lib/images';
import { factText, leftOut, type Memory } from './lib/memory';
import { note } from './lib/note';
import { readPage } from './lib/reader';
import { candidates, onSite, openRepair, pageKey, readSitemap, REPAIR_PROMPT, REPAIR_SCHEMA, repairInput, type Pick } from './lib/repair';
import { isPaused } from './lib/sourceProblem';
import { CITY_TZ, localDate } from './lib/time';
import { repair as repairV } from './schema';

// --- Finding it ---

/** A page as text whatever its status: a "not found" page still shows the site's menu. Null when nothing came. */
async function get(url: string) {
  const got = await fetchChecked(url, BROWSER).catch(() => null);
  const html = got && (await htmlOf(got.res));
  return got && html ? { html, url: got.url, ok: got.res.ok } : null;
}

/** One search for one failing source (scheduled by finder.ts `readFailed`, `mayRepair`): at most five pages of its own site. */
export const find = internalAction({
  args: { sourceId: v.id('sources') },
  handler: async (ctx, { sourceId }) => {
    const s = await ctx.runQuery(internal.finder.source, { sourceId });
    const was = s?.url;
    if (!s || !was || !s.active || s.fails === 0) return; // it reads again, or was removed: nothing to repair
    const meter = metered(ctx);
    try {
      await meter.may('repair');
      const start = new URL('/', was).toString();
      const [old, home, map] = await Promise.all([get(was), get(start), get(new URL('/sitemap.xml', was).toString())]);
      if (!home?.ok && !old?.ok) return; // the whole site is down or closed to us
      const first = map?.ok ? readSitemap(map.html) : { urls: [] };
      // A site that moved as a whole sends its start page to the new address: that is its site too.
      const sites = [was, home?.url ?? was];
      const child = first.next && URL.canParse(first.next) && onSite(first.next, sites) ? await get(first.next) : null;
      const taken: string[] = await ctx.runQuery(internal.repair.known, { sourceId });
      const pages = [old, home].filter((p) => p !== null);
      const no = [was, ...taken];
      // The start page is only an answer where it shows the programme itself, as many small places' do.
      const atHome = home?.ok && !no.some((u) => pageKey(u) === pageKey(home.url)) && listsEvents(home.html, CITY_TZ, home.url) ? [{ url: home.url, text: 'Startseite' }] : [];
      const links = [...atHome, ...candidates(pages, child?.ok ? readSitemap(child.html).urls : first.urls, sites, [...no, start, ...pages.map((p) => p.url)])];
      if (links.length === 0) return;

      const { link, sure, reason } = await ask<Pick>(ctx, 'repair', REPAIR_PROMPT, repairInput(s.name, was, s.error ?? '', links), REPAIR_SCHEMA, { sourceId, placeId: s.placeId, ok: (p) => p.link >= -1 && p.link < links.length });
      const pick = links[link];
      const page = pick && (await get(pick.url));
      if (!page?.ok || !onSite(page.url, sites) || pageKey(page.url) === pageKey(was) || !listsEvents(page.html, CITY_TZ, page.url)) return;

      const at = Date.now();
      const memory: Memory = await ctx.runQuery(internal.ai.recall, { task: 'listing', sourceId, placeId: s.placeId });
      const leave = [...(memory.skip ?? []), ...(s.skip ?? [])]; // as finder.ts `read`
      const { facts } = await readPage(page.html, page.url, { notes: s.notes, skip: leave, today: localDate(at, CITY_TZ), memory, meter });
      const ahead = uniqueFacts(facts).filter((f) => f.startsAt > at && !f.cancelled && !leftOut(f.title, leave));
      if (ahead.length === 0) return;
      // Three different ones, those with a time first: an exhibition open every day would else be all three.
      const each = [...Map.groupBy([...ahead.filter((f) => !f.noTime), ...ahead.filter((f) => f.noTime)], (f) => f.title).values()].map((g) => g[0]);
      const samples = each.slice(0, 3).sort((a, b) => a.startsAt - b.startsAt);
      await ctx.runMutation(internal.repair.propose, {
        sourceId,
        repair: {
          ...{ was, now: isIcal(page.html) ? pick.url : page.url, count: ahead.length, at },
          reason: reason.replace(/https?:\S+/g, '').replace(/\s+/g, ' ').trim().slice(0, 240),
          sure: ahead.length > 1 ? sure : 'unsure', // one date alone may be a single event's page
          samples: samples.map((f) => ({ title: (f.name ?? f.title).slice(0, 120), startsAt: f.startsAt, place: f.venue?.slice(0, 80) ?? null, price: factText('price', f) || null })),
        },
      });
    } catch (e) {
      // The cap or a switch: looked again tomorrow, as the next search is days away.
      if (isPaused(e)) await ctx.scheduler.runAt(nextDay(), internal.repair.find, { sourceId });
      else console.warn(`repair: ${s.name} not searched`, e);
    }
  },
});

/** Pages that are no answer: other sources', and those an admin turned down for this one. */
export const known = internalQuery({
  args: { sourceId: v.id('sources') },
  handler: async (ctx, { sourceId }) => {
    const others = await ctx.db.query('sources').take(500);
    const said = await ctx.db
      .query('aiCorrections')
      .withIndex('by_source', (q) => q.eq('sourceId', sourceId).eq('changed', true))
      .order('desc')
      .take(200);
    const no = said.filter((c) => c.task === 'repair').flatMap((c) => c.fields.flatMap((f) => (f.field === 'url' && !f.now ? [f.was] : [])));
    return [...others.flatMap((s) => (s._id !== sourceId && s.url ? [s.url] : [])), ...no];
  },
});

export const propose = internalMutation({
  args: { sourceId: v.id('sources'), repair: repairV },
  handler: async (ctx, { sourceId, repair }) => {
    const s = await ctx.db.get(sourceId);
    if (!s || !openRepair({ ...s, repair })) return; // it reads again, or got another address meanwhile
    await ctx.db.patch(sourceId, { repair });
    await tellAdmins(ctx, `Quelle „${s.name}“: neue Programmseite gefunden.`, false);
  },
});

// --- Deciding ---

/** Every proposal that waits for a yes or no: what the inbox card "Quelle repariert?" shows. */
export const open = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const rows = await ctx.db.query('sources').take(500);
    const waiting = await Promise.all(
      rows.map(async (s) => {
        const r = openRepair(s);
        if (!r) return null;
        const place = s.placeId ? await ctx.db.get(s.placeId) : null;
        const { was, now, count, sure, reason, samples } = r;
        return { sourceId: s._id, name: s.name, image: place && (await imageFor(ctx, place)).image, failingSince: s.okAt ?? s._creationTime, was, now, count, sure, reason, samples };
      }),
    );
    return waiting.filter((x) => x !== null).sort((a, b) => a.failingSince - b.failingSince);
  },
});

async function decided(ctx: MutationCtx, sourceId: Id<'sources'>) {
  const user = await requireAdmin(ctx);
  const s = await ctx.db.get(sourceId);
  const r = s && openRepair(s);
  if (!s || !r) throw new ConvexError('not found');
  return { user, s, r };
}

/** "Übernehmen": the source gets the new address and is read at once. */
export const accept = mutation({
  args: { sourceId: v.id('sources') },
  handler: async (ctx, { sourceId }) => {
    const { user, s, r } = await decided(ctx, sourceId);
    const all = await ctx.db
      .query('sources')
      .withIndex('by_city', (q) => q.eq('cityId', s.cityId))
      .take(500);
    if (all.some((x) => x._id !== sourceId && x.url === r.now)) throw new ConvexError('exists');
    const now = Date.now();
    await ctx.db.patch(sourceId, { url: r.now, hash: undefined, fails: 0, error: undefined, errorDetail: undefined, repair: undefined, repaired: { was: r.was, now: r.now, by: user._id, at: now } });
    await note(ctx, { task: 'repair', by: user._id, title: s.name, fields: [{ field: 'url', was: r.now, now: r.now }], sourceId, placeId: s.placeId });
    await ctx.scheduler.runAfter(0, internal.finder.read, { sourceId, force: true });
    await audit(ctx, { user }, 'admin.source.repair.accept', { target: sourceId, detail: `${s.name}: ${r.now}`.slice(0, 200) });
  },
});

/** "Verwerfen": the source stays as it is, and this page is not proposed for it again (`known`). */
export const dismiss = mutation({
  args: { sourceId: v.id('sources') },
  handler: async (ctx, { sourceId }) => {
    const { user, s, r } = await decided(ctx, sourceId);
    await ctx.db.patch(sourceId, { repair: undefined });
    await note(ctx, { task: 'repair', by: user._id, title: s.name, fields: [{ field: 'url', was: r.now, now: '' }], sourceId, placeId: s.placeId });
    await audit(ctx, { user }, 'admin.source.repair.dismiss', { target: sourceId, detail: `${s.name}: ${r.now}`.slice(0, 200) });
  },
});
