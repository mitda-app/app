import { useMutation, useQuery } from 'convex/react';
import { useEffect, useSyncExternalStore } from 'react';

import { api } from '@convex/_generated/api';
import { toHeimwegState } from '@convex/lib/reminder';
import { DAY, MIN } from '@convex/lib/time';

import { useNow } from '@/hooks/use-now';

import { activeHeimweg, endHeimweg, heimwegSupported, onHeimwegPushToken, startHeimweg } from './heimweg';
import { startable } from './heimweg-core';
import { heimwegRefs, saveRef, type Ref } from './heimweg-refs';
import { planHomeNudge } from './home-nudge';

// Keeps the night's Heimweg in step without its page open (docs/tech/TRANSIT.md "Live surface"): for every reminder this
// device turned on it starts the live surface once the departure is near, hands the activity's push token to the
// server, moves "Gut heimgekommen?" with the connection, and forgets a reminder the server no longer has.
// Mounted once at the root (native only), like <RoundLiveSync />. Renders nothing, never throws, never asks for a permission.

/** "Gut heimgekommen?" comes this long after the connection arrives: the walk from the stop. */
const ARRIVAL_SLACK = 10 * MIN;

// One step at a time: a start waits for the iOS token, and two reminders must not both start a surface.
let queue = Promise.resolve();
const run = (step: () => Promise<void>) => {
  queue = queue.then(step).catch((e) => console.warn('heimweg live surface', e));
};

export function HeimwegSync() {
  const refs = useSyncExternalStore(heimwegRefs.subscribe, heimwegRefs.get, heimwegRefs.get);
  return Object.entries(refs).map(([target, ref]) => <One key={ref.id} target={target} r={ref} />);
}

function One({ target, r }: { target: string; r: Ref }) {
  const attach = useMutation(api.homeReminders.attachLiveActivity);
  const server = useQuery(api.homeReminders.get, { id: r.id, pushToken: r.token });
  const answer = server?.answer;
  // The departure comes into reach (8 h) while the app stays open.
  const now = useNow(10 * MIN);

  // Stopped, expired or deleted on the server (the event was cancelled, the phone's token is gone): off here too.
  useEffect(() => {
    if (server !== null) return;
    saveRef(target, null);
    planHomeNudge(target, null);
    if (r.activity) run(async () => (activeHeimweg()?.id === r.activity ? endHeimweg() : undefined));
  }, [server, target, r.activity]);

  // The event moved and the reminder with it: the device follows, so the card opens on the moment it is for now.
  const at = server?.at;
  useEffect(() => {
    if (at !== undefined && at !== r.at) saveRef(target, { ...r, at, until: Math.max(r.until, at + DAY) });
  }, [at, r, target]);

  // "Gut heimgekommen?" (home-nudge.tsx) at the expected arrival, plus the walk from the stop. Walking home or no
  // connection tonight: no time to know, no nudge.
  // shortcut: it is a local notification, so a connection that changes while the app is closed moves it at the next start; a server-sent nudge would follow at once.
  const arrives = answer?.kind === 'last' ? answer.last.arrives + ARRIVAL_SLACK : null;
  useEffect(() => {
    if (answer) planHomeNudge(target, arrives);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the arrival stands for the answer
  }, [answer === undefined, arrives, target]);

  // iOS: the activity's push token can arrive late or rotate. Only the reminder whose surface is showing gets it.
  useEffect(
    () =>
      onHeimwegPushToken((activityToken) => {
        const ref = heimwegRefs.get()[target];
        if (ref?.activity && activeHeimweg()?.id === ref.activity) saveRef(target, { ...ref, activityToken });
      }),
    [target],
  );

  // The token goes to the server from the ref, and leaves the ref only once the server has it: a send lost to a blip
  // is sent again at the next start instead of leaving the surface without updates all night.
  const pending = r.activityToken;
  useEffect(() => {
    if (!pending) return;
    attach({ id: r.id, pushToken: r.token, activityToken: pending })
      .then(() => {
        const ref = heimwegRefs.get()[target];
        if (ref?.activityToken === pending) saveRef(target, { ...ref, activityToken: undefined });
      })
      .catch((e) => console.warn('heimweg attach', e));
  }, [pending, r.id, r.token, target, attach]);

  // Start the live surface once per reminder, when the departure is near enough (also when it was set days ago). One
  // that is gone was swiped away or ended by the system: it stays gone. The server keeps a running one up to date.
  const state = answer ? toHeimwegState(answer, false) : null;
  const near = !!state && startable(state, now);
  useEffect(() => {
    if (!state || !near || r.activity || !r.title || r.home === undefined || !heimwegSupported()) return;
    run(async () => {
      const ref = heimwegRefs.get()[target];
      if (!ref?.title || ref.home === undefined || ref.activity || activeHeimweg() || !startable(state, Date.now())) return;
      const started = await startHeimweg({ title: ref.title, home: ref.home }, state, target);
      saveRef(target, { ...ref, activity: started.id, activityToken: started.pushToken });
    });
    // Once per reminder and departure.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r.id, r.activity, r.title, state?.departs, near]);

  return null;
}
