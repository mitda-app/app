// Renders a film from social/<name>/ to social/out/. Needs Chrome and ffmpeg.
// Run: node social/render.mjs doch [--fps=60] [--sub=20]   the MP4 with sound, and doch-no-music.mp4 for a track from the app's library
//      node social/render.mjs doch --at=0,1.2,7.1          those moments as one contact sheet
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { connect, launchChrome, takeLock } from '../scripts/lib/chrome.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const [name, ...rest] = process.argv.slice(2);
assert(name, 'which film? node social/render.mjs doch');
const opt = { fps: '60', sub: '20', ...Object.fromEntries(rest.map((a) => a.replace(/^--/, '').split('='))) };
const fps = Number(opt.fps);
const out = join(here, 'out');
mkdirSync(out, { recursive: true });
const release = await takeLock();
const tmp = mkdtempSync(join(tmpdir(), 'mitda-film-'));
const { proc, port } = await launchChrome(join(tmp, 'chrome'), ['--allow-file-access-from-files']);
try {
  const tab = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  const { ws, send } = await connect(tab.webSocketDebuggerUrl);
  const run = async (expression) => {
    const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    assert(!exceptionDetails, exceptionDetails?.exception?.description ?? exceptionDetails?.text);
    return result.value;
  };
  await send('Page.navigate', { url: `${pathToFileURL(join(here, name, 'index.html'))}?render` });
  for (let i = 0; (await run('typeof window.shoot')) !== 'function' || !(await run('window.ready')); i++) {
    assert(i < 50, 'the film did not load');
    await sleep(100);
  }
  const frame = async (t) => Buffer.from((await run(`shoot(${t}, ${fps}, ${opt.sub})`)).split(',')[1], 'base64');
  if (opt.at) {
    const times = opt.at.split(',').map(Number);
    for (const [i, t] of times.entries()) writeFileSync(join(tmp, `${String(i).padStart(3, '0')}.jpg`), await frame(t));
    const cols = Math.min(6, times.length);
    const sheet = join(out, `${name}-sheet.png`);
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', join(tmp, '%03d.jpg'), '-vf', `scale=360:-1,tile=${cols}x${Math.ceil(times.length / cols)}:padding=8`, '-frames:v', '1', '-update', '1', sheet]);
    console.log(sheet);
  } else {
    const wav = join(tmp, 'sound.wav');
    const { sound } = await import(pathToFileURL(join(here, name, 'sound.mjs')));
    writeFileSync(wav, sound());
    const file = join(out, `${name}.mp4`);
    const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', opt.fps, '-i', '-', '-i', wav, '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', file], { stdio: ['pipe', 'inherit', 'inherit'] });
    const done = once(ff, 'close');
    const frames = Math.round((await run('LENGTH')) * fps);
    for (let i = 0; i < frames; i++) if (!ff.stdin.write(await frame(i / fps))) await once(ff.stdin, 'drain');
    ff.stdin.end();
    assert.equal((await done)[0], 0, 'ffmpeg failed');
    console.log(file);
    writeFileSync(wav, sound({ music: false }));
    const quiet = join(out, `${name}-no-music.mp4`);
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', file, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', quiet]);
    console.log(quiet);
  }
  ws.close();
} finally {
  proc.kill();
  await sleep(300);
  try {
    rmSync(tmp, { recursive: true, force: true, maxRetries: 5 });
  } catch {} // Chrome may still hold its profile for a moment
  release();
}
