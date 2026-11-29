// The inbox's decisions and claims (docs/tech/ADMIN.md "Inbox"): every decision drops its entry from the list at once
// (optimistic, as the old queue's `dropRow`), so the next card is there before the server answers.
import type { OptimisticLocalStore } from 'convex/browser';
import { useMutation } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useEffect, useState } from 'react';

import { api } from '@convex/_generated/api';
import { claimKey } from '@convex/lib/inbox';
import { MIN } from '@convex/lib/time';

import { without } from './logic';

export type Inbox = FunctionReturnType<typeof api.inbox.list>;
export type Entry = Inbox['entries'][number];
export type EntryOf<K extends Entry['kind']> = Extract<Entry, { kind: K }>;
export type ReviewKind = 'event' | 'deal' | 'series' | 'placeChange';

/** Every open inbox list without the entries `gone` matches. */
function drop(store: OptimisticLocalStore, gone: (e: Entry) => boolean) {
  for (const { args, value } of store.getAllQueries(api.inbox.list)) if (value) store.setQuery(api.inbox.list, args, without(value, gone));
}
const dropKey = (store: OptimisticLocalStore, key: string) => drop(store, (e) => e.key === key);

/** The inbox's mutations, each taking its entry out of the list while the server works on it. */
export function useDecisions() {
  return {
    reviewItem: useMutation(api.admin.reviewItem).withOptimisticUpdate((s, a) => dropKey(s, claimKey('review', a.id))),
    awareness: useMutation(api.awareness.review).withOptimisticUpdate((s, a) => dropKey(s, claimKey('review', a.id, 'awareness'))),
    approveAll: useMutation(api.admin.approveAllFrom).withOptimisticUpdate((s, { organizerId }) =>
      // Name/address changes stay: the server doesn't bulk-approve identity checks.
      drop(s, (e) => e.lane === 'review' && e.venue?.id === organizerId && (e.kind === 'event' || e.kind === 'deal' || e.kind === 'series')),
    ),
    seen: useMutation(api.inbox.seen).withOptimisticUpdate((s, a) => dropKey(s, claimKey('look', a.id))),
    pull: useMutation(api.inbox.pull).withOptimisticUpdate((s, a) => dropKey(s, claimKey('look', a.id))),
    resolve: useMutation(api.reports.resolve).withOptimisticUpdate((s, a) => dropKey(s, claimKey('report', a.id))),
    approveRequest: useMutation(api.admin.approveRequest).withOptimisticUpdate((s, a) => dropKey(s, claimKey('request', a.requestId))),
    rejectRequest: useMutation(api.admin.rejectRequest).withOptimisticUpdate((s, a) => dropKey(s, claimKey('request', a.requestId))),
    attach: useMutation(api.inbound.attach).withOptimisticUpdate((s, a) => dropKey(s, claimKey('mail', a.id))),
    dismiss: useMutation(api.inbound.dismiss).withOptimisticUpdate((s, a) => dropKey(s, claimKey('mail', a.id))),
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
