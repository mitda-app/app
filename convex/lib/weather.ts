// Weather-aware ranking (docs/tech/WEATHER.md). Pure: rows come from the weatherForecast table.
import { feedWindow, fromWallClock, HOUR, NIGHT_CUT_H, nightOffset, wallClock, type FeedRange } from './time.ts';

export type WeatherClass = 'bad' | 'cold' | 'good' | 'neutral';
export type Setting = 'indoor' | 'outdoor' | 'mixed';
/** The card badge: "Regen erwartet" / "Perfektes Wetter" / "Kalt draußen". */
export type WeatherBadge = 'rain' | 'sun' | 'cold' | null;
export type ForecastRow = { hour: number; temp: number; precipProbability: number | null; gust: number | null; alert: boolean; fetchedAt: number };

/** How far ahead the forecast reaches: a day further out has no weather. */
export const FORECAST_MS = 72 * HOUR;
const STALE_AFTER = 6 * HOUR;
/** An unchanged stored hour is rewritten only after this, so it never goes stale while syncs succeed. */
const REWRITE_AFTER = STALE_AFTER / 2;

type Stored = ForecastRow & { condition: string | null; icon?: string | null };
/**
 * What the hourly sync writes: new hours, changed hours, unchanged hours fetched long ago; hours no longer in the
 * forecast go. Unchanged rows stay untouched, so the queries reading them keep their cache.
 */
export function forecastWrites<T extends Stored>(old: T[], rows: Omit<Stored, 'fetchedAt'>[], fetchedAt: number) {
  const byHour = new Map(old.map((r) => [r.hour, r]));
  const same = (a: Omit<Stored, 'fetchedAt'>, b: Stored) =>
    a.temp === b.temp && a.precipProbability === b.precipProbability && a.gust === b.gust && a.condition === b.condition && (a.icon ?? null) === (b.icon ?? null) && a.alert === b.alert;
  const write = rows.filter((r) => {
    const o = byHour.get(r.hour);
    return !o || !same(r, o) || o.fetchedAt < fetchedAt - REWRITE_AFTER;
  });
  const hours = new Set(rows.map((r) => r.hour));
  return { write: write.map((r) => ({ row: { ...r, fetchedAt }, old: byHour.get(r.hour) })), drop: old.filter((r) => !hours.has(r.hour)) };
}

/** Class for [from, to). null = no usable data (missing or older than 6 h): skip every adjustment and badge. */
export function classify(rows: ForecastRow[], from: number, to: number, now: number): WeatherClass | null {
  const hours = rows.filter((r) => r.hour + HOUR > from && r.hour < to);
  if (hours.length === 0 || Math.max(...hours.map((r) => r.fetchedAt)) < now - STALE_AFTER) return null;
  const maxPrecip = Math.max(...hours.map((r) => r.precipProbability ?? 0));
  const maxGust = Math.max(...hours.map((r) => r.gust ?? 0));
  const maxTemp = Math.max(...hours.map((r) => r.temp));
  if (maxPrecip >= 60 || maxGust >= 60 || hours.some((r) => r.alert)) return 'bad';
  if (maxTemp < 5) return 'cold';
  if (maxPrecip < 20 && Math.min(...hours.map((r) => r.temp)) >= 18) return 'good';
  return 'neutral';
}

const FACTOR: Record<WeatherClass, Record<Setting, number>> = {
  bad: { outdoor: 0.3, indoor: 1.3, mixed: 1 },
  cold: { outdoor: 0.6, indoor: 1.1, mixed: 1 },
  good: { outdoor: 1.3, indoor: 1, mixed: 1.1 },
  neutral: { outdoor: 1, indoor: 1, mixed: 1 },
};

/** Multiplier on a ranking score: it reorders, it never hides. */
export const weatherFactor = (c: WeatherClass | null, s: Setting) => (c ? FACTOR[c][s] : 1);

export const weatherBadge = (c: WeatherClass | null, s: Setting): WeatherBadge =>
  s !== 'outdoor' ? null : c === 'bad' ? 'rain' : c === 'good' ? 'sun' : c === 'cold' ? 'cold' : null;

/** Mean temperature (°C, rounded) of the forecast hours in [from, to); null without rows. */
export function meanTemp(rows: ForecastRow[], from: number, to: number) {
  const hours = rows.filter((r) => r.hour + HOUR > from && r.hour < to);
  return hours.length ? Math.round(hours.reduce((s, r) => s + r.temp, 0) / hours.length) : null;
}

/** "Tonight" for places: 18:00–24:00 city time, or the next 3 h when it is already later. */
export function tonightWindow(now: number, tz: string): [number, number] {
  const w = wallClock(now, tz);
  if (w.h < NIGHT_CUT_H) return [now, now + 3 * HOUR];
  return [Math.max(now, fromWallClock(w.y, w.m, w.d, 18, tz)), fromWallClock(w.y, w.m, w.d + 1, 0, tz)];
}

/**
 * The weather window of a day of the strip: tonight's, the evening (18–24) of a single day further out, and none for a
 * range of several days (one value for a whole weekend would be made up).
 */
export function dayWindow(range: FeedRange, now: number, tz: string): [number, number] | null {
  const n = nightOffset(range);
  if (n === null) return null;
  if (n === 0) return tonightWindow(now, tz);
  const w = wallClock(feedWindow(range, now, tz)[0], tz);
  return [fromWallClock(w.y, w.m, w.d, 18, tz), fromWallClock(w.y, w.m, w.d + 1, 0, tz)];
}

/** The sky in one word, mildest first. */
export const SKIES = ['clear', 'partly', 'cloudy', 'fog', 'wind', 'rain', 'sleet', 'snow', 'hail', 'thunder'] as const;
export type Sky = (typeof SKIES)[number];
const WET = SKIES.indexOf('wind'); // from here on it is weather to stay in for
/** Bright Sky's `icon` of an hour ("partly-cloudy-night", "thunderstorm") as a sky. */
const skyOfIcon = (icon: string | null | undefined): Sky | null => {
  const word = icon?.replace(/-(day|night)$/, '').replace('partly-cloudy', 'partly').replace('thunderstorm', 'thunder');
  return SKIES.includes(word as Sky) ? (word as Sky) : null;
};

/**
 * The one word beside the temperature for [from, to): what most of its hours look like (a tie goes to the rougher one).
 * In `bad` weather the roughest hour speaks, so the word never contradicts "stay in". Null without icons.
 */
export function skyOf(rows: (ForecastRow & { icon?: string | null })[], from: number, to: number, kind: WeatherClass | null): Sky | null {
  const count = new Map<number, number>();
  for (const r of rows) {
    const sky = r.hour + HOUR > from && r.hour < to ? skyOfIcon(r.icon) : null;
    if (sky) count.set(SKIES.indexOf(sky), (count.get(SKIES.indexOf(sky)) ?? 0) + 1);
  }
  if (count.size === 0) return null;
  const rough = Math.max(...count.keys());
  if (kind === 'bad' && rough >= WET) return SKIES[rough];
  return SKIES[[...count].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0]];
}
