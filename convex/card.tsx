'use node';

import { initWasm, Resvg } from '@resvg/resvg-wasm';
import { v } from 'convex/values';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import satori from 'satori';

import { api, internal } from './_generated/api';
import { internalAction } from './_generated/server';
import { DM_SANS_600, UNBOUNDED_800 } from './lib/cardFonts.generated';
import { priceText } from './lib/euro';
import { storyCopy, type StoryCopy } from './lib/story';
import { CITY_TZ, deWhen, HOUR } from './lib/time';
import { WORDMARK, WORDMARK_RATIO } from './lib/wordmark.generated';

// Share card (docs/design/BRAND.md "Reference look"): flamingo → plum, Unbounded headline, DM Sans body, the real wordmark
// (an image, never set in the font: docs/design/logo/README.md).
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
const PLUM = '#A5467C';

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
        <img src={WORDMARK} width={148} height={148 / WORDMARK_RATIO} style={{ marginBottom: 28 }} />
        <div style={{ fontFamily: 'Unbounded', fontSize: 64, lineHeight: 1.02, marginBottom: 32 }}>Wer ist mitda?</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 820 }}>
          {options.map((o, i) => {
            // A place as an option has a price level instead of a price, and no place line (its name is the title).
            const price = priceText(o) ?? (o.priceLevel ? '€'.repeat(o.priceLevel) : null);
            const meta = [deWhen(o.startsAt, CITY_TZ), o.placeName, price].filter(Boolean).join(' · ');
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

const day = new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: CITY_TZ });

/** The site pages' cards, by path. Fixed copy: a request can never put its own words on our card. */
const PAGES: Record<string, { kicker: string; title: string; line: string }> = {
  '/hallo': { kicker: 'Chemnitz', title: 'Was geht heute?', line: 'Events, Places und Gruppen-Deals, kostenlos und ohne Abo.' },
  '/about': { kicker: 'Über uns', title: 'Chemnitz ist nicht tot.', line: 'Man kriegt es nur nicht mit.' },
  '/for-places': { kicker: 'Für Places', title: 'Ihr Dienstag ist leer.', line: 'mitda bringt Gruppen an den Abenden, an denen Platz ist.' },
  '/get': { kicker: 'Die App', title: 'Hol dir mitda.', line: 'Was heute in Chemnitz geht, auf deinem Handy.' },
};

/** Our own storage copy of the picture as a data URI (satori draws JPEG and PNG), or null: then the card is type only. */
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
      {image && (
        <div style={{ position: 'absolute', left: 716, top: 64, width: 400, height: 502, display: 'flex', borderRadius: 40, overflow: 'hidden', transform: 'rotate(3deg)', border: `8px solid ${INK}` }}>
          <img src={image} width={400} height={502} style={{ objectFit: 'cover', width: '100%', height: '100%' }} />
        </div>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', width: image ? 600 : 860 }}>
        <div style={{ display: 'flex' }}>
          <div style={{ display: 'flex', backgroundColor: INK, color: '#FAC7E1', borderRadius: 999, padding: '10px 22px', fontSize: 26 }}>{kicker}</div>
        </div>
        <div style={{ fontFamily: 'Unbounded', fontSize: size, lineHeight: 1.05, marginTop: 32, display: 'block', lineClamp: 3 }}>{title}</div>
        <div style={{ fontSize: 30, marginTop: 24, opacity: 0.8, display: 'block', lineClamp: 2 }}>{line}</div>
      </div>
      <div style={{ position: 'absolute', left: 64, top: 512, display: 'flex', alignItems: 'flex-end', gap: 18 }}>
        <img src={WORDMARK} width={192} height={192 / WORDMARK_RATIO} />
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
        card = {
          kicker: e.cancelled ? 'Abgesagt' : day.format(e.startsAt),
          title: e.title,
          line: [e.place?.name, priceText(e)].filter(Boolean).join(' · '),
          image: e.noImage ? null : await photo(e.image),
        };
      }
    } else if (kind === 'p') {
      const p = await ctx.runQuery(api.places.get, { id, now: Math.floor(Date.now() / HOUR) * HOUR });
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

// ── Instagram story: a background and a sticker (docs/tech/SHARING.md "Story") ──────────────────────────────────────────

const FLAMINGO = '#FAC7E1';
const STORY_W = 1080;
const STORY_H = 1920;
const STICKER_W = 720; // the card; the image is wider so the tilt and the shadow fit
const STICKER_PAD = 48;
const BAND_H = STICKER_W / 2; // the photo band in the feed's 2:1, so the owner's framing reads the same

type Crop = { x: number; y: number; zoom: number; fit?: 'fill' | 'whole' } | null;
type StoryCard = StoryCopy & { image: string | null; crop: Crop };

// shortcut: the focus point and whole/fill are honoured, the zoom is not; add it with `placement` (src/utils/photo-fit.ts) if framed photos look off.
const focus = (crop: Crop) => (crop ? `${Math.round(crop.x * 100)}% ${Math.round(crop.y * 100)}%` : '50% 50%');

/** 9:16 behind the sticker: the photo darkened at top and bottom (Instagram's own buttons sit there), else flamingo → plum. */
function StoryBackground({ image, crop }: { image: string | null; crop: Crop }) {
  return (
    <div style={{ width: STORY_W, height: STORY_H, display: 'flex', position: 'relative', backgroundImage: `linear-gradient(150deg, ${FLAMINGO} 0%, #E79BC4 45%, ${PLUM} 100%)` }}>
      {image && <img src={image} width={STORY_W} height={STORY_H} style={{ position: 'absolute', left: 0, top: 0, objectFit: 'cover', objectPosition: focus(crop) }} />}
      {image && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: STORY_W,
            height: STORY_H,
            backgroundImage: 'linear-gradient(180deg, rgba(0,0,0,0.5) 0%, rgba(0,0,0,0.15) 28%, rgba(0,0,0,0.15) 62%, rgba(0,0,0,0.6) 100%)',
          }}
        />
      )}
    </div>
  );
}

/** The flamingo card people move around in their story: the brand-surface rules (ink on flamingo, plum only for the deal). */
function StorySticker({ kicker, title, lines, image, crop, hem, seats, foot }: StoryCard) {
  const size = title.length > 44 ? 44 : title.length > 26 ? 52 : 60;
  const whole = crop?.fit === 'whole';
  return (
    <div style={{ width: STICKER_W + STICKER_PAD * 2, display: 'flex', padding: STICKER_PAD }}>
      <div
        style={{
          width: STICKER_W,
          display: 'flex',
          flexDirection: 'column',
          borderRadius: 52,
          overflow: 'hidden',
          backgroundColor: FLAMINGO,
          color: INK,
          fontFamily: 'DM Sans',
          transform: 'rotate(-3deg)',
          boxShadow: '0 20px 40px rgba(0,0,0,0.35)',
        }}>
        {image && (
          <div style={{ width: STICKER_W, height: BAND_H, display: 'flex', backgroundColor: INK }}>
            <img src={image} width={STICKER_W} height={BAND_H} style={{ objectFit: whole ? 'contain' : 'cover', objectPosition: focus(crop) }} />
          </div>
        )}
        <div style={{ display: 'flex', flexDirection: 'column', padding: '36px 40px 32px' }}>
          <div style={{ fontSize: 30, opacity: 0.72 }}>{kicker}</div>
          <div style={{ fontFamily: 'Unbounded', fontSize: size, lineHeight: 1.06, marginTop: 14, display: 'block', lineClamp: 3 }}>{title}</div>
          {seats && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 24 }}>
              {Array.from({ length: seats.taken + seats.free }, (_, i) => (
                <div
                  key={i}
                  style={{
                    width: 52,
                    height: 52,
                    borderRadius: 999,
                    display: 'flex',
                    ...(i < seats.taken ? { backgroundColor: INK } : { border: `5px dashed ${INK}`, opacity: 0.6 }),
                  }}
                />
              ))}
            </div>
          )}
          {lines.map((line, i) => (
            <div key={line} style={{ fontSize: 34, lineHeight: 1.3, marginTop: i ? 4 : 20, opacity: i ? 0.8 : 1, display: 'block', lineClamp: 2 }}>
              {line}
            </div>
          ))}
        </div>
        {hem && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 20, backgroundColor: PLUM, color: '#FFFFFF', padding: '24px 40px', fontSize: 32 }}>
            {hem.lead && <div style={{ fontFamily: 'Unbounded', fontSize: 36 }}>{hem.lead}</div>}
            <div style={{ display: 'block', lineClamp: 2, flex: 1 }}>{hem.text}</div>
          </div>
        )}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '22px 40px 26px', borderTop: hem ? 'none' : '2px solid rgba(42,10,30,0.12)' }}>
          <img src={WORDMARK} width={120} height={120 / WORDMARK_RATIO} />
          <div style={{ fontSize: 28, opacity: 0.8 }}>{foot}</div>
        </div>
      </div>
    </div>
  );
}

/**
 * PNG for `/story?k=e|r&id=…&p=bg|sticker`: an event (`e`) or an open round (`r`), or null for anything unknown, cancelled
 * or a crew round. Fixed German copy, like the share card: a request can never put its own words on it.
 */
export const story = internalAction({
  args: { kind: v.string(), id: v.string(), part: v.string() },
  handler: async (ctx, { kind, id, part }): Promise<ArrayBuffer | null> => {
    if ((kind !== 'e' && kind !== 'r') || (part !== 'bg' && part !== 'sticker')) return null;
    const round = kind === 'r' ? await ctx.runQuery(internal.story.round, { id }) : null;
    if (kind === 'r' && !round) return null;
    const e = await ctx.runQuery(api.events.get, { id: round ? round.eventId : id });
    if (!e || e.cancelled) return null;
    const image = e.noImage ? null : await photo(e.image);
    const svg =
      part === 'bg'
        ? await satori(<StoryBackground image={image} crop={e.crop} />, { width: STORY_W, height: STORY_H, fonts: await ready })
        : await satori(<StorySticker {...storyCopy(e, round)} image={image} crop={e.crop} />, { width: STICKER_W + STICKER_PAD * 2, fonts: await ready });
    const png = new Resvg(svg).render().asPng();
    return png.buffer.slice(png.byteOffset, png.byteOffset + png.byteLength) as ArrayBuffer;
  },
});
