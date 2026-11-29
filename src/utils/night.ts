import { CITY_TZ, nightOf } from '@convex/lib/time';
import { weekdayName } from '@/utils/format';

/** The weekday of the night `ms` belongs to ("Samstag" for Sat → Sun 01:30: a night runs to 06:00), in the city. */
export const nightWeekday = (ms: number) => weekdayName(new Date(`${nightOf(ms, CITY_TZ)}T12:00:00Z`).getUTCDay() || 7, 'long');
