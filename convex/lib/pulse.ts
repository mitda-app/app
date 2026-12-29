// Numbers (docs/tech/NUMBERS.md): how many installs there are, how many are active, and what people use. Counts only.
import { DAY, MIN } from './time.ts';

/**
 * Things people do that write nothing, counted per day through POST /funnel as `use_<step>` (`use_<step>@<city slug>` with a
 * city). Each at most once per app session, so a count reads as "sessions that did this" (src/utils/funnel.ts).
 */
export const USE_STEPS = [
  ...(['tabFeed', 'tabMap', 'tabSearch', 'tabPlans', 'tabAccount'] as const), // a tab was opened
  'search', // a search was run
  'filter', // the feed's filter was changed
  'mapPin', // a pin on the map was opened
  'shareItem', // the share sheet of an event, place, list or evening was opened (a plan counts as `SHARE_STEPS`)
  'calendar', // an event was added to the calendar
  'route', // the way there or home was opened
  'surprise', // "Überrasch mich" was started
  'dealOpen', // a deal was opened to redeem
  'shareStory', // an event or round was sent to an Instagram story
  'storyOpen', // a link from a story was opened (`?src=story`)
  'reviewAsk', // the store's review sheet was asked for (src/utils/store-review.ts; the store decides whether it shows)
  'rateRow', // Konto's "mitda bewerten" was opened
  'feedback', // Konto's "Feedback an uns" was opened
] as const;
export type UseStep = (typeof USE_STEPS)[number];

/**
 * A plan sent to the group (docs/tech/SHARING.md "Measuring"): its link, or its picture and text. Counted through POST
 * /funnel under these names, every time the system's share went out, so the two ways can be compared send for send.
 */
export const SHARE_STEPS = ['planLink', 'planImage'] as const;
export type ShareStep = (typeof SHARE_STEPS)[number];

/** Why the app asked for an account (the sign-in sheet's triggers, src/utils/nudge.ts). */
export const ASK_TRIGGERS = ['vote', 'deal', 'plan', 'round', 'save', 'follow', 'less', 'visit', 'push', 'gather', 'giveaway'] as const;
export type AskTrigger = (typeof ASK_TRIGGERS)[number];
/**
 * The sign-in sheet per trigger (docs/tech/AUTH.md "Counting the ask"): `ask_` it showed, `askGo_` a way in was tapped,
 * `askIn_` the person came out of it signed in. Then the first start's interest poster: shown, and left with a pick.
 */
export const ASK_STEPS = [...ASK_TRIGGERS.flatMap((t) => [`ask_${t}`, `askGo_${t}`, `askIn_${t}`] as const), 'firstShown', 'firstPicked'] as const;
export type AskStep = (typeof ASK_STEPS)[number];

/** The vote page's funnel as the numbers page reads it, in order (docs/tech/CONVERSION.md "Funnel"). */
export const VOTE_FUNNEL = ['open', 'voted', 'offer', 'signin', 'account', 'store'] as const;

/** What people make, counted per day from the tables' own rows (convex/pulse.ts `snapshot`). */
export const ACTION_KEYS = ['accounts', 'plans', 'votes', 'rounds', 'follows', 'redemptions', 'visits', 'evenings', 'reports', 'push', 'opens'] as const;
export type ActionKey = (typeof ACTION_KEYS)[number];

// --- Counters in the `funnel` table ({ day, step, count }): `p_*` from the beats, `a_*` from the daily snapshot. ---

/** The UTC day of `ms`, 'YYYY-MM-DD'. */
export const dayOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);
/** The Monday of the UTC week of `ms`. */
export const weekOf = (ms: number) => dayOf(ms - ((new Date(ms).getUTCDay() + 6) % 7) * DAY);
/** The 1st of the UTC month of `ms`. */
export const monthOf = (ms: number) => dayOf(ms).slice(0, 8) + '01';
/** The 1sts of the last `n` UTC months, oldest first, the last one this month. */
export function monthsBack(now: number, n: number) {
  const d = new Date(now);
  return Array.from({ length: n }, (_, i) => dayOf(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - (n - 1 - i), 1)));
}

export type Platform = 'ios' | 'android' | 'web';
/** Days after its first beat at which an install counts as "came back", once each. */
export const BACK_DAYS = [1, 7, 28] as const;

/**
 * The counters one beat bumps, from what the install's row said before it (null: a new install). An install counts once
 * per day, week (on its Monday) and month (on its 1st); coming back counts on the Monday of the week it was first seen.
 */
export function beatCounts(prev: { firstSeen: number; lastSeen: number; accountDay?: string } | null, now: number, platform: Platform, account: boolean) {
  const out: { day: string; step: string }[] = [];
  const first = (of: (ms: number) => string) => !prev || of(prev.lastSeen) !== of(now);
  const today = first(dayOf);
  if (today) out.push({ day: dayOf(now), step: 'p_day' }, { day: dayOf(now), step: `p_day_${platform}` });
  // Once per day (`accountDay`: the last day it counted), also when the account comes later that day or is signed out and in again.
  if (account && prev?.accountDay !== dayOf(now)) out.push({ day: dayOf(now), step: 'p_account' });
  if (!prev) out.push({ day: dayOf(now), step: 'p_new' });
  if (first(weekOf)) out.push({ day: weekOf(now), step: 'p_week' });
  if (first(monthOf)) out.push({ day: monthOf(now), step: 'p_month' });
  if (prev) {
    for (const n of BACK_DAYS) {
      if (now - prev.firstSeen >= n * DAY && prev.lastSeen - prev.firstSeen < n * DAY) out.push({ day: weekOf(prev.firstSeen), step: `p_back${n}` });
    }
  }
  return out;
}

const ONLINE_MS = 15 * MIN;

/** The live numbers from the install rows (newest first, all seen within 90 days). `cities`: the known ones. */
export function installStats(
  rows: readonly { platform: Platform; version: string; city?: string; lastSeen: number }[],
  cities: readonly { slug: string; name: string }[],
  now: number,
) {
  const platforms = { ios: 0, android: 0, web: 0 };
  const versions = new Map<string, number>();
  const perCity = new Map<string, number>();
  let online = 0;
  for (const r of rows) {
    if (r.lastSeen >= now - ONLINE_MS) online++;
    if (r.lastSeen < now - 30 * DAY) continue;
    platforms[r.platform]++;
    if (r.platform !== 'web') versions.set(r.version, (versions.get(r.version) ?? 0) + 1);
    if (r.city) perCity.set(r.city, (perCity.get(r.city) ?? 0) + 1);
  }
  return {
    online,
    installs: rows.length,
    platforms,
    versions: [...versions].map(([version, count]) => ({ version, count })).sort((a, b) => b.count - a.count).slice(0, 8),
    cities: cities.flatMap((c) => (perCity.has(c.slug) ? [{ slug: c.slug, name: c.name, count: perCity.get(c.slug)! }] : [])).sort((a, b) => b.count - a.count),
  };
}

/** What was made on one day: a count per action, and how many different people made a plan. */
export type Made = Record<ActionKey | 'planners', number>;
export const NOTHING_MADE = Object.fromEntries([...ACTION_KEYS, 'planners'].map((key) => [key, 0])) as Made;

/**
 * The history from the counter rows: 30 days, 8 weeks, 6 months, each oldest first and zero-filled. `rows` must reach
 * back to the first of those weeks and hold the `p_month` rows; `today` is counted live, the snapshot has no row for it yet.
 */
export function history(rows: readonly { day: string; step: string; count: number }[], today: Made, now: number) {
  const counts = new Map(rows.map((r) => [`${r.day} ${r.step}`, r.count]));
  const at = (day: string, step: string) => counts.get(`${day} ${step}`) ?? 0;
  const days = Array.from({ length: 30 }, (_, i) => dayOf(now - (29 - i) * DAY));
  const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);
  const monday = Date.parse(weekOf(now));
  const planners = (day: string) => (day === days[29] ? today.planners : at(day, 'a_planners'));
  // Every "Benutzt" step over the last 7 and 30 days, summed over the cities: `use_<step>` and every `use_<step>@<slug>`.
  const used = new Map<string, { week: number; month: number }>();
  for (const r of rows) {
    if (r.day < days[0] || !r.step.startsWith('use_')) continue;
    const step = r.step.slice(4).split('@')[0];
    const n = used.get(step) ?? { week: 0, month: 0 };
    used.set(step, { week: n.week + (r.day >= days[23] ? r.count : 0), month: n.month + r.count });
  }
  // A step's count over the last 7 and 30 days.
  const span = (step: string) => ({ step, week: sum(days.slice(-7).map((d) => at(d, step))), month: sum(days.map((d) => at(d, step))) });
  return {
    days: days.map((day) => ({
      day,
      active: at(day, 'p_day'),
      fresh: at(day, 'p_new'),
      account: at(day, 'p_account'),
      ios: at(day, 'p_day_ios'),
      android: at(day, 'p_day_android'),
      web: at(day, 'p_day_web'),
    })),
    weeks: Array.from({ length: 8 }, (_, i) => {
      const start = monday - (7 - i) * 7 * DAY;
      const week = Array.from({ length: 7 }, (_, d) => dayOf(start + d * DAY));
      const from = week[0];
      return {
        from,
        active: at(from, 'p_week'),
        fresh: sum(week.map((d) => at(d, 'p_new'))),
        back1: at(from, 'p_back1'),
        back7: at(from, 'p_back7'),
        back28: at(from, 'p_back28'),
        planners: sum(week.map(planners)),
      };
    }),
    months: monthsBack(now, 6).map((from) => ({ from, active: at(from, 'p_month') })),
    actions: ACTION_KEYS.map((key) => {
      const perDay = days.map((d, i) => (i === 29 ? today[key] : at(d, `a_${key}`)));
      return { key, week: sum(perDay.slice(-7)), month: sum(perDay), days: perDay };
    }),
    uses: USE_STEPS.map((step) => ({ step, week: 0, month: 0, ...used.get(step) })),
    shares: SHARE_STEPS.map(span),
    // 30 days per trigger: the sheet showed, a way in was tapped, an account came out of it.
    asks: ASK_TRIGGERS.map((trigger) => ({ trigger, shown: span(`ask_${trigger}`).month, go: span(`askGo_${trigger}`).month, account: span(`askIn_${trigger}`).month })),
    first: { shown: span('firstShown').month, picked: span('firstPicked').month },
    funnel: VOTE_FUNNEL.map(span),
  };
}

export type History = ReturnType<typeof history>;

/**
 * Two histories of the same days, made from rows that have none in common, as the one history of all the rows: every
 * number in it is a sum over rows, so they add up place by place (the closed days and the live part, convex/pulse.ts).
 */
export const addHistory = (a: History, b: History): History => add(a, b);
const add = (a: any, b: any): any =>
  typeof a === 'number' ? a + b : Array.isArray(a) ? a.map((x, i) => add(x, b[i])) : typeof a === 'object' ? Object.fromEntries(Object.entries(a).map(([k, x]) => [k, add(x, b[k])])) : a;
