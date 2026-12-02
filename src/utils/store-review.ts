import Constants from 'expo-constants';
import * as StoreReview from 'expo-store-review';

import { storeUrls } from '@/utils/app-links';
import { appStore } from '@/utils/app-store';
import { trackUse } from '@/utils/funnel';
import { asked, canAsk, noted, opened, type Moment, type ReviewState } from '@/utils/review';

// Asking for a store review (docs/tech/REVIEWS.md). Rules in review.ts; per install, like the store's own limit.
const KEY = 'mitda.review';
// After the card or sheet that earned the ask has left, so the system sheet never covers it.
const SETTLE_MS = 1200;

const platform = process.env.EXPO_OS === 'ios' || process.env.EXPO_OS === 'android' ? process.env.EXPO_OS : undefined;
// Only in a store build: nothing to rate before the app is listed, and never on the web.
const listed = !!platform && !!storeUrls[platform];
const version = Constants.expoConfig?.version ?? '';
let askedThisSession = false;

function load(): ReviewState {
  try {
    return JSON.parse(appStore.get(KEY) ?? '{}') as ReviewState;
  } catch {
    return {};
  }
}
const save = (s: ReviewState) => appStore.set(KEY, JSON.stringify(s));

/** A day the app was used (from the pulse: start and every return to the foreground). Never throws. */
export function reviewDay(): void {
  if (!listed) return;
  try {
    const s = load();
    const next = opened(s, new Date().toDateString());
    if (next !== s) save(next);
  } catch {
    // No storage: the ask just waits.
  }
}

/** Something good or bad happened (review.ts `POINTS`). Only counts; `askReview` decides. Never throws. */
export function noteReview(moment: Moment): void {
  if (!listed) return;
  try {
    save(noted(load(), moment, Date.now()));
  } catch {
    // No storage: a missing point is fine.
  }
}

/**
 * At a calm moment right after a good one: the system's review sheet, if the rules allow (review.ts `canAsk`). The store
 * decides whether it really shows and says nothing back. Never throws.
 */
export function askReview(): void {
  if (!listed || askedThisSession) return;
  try {
    const now = new Date();
    if (!canAsk(load(), now.getTime(), now.getHours(), version)) return;
    askedThisSession = true;
    setTimeout(async () => {
      try {
        if (!(await StoreReview.hasAction())) return;
        save(asked(load(), Date.now(), version));
        trackUse('reviewAsk');
        await StoreReview.requestReview();
      } catch {
        // The store said no: try again another session.
      }
    }, SETTLE_MS);
  } catch {
    // No storage: no ask.
  }
}
