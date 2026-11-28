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

// ── Link preview pictures for event, place and site pages (docs/tech/SEO.md) ──────────────────────────────────────────

const day = new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' });

/** The site pages' cards, by path. Fixed copy: a request can never put its own words on our card. */
const PAGES: Record<string, { kicker: string; title: string; line: string }> = {
  '/hallo': { kicker: 'Chemnitz', title: 'Was geht heute?', line: 'Events, Orte und Gruppen-Deals. Kostenlos, ohne Abo.' },
  '/about': { kicker: 'Über uns', title: 'Chemnitz ist nicht tot.', line: 'Man kriegt es nur nicht mit.' },
  '/for-places': { kicker: 'Für Places', title: 'Ihr Dienstag ist leer.', line: 'mitda bringt Gruppen an den Abenden, an denen Platz ist.' },
  '/get': { kicker: 'Die App', title: 'Hol dir mitda.', line: 'Was heute in Chemnitz geht, auf deinem Handy.' },
};

/** Our own storage copy of the picture as a data URI (satori draws JPEG and PNG), or null: then the card has blobs instead. */
async function photo(url: string | null) {
  if (!url) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(3000) });
    const type = res.headers.get('content-type')?.split(';')[0] ?? '';
    if (!res.ok || !['image/jpeg', 'image/png'].includes(type)) return null;
    const bytes = await res.arrayBuffer();
    return bytes.byteLength > 5 * 1024 * 1024 ? null : `data:${type};base64,${Buffer.from(bytes).toString('base64')}`;
  } catch {
    return null;
  }
}

function Blobs() {
  return (
    <>
      <div style={{ position: 'absolute', right: -80, top: -120, width: 460, height: 460, borderRadius: 999, backgroundImage: `radial-gradient(circle at 35% 35%, #ffd9ec, ${PLUM} 60%, #5a1d42)` }} />
      <div style={{ position: 'absolute', right: 260, bottom: 90, width: 130, height: 130, borderRadius: 999, backgroundImage: `radial-gradient(circle at 35% 35%, #9fb6ff, ${BLUE} 65%, #00238a)` }} />
    </>
  );
}

/** One card: kicker pill, headline, a line, the wordmark; the photo tilted on the right when there is one. */
function Poster({ kicker, title, line, image }: { kicker: string; title: string; line: string; image: string | null }) {
  const size = title.length > 48 ? 48 : title.length > 26 ? 58 : 72;
  return (
    <div
      style={{
        width: 1200,
        height: 630,
        display: 'flex',
        padding: 64,
        color: INK,
        fontFamily: 'DM Sans',
        backgroundImage: `radial-gradient(120% 90% at 100% 100%, ${PLUM} 0%, #D98BB5 35%, #FAC7E1 70%)`,
        position: 'relative',
      }}>
      {image ? (
        <div style={{ position: 'absolute', left: 716, top: 64, width: 400, height: 502, display: 'flex', borderRadius: 40, overflow: 'hidden', transform: 'rotate(3deg)', border: `8px solid ${INK}` }}>
          <img src={image} width={400} height={502} style={{ objectFit: 'cover', width: '100%', height: '100%' }} />
        </div>
      ) : (
        <Blobs />
      )}
      <div style={{ display: 'flex', flexDirection: 'column', width: image ? 600 : 860 }}>
        <div style={{ display: 'flex' }}>
          <div style={{ display: 'flex', backgroundColor: INK, color: '#FAC7E1', borderRadius: 999, padding: '10px 22px', fontSize: 26 }}>{kicker}</div>
        </div>
        <div style={{ fontFamily: 'Unbounded', fontSize: size, lineHeight: 1.05, marginTop: 32, display: 'block', lineClamp: 3 }}>{title}</div>
        <div style={{ fontSize: 30, marginTop: 24, opacity: 0.8, display: 'block', lineClamp: 2 }}>{line}</div>
      </div>
      <div style={{ position: 'absolute', left: 64, top: 520, display: 'flex', alignItems: 'baseline', gap: 18 }}>
        <div style={{ fontFamily: 'Unbounded', fontSize: 40 }}>mitda</div>
        <div style={{ fontSize: 26, opacity: 0.7 }}>mitda.de</div>
      </div>
    </div>
  );
}

/** PNG for `/og?k=e|p|s&id=…`, or null for anything unknown or not public (the queries hide drafts and hidden entries). */
export const og = internalAction({
  args: { kind: v.string(), id: v.string() },
  handler: async (ctx, { kind, id }): Promise<ArrayBuffer | null> => {
    let card: { kicker: string; title: string; line: string; image: string | null } | null = null;
    if (kind === 'e') {
      const e = await ctx.runQuery(api.events.get, { id });
      if (e) {
        const price = e.isFree ? 'kostenlos' : e.priceMin != null ? `ab ${euro(e.priceMin)}` : null;
        card = {
          kicker: e.cancelled ? 'Abgesagt' : day.format(e.startsAt),
          title: e.title,
          line: [e.place?.name, price].filter(Boolean).join(' · '),
          image: e.noImage ? null : await photo(e.image),
        };
      }
    } else if (kind === 'p') {
      const p = await ctx.runQuery(api.places.get, { id, now: Math.floor(Date.now() / 3_600_000) * 3_600_000 });
      if (p) {
        const next = p.events[0];
        card = {
          kicker: [p.town || 'Chemnitz', p.priceLevel ? '€'.repeat(p.priceLevel) : null].filter(Boolean).join(' · '),
          title: p.name,
          line: next ? `Als Nächstes: ${next.title}` : p.address,
          image: p.noImage ? null : await photo(p.image),
        };
      }
    } else if (kind === 's' && Object.hasOwn(PAGES, id)) {
      card = { ...PAGES[id], image: null };
    }
    if (!card) return null;
    const svg = await satori(<Poster {...card} />, { width: 1200, height: 630, fonts: await ready });
    const png = new Resvg(svg).render().asPng();
    return png.buffer.slice(png.byteOffset, png.byteOffset + png.byteLength) as ArrayBuffer;
  },
});
