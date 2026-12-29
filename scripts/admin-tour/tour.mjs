// The signed-in admin area without an account: the dev server's app over made-up data (fake.js answers its live
// connection and every call, so nothing reaches the backend). One browser clicks through it and takes pictures.
// Mein Place too: manage/o1 is a running Place, manage/o0 one still setting up, manage/o2 one with nothing wrong and free evenings, manage/o3 as its staff see it.
// Run: node scripts/admin-tour/tour.mjs steps.json (PORT: another dev server than 8081)
//   steps.json: [{ "go": "manage/admin", "shot": "a.png" }, { "press": ["Quellen"], "shot": "b.png" }, { "go": "manage/admin/more", "w": 390, "h": 844 }]
//   A step: go (address), press (accessible names, in order), keys ("ja": J, then A), after (ms after a key, 900), type, scroll, w and h (default 1440 x 900), dark, wait, shot.
//   It prints the address after each step and what the console complained about. A query without an answer in fake.js gets null.
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { dropProfile, launchChrome, openPage, shoot, withLock } from '../lib/chrome.mjs';
const steps = JSON.parse(readFileSync(process.argv[2], 'utf8'));
await withLock(async () => {
  const profile = mkdtempSync(join(tmpdir(), 'mitda-tour-'));
  let proc;
  try {
    const chrome = await launchChrome(profile); proc = chrome.proc;
    const { ws, send } = await openPage(chrome.port);
    const ev = async (expression) => { const r = await send("Runtime.evaluate", { returnByValue: true, expression }); if (r.exceptionDetails) console.log("EVAL", r.exceptionDetails.exception?.description?.slice(0, 200)); return r.result?.value; };
    await send('Page.enable'); await send('Runtime.enable');
    await send('Page.addScriptToEvaluateOnNewDocument', { source: readFileSync(new URL('./fake.js', import.meta.url), 'utf8') + ';window.__errs=[];addEventListener("error",e=>__errs.push(e.message));const ce=console.error;console.error=(...a)=>{__errs.push(a.map(String).join(" ").slice(0,200));ce(...a)};' });
    let size = '';
    for (const s of steps) {
      const next = `${s.w ?? 1440}x${s.h ?? 900}${s.dark ? 'd' : ''}`;
      if (next !== size) {
        size = next;
        await send('Emulation.setDeviceMetricsOverride', { width: s.w ?? 1440, height: s.h ?? 900, deviceScaleFactor: 1, mobile: (s.w ?? 1440) < 700 });
        await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: s.dark ? 'dark' : 'light' }] });
      }
      if (s.go !== undefined) await send('Page.navigate', { url: `http://localhost:${process.env.PORT ?? 8081}/${s.go}` });
      const ready = async () => { for (let i = 0; i < 150; i++) { if (await ev(`(() => { const x = document.body?.innerText ?? ''; return !/Bundling|Refreshing/.test(x) && x.length > 40 && [...document.querySelectorAll('h1,h2,[role=heading]')].some((e) => e.getBoundingClientRect().width > 0 && !['Braucht dich'].includes(e.innerText.trim())); })()`)) return true; await sleep(700); } return false; };
      let ok = await ready(); if (s.go !== undefined) await sleep(1500);
      for (const name of s.press ?? []) {
        const at = await ev(`(() => { const n = ${JSON.stringify(name)}; const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }; const all = [...document.querySelectorAll('[aria-label],[role=button],[role=link],a,[role=tab]')].filter(vis); const e = all.find((e) => e.getAttribute('aria-label') === n) ?? all.find((e) => (e.getAttribute('aria-label') ?? '').startsWith(n)) ?? all.find((e) => e.innerText.trim().split(String.fromCharCode(10))[0] === n) ?? all.filter((e) => e.innerText.includes(n)).at(-1); if (!e) return null; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return { x: r.x + Math.min(r.width / 2, 200), y: r.y + r.height / 2 }; })()`);
        if (!at) console.log('  !! not found:', name);
        else for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, ...at, button: 'left', clickCount: 1 });
        await sleep(900); ok = await ready(); await sleep(500);
      }
      for (const k of s.keys ?? '') { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: k, text: type === 'keyDown' ? k : undefined }); await sleep(s.after ?? 900); }
      if (s.type) { await send('Input.insertText', { text: s.type }); await sleep(900); }
      if (s.scroll) { await ev(`[...document.querySelectorAll('*')].filter(e=>e.scrollHeight>e.clientHeight+40&&/auto|scroll/.test(getComputedStyle(e).overflowY)&&e.getBoundingClientRect().width>300).sort((a,b)=>b.scrollHeight-a.scrollHeight)[0]?.scrollTo(0,${s.scroll})`); await sleep(500); }
      await sleep(s.wait ?? 700);
      if (s.shot) await shoot(send, s.shot);
      const info = JSON.parse(await ev(`JSON.stringify({ p: location.pathname + location.search, h: history.length, over: document.documentElement.scrollWidth > innerWidth, errs: [...new Set(window.__errs.splice(0))].filter(e => !/hydrat|legal:newest/i.test(e)).slice(0, 3) })`));
      console.log(s.shot ?? '-', ok ? '' : 'NOT READY', info.p, 'history', info.h, info.over ? 'OVERFLOW' : '', info.errs.length ? info.errs : '');
    }
    ws.close();
  } finally {
    proc?.kill(); await sleep(300); dropProfile(profile);
  }
});
