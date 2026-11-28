// Drives the web app like a person on a phone, one command per call, so an agent can use it step by step.
// Each session keeps its own headless Chrome (own profile = own guest device) open between calls.
// Run: node scripts/ux-drive.mjs <session> <command> [arg]
//   open <path>   go to a page (no leading slash in Git Bash), e.g. open "" or open "e/abc"
//   look          screenshot + what is on screen: tappable things, numbered, and the visible text
//   tap <n>       tap thing number n from the last look
//   type <text>   type into the focused field          key <Enter|Backspace|Escape|Tab>
//   scroll <down|up|left|right> [n]   swipe, at thing n when given (a rail scrolls sideways)
//   select <n> <option text>   pick an option of a native dropdown (thing n)
//   back          browser back                         close   quit this session's Chrome
// Headless Chrome has no share sheet (navigator.share never settles) and no clipboard: both are stubbed, and `look`
// prints what the app shared or copied.
// Every command except close ends with a look. Origin: UX_ORIGIN, default http://localhost:3000 (the exported build:
// Metro's dev server breaks when several Chromes load it at once, see scripts/site-shot.mjs).
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const [session, cmd, ...rest] = process.argv.slice(2);
const arg = rest.join(' ');
if (!session || !cmd) {
  console.error('usage: node scripts/ux-drive.mjs <session> <open|look|tap|type|key|scroll|back|close> [arg]');
  process.exit(2);
}
const origin = process.env.UX_ORIGIN ?? 'http://localhost:3000';
const chrome = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const dir = join(tmpdir(), `mitda-ux-${session.replace(/\W/g, '_')}`);
const stateFile = join(dir, 'state.json');
// Screenshots outlive `close` (it deletes the profile): they are the evidence in a persona's report.
const shots = join(tmpdir(), 'mitda-ux-shots', session.replace(/\W/g, '_'));
const [W, H] = [390, 844];

const alive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};
let state = existsSync(stateFile) ? JSON.parse(readFileSync(stateFile, 'utf8')) : null;
if (state && !alive(state.pid)) state = null;

if (cmd === 'close') {
  if (state) process.kill(state.pid);
  await sleep(500);
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
  } catch {} // Chrome may hold its profile a moment longer (EBUSY): a leftover temp folder is harmless
  console.log(`closed ${session}`);
  process.exit(0);
}

if (!state) {
  mkdirSync(dir, { recursive: true });
  const profile = join(dir, 'profile');
  rmSync(join(profile, 'DevToolsActivePort'), { force: true });
  const proc = spawn(chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--lang=de-DE', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], {
    stdio: 'ignore',
    detached: true,
  });
  proc.unref();
  const portFile = join(profile, 'DevToolsActivePort');
  for (let i = 0; !existsSync(portFile); i++) {
    if (i > 100) throw new Error('Chrome did not start');
    await sleep(100);
  }
  await sleep(200);
  state = { pid: proc.pid, port: readFileSync(portFile, 'utf8').split('\n')[0], shots: 0 };
}

const tabs = await (await fetch(`http://127.0.0.1:${state.port}/json`)).json();
const tab = tabs.find((t) => t.type === 'page') ?? (await (await fetch(`http://127.0.0.1:${state.port}/json/new?about:blank`, { method: 'PUT' })).json());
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
const evaluate = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.value;

// Emulation lasts only while a DevTools client is attached, so every call sets the phone up again.
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 2, mobile: true });
await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
await send('Emulation.setTimezoneOverride', { timezoneId: 'Europe/Berlin' }).catch(() => {});

const STUB = `if (!window.__ux) {
  window.__ux = [];
  navigator.share = async (d) => { window.__ux.push('shared: ' + [d.title, d.text, d.url].filter(Boolean).join(' | ')); };
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { window.__ux.push('copied: ' + t); }, readText: async () => '' } });
}`;
await send('Page.addScriptToEvaluateOnNewDocument', { source: STUB });
await send('Runtime.evaluate', { expression: STUB });

// Tappable things on screen, in reading order, only those not covered by something else (a sheet over the page).
const THINGS = `(() => {
  const sel = 'a[href],button,input,textarea,select,[role=button],[role=link],[role=tab],[role=checkbox],[role=switch],[role=radio],[role=menuitem],[role=option],[tabindex="0"]';
  const out = [];
  for (const el of document.querySelectorAll(sel)) {
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4 || r.bottom <= 0 || r.top >= innerHeight || r.right <= 0 || r.left >= innerWidth) continue;
    const x = Math.min(Math.max(r.left + r.width / 2, 1), innerWidth - 1), y = Math.min(Math.max(r.top + r.height / 2, 1), innerHeight - 1);
    const top = document.elementFromPoint(x, y);
    if (!top || !(el === top || el.contains(top))) continue;
    if (out.some((o) => o.el.contains(el) && o.el !== el && Math.abs(o.x - x) < 2 && Math.abs(o.y - y) < 2)) continue;
    const text = (el.getAttribute('aria-label') || el.innerText || el.placeholder || el.value || el.title || '').replace(/\\s+/g, ' ').trim().slice(0, 70);
    const role = el.getAttribute('role') || el.tagName.toLowerCase();
    const state = [el.getAttribute('aria-selected') === 'true' && 'selected', el.getAttribute('aria-checked') === 'true' && 'on', el.disabled || el.getAttribute('aria-disabled') === 'true' ? 'disabled' : ''].filter(Boolean).join(',');
    out.push({ el, x: Math.round(x), y: Math.round(y), text, role, state });
  }
  return out.map(({ el, ...o }) => o);
})()`;

async function settle(ms = 1200) {
  // The first load stands unhydrated for a moment: wait for React before anything else.
  const hydrated = `[...document.querySelectorAll('body *')].slice(0, 400).some((e) => Object.keys(e).some((k) => k.startsWith('__reactFiber')))`;
  for (let i = 0; i < 30 && !(await evaluate(hydrated)); i++) await sleep(500);
  await sleep(ms);
}

async function look() {
  const things = await evaluate(THINGS);
  const text = await evaluate(`document.body.innerText.replace(/\\n{2,}/g, '\\n').slice(0, 2500)`);
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  mkdirSync(shots, { recursive: true });
  const shot = join(shots, `shot-${++state.shots}.png`);
  writeFileSync(shot, Uint8Array.from(atob(data), (c) => c.charCodeAt(0)));
  state.things = things;
  console.log(`url: ${await evaluate('location.pathname + location.search')}`);
  console.log(`screenshot: ${shot}`);
  console.log('tappable:');
  things.forEach((t, i) => console.log(`  [${i}] ${t.role}${t.state ? ` (${t.state})` : ''}: ${t.text || '(no label)'}`));
  console.log('visible text:\n' + text);
}

const touch = async (x, y) => {
  await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  await sleep(60);
  await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
};
const thing = (n) => {
  const t = state.things?.[Number(n)];
  if (!t) throw new Error(`no thing [${n}] in the last look: look again`);
  return t;
};

try {
  if (cmd === 'open') {
    await send('Page.navigate', { url: `${origin}/${arg.replace(/^\/+/, '')}` });
    await settle(2500);
  } else if (cmd === 'tap') {
    const t = thing(rest[0]);
    await touch(t.x, t.y);
    await settle();
  } else if (cmd === 'type') {
    await send('Input.insertText', { text: arg });
    await settle(600);
  } else if (cmd === 'key') {
    const keys = { Enter: [13, '\r'], Backspace: [8, ''], Escape: [27, ''], Tab: [9, ''] };
    const [code, text] = keys[arg] ?? [0, ''];
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: arg, windowsVirtualKeyCode: code, text });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: arg, windowsVirtualKeyCode: code });
    await settle(600);
  } else if (cmd === 'scroll') {
    const [dirn, n] = rest;
    const at = n !== undefined ? thing(n) : { x: W / 2, y: H / 2 };
    const d = { down: [0, 0.6 * H], up: [0, -0.6 * H], right: [0.7 * W, 0], left: [-0.7 * W, 0] }[dirn ?? 'down'];
    if (!d) throw new Error('scroll down|up|left|right');
    await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: at.x, y: at.y, deltaX: d[0], deltaY: d[1] });
    await settle(700);
  } else if (cmd === 'select') {
    const [n, ...want] = rest;
    const t = thing(n);
    const picked = await evaluate(`(() => {
      const el = document.elementFromPoint(${t.x}, ${t.y})?.closest('select');
      if (!el) return 'not a dropdown';
      const o = [...el.options].find((o) => o.text.trim().toLowerCase() === ${JSON.stringify(want.join(' ').toLowerCase())});
      if (!o) return 'no option; options: ' + [...el.options].map((o) => o.text).join(', ');
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(el, o.value);
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return 'picked ' + o.text;
    })()`);
    console.log(picked);
    await settle(600);
  } else if (cmd === 'back') {
    await evaluate('history.back()');
    await settle();
  } else if (cmd !== 'look') {
    throw new Error(`unknown command ${cmd}`);
  }
  await look();
} catch (e) {
  console.error(`error: ${e.message}`);
  process.exitCode = 1;
} finally {
  writeFileSync(stateFile, JSON.stringify(state));
  ws.close();
}
