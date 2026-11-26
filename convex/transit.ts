import { v } from 'convex/values';

import { action } from './_generated/server';
import { env } from './lib/env';
import { inArea, pickHome, planUrl, type HomeAnswer, type Itinerary } from './lib/transit';

// "Wie komm ich heim?" (docs/tech/TRANSIT.md): thin proxy to our self-hosted MOTIS (TRANSIT_URL).
// Nothing is stored and the home location is never logged: the device keeps the home stop and its answers.
// shortcut: no rate limit (actions see no IP); add one keyed by user/device if the planner gets hammered.

// The timetable only covers Saxony, so its local time is Berlin time.
const TZ = 'Europe/Berlin';
const TIMEOUT_MS = 3_000; // slower than this: hide the line, show only the VMS/DB link
const latLng = v.object({ lat: v.number(), lng: v.number() });

async function motis<T>(path: string): Promise<T | null> {
  if (!env.TRANSIT_URL) return null;
  try {
    const res = await fetch(`${env.TRANSIT_URL.replace(/\/$/, '')}${path}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) {
      console.warn(`transit ${res.status}`);
      return null;
    }
    return (await res.json()) as T;
  } catch (e) {
    // Message and cause name the host and the reason (DNS, refused, timeout); the URL with the home stop is never logged.
    const err = e as Error & { cause?: { code?: string; message?: string } };
    console.warn('transit unreachable', err.name, err.message, err.cause?.code ?? err.cause?.message ?? '');
    return null;
  }
}

/** Last connection from a venue to the home stop, leaving no earlier than `after` (the event's end, or now). */
export const home = action({
  args: { from: latLng, home: latLng, after: v.number() },
  handler: async (_ctx, { from, home, after }): Promise<HomeAnswer> => {
    const now = Date.now();
    if (!inArea(from) || !inArea(home) || !Number.isFinite(after)) return { kind: 'unknown' };
    const start = Math.max(after, now - 5 * 60_000);
    if (start > now + 400 * 86_400_000) return { kind: 'unknown' };
    const url = planUrl('', from, home, start, TZ);
    const res = await motis<{ itineraries: Itinerary[] }>(url);
    return res ? pickHome(res.itineraries, start, TZ) : { kind: 'unknown' };
  },
});

/** Stop search for the home-stop picker. Returns name and position only, never MOTIS ids (they change per import). */
export const stops = action({
  args: { text: v.string() },
  handler: async (_ctx, { text }) => {
    const q = text.trim();
    if (q.length < 2 || q.length > 60) return [];
    const res = await motis<{ name: string; type: string; lat: number; lon: number }[]>(
      `/api/v1/geocode?${new URLSearchParams({ text: q, type: 'STOP', language: 'de' })}`,
    );
    return (res ?? [])
      .filter((s) => s.type === 'STOP' && inArea({ lat: s.lat, lng: s.lon }))
      .slice(0, 8)
      .map((s) => ({ name: s.name, lat: s.lat, lng: s.lon }));
  },
});
