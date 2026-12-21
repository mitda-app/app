import { useAction, useMutation, useQuery } from 'convex/react';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { useEffect, useSyncExternalStore } from 'react';

import { api } from '@convex/_generated/api';
import { DAY } from '@convex/lib/time';
import type { HomeAnswer, LatLng } from '@convex/lib/transit';
import { activeHeimweg, endHeimweg } from '@/live/heimweg';
import { heimwegRefs, saveRef } from '@/live/heimweg-refs';
import { planHomeNudge } from '@/live/home-nudge';
import { guestToken } from '@/utils/guest';
import { devicePushToken } from '@/utils/push';

// "Heimweg begleiten" (docs/tech/TRANSIT.md "Night reminder"): the switch of one page. The device remembers which pages
// it turned on (src/live/heimweg-refs.ts); the live surface, its push token and the arrival nudge are kept in step at
// the root, with or without this page open (src/live/heimweg-sync.tsx).

const connectionOf = (a: HomeAnswer | undefined) => (a?.kind === 'last' ? a.last : a?.kind === 'gone' ? a.first : undefined);
/** Something to remind about: a connection tonight (or a first morning one) that hasn't left yet. */
export const canRemind = (a: HomeAnswer | undefined, now = Date.now()) => (connectionOf(a)?.departs ?? 0) > now;

/**
 * The switch's state for one page. `title`: event or place name (the push and Live Activity say it); `target`: the
 * page path a tapped push opens; `at`: the moment the card shows (the reminder is for the first connection from then
 * on). `answer`: the reminder's own newest answer once it is on.
 * Native only: on the web `available` is false.
 */
export function useHeimweg(o: { from: LatLng; after: number; at: number; title: string; target: string; home?: { name: string; lat: number; lng: number } }) {
  const kept = useSyncExternalStore(heimwegRefs.subscribe, heimwegRefs.get, heimwegRefs.get)[o.target];
  const startReminder = useAction(api.homeReminders.start);
  const stopReminder = useMutation(api.homeReminders.stop);
  const server = useQuery(api.homeReminders.get, kept ? { id: kept.id, pushToken: kept.token } : 'skip');
  // Stopped, expired or deleted on the server (e.g. the phone's token is gone): off (<HeimwegSync /> forgets it).
  const ref = server === null ? undefined : kept;
  const homeName = o.home?.name;

  // A reminder set by a build that kept neither: the live surface needs the title and the home label to start.
  useEffect(() => {
    if (kept && homeName !== undefined && kept.title === undefined) saveRef(o.target, { ...kept, title: o.title, home: homeName });
  }, [kept, homeName, o.title, o.target]);

  /** Returns false when notifications are not allowed. Throws on a server error. */
  const turnOn = async () => {
    if (!o.home) return false;
    const token = await devicePushToken();
    if (!token) return false;
    const platform = process.env.EXPO_OS === 'ios' ? 'ios' : 'android';
    const title = o.title.slice(0, 120);
    const { id } = await startReminder({
      guestToken: guestToken(),
      from: { lat: o.from.lat, lng: o.from.lng },
      home: { lat: o.home.lat, lng: o.home.lng },
      after: o.after,
      at: o.at,
      title,
      target: o.target,
      pushToken: token,
      platform,
    });
    saveRef(o.target, { id, token, until: Math.max(o.after, o.at) + DAY, title, home: o.home.name, at: o.at });
    return true;
  };

  const turnOff = async () => {
    if (!ref) return;
    // Stopped on the server first: forgotten before, a stop that never reached it (offline, app closed) left the push
    // coming with nothing on the phone to stop it. A failed stop throws and keeps the switch on, to try again.
    await stopReminder({ id: ref.id, pushToken: ref.token });
    saveRef(o.target, null);
    planHomeNudge(o.target, null);
    if (ref.activity && activeHeimweg()?.id === ref.activity) await endHeimweg().catch(() => {});
  };

  return {
    on: !!ref,
    // Expo Go has no remote push since SDK 53: the switch would only fail there.
    available: process.env.EXPO_OS !== 'web' && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient,
    answer: ref ? server?.answer : undefined,
    turnOn,
    turnOff,
  };
}
