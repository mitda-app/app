// Headless Chrome over CDP, shared by scripts/site-shot.mjs and scripts/ux-drive.mjs.
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';

/** Starts headless Chrome on `profile`; resolves once it wrote its DevTools port. */
export async function launchChrome(profile, flags = [], options = { stdio: 'ignore' }) {
  const proc = spawn(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', ...flags, '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], options);
  const portFile = join(profile, 'DevToolsActivePort');
  for (let i = 0; !existsSync(portFile); i++) {
    if (i > 100) {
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
  return { ws, send };
}
