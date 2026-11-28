'use node';

import { initWasm, Resvg } from '@resvg/resvg-wasm';
import { v } from 'convex/values';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import satori from 'satori';

import { api } from './_generated/api';
import { internalAction } from './_generated/server';
import { DM_SANS_600, UNBOUNDED_800 } from './lib/cardFonts.generated';

// Share card (docs/design/BRAND.md "Reference look"): flamingo → plum, Unbounded headline, DM Sans body.
// The rasterizer loads from node_modules (convex.json externalPackages); fonts are embedded (lib/cardFonts.generated.ts).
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
const BLUE = '#004AFD';
const PLUM = '#A5467C';
const time = new Intl.DateTimeFormat('de-DE', { weekday: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' });
const euro = (cents: number) => `${(cents / 100).toLocaleString('de-DE', { maximumFractionDigits: 2 })} €`;

/** PNG of a plan's options, or null for an unknown token. 1200×630 fits link previews; WhatsApp crops nothing. */
export const render = internalAction({
  args: { token: v.string() },
  handler: async (ctx, { token }): Promise<ArrayBuffer | null> => {
    const plan = await ctx.runQuery(api.plans.get, { token });
    if (!plan) return null;
    const fonts = await ready;
    const options = plan.options.slice(0, 5);

    const svg = await satori(
      <div
        style={{
          width: 1200,
          height: 630,
          display: 'flex',
          flexDirection: 'column',
          padding: 64,
          color: INK,
          fontFamily: 'DM Sans',
          backgroundImage: `radial-gradient(120% 90% at 100% 100%, ${PLUM} 0%, #D98BB5 35%, #FAC7E1 70%)`,
          position: 'relative',
        }}>
        <div
          style={{
            position: 'absolute',
            right: -80,
            top: -120,
            width: 420,
            height: 420,
            borderRadius: 999,
            backgroundImage: `radial-gradient(circle at 35% 35%, #ffd9ec, ${PLUM} 60%, #5a1d42)`,
          }}
        />
        <div
          style={{
            position: 'absolute',
            right: 300,
            bottom: 110,
            width: 120,
            height: 120,
            borderRadius: 999,
            backgroundImage: `radial-gradient(circle at 35% 35%, #9fb6ff, ${BLUE} 65%, #00238a)`,
          }}
        />
        <div style={{ fontFamily: 'Unbounded', fontSize: 30, marginBottom: 28 }}>mitda</div>
        <div style={{ fontFamily: 'Unbounded', fontSize: 64, lineHeight: 1.02, marginBottom: 32 }}>Wer ist mitda?</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 820 }}>
          {options.map((o, i) => {
            // A place as an option has a price level instead of a price, and no place line (its name is the title).
            const price = o.isFree ? 'kostenlos' : o.priceMin != null ? euro(o.priceMin) : o.priceLevel ? '€'.repeat(o.priceLevel) : null;
            const meta = [time.format(o.startsAt), o.placeName, price].filter(Boolean).join(' · ');
            return (
              <div key={o._id} style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: options.length > 3 ? 26 : 30 }}>
                <div
                  style={{
                    display: 'flex',
                    width: 44,
                    height: 44,
                    borderRadius: 999,
                    backgroundColor: INK,
                    color: '#FAC7E1',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 22,
                  }}>
                  {String(i + 1)}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <div style={{ fontFamily: 'Unbounded', fontSize: options.length > 3 ? 24 : 28 }}>{o.title}</div>
                  <div style={{ fontSize: 22, opacity: 0.75 }}>{o.deal ? `${meta} · ab ${o.deal.minGroupSize}: ${o.deal.perk}` : meta}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>,
      { width: 1200, height: 630, fonts },
    );
    const png = new Resvg(svg).render().asPng();
    return png.buffer.slice(png.byteOffset, png.byteOffset + png.byteLength) as ArrayBuffer;
  },
});
