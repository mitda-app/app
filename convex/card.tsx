'use node';

import { initWasm, Resvg } from '@resvg/resvg-wasm';
import { v } from 'convex/values';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import type { ReactNode } from 'react';
import satori from 'satori';

import { api, internal } from './_generated/api';
import { internalAction } from './_generated/server';
import { cardDay, cardPrice, cardWhere, drawable, fitTitle, imageSize, optionMeta, type CardOption } from './lib/card';
import { DM_SANS_600, UNBOUNDED_800 } from './lib/cardFonts.generated';
import { env } from './lib/env';
import { formatPriceLevel, priceText } from './lib/euro';
import { storyCopy, type StoryCopy } from './lib/story';
import { CITY_TZ, deDateTime, deTime, deWhen, HOUR } from './lib/time';
import { WORDMARK, WORDMARK_RATIO } from './lib/wordmark.generated';
import { placement } from '../src/utils/photo-fit';
import { perkText } from './lib/perk';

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

const FLAMINGO = '#FAC7E1';
const ground = (shape: string) => `radial-gradient(${shape} at 100% 100%, ${PLUM} 0%, #D98BB5 35%, ${FLAMINGO} 70%)`;
const toPng = (svg: string) => {
  // Freed by hand, as in convex/doorSign.tsx: left to the garbage collector, the rasterizer's memory can be freed in the
  // middle of the next render.
  const resvg = new Resvg(svg);
  const image = resvg.render();
  const png = image.asPng();
  image.free();
  resvg.free();
  return png.buffer.slice(png.byteOffset, png.byteOffset + png.byteLength) as ArrayBuffer;
};

// ── A plan's share card (docs/tech/SHARING.md "Option B"): 1200×630 behind the link, 1080×1350 as the picture in the chat ──

type Deal = { minGroupSize: number; perk: string } | null;
type Stop = Pick<CardOption, 'kind' | 'title' | 'placeName' | 'isFree' | 'priceMin' | 'priceLevel' | 'categories'> & { at: number; deal: Deal };
/** What the card draws of `plans.get`. */
export type CardPlan = { token: string; code?: string | null; options: (CardOption & { deal: Deal })[]; evening: { stops: (Omit<Stop, 'title'> & { title: string | null })[] } | null };
/** One line of the card: an option under its number, or a stop of an evening under its time. */
type Item = { lead: string; title: string; meta: string; deal: Deal };

/** The stops of a yes/no evening that are still on, in order. No votes, no names, as on every card. */
const stopsOf = (plan: CardPlan) => (plan.evening?.stops ?? []).flatMap((s) => (s.title === null ? [] : [{ ...s, title: s.title }]));
const dayOf = (plan: CardPlan) => cardDay(plan.evening ? stopsOf(plan).map((s) => s.at) : plan.options.filter((o) => !o.cancelled).map((o) => o.startsAt), CITY_TZ);

/** The plum deal mark of the feed's cards: "4+ Runde aufs Haus". `deal` is already the planner's wording (under 18: alcohol-free). */
function DealMark({ deal, size, lead, pad, radius, top }: { deal: NonNullable<Deal>; size: number; lead: number; pad: string; radius: number; top: number }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: Math.round(size / 3), marginTop: top, padding: pad, borderRadius: radius, backgroundColor: PLUM, color: '#FFFFFF', fontSize: size, lineHeight: 1.2, maxWidth: '100%' }}>
      <div style={{ fontFamily: 'Unbounded', fontSize: lead, flexShrink: 0 }}>{`${deal.minGroupSize}+`}</div>
      <div style={{ display: 'block', lineClamp: 1, flexShrink: 1 }}>{perkText(deal.perk)}</div>
    </div>
  );
}

/** The ink dot with an option's number; a stop's time makes it a pill of a fixed width, so the text beside it has one too. */
function Lead({ text, dot, size }: { text: string; dot: number; size: number }) {
  return (
    <div style={{ display: 'flex', flexShrink: 0, width: leadWidth(text, dot, size), height: dot, borderRadius: 999, backgroundColor: INK, color: FLAMINGO, alignItems: 'center', justifyContent: 'center', fontSize: size }}>
      {text}
    </div>
  );
}
const leadWidth = (text: string, dot: number, size: number) => (text.length > 2 ? size * 4 : dot);

/** 1200×630 for the link preview (WhatsApp crops nothing). An evening: its day and its stops with their times. */
function LinkCard({ plan }: { plan: CardPlan }) {
  const stops = stopsOf(plan).slice(0, 4);
  const options = plan.options.slice(0, 5);
  const firstDeal = stops.findIndex((s) => s.deal);
  const items: Item[] = plan.evening
    ? stops.map((s, i) => ({ lead: deTime(s.at, CITY_TZ), title: s.title, meta: '', deal: i === firstDeal ? s.deal : null }))
    : options.map((o, i) => {
        // A place as an option has a price level instead of a price, and no place line (its name is the title).
        const meta = [deWhen(o.startsAt, CITY_TZ), o.placeName, priceText(o) ?? formatPriceLevel(o.priceLevel)].filter(Boolean).join(' · ');
        return { lead: String(i + 1), title: o.title, meta: o.deal ? `${meta} · ab ${o.deal.minGroupSize}: ${perkText(o.deal.perk)}` : meta, deal: null };
      });
  return (
    <div style={{ width: 1200, height: 630, display: 'flex', flexDirection: 'column', padding: 64, color: INK, fontFamily: 'DM Sans', backgroundImage: ground('120% 90%'), position: 'relative' }}>
      <img src={WORDMARK} width={148} height={148 / WORDMARK_RATIO} style={{ marginBottom: 28 }} />
      <div style={{ display: 'flex', flexDirection: 'column', fontFamily: 'Unbounded', fontSize: 64, lineHeight: 1.02, marginBottom: 32 }}>
        {plan.evening && dayOf(plan) ? <div>{dayOf(plan)}</div> : null}
        <div>Wer ist mitda?</div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 820 }}>
        {items.map((item, i) => (
          <div key={i} style={{ display: 'flex', alignItems: item.deal ? 'flex-start' : 'center', gap: 16 }}>
            <Lead text={item.lead} dot={44} size={22} />
            <div style={{ display: 'flex', flexDirection: 'column', flex: 1, alignItems: 'flex-start' }}>
              <div style={{ fontFamily: 'Unbounded', fontSize: items.length > 3 ? 24 : 28, lineHeight: plan.evening ? '44px' : undefined, display: 'block', lineClamp: plan.evening ? 1 : undefined }}>{item.title}</div>
              {item.meta ? <div style={{ fontSize: 22, opacity: 0.75 }}>{item.meta}</div> : null}
              {item.deal ? <DealMark deal={item.deal} size={22} lead={20} pad="4px 12px" radius={10} top={0} /> : null}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const W = 1080;
const H = 1350;
const PAD = 64;
// Two sizes by the number of lines, as the link card has. Nothing on the card is set under 44 of 1080: the picture is
// about 260 pt wide in a chat bubble, and it has to read there without being opened.
const BIG = { gap: 30, dot: 88, title: [64, 54], meta: 50, deal: 48, pad: '10px 24px', radius: 18, top: 14 };
const SMALL = { gap: 26, dot: 74, title: [54, 46], meta: 46, deal: 44, pad: '8px 20px', radius: 16, top: 12 };
const LEAD = 44;
const TITLE = { fontFamily: 'Unbounded', lineHeight: 1.14, wordBreak: 'break-word' } as const;

/** 1080×1350, the picture of "Als Bild & Text teilen": the poster set taller. Without `full` it is as tall as its content (to measure). */
function ChatCard({ day, items, more, foot, s, full }: { day: string | null; items: (Item & { small: boolean })[]; more: string | null; foot: { text: string; size?: number }[]; s: typeof BIG; full: boolean }) {
  return (
    // Border-box: the renderer counts the padding on top of the size otherwise, and the foot would fall off the picture.
    <div style={{ width: W, height: full ? H : undefined, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', padding: PAD, color: INK, fontFamily: 'DM Sans', backgroundImage: ground('95% 46%') }}>
      <img src={WORDMARK} width={176} height={176 / WORDMARK_RATIO} />
      <div style={{ display: 'flex', flexDirection: 'column', fontFamily: 'Unbounded', fontSize: 98, lineHeight: 1.04, letterSpacing: '-0.01em', marginTop: 40 }}>
        {day ? <div>{day}</div> : null}
        <div>Wer ist mitda?</div>
      </div>
      {/* The lines share the height between headline and foot evenly, so no number of them leaves a hole. */}
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'space-evenly', gap: 26, padding: '26px 0' }}>
        {items.map((item, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: s.gap }}>
            <div style={{ display: 'flex', marginTop: -6 }}>
              <Lead text={item.lead} dot={s.dot} size={LEAD} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', flex: 1, alignItems: 'flex-start' }}>
              <div style={{ ...TITLE, fontSize: s.title[item.small ? 1 : 0], display: 'block', lineClamp: 2 }}>{item.title}</div>
              {item.meta ? <div style={{ fontSize: s.meta, lineHeight: 1.25, opacity: 0.85, marginTop: 4, display: 'block', lineClamp: 2 }}>{item.meta}</div> : null}
              {item.deal ? <DealMark deal={item.deal} size={s.deal} lead={44} pad={s.pad} radius={s.radius} top={s.top} /> : null}
            </div>
          </div>
        ))}
        {more ? <div style={{ fontSize: 46, lineHeight: 1.25, opacity: 0.85, marginLeft: leadWidth(items[0]?.lead ?? '', s.dot, LEAD) + s.gap }}>{more}</div> : null}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {foot.map((line) =>
          line.size ? (
            <div key={line.text} style={{ fontSize: line.size, lineHeight: 1.2, wordBreak: 'break-all' }}>{line.text}</div>
          ) : (
            <div key={line.text} style={{ fontSize: s.meta, lineHeight: 1.25, opacity: 0.85 }}>{line.text}</div>
          ),
        )}
      </div>
    </div>
  );
}

/**
 * The chat card as SVG. Satori cannot say how a text broke, so the card is measured with it: a title's lines by the
 * height of the title alone, the number of options that fit by the height of the whole card. `address`: where to vote,
 * without the scheme ("mitda.de/v/k3x9"): the picture cannot be tapped, so it has to be typed.
 */
async function chatCard(plan: CardPlan, address: string) {
  const fonts = await ready;
  const tall = async (node: ReactNode, width: number) => Number(/ height="([\d.]+)"/.exec(await satori(node, { width, fonts }))?.[1]);
  // One layout per text, size and width in this render: the counts and sizes tried below ask for the same titles again.
  const measured = new Map<string, Promise<number>>();
  const lines = (text: string, style: Record<string, string | number>, size: number, width: number) => {
    const key = `${style.fontFamily} ${size} ${width} ${text}`;
    const known = measured.get(key);
    if (known) return known;
    const n = tall(<div style={{ ...style, fontSize: size, width }}>{text}</div>, width).then((height) => Math.round(height / (size * Number(style.lineHeight))));
    measured.set(key, n);
    return n;
  };
  const oneLine = (text: string, size: number) => lines(text, { lineHeight: 1.2, fontFamily: 'DM Sans', wordBreak: 'break-all' }, size, W - 2 * PAD).then((n) => n <= 1);

  const day = dayOf(plan);
  const all: Item[] = plan.evening
    ? stopsOf(plan).map((s) => ({ lead: deTime(s.at, CITY_TZ), title: s.title, meta: [cardWhere(s), cardPrice(s)].filter(Boolean).join(' · '), deal: s.deal }))
    : plan.options.map((o, i) => ({ lead: String(i + 1), title: o.title, meta: optionMeta(o, day !== null, CITY_TZ), deal: o.cancelled ? null : o.deal }));
  // Two lines either way, so a long address costs no option: beside "Abstimmen:" at the biggest size that keeps it on
  // one line (a short code always does), else under one line that says both (a plan's long link, before it has a code).
  const fits = async (text: string) => ((await oneLine(text, 52)) ? 52 : (await oneLine(text, 48)) ? 48 : (await oneLine(text, 44)) ? 44 : null);
  const beside = await fits(`Abstimmen: ${address}`);
  const foot = beside ? [{ text: `Abstimmen: ${address}`, size: beside }, { text: 'Geht ohne App.' }] : [{ text: 'Abstimmen ohne App:' }, { text: address, size: (await fits(address)) ?? 44 }];

  // The first `count` lines with their titles fitted, as a card: measured without a height, then drawn `full` from the same lines.
  const build = async (count: number, s: typeof BIG) => {
    const rest = all.length - count;
    const items = await Promise.all(
      all.slice(0, count).map(async (item) => {
        const width = W - 2 * PAD - leadWidth(item.lead, s.dot, LEAD) - s.gap;
        const { text, small } = await fitTitle(item.title, 2, (title, down) => lines(title, TITLE, s.title[down ? 1 : 0], width));
        return { ...item, title: text, small };
      }),
    );
    const more = rest > 0 ? `+ ${rest} ${plan.evening ? (rest === 1 ? 'weiterer Stopp' : 'weitere Stopps') : 'weitere'} im Link` : null;
    return { day, items, more, foot, s };
  };
  // Up to four, as many as fit; up to three try the bigger size first. One line always goes on.
  for (let count = Math.min(4, all.length); ; count--) {
    for (const s of count <= 3 ? [BIG, SMALL] : [SMALL]) {
      const card = await build(count, s);
      if ((count <= 1 && s === SMALL) || (await tall(<ChatCard {...card} full={false} />, W)) <= H) return satori(<ChatCard {...card} full />, { width: W, height: H, fonts });
    }
  }
}

/** A plan's card as PNG: `portrait` for the chat, else the link preview. */
export async function planCard(plan: CardPlan, portrait: boolean, site = env.SITE_URL) {
  // The short code when the plan has one: the address is typed off the picture (SHARING.md "Short code").
  const address = `${site.replace(/^https?:\/\//, '').replace(/\/$/, '')}/v/${plan.code ?? plan.token}`;
  return toPng(portrait ? await chatCard(plan, address) : await satori(<LinkCard plan={plan} />, { width: 1200, height: 630, fonts: await ready }));
}

/** PNG of a plan's card, or null for an unknown token. */
export const render = internalAction({
  args: { token: v.string(), portrait: v.optional(v.boolean()) },
  handler: async (ctx, { token, portrait }): Promise<ArrayBuffer | null> => {
    const plan = await ctx.runQuery(api.plans.get, { token });
    if (!plan) return null;
    // Only the chat card shows the address; a plan from before the codes gets its one now.
    const code = portrait && !plan.code ? await ctx.runMutation(internal.plans.ensureCode, { token }) : plan.code;
    return planCard({ ...plan, code }, portrait === true);
  },
});

// ── Link preview pictures for event, place and site pages (docs/tech/SEO.md) ──────────────────────────────────────────

/** The site pages' cards, by path. Fixed copy: a request can never put its own words on our card. */
const PAGES: Record<string, { kicker: string; title: string; line: string }> = {
  '/hello': { kicker: 'Chemnitz', title: 'Was geht heute?', line: 'Events, Places und Gruppen-Deals, kostenlos und ohne Abo.' },
  // Renamed to /hello on 2026-12-14: pages already shared or cached still ask for this card.
  '/hallo': { kicker: 'Chemnitz', title: 'Was geht heute?', line: 'Events, Places und Gruppen-Deals, kostenlos und ohne Abo.' },
  '/about': { kicker: 'Über uns', title: 'Chemnitz ist nicht tot.', line: 'Man kriegt es nur nicht mit.' },
  '/for-places': { kicker: 'Für Places', title: 'Ihr Dienstag ist leer.', line: 'mitda bringt Gruppen an den Abenden, an denen Platz ist.' },
  '/partners': { kicker: 'Für Partner', title: 'Womit sind Sie mitda?', line: 'Mit einem Place, einem Event oder einer Marke.' },
  '/for-organizers': { kicker: 'Für Veranstalter', title: 'Eine entdeckt es. Alle kommen mit.', line: 'Events in mitda eintragen, kostenlos und ohne eigenen Place.' },
  '/for-brands': { kicker: 'Für Marken', title: 'Eine Runde geht auf Sie.', line: 'Ihr Produkt in der Hand ganzer Gruppen, statt im Feed.' },
  '/help': { kicker: 'Hilfe', title: 'Wo hängt’s?', line: 'Antworten zu Abstimmungen, Deals, Heimweg und Konto.' },
  '/press': { kicker: 'Presse', title: 'Alles für Ihren Artikel.', line: 'Texte, Fakten, Logos und Bilder zu mitda.' },
  '/changelog': { kicker: 'Was ist neu', title: 'Jede Version, kurz erklärt.', line: 'Was sich bei mitda ändert, für Gäste und Places.' },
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
    return bytes.byteLength > 5 * 1024 * 1024 || !drawable(new Uint8Array(bytes)) ? null : `data:${type};base64,${Buffer.from(bytes).toString('base64')}`;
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
          kicker: e.cancelled ? 'Abgesagt' : deDateTime(e.startsAt, CITY_TZ),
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
          kicker: [p.town || 'Chemnitz', formatPriceLevel(p.priceLevel)].filter(Boolean).join(' · '),
          title: p.name,
          line: next ? `Als Nächstes: ${next.title}` : p.address,
          image: p.noImage ? null : await photo(p.image),
        };
      }
    } else if (kind === 's' && Object.hasOwn(PAGES, id)) {
      card = { ...PAGES[id], image: null };
    }
    if (!card) return null;
    return toPng(await satori(<Poster {...card} />, { width: 1200, height: 630, fonts: await ready }));
  },
});

// ── Instagram story: a background and a sticker (docs/tech/SHARING.md "Story") ──────────────────────────────────────────

// 9:16 at 720 wide (was 1080 × 1920 until 2026-12-09): the photo is darkened and sits behind the sticker, and the
// smaller picture is drawn and encoded in about half the time (2.2 s → 1.2 s measured locally) at half the bytes. Instagram scales it to the screen.
const STORY_W = 720;
const STORY_H = 1280;
const STICKER_W = 720; // the card; the image is wider so the tilt and the shadow fit
const STICKER_PAD = 48;
const BAND_H = STICKER_W / 2; // the photo band in the feed's 2:1, so the owner's framing reads the same

type Crop = { x: number; y: number; zoom: number; fit?: 'fill' | 'whole' } | null;
type StoryCard = StoryCopy & { image: string | null; crop: Crop };

const focus = (crop: Crop) => (crop ? `${Math.round(crop.x * 100)}% ${Math.round(crop.y * 100)}%` : '50% 50%');

/** Width / height of a picture from `photo`, 0 when its header can't be read (then it is drawn unzoomed, as before). */
function shapeOf(dataUri: string) {
  // The size sits in the header; a JPEG's can come after a long profile, so more than a few bytes are looked at.
  const size = imageSize(Buffer.from(dataUri.slice(dataUri.indexOf(',') + 1, dataUri.indexOf(',') + 400_001), 'base64'));
  return size?.height ? size.width / size.height : 0;
}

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
  // A framed photo sits as in the feed's 2:1 card: zoomed, the focus point as near the middle as its edges allow.
  const shape = image ? shapeOf(image) : 0;
  const at = image && !whole ? placement(shape, STICKER_W / BAND_H, crop ?? { x: 0.5, y: 0.5, zoom: 1 }) : null;
  const px = (pct: string, of: number) => (parseFloat(pct) / 100) * of;
  // Always in pixels when the photo's shape is known: satori's own `cover` left a thin ink edge on the tilted card.
  const fitted = whole && shape > 0 ? { width: Math.min(STICKER_W, BAND_H * shape), height: Math.min(BAND_H, STICKER_W / shape) } : null;
  const box = at
    ? { left: px(at.left, STICKER_W), top: px(at.top, BAND_H), width: px(at.width, STICKER_W), height: px(at.height, BAND_H) }
    : fitted && { left: (STICKER_W - fitted.width) / 2, top: (BAND_H - fitted.height) / 2, ...fitted };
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
          // The photo is the band's background, not an <img> in it: satori clips a child picture with an upright box
          // while the card is tilted, which left ink wedges at the band's corners.
          <div
            style={{
              width: STICKER_W,
              height: BAND_H,
              display: 'flex',
              backgroundColor: INK,
              backgroundImage: `url(${image})`,
              backgroundRepeat: 'no-repeat',
              ...(box
                ? { backgroundSize: `${box.width}px ${box.height}px`, backgroundPosition: `${box.left}px ${box.top}px` }
                : { backgroundSize: whole ? 'contain' : 'cover', backgroundPosition: whole ? 'center' : focus(crop) }),
            }}
          />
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

/** The background as PNG. */
export const storyBackground = async (image: string | null, crop: Crop) => toPng(await satori(<StoryBackground image={image} crop={crop} />, { width: STORY_W, height: STORY_H, fonts: await ready }));

/** The sticker as PNG, as tall as its content. */
export const storySticker = async (card: StoryCard) => toPng(await satori(<StorySticker {...card} />, { width: STICKER_W + STICKER_PAD * 2, fonts: await ready }));

/**
 * PNG for `/story?k=e|r&id=…&p=bg|sticker`: an event (`e`) or an open round (`r`), or null for anything unknown, cancelled
 * or a crew round. Fixed German copy, like the share card: a request can never put its own words on it. `own`: with the
 * sentence the event's Place wrote for it (convex/posts.ts `used`).
 */
export const story = internalAction({
  args: { kind: v.string(), id: v.string(), part: v.string(), own: v.optional(v.boolean()) },
  handler: async (ctx, { kind, id, part, own }): Promise<ArrayBuffer | null> => {
    if ((kind !== 'e' && kind !== 'r') || (part !== 'bg' && part !== 'sticker')) return null;
    const round = kind === 'r' ? await ctx.runQuery(internal.story.round, { id }) : null;
    if (kind === 'r' && !round) return null;
    const e = await ctx.runQuery(api.events.get, { id: round ? round.eventId : id });
    if (!e || e.cancelled) return null;
    const image = e.noImage ? null : await photo(e.image);
    if (part === 'bg') return storyBackground(image, e.crop);
    const say = own && !round ? await ctx.runQuery(internal.posts.storyLine, { eventId: id }) : null;
    return storySticker({ ...storyCopy(e, round, say), image, crop: e.crop });
  },
});
