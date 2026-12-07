'use node';

import { initWasm, Resvg } from '@resvg/resvg-wasm';
import { v } from 'convex/values';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import generator from 'qrcode-generator';
import satori from 'satori';

import { internal } from './_generated/api';
import { internalAction } from './_generated/server';
import { DM_SANS_600, UNBOUNDED_800 } from './lib/cardFonts.generated';
import { env } from './lib/env';
import { SIGN_COPY, SIGN_PAPER, signLine, signPath, type SignLang, type SignSource } from './lib/scans';
import { WORDMARK, WORDMARK_RATIO } from './lib/wordmark.generated';

// The sign a Place prints for its door (A4) or its tables (A6): docs/design/mockups/v145-karte-schild.html, section B.
// The share card's look (convex/card.tsx), quiet enough for a bar's door. One picture for the preview and the print.
// shortcut: the rasterizer and the fonts load as in convex/card.tsx (same lines); share them once a third file renders pictures.
const require = createRequire(import.meta.url);
const ready = (async () => {
  // The node runtime keeps the package loaded across module reloads, so a second init is expected.
  await initWasm(await readFile(require.resolve('@resvg/resvg-wasm/index_bg.wasm'))).catch((e: Error) => {
    if (!/already initialized/i.test(e.message)) throw e;
  });
  return [
    { name: 'Unbounded', data: Buffer.from(UNBOUNDED_800, 'base64'), weight: 800 as const },
    { name: 'DM Sans', data: Buffer.from(DM_SANS_600, 'base64'), weight: 600 as const },
  ];
})();

const INK = '#2A0A1E';
/** Pixels across: A4 at 200 dpi, A6 at 300 dpi (the small card is read from closer). */
const WIDTH: Record<SignSource, number> = { door: 1654, table: 1240 };
/** The quiet zone every scanner expects: four modules of white on all sides. */
const QUIET = 4;

/** The code as an SVG picture: black on white with its quiet zone, never recoloured. */
export function qrSvg(value: string) {
  const qr = generator(0, 'M');
  qr.addData(value);
  qr.make();
  const n = qr.getModuleCount();
  let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) d += `M${x + QUIET} ${y + QUIET}h1v1h-1z`;
  const size = n + QUIET * 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}

/** The sheet. One unit (`p`) is a millimetre of the A4 sheet; the A6 card is the same sheet at half the size. */
export function Paper({ width, height, name, url, address, lang, bw }: { width: number; height: number; name: string; url: string; address: string; lang: SignLang; bw: boolean }) {
  const p = width / SIGN_PAPER.door.width;
  const line = signLine(lang, name);
  const code = 108 * p;
  return (
    // The padding sits on an inner box: on the sized one it would be added to the sheet's height.
    <div style={{ width, height, display: 'flex' }}>
      <div
        style={{
          flexGrow: 1,
          display: 'flex',
          flexDirection: 'column',
          padding: 18 * p,
          color: INK,
          fontFamily: 'DM Sans',
          backgroundColor: '#fff',
          // Black and white: ink on white, no ground a printer turns grey.
          ...(bw ? null : { backgroundImage: 'radial-gradient(95% 46% at 100% 100%, #A5467C 0%, #D98BB5 35%, #FAC7E1 70%)' }),
        }}>
        {/* Nothing but the gap above the code gives way: a long name never squeezes the wordmark or the headline. */}
        <img src={WORDMARK} width={38 * p} height={(38 * p) / WORDMARK_RATIO} style={{ flexShrink: 0 }} />
        <div style={{ display: 'flex', flexDirection: 'column', flexShrink: 0, fontFamily: 'Unbounded', fontSize: 27 * p, lineHeight: 1.04, letterSpacing: -0.27 * p, marginTop: 16 * p, marginBottom: 8 * p }}>
          {SIGN_COPY[lang].headline.map((row) => (
            <div key={row}>{row}</div>
          ))}
        </div>
        <div style={{ flexShrink: 0, fontSize: (line.small ? 8.5 : 10.5) * p, lineHeight: line.small ? 1.25 : 1.3, opacity: 0.85, maxWidth: 165 * p }}>{line.text}</div>
        {/* The code sits at the foot of the sheet, whatever the name's length. */}
        <div style={{ display: 'flex', flexGrow: 1, minHeight: 5 * p }} />
        <div style={{ display: 'flex', flexShrink: 0, width: code, height: code, borderRadius: 6 * p, overflow: 'hidden', ...(bw ? { border: `${0.7 * p}px solid ${INK}` } : null) }}>
          <img src={`data:image/svg+xml;base64,${Buffer.from(qrSvg(url)).toString('base64')}`} width="100%" height="100%" />
        </div>
        <div style={{ flexShrink: 0, fontSize: 7 * p, lineHeight: 1.2, opacity: 0.85, marginTop: 5 * p }}>{address}</div>
      </div>
    </div>
  );
}

/** PNG of a Place's sign, or null for an unknown address or a Place that is not public. */
export const render = internalAction({
  args: { segment: v.string(), bw: v.boolean(), lang: v.string() },
  handler: async (ctx, { segment, bw, lang }): Promise<ArrayBuffer | null> => {
    const sign = await ctx.runQuery(internal.scans.paper, { segment });
    if (!sign) return null;
    const width = WIDTH[sign.source];
    const paper = SIGN_PAPER[sign.source];
    const height = Math.round((width * paper.height) / paper.width);
    const url = env.SITE_URL.replace(/\/$/, '') + signPath(sign.code, sign.source);
    const svg = await satori(<Paper width={width} height={height} name={sign.name} url={url} address={url.replace(/^https?:\/\//, '')} lang={lang === 'en' ? 'en' : 'de'} bw={bw} />, {
      width,
      height,
      fonts: await ready,
    });
    // Freed by hand: left to the garbage collector, the rasterizer's memory can be freed in the middle of the next render.
    const resvg = new Resvg(svg);
    const image = resvg.render();
    const png = image.asPng();
    image.free();
    resvg.free();
    return png.buffer.slice(png.byteOffset, png.byteOffset + png.byteLength) as ArrayBuffer;
  },
});
