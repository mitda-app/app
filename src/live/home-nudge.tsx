// "Gut heimgekommen?" (docs/tech/TRANSIT.md "Arrival nudge"): with the Heimweg reminder on, a local notification at the
// expected arrival (the last connection's arrival + 10 min). It names who would hear "Bin daheim" (convex/home.ts
// `who`, asked for the arrival time, so it follows the night as people join); with nobody in the app it offers
// WhatsApp. Tapping it, or its "Bin daheim" action, says it from the foreground. No location is read.
import { useConvexAuth, useQuery } from 'convex/react';
import * as Notifications from 'expo-notifications';
import { useEffect, useSyncExternalStore } from 'react';

import { api } from '@convex/_generated/api';
import { shareHome, useSayHome } from '@/hooks/use-say-home';
import { t } from '@/i18n';
import { store } from '@/utils/guest';
import { people } from '@/utils/people';

const KEY = 'mitda.homeNudge';
const ID = 'home-nudge';
const CATEGORY = 'home';
type Plan = { target: string; at: number };

const listeners = new Set<() => void>();
let plan: Plan | null | undefined;
function read(): Plan | null {
  if (plan === undefined) {
    const v = store.json<Partial<Plan> | null>(KEY, null);
    plan = v && typeof v.target === 'string' && typeof v.at === 'number' ? { target: v.target, at: v.at } : null;
  }
  return plan;
}
const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => void listeners.delete(f);
};

/**
 * Sets the arrival for the page `target` (its Heimweg reminder), or clears it (`at` null) if it is that page's. One
 * nudge per device: the newest Heimweg wins.
 */
export function planHomeNudge(target: string, at: number | null) {
  const cur = read();
  if (at === null ? cur?.target !== target : cur?.target === target && cur.at === at) return;
  plan = at === null ? null : { target, at };
  store.set(KEY, JSON.stringify(plan));
  listeners.forEach((f) => f());
}

/** Mounted once inside the toast provider (native only): keeps the notification in step and answers its tap. */
export function HomeNudge() {
  const p = useSyncExternalStore(subscribe, read);
  const { isAuthenticated, isLoading } = useConvexAuth();
  // Asked for the arrival time: the rounds and crew of that night. Reactive, so the text follows who joins.
  const who = useQuery(api.home.who, p && isAuthenticated ? { now: p.at } : 'skip');
  const sayHome = useSayHome();
  const response = Notifications.useLastNotificationResponse();

  useEffect(() => {
    Notifications.setNotificationCategoryAsync(CATEGORY, [{ identifier: CATEGORY, buttonTitle: t('social.home.say'), options: { opensAppToForeground: true } }]).catch(() => {});
  }, []);

  useEffect(() => {
    if (isLoading || (isAuthenticated && p && who === undefined)) return;
    const names = who?.names ?? [];
    const run = async () => {
      await Notifications.cancelScheduledNotificationAsync(ID).catch(() => {});
      if (!p || p.at <= Date.now() || who?.said) return;
      await Notifications.scheduleNotificationAsync({
        identifier: ID,
        content: {
          title: t('social.home.nudgeTitle'),
          body: names.length ? t('social.home.nudgeBody', { who: people(names) }) : t('social.home.nudgeAlone'),
          data: { home: true },
          categoryIdentifier: CATEGORY,
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: p.at, channelId: 'default' },
      });
    };
    run().catch(() => {});
    // The names as text: a new array with the same people must not schedule it again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading, isAuthenticated, p?.at, who === undefined, who?.said, who?.names.join()]);

  useEffect(() => {
    if (!response?.notification.request.content.data?.home || isLoading) return;
    Notifications.clearLastNotificationResponse();
    // Said from here (the server decides who hears it); nobody in the app: the same news for WhatsApp.
    if (!isAuthenticated) void shareHome();
    else sayHome().then((names) => (names.length ? undefined : shareHome()), () => shareHome());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [response, isLoading, isAuthenticated]);

  return null;
}
