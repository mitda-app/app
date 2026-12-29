// Render the store listing's pictures from store/slides.html and the captures in store/captures/<platform>/.
// Run: npm run store:shots [ios|android]   (default: both). Output: store/out/<platform>/1-feed.png …
// Sizes: iOS 1320 × 2868 (the 6.9" iPhone; App Store Connect scales it down for the others), Play 1080 × 1920 and its 1024 × 500 feature graphic.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { dropProfile, launchChrome, openPage, shoot, takeLock } from './lib/chrome.mjs';

const SIZES = { ios: [1320, 2868], android: [1080, 1920] };
const SLIDES = ['feed', 'map', 'deal', 'vote', 'home', 'end'];
const CAPTURED = SLIDES.slice(0, 5); // `end` has no phone

const store = join(dirname(fileURLToPath(import.meta.url)), '..', 'store');
const platforms = process.argv[2] ? [process.argv[2]] : Object.keys(SIZES);
assert(platforms.every((p) => SIZES[p]), `platform is one of: ${Object.keys(SIZES).join(', ')}`);

const release = await takeLock();
const profile = mkdtempSync(join(tmpdir(), 'mitda-store-'));
// The slides load the fonts and pictures beside them: a file page may read other files.
const { proc, port } = await launchChrome(profile, ['--allow-file-access-from-files']);
let missing = 0;
try {
  const { ws, send } = await openPage(port);
  const shot = async (platform, slide, [width, height], out) => {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: `${pathToFileURL(join(store, 'slides.html'))}?p=${platform}&s=${slide}` });
    // Loaded, fonts in, pictures decoded (a missing capture removes its own <img>).
    const ready = `location.search.endsWith('s=${slide}') && document.readyState === 'complete' && document.fonts.ready.then(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {})))).then(() => document.fonts.check('800 10px Unbounded'))`;
    for (let i = 0; ; i++) {
      const { result } = await send('Runtime.evaluate', { expression: ready, awaitPromise: true, returnByValue: true });
      if (result.value === true) break;
      assert(i < 50, `${slide} did not load (font or page)`);
      await sleep(200);
    }
    const png = await shoot(send, out);
    // The stores refuse a picture that is a pixel off: check what was written (PNG header: width and height at byte 16).
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [width, height], `${out} has the wrong size`);
    console.log(out);
  };
  for (const platform of platforms) {
    const out = join(store, 'out', platform);
    mkdirSync(out, { recursive: true });
    for (const name of CAPTURED) {
      if (existsSync(join(store, 'captures', platform, `${name}.png`))) continue;
      missing++;
      console.warn(`no capture: store/captures/${platform}/${name}.png (that slide's phone stays empty)`);
    }
    for (const [i, slide] of SLIDES.entries()) await shot(platform, slide, SIZES[platform], join(out, `${i + 1}-${slide}.png`));
    if (platform === 'android') await shot(platform, 'graphic', [1024, 500], join(out, 'feature-graphic.png'));
  }
  ws.close();
} finally {
  proc.kill();
  await sleep(300);
  dropProfile(profile);
  release();
}
// Not ready to upload while a phone is empty.
process.exitCode = missing ? 1 : 0;
