// The inbox's data, decisions and claims (docs/tech/ADMIN.md "Inbox"): the one stream every inbox screen reads, and
// every decision drops its entry from the list at once (optimistic, as the old queue's `dropRow`), so the next card is
// there before the server answers.
import type { OptimisticLocalStore } from 'convex/browser';
import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';

import { api } from '@convex/_generated/api';
import { claimKey, urgency } from '@convex/lib/inbox';
import { MIN } from '@convex/lib/time';
import { useKept } from '@/hooks/use-kept';
import { useNow } from '@/hooks/use-now';
import { queryClock } from '@/utils/clock';

import { flagOf, laneOf, without, type ViewLane } from './logic';

export type Inbox = FunctionReturnType<typeof api.inbox.list>;
type Served = Inbox['entries'][number];
/** A question a source asks (`finds.queue`) and a place OpenStreetMap brought (`finds.foundPlaces`). */
export type Ask = FunctionReturnType<typeof api.finds.queue>[number];
export type Spotted = FunctionReturnType<typeof api.finds.foundPlaces>['places'][number];
/** A live event whose category the KI was not sure of (`judge.unsorted`), and a broken source's new page (`repair.open`). */
export type Unsorted = FunctionReturnType<typeof api.judge.unsorted>[number];
export type Repair = FunctionReturnType<typeof api.repair.open>[number];
type Composed<K extends string, C> = { key: string; lane: 'find'; kind: K; id: string; urgency: number; waitingSince: number | null; due: number | null; title: string; venue: null; claim: null; card: C };
/**
 * The Funde lane's own entries. They are composed here from the finds queries, not merged into `inbox.list` on the
 * server (convex/finds.ts keeps its queries; the nav badge counts the digest only). Found events are `inbox.list`'s own
 * `event` entries (`isFound` in ./logic.ts).
 */
export type FindEntry = Composed<'ask', Ask> | Composed<'foundPlace', Spotted> | Composed<'category', Unsorted> | Composed<'repair', Repair>;
export type Entry = Served | FindEntry;
export type EntryOf<K extends Entry['kind']> = Extract<Entry, { kind: K }>;

/** The finds as entries of the stream: a question is as urgent as a waiting item with that date; found places are live already and come last. */
export function findEntries(queue: Ask[], places: Spotted[], unsorted: Unsorted[], repairs: Repair[], now: number): FindEntry[] {
  const base = { lane: 'find' as const, venue: null, claim: null };
  return [
    ...unsorted.map((u) => {
      const due = u.event.startsAt;
      return { ...base, key: `find:${u.guess.findId}`, kind: 'category' as const, id: u.guess.findId, urgency: urgency({ lane: 'review', waitingSince: u.askedAt, due }, now), waitingSince: u.askedAt, due, title: u.event.title, card: u };
    }),
    // Since when it fails is said by the card; how long the proposal waits is nothing to hurry for.
    ...repairs.map((r) => ({ ...base, key: `find:${r.sourceId}`, kind: 'repair' as const, id: r.sourceId, urgency: urgency({ lane: 'review', waitingSince: r.failingSince }, now), waitingSince: null, due: null, title: r.name, card: r })),
    ...queue.map((r) => {
      const due = r.event?.startsAt ?? r.fact?.startsAt ?? null;
      const title = r.event?.title ?? r.place?.name ?? r.fix?.name ?? r.spot?.name ?? r.fact?.title ?? '';
      return { key: `find:${r._id}`, lane: 'find' as const, kind: 'ask' as const, id: r._id, urgency: urgency({ lane: 'review', waitingSince: r.askedAt, due }, now), waitingSince: r.askedAt, due, title, venue: null, claim: null, card: r };
    }),
    ...places.map((p, i) => ({ key: `find:${p.findId}`, lane: 'find' as const, kind: 'foundPlace' as const, id: p.findId, urgency: -i, waitingSince: null, due: null, title: p.name, venue: null, claim: null, card: p })),
  ];
}

// Questions of the sources in the list at once; the rest move up as these are answered (a first OpenStreetMap run asks hundreds).
export const ASKS = 50;

// How far the list's clock is rounded: every inbox screen sends the same `now`, so the list and an entry's page share
// one subscription instead of loading the whole list twice, and it still moves on (waiting times, due dates).
const CLOCK_STEP = 10 * MIN;

/**
 * The stream: the server's entries with the finds among them by urgency, and who has what open. Claims are their own
 * small query: opening an entry claims it, and with the claims inside `inbox.list` every open (and close, and renewal,
 * by any admin) reran and resent the whole list. `finds` false: a view that cannot show them does not ask for them.
 */
export function useInbox({ finds = true }: { finds?: boolean } = {}) {
  const now = queryClock(useNow(), CLOCK_STEP);
  // `pages`: the link pages to look at too (this build has their card). The last list stays while the clock moves on.
  const inbox = useKept(useQuery(api.inbox.list, { now, claims: false, pages: true, gatherings: true, dates: true, flags: true, giveaways: true }));
  const queue = useQuery(api.finds.queue, finds ? {} : 'skip');
  const places = useQuery(api.finds.foundPlaces, finds ? {} : 'skip');
  const unsorted = useQuery(api.judge.unsorted, finds ? {} : 'skip');
  const repairs = useQuery(api.repair.open, finds ? {} : 'skip');
  const claims = useQuery(api.inbox.claims, {});
  const ready = !!inbox && (!finds || (!!queue && !!places && !!unsorted && !!repairs));
  // One list: the finds take their place by urgency among the server's entries.
  const all = useMemo<Entry[]>(
    () => {
      if (!ready) return [];
      const composed = queue && places && unsorted && repairs ? findEntries(queue.slice(0, ASKS), places.places, unsorted, repairs, now) : [];
      return [...inbox!.entries.filter((e) => e.lane !== 'message'), ...composed].sort((a, b) => b.urgency - a.urgency);
    },
    [inbox, queue, places, unsorted, repairs, ready, now],
  );
  /** What the sources and the KI ask: every one of them wants an answer. */
  const questions = queue && unsorted && repairs ? queue.length + unsorted.length + repairs.length : undefined;
  return { ready, inbox, queue, places, questions, all, claims };
}

/** A waiting event's dates (convex/lib/dates.ts): every date its card stands for, the entry's own first; [] for anything else. */
export const datesOf = (e: Entry) => (e.kind === 'event' && 'dates' in e.card ? e.card.dates : []);

/** What "Alle von … freigeben" would approve of this venue: its waiting events (each date one), deals and series. */
export const waitingFrom = (all: Entry[], organizerId: string) =>
  all.filter((x) => x.lane === 'review' && x.venue?.id === organizerId && (x.kind === 'event' || x.kind === 'deal' || x.kind === 'series') && !flagOf(x)).reduce((n, x) => n + Math.max(1, datesOf(x).length), 0);

/** Whose entry it is, for the `venue` filter: the venue it belongs to (a conversation's too). */
export const venueOf = (e: Entry) => e.venue?.id ?? (e.kind === 'thread' ? e.card.organizerId : null);
/** The entry shows under this lane and venue filter. */
export const inView = (e: Entry, lane: ViewLane | 'all', venue?: string) => (lane === 'all' || laneOf(e) === lane) && (!venue || venueOf(e) === venue);

/** The entries another admin has open right now (key → their name, null when unknown). */
export function heldNow(claims: FunctionReturnType<typeof api.inbox.claims> | undefined, clock: number) {
  return new Map((claims ?? []).filter((c) => !c.mine && c.until > clock).map((c) => [c.key, c.name]));
}

type Joined = { organizerId: string; name: string };
let joined: Joined | undefined;
const watchers = new Set<() => void>();
/** A join became a venue: the list offers the way to its page (the tile that said so is gone by then, on a phone with its page). */
export function setJoined(venue: Joined | undefined) {
  joined = venue;
  watchers.forEach((f) => f());
}
export const useJoined = () =>
  useSyncExternalStore(
    (f) => {
      watchers.add(f);
      return () => void watchers.delete(f);
    },
    () => joined,
    () => undefined,
  );

/** Every open inbox list without the entries `gone` matches. */
function drop(store: OptimisticLocalStore, gone: (e: Served) => boolean) {
  for (const { args, value } of store.getAllQueries(api.inbox.list)) if (value) store.setQuery(api.inbox.list, args, without(value, gone));
}
const dropRepair = (store: OptimisticLocalStore, sourceId: string) => {
  const open = store.getQuery(api.repair.open, {});
  if (open) store.setQuery(api.repair.open, {}, open.filter((r) => r.sourceId !== sourceId));
};
const dropKey = (store: OptimisticLocalStore, key: string) => drop(store, (e) => e.key === key);

/** The inbox's mutations, each taking its entry out of the list while the server works on it. */
export function useDecisions() {
  return {
    reviewItem: useMutation(api.admin.reviewItem).withOptimisticUpdate((s, a) => dropKey(s, claimKey('review', a.id))),
    // The dates of one found event, decided on its one card: the card goes, whichever of its dates leads.
    decideDates: useMutation(api.finds.decideDates).withOptimisticUpdate((s, a) => drop(s, (e) => datesOf(e).some((d) => d._id === a.eventId))),
    awareness: useMutation(api.awareness.review).withOptimisticUpdate((s, a) => dropKey(s, claimKey('review', a.id, 'awareness'))),
    approveAll: useMutation(api.admin.approveAllFrom).withOptimisticUpdate((s, { organizerId }) =>
      // Name/address changes stay: the server doesn't bulk-approve identity checks.
      drop(s, (e) => e.lane === 'review' && e.venue?.id === organizerId && (e.kind === 'event' || e.kind === 'deal' || e.kind === 'series') && !flagOf(e)), // a flagged one stays: it is decided on its own card
    ),
    seen: useMutation(api.inbox.seen).withOptimisticUpdate((s, a) => dropKey(s, claimKey('look', a.id))),
    pull: useMutation(api.inbox.pull).withOptimisticUpdate((s, a) => drop(s, (e) => e.key === claimKey('look', a.id) || (e.kind === 'moderation' && e.card.part === 'text' && e.card.targetId === a.id))),
    // A Place's live text or picture the KI flagged (convex/moderation.ts); its text comes out with `pull`.
    pass: useMutation(api.moderation.pass).withOptimisticUpdate((s, a) => dropKey(s, claimKey('review', a.id))),
    dropPicture: useMutation(api.moderation.dropPicture).withOptimisticUpdate((s, a) => dropKey(s, claimKey('review', a.id))),
    // A Place's link page (convex/placePage.ts): "Gesehen" clears the card; taking one thing off leaves it open.
    pageSeen: useMutation(api.placePage.seen).withOptimisticUpdate((s, a) => dropKey(s, claimKey('look', a.placeId, 'page'))),
    pageTake: useMutation(api.placePage.take),
    // A person's invitation that asks to be shown in the app (convex/gatherings.ts).
    gathering: useMutation(api.gatherings.reviewPublish).withOptimisticUpdate((s, a) => dropKey(s, claimKey('review', a.id))),
    // A new Place's giveaway (convex/giveaways.ts).
    giveaway: useMutation(api.giveaways.review).withOptimisticUpdate((s, a) => dropKey(s, claimKey('review', a.id))),
    resolve: useMutation(api.reports.resolve).withOptimisticUpdate((s, a) => dropKey(s, claimKey('report', a.id))),
    approveRequest: useMutation(api.admin.approveRequest).withOptimisticUpdate((s, a) => dropKey(s, claimKey('request', a.requestId))),
    rejectRequest: useMutation(api.admin.rejectRequest).withOptimisticUpdate((s, a) => dropKey(s, claimKey('request', a.requestId))),
    attach: useMutation(api.inbound.attach).withOptimisticUpdate((s, a) => dropKey(s, claimKey('mail', a.id))),
    dismiss: useMutation(api.inbound.dismiss).withOptimisticUpdate((s, a) => dropKey(s, claimKey('mail', a.id))),
    answer: useMutation(api.finds.decide).withOptimisticUpdate((s, { findId }) => {
      const q = s.getQuery(api.finds.queue, {});
      if (q) s.setQuery(api.finds.queue, {}, q.filter((x) => x._id !== findId));
    }),
    // The photo a "Neuer Place" gets: shown big on its card at once.
    pickPhoto: useMutation(api.finds.pickPhoto).withOptimisticUpdate((s, { findId, i }) => {
      const q = s.getQuery(api.finds.queue, {});
      const pick = q?.find((x) => x._id === findId)?.photos.find((p) => p.i === i);
      if (q && pick) s.setQuery(api.finds.queue, {}, q.map((x) => (x._id === findId ? { ...x, picture: pick.url, photos: x.photos.map((p) => ({ ...p, chosen: p.i === i })) } : x)));
    }),
    acceptRepair: useMutation(api.repair.accept).withOptimisticUpdate((s, a) => dropRepair(s, a.sourceId)),
    dismissRepair: useMutation(api.repair.dismiss).withOptimisticUpdate((s, a) => dropRepair(s, a.sourceId)),
    checkPlace: useMutation(api.finds.checkPlace).withOptimisticUpdate((s, { findId }) => {
      const q = s.getQuery(api.finds.foundPlaces, {});
      if (q) s.setQuery(api.finds.foundPlaces, {}, { total: q.total - 1, places: q.places.filter((x) => x.findId !== findId) });
    }),
  };
}

// Renewed well inside the 10 minutes a claim lasts (convex/lib/inbox.ts CLAIM_MS), so a slow network never lets it lapse.
const RENEW_MS = 3 * MIN;

/**
 * Holds the open card's entry for this admin: claims it on open, renews it while open, lets go on close (a decision
 * clears it on the server anyway). `heldBy`: another admin has it (their name, or null when unknown); `takeOver` takes it.
 */
export function useClaim(key: string) {
  const claim = useMutation(api.inbox.claim);
  const release = useMutation(api.inbox.release);
  const [other, setOther] = useState<{ key: string; name: string | null } | null>(null);
  useEffect(() => {
    let open = true;
    const take = () =>
      claim({ key })
        .then((r) => open && setOther(r.ok ? null : { key, name: r.name }))
        .catch(() => {}); // offline: the card still works, the claim catches up on the next renewal
    take();
    const timer = setInterval(take, RENEW_MS);
    return () => {
      open = false;
      clearInterval(timer);
      release({ key }).catch(() => {});
    };
  }, [key, claim, release]);
  const held = other?.key === key ? other : null;
  return {
    held: !!held,
    heldBy: held?.name ?? null,
    takeOver: () =>
      claim({ key, takeOver: true })
        .then(() => setOther(null))
        .catch(() => {}),
  };
}
