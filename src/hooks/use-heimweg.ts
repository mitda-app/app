import { useAction, useMutation, useQuery } from 'convex/react';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { useEffect, useState } from 'react';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { toHeimwegState } from '@convex/lib/reminder';
import { DAY, HOUR, MIN } from '@convex/lib/time';
import type { HomeAnswer, LatLng } from '@convex/lib/transit';
import { activeHeimweg, endHeimweg, heimwegSupported, onHeimwegPushToken, startHeimweg } from '@/live/heimweg';
import { planHomeNudge } from '@/live/home-nudge';
import { guestToken, store } from '@/utils/guest';
import { devicePushToken } from '@/utils/push';

// "Heimweg begleiten" (docs/tech/TRANSIT.md "Night reminder"): the server reminder plus the Live Activity / Live Update.
// The device remembers which pages it turned on: one reminder id per page path, kept until the night is over.
const KEY = 'mitda.homeReminders';
type Ref = { id: Id<'homeReminders'>; token: string; until: number; activity?: string };
/** "Gut heimgekommen?" comes this long after the connection arrives: the walk from the stop. */
const ARRIVAL_SLACK = 10 * MIN;
/** iOS ends a Live Activity after 8 h: start it only when the departure is closer than that. */
const LIVE_AHEAD_MS = 8 * HOUR;

function load(): Record<string, Ref> {
  const all = store.json<Record<string, Ref>>(KEY, {});
  return Object.fromEntries(Object.entries(all ?? {}).filter(([, r]) => typeof r?.id === 'string' && r.until > Date.now()));
}
const saveRef = (target: string, ref: Ref | null) => {
  const all = load();
  if (ref) all[target] = ref;
  else delete all[target];
  store.set(KEY, JSON.stringify(all));
};

const connectionOf = (a: HomeAnswer | undefined) => (a?.kind === 'last' ? a.last : a?.kind === 'gone' ? a.first : undefined);
/** Something to remind about: a connection tonight (or a first morning one) that hasn't left yet. */
export const canRemind = (a: HomeAnswer | undefined, now = Date.now()) => (connectionOf(a)?.departs ?? 0) > now;

/**
 * The switch's state for one page. `title`: event or place name (the push and Live Activity say it); `target`: the
 * page path a tapped push opens. Native only: on the web `available` is false.
 */
export function useHeimweg(o: { from: LatLng; after: number; title: string; target: string; home?: { name: string; lat: number; lng: number }; answer?: HomeAnswer }) {
  const [kept, setRef] = useState<Ref | undefined>(() => load()[o.target]);
  const startReminder = useAction(api.homeReminders.start);
  const stopReminder = useMutation(api.homeReminders.stop);
  const attach = useMutation(api.homeReminders.attachLiveActivity);
  const server = useQuery(api.homeReminders.get, kept ? { id: kept.id, pushToken: kept.token } : 'skip');
  // Stopped, expired or deleted on the server (e.g. the phone's token is gone): off, and forgotten on the device.
  const ref = server === null ? undefined : kept;
  // The newest answer: the server re-checks on the night, the page's own answer may be minutes old.
  const answer = server?.answer ?? o.answer;

  useEffect(() => {
    if (kept && server === null) saveRef(o.target, null);
  }, [kept, server, o.target]);

  // "Gut heimgekommen?" (src/live/home-nudge.tsx) at the expected arrival: the last connection's, plus the walk from
  // the stop. Walking home or no connection tonight: no time to know, no nudge.
  // shortcut: follows a changed connection only while a page with the switch is open; the server's push doesn't move it.
  const arrives = ref && answer?.kind === 'last' ? answer.last.arrives + ARRIVAL_SLACK : null;
  useEffect(() => {
    if (arrives !== null || server !== undefined || !kept) planHomeNudge(o.target, arrives);
  }, [arrives, server, kept, o.target]);

  // The activity's APNs token can arrive late or rotate: hand each one to the server while this page is open.
  // shortcut: a token that arrives while no page with the switch is open is missed until it's opened again.
  useEffect(() => {
    if (!ref) return;
    return onHeimwegPushToken((activityToken) => attach({ id: ref.id, pushToken: ref.token, activityToken }).catch(() => {}));
  }, [ref, attach]);

  // On: start the live surface once the departure is near enough (also when the reminder was turned on days ago).
  const state = answer ? toHeimwegState(answer, false) : null;
  useEffect(() => {
    if (!ref || !state || !o.home || !heimwegSupported() || activeHeimweg()) return;
    if (state.departs - Date.now() > LIVE_AHEAD_MS || state.departs < Date.now()) return;
    startHeimweg({ title: o.title, home: o.home.name }, state)
      .then((r) => {
        const next = { ...ref, activity: r.id };
        saveRef(o.target, next);
        setRef(next);
        if (r.pushToken) return attach({ id: ref.id, pushToken: ref.token, activityToken: r.pushToken });
      })
      .catch(() => {});
    // Once per reminder and departure; the server keeps it up to date from then on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref?.id, state?.departs]);

  /** Returns false when notifications are not allowed. Throws on a server error. */
  const turnOn = async () => {
    if (!o.home) return false;
    const token = await devicePushToken();
    if (!token) return false;
    const platform = process.env.EXPO_OS === 'ios' ? 'ios' : 'android';
    const { id } = await startReminder({
      guestToken: guestToken(),
      from: { lat: o.from.lat, lng: o.from.lng },
      home: { lat: o.home.lat, lng: o.home.lng },
      after: o.after,
      title: o.title.slice(0, 120),
      target: o.target,
      pushToken: token,
      platform,
    });
    const next = { id, token, until: o.after + DAY };
    saveRef(o.target, next);
    setRef(next);
    return true;
  };

  const turnOff = async () => {
    if (!ref) return;
    saveRef(o.target, null);
    planHomeNudge(o.target, null);
    setRef(undefined);
    if (ref.activity && activeHeimweg()?.id === ref.activity) await endHeimweg().catch(() => {});
    await stopReminder({ id: ref.id, pushToken: ref.token });
  };

  return { on: !!ref, // Expo Go has no remote push since SDK 53: the switch would only fail there.
    available: process.env.EXPO_OS !== 'web' && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient, answer, turnOn, turnOff };
}
