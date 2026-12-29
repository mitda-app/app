// Headless Chrome over CDP, for the screenshot scripts (site-shot, admin-tour, store-shots, ux-drive, social/render) and
// for scripts/maps-browser.mjs, which runs on the server (maps/Dockerfile): a change to `launchChrome` or `connect` ships.
import { Buffer } from 'node:buffer';
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { constants, setPriority, tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';

// Drawing on the processor took ten of twelve threads (2026-12-29): on a PC the graphics card draws. The server has none.
const PC = process.platform === 'win32';
const DRAW = PC ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : ['--disable-gpu'];

/** Starts headless Chrome on `profile`; resolves once it wrote its DevTools port. */
export async function launchChrome(profile, flags = [], options = { stdio: 'ignore' }) {
  if (PC) setPriority(constants.priority.PRIORITY_BELOW_NORMAL); // the person's own apps go first; Chrome inherits it, all but its graphics process, which raises itself
  const proc = spawn(CHROME, ['--headless=new', ...DRAW, '--hide-scrollbars', ...flags, '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], options);
  const portFile = join(profile, 'DevToolsActivePort');
  let failed = null;
  proc.once('error', (e) => (failed = e)); // no Chrome at CHROME: an unhandled 'error' would crash the caller
  for (let i = 0; !existsSync(portFile); i++) {
    if (failed) throw new Error(`Chrome did not start: ${failed.message}`);
    if (i > 100 || proc.exitCode !== null) {
      proc.kill();
      throw new Error('Chrome did not start');
    }
    await sleep(100);
  }
  return { proc, port: readFileSync(portFile, 'utf8').split('\n')[0] };
}

/** Opens the tab's DevTools socket; `send(method, params)` resolves with the result or rejects with the CDP error. */
export async function connect(webSocketDebuggerUrl) {
  const ws = new WebSocket(webSocketDebuggerUrl);
  await new Promise((ok, fail) => ((ws.onopen = ok), (ws.onerror = fail)));
  let id = 0;
  let closed = null;
  const waiting = new Map();
  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    waiting.get(msg.id)?.(msg);
    waiting.delete(msg.id);
  };
  // Chrome gone or the socket dropped: fail what is waiting, else callers (the maps-browser queue) hang for good.
  ws.onclose = ws.onerror = () => {
    closed ??= 'DevTools socket closed';
    for (const settle of waiting.values()) settle({ error: { message: closed } });
    waiting.clear();
  };
  const send = (method, params = {}) =>
    new Promise((ok, fail) => {
      if (closed) return fail(new Error(`${method}: ${closed}`));
      waiting.set(++id, (msg) => (msg.error ? fail(new Error(`${method}: ${msg.error.message}`)) : ok(msg.result)));
      ws.send(JSON.stringify({ id, method, params }));
    });
  return { ws, send };
}

/** Connects to Chrome's page: the one it has, else a new one. */
export async function openPage(port) {
  const tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  const tab = tabs.find((t) => t.type === 'page') ?? (await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json());
  return connect(tab.webSocketDebuggerUrl);
}

/** An expression, true once React runs: while Metro rebuilds, the server's HTML stands unhydrated for a while (no fonts, no data). */
export const HYDRATED = `[...document.querySelectorAll('body *')].slice(0, 400).some((e) => Object.keys(e).some((k) => k.startsWith('__reactFiber')))`;

/** Writes what the page shows as a PNG, and returns it. */
export async function shoot(send, file) {
  const png = Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64');
  writeFileSync(file, png);
  return png;
}

/** Chrome may still hold its profile for a moment (EBUSY): a leftover temp folder is fine. */
export function dropProfile(dir) {
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
  } catch {}
}

export function alive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e.code === 'EPERM';
  }
}

/**
 * Waits until no other script holds the lock, takes it and returns what gives it back. One Chrome works at a time: two
 * load the PC, and make Metro answer "Requiring unknown module".
 * The file names its owner's process, so a lock is taken over only when that one is gone (a crashed run).
 */
export async function takeLock(lock = join(tmpdir(), 'mitda-chrome.lock')) {
  for (let i = 0; ; i++) {
    try {
      writeFileSync(lock, String(process.pid), { flag: 'wx' });
      break;
    } catch (e) {
      if (e.code !== 'EEXIST') throw e;
    }
    if (i === 0) console.error('Waiting for another screenshot script to finish. Do not start a second run.');
    await sleep(1000);
    const owner = existsSync(lock) && Number(readFileSync(lock, 'utf8'));
    if (owner !== false && !(owner > 0 && alive(owner))) rmSync(lock, { force: true });
  }
  return () => rmSync(lock, { force: true });
}

/** Runs `run` while holding the lock. */
export async function withLock(run, lock) {
  const release = await takeLock(lock);
  try {
    return await run();
  } finally {
    release();
  }
}
