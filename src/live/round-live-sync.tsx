import { useConvexAuth, useMutation, useQuery } from 'convex/react';
import { useEffect, useRef } from 'react';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { HOUR } from '@convex/lib/time';

import { useNow } from '@/hooks/use-now';
import { queryClock } from '@/utils/clock';
import { grantedPushToken } from '@/utils/push';

import { roundArgs } from '@/utils/entry';

import { liveWindow } from './round-core';
import { endRoundLive, onRoundActivityToken, roundLiveSaved, roundLiveShown, roundLiveSupported, startRoundLive, updateRoundLive } from './round-live';

// Keeps the live surface of tonight's round in step (docs/tech/SOCIAL.md): starts it once per round, updates it while
// the app runs, registers the device so the server updates it while closed, ends it when the round is over for me.
// Mounted once at the root. Renders nothing, never throws, never asks for a permission.
const os = process.env.EXPO_OS;

// One step at a time: a start waits up to 3 s for the iOS token, and a newer state must not overtake it.
let queue = Promise.resolve();
const run = (step: () => Promise<void>) => {
  queue = queue.then(step).catch((e) => console.warn('round live surface', e));
};

export function RoundLiveSync() {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const native = os === 'ios' || os === 'android';
  const now = useNow(60_000, native);

  const on = native && isAuthenticated && roundLiveSupported();
  // The hour, as the Pläne tab passes it: the same subscription, no resubscribe per minute.
  const rounds = useQuery(api.rounds.mine, on ? { now: queryClock(now, HOUR) } : 'skip');
  // Read also when signed out: a surface left from before must end.
  const saved = native ? roundLiveSaved() : null;
  const near = rounds?.filter((r) => (r.my === 'host' || r.my === 'accepted') && !r.cancelled && liveWindow(r.meetAt, now));
  // The round already showing wins over a later one, so two rounds in one night don't swap back and forth.
  const pick = near?.find((r) => r._id === saved?.roundId) ?? near?.sort((a, b) => a.meetAt - b.meetAt)[0];
  const roundId = pick?._id;
  const round = useQuery(api.rounds.get, roundId ? roundArgs(roundId) : 'skip');
  const live = round?.live ?? null;
  const title = round?.event.title;
  const stateKey = live ? JSON.stringify(live) : '';

  const register = useMutation(api.rounds.live);
  const unregister = useMutation(api.rounds.liveEnd);
  const registered = useRef('');

  // Start once per round, then keep it current and the device registered.
  useEffect(() => {
    if (!roundId || !live || !title || live.status !== 'on') return;
    run(async () => {
      const last = roundLiveSaved();
      let activityToken: string | undefined;
      if (last?.roundId === roundId) {
        // Started before: if it is gone the user swiped it away (or the system ended it), so it stays gone.
        if (!roundLiveShown(roundId)) return;
        if (JSON.stringify(last.state) !== stateKey) await updateRoundLive(roundId, live);
      } else {
        const token = await grantedPushToken();
        if (!token) return;
        ({ activityToken } = await startRoundLive(roundId, title, live));
      }
      await sign(roundId as Id<'rounds'>, activityToken);
    });
    // stateKey stands for `live`: a new object with the same content must not run this again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundId, stateKey, title]);

  async function sign(id: Id<'rounds'>, activityToken?: string) {
    const token = await grantedPushToken();
    if (!token) return;
    const key = `${id}:${activityToken ?? ''}`;
    if (registered.current === key || (!activityToken && registered.current.startsWith(`${id}:`))) return;
    await register({ roundId: id, platform: os as 'ios' | 'android', pushToken: token, ...(activityToken ? { activityToken } : {}) });
    registered.current = key;
  }

  // iOS: the activity token can come after the start wait, or rotate.
  useEffect(() => {
    if (!on) return;
    return onRoundActivityToken((id, token) => run(() => sign(id as Id<'rounds'>, token)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on]);

  // End it when the round is over for me: gone, cancelled, I left, the window closed, or I signed out.
  const signedOut = native && !isLoading && !isAuthenticated;
  const shownId = saved && roundLiveShown(saved.roundId) ? saved.roundId : undefined;
  const over =
    !!shownId &&
    (signedOut ||
      (rounds !== undefined && roundId !== shownId) ||
      (roundId === shownId && (round === null || (round !== undefined && (!round.live || round.event.cancelled)))));
  useEffect(() => {
    if (!over || !shownId) return;
    run(async () => {
      // A start for the next round may have run first in this queue: then the saved one is that one, and it stays.
      if (roundLiveSaved()?.roundId !== shownId) return;
      await endRoundLive();
      registered.current = '';
      const token = signedOut ? undefined : await grantedPushToken();
      if (token) await unregister({ roundId: shownId as Id<'rounds'>, pushToken: token }).catch(() => {});
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over, shownId]);

  return null;
}
