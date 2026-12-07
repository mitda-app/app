// The days a place's weekly opening hours say nothing certain about (docs/tech/DATA_MODEL.md#opening-hours): the public
// holidays, and the two evenings everybody keeps differently. Rule-based, pure: no table, no fetch.
// shortcut: Saxony's calendar for every region; give `cities` a state and pass it here with the first region elsewhere.

export const HOLIDAYS = [
  'newYear',
  'goodFriday',
  'easterMonday',
  'labourDay',
  'ascension',
  'whitMonday',
  'unityDay',
  'reformationDay',
  'repentanceDay',
  'christmasEve',
  'christmasDay',
  'boxingDay',
  'newYearsEve',
] as const;
export type Holiday = (typeof HOLIDAYS)[number];

// Heiligabend and Silvester are no public holidays, but no place keeps its usual hours then.
const FIXED: Record<string, Holiday> = {
  '1-1': 'newYear',
  '5-1': 'labourDay',
  '10-3': 'unityDay',
  '10-31': 'reformationDay',
  '12-24': 'christmasEve',
  '12-25': 'christmasDay',
  '12-26': 'boxingDay',
  '12-31': 'newYearsEve',
};

const DAY = 86_400_000;

/** Easter Sunday as UTC midnight (the anonymous Gregorian algorithm). */
export function easter(y: number) {
  const a = y % 19;
  const b = Math.floor(y / 100);
  const c = y % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const g = Math.floor((8 * b + 13) / 25);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 19 * l) / 433);
  const month = Math.floor((h + l - 7 * m + 90) / 25);
  return Date.UTC(y, month - 1, ((h + l - 7 * m + 33 * month + 19) % 32));
}

/** Buß- und Bettag: the Wednesday before 23 November, as UTC midnight. */
export function repentanceDay(y: number) {
  const nov22 = Date.UTC(y, 10, 22);
  return nov22 - ((new Date(nov22).getUTCDay() + 4) % 7) * DAY; // Wednesday = 3
}

const moving = new Map<number, Map<number, Holiday>>();
function movingOf(y: number) {
  let days = moving.get(y);
  if (!days) {
    const e = easter(y);
    days = new Map<number, Holiday>([
      [e - 2 * DAY, 'goodFriday'],
      [e + DAY, 'easterMonday'],
      [e + 39 * DAY, 'ascension'],
      [e + 50 * DAY, 'whitMonday'],
      [repentanceDay(y), 'repentanceDay'],
    ]);
    moving.set(y, days);
  }
  return days;
}

/** The holiday on a calendar date (month 1–12), or null. */
export const holidayOn = ({ y, m, d }: { y: number; m: number; d: number }): Holiday | null =>
  FIXED[`${m}-${d}`] ?? movingOf(y).get(Date.UTC(y, m - 1, d)) ?? null;
