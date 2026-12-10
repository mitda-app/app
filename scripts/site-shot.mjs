// Screenshot a page of the running dev server at a real phone width (headless Chrome alone never goes below ~500 px).
// Run: node scripts/site-shot.mjs hallo out.png [--w 390] [--h 844] [--scale 2] [--y 1200] [--full] [--dark] [--reduce] [--wait 5000] [--ua iphone|android]
//   --scale device pixels per CSS pixel (393 × 852 at 3 is an iPhone's 1179 × 2556 screenshot)
//   The path has no leading slash: Git Bash would turn "/hallo" into a Windows path.
//   --y     scroll the page's scroller to this offset first (sticky and scroll-linked motion show their real state)
//   --ua    pose as that phone (pages that read the visitor's platform: /hallo/testflight)
//   --click press the first button or link with this text before the shot (a later step of a flow)
//   --full  one tall picture of the whole page (the viewport grows to the page; sticky things sit where they start)
// One run at a time (a lock in the temp folder): two Chromes at once make Metro answer "Requiring unknown module".
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

import { connect, launchChrome } from './lib/chrome.mjs';

const [path = 'hallo', out = 'shot.png', ...rest] = process.argv.slice(2);
const flag = (name) => rest.includes(`--${name}`);
const num = (name, fallback) => (rest.includes(`--${name}`) ? Number(rest[rest.indexOf(`--${name}`) + 1]) : fallback);
const [w, h, y, wait, scale] = [num('w', 390), num('h', 844), num('y', 0), num('wait', 5000), num('scale', 2)];
const origin = process.env.SITE_ORIGIN ?? 'http://localhost:8081';

const lock = join(tmpdir(), 'mitda-site-shot.lock');
for (let i = 0; ; i++) {
  try {
    mkdirSync(lock);
    break;
  } catch {
    if (i > 240) rmSync(lock, { recursive: true, force: true }); // a crashed run left it behind
    await sleep(1000);
  }
}
const profile = mkdtempSync(join(tmpdir(), 'mitda-shot-'));
let proc;
try {
  const chrome = await launchChrome(profile);
  proc = chrome.proc;
  const tab = await (await fetch(`http://127.0.0.1:${chrome.port}/json/new?about:blank`, { method: 'PUT' })).json();
  const { ws, send } = await connect(tab.webSocketDebuggerUrl);
  const metrics = (height, scale) => send('Emulation.setDeviceMetricsOverride', { width: w, height, deviceScaleFactor: scale, mobile: w < 700 });
  await metrics(h, scale);
  const ua = { iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1', android: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36' }[rest.includes('--ua') ? rest[rest.indexOf('--ua') + 1] : ''];
  if (ua) await send('Emulation.setUserAgentOverride', { userAgent: ua });
  await send('Emulation.setEmulatedMedia', {
    features: [
      { name: 'prefers-color-scheme', value: flag('dark') ? 'dark' : 'light' },
      { name: 'prefers-reduced-motion', value: flag('reduce') ? 'reduce' : 'no-preference' },
    ],
  });
  await send('Page.navigate', { url: `${origin}/${path.replace(/^\/+/, '')}` });
  // While Metro rebuilds, the server's HTML stands unhydrated for a while (no fonts, no data): wait for React first.
  const hydrated = `[...document.querySelectorAll('body *')].slice(0, 400).some((e) => Object.keys(e).some((k) => k.startsWith('__reactFiber')))`;
  for (let i = 0; i < 90; i++) {
    const { result } = await send('Runtime.evaluate', { expression: hydrated, returnByValue: true });
    if (result.value) break;
    await sleep(1000);
  }
  await sleep(wait);
  // A later state of a flow: click the first button or link that carries this text, then let the step settle.
  const click = rest.includes('--click') ? rest[rest.indexOf('--click') + 1] : '';
  if (click) {
    await send('Runtime.evaluate', { expression: `[...document.querySelectorAll('[data-m=site] [role=button], [data-m=site] a')].find((e) => e.textContent.includes(${JSON.stringify(click)}))?.click()` });
    await sleep(2500);
  }
  // The page scrolls inside React Native's ScrollView, not the window: the tallest scrollable element is it. A site
  // page has the feed mounted underneath (the tabs), so look inside the site page when there is one.
  const scroller = `[...document.querySelectorAll(document.querySelector('[data-m=site]') ? '[data-m=site] *' : '*')].filter(e=>e.scrollHeight>e.clientHeight+40&&/auto|scroll/.test(getComputedStyle(e).overflowY)).sort((a,b)=>b.scrollHeight-a.scrollHeight)[0]`;
  if (flag('full')) {
    const { result } = await send('Runtime.evaluate', { expression: `(${scroller})?.scrollHeight ?? document.documentElement.scrollHeight`, returnByValue: true });
    await metrics(Math.min(result.value, 12000), 1);
    await sleep(1500);
  } else if (y) {
    await send('Runtime.evaluate', { expression: `(${scroller}).scrollTop = ${y}` });
    await sleep(1500);
  }
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(out, Uint8Array.from(atob(data), (c) => c.charCodeAt(0)));
  console.log(`${out}  ${w}px${flag('full') ? ' full' : ` y=${y}`}${flag('dark') ? ' dark' : ''}`);
  ws.close();
} finally {
  proc?.kill();
  await sleep(300);
  rmSync(lock, { recursive: true, force: true });
  // Chrome may still hold its profile for a moment (EBUSY): a leftover temp folder is fine, a leftover lock is not.
  try {
    rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
  } catch {}
}
