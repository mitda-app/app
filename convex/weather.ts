import { v } from 'convex/values';

import { internal } from './_generated/api';
import type { Id } from './_generated/dataModel';
import { internalAction, internalMutation, internalQuery, query, type QueryCtx } from './_generated/server';
import { cityBySlug } from './lib/city';
import { HOUR } from './lib/time';
import { classify, dayWindow, FORECAST_MS, forecastWrites, meanTemp, skyOf, tonightWindow } from './lib/weather';
import schema from './schema';

/** A day of the strip (convex/lib/time.ts `FeedRange`). */
export const feedRange = v.union(
  v.literal('tonight'),
  v.literal('tomorrow'),
  v.literal('weekend'),
  v.literal('week'),
  // Single nights 2 … 6 days ahead (the day strip): convex/lib/time.ts.
  v.literal('day2'),
  v.literal('day3'),
  v.literal('day4'),
  v.literal('day5'),
  v.literal('day6'),
);

// Bright Sky: free JSON API over DWD open data, no key (docs/tech/WEATHER.md). Attribution: "Deutscher Wetterdienst".
const API = 'https://api.brightsky.dev';

type BrightSkyHour = { timestamp: string; temperature: number | null; precipitation_probability: number | null; wind_gust_speed: number | null; condition: string | null; icon?: string | null };
type BrightSkyAlert = { onset: string; expires: string | null; severity: string };

// The table's fields minus the ones store() sets itself.
const { cityId: _city, fetchedAt: _at, ...rowFields } = schema.tables.weatherForecast.validator.fields;
const rowValidator = v.object(rowFields);

/**
 * Hourly job: the next 72 h of every region, fetched for its city's centre, into weatherForecast. The regions run side
 * by side, so a slow or failing one never holds up the others. A failed fetch keeps the old rows; they go stale after 6 h.
 */
export const sync = internalAction({
  args: {},
  handler: async (ctx) => {
    const cities = await ctx.runQuery(internal.weather.cities, {});
    const one = async (city: (typeof cities)[number]) => {
      try {
        const now = Date.now();
        const at = `lat=${city.lat}&lon=${city.lng}`;
        const get = async <T>(path: string): Promise<T> => {
          const res = await fetch(`${API}${path}`, { signal: AbortSignal.timeout(10_000) });
          if (!res.ok) throw new Error(`Bright Sky ${res.status}`);
          return res.json() as Promise<T>;
        };
        const range = `date=${new Date(now).toISOString()}&last_date=${new Date(now + FORECAST_MS).toISOString()}`;
        const [{ weather }, { alerts }] = await Promise.all([
          get<{ weather: BrightSkyHour[] }>(`/weather?${at}&${range}`),
          // Minor warnings (frost, light wind) would turn every evening "bad": only moderate and up count.
          get<{ alerts: BrightSkyAlert[] }>(`/alerts?${at}`).catch(() => ({ alerts: [] })),
        ]);
        const warn = alerts.filter((a) => a.severity !== 'minor');
        const rows = weather
          .filter((h) => h.temperature != null)
          .map((h) => {
            const hour = Date.parse(h.timestamp);
            return {
              hour,
              temp: h.temperature!,
              precipProbability: h.precipitation_probability,
              gust: h.wind_gust_speed,
              condition: h.condition,
              icon: h.icon ?? null,
              alert: warn.some((a) => Date.parse(a.onset) < hour + HOUR && (!a.expires || Date.parse(a.expires) > hour)),
            };
          });
        if (rows.length > 0) await ctx.runMutation(internal.weather.store, { cityId: city._id, rows, fetchedAt: now });
      } catch (e) {
        console.warn(`weather sync failed for ${city.slug}`, e);
      }
    };
    await Promise.all(cities.map(one));
  },
});

export const cities = internalQuery({
  args: {},
  handler: (ctx) => ctx.db.query('cities').take(100), // shortcut: 100 cities, one sync action; split per city past that
});

export const store = internalMutation({
  args: { cityId: v.id('cities'), rows: v.array(rowValidator), fetchedAt: v.number() },
  handler: async (ctx, { cityId, rows, fetchedAt }) => {
    const { write, drop } = forecastWrites(await forecast(ctx, cityId), rows, fetchedAt);
    await Promise.all([
      ...drop.map((r) => ctx.db.delete(r._id)),
      ...write.map(({ row, old }) => (old ? ctx.db.patch(old._id, row) : ctx.db.insert('weatherForecast', { cityId, ...row }))),
    ]);
  },
});

/** All forecast rows of a city (72 per sync, plus a few past hours until the next one), for classifying in memory. */
export function forecast(ctx: QueryCtx, cityId: Id<'cities'>) {
  return ctx.db.query('weatherForecast').withIndex('by_city_hour', (q) => q.eq('cityId', cityId)).take(200);
}

/** Tonight's weather: class and mean °C, null without fresh data. Builds before 1.45 read it on every day; newer ones ask `day`. */
export const tonight = query({
  args: { citySlug: v.string(), now: v.number() },
  handler: async (ctx, { citySlug, now }) => {
    const city = await cityBySlug(ctx, citySlug);
    if (!city) return null;
    const [from, to] = tonightWindow(now, city.timezone);
    const rows = await forecast(ctx, city._id);
    const kind = classify(rows, from, to, now);
    const temp = meanTemp(rows, from, to);
    return kind && temp !== null ? { kind, temp } : null;
  },
});

/**
 * The weather of the day picked on the strip, for the feed's context row and the places' title: class, mean °C and the
 * sky in a word (null on rows from before it was stored). Null without a fresh forecast for that day (it reaches 72 h)
 * and for a range of several days.
 */
export const day = query({
  args: { citySlug: v.string(), range: feedRange, now: v.number() },
  handler: async (ctx, { citySlug, range, now }) => {
    const city = await cityBySlug(ctx, citySlug);
    const window = city && dayWindow(range, now, city.timezone);
    if (!window) return null;
    const rows = await forecast(ctx, city._id);
    const kind = classify(rows, ...window, now);
    const temp = meanTemp(rows, ...window);
    return kind && temp !== null ? { kind, temp, sky: skyOf(rows, ...window, kind) } : null;
  },
});
