/**
 * The first day from `from` on (device-local, like the deal form's dates) whose ISO weekday (1 = Mon … 7 = Sun) is one
 * of `weekdays`: when a joined round begins. `from` itself when no weekday is given.
 */
export function firstNight(from: number, weekdays: readonly number[]) {
  for (let i = 0; i < 7; i++) {
    const day = new Date(from);
    day.setDate(day.getDate() + i); // by the calendar, so a clock change does not shift the day
    if (weekdays.includes(day.getDay() || 7)) return day.getTime();
  }
  return from;
}
