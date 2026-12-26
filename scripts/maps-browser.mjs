// Google Maps in headless Chrome, as a small HTTP service the backend's finder calls (convex/finder.ts, source kind
// 'maps'; docs/tech/FINDS.md "Google Maps"). It only reads and reports what the page shows; every rule is the backend's.
// Runs in its own container (maps/Dockerfile) on the server's internal network, like the route planner: no public port.
//
//   GET /search?q=Bar&lat=50.83&lng=12.92   → { items: [{ key, name, lat, lng, lines }], complete, limited }   the result list;
//     complete: read to its end; limited: Google says it shows only part of it (to a guest it often does)
//   GET /place?q=Name, Adresse&name=…&lat=…&lng=…[&key=0x…:0x…]
//                                           → { place: { key, name, lat, lng, url, address, plus, website, phone, hours, category, closed } | null }
//     found by a search; from a result list the entry with that Maps id, else the one with that name nearest the pin.
//     null only when Maps shows no such place. A page that did not load, or that we cannot read, is an error: never "none".
//     (A place opened by its id alone has no pin in its address: hence always the search.)
//   GET /health                              → { ok, blockedUntil, served }
//   503 { error: 'blocked' } when Google shows its bot check, and for BLOCKED_MS after it without asking Google again;
//   500 { error } on anything else. Every request leaves one line in the log.
//
//   node scripts/maps-browser.mjs                     serves on PORT (default 8080)
//   node scripts/maps-browser.mjs --try "Brauclub, Neumarkt 2, Chemnitz"   one place, printed
//   node scripts/maps-browser.mjs --search Bar        one list, printed
//
// Env: CHROME (browser binary), MAPS_PROFILE (browser profile: keeps the consent answer), PORT.
import { rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

import { connect, launchChrome } from './lib/chrome.mjs';

const GAP_MS = [2000, 5000]; // between two requests, at random: one person clicking through, not a burst
const WAIT_MS = 15000;
const SCROLL_MS = 100_000; // Maps stops at 120 results anyway
const STALL_MS = 12_000; // a list that grows no more for this long is stuck: the next page took the server up to several seconds
const JOB_MS = 150_000; // one request altogether; the backend waits 3 min (convex/maps.ts `TIMEOUT_MS`)
const BLOCKED_MS = 6 * 3_600_000; // after a bot check Google is left alone this long
const RESTART_EVERY = 150; // requests per browser: Maps leaks memory in a tab that never closes
const LIST_MAX = 120; // where Maps ends every list
const HOME = { lat: 50.8323, lng: 12.9253 }; // only for --try / --search

/** The pin in a Maps address: the place's own (`!3d…!4d…`) before the map's centre (`@lat,lng`). */
export function coordsOf(url) {
  const m = /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/.exec(url) ?? /@(-?\d+\.\d+),(-?\d+\.\d+)/.exec(url);
  return m ? { lat: Number(m[1]), lng: Number(m[2]) } : null;
}

/** Google's id of a place in a Maps address ('0x47a7…:0x8d66…'): the find's key, and how the place is opened again. */
export const keyOf = (url) => /!1s(0x[0-9a-f]+:0x[0-9a-f]+)/.exec(url)?.[1];

/** A link Google routes through its redirect (`/url?q=…`) is the address it points at. */
export function unwrap(href) {
  if (!href) return undefined;
  const u = new URL(href);
  return /(^|\.)google\.[a-z.]+$/.test(u.hostname) && u.pathname === '/url' ? (u.searchParams.get('q') ?? undefined) : href;
}

const fold = (s) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

// --- In the page (these run in Chrome: no closures over this file) ---

/** What the page is showing: the consent wall, Google's bot wall, a result list, one place, or still loading. */
const stateOf = () =>
  location.hostname.startsWith('consent.') ? 'consent'
  : location.pathname.startsWith('/sorry') ? 'blocked'
  // The panel can stand before the address moves to /maps/place/…, which holds the pin.
  : document.querySelector('[data-item-id="address"], [data-item-id="authority"], h1') && location.pathname.startsWith('/maps/place/') ? 'place'
  : document.querySelector('a.hfpxzc') ? 'list'
  : /Google Maps kann .* nicht finden|keine Ergebnisse/i.test(document.body?.innerText ?? '') ? 'none'
  : 'loading';

/** The place panel as Maps shows it. Selectors seen 2026-12-17; `hours` are the rows' aria-labels (convex/lib/maps.ts). */
const panelOf = () => {
  const label = (sel) => document.querySelector(sel)?.getAttribute('aria-label')?.replace(/^[^:]+:\s*/, '').trim() || undefined;
  const main = document.querySelector('[role="main"]') ?? document.body;
  return {
    name: document.querySelector('h1')?.textContent?.trim() ?? '',
    category: document.querySelector('button[jsaction*="category"]')?.textContent?.trim() || undefined,
    address: label('[data-item-id="address"]'),
    plus: label('[data-item-id="oloc"]'), // "RWHC+94 Chemnitz": names the town where the address names the district
    website: document.querySelector('a[data-item-id="authority"]')?.href || undefined,
    phone: document.querySelector('[data-item-id^="phone:tel:"]')?.getAttribute('data-item-id')?.slice('phone:tel:'.length) || undefined,
    closed: /Dauerhaft geschlossen/.test(main.innerText) || undefined,
  };
};

/** The week's rows, wherever they stand (in the panel, or on the page of their own that `placeHere` opens). */
const hoursOf = () => [...document.querySelectorAll('[aria-label$="Öffnungszeiten kopieren"]')].map((e) => e.getAttribute('aria-label'));

/** The result list: each entry's name, address (pin and id) and its text lines (category, street, "Dauerhaft geschlossen"). */
const listOf = () =>
  [...document.querySelectorAll('a.hfpxzc')].map((a) => ({
    name: a.getAttribute('aria-label') ?? '',
    href: a.href,
    lines: (a.parentElement?.innerText ?? '').split('\n').map((l) => l.trim()).filter(Boolean),
  }));

// --- The browser ---

let browser = null; // { proc, send, run }
let queue = Promise.resolve();
let last = 0;
let served = 0;
let blockedUntil = 0;

// What a person's computer shows (owner, 2026-12-18: "look more real"); each was a tell of the headless browser.
const SCREEN = { width: 1920, height: 1080 }; // headless says 800×600 inside a bigger window
const WINDOW = { width: 1920, height: 1040 }; // full width, above the taskbar
const PAGE = { width: 1920, height: 947 }; // the window less tabs and address bar
// Its own graphics card instead of a software renderer ("SwiftShader", "Basic Render Driver"), the platform's usual one.
const GPU =
  process.platform === 'win32'
    ? ['Google Inc. (Intel)', 'ANGLE (Intel, Intel(R) UHD Graphics 620 (0x00005917) Direct3D11 vs_5_0 ps_5_0, D3D11)']
    : ['Intel', 'Mesa Intel(R) UHD Graphics 620 (KBL GT2)'];

/** In every page before its own scripts: WebGL names `GPU`. A Proxy, so the function still reads as native code. */
const disguise = (vendor, renderer) => {
  for (const gl of [WebGLRenderingContext, WebGL2RenderingContext]) {
    gl.prototype.getParameter = new Proxy(gl.prototype.getParameter, {
      apply: (target, self, args) => (args[0] === 37445 ? vendor : args[0] === 37446 ? renderer : Reflect.apply(target, self, args)),
    });
  }
};

/** The User-Agent and its client hints as plain Chrome of this version on this platform. */
function userAgent(version) {
  const ua = version['User-Agent'].replace('HeadlessChrome', 'Chrome');
  const full = /Chrome\/([\d.]+)/.exec(ua)?.[1] ?? '0';
  const major = full.split('.')[0];
  const brand = process.platform === 'linux' ? 'Chromium' : 'Google Chrome'; // the container runs Chromium
  const brands = (v) => [{ brand: 'Not)A;Brand', version: v ? '24.0.0.0' : '24' }, { brand: 'Chromium', version: v ?? major }, ...(brand === 'Chromium' ? [] : [{ brand, version: v ?? major }])];
  return {
    userAgent: ua,
    platform: process.platform === 'win32' ? 'Win32' : 'Linux x86_64',
    userAgentMetadata: {
      brands: brands(),
      fullVersionList: brands(full),
      fullVersion: full,
      platform: process.platform === 'win32' ? 'Windows' : 'Linux',
      platformVersion: process.platform === 'win32' ? '15.0.0' : '6.8.0',
      architecture: 'x86',
      bitness: '64',
      model: '',
      mobile: false,
    },
  };
}

export async function open() {
  if (browser && browser.proc.exitCode === null) return browser;
  const profile = process.env.MAPS_PROFILE ?? join(tmpdir(), 'mitda-maps-profile');
  rmSync(join(profile, 'DevToolsActivePort'), { force: true }); // a killed browser leaves it behind, and launchChrome would read its dead port
  // shortcut: no sandbox on Linux, where the container runs Chrome as a user without one; it only ever opens google.com.
  const flags = [
    '--lang=de-DE',
    `--window-size=${WINDOW.width},${WINDOW.height}`,
    '--disable-blink-features=AutomationControlled', // else navigator.webdriver says a program drives it
    ...(process.platform === 'linux' ? ['--no-sandbox', '--disable-dev-shm-usage'] : []),
  ];
  const { proc, port } = await launchChrome(profile, flags);
  const version = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
  const tab = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  const { send } = await connect(tab.webSocketDebuggerUrl);
  // Maps serves "HeadlessChrome" a panel without the week's hours.
  await send('Network.setUserAgentOverride', userAgent(version));
  // Berlin and German, whatever the server is set to (a container runs in UTC).
  await send('Emulation.setTimezoneOverride', { timezoneId: 'Europe/Berlin' });
  await send('Emulation.setLocaleOverride', { locale: 'de-DE' });
  await send('Emulation.setDeviceMetricsOverride', { ...PAGE, deviceScaleFactor: 1, mobile: false, screenWidth: SCREEN.width, screenHeight: SCREEN.height });
  await send('Page.enable'); // else the script below never runs
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `(${disguise})(...${JSON.stringify(GPU)})` });
  const run = async (fn, ...args) => {
    const r = await send('Runtime.evaluate', { expression: `(${fn})(...${JSON.stringify(args)})`, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? 'page error');
    return r.result.value;
  };
  browser = { proc, send, run };
  return browser;
}

/** Ends the browser and waits until it is gone: the next one cannot start on a profile still in use. */
async function close() {
  const proc = browser?.proc;
  browser = null;
  if (!proc || proc.exitCode !== null || proc.signalCode !== null) return;
  const gone = new Promise((ok) => proc.once('exit', ok));
  proc.kill('SIGKILL');
  await Promise.race([gone, sleep(5000)]);
}

/** `job`, or an error after `ms`: a tab that hangs answers nothing, and would hold up every request after it. */
export function within(ms, job) {
  let timer;
  const late = new Promise((_, fail) => (timer = setTimeout(() => fail(new Error(`Timeout: no result within ${ms / 1000} s`)), ms)));
  return Promise.race([job, late]).finally(() => clearTimeout(timer));
}

/**
 * One request at a time, a few seconds apart; a browser that broke is started again for the next. `gone`: the caller
 * stopped waiting, so its turn is skipped: read all the same, a full queue never emptied (2026-12-25).
 */
export function serially(job, gone) {
  const next = queue.then(async () => {
    if (gone?.()) throw new Error('caller gone, skipped');
    if (Date.now() < blockedUntil) throw new Error('bot check (waiting)');
    if (served > 0 && served % RESTART_EVERY === 0) await close();
    served++;
    const wait = last + GAP_MS[0] + Math.random() * (GAP_MS[1] - GAP_MS[0]) - Date.now();
    if (wait > 0) await sleep(wait);
    try {
      return await within(JOB_MS, open().then(job));
    } catch (e) {
      if (/bot check/.test(e.message)) blockedUntil = Date.now() + BLOCKED_MS;
      else await close();
      throw e;
    } finally {
      last = Date.now();
    }
  });
  queue = next.catch(() => {});
  return next;
}

async function waitFor({ run }, states) {
  for (let t = 0; t < WAIT_MS; t += 500) {
    const s = await run(stateOf);
    if (s === 'blocked') throw new Error('bot check');
    if (states.includes(s)) return s;
    if (s === 'consent') {
      // Reject all: we need no personalisation, and the answer stays in the profile.
      await run(() => [...document.querySelectorAll('button')].find((b) => /Alle ablehnen|Reject all/.test(b.textContent))?.click());
      await sleep(2500);
    } else await sleep(500);
  }
  throw new Error(`Timeout: ${states[0]} did not show`); // not "nothing found": the caller would believe it
}

const go = (b, url) => b.send('Page.navigate', { url });
const searchUrl = (q, at) => `https://www.google.com/maps/search/${encodeURIComponent(q)}/@${at.lat},${at.lng},13z?hl=de`;

/** The whole result list for a search around a point. */
export const search = (q, at, gone) =>
  serially(async (b) => {
    await go(b, searchUrl(q, at));
    const state = await waitFor(b, ['list', 'place', 'none']);
    if (state === 'place') {
      const { key, name, lat, lng, category, address, closed } = await placeHere(b, false);
      return { items: [{ key, name, lat, lng, lines: [[category, address].filter(Boolean).join(' · '), closed && 'Dauerhaft geschlossen'].filter(Boolean) }], complete: true };
    }
    if (state !== 'list') return { items: [], complete: true };
    // To the end of the list, which says so itself. Until 1.111 a list that did not grow within 1.2 s counted as read:
    // on the server that was every list after its first page or two (270 places from 17 searches, 2026-12-25).
    let [complete, limited, seen, grew] = [false, false, 0, Date.now()];
    for (const start = Date.now(); Date.now() - start < SCROLL_MS && Date.now() - grew < STALL_MS; ) {
      const { count, end, part } = await b.run((nudge) => {
        const feed = document.querySelector('[role="feed"]');
        if (feed && nudge) feed.scrollTop -= 600; // the next page loads on a scroll, and at the bottom there is none
        if (feed) setTimeout(() => (feed.scrollTop = feed.scrollHeight), 100);
        return { count: document.querySelectorAll('a.hfpxzc').length, end: /Ende der Liste/.test(feed?.innerText ?? ''), part: /Ansicht ist beschränkt/.test(feed?.innerText ?? '') };
      }, Date.now() - grew > 3000);
      if (count > seen) [seen, grew] = [count, Date.now()];
      limited = part;
      if (end || count >= LIST_MAX) {
        complete = true;
        break;
      }
      await sleep(1000);
    }
    const listed = await b.run(listOf);
    const items = listed.flatMap(({ name, href, lines }) => {
      const [key, pin] = [keyOf(href), coordsOf(href)];
      return key && pin && name ? [{ key, name, ...pin, lines: lines.filter((l) => l !== name).slice(0, 8) }] : [];
    });
    if (items.length === 0) throw new Error(`List unreadable: ${listed.length} entries without id or pin`);
    return { items, complete, limited };
  }, gone);

/** One place, found by a search for `q`: from a list the entry with Maps id `key`, else the one named `name` nearest `at`. */
export const place = ({ key, q, name, at }, gone) =>
  serially(async (b) => {
    await go(b, `https://www.google.com/maps/search/?api=1&hl=de&query=${encodeURIComponent(q)}`);
    let state = await waitFor(b, ['place', 'list', 'none']);
    if (state === 'list') {
      const ours = fold(name ?? q.split(',')[0]);
      const far = (i) => { const c = coordsOf(i.href); return c && at ? Math.hypot(c.lat - at.lat, (c.lng - at.lng) * Math.cos((at.lat * Math.PI) / 180)) : 0; };
      const items = await b.run(listOf);
      const pick = items.find((i) => key && keyOf(i.href) === key) ?? items.filter((i) => { const n = fold(i.name); return n && (n.includes(ours) || ours.includes(n)); }).sort((x, y) => far(x) - far(y))[0];
      if (!pick) return null;
      await go(b, pick.href);
      state = await waitFor(b, ['place']);
    }
    return state === 'place' ? placeHere(b) : null;
  }, gone);

/** The panel on the page. `whole`: with the week's hours and the photos, which leaves the page in the photo viewer. */
async function placeHere(b, whole = true) {
  const panel = await b.run(panelOf);
  const url = await b.run(() => location.href);
  const [pin, key] = [coordsOf(url), keyOf(url)];
  const missing = [!panel.name && 'name', !pin && 'pin', !key && 'id'].filter(Boolean);
  if (missing.length > 0) throw new Error(`Panel unreadable: no ${missing.join(', ')}`);
  const hours = whole ? await weekHere(b) : [];
  const photos = whole ? await photosHere(b).catch((e) => (console.warn(`maps: photos of "${panel.name}": ${e.message}`), [])) : [];
  return { ...panel, ...pin, hours, key, url: url.split('?')[0], website: unwrap(panel.website), photos };
}

/**
 * The week's rows. They come with the panel, or behind a click on today's row; or (seen 2026-12-25: Peter Pane, places
 * with several kinds of hours) on a page of their own behind "Weitere Öffnungszeiten", which is left again for the photos.
 */
async function weekHere(b) {
  const rows = async () => {
    for (let t = 0; t < 4000; t += 400) {
      const got = await b.run(hoursOf);
      if (got.length > 0) return got;
      await sleep(400);
    }
    return [];
  };
  const now = await b.run(hoursOf);
  if (now.length > 0) return now;
  const opened = await b.run(() => {
    const row = document.querySelector('[aria-label*="Öffnungszeiten für die Woche"]')?.closest('[jsaction]') ?? document.querySelector('button[data-item-id="oh"]');
    row?.click();
    return !!row;
  });
  if (!opened) return []; // Maps has no hours for it
  const got = await rows();
  await b.run(() => document.querySelector('[role="main"] button[aria-label^="Foto von"]') ?? document.querySelector('button[aria-label="Zurück"]')?.click());
  await sleep(1200);
  return got;
}

const PHOTOS = 6; // the backend's model picks the best of these (convex/maps.ts `bestPhoto`)

/** A photo's address at another size ('=w203-h269-k-no' → '=w1600-h1200-k-no'). */
export const sized = (url, w, h) => `${url.replace(/=[^/=]*$/, '')}=w${w}-h${h}-k-no`;

/**
 * The place's first photos with who took them, from the photo viewer the panel's main photo opens (seen 2026-12-17):
 * each thumbnail (`data-photo-index`, videos left out) shows its photo, whose address stands in the page's address
 * (`!6s…`) and whose author is the viewer's profile link (`/maps/contrib/…`). Leaves the page in the viewer.
 */
async function photosHere(b) {
  const opened = await b.run(() => {
    const hero = document.querySelector('[role="main"] button[aria-label^="Foto von"]');
    hero?.click();
    return !!hero;
  });
  if (!opened) return [];
  const list = () => [...document.querySelectorAll('[data-photo-index]')].filter((e) => /^Foto/.test(e.getAttribute('aria-label') ?? '')).map((e) => e.getAttribute('data-photo-index'));
  // The thumbnails come in one after the other: wait until there are enough, or no more arrive.
  let thumbs = [];
  for (let t = 0, same = 0; t < 8000 && thumbs.length < PHOTOS && same < 3; t += 500) {
    await sleep(500);
    const now = await b.run(list);
    same = now.length > 0 && now.length === thumbs.length ? same + 1 : 0;
    thumbs = now;
  }
  const read = () => {
    const link = [...document.querySelectorAll('a[href*="/contrib/"]')].find((a) => a.innerText.trim());
    const raw = decodeURIComponent(location.href).split('!6s')[1]?.split('!')[0];
    return { url: raw?.startsWith('https://lh') ? raw : undefined, author: link?.innerText.trim(), authorUrl: link?.href };
  };
  const out = [];
  let before;
  for (const index of thumbs.slice(0, PHOTOS)) {
    await b.run((i) => document.querySelector(`[data-photo-index="${i}"]`)?.click(), index);
    // Until the viewer shows another photo than before: a fixed wait read the old one on a slow page, and a place
    // came back with one photo of six, or none (seen 2026-12-21: 57 of 157 places without).
    let shown = {};
    for (let t = 0; t < 6000; t += 300) {
      await sleep(300);
      shown = await b.run(read);
      if (shown.url && shown.url !== before && shown.author) break;
    }
    if (!shown.url || shown.url === before) continue;
    before = shown.url;
    await sleep(400); // the author's name follows its photo
    shown = { ...(await b.run(read)), url: shown.url };
    if (shown.author && !out.some((p) => p.url === shown.url)) out.push({ ...shown, url: sized(shown.url, 1600, 1200) });
  }
  return out;
}

// --- HTTP ---

function serve(port) {
  createServer(async (req, res) => {
    const u = new URL(req.url ?? '/', 'http://x');
    const q = (k) => u.searchParams.get(k)?.slice(0, 300) || undefined;
    const at = q('lat') && q('lng') ? { lat: Number(q('lat')), lng: Number(q('lng')) } : undefined;
    const gone = () => res.destroyed;
    const begun = Date.now();
    const took = () => `${Math.round((Date.now() - begun) / 1000)} s`;
    const reply = (status, body) => res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
    try {
      if (req.method === 'GET' && u.pathname === '/search' && q('q') && at) {
        const got = await search(q('q'), at, gone);
        console.log(`maps: search "${q('q')}": ${got.items.length}${got.complete ? '' : got.limited ? ', limited by Google' : ', cut off'}, ${took()}`);
        return reply(200, got);
      }
      if (req.method === 'GET' && u.pathname === '/place' && q('q')) {
        const got = await place({ key: q('key'), q: q('q'), name: q('name'), at }, gone);
        console.log(`maps: place "${q('name') ?? q('q')}": ${got ? `${got.hours.length} days, ${got.photos.length} photos` : 'not found'}, ${took()}`);
        return reply(200, { place: got });
      }
      if (u.pathname === '/health') return reply(200, { ok: true, blockedUntil: blockedUntil > Date.now() ? blockedUntil : null, served });
      return reply(404, { error: 'not found' });
    } catch (e) {
      console.warn(`maps: ${u.pathname} "${q('name') ?? q('q')}": ${e.message}, ${took()}`);
      return /bot check/.test(e.message) ? reply(503, { error: 'blocked' }) : reply(500, { error: String(e.message).slice(0, 200) });
    }
  }).listen(port, () => console.log(`maps: listening on ${port}`));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values } = parseArgs({ options: { try: { type: 'string' }, search: { type: 'string' } } });
  if (values.try || values.search) {
    const out = values.try ? await place({ q: values.try, at: HOME }) : await search(values.search, HOME);
    console.log(JSON.stringify(out, null, 2));
    await close();
  } else serve(Number(process.env.PORT) || 8080);
}
