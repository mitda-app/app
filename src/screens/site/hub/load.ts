// What the web server reads for a hub page (docs/tech/SEO.md "Hub pages"): the feed's own public queries, once per region.
import type { Metadata } from 'expo-server';

import { api } from '@convex/_generated/api';
import { nightDay, wallClock } from '@convex/lib/time';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { appMeta, ogImage, pageMeta, quick } from '@/utils/seo';

import { hubOf, hubPath, hubPaths, isTopic, type Hub, type Raw } from './core';

const WAIT = 4000; // ms: a page about tonight is worth the wait, and an empty one would be a lie
const WET = ['rain', 'sleet', 'snow', 'hail', 'thunder'];

async function read(where: string, now: number): Promise<Raw | null> {
  const cities = await quick(api.cities.list, {}, WAIT);
  if (!cities) throw new Error('hub: no regions');
  const city = cities.find((c) => c.slug === where || c.towns.some((x) => x.slug === where));
  if (!city) return null;
  const a = { citySlug: city.slug, now };
  // Saturday as the feed counts days; on Sunday it is over.
  const ahead = 6 - wallClock(nightDay(0, now, city.timezone), city.timezone).weekday;
  const saturday = ahead < 0 ? null : ahead === 0 ? 'tonight' : ahead === 1 ? 'tomorrow' : (`day${ahead}` as 'day2');
  const [week, soon, places, today, tomorrow, tonight, sat] = await Promise.all([
    quick(api.feed.list, { ...a, range: 'week', long: true }, WAIT),
    quick(api.feed.soon, a, WAIT),
    // shortcut: PAGE_MAX of feed.placePage; past 300 published Places in a region a town's count comes out too low, then page through them.
    quick(api.feed.placePage, { ...a, limit: 300 }, WAIT),
    quick(api.cinema.programme, { ...a, offset: 0 }, WAIT),
    quick(api.cinema.programme, { ...a, offset: 1 }, WAIT),
    quick(api.weather.day, { ...a, range: 'tonight' }, WAIT),
    saturday && quick(api.weather.day, { ...a, range: saturday }, WAIT),
  ]);
  // Not "nothing is on": we don't know. An error (5xx) makes a search engine come back, an empty page makes it forget us.
  if (!week || !places) throw new Error('hub: no programme');
  const wet = (w: typeof tonight) => !!w?.sky && WET.includes(w.sky);
  return { city, week, soon: soon ?? [], places: places.rows, films: [today, tomorrow], rain: { today: wet(tonight), saturday: wet(sat) } };
}

// The page, its metadata and the sitemap ask for the same region at the same time: one read for all, for 2 minutes.
const reads = new Map<string, { now: number; raw: Promise<Raw | null> }>();
function rawOf(where: string) {
  const now = queryClock();
  const known = reads.get(where);
  if (known?.now === now) return known.raw;
  const raw = read(where, now);
  if (reads.size > 50) reads.clear(); // made-up addresses must not pile up
  reads.set(where, { now, raw });
  raw.catch(() => reads.delete(where)); // a failure is not kept
  return raw;
}

/** The page's facts, or null for an address that is none. */
export async function loadHub(where: string, topic?: string): Promise<Hub | null> {
  if (topic !== undefined && !isTopic(topic)) return null;
  const raw = await rawOf(where);
  return raw && hubOf(raw, where, topic ?? 'all', Date.now());
}

export async function hubMeta(where: string, topic: string | undefined, request: { url: string } | undefined): Promise<Metadata> {
  const hub = await loadHub(where, topic);
  if (!hub) return appMeta(t('site.lost.missing.title'));
  const words = { where: hub.where.name };
  const key = `hub.meta.${hub.page === 'open-late' ? 'openLate' : hub.page}`;
  return pageMeta({ path: hubPath(where, hub.page), title: `${t(`${key}.title`, words)} · mitda`, description: t(`${key}.body`, words), image: ogImage('s', '/hello'), index: hub.index, request });
}

/** A region's hub pages for the sitemap. Throws when the backend is silent. */
export async function hubEntries(region: string) {
  const raw = await rawOf(region);
  return raw ? hubPaths(raw, Date.now()).map((path) => ({ path, at: Date.now() })) : [];
}
