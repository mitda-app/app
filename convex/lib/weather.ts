// Weather-aware ranking (docs/tech/WEATHER.md). Pure: rows come from the weatherForecast table.
import { fromWallClock, wallClock } from './time.ts';

export type WeatherClass = 'bad' | 'cold' | 'good' | 'neutral';
export type Setting = 'indoor' | 'outdoor' | 'mixed';
/** The card badge: "Regen erwartet" / "Perfektes Wetter" / "Kalt draußen". */
export type WeatherBadge = 'rain' | 'sun' | 'cold' | null;
export type ForecastRow = { hour: number; temp: number; precipProbability: number | null; gust: number | null; alert: boolean; fetchedAt: number };

const HOUR = 3_600_000;
const STALE_AFTER = 6 * HOUR;
/** An event without an end is assumed to last this long. */
export const DEFAULT_EVENT_MS = 3 * HOUR;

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
  if (w.h < 6) return [now, now + DEFAULT_EVENT_MS];
  return [Math.max(now, fromWallClock(w.y, w.m, w.d, 18, tz)), fromWallClock(w.y, w.m, w.d + 1, 0, tz)];
}
