// Screenshot a page of the running dev server at a real phone width (headless Chrome alone never goes below ~500 px).
// Run: node scripts/site-shot.mjs hello out.png [--w 390] [--h 844] [--scale 2] [--y 1200] [--full] [--dark] [--reduce] [--wait 5000] [--ua iphone|android]
//   --scale device pixels per CSS pixel (393 × 852 at 3 is an iPhone's 1179 × 2556 screenshot)
//   The path has no leading slash: Git Bash would turn "/hello" into a Windows path.
//   --y     scroll the page's scroller to this offset first (sticky and scroll-linked motion show their real state)
//   --at    scroll to the first element of this CSS selector instead (a section of a long page): --at .bio
//   --ua    pose as that phone (pages that read the visitor's platform: /hello/testflight)
//   --click press the first button or link with this text before the shot (a later step of a flow)
//   --after ms to wait after that click (default 2500; less to catch a transition on its way)
//   --settle ms after each of those presses (default 1300)
//   --press press the nth..th controls with this accessible name, one after the other: --press "Zum Plan:0,2;Dein Plan" (an app flow; `;` between names)
//           a control without an accessible name is found by a part of its text (a button's label, a row's words)
//   --full  one tall picture of the whole page (the viewport grows to the page; sticky things sit where they start)
// One run at a time (`withLock`).
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { parseArgs } from 'node:util';

import { dropProfile, HYDRATED, launchChrome, openPage, shoot, withLock } from './lib/chrome.mjs';

const text = { type: 'string' };
const flag = { type: 'boolean', default: false };
const { values: opt, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    w: { ...text, default: '390' }, h: { ...text, default: '844' }, scale: { ...text, default: '2' }, y: { ...text, default: '0' }, wait: { ...text, default: '5000' },
    after: { ...text, default: '2500' }, settle: { ...text, default: '1300' }, at: text, ua: text, click: text, press: text, full: flag, dark: flag, reduce: flag,
  },
});
const [path = 'hello', out = 'shot.png'] = positionals;
const [w, h, y, wait, scale] = [opt.w, opt.h, opt.y, opt.wait, opt.scale].map(Number);
const origin = process.env.SITE_ORIGIN ?? 'http://localhost:8081';

await withLock(async () => {
  const profile = mkdtempSync(join(tmpdir(), 'mitda-shot-'));
  let proc;
  try {
    const chrome = await launchChrome(profile);
    proc = chrome.proc;
    const { ws, send } = await openPage(chrome.port);
    const metrics = (height, scale) => send('Emulation.setDeviceMetricsOverride', { width: w, height, deviceScaleFactor: scale, mobile: w < 700 });
    await metrics(h, scale);
    const ua = { iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1', android: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36' }[opt.ua];
    if (ua) await send('Emulation.setUserAgentOverride', { userAgent: ua });
    await send('Emulation.setEmulatedMedia', {
      features: [
        { name: 'prefers-color-scheme', value: opt.dark ? 'dark' : 'light' },
        { name: 'prefers-reduced-motion', value: opt.reduce ? 'reduce' : 'no-preference' },
      ],
    });
    await send('Page.navigate', { url: `${origin}/${path.replace(/^\/+/, '')}` });
    for (let i = 0; i < 90; i++) {
      const { result } = await send('Runtime.evaluate', { expression: HYDRATED, returnByValue: true });
      if (result.value) break;
      await sleep(1000);
    }
    await sleep(wait);
    // A later state of a flow: click the first button or link that carries this text, then let the step settle.
    if (opt.click) {
      await send('Runtime.evaluate', { expression: `[...document.querySelectorAll('[data-m=site] [role=button], [data-m=site] a')].find((e) => e.textContent.includes(${JSON.stringify(opt.click)}))?.click()` });
      await sleep(Number(opt.after));
    }
    // An app flow: press controls by their accessible name, in order, each with time to settle.
    if (opt.press) {
      // --settle: how long each press gets (short, to catch a motion on its way).
      const settle = Number(opt.settle);
      for (const step of opt.press.split(';')) {
        const [name, picks = '0'] = step.split(':');
        for (const n of picks.split(',')) {
          // A real pointer press at the control's middle (not `click()`): the app reads where it was tapped.
          const { result } = await send('Runtime.evaluate', { returnByValue: true, expression: `(() => { const e = [...document.querySelectorAll('[aria-label]')].filter((e) => e.getAttribute('aria-label').includes(${JSON.stringify(name)}))[${Number(n)}] ?? [...document.querySelectorAll('[role=button], [role=checkbox], button, a')].filter((e) => e.textContent.includes(${JSON.stringify(name)}))[${Number(n)}]; if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()` });
          if (result.value) for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, ...result.value, button: 'left', clickCount: 1 });
          await sleep(settle);
        }
      }
      await sleep(settle);
    }
    // The page scrolls inside React Native's ScrollView, not the window: the tallest scrollable element is it. A site
    // page has the feed mounted underneath (the tabs), so look inside the site page when there is one.
    const scroller = `[...document.querySelectorAll(document.querySelector('[data-m=site]') ? '[data-m=site] *' : '*')].filter(e=>e.scrollHeight>e.clientHeight+40&&/auto|scroll/.test(getComputedStyle(e).overflowY)).sort((a,b)=>b.scrollHeight-a.scrollHeight)[0]`;
    if (opt.full) {
      const { result } = await send('Runtime.evaluate', { expression: `(${scroller})?.scrollHeight ?? document.documentElement.scrollHeight`, returnByValue: true });
      await metrics(Math.min(result.value, 12000), 1);
      await sleep(1500);
    } else if (opt.at) {
      await send('Runtime.evaluate', { expression: `document.querySelector(${JSON.stringify(opt.at)})?.scrollIntoView()` });
      await sleep(2500);
    } else if (y) {
      await send('Runtime.evaluate', { expression: `(${scroller}).scrollTop = ${y}` });
      await sleep(1500);
    }
    await shoot(send, out);
    console.log(`${out}  ${w}px${opt.full ? ' full' : ` y=${y}`}${opt.dark ? ' dark' : ''}`);
    ws.close();
  } finally {
    proc?.kill();
    await sleep(300);
    dropProfile(profile);
  }
});
