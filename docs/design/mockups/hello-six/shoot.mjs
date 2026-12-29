// node docs/design/mockups/hello-six/shoot.mjs <story id> <out folder> [d|p|dp] [y,y,…]   story times in window heights; default: every beat and three points between each two
// One contact sheet per size: <out>/six-<id>-<d|p>.jpg, plus the single pictures.
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { dropProfile, launchChrome, openPage, shoot, withLock } from '../../../../scripts/lib/chrome.mjs';

const [id, out, sizes = 'dp', times] = process.argv.slice(2);
const here = dirname(fileURLToPath(import.meta.url));
console.log('Waiting for my turn: one Chrome at a time on this machine. This can take minutes; do not start another run.');
await withLock(async () => {
  console.log('My turn.');
  const profile = mkdtempSync(join(tmpdir(), `six-${id}-`));
  const { proc, port } = await launchChrome(profile);
  try {
    const { send } = await openPage(port);
    const run = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description);
      return r.result.value;
    };
    await send('Emulation.setDeviceMetricsOverride', { width: 1300, height: 880, deviceScaleFactor: 1, mobile: false });
    await send('Page.enable');
    await send('Page.navigate', { url: `${pathToFileURL(join(here, 'index.html'))}?only=${id}` });
    for (let i = 0; !(await run('!!window.ready')); i++) { if (i > 100) throw new Error('not ready: a script or shader error'); await sleep(100); }
    const beats = await run('list[0].beats');
    const ys = times ? times.split(',').map(Number) : beats.flatMap((b, i) => (i ? [1, 2, 3, 4].map((k) => beats[i - 1] + ((b - beats[i - 1]) * k) / 4) : [b]));
    for (const size of sizes) {
      await run(`show(0,${size === 'p'})`);
      const files = [];
      for (const y of ys) {
        await run(`jump(${y})`);
        await sleep(150);
        files.push(join(out, `six-${id}-${size}-${y.toFixed(2)}.png`));
        await shoot(send, files.at(-1));
      }
      execFileSync('python', ['-c', `import sys
from PIL import Image
out,size,*f=sys.argv[1:]
box=(8,64,1292,864) if size=='d' else (494,64,806,688)
w,h,c=(640,400,3) if size=='d' else (312,624,7)
o=Image.new('RGB',((w+6)*c,(h+6)*-(-len(f)//c)),'#888')
for i,x in enumerate(f): o.paste(Image.open(x).convert('RGB').crop(box).resize((w,h)),(i%c*(w+6),i//c*(h+6)))
o.save(out,quality=88)`, join(out, `six-${id}-${size}.jpg`), size, ...files]);
    }
  } finally {
    proc.kill();
    await sleep(400);
    dropProfile(profile);
  }
}); // the lock every screenshot script here shares
