// The inbox's data, decisions and claims (docs/tech/ADMIN.md "Inbox"): the one stream every inbox screen reads, and
// every decision drops its entry from the list at once (optimistic, as the old queue's `dropRow`), so the next card is
// there before the server answers.
import type { OptimisticLocalStore } from 'convex/browser';
import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { api } from '@convex/_generated/api';
import { claimKey, urgency } from '@convex/lib/inbox';
import { MIN } from '@convex/lib/time';
import { useToast } from '@/components/toast';
import { duration } from '@/constants/theme';
import { useKept } from '@/hooks/use-kept';
import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { deviceValue } from '@/utils/device-value';
import { haptic } from '@/utils/haptics';
import { errorText } from '@/utils/manage-error';

import { holder, type Held } from './held';
import { flagOf, isTopic, laneOf, topicOf, VIEW_LANES, viewCounts, isFound, without, type InboxView } from './logic';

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

// --- A decision, held back while it can be taken back (./held.ts) ---

const store = deviceValue<Held>({ hidden: new Set(), done: 0 });
const STAMP_MS = 700;
// A little longer than the toast stands, so its button never comes too late.
const held = holder(store, { send: duration.toastUndo + duration.enter, stamp: STAMP_MS });
export const { clearStamp, count: countDone } = held;
export const useHeld = () => useSyncExternalStore(store.subscribe, store.get, store.get);

// Leaving sends what is held back. On the web the browser asks first, as with any unsaved change, so it has the time to go out.
if (process.env.EXPO_OS !== 'web') AppState.addEventListener('change', (state) => state === 'background' && held.flush());
else if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', (e) => {
    if (!held.pending()) return;
    held.flush();
    e.preventDefault();
  });
  window.addEventListener('pagehide', held.flush);
}

/**
 * Decides an entry: it leaves the list with its word over the panel, and the toast offers "Zurück" until the decision
 * goes out. `yes`: it was taken, not turned down. `onBack`: it was taken back.
 */
export function useDecide() {
  const toast = useToast();
  return (key: string, text: string, send: () => Promise<unknown>, { yes = true, onBack }: { yes?: boolean; onBack?: () => void } = {}) => {
    haptic.success();
    const back = held.hold({
      key,
      stamp: { text, yes },
      send,
      onError: (e) => {
        haptic.error();
        toast.show(errorText(e));
      },
    });
    toast.show(text, { undo: () => (back() ? onBack?.() : toast.show(t('manage.inbox.tooLate'))) });
  };
}

/** The same from its open card: the next one opens (`onDecided`), "Zurück" opens this one again. */
export function useSettle({ entry, onDecided, onBack }: { entry: { key: string }; onDecided: () => void; onBack: (key: string) => void }) {
  const decide = useDecide();
  return (text: string, send: () => Promise<unknown>, yes = true) => {
    onDecided();
    decide(entry.key, text, send, { yes, onBack: () => onBack(entry.key) });
  };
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
  const list = useKept(useQuery(api.inbox.list, { now, claims: false, pages: true, gatherings: true, dates: true, flags: true, giveaways: true, disputes: true }));
  const asked = useQuery(api.finds.queue, finds ? {} : 'skip');
  const spotted = useQuery(api.finds.foundPlaces, finds ? {} : 'skip');
  const guesses = useQuery(api.judge.unsorted, finds ? {} : 'skip');
  const broken = useQuery(api.repair.open, finds ? {} : 'skip');
  // What was just decided is gone here before it is sent.
  const { hidden } = useHeld();
  const { inbox, queue, places, unsorted, repairs } = useMemo(() => {
    const open = (id: string) => !hidden.has(`find:${id}`);
    const left = spotted?.places.filter((p) => open(p.findId));
    return {
      inbox: list && without(list, (e) => hidden.has(e.key)),
      queue: asked?.filter((r) => open(r._id)),
      places: spotted && left && { total: spotted.total - (spotted.places.length - left.length), places: left },
      unsorted: guesses?.filter((u) => open(u.guess.findId)),
      repairs: broken?.filter((r) => open(r.sourceId)),
    };
  }, [list, asked, spotted, guesses, broken, hidden]);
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
  /** With the questions `all` holds back (`ASKS`): a topic and a search look through them too, and their page finds them. */
  const whole = useMemo<Entry[]>(
    () => (ready && queue && queue.length > ASKS ? [...all, ...findEntries(queue.slice(ASKS), [], [], [], now)].sort((a, b) => b.urgency - a.urgency) : all),
    [all, queue, ready, now],
  );
  /** The new places with nothing missing, also those `all` holds back (`ASKS`): the "Vollständige Places" filter's own list. */
  const complete = useMemo<Entry[]>(
    () => (ready && queue && places ? findEntries(queue.filter((r) => r.complete), places.places.filter((p) => p.complete), [], [], now).sort((a, b) => b.urgency - a.urgency) : []),
    [queue, places, ready, now],
  );
  /** What the sources and the KI ask: every one of them wants an answer. */
  const questions = queue && unsorted && repairs ? queue.length + unsorted.length + repairs.length : undefined;
  const counts = inbox && questions !== undefined && places ? viewCounts(inbox.counts, inbox.entries.filter(isFound).length, questions, places.total) : null;
  /** Everything that is still there, whatever the list shows of it. */
  const open = counts ? VIEW_LANES.reduce((sum, l) => sum + counts[l], 0) : undefined;
  return { ready, inbox, queue, places, questions, counts, open, all, whole, complete, claims };
}

/** A waiting event's dates (convex/lib/dates.ts): every date its card stands for, the entry's own first; [] for anything else. */
export const datesOf = (e: Entry) => (e.kind === 'event' && 'dates' in e.card ? e.card.dates : []);

/** What "Alle von … freigeben" would approve of this venue: its waiting events (each date one), deals and series. */
export const waitingFrom = (all: Entry[], organizerId: string) =>
  all.filter((x) => x.lane === 'review' && x.venue?.id === organizerId && (x.kind === 'event' || x.kind === 'deal' || x.kind === 'series') && !flagOf(x)).reduce((n, x) => n + Math.max(1, datesOf(x).length), 0);

/** Whose entry it is, for the `venue` filter: the venue it belongs to (a conversation's too). */
export const venueOf = (e: Entry) => e.venue?.id ?? (e.kind === 'thread' ? e.card.organizerId : null);
/** The entries under this view (./logic.ts `InboxView`) and venue filter. */
export const inView = ({ all, whole, complete }: { all: Entry[]; whole: Entry[]; complete: Entry[] }, view: InboxView, venue?: string) =>
  (view === 'complete' ? complete : isTopic(view) ? whole : all).filter(
    (e) => (view === 'all' || view === 'complete' || (isTopic(view) ? topicOf(e) : laneOf(e)) === view) && (!venue || venueOf(e) === venue),
  );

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
    // A group a Place says was not there (convex/redemptions.ts).
    judge: useMutation(api.redemptions.judge).withOptimisticUpdate((s, a) => dropKey(s, claimKey('report', a.id))),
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
