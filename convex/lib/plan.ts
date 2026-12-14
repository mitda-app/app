import { ConvexError } from 'convex/values';

import { text } from './manage.ts';
import { checkPublicName } from './names.ts';
import { PICK_STEPS } from './picks.ts';
import { ASK_STEPS, SHARE_STEPS, USE_STEPS } from './pulse.ts';
import { DAY, endOf, fromWallClock, HOUR, MIN, sameNight, wallClock } from './time.ts';
import { isToken } from './token.ts';

// shortcut: hard cap instead of the per-IP rate limit from SHARING.md (Convex functions don't see the IP); add an HTTP-action limiter when abuse shows up.
export const MAX_VOTERS = 50;
/** A vote is one row per person and option they'd come to (2–5 options), so a plan has at most this many rows. */
export const MAX_VOTE_ROWS = MAX_VOTERS * 5;

/** Steps the client may count (POST /funnel, convex/funnel.ts): the vote page's, the "Für dich" picks' (picks.ts), then what the app is used for (pulse.ts). */
export const FUNNEL_STEPS = [
  ...(['open', 'tap', 'name', 'voted', 'out', 'account', 'store', 'details', 'share', 'offer', 'signin', 'linkfail'] as const),
  // The start page (docs/tech/SITE.md): shown, its way into the feed, a venue starting the join form.
  ...(['start', 'startGo', 'venueJoin'] as const),
  // The web app's "mitda als App" card (src/components/app-banner.tsx): shown, tapped.
  ...(['appBanner', 'appBannerTap'] as const),
  ...PICK_STEPS,
  ...USE_STEPS.map((s) => `use_${s}` as const),
  ...SHARE_STEPS,
  ...ASK_STEPS,
] as const;

// --- Options: events and places, mixed (docs/tech/SHARING.md "Places in a plan"). Everything below goes by option id. ---
/** A plan's options, events first. Plans from before places have no `placeIds`. */
export const optionIds = (plan: { eventIds: readonly string[]; placeIds?: readonly string[] }): string[] => [...plan.eventIds, ...(plan.placeIds ?? [])];
/** The option a vote row is for (an event or a place, never both); undefined = "can't come". */
export const optionOf = (vote: { eventId?: string; placeId?: string }) => vote.eventId ?? vote.placeId;

/**
 * Who would come to what: the names per option, and `people` = how many picked at least one (a person counts once).
 * A row without an option is "can't come": those names are `out`, and `answered` counts them too.
 */
export function tally(votes: readonly { eventId?: string; placeId?: string; guestToken: string; displayName: string }[]) {
  const names = new Map<string, string[]>();
  const out: string[] = [];
  const coming = new Set<string>();
  for (const v of votes) {
    const id = optionOf(v);
    if (!id) out.push(v.displayName);
    else {
      const list = names.get(id);
      if (list) list.push(v.displayName);
      else names.set(id, [v.displayName]);
      coming.add(v.guestToken);
    }
  }
  return { people: coming.size, names, out, answered: new Set(votes.map((v) => v.guestToken)).size };
}

export { newToken as newShareToken } from './token.ts';

// --- The short code (docs/tech/SHARING.md "Short code"): the address on the share card, which has to be typed. ---
/** Lowercase letters and digits without the look-alikes 0, o, 1, l and i: 31 characters. */
export const CODE_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
export const CODE_LENGTH = 8;
/** The shape of a plan's short code. A share token is 22 characters, so the two never collide. */
export const isPlanCode = (s: string) => /^[a-hjkmnp-z2-9]{8}$/.test(s);
/** A random code: 31^8, about 850 billion. The caller makes sure no plan has it yet (`plans.code` is unique). */
export function newPlanCode() {
  let code = '';
  while (code.length < CODE_LENGTH) {
    // 248 = 8 × 31: bytes from there on are thrown away, so every character is as likely as the next.
    for (const b of crypto.getRandomValues(new Uint8Array(CODE_LENGTH * 2))) if (b < 248 && code.length < CODE_LENGTH) code += CODE_ALPHABET[b % CODE_ALPHABET.length];
  }
  return code;
}

export const checkName = (raw: string) => checkPublicName(text(raw, 1, 30, 'name 1–30 chars'));

export function checkToken(raw: string) {
  if (!isToken(raw)) throw new ConvexError('bad guest token');
  return raw;
}

/** Who looks at a plan or evening: the account, and the device (guest token) it was opened on. */
export type Viewer = { userId: string | null; guestToken?: string };
/**
 * The planner: the account that made it, the device that made it, or a device that opened the plan's manage link
 * (`managers`, SHARING.md "Manage link"). The share token is no proof, every guest has it.
 */
export const owns = (doc: { creatorId?: string; creatorGuest?: string; managers?: readonly string[] }, { userId, guestToken }: Viewer) =>
  (!!userId && doc.creatorId === userId) || (!!guestToken && (doc.creatorGuest === guestToken || !!doc.managers?.includes(guestToken)));

/** How many devices that came in by a manage link a plan keeps. */
export const MAX_MANAGERS = 5;
/** `list` with `item` in front, once, cut to `max`: the oldest falls out. */
export const newest = (list: readonly string[] | undefined, item: string, max: number) => [item, ...(list ?? []).filter((x) => x !== item)].slice(0, max);

type Managed = { manageHashes?: readonly string[]; managers?: readonly string[] };
/**
 * A new manage link ends everything before it ("Link zurücksetzen"): only its key works, and every device that came in
 * by an earlier link is out. The device that asks stays when it is one of those, or it would lock itself out.
 */
export const newManageLink = (plan: Managed, hash: string, device?: string) => ({ manageHashes: [hash], managers: device && plan.managers?.includes(device) ? [device] : [] });
/** Opening a manage link: the key is spent (it works once) and the device is in. Null for a wrong or used key. */
export const spendManageKey = (plan: Managed, hash: string, device: string) =>
  plan.manageHashes?.includes(hash) ? { manageHashes: plan.manageHashes.filter((h) => h !== hash), managers: newest(plan.managers, device, MAX_MANAGERS) } : null;

/** An event stop of an evening is on at its own time: from the event's start to its end, never a time the client made up. */
export const duringEvent = (at: number, event: { startsAt: number; endsAt?: number | null }) => at >= event.startsAt && at <= endOf(event);

// --- The life of a plan (Pläne tab): collected → voting → fixed → over. Pure, shared by server and client. ---
// Not the event's end (`endOf`): a plan, list or round stays "on" this long after its start, so a long night still counts.
const OVER_AFTER_MS = 6 * HOUR;
/** An evening is over 6 h after it started: the same cut as lists and rounds. */
export const isOver = (startsAt: number, now: number) => startsAt < now - OVER_AFTER_MS;
/**
 * When a saved event is over: 6 h after its start like an evening, or at its own end when that is later. An exhibition
 * that opened last week and runs until next month is still on, so a list keeps it (convex/lists.ts).
 */
export const overAt = (e: { startsAt: number; endsAt?: number | null }) => Math.max(e.startsAt + OVER_AFTER_MS, endOf(e));
export const isOverEvent = (e: { startsAt: number; endsAt?: number | null }, now: number) => overAt(e) < now;

// --- "Wann?": a place has no time of its own, so a plan with a place carries the evening (`plans.at`). ---
/** Today 20:00 in the city, or the next full hour once that has passed. */
export function defaultAt(now: number, tz: string) {
  const w = wallClock(now, tz);
  const evening = fromWallClock(w.y, w.m, w.d, 20, tz);
  return evening > now ? evening : fromWallClock(w.y, w.m, w.d, w.h + 1, tz);
}
/** The calendar day `day` days from today, at this wall-clock time in the city. */
export function atOn(now: number, tz: string, day: number, h: number, min = 0) {
  const w = wallClock(now, tz);
  return fromWallClock(w.y, w.m, w.d + day, h, tz, min);
}
/** How many calendar days from today `at` is, in the city (0 = today). */
export function daysAhead(at: number, now: number, tz: string) {
  const [a, n] = [wallClock(at, tz), wallClock(now, tz)];
  return Math.round((Date.UTC(a.y, a.m - 1, a.d) - Date.UTC(n.y, n.m - 1, n.d)) / DAY);
}
/** A time a plan can be made for: its evening is not over, and it is at most 90 days ahead. */
export const saneAt = (at: number, now: number) => Number.isFinite(at) && !isOver(at, now) && at < now + 90 * DAY;
/** A plan and its votes go this long after its evening (`plans.endsAt`), not after it was made: GDPR minimisation. */
export const PLAN_KEEP_MS = 90 * DAY;

type Option = { _id: string; startsAt: number; votes: number; cancelled?: boolean };

/** The option in front: most votes, a tie goes to the one that starts first. A cancelled one never leads. */
export function leading<T extends Option>(options: readonly T[]): T | null {
  return [...options].filter((o) => !o.cancelled).sort((a, b) => b.votes - a.votes || a.startsAt - b.startsAt)[0] ?? null;
}

/** The options sharing the most votes, once there is at least one: two or more is a tie (the coin, SHARING.md "Fixing a plan"). A cancelled one never leads. */
export function tied<T extends Option>(options: readonly T[]): T[] {
  const lead = leading(options.filter((o) => o.votes > 0));
  return lead ? options.filter((o) => !o.cancelled && o.votes === lead.votes) : [];
}

type Tier = { minGroupSize: number; perk: string };

/**
 * Where a group stands on a deal's tiers (ascending): the best tier it has (`reached`), the one after (`next`) and how
 * many are still missing for that (`missing`, 0 once there is no next). Docs: SHARING.md "Deal progress".
 */
export function ladder<T extends Tier>(tiers: readonly T[], people: number) {
  const reached = tiers.filter((tier) => tier.minGroupSize <= people).at(-1) ?? null;
  const next = tiers.find((tier) => tier.minGroupSize > people) ?? null;
  return { reached, next, missing: next ? next.minGroupSize - people : 0 };
}

/**
 * The planner's push after a first vote, when the deal is the news: an option this vote took onto a tier, else one it
 * left one person short. Null: nothing to say about deals ("Vorn: …" then). German only, like every push.
 */
export function dealNews(options: readonly { _id: string; title: string; votes: number; cancelled?: boolean; deal: { tiers: readonly Tier[] } | null }[], picks: readonly string[], lang: 'de' | 'en' = 'de') {
  const en = lang === 'en';
  const mine = options.filter((o) => picks.includes(o._id) && !o.cancelled && o.deal);
  const hit = mine.find((o) => o.deal!.tiers.some((tier) => tier.minGroupSize === o.votes));
  // The perk is the venue's own wording: it stays as written.
  const perk = hit && ladder(hit.deal!.tiers, hit.votes).reached!.perk;
  if (hit) return en ? `You are ${hit.votes} at ${hit.title}. In: ${perk}` : `Ihr seid ${hit.votes} bei ${hit.title}. Drin: ${perk}`;
  const close = mine.map((o) => ({ o, l: ladder(o.deal!.tiers, o.votes) })).find(({ l }) => l.missing === 1);
  return close ? (en ? `${close.o.title}: 1 more, then ${close.l.next!.perk}` : `${close.o.title}: noch 1, dann ${close.l.next!.perk}`) : null;
}

export type PlanState = 'voting' | 'fixed' | 'over';

/**
 * Where a plan stands. A fixed plan is over with its winner; an open one once none of its options is still ahead.
 * A plan that asks about one whole evening (`evening`, its one option) counts from that evening's last stop.
 */
export function planState(
  plan: { status: 'open' | 'locked'; winnerId: string | null; options: readonly Option[]; evening?: { stops: readonly { at: number }[] } | null },
  now: number,
): PlanState {
  const last = plan.evening?.stops.at(-1)?.at;
  const ahead = (o: Option) => !isOver(last ?? o.startsAt, now);
  if (plan.status === 'locked') {
    const winner = plan.options.find((o) => o._id === plan.winnerId);
    return winner && ahead(winner) ? 'fixed' : 'over';
  }
  return plan.options.some((o) => !o.cancelled && ahead(o)) ? 'voting' : 'over';
}

/**
 * How far the yes-sayers of an evening are from its deal: `size` people are needed for the first tier and `count` are
 * still missing. Null once a tier is reached (the ladder's own lines say that) or without a deal.
 */
export function shortOf(tiers: readonly Tier[] | undefined, people: number) {
  const step = tiers && ladder(tiers, people);
  return step && !step.reached && step.next ? { size: step.next.minGroupSize, count: step.missing } : null;
}

/** "Als Nächstes": of the fixed things, the one that starts first and is neither cancelled nor over. */
export function nextUp<T extends { startsAt: number; cancelled?: boolean }>(things: readonly T[], now: number): T | null {
  return [...things].filter((x) => !x.cancelled && !isOver(x.startsAt, now)).sort((a, b) => a.startsAt - b.startsAt)[0] ?? null;
}

/** Same night out: a night ends at 06:00 the next morning (as in `feedWindow`), so 01:00 still belongs to yesterday's evening. */
export const isTonight = (startsAt: number, now: number, tz: string) => sameNight(startsAt, now, tz);

/** Whole minutes until the start; 0 once it has begun. */
export const minutesUntil = (startsAt: number, now: number) => Math.max(0, Math.ceil((startsAt - now) / MIN));
