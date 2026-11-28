// Screenshot a page of the running dev server at a real phone width (headless Chrome alone never goes below ~500 px).
// Run: node scripts/site-shot.mjs hallo out.png [--w 390] [--h 844] [--y 1200] [--full] [--dark] [--reduce] [--wait 5000]
//   The path has no leading slash: Git Bash would turn "/hallo" into a Windows path.
//   --y     scroll the page's scroller to this offset first (sticky and scroll-linked motion show their real state)
//   --full  one tall picture of the whole page (the viewport grows to the page; sticky things sit where they start)
// One run at a time (a lock in the temp folder): two Chromes at once make Metro answer "Requiring unknown module".
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const [path = 'hallo', out = 'shot.png', ...rest] = process.argv.slice(2);
const flag = (name) => rest.includes(`--${name}`);
const num = (name, fallback) => (rest.includes(`--${name}`) ? Number(rest[rest.indexOf(`--${name}`) + 1]) : fallback);
const [w, h, y, wait] = [num('w', 390), num('h', 844), num('y', 0), num('wait', 5000)];
const origin = process.env.SITE_ORIGIN ?? 'http://localhost:8081';
const chrome = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';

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
const proc = spawn(chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
try {
  const portFile = join(profile, 'DevToolsActivePort');
  for (let i = 0; !existsSync(portFile); i++) {
    if (i > 100) throw new Error('Chrome did not start');
    await sleep(100);
  }
  const port = readFileSync(portFile, 'utf8').split('\n')[0];
  const tab = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((ok, fail) => ((ws.onopen = ok), (ws.onerror = fail)));
  let id = 0;
  const waiting = new Map();
  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    waiting.get(msg.id)?.(msg);
  };
  const send = (method, params = {}) =>
    new Promise((ok, fail) => {
      waiting.set(++id, (msg) => (msg.error ? fail(new Error(`${method}: ${msg.error.message}`)) : ok(msg.result)));
      ws.send(JSON.stringify({ id, method, params }));
    });
  const metrics = (height, scale) => send('Emulation.setDeviceMetricsOverride', { width: w, height, deviceScaleFactor: scale, mobile: w < 700 });
  await metrics(h, 2);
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
  proc.kill();
  await sleep(300);
  rmSync(lock, { recursive: true, force: true });
  // Chrome may still hold its profile for a moment (EBUSY): a leftover temp folder is fine, a leftover lock is not.
  try {
    rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
  } catch {}
}
