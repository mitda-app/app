// Load test: N simulated guests on a Convex backend, each with its own WebSocket and its own IP (X-Forwarded-For).
// A guest opens Entdecken (feed.list + feed.placePage, live), opens a few events, and either makes a plan (planner) or
// votes on someone's plan via POST /vote, then stays subscribed to that plan while the others vote.
// Run: node scripts/load-test.mjs [--users 200] [--ramp 60] [--dwell 60] [--planners 0.25] [--exact-now] [--one-ip]
//   --exact-now   guests send the exact clock as `now`, like app builds before 1.1.1 (the app rounds it: src/utils/clock.ts)
//   --one-ip      all guests share one IP, like a festival Wi-Fi: they count per device, the IP cap must not bite
// Target: http://127.0.0.1:3210 (+ :3211 for HTTP actions), a local backend from docs/tech/LOAD_TESTING.md.
// Never production: it writes plans and votes. Another backend only with --url <cloud> --site <site> --remote.
import { ConvexClient } from 'convex/browser';
import { anyApi } from 'convex/server';
import { randomBytes } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';

const argv = process.argv.slice(2);
const opt = (name, fallback) => (argv.includes(`--${name}`) ? argv[argv.indexOf(`--${name}`) + 1] : fallback);
const flag = (name) => argv.includes(`--${name}`);
const USERS = Number(opt('users', 200));
const RAMP = Number(opt('ramp', 60)) * 1000;
const DWELL = Number(opt('dwell', 60)) * 1000;
const PLANNERS = Number(opt('planners', 0.25));
const URL_ = opt('url', 'http://127.0.0.1:3210');
const SITE = opt('site', 'http://127.0.0.1:3211');
const CITY = opt('city', 'chemnitz');
const local = (u) => /^https?:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(u);
if (!(local(URL_) && local(SITE)) && !flag('remote')) {
  console.error(`Refusing ${URL_}: not local. This writes plans and votes; pass --remote only for a test backend.`);
  process.exit(1);
}

const api = anyApi;
const stats = new Map(); // op → ms[]
const errors = new Map(); // "op: message" → count
const record = (op, ms) => (stats.get(op) ?? stats.set(op, []).get(op)).push(ms);
const fail = (op, e) => {
  const key = `${op}: ${String(e?.data ?? e?.message ?? e).slice(0, 80)}`;
  errors.set(key, (errors.get(key) ?? 0) + 1);
};
async function timed(op, fn) {
  const t = performance.now();
  try {
    const result = await fn();
    record(op, performance.now() - t);
    return result;
  } catch (e) {
    fail(op, e);
    return undefined;
  }
}
const token = () => randomBytes(16).toString('base64url');
const RUN = Math.floor(Math.random() * 200) + 20; // fresh IPs per run: the rate limits remember the last one
const ipOf = (i) => (flag('one-ip') ? '10.0.0.1' : `10.${RUN}.${(i >> 8) & 255}.${i & 255}`);
const pick = (xs) => xs[Math.floor(Math.random() * xs.length)];
const STEP = 2 * 60_000; // src/utils/clock.ts CLOCK_STEP

/** First answer of a live query, timed; the subscription stays open until `stop`. */
function subscribe(client, op, ref, args, onEach) {
  return new Promise((resolve) => {
    const t = performance.now();
    let first = true;
    const stop = client.onUpdate(
      ref,
      args,
      (value) => {
        if (first) record(op, performance.now() - t);
        else record(`${op} (update)`, 0);
        onEach?.(value);
        if (first) {
          first = false;
          resolve({ value, stop });
        }
      },
      (e) => {
        fail(op, e);
        if (first) {
          first = false;
          resolve({ value: undefined, stop });
        }
      },
    );
  });
}

const plans = []; // share tokens made so far, for the voters
let live = 0;
let reconnects = 0; // the backend closing sockets under load (TooManyConcurrentRequests): the client hides it
let dropped = 0;
let peak = 0;

async function guest(i) {
  const ip = ipOf(i);
  class Ws extends WebSocket {
    constructor(url, protocols) {
      super(url, { protocols, headers: { 'X-Forwarded-For': ip } });
    }
  }
  const client = new ConvexClient(URL_, { webSocketConstructor: Ws, unsavedChangesWarning: false, logger: false });
  const stops = [];
  live++;
  peak = Math.max(peak, live);
  try {
    const now = flag('exact-now') ? Date.now() : Math.floor(Date.now() / STEP) * STEP;
    const [feed, placesRes] = await Promise.all([
      subscribe(client, 'feed.list', api.feed.list, { citySlug: CITY, range: 'tonight', now }),
      subscribe(client, 'feed.placePage', api.feed.placePage, { citySlug: CITY, now, limit: 30 }),
    ]);
    stops.push(feed.stop, placesRes.stop);
    // The day strip: most people look at another day too.
    const week = await subscribe(client, 'feed.list', api.feed.list, { citySlug: CITY, range: 'week', now });
    stops.push(week.stop);
    const events = week.value ?? [];
    if (events.length === 0) return fail('setup', 'no events: seed the backend');
    for (let n = 1 + Math.floor(Math.random() * 3); n > 0; n--) {
      await sleep(500 + Math.random() * 2000); // reading the card
      const e = pick(events);
      const r = await subscribe(client, 'events.get', api.events.get, { id: e.id ?? e._id });
      stops.push(r.stop);
    }
    const device = token();
    let share;
    if (Math.random() < PLANNERS || plans.length === 0) {
      const ids = [...new Set(Array.from({ length: 3 }, () => pick(events)).map((e) => e.id ?? e._id))];
      if (ids.length < 2) ids.push(...events.slice(0, 2).map((e) => e.id ?? e._id));
      share = await timed('plans.create', () => client.mutation(api.plans.create, { eventIds: [...new Set(ids)].slice(0, 5), guestToken: device }));
      if (share) plans.push(share);
    } else {
      share = pick(plans.slice(-20)); // the plans going round the group chats right now
    }
    if (!share) return;
    const plan = await subscribe(client, 'plans.get', api.plans.get, { token: share, guestToken: device });
    stops.push(plan.stop);
    const options = plan.value?.options ?? [];
    if (options.length > 0) {
      await sleep(1000 + Math.random() * 3000);
      const picks = options.filter(() => Math.random() < 0.6).map((o) => o.id ?? o._id);
      await timed('POST /vote', async () => {
        const res = await fetch(`${SITE}/vote`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
          body: JSON.stringify({ token: share, guestToken: device, displayName: `Gast ${i}`, eventIds: picks.length ? picks : [options[0].id ?? options[0]._id] }),
        });
        if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? `HTTP ${res.status}`);
      });
    }
    await sleep(DWELL * (0.5 + Math.random())); // keeps the app open while the group votes
  } catch (e) {
    fail('guest', e);
  } finally {
    const { connectionCount } = client.connectionState();
    if (connectionCount > 1) {
      reconnects += connectionCount - 1;
      dropped++;
    }
    stops.forEach((s) => s());
    await client.close();
    live--;
  }
}

const pct = (xs, p) => xs[Math.min(xs.length - 1, Math.floor((p / 100) * xs.length))];
function report(seconds) {
  console.log(`\n${USERS} guests, ramp ${RAMP / 1000}s, dwell ~${DWELL / 1000}s, ${seconds.toFixed(0)}s total, peak ${peak} connected${flag('exact-now') ? ', exact now' : ''}${flag('one-ip') ? ', one IP' : ''}\n`);
  const rows = [...stats].map(([op, xs]) => {
    const s = xs.sort((a, b) => a - b);
    return op.endsWith('(update)')
      ? { op, n: s.length, p50: '', p95: '', p99: '', max: '' }
      : { op, n: s.length, p50: Math.round(pct(s, 50)), p95: Math.round(pct(s, 95)), p99: Math.round(pct(s, 99)), max: Math.round(s.at(-1)) };
  });
  console.table(rows);
  if (reconnects) console.log(`Sockets dropped and reconnected: ${reconnects} times, for ${dropped} of ${USERS} guests.`);
  if (errors.size) console.table([...errors].map(([error, n]) => ({ error, n })));
  else if (!reconnects) console.log('No errors.');
}

// shortcut: one Node process tops out at a few thousand sockets; past that run it on several machines.
const start = performance.now();
const all = [];
for (let i = 0; i < USERS; i++) {
  all.push(guest(i + 1));
  await sleep(RAMP / USERS);
}
const ticker = setInterval(() => process.stdout.write(`\r${live} connected, ${plans.length} plans `), 1000);
await Promise.all(all);
clearInterval(ticker);
report((performance.now() - start) / 1000);
process.exit(errors.size || reconnects ? 1 : 0);
