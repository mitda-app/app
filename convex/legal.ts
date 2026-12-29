// The legal texts' versions (docs/tech/LEGAL.md "Changing a text"): the public pages, the admin's editor, and telling
// partners and accounts about changed terms until every one has heard. Rules: lib/terms.ts.
import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { action, internalMutation, internalQuery, mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { ask } from './ai';
import { audit, requireAdmin, requireRole, requireUser } from './lib/access';
import { mailOf } from './lib/address';
import { checkAnnouncement, sourceOf } from './lib/announce';
import { env } from './lib/env';
import { newestText, publishedOf } from './lib/legal';
import { proposalProblem } from './lib/legalProposals';
import { GIST_SCHEMA, gistProblem, gistPrompt, newsOf, readGist, type Gist } from './lib/legalGist';
import { accountTermsMail, termsMail } from './lib/mail';
import { langOf, notifyUser, pushTo, type Lang } from './lib/notify';
import { mailTo } from './lib/send';
import { emailKey } from './lib/signIns';
import { isPaused } from './lib/sourceProblem';
import { afterBounce, appliesFrom, asParty, blocksOf, changedSections, LEGAL_DOCS, longDate, MAIL_AFTER, neverOnline, partnerState, publishProblem, termsBlock, termsFrom, textOf, FIRST, WARN, type LegalDoc, type PartnerState, type TermsNotice } from './lib/terms';
import { legalDoc } from './schema';

const VENUES = 2000; // shortcut: venues read in one go; page through them when there are more
const MAILS = 40; // a run: they share the day's stand-in mails (lib/send.ts); the rest go the next day, each with their own 30 days
const ACCOUNTS = 100; // accounts per step of `tellAccounts`
const COUNTED = 2000;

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

/** The newest version without its text: what the app asks consent to. `since`: the version the reader agreed to, so everything they missed is named. */
export const newest = query({
  args: { doc: legalDoc, since: v.optional(v.string()) },
  handler: async (ctx, { doc, since }) => {
    const all = await publishedOf(ctx, doc);
    if (!all.length) throw new ConvexError('not found');
    return newsOf(all, since ?? all[1]?.version);
  },
});

// --- Admin ---

const draftOf = (ctx: QueryCtx, doc: LegalDoc) =>
  ctx.db
    .query('legalTexts')
    .withIndex('by_doc', (q) => q.eq('doc', doc).eq('status', 'draft'))
    .first();

const partnersOf = async (ctx: QueryCtx) => (await ctx.db.query('organizers').take(VENUES)).filter((o) => !o.isHouse && o.status === 'active');

/** Every text: its newest version, whether it is online at all, whether a draft waits, and how many partners have yet to agree or to hear. */
export const adminList = query({
  args: { now: v.number() },
  handler: async (ctx, { now }) => {
    await requireAdmin(ctx);
    const venues = await partnersOf(ctx);
    return Promise.all(
      LEGAL_DOCS.map(async (doc) => {
        const { version } = await newestText(ctx, doc);
        const states = doc === 'partners' ? venues.map((o) => partnerState(o, version, now)) : [];
        return { doc, version, online: !neverOnline(doc, version), draft: !!(await draftOf(ctx, doc)), waiting: states.filter((s) => s !== 'yes' && s !== 'new').length, open: states.filter((s) => s === 'open').length };
      }),
    );
  },
});

export const adminGet = query({
  args: { doc: legalDoc },
  handler: async (ctx, { doc }) => {
    await requireAdmin(ctx);
    const [all, draft, { version, text, de, en, gistDe, gistEn }] = await Promise.all([publishedOf(ctx, doc), draftOf(ctx, doc), newestText(ctx, doc)]);
    return {
      newest: { version, text, online: !neverOnline(doc, version) },
      // Its first version is written already: the editor opens with it, short words included.
      start: neverOnline(doc, version) ? { text, de, en, gistDe, gistEn } : null,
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

/** How many accounts agreed to the newest Nutzungsbedingungen, and where the rest stands. `more`: counted up to the cap only. */
export const accounts = query({
  args: { now: v.number() },
  handler: async (ctx, { now }) => {
    await requireAdmin(ctx);
    const { version } = await newestText(ctx, 'terms');
    // shortcut: the first COUNTED accounts; keep counters once there are more
    const users = await ctx.db.query('users').take(COUNTED);
    const states = users.filter((u) => !u.bannedAt).map((u) => partnerState(asParty(u), version, now));
    const count = (s: PartnerState) => states.filter((x) => x === s).length;
    return { all: states.length, yes: count('yes'), told: count('told'), gate: count('gate'), open: count('open'), more: users.length === COUNTED };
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

// --- Suggestions (docs/tech/LEGAL.md "Suggestions"): an agent sends wording, only the admin takes it over and publishes ---

const proposalsOf = (ctx: QueryCtx, doc: LegalDoc) =>
  ctx.db
    .query('legalProposals')
    .withIndex('by_doc', (q) => q.eq('doc', doc))
    .take(50);

/** The suggestions for one text, oldest first; the editor offers those that fit the open version and are not in yet. */
export const proposals = query({
  args: { doc: legalDoc },
  handler: async (ctx, { doc }) => {
    await requireAdmin(ctx);
    return (await proposalsOf(ctx, doc)).map(({ title, why, edits }) => ({ title, why, edits }));
  },
});

const edit = v.object({ from: v.string(), to: v.string() });

/** Offers wording in the editor; nothing goes online. The same title again replaces it. Run by hand: scripts/legal-propose.mjs. */
export const propose = internalMutation({
  args: { doc: legalDoc, title: v.string(), why: v.string(), edits: v.array(edit) },
  handler: async (ctx, p) => {
    if (!p.title.trim() || !p.why.trim() || !p.edits.length) throw new ConvexError('title, why and at least one edit');
    const problem = proposalProblem((await newestText(ctx, p.doc)).text, p);
    if (problem) throw new ConvexError(`${p.doc} „${p.title}“ ${problem}`);
    const old = (await proposalsOf(ctx, p.doc)).find((x) => x.title === p.title);
    if (old) await ctx.db.replace(old._id, p);
    else await ctx.db.insert('legalProposals', p);
  },
});

/** Takes a suggestion out, e.g. once it is published. */
export const withdraw = internalMutation({
  args: { doc: legalDoc, title: v.string() },
  handler: async (ctx, { doc, title }) => {
    const old = (await proposalsOf(ctx, doc)).find((x) => x.title === title);
    if (!old) throw new ConvexError(`no suggestion „${title}“ for ${doc}`);
    await ctx.db.delete(old._id);
  },
});

/**
 * Puts a version online for good: nothing changes or removes it afterwards. `after`: the version the editor started
 * from, so two admins can't publish past each other. Partners and accounts are told at once; guests by an announcement (`announce`
 * for the privacy text; the terms always, to who has no account to be asked on).
 */
export const publish = mutation({
  args: { ...fields, after: v.string(), announce: v.boolean() },
  handler: async (ctx, { after, announce, ...o }) => {
    const user = await requireAdmin(ctx);
    const now = Date.now();
    const before = await newestText(ctx, o.doc);
    if (before.version !== after) throw new ConvexError('changed');
    // The first one online is all new, also when it is published as it was written.
    const was = neverOnline(o.doc, before.version) ? '' : before.text;
    const problem = publishProblem(o, { version: before.version, text: was }, now) ?? gistProblem(o);
    if (problem) throw new ConvexError(problem);
    const [de, en] = [o.de.trim(), o.en.trim()];
    const draft = await draftOf(ctx, o.doc);
    if (draft) await ctx.db.delete(draft._id);
    await ctx.db.insert('legalTexts', { ...o, text: textOf(blocksOf(o.text)), de, en, status: 'published', sections: was ? changedSections(was, o.text) : [], publishedAt: now });
    await audit(ctx, { user }, 'legal.publish', { detail: `${o.doc} ${o.version}` });
    if (o.doc === 'partners') await ctx.scheduler.runAfter(0, internal.legal.tell, {});
    if (o.doc === 'terms') await ctx.scheduler.runAfter(0, internal.legal.tellAccounts, {});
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
      push: !terms, // accounts get their own about the terms
    });
    if (typeof card === 'string') throw new ConvexError(card);
    const id = await ctx.db.insert('announcements', { ...card, status: 'published', en: { of: sourceOf(card), title: terms ? 'New terms of use.' : 'News on privacy.', body: en.replace(/\s+/g, ' '), button: 'Take a look' } });
    if (card.push) await ctx.scheduler.runAfter(0, internal.announcements.send, { id, cursor: null });
  },
});

// --- Telling partners ---

type Venue = Doc<'organizers'>;

/** The venue's owners with their name and the language each reads. */
async function ownersOf(ctx: QueryCtx, organizerId: Id<'organizers'>) {
  const members = await ctx.db
    .query('memberships')
    .withIndex('by_organizer', (q) => q.eq('organizerId', organizerId))
    .take(200); // a team's cap (lib/team.ts)
  return Promise.all(members.filter((m) => m.role === 'owner').map(async ({ userId }) => {
    const u = await ctx.db.get(userId);
    return { userId, name: u?.name, lang: langOf(u?.lang) };
  }));
}

/** Mails the owners who have an address; how many went. The whole text goes along: what the mail says must stay with them (P2B regulation, "durable medium"). */
async function mailOwners(ctx: MutationCtx, o: Venue, news: ReturnType<typeof newsOf>, text: string, from: number, soon: boolean) {
  let sent = 0;
  for (const { userId, name, lang } of await ownersOf(ctx, o._id)) {
    const email = await mailOf(ctx, userId);
    if (!email) continue;
    const { subject, mail } = termsMail({ name, venue: o.name, changed: news[lang], kept: news.kept[lang], from, url: `${env.SITE_URL}/manage/${o._id}/terms`, text, soon }, lang);
    await mailTo(ctx, 'terms', email, subject, mail, 60_000, { standIn: true, termsNotice: { who: o._id, version: news.version } });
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
    const all = await publishedOf(ctx, 'partners');
    const news = all[0];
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
      if (!n.bounced && (soon || (mails < MAILS && !n.mails.length))) mails += await mailOwners(ctx, o, newsOf(all, o.terms.version), news.text, from, soon);
    }
    return null;
  },
});

/**
 * The same for accounts and the Nutzungsbedingungen: a push at once, the mail to who has not had it on screen three days
 * later (most open the app, and the day's mails are few), and both again a week before the gate. A batch of accounts per
 * run, each scheduling the next.
 */
export const tellAccounts = internalMutation({
  args: { cursor: v.optional(v.string()), mails: v.optional(v.number()) },
  returns: v.null(),
  handler: async (ctx, { cursor, mails = 0 }) => {
    const now = Date.now();
    const all = await publishedOf(ctx, 'terms');
    const news = all[0];
    if (news.version === FIRST.version) return null; // nothing ever changed
    const page = await ctx.db.query('users').paginate({ cursor: cursor ?? null, numItems: ACCOUNTS });
    for (const u of page.page) {
      if (u.bannedAt || partnerState(asParty(u), news.version, now) === 'yes' || termsBlock(asParty(u), now)) continue;
      const known = u.termsNotice?.version === news.version ? u.termsNotice : undefined;
      if (!known) {
        await ctx.db.patch(u._id, { termsNotice: { version: news.version, since: now, mails: [] } });
        await pushTo(ctx, [u._id], 'account.terms', { name: u.name }, '/terms-update');
        continue;
      }
      const from = appliesFrom(news.version, known.at ?? now);
      const soon = known.at !== undefined && !known.warned && from - now <= WARN;
      if (soon) {
        await ctx.db.patch(u._id, { termsNotice: { ...known, warned: true } });
        await pushTo(ctx, [u._id], 'account.termsSoon', { from, name: u.name }, '/terms-update');
      }
      const unseen = known.at === undefined && !known.mails.length && now - (known.since ?? 0) >= MAIL_AFTER;
      // The reminder does not wait for tomorrow's share: it is marked as sent above, and the last word before the gate.
      if (known.bounced || !(soon ? known.how === 'mail' : unseen && mails < MAILS)) continue;
      const email = await mailOf(ctx, u._id);
      if (!email) continue;
      const lang = langOf(u.lang);
      const told = newsOf(all, u.terms?.version);
      const { subject, mail } = accountTermsMail({ name: u.name, changed: told[lang], kept: told.kept[lang], from, url: `${env.SITE_URL}/terms-update`, text: news.text, soon }, lang);
      await mailTo(ctx, 'terms', email, subject, mail, 60_000, { standIn: true, termsNotice: { who: u._id, version: news.version } });
      mails += 1;
    }
    if (!page.isDone) await ctx.scheduler.runAfter(0, internal.legal.tellAccounts, { cursor: page.continueCursor, mails });
    return null;
  },
});

/** The sender took the mail (email.deliver): the 30 days of the venue or account start, if they have not. */
export const mailed = internalMutation({
  args: { who: v.union(v.id('organizers'), v.id('users')), version: v.string(), mailId: v.string() },
  returns: v.null(),
  handler: async (ctx, { who, version, mailId }) => {
    const n = (await ctx.db.get(who))?.termsNotice;
    if (n?.version === version) await ctx.db.patch(who, { termsNotice: { ...n, at: n.at ?? Date.now(), how: n.how ?? 'mail', mails: [...n.mails, mailId].slice(-50) } });
    return null;
  },
});

/** A mail came back (http.ts, the sender's webhook): it told nobody. `to`: its address, which leads to the account. */
export const bounced = internalMutation({
  args: { mailId: v.string(), to: v.array(v.string()) },
  returns: v.null(),
  handler: async (ctx, { mailId, to }) => {
    const o = (await ctx.db.query('organizers').take(VENUES)).find((x) => x.termsNotice?.mails.includes(mailId));
    if (o?.termsNotice) await ctx.db.patch(o._id, { termsNotice: afterBounce(o.termsNotice, mailId) });
    for (const email of to) {
      const ways = await ctx.db
        .query('signIns')
        .withIndex('by_email', (q) => q.eq('emailKey', emailKey(email)))
        .take(5);
      for (const { userId } of ways) {
        const n = (await ctx.db.get(userId))?.termsNotice;
        if (n?.mails.includes(mailId)) await ctx.db.patch(userId, { termsNotice: afterBounce(n, mailId) });
      }
    }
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

/** The account has the changed Nutzungsbedingungen on screen: its 30 days start here when no mail started them. */
export const seenByMe = mutation({
  args: { version: v.string() },
  handler: async (ctx, { version }) => {
    const me = await requireUser(ctx, true);
    if (partnerState(asParty(me), version, Date.now()) !== 'open' || version !== (await newestText(ctx, 'terms')).version) return;
    const n: TermsNotice = me.termsNotice?.version === version ? me.termsNotice : { version, mails: [] };
    await ctx.db.patch(me._id, { termsNotice: { ...n, at: Date.now(), how: 'app' } });
  },
});
