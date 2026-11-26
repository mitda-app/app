const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

/** "vor 5 Min." as an i18n key under `manage.shell.ago` plus its count; null from a week on (show the date instead). Pure. */
export function ago(then: number, now: number): { key: 'now' | 'minutes' | 'hours' | 'yesterday' | 'days'; count: number } | null {
  const d = Math.max(0, now - then); // a clock that runs behind the server must not show the future
  if (d < MIN) return { key: 'now', count: 0 };
  if (d < HOUR) return { key: 'minutes', count: Math.floor(d / MIN) };
  if (d < DAY) return { key: 'hours', count: Math.floor(d / HOUR) };
  if (d < 2 * DAY) return { key: 'yesterday', count: 1 };
  if (d < 7 * DAY) return { key: 'days', count: Math.floor(d / DAY) };
  return null;
}
