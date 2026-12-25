// The pure parts of setting up a giveaway (docs/tech/GIVEAWAYS.md). The limits are the server's (convex/lib/giveaway.ts).
import { latestDraw, MAX_GROUP, OPEN_MAX, OPEN_MIN } from '../../../../convex/lib/giveaway.ts';
import { HOUR, MIN } from '../../../../convex/lib/time.ts';

/** Time to fill in the form: the soonest draw we offer still counts when it is sent. */
const SLACK = 15 * MIN;

/** Is there any moment for a draw left before an event that starts then? */
export const canStart = (now: number, startsAt: number) => now + OPEN_MIN + SLACK <= latestDraw(startsAt);

/** The first full hour a draw can be at. */
export const soonestDraw = (now: number, startsAt: number) => Math.min(Math.ceil((now + OPEN_MIN + SLACK) / HOUR) * HOUR, latestDraw(startsAt));

/** Why the server would refuse this draw time. */
export function drawProblem(drawAt: number, now: number, startsAt: number) {
  if (drawAt > latestDraw(startsAt)) return 'late' as const;
  if (drawAt < now + OPEN_MIN) return 'soon' as const;
  return drawAt > now + OPEN_MAX ? ('far' as const) : undefined;
}

/** The suggestion: 18:00 two days before the event, or the evening nearest to that which is allowed. */
export function firstDraw(now: number, startsAt: number) {
  const last = Math.min(latestDraw(startsAt), now + OPEN_MAX);
  // Device time, as every date field (utils/manage-dates.ts); setDate keeps the hour over a clock change.
  const at = new Date(startsAt);
  at.setDate(at.getDate() - 2);
  if (at.getTime() > last) at.setTime(last);
  at.setHours(18, 0, 0, 0);
  if (at.getTime() > last) at.setDate(at.getDate() - 1);
  return Math.max(at.getTime(), soonestDraw(now, startsAt));
}

/** Nobody enters with more people than there is to win. */
export const groupMax = (count: number) => Math.min(count, MAX_GROUP);
/** The largest group we suggest: half of what there is, so two entries can win. */
export const suggestedGroup = (count: number) => groupMax(Math.ceil(count / 2));
