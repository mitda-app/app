import type { HomeAnswer, LatLng, WayAnswer } from '@convex/lib/transit';

import { appStore } from './app-store';
import { fixedOf, parseDeal, parsePlans, parseWays, running, withWay, type Redemption } from './kept-night';

// The device side of kept-night.ts. The web keeps nothing: without a connection its page does not load either.
const PLANS = 'mitda.kept.plans';
const DEAL = 'mitda.kept.deal';
const WAYS = 'mitda.kept.ways';

const read = (key: string): unknown => {
  try {
    return JSON.parse(appStore.get(key) || 'null');
  } catch {
    return null;
  }
};
const write = (key: string, value: unknown) => {
  if (process.env.EXPO_OS === 'web') return;
  try {
    appStore.set(key, JSON.stringify(value));
  } catch {
    // No storage: nothing is kept, the app works on.
  }
};

export const keptPlans = (now = Date.now()) => parsePlans(read(PLANS), now);
export const keepPlans = (plans: Parameters<typeof fixedOf>[0], rounds: Parameters<typeof fixedOf>[1]) => write(PLANS, { at: Date.now(), items: fixedOf(plans, rounds, Date.now()) });
export const forgetPlans = () => write(PLANS, null);

export const keptDeal = (now = Date.now()) => parseDeal(read(DEAL), now);
/** The server's answer for one redemption: kept while it runs, forgotten once it is over or gone. */
export function keepDeal(id: string, r: Redemption | null) {
  if (r && running(r, Date.now())) write(DEAL, { at: Date.now(), r });
  else if (keptDeal()?.r._id === id) forgetDeal();
}
export const forgetDeal = () => write(DEAL, null);

export const keptWays = (now = Date.now()) => parseWays(read(WAYS), now);
export const keepWay = (from: LatLng, after: number, answer: HomeAnswer | WayAnswer) => write(WAYS, withWay(keptWays(), from, after, answer, Date.now()));
/** Another home, or none: the old answers lead to the wrong place. */
export const forgetWays = () => write(WAYS, []);
