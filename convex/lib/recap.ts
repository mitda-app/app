// The monthly recap on Mein Place "Heute" and the founding-partner rules (docs/PRODUCT.md §12.1, docs/tech/MANAGE.md "Free now, paid later").
// Pure, so it runs in node tests.

/** Demand numbers ("Pläne in Chemnitz diese Woche") show only from these counts: a small number would argue against us. */
export const DEMAND_MIN_PLANS = 50;
/** The site shows the founding partners and their count only from this many. */
export const PROOF_MIN_PARTNERS = 5;

type Row = { day: string; groupSize: number };

/** 'YYYY-MM' of a night key ('YYYY-MM-DD'), and the month before it. */
export const monthOf = (night: string) => night.slice(0, 7);
export function monthBefore(month: string) {
  const [y, m] = month.split('-').map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
}

/**
 * A month is fixed (convex/recap.ts `freeze`) from this day of the next one: every objection is in (lib/redeem.ts
 * DISPUTE_MS after its last night), and we had two days to answer.
 */
export const FREEZE_DAY = 10;
/** The months to fix by `tonight`, newest first: the last one that is due, and the one before in case the job stood still. */
export function dueMonths(tonight: string) {
  const before = monthBefore(monthOf(tonight));
  const last = Number(tonight.slice(8)) >= FREEZE_DAY ? before : monthBefore(before);
  return [last, monthBefore(last)];
}

/** Weekday of a night key, 1 = Mon … 7 = Sun (the night's own date, so Friday night after midnight is still Friday). */
export const weekdayOf = (night: string) => {
  const [y, m, d] = night.split('-').map(Number);
  return ((new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7) + 1;
};

/**
 * One month of activated redemptions, counted the way a fee would be: one group per activation.
 * `prev` compares with the same nights of the month before (1st up to today's day of the month), so a month
 * in progress is never measured against a whole one.
 */
export function summarize(rows: Row[], tonight: string) {
  const month = monthOf(tonight);
  const before = monthBefore(month);
  const dayOfMonth = tonight.slice(8);
  const cur = rows.filter((r) => monthOf(r.day) === month);
  const byWeekday = [0, 0, 0, 0, 0, 0, 0];
  for (const r of cur) byWeekday[weekdayOf(r.day) - 1]++;
  return {
    month,
    groups: cur.length,
    people: cur.reduce((n, r) => n + r.groupSize, 0),
    sizes: cur.map((r) => r.groupSize),
    weeknights: byWeekday[0] + byWeekday[1] + byWeekday[2] + byWeekday[3], // Mon–Thu: the nights deals are for
    byWeekday,
    prev: rows.filter((r) => monthOf(r.day) === before && r.day.slice(8) <= dayOfMonth).length,
  };
}

/**
 * Founding partner number: the venue's place in the order its city accepted venues (its organizer row is made on
 * acceptance). Only venues accepted before the fees were announced (`announcedAt`, unset = not yet) are founding
 * partners; the house account never is. null = not a founding partner.
 */
export function foundingNumber(
  me: { _id: string; _creationTime: number },
  all: { _id: string; _creationTime: number; isHouse?: boolean }[],
  announcedAt: number | null,
) {
  if (announcedAt !== null && me._creationTime >= announcedAt) return null;
  const order = all.filter((o) => !o.isHouse && (announcedAt === null || o._creationTime < announcedAt)).sort((a, b) => a._creationTime - b._creationTime);
  const i = order.findIndex((o) => o._id === me._id);
  return i < 0 ? null : i + 1;
}
