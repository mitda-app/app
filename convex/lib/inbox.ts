// The admin inbox (docs/tech/ADMIN.md "Inbox"): urgency, claim keys, changed fields. Pure, except clearClaim (one table).
import type { MutationCtx } from '../_generated/server';
import { HOUR, MIN } from './time.ts';

export const LANES = ['report', 'message', 'request', 'review', 'look', 'mail'] as const;
export type Lane = (typeof LANES)[number];

/** An inbox card is held this long by the admin who opened it; the open card renews it. */
export const CLAIM_MS = 10 * MIN;
/** An event starting or a deal becoming valid this soon beats everything that can wait. */
export const SOON_MS = 48 * HOUR;

/** '<lane>:<id>'; awareness claims sit on a place or event that may also wait as an item, so theirs ends in ':awareness'; a Place's link page (kind 'page') in ':page' for the same reason. */
export const claimKey = (lane: Lane, id: string, kind?: string) => `${lane}:${id}${kind === 'awareness' ? ':awareness' : kind === 'page' ? ':page' : ''}`;
// 'find': what the sources ask and found, which the screen adds as a lane of its own (a claim on open; no row in `inbox.list`).
export const isClaimKey = (key: string) => key.length <= 80 && /^(report|message|request|review|look|mail|find):[A-Za-z0-9_-]+(:awareness|:page)?$/.test(key);

// Urgency = tier, then a score inside the tier (both higher first). Scores stay below TIER: timestamps are ~1.8e12.
const TIER = 1e13;

/**
 * How urgent an entry is; the inbox sorts by it, highest first.
 * Reports first. Then conversations the venue wrote last and requests whose sender asked for an answer, longest waiting
 * first. Then items whose event starts or deal becomes valid within 48 hours, soonest first. Then everything else,
 * oldest first. `look` (already live) comes last.
 * `due`: when the item matters (event start, deal valid from; a deal that is valid already: now). null = no date.
 */
export function urgency(e: { lane: Lane; waitingSince: number; nudged?: boolean; due?: number | null }, now: number) {
  const oldest = TIER - e.waitingSince;
  if (e.lane === 'report') return 5 * TIER + oldest;
  if (e.lane === 'message' || (e.lane === 'request' && e.nudged)) return 4 * TIER + oldest;
  if (e.lane === 'look') return oldest;
  if (e.due != null && e.due >= now && e.due - now <= SOON_MS) return 3 * TIER + (TIER - e.due);
  return 2 * TIER + oldest;
}

// The fields a venue form edits, as the venue reads them in "Wir haben vorher angepasst: …".
const FIELD_NAMES: Record<string, string> = {
  title: 'Titel',
  subtitle: 'Unterzeile',
  titleAlcoholFree: 'Titel',
  description: 'Beschreibung',
  placeId: 'Place',
  startsAt: 'Beginn',
  endsAt: 'Ende',
  startTime: 'Uhrzeit',
  durationMin: 'Dauer',
  freq: 'Rhythmus',
  weekday: 'Rhythmus',
  nth: 'Rhythmus',
  startsOn: 'Zeitraum',
  endsOn: 'Zeitraum',
  categories: 'Kategorien',
  setting: 'Drinnen/Draußen',
  isFree: 'Preis',
  priceMin: 'Preis',
  priceMax: 'Preis',
  ageMin: 'Alter',
  ageMax: 'Alter',
  ticketUrl: 'Ticket-Link',
  solo: 'Allein hingehen',
  program: 'Programm',
  imageUrl: 'Bild',
  imageId: 'Bild',
  imageHidden: 'Bild',
  validWeekdays: 'Tage',
  validFromTime: 'Uhrzeit',
  validToTime: 'Uhrzeit',
  validFromDate: 'Zeitraum',
  validToDate: 'Zeitraum',
  tiers: 'Staffel',
  rules: 'Regeln',
  finePrint: 'Kleingedrucktes',
  cap: 'Anzahl',
  perGuest: 'Pro Gast',
};

/** The names of the venue fields `next` changes against `old` (only keys `next` has), once each, in form order. */
export function changedFields(old: Record<string, unknown>, next: Record<string, unknown>) {
  const names = Object.keys(FIELD_NAMES)
    .filter((k) => k in next && JSON.stringify(old[k] ?? null) !== JSON.stringify(next[k] ?? null))
    .map((k) => FIELD_NAMES[k]);
  return [...new Set(names)];
}

/** A decision on an inbox entry: whoever had it open lets go. */
export async function clearClaim(ctx: MutationCtx, key: string) {
  const rows = await ctx.db
    .query('adminClaims')
    .withIndex('by_key', (q) => q.eq('key', key))
    .take(10);
  await Promise.all(rows.map((r) => ctx.db.delete(r._id)));
}
