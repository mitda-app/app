// The legal texts' versions (docs/tech/LEGAL.md "Changing a text"): the public pages, the admin's editor, and telling
// partners about changed Partnerbedingungen until every one has heard. Rules: lib/terms.ts.
import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { action, internalMutation, internalQuery, mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { ask } from './ai';
import { audit, requireAdmin, requireRole } from './lib/access';
import { mailOf } from './lib/address';
import { checkAnnouncement, sourceOf } from './lib/announce';
import { env } from './lib/env';
import { newestText, publishedOf } from './lib/legal';
import { GIST_SCHEMA, gistProblem, gistPrompt, readGist, type Gist } from './lib/legalGist';
import { termsMail } from './lib/mail';
import { langOf, notifyUser, type Lang } from './lib/notify';
import { mailTo } from './lib/send';
import { isPaused } from './lib/sourceProblem';
import { afterBounce, appliesFrom, blocksOf, changedSections, LEGAL_DOCS, longDate, partnerState, publishProblem, termsBlock, termsFrom, textOf, WARN, type LegalDoc, type PartnerState, type TermsNotice } from './lib/terms';
import { legalDoc } from './schema';

const VENUES = 2000; // shortcut: venues read in one go; page through them when there are more
const MAILS = 40; // a run: they share the day's stand-in mails (lib/send.ts); the rest go the next day, each venue with its own 30 days

const fields = { doc: legalDoc, version: v.string(), text: v.string(), de: v.string(), en: v.string(), gistDe: v.string(), gistEn: v.string() };

// --- Public ---

/** One text with the list of all its versions, newest first. Without `version` the newest; null for one that never was. */
export const page = query({
  args: { doc: legalDoc, version: v.optional(v.string()) },
  handler: async (ctx, { doc, version }) => {
    const all = await publishedOf(ctx, doc);
    const one = version ? all.find((x) => x.version === version) : all[0];
    return one ? { version: one.version, text: one.text, gistDe: one.gistDe, gistEn: one.gistEn, versions: all.map((x) => ({ version: x.version, de: x.de, en: x.en, sections: x.sections })) } : null;
  },
});

/** The newest version without its text: what the app asks consent to. */
export const newest = query({
  args: { doc: legalDoc },
  handler: async (ctx, { doc }) => {
    const { version, de, en, sections } = await newestText(ctx, doc);
    return { version, de, en, sections };
  },
});

// --- Admin ---

const draftOf = (ctx: QueryCtx, doc: LegalDoc) =>
  ctx.db
    .query('legalTexts')
    .withIndex('by_doc', (q) => q.eq('doc', doc).eq('status', 'draft'))
    .first();

const partnersOf = async (ctx: QueryCtx) => (await ctx.db.query('organizers').take(VENUES)).filter((o) => !o.isHouse && o.status === 'active');

/** The four texts: their newest version, whether a draft waits, and how many partners have yet to agree or to hear. */
export const adminList = query({
  args: { now: v.number() },
  handler: async (ctx, { now }) => {
    await requireAdmin(ctx);
    const venues = await partnersOf(ctx);
    return Promise.all(
      LEGAL_DOCS.map(async (doc) => {
        const { version } = await newestText(ctx, doc);
        const states = doc === 'partners' ? venues.map((o) => partnerState(o, version, now)) : [];
        return { doc, version, draft: !!(await draftOf(ctx, doc)), waiting: states.filter((s) => s !== 'yes' && s !== 'new').length, open: states.filter((s) => s === 'open').length };
      }),
    );
  },
});

export const adminGet = query({
  args: { doc: legalDoc },
  handler: async (ctx, { doc }) => {
    await requireAdmin(ctx);
    const [all, draft] = await Promise.all([publishedOf(ctx, doc), draftOf(ctx, doc)]);
    return {
      newest: { version: all[0].version, text: all[0].text },
      draft: draft && { version: draft.version, text: draft.text, de: draft.de, en: draft.en, gistDe: draft.gistDe, gistEn: draft.gistEn },
      versions: all.map((x) => ({ version: x.version, de: x.de, sections: x.sections })),
    };
  },
});

const ORDER: PartnerState[] = ['open', 'gate', 'told', 'new', 'yes'];
/** Every partner and where they stand with the newest Partnerbedingungen; who nobody has reached first. */
export const partners = query({
  args: { now: v.number() },
  handler: async (ctx, { now }) => {
    await requireAdmin(ctx);
    const { version } = await newestText(ctx, 'partners');
    return (await partnersOf(ctx))
      .map((o) => {
        const n = o.termsNotice?.version === version ? o.termsNotice : undefined;
        return { _id: o._id, name: o.name, state: partnerState(o, version, now), how: n?.how ?? null, from: termsFrom(o), bounced: !!n?.bounced, yesAt: o.terms?.at ?? null };
      })
      .sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state) || a.name.localeCompare(b.name, 'de'));
  },
});

/** One draft per text: saving again replaces it. */
export const saveDraft = mutation({
  args: fields,
  handler: async (ctx, args) => {
    const user = await requireAdmin(ctx);
    const old = await draftOf(ctx, args.doc);
    const row = { ...args, status: 'draft' as const, sections: [] };
    if (old) await ctx.db.replace(old._id, row);
    else await ctx.db.insert('legalTexts', row);
    await audit(ctx, { user }, 'legal.draft', { detail: args.doc });
  },
});

/** Whether the caller may, and what the model compares with. */
export const before = internalQuery({
  args: { doc: legalDoc },
  handler: async (ctx, { doc }) => {
    await requireAdmin(ctx);
    const { text, gistDe, gistEn } = await newestText(ctx, doc);
    return { text, gistDe, gistEn };
  },
});

/** "Zusammenfassen" in the editor: "Kurz gesagt" and what changed, for the admin to read over. Stores nothing. */
export const write = action({
  args: { doc: legalDoc, text: v.string() },
  handler: async (ctx, { doc, text }): Promise<Gist & { de: string; en: string }> => {
    const old = await ctx.runQuery(internal.legal.before, { doc });
    const input = `NOW:\n${text}\n\nBEFORE:\n${old.text}\n\nBEFORE GIST (German):\n${old.gistDe}\n\nBEFORE GIST (English):\n${old.gistEn}`;
    const said = await ask<Parameters<typeof readGist>[0]>(ctx, 'legal', gistPrompt(doc), input, GIST_SCHEMA, { ok: (a) => !!readGist(a, text) }).catch((e) => {
      if (isPaused(e)) throw new ConvexError((e as Error).message);
      console.warn('legal gist failed', (e as Error).message);
      throw new ConvexError('no gist');
    });
    const gist = readGist(said, text);
    if (!gist) throw new ConvexError('no gist');
    return gist;
  },
});

export const dropDraft = mutation({
  args: { doc: legalDoc },
  handler: async (ctx, { doc }) => {
    const user = await requireAdmin(ctx);
    const old = await draftOf(ctx, doc);
    if (!old) return;
    await ctx.db.delete(old._id);
    await audit(ctx, { user }, 'legal.dropDraft', { detail: doc });
  },
});

/**
 * Puts a version online for good: nothing changes or removes it afterwards. `after`: the version the editor started
 * from, so two admins can't publish past each other. Partners are told at once; guests by an announcement (`announce`
 * for the privacy text; the terms always, to who has no account to be asked on).
 */
export const publish = mutation({
  args: { ...fields, after: v.string(), announce: v.boolean() },
  handler: async (ctx, { after, announce, ...o }) => {
    const user = await requireAdmin(ctx);
    const now = Date.now();
    const before = await newestText(ctx, o.doc);
    if (before.version !== after) throw new ConvexError('changed');
    const problem = publishProblem(o, before, now) ?? gistProblem(o);
    if (problem) throw new ConvexError(problem);
    const [de, en] = [o.de.trim(), o.en.trim()];
    const draft = await draftOf(ctx, o.doc);
    if (draft) await ctx.db.delete(draft._id);
    await ctx.db.insert('legalTexts', { ...o, text: textOf(blocksOf(o.text)), de, en, status: 'published', sections: changedSections(before.text, o.text), publishedAt: now });
    await audit(ctx, { user }, 'legal.publish', { detail: `${o.doc} ${o.version}` });
    if (o.doc === 'partners') await ctx.scheduler.runAfter(0, internal.legal.tell, {});
    const terms = o.doc === 'terms';
    if (!terms && !(o.doc === 'privacy' && announce)) return;
    const card = checkAnnouncement({
      audience: 'guests',
      art: 'books',
      account: terms ? 'no' : undefined,
      title: terms ? 'Neue Nutzungsbedingungen.' : 'Neues beim Datenschutz.',
      body: de,
      button: 'Ansehen',
      url: `/legal/${o.doc}`,
      startsAt: now,
      endsAt: appliesFrom(o.version, now), // 30 days, and until it applies
      closable: true,
      push: false,
    });
    if (typeof card === 'string') throw new ConvexError(card);
    await ctx.db.insert('announcements', { ...card, status: 'published', en: { of: sourceOf(card), title: terms ? 'New terms of use.' : 'News on privacy.', body: en.replace(/\s+/g, ' '), button: 'Take a look' } });
  },
});

// --- Telling partners ---

type Venue = Doc<'organizers'>;

/** The venue's owners with the language each reads. */
async function ownersOf(ctx: QueryCtx, organizerId: Id<'organizers'>) {
  const members = await ctx.db
    .query('memberships')
    .withIndex('by_organizer', (q) => q.eq('organizerId', organizerId))
    .take(200); // a team's cap (lib/team.ts)
  return Promise.all(members.filter((m) => m.role === 'owner').map(async ({ userId }) => ({ userId, lang: langOf((await ctx.db.get(userId))?.lang) })));
}

/** Mails the owners who have an address; how many went. The whole text goes along: what the mail says must stay with them (P2B regulation, "durable medium"). */
async function mailOwners(ctx: MutationCtx, o: Venue, news: { version: string; de: string; en: string; text: string }, from: number, soon: boolean) {
  let sent = 0;
  for (const { userId, lang } of await ownersOf(ctx, o._id)) {
    const email = await mailOf(ctx, userId);
    if (!email) continue;
    const { subject, mail } = termsMail({ venue: o.name, changed: news[lang], from, url: `${env.SITE_URL}/manage/${o._id}/terms`, text: news.text, soon }, lang);
    await mailTo(ctx, email, subject, mail, 60_000, { standIn: true, termsNotice: { organizerId: o._id, version: news.version } });
    sent += 1;
  }
  return sent;
}

/**
 * At once after publishing, then daily, for every partner who has not agreed: the row under the bell and a push to each
 * owner (once), the mail (until one was taken), and all of it again a week before the gate. Who none of it reaches is
 * told by the card on "Heute" (`seen`): the 30 days only ever start when somebody there could know.
 */
export const tell = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const now = Date.now();
    const news = await newestText(ctx, 'partners');
    let mails = 0;
    for (const o of await partnersOf(ctx)) {
      // At the gate already (an older change): it reads the newest there.
      if (!o.terms || o.terms.version >= news.version || termsBlock(o, now)) continue;
      const push = async (kind: 'terms.changed' | 'terms.soon', detail?: (lang: Lang) => string) => {
        for (const { userId, lang } of await ownersOf(ctx, o._id)) await notifyUser(ctx, userId, { kind, title: o.name, detail: detail?.(lang) }, o._id);
      };
      let n: TermsNotice | undefined = o.termsNotice?.version === news.version ? o.termsNotice : undefined;
      if (!n) {
        n = { version: news.version, mails: [] };
        await ctx.db.patch(o._id, { termsNotice: n });
        await push('terms.changed');
      }
      const from = appliesFrom(news.version, n.at ?? now);
      const soon = n.at !== undefined && !n.warned && from - now <= WARN;
      if (soon) {
        await ctx.db.patch(o._id, { termsNotice: { ...n, warned: true } });
        await push('terms.soon', (lang) => longDate(from, lang));
      }
      if (!n.bounced && (soon || (mails < MAILS && !n.mails.length))) mails += await mailOwners(ctx, o, news, from, soon);
    }
    return null;
  },
});

/** The sender took the mail (email.deliver): the venue's 30 days start, if they have not. */
export const mailed = internalMutation({
  args: { organizerId: v.id('organizers'), version: v.string(), mailId: v.string() },
  returns: v.null(),
  handler: async (ctx, { organizerId, version, mailId }) => {
    const n = (await ctx.db.get(organizerId))?.termsNotice;
    if (n?.version === version) await ctx.db.patch(organizerId, { termsNotice: { ...n, at: n.at ?? Date.now(), how: n.how ?? 'mail', mails: [...n.mails, mailId].slice(-50) } });
    return null;
  },
});

/** A mail came back (http.ts, the sender's webhook): it told nobody. */
export const bounced = internalMutation({
  args: { mailId: v.string() },
  returns: v.null(),
  handler: async (ctx, { mailId }) => {
    const o = (await ctx.db.query('organizers').take(VENUES)).find((x) => x.termsNotice?.mails.includes(mailId));
    if (o?.termsNotice) await ctx.db.patch(o._id, { termsNotice: afterBounce(o.termsNotice, mailId) });
    return null;
  },
});

/** An owner has the change on screen ("Heute" or its page): the 30 days start here when no mail started them. */
export const seen = mutation({
  args: { organizerId: v.id('organizers'), version: v.string() },
  handler: async (ctx, { organizerId, version }) => {
    const { organizer: o, asAdmin } = await requireRole(ctx, organizerId, 'owner', true);
    if (asAdmin || !o.terms || o.terms.version >= version || termsBlock(o, Date.now()) || version !== (await newestText(ctx, 'partners')).version) return;
    const n: TermsNotice = o.termsNotice?.version === version ? o.termsNotice : { version, mails: [] };
    if (n.at === undefined) await ctx.db.patch(organizerId, { termsNotice: { ...n, at: Date.now(), how: 'app' } });
  },
});
