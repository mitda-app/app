import { v } from 'convex/values';

import { internal } from './_generated/api';
import type { Id } from './_generated/dataModel';
import { internalAction, internalMutation, internalQuery, query, type QueryCtx } from './_generated/server';
import { cityBySlug } from './lib/city';
import { HOUR } from './lib/time';
import { classify, forecastWrites, meanTemp, tonightWindow } from './lib/weather';
import schema from './schema';

// Bright Sky: free JSON API over DWD open data, no key (docs/tech/WEATHER.md). Attribution: "Deutscher Wetterdienst".
const API = 'https://api.brightsky.dev';
const HOURS = 72;

type BrightSkyHour = { timestamp: string; temperature: number | null; precipitation_probability: number | null; wind_gust_speed: number | null; condition: string | null };
type BrightSkyAlert = { onset: string; expires: string | null; severity: string };

// The table's fields minus the ones store() sets itself.
const { cityId: _city, fetchedAt: _at, ...rowFields } = schema.tables.weatherForecast.validator.fields;
const rowValidator = v.object(rowFields);

/** Hourly job: next 72 h per city into weatherForecast. A failed fetch keeps the old rows; they go stale after 6 h. */
export const sync = internalAction({
  args: {},
  handler: async (ctx) => {
    const cities = await ctx.runQuery(internal.weather.cities, {});
    for (const city of cities) {
      try {
        const now = Date.now();
        const at = `lat=${city.lat}&lon=${city.lng}`;
        const get = async <T>(path: string): Promise<T> => {
          const res = await fetch(`${API}${path}`, { signal: AbortSignal.timeout(10_000) });
          if (!res.ok) throw new Error(`Bright Sky ${res.status}`);
          return res.json() as Promise<T>;
        };
        const range = `date=${new Date(now).toISOString()}&last_date=${new Date(now + HOURS * HOUR).toISOString()}`;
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
              alert: warn.some((a) => Date.parse(a.onset) < hour + HOUR && (!a.expires || Date.parse(a.expires) > hour)),
            };
          });
        if (rows.length > 0) await ctx.runMutation(internal.weather.store, { cityId: city._id, rows, fetchedAt: now });
      } catch (e) {
        console.warn(`weather sync failed for ${city.slug}`, e);
      }
    }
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

/** Tonight's weather for the feed's weather line and "Regenplan": class and mean °C, null without fresh data. */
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
