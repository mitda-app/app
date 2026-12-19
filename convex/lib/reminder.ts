// Night reminder for "Wie komm ich heim?" (docs/tech/TRANSIT.md "Night reminder (server)"): when to re-check, when to
// push, what the push says, and the live-surface state. Pure; tested in reminder.test.ts. Used by convex/homeReminders.ts.
import { v } from 'convex/values';

import { deTime, fromWallClock, HOUR, MIN, wallClock } from './time.ts';
import { leaveAt, type Connection, type HomeAnswer } from './transit.ts';

export { leaveAt };


const connection = v.object({
  departs: v.number(),
  arrives: v.number(),
  stop: v.string(),
  walkMin: v.number(),
  changes: v.number(),
  lines: v.array(v.string()),
  live: v.boolean(),
});
/** Validator for a stored HomeAnswer (lib/transit.ts). */
export const homeAnswerV = v.union(
  v.object({ kind: v.literal('last'), last: connection, more: v.optional(v.boolean()) }),
  v.object({ kind: v.literal('gone'), first: connection }),
  v.object({ kind: v.literal('walk'), walkMin: v.number() }),
  v.object({ kind: v.literal('unpublished'), until: v.number() }),
  v.object({ kind: v.literal('unknown') }),
);

// --- Schedule ---

/**
 * Re-checks (each one MOTIS call): `afternoon` 15:00 on the event day, then 60/30/10 min before you have to leave
 * (departure minus the walk to the stop). `go` is that moment ("Jetzt los" where no live surface says it) and `end`
 * closes the Live Activity after the departure; neither calls MOTIS. With the check at start that is at most 5 MOTIS
 * calls per reminder. `moved` is not on the schedule: the event got another time or place (one more call each time).
 */
export type Step = 'afternoon' | 'm60' | 'm30' | 'm10' | 'go' | 'end' | 'moved';
export const STEPS: Step[] = ['afternoon', 'm60', 'm30', 'm10', 'go', 'end', 'moved'];

export const lastOf = (a: HomeAnswer): Connection | null => (a.kind === 'last' ? a.last : null);

/** When the "time to go" push comes (m30, or m10 once m30 is past, see `decide`); null when none will. */
export function remindAt(answer: HomeAnswer, now = Date.now()): number | null {
  const c = lastOf(answer);
  if (!c) return null;
  return [30, 10].map((m) => leaveAt(c) - m * MIN).find((at) => at > now) ?? null;
}

/** All steps for an answer, in time order. Without a last connection the event's end stands in for "leave". */
export function stepTimes(answer: HomeAnswer, after: number, tz: string): { step: Step; at: number }[] {
  const c = lastOf(answer);
  const anchor = c ? leaveAt(c) : after;
  const w = wallClock(after, tz);
  // An event ending after midnight belongs to the evening before.
  const afternoon = fromWallClock(w.y, w.m, w.h < 12 ? w.d - 1 : w.d, 15, tz);
  const out: { step: Step; at: number }[] = [];
  if (afternoon < anchor - HOUR) out.push({ step: 'afternoon', at: afternoon });
  out.push({ step: 'm60', at: anchor - HOUR });
  if (c) out.push({ step: 'm30', at: anchor - 30 * MIN }, { step: 'm10', at: anchor - 10 * MIN }, { step: 'go', at: anchor });
  out.push({ step: 'end', at: (c?.departs ?? after) + 2 * MIN });
  return out;
}

/**
 * The next step to run. Steps that are already overdue collapse into the latest of them (the others go to `skip`),
 * so a departure that moved earlier, or a late opt-in, never fires a burst of checks.
 */
export function nextStep(answer: HomeAnswer, after: number, tz: string, now: number, done: Step[]) {
  const todo = stepTimes(answer, after, tz).filter((s) => !done.includes(s.step));
  if (todo.length === 0) return null;
  const overdue = todo.filter((s) => s.at <= now);
  if (overdue.length === 0) return { ...todo[0], skip: [] as Step[] };
  const last = overdue[overdue.length - 1];
  return { step: last.step, at: now, skip: overdue.slice(0, -1).map((s) => s.step) };
}

/** Steps a fresh reminder skips: the check at start already covers everything due by now. */
export const dueAtStart = (answer: HomeAnswer, after: number, tz: string, now: number) =>
  stepTimes(answer, after, tz).filter((s) => s.at <= now && s.step !== 'end').map((s) => s.step);

/** Deleted then: the night is over (TRANSIT.md: no data kept longer). */
export const cleanupAt = (after: number, nightEnd: number) => Math.max(after, nightEnd) + 3 * HOUR;

// --- Change detection ---

export type Change = 'none' | 'earlier' | 'later' | 'stop' | 'gone' | 'back';

/** What changed between two answers that someone would want to know about. A failed check (`unknown`) changes nothing. */
export function changeOf(prev: HomeAnswer, next: HomeAnswer): Change {
  const p = lastOf(prev);
  const n = lastOf(next);
  if (p && n) {
    const d = n.departs - p.departs;
    if (d <= -2 * MIN) return 'earlier';
    if (d >= 2 * MIN) return 'later';
    return n.stop !== p.stop ? 'stop' : 'none';
  }
  if (p && next.kind === 'gone') return 'gone';
  if (n && prev.kind === 'gone') return 'back';
  return 'none';
}

// --- Copy (German, du; English for an account that reads English: the reminder's device has no language of its own) ---

export type Copy = { title: string; body: string };
type Lang = 'de' | 'en';

const where = (c: Connection, tz: string, lang: Lang) =>
  lang === 'en'
    ? `${deTime(c.departs, tz)} from ${c.stop}${c.walkMin > 0 ? ` · ${c.walkMin} min on foot` : ''}`
    : `${deTime(c.departs, tz)} ab ${c.stop}${c.walkMin > 0 ? ` · ${c.walkMin} Min. zu Fuß` : ''}`;
const goneCopy = (first: Connection, tz: string, lang: Lang): Copy =>
  lang === 'en'
    ? { title: 'Nothing runs tonight any more – taxi?', body: `First connection in the morning: ${deTime(first.departs, tz)} from ${first.stop}` }
    : { title: 'Heute fährt nichts mehr – Taxi?', body: `Erste Verbindung am Morgen: ${deTime(first.departs, tz)} ab ${first.stop}` };

/** The planned "time to go" push. Null when there is nothing to leave for (walk, unknown, unpublished). */
export function reminderCopy(answer: HomeAnswer, change: Change, now: number, tz: string, lang: Lang = 'de'): Copy | null {
  if (answer.kind === 'gone') return goneCopy(answer.first, tz, lang);
  const c = lastOf(answer);
  if (!c) return null;
  const n = Math.round((leaveAt(c) - now) / MIN);
  const title = lang === 'en' ? (n <= 1 ? 'Leave now' : `Leave in ${n} min`) : n <= 1 ? 'Jetzt los' : `In ${n} Min. los`;
  return { title, body: `${named(answer, change !== 'none', lang)} ${where(c, tz, lang)}` };
}

/** "Letzte Verbindung" only when it is the last one tonight (`more`: a reminder for a chosen moment, later ones run). */
const named = (answer: HomeAnswer, changed: boolean, lang: Lang) => {
  const last = answer.kind === 'last' && !answer.more;
  if (lang === 'en') return changed ? (last ? 'New last connection:' : 'New connection:') : last ? 'Last connection' : 'Connection';
  return changed ? (last ? 'Neue letzte Verbindung:' : 'Neue Verbindung:') : last ? 'Letzte Verbindung' : 'Verbindung';
};

/** A `go` step that runs later than this says nothing: "Jetzt los" minutes after the moment is noise. */
export const GO_LATE_MS = 2 * MIN;
/**
 * "Jetzt los", at the moment to leave: for a phone with no live surface counting down (it says so itself). Null when
 * there is nothing to leave for, or the step runs late (a departure that moved earlier made it overdue).
 */
export const goCopy = (answer: HomeAnswer, tz: string, now: number, lang: Lang = 'de'): Copy | null => {
  const c = lastOf(answer);
  return c && now - leaveAt(c) <= GO_LATE_MS ? reminderCopy(answer, 'none', leaveAt(c), tz, lang) : null;
};

// --- The event moved (convex/homeReminders.ts `follow`) ---

/** Reminders handled per mutation: each cancels and schedules two jobs, far below the scheduler's limit per mutation. */
export const MOVED_BATCH = 50;
/** One re-check after another this far apart: 500 reminders ask the planner over about four minutes, not at once. */
export const MOVED_SPREAD_MS = 500;
/**
 * A reminder's times after its event moved: `after` is the new end; one for "Zum Ende" (`at` = the old `after`)
 * moves to it, one for a picked time by as much as the start did.
 */
export const movedTimes = (r: { after: number; at?: number }, end: number, shift: number) => ({
  after: end,
  at: r.at === undefined ? undefined : r.at === r.after ? end : r.at + shift,
});

/** The push for a changed answer. */
export function changeCopy(change: Change, answer: HomeAnswer, tz: string, lang: Lang = 'de'): Copy | null {
  if (change === 'gone' && answer.kind === 'gone') return goneCopy(answer.first, tz, lang);
  const c = lastOf(answer);
  if (!c || change === 'none' || change === 'gone') return null;
  const title = (
    lang === 'en'
      ? { earlier: 'Leave earlier than planned', later: 'You have more time', stop: 'Another stop to leave from', back: 'A way home after all' }
      : { earlier: 'Früher los als gedacht', later: 'Du hast mehr Zeit', stop: 'Anderer Abfahrtsort', back: 'Doch noch ein Weg heim' }
  )[change];
  return { title, body: `${named(answer, change !== 'back', lang)} ${where(c, tz, lang)}` };
}

// --- Live surface (Android ongoing notification, iOS Live Activity) ---

/** Shared with the native side: keep in sync with the Live Activity / Android notification code. */
export type HeimwegState = {
  departs: number;
  leaveAt: number; // departs - walkMin * 60000
  stop: string;
  lines: string; // joined with ' › '
  walkMin: number;
  status: 'ok' | 'changed' | 'gone';
  live: boolean;
  final?: true; // the night's last one: nothing runs after it
  was?: number; // the departure shown before the change (status 'changed')
};

/** "Chemnitz, Brauerei Reichenbrand" → "Brauerei Reichenbrand": whoever stands near the stop knows the town. */
export const shortStop = (stop: string) => stop.replace(/^[^,]+,\s+(?=\S)/, '');

/**
 * Null when there is no connection to show (walk, unknown, unpublished). `changed` = changed at any check tonight,
 * `was` = the departure before that change. Both new fields are optional: older builds drop them.
 */
export function toHeimwegState(answer: HomeAnswer, changed: boolean, was?: number): HeimwegState | null {
  const c = answer.kind === 'last' ? answer.last : answer.kind === 'gone' ? answer.first : null;
  if (!c) return null;
  return {
    departs: c.departs,
    leaveAt: leaveAt(c),
    stop: shortStop(c.stop),
    lines: c.lines.join(' › '),
    walkMin: c.walkMin,
    status: answer.kind === 'gone' ? 'gone' : changed ? 'changed' : 'ok',
    live: c.live,
    ...(answer.kind === 'last' && !answer.more ? { final: true as const } : {}),
    ...(answer.kind === 'last' && changed && was && was !== c.departs ? { was } : {}),
  };
}

// --- One check ---

/**
 * What a re-check does: the answer to keep (a failed check keeps the old one), whether to push and what, and whether
 * to update the live surfaces (on a change, and at m60 and m10 so a phone that shows none yet can start one). One push
 * at most: the planned reminder (at m30, or m10 if m30 was skipped) carries a change in its body; otherwise only a real
 * change pushes. `go`: that push came at the moment to leave (the planned one then reads "Jetzt los"), so the `go`
 * step has nothing left to say.
 */
export function decide(o: { step: Step; prev: HomeAnswer; next: HomeAnswer; reminded: boolean; now: number; tz: string; lang?: Lang }) {
  const answer = o.next.kind === 'unknown' ? o.prev : o.next;
  const change = changeOf(o.prev, o.next);
  const remind = (o.step === 'm30' || o.step === 'm10') && !o.reminded;
  const push = remind ? reminderCopy(answer, change, o.now, o.tz, o.lang) : changeCopy(change, answer, o.tz, o.lang);
  const c = lastOf(answer);
  return {
    answer,
    change,
    push,
    reminded: o.reminded || (remind && push !== null),
    live: change !== 'none' || o.step === 'm60' || o.step === 'm10',
    go: push !== null && c !== null && leaveAt(c) - o.now <= MIN,
  };
}

/**
 * APNs body for a Live Activity push. expo-widgets decodes `content-state` as `{ name, props: <JSON string> }`
 * (src/live/heimweg.ios.ts); times in props stay ms, APNs dates are seconds. The stale date at `leaveAt` flips the
 * activity to "Jetzt los" on its own.
 */
export function liveActivityPayload(state: HeimwegState, event: 'update' | 'end', now: number, dismissal?: number) {
  return {
    aps: {
      timestamp: Math.floor(now / 1000),
      event,
      'content-state': { name: 'Heimweg', props: JSON.stringify(state) },
      ...(event === 'update' && state.status !== 'gone' && state.leaveAt > now ? { 'stale-date': Math.floor(state.leaveAt / 1000) } : {}),
      ...(dismissal !== undefined ? { 'dismissal-date': Math.floor(dismissal / 1000) } : {}),
    },
  };
}
