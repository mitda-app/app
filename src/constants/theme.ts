/**
 * Design tokens. Spec: docs/design/FOUNDATIONS.md and docs/design/MOTION.md — keep both in sync.
 * Components import tokens; screens import components. No visual literals outside this file.
 */
import '@/global.css';

import { isLiquidGlassAvailable } from 'expo-glass-effect';
import { Color } from 'expo-router';
import type { SymbolViewProps } from 'expo-symbols';
import { DynamicColorIOS, Platform, type ColorValue, type TextStyle } from 'react-native';
import { cubicBezier, Easing, useReducedMotion } from 'react-native-reanimated';

import { useColorScheme } from '@/hooks/use-color-scheme';

const ios = process.env.EXPO_OS === 'ios';

/** Native semantic color; web reads the CSS variable (light/dark via media query in global.css). */
const c = (iosColor: ColorValue, androidColor: ColorValue, webVar: string) =>
  Platform.select<ColorValue>({ ios: iosColor, android: androidColor, default: `var(--${webVar})` });

/**
 * The canvas carries a very subtle brand tint on iOS and web (owner, 2026-11-27): warm off-whites with ink text in
 * light, plum-blacks in dark. Android keeps Material You. `hc*`: Increase Contrast, which fixed colours don't get for free.
 * Web values live in global.css.
 */
const tint = (light: string, dark: string, androidColor: ColorValue, webVar: string, hcLight = light, hcDark = dark): ColorValue =>
  ios
    ? DynamicColorIOS({ light, dark, highContrastLight: hcLight, highContrastDark: hcDark })
    : Platform.select<ColorValue>({ android: androidColor, default: `var(--${webVar})` });

/** Static-safe semantic colors. They adapt to dark mode, contrast settings and (Android) Material You. */
export const colors = {
  background: tint('#FFFCFD', '#0D090B', Color.android.dynamic.surface, 'background'),
  groupedBackground: tint('#F8F3F5', '#070506', Color.android.dynamic.surfaceContainerLow, 'grouped-background'),
  surface: tint('#F7F1F4', '#1C1619', Color.android.dynamic.surfaceContainer, 'surface'),
  surfaceRaised: tint('#FFFFFF', '#2A2227', Color.android.dynamic.surfaceContainerHigh, 'surface-raised'),
  fill: tint('#EEE6EA', '#382F34', Color.android.dynamic.surfaceContainerHighest, 'fill'),
  label: tint('#2A0A1E', '#FFF5FA', Color.android.dynamic.onSurface, 'label', '#000000', '#FFFFFF'),
  secondaryLabel: tint('rgba(42, 10, 30, 0.64)', 'rgba(255, 245, 250, 0.64)', Color.android.dynamic.onSurfaceVariant, 'secondary-label', 'rgba(42, 10, 30, 0.85)', 'rgba(255, 245, 250, 0.85)'),
  tertiaryLabel: tint('rgba(42, 10, 30, 0.32)', 'rgba(255, 245, 250, 0.32)', Color.android.dynamic.outline, 'tertiary-label', 'rgba(42, 10, 30, 0.6)', 'rgba(255, 245, 250, 0.6)'),
  separator: tint('#E0D6DB', '#3A3035', Color.android.dynamic.outlineVariant, 'separator', '#8F7F87', '#8A7A82'),
  destructive: c(Color.ios.systemRed, Color.android.dynamic.error, 'destructive'),
} as const;

/** Brand palette: fixed on every platform (does not follow dynamic color). Roles: docs/design/BRAND.md#colour. */
const brandPalette = {
  // selected/onSelected: a picked chip, day, check or tab (ink on light, flamingo on dark). Blue (`accent`) is only the action.
  // dealText: plum as text, 5:1 on light surfaces; a lighter plum in dark (plum itself is 3:1 on dark surfaces).
  light: { accent: '#004AFD', onAccent: '#FFFFFF', accentContainer: '#FAC7E1', onAccentContainer: '#2A0A1E', deal: '#A5467C', onDeal: '#FFFFFF', dealText: '#A5467C', selected: '#2A0A1E', onSelected: '#FAC7E1' },
  dark: { accent: '#3A67FF', onAccent: '#FFFFFF', accentContainer: '#3A1430', onAccentContainer: '#FAC7E1', deal: '#A5467C', onDeal: '#FFFFFF', dealText: '#E58BBE', selected: '#FAC7E1', onSelected: '#2A0A1E' },
} as const;

/** Hook-only. Also re-renders on scheme change, which Android semantic colors need under React Compiler. */
export function useBrand() {
  return brandPalette[useColorScheme() === 'dark' ? 'dark' : 'light'];
}

/** MapLibre paint needs plain hex, not platform colors. Matches the OpenFreeMap positron/dark base styles. */
export const mapPalette = {
  light: { label: '#1C1C1E', halo: '#FFFFFF', pinStroke: '#FFFFFF' },
  dark: { label: '#FFFFFF', halo: '#000000', pinStroke: '#FFFFFF' },
} as const;
/** MapLibre pins (Android circles, web markers). A deal pin is bigger with a thicker ring: its colour is the category's. */
export const mapPin = { radius: 8, stroke: 2, dealRadius: 11, dealStroke: 3, dealScale: 1.3, focusRadius: 13, focusStroke: 3, focusScale: 1.6 } as const;
/**
 * A big site's area under its pin (EventMap, PinPicker): the pin's colour as a soft fill (`fill`: its opacity) with a thin
 * outline (`line`: its width). `mark`: the numbered dot of an entrance in the pin picker (radius, number size).
 */
export const mapArea = { fill: 0.16, line: 1.5, mark: 9, markText: 11 } as const;

/** Bundled in the root layout via useFonts; the key doubles as the family name on every platform. */
export const DISPLAY_FONT = 'Unbounded_800ExtraBold';
/** Body font on brand surfaces outside native screens (web vote page, BRAND.md "Type"). Web only. */
export const BRAND_BODY_FONT = 'DMSans_400Regular';
export const BRAND_BODY_FONT_BOLD = 'DMSans_700Bold';
/** Running text on a brand surface (vote page, the public site): DM Sans on the web, the system font on native. */
export const brandBody = process.env.EXPO_OS === 'web' ? ({ fontFamily: BRAND_BODY_FONT } as const) : undefined;
export const brandBodyBold = process.env.EXPO_OS === 'web' ? ({ fontFamily: BRAND_BODY_FONT_BOLD } as const) : undefined;

/**
 * Brand surface (BRAND.md "Reference look"): full-bleed flamingo with a plum corner, ink text, blue as the only action.
 * Used on the web vote page and share cards only. Fixed colours, same in dark mode, like a poster.
 */
/**
 * Category colours (BRAND.md "Category colours"): six families for the twelve categories. Poster colours, the same
 * in light and dark. `soft` = a large area (art background, a picked chip or sticker) with `on` (ink) text;
 * `strong` = a shape or a map pin, never text. Colour is never the only signal: the category mark or label stays.
 */
export const categoryColors = {
  pink: { soft: '#FAC7E1', strong: '#A5467C' },
  blue: { soft: '#C9D8FF', strong: '#004AFD' },
  violet: { soft: '#DDD0FF', strong: '#6B3FE0' },
  yellow: { soft: '#FFE9A3', strong: '#D99A00' },
  green: { soft: '#C6F0D6', strong: '#1F8F5F' },
  orange: { soft: '#FFD3B8', strong: '#E8591C' },
  /** Text and marks on any `soft`. */
  on: '#2A0A1E',
} as const;
export type CategoryFamily = Exclude<keyof typeof categoryColors, 'on'>;
/** Text and fills on a fixed soft colour (a detail page's title block): ink in light and dark, like a poster. */
export const onSoft = { label: '#2A0A1E', secondaryLabel: 'rgba(42, 10, 30, 0.72)', fill: 'rgba(42, 10, 30, 0.08)' } as const;
export const categoryFamily: Record<string, CategoryFamily> = {
  party: 'pink',
  club: 'pink',
  music: 'blue',
  culture: 'violet',
  quiz: 'yellow',
  games: 'yellow',
  activity: 'yellow',
  sport: 'green',
  market: 'green',
  beergarden: 'green',
  bar: 'orange',
  cafe: 'orange',
};
/** The colours of the first known category; pink (the brand colour) when there is none. */
export function categoryColor(categories: readonly string[]) {
  const known = categories.find((k) => k in categoryFamily);
  return categoryColors[known ? categoryFamily[known] : 'pink'];
}

/**
 * Brand art (BRAND.md "The brand in the app"): the picture a card or page shows when the entry has no photo, in its
 * category colours. Events are light (soft ground), places are ink, so the kind still reads at a glance.
 */
export function brandArtFor(kind: 'event' | 'place', categories: readonly string[]) {
  const { soft, strong } = categoryColor(categories);
  return kind === 'event'
    ? { bg: soft, shape: strong, dot: categoryColors.on, icon: categoryColors.on }
    : { bg: categoryColors.on, shape: strong, dot: soft, icon: soft };
}
/** `pill` = the kind pill that sits on top of a picture (also used over photos). */
export const brandArt = {
  pill: { event: { bg: '#2A0A1E', fg: '#FAC7E1' }, place: { bg: '#FAC7E1', fg: '#2A0A1E' } },
  /** Deal sticker: plum with a white edge, so it holds on any photo or art. */
  sticker: { bg: '#A5467C', fg: '#FFFFFF', edge: '#FFFFFF' },
  /** Social-proof sticker ("Neu", "Geheimtipp"): flamingo with ink text and the same white edge, tilted the other way. */
  proofSticker: { bg: '#FAC7E1', fg: '#2A0A1E', edge: '#FFFFFF' },
  /** Photo credit tag on a free stock photo: dark scrim so it reads on any picture. */
  credit: { bg: 'rgba(0, 0, 0, 0.55)', fg: '#FFFFFF' },
} as const;

/**
 * The sign of the night on a live deal and in Mein Place (docs/tech/MANAGE.md "Redemption"). Keys from convex/lib/sign.ts.
 * Bright and far apart so staff tell them apart at a glance in a dark bar; the same in light and dark. Ink sits on all of them.
 */
export const signColors = {
  mint: '#8FE3C0',
  yellow: '#FFD84D',
  orange: '#FF9A4D',
  sky: '#7CC7FF',
  violet: '#B79BFF',
  red: '#FF6B6B',
  lime: '#C6F24E',
  white: '#FFFFFF',
} as const;

export const brandSurface = {
  ink: '#2A0A1E',
  flamingo: '#FAC7E1',
  plum: '#A5467C',
  blue: '#004AFD',
  onBlue: '#FFFFFF',
  /** Translucent white for cards on the flamingo surface. */
  card: 'rgba(255, 255, 255, 0.55)',
  cardSelected: '#FFFFFF',
  gradient: 'radial-gradient(120% 90% at 100% 100%, #A5467C 0%, #D98BB5 35%, #FAC7E1 70%)',
  /** Under a page of text (the vote page): the same glow, but never darker than ink text can stand on. */
  gradientSoft: 'radial-gradient(120% 90% at 100% 100%, #EBAACD 0%, #FAC7E1 60%)',
  /** The deal: plum with an ink corner, white text (`onDeal`), the same in light and dark. The deal ticket's top and the live screen. */
  dealGradient: 'radial-gradient(120% 90% at 100% 100%, #2A0A1E 0%, #A5467C 75%)',
  sphere: 'radial-gradient(circle at 35% 35%, #ffd9ec, #A5467C 60%, #5a1d42)',
  sphereBlue: 'radial-gradient(circle at 35% 35%, #9fb6ff, #004AFD 65%, #00238a)',
  /** Text on an ink band (the start page's venue teaser): the dark poster's pair. */
  onInk: '#FAC7E1',
  onInkMuted: 'rgba(255, 240, 248, 0.92)',
} as const;

/**
 * Full-screen brand poster: sign-in and setup only (BRAND.md "Full-screen brand moments"). No chrome, seen once.
 * Light = the flamingo poster; dark = ink with a plum glow, flamingo text.
 */
const posterPalette = {
  light: { bg: '#FAC7E1', gradient: brandSurface.gradient, fg: '#2A0A1E', muted: 'rgba(42, 10, 30, 0.72)', card: 'rgba(255, 255, 255, 0.55)', on: '#2A0A1E', onFg: '#FAC7E1' },
  dark: {
    bg: '#2A0A1E',
    gradient: 'radial-gradient(120% 90% at 100% 100%, #A5467C 0%, #5A1D42 40%, #2A0A1E 75%)',
    fg: '#FAC7E1',
    muted: 'rgba(255, 240, 248, 0.92)',
    card: 'rgba(255, 255, 255, 0.1)',
    on: '#FAC7E1',
    onFg: '#2A0A1E',
  },
} as const;

/**
 * The public site's posters (hero, closing) follow the clock in Chemnitz (docs/tech/SITE.md "By the clock"): flamingo
 * by day, a plum dusk from `dusk` o'clock, the ink poster from `night` until `day`. Web only, as CSS variables set
 * before the first paint (src/screens/site/motion.tsx); native keeps the day poster. Ink text holds on every stop of
 * the dusk glow (6.8:1 on its darkest).
 */
export const sitePhase = { day: 6, dusk: 17, night: 21 } as const;
export const sitePoster = {
  day: { bg: '#FAC7E1', glow: brandSurface.gradientSoft, fg: '#2A0A1E', muted: 'rgba(42, 10, 30, 0.72)', fill: 'rgba(42, 10, 30, 0.08)', card: 'rgba(255, 255, 255, 0.55)' },
  dusk: {
    bg: '#FAC7E1',
    glow: 'radial-gradient(130% 100% at 100% 100%, #D98BB5 0%, #F0B0D0 45%, #FAC7E1 80%)',
    fg: '#2A0A1E',
    muted: 'rgba(42, 10, 30, 0.72)',
    fill: 'rgba(42, 10, 30, 0.08)',
    card: 'rgba(255, 255, 255, 0.55)',
  },
  night: { bg: posterPalette.dark.bg, glow: posterPalette.dark.gradient, fg: posterPalette.dark.fg, muted: posterPalette.dark.muted, fill: 'rgba(255, 240, 248, 0.12)', card: posterPalette.dark.card },
} as const;
/** Colours on a site poster: the phase's on the web (CSS variables), the day poster's on native. `OnSoft` value `'poster'` gives text these. */
export const onPoster =
  process.env.EXPO_OS === 'web'
    ? ({ bg: 'var(--site-bg)', glow: 'var(--site-glow)', label: 'var(--site-fg)', secondaryLabel: 'var(--site-muted)', fill: 'var(--site-fill)', card: 'var(--site-card)' } as const)
    : ({ bg: sitePoster.day.bg, glow: undefined, label: sitePoster.day.fg, secondaryLabel: sitePoster.day.muted, fill: sitePoster.day.fill, card: sitePoster.day.card } as const);

/** Hook-only, like useBrand. `on`/`onFg` = a selected sticker chip. */
export function usePoster() {
  return posterPalette[useColorScheme() === 'dark' ? 'dark' : 'light'];
}

/** Sign-in buttons follow Apple's and Google's own button rules (colours, logo, wording), so they're not brand colours. */
export const providerButton = {
  apple: { light: { bg: '#000000', fg: '#FFFFFF', border: '#000000' }, dark: { bg: '#FFFFFF', fg: '#000000', border: '#FFFFFF' } },
  google: { light: { bg: '#FFFFFF', fg: '#1F1F1F', border: '#747775' }, dark: { bg: '#131314', fg: '#E3E3E3', border: '#8E918F' } },
} as const;

/** Interest stickers sit slightly crooked; a picked one straightens up. */
/** Interest stickers on the account card run as a one-line marquee, in points per second. */
export const marquee = { speed: 28 } as const;

export const stickerTilt = ['-3deg', '2deg', '-1.5deg', '3deg', '-2deg', '1.5deg'] as const;
/** …and bob gently, each on its own beat (`period` + index × `stagger`). `cascade`: average gap between stickers when all get picked at once.
 * `off`/`on`: a picked sticker grows ~6 %. Both stay below 1 so the text is only ever scaled down (scaling up blurs it). */
export const stickerFloat = { rise: 4, sway: 1.5, period: 2600, stagger: 230, cascade: 70, off: 0.93, on: 0.99 } as const;

/** Text roles: iOS = HIG text styles, Android/web = M3 roles. Sizes scale with the user's text size. */
export const type = {
  display: { fontFamily: DISPLAY_FONT, fontSize: ios ? 34 : 36, lineHeight: ios ? 41 : 44, letterSpacing: -0.5 },
  /** The poster headline on sign-in and setup ("Bist du mitda?", "Lena ist mitda."). */
  poster: { fontFamily: DISPLAY_FONT, fontSize: 44, lineHeight: 50, letterSpacing: -1 },
  /** Brand display font at a smaller size: deal headline, card hero lines. */
  displaySmall: { fontFamily: DISPLAY_FONT, fontSize: 24, lineHeight: 28, letterSpacing: -0.3 },
  /** Brand display font for short numbers: the time on feed cards ("ticket stub"). */
  displayStub: { fontFamily: DISPLAY_FONT, fontSize: 17, lineHeight: 22, letterSpacing: -0.2 },
  title: ios ? { fontSize: 22, lineHeight: 28, fontWeight: '700' } : { fontSize: 24, lineHeight: 32, fontWeight: '400' },
  headline: ios ? { fontSize: 17, lineHeight: 22, fontWeight: '600' } : { fontSize: 16, lineHeight: 24, fontWeight: '500' },
  body: ios ? { fontSize: 17, lineHeight: 22 } : { fontSize: 16, lineHeight: 24 },
  subhead: ios ? { fontSize: 15, lineHeight: 20 } : { fontSize: 14, lineHeight: 20 },
  label: ios ? { fontSize: 15, lineHeight: 20, fontWeight: '600' } : { fontSize: 14, lineHeight: 20, fontWeight: '500' },
  caption: { fontSize: 12, lineHeight: 16 },
  /** Pills and stickers on pictures. */
  captionStrong: { fontSize: 12, lineHeight: 16, fontWeight: '600' },
} as const satisfies Record<string, TextStyle>;

// A size that grows with the window on the web (CSS clamp, which react-native-web passes through); native gets `native`.
const fluid = (min: number, vw: number, max: number, native: number) =>
  (process.env.EXPO_OS === 'web' ? `clamp(${min}px, ${vw}vw, ${max}px)` : native) as number;
/**
 * The public site's type (/hallo, /about, /for-places; docs/tech/SITE.md), passed as `style` on a display variant.
 * `shout`: the one-word answer ("Doch."). `pitch`: a page's or a band's headline, short lines only.
 */
export const siteType = {
  shout: { fontFamily: DISPLAY_FONT, fontSize: fluid(64, 17, 176, 64), lineHeight: fluid(68, 17.5, 180, 68), letterSpacing: -2 },
  pitch: { fontFamily: DISPLAY_FONT, fontSize: fluid(28, 5, 48, 34), lineHeight: fluid(34, 6, 58, 41), letterSpacing: -0.5 },
  /** The one paragraph under a page's headline. Set with `brandBody`. */
  lead: { fontSize: fluid(17, 2.1, 22, 17), lineHeight: fluid(25, 3.1, 32, 22) },
} as const;
/**
 * The site's layout: `band` = room above and below a band, `measure` = the widest a line of running text gets,
 * `column` / `wide` = the narrowest a step tile / an answer gets before the row wraps (so the layout needs no
 * window width and renders the same on the server), `rail` = the room kept for the event rail while it loads.
 */
/**
 * The Chemnitz photo card (src/screens/site/city.tsx): how tall it stands and the ink scrim its text sits on. The scrim
 * keeps flamingo text above 7:1 over the brightest part of the photo it covers.
 */
export const siteCity = {
  minHeight: fluid(420, 48, 620, 420),
  scrim: 'linear-gradient(180deg, rgba(42,10,30,0) 25%, rgba(42,10,30,.55) 55%, rgba(42,10,30,.92) 100%)',
  scrimNative: 'rgba(42,10,30,0.6)',
  /** px the photo reaches past the card above and below: room for its parallax (`para` -4 = 48 px each way). */
  drift: 56,
} as const;

export const site = { band: fluid(48, 7, 88, 48), measure: 600, column: 260, wide: 360, rail: 216 } as const;

/**
 * The public site's motion (MOTION.md "The public site"), written as CSS so the server's HTML already plays it.
 * `rise` px a block travels in, `enter` ms of an entrance, `beat` ms between the hero's pieces, `float` ms of a sticker's
 * bob (one way) and `bob` px of it, `ticker` ms per event in the live ticker, `lift` px a card rises under the pointer.
 * `depth`: px of parallax per step of a `para` / `sink` node's depth; `sinkOver`: the px of scrolling the hero's sink runs over.
 */
export const siteMotion = {
  rise: 28,
  enter: 700,
  beat: 110,
  float: 2600,
  bob: 6,
  ticker: 4500,
  lift: 6,
  depth: 12,
  sinkOver: 900,
  out: 'cubic-bezier(0.23, 1, 0.32, 1)',
  pop: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
} as const;

/**
 * The phone that tells a "how it works" on the public site (src/screens/site/phone.tsx). `screen` × `height`: the room a
 * screen is drawn for; the frame keeps the width and gives up height on a short window, never below `min`. `bezel` and
 * `radius`: the body around it, `shadow` under it. `top`: where it sticks, `gap` to the step under it. `card`: the least
 * height of a step's card on a phone (the frame takes what is left of the window). `dwell`: how far apart the steps
 * are, in % of the window's height (the scrolling one screen gets), `last` the same for the last one on a phone, `lead`
 * how far before its place a rising card takes over there. `wide`: from this window width on the steps stand beside
 * the phone, which gets a column `rail` wide. `swap` / `leave` ms, `travel` px and `blur` px of a screen coming and going,
 * `beat` ms between the pieces of a screen's own arrival. `mark`: a progress dot.
 */
export const sitePhone = {
  screen: 280,
  height: 560,
  min: 320,
  bezel: 8,
  radius: 44,
  shadow: '0 24px 48px rgba(42, 10, 30, 0.2)',
  top: 16,
  gap: 12,
  card: 208,
  dwell: 24,
  last: 12,
  lead: 30,
  wide: 900,
  rail: 400,
  swap: 320,
  leave: 180,
  travel: 10,
  blur: 6,
  beat: 90,
  mark: 6,
  stepTitle: { fontFamily: DISPLAY_FONT, fontSize: fluid(24, 2.6, 36, 24), lineHeight: fluid(28, 3.1, 42, 28), letterSpacing: -0.3 },
  stepBody: { fontSize: fluid(16, 1.5, 20, 16), lineHeight: fluid(24, 2.2, 30, 24) },
} as const;

/**
 * The start page's hero (src/screens/site/hero.tsx): it runs through objections, stamps "Doch." onto each and proves it
 * with a real event. `hold` ms an objection stays. One change, in ms from its start: the old line, "Doch." and the old
 * proof fade over `leave`, then the new line rises `shift` em over `ask`, "Doch." is stamped again at `land` and the
 * proof is thrown on at `card` over `throw`, from `drop` px above and `spin`° more crooked. `fade`: each half of the
 * plain swap under Reduce Motion. `shout`: "Doch." is set as wide as its column: `em` = the room one of its letters
 * gets ("Doch." takes 0.70 each, "There is." 0.57), `max` px its cap, `leading` its line height. `split`: the window
 * width from which the proof sits beside the text, `proof` px wide or `share` of the row when that is less, `gap`
 * between the two. `aspect` / `aspectWide`: its picture below and from `split`; `lean`: the share of its tilt a proof keeps below `split`, where it is as wide
 * as the page. `bar`: a selector segment's thickness, `track`: the opacity of one that is not picked (3:1 on every poster).
 */
export const siteHero = {
  hold: 4500,
  leave: 110,
  ask: 320,
  shift: 0.3,
  land: 200,
  card: 320,
  throw: 450,
  drop: 20,
  spin: 5,
  fade: 120,
  shout: { em: 0.74, max: 176, leading: 1.04 },
  split: 720,
  proof: 400,
  share: 0.42,
  gap: 56,
  aspect: 1.9,
  aspectWide: 1.25,
  lean: 0.6,
  bar: 4,
  track: 0.7,
} as const;

/**
 * "Worauf hast du Lust?" on the start page (src/screens/site/picks.tsx): stickers that filter a shelf of cards.
 * `cluster` / `shelf`: the narrowest the stickers and the shelf get before the shelf wraps under them. `card`: the room
 * every card keeps (picture, why, two title lines, when), so no sticker changes the shelf's height. `edge`: a picked
 * sticker's ink edge. `grab`: px a pointer travels before it holds the sticker instead of pressing it; `press`: its size
 * under a press. `fade`: px over which the shelf runs out at a column's edge on a desktop. `tilt`: degrees a card leans
 * under the pointer.
 */
export const sitePicks = { cluster: 320, shelf: 520, card: 258, edge: 2, grab: 8, press: 0.97, fade: 56, tilt: 0.6 } as const;

/**
 * What the three site pages share (src/screens/site/shell.tsx, about, venues, week, venue-screens).
 * `type`: `closing` = "Bist du mitda?" on the last poster, `statement` = a page's own headline on its hero poster,
 * `answer` = the answer of an objection ("Nein."). `quote` = a statement of a few sentences (/about's why). `band`: a band's room above and below when it is not the default
 * (`site.band`), so the page gets a rhythm. `pitch`: the widest a display headline runs.
 * `reveal`: a block fades in over the first `span` px of its way into the window (`gap` px later per place in a row),
 * rising `rise` px: short, so nothing is half-transparent while it is read. `to` / `step`: the same as a share of the
 * way, for a browser that takes no lengths there. `land`: the answer comes down onto its line from `drop` em above,
 * tilted `tilt`° and at `from` of its size, over `span` px (`to` %).
 * `hand`: it leans up to `lean`° and `shift` px toward a pointer within `reach` px, catching up over `ms`.
 * `link`: the chevron's nudge in px, the underline's thickness and its opacity under the pointer, both over `ms`.
 * `ring`: the focus ring. `week`: the empty Tuesday (week.tsx): most dots in a column, the dot's widest size, how far
 * one drops in, its starting size, `beat` ms between two of the group and `wait` before the first, how faint the other
 * evenings' dots and names are, and when the group arrives: once the picture is whole in the window, one every `gap`
 * px of scrolling, each over `span` px (`range`: the same in % of `cover`, for a browser that takes no lengths there).
 * `mock`: the venue page's phone screens (venue-screens.tsx): the side of the sign's colour square.
 * `faq`: the accordion (shell.tsx `Faq`): how long an answer takes to open or close, and the question's type.
 */
export const siteShell = {
  type: {
    closing: { fontFamily: DISPLAY_FONT, fontSize: fluid(52, 15, 104, 52), lineHeight: fluid(56, 16, 110, 56), letterSpacing: -2 },
    statement: { fontFamily: DISPLAY_FONT, fontSize: fluid(36, 9.6, 88, 40), lineHeight: fluid(42, 11, 96, 46), letterSpacing: -1.5 },
    answer: { fontFamily: DISPLAY_FONT, fontSize: fluid(26, 4.4, 36, 28), lineHeight: fluid(32, 5.4, 44, 34), letterSpacing: -0.5 },
    quote: { fontFamily: DISPLAY_FONT, fontSize: fluid(24, 2.9, 40, 26), lineHeight: fluid(32, 3.8, 50, 34), letterSpacing: -0.5 },
  },
  band: { tight: fluid(32, 4.5, 56, 32), loose: fluid(64, 10, 128, 64) },
  pitch: 760,
  reveal: { span: 120, gap: 16, to: 14, step: 2, rise: 20 },
  land: { drop: 0.5, tilt: -4, from: 0.92, span: 150, to: 18 },
  hand: { lean: 7, shift: 6, reach: 480, ms: 900 },
  link: { nudge: 4, bar: 2, hover: 0.4, ms: 200 },
  ring: { width: 2, offset: 3 },
  /** /about's sofa for two (the stand-in for a photo of the founders), at most this wide. */
  sofa: 200,
  /** Height of the error pages' street art (screens/site/lost.tsx): the tall sign, the squat cone. */
  lost: { sign: 220, cone: 160 },
  faq: { ms: 320, q: { fontSize: fluid(18, 1.6, 22, 18), lineHeight: fluid(24, 2.1, 30, 24) } },
  week: { rows: 6, dot: 40, drop: 14, from: 0.9, beat: 140, wait: 600, quiet: 0.35, label: 0.7, gap: 40, span: 80, range: { from: 30, step: 4, span: 8 } },
  mock: { swatch: 64 },
} as const;

/**
 * The departures board of tonight on the start page (src/screens/site/board.tsx).
 * Type: a row's `time` (display font), `title` and `place`; they grow with the window. `pad` = room above and below a row.
 * Columns: `timeColumn` wide on every window; from `columns` px of window width a row is one line, with `dayColumn`
 * for the weekday, `gap` between what and where and `statusColumn` at the end.
 * Colours on ink: `line` = the hairline between rows, `quiet` = the place and the column heads (5.6:1), `lit` = the row
 * under the pointer, the finger or the focus.
 * The split-flap: a cell turns away in `out` ms, the next one falls in over `in` ms (`over`° past flat, then it
 * settles), `cell` ms after its left neighbour and `rowCells` cells after the row above, at most `steps` cells late.
 * `depth` px of perspective. A page of rows stands for `page` ms.
 */
export const siteBoard = {
  time: { fontFamily: DISPLAY_FONT, fontSize: fluid(22, 2.3, 28, 22), lineHeight: fluid(28, 3, 36, 28), letterSpacing: -0.3 },
  title: { fontSize: fluid(17, 1.7, 21, 17), lineHeight: fluid(24, 2.4, 30, 22) },
  place: { fontSize: fluid(15, 1.5, 19, 15), lineHeight: fluid(20, 2.4, 30, 20) },
  pad: fluid(14, 1.5, 20, 14),
  timeColumn: fluid(96, 11, 156, 96),
  columns: 720,
  dayColumn: 36,
  gap: 32,
  statusColumn: 120,
  line: 'rgba(250, 199, 225, 0.22)',
  quiet: 'rgba(250, 199, 225, 0.64)',
  lit: 'rgba(255, 240, 248, 0.1)',
  out: 130,
  in: 440,
  over: 12,
  settle: 'ease-in-out',
  cell: 24,
  rowCells: 3,
  steps: 32,
  depth: 500,
  page: 6000,
} as const;

export const space = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;
export const radius = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28, full: 9999 } as const;
export const shadow = { floating: '0 4px 16px rgba(0, 0, 0, 0.12)', sticker: '0 2px 6px rgba(0, 0, 0, 0.18)' } as const;
/** Events outside the viewer's age (docs/tech/AGE.md): greyed, still tappable, always with the age badge. */
export const unfitOpacity = 0.5;
/** Initials bubbles for people (src/components/avatar-stack.tsx). `overlap` is the share of the diameter a bubble covers of its neighbour. */
export const avatar = { size: { sm: 24, md: 32, lg: 44 }, overlap: 0.28, ring: 2 } as const;
/** Width of a card in the feed's picks rail: one and a half cards show on a phone, so it reads as scrollable. */
export const railCard = 232;
/** Max width of the web's "mitda als App" card (src/components/app-banner.tsx). */
export const appBanner = 480;
/** The lead card on Entdecken: `aspect` of its picture (width / height). */
export const leadCard = { aspect: 1.25 } as const;
/** A row of Entdecken's timeline: least width of the time column (so thumbnails line up) and the square thumbnail's side. */
export const timelineRow = { time: 60, thumb: 52 } as const;
/**
 * Scroll-linked parallax (the lead card's picture): the picture is drawn `scale` times too large and moves at
 * `factor` of the scroll, never further than the extra room. Off under Reduce Motion.
 */
export const parallax = { factor: 0.12, scale: 1.16 } as const;
/** The edge-to-edge picture of an event or place page (`DetailPage`), width / height. */
export const detailHero = 4 / 3;
/** The same spot without a photo: a short brand band, so the page starts with its title instead of a placeholder. */
export const detailArt = 2;
/** iOS: side margin of the floating action bar of `DetailPage`, so it is as wide as the system's floating tab bar. */
export const actionBarInset = 21;
/** Pläne tab cards (src/screens/plans): picture shapes as width / height, and the height of a vote card's share bar. */
export const planCard = { hero: 1.8, poster: 1.6, strip: 3.2, bar: 6, thumb: 56 } as const;
export const MaxContentWidth = 720;
/** Dashboard on wide web: from this window width on, list and detail sit side by side (docs/tech/MANAGE.md). */
export const WideBreakpoint = 1000;
export const MaxWideWidth = 1240;
/** Web only: room for the floating tab pill at the bottom (global.css). Native tab bars inset scroll views themselves. */
export const tabBarInset = process.env.EXPO_OS === 'web' ? 72 : 0;
// shortcut: the native tab bar's height is the platform default (iOS 49 pt, Material 80 dp), not measured; measure it if a tab bar ever changes size.
export const nativeTabBar = process.env.EXPO_OS === 'ios' ? 49 : process.env.EXPO_OS === 'android' ? 80 : tabBarInset;

/** Native chrome only: no custom bar backgrounds, so iOS draws Liquid Glass + scroll-edge effects. Shared by every Stack. */
export const stackScreenOptions = {
  headerBackButtonDisplayMode: 'minimal',
  headerTransparent: ios,
  headerShadowVisible: false,
  headerLargeTitleShadowVisible: false,
  headerLargeStyle: { backgroundColor: 'transparent' },
  contentStyle: { backgroundColor: colors.background },
} as const;

/** Reduce Motion (MOTION.md §6): pushes and modals cross-fade instead of sliding. Every Stack takes its options from here. */
export function useStackScreenOptions() {
  return useReducedMotion() ? ({ ...stackScreenOptions, animation: 'fade' } as const) : stackScreenOptions;
}

/** iOS 26+: the system draws the sheet as Liquid Glass when our content has no background of its own. */
export const liquidGlass = ios && isLiquidGlassAvailable();
export const glassSheet = liquidGlass;

/** Every sheet route (COMPONENTS.md "Sheet"): fits its content, has a grabber, and the OS owns the transition. */
export const sheetScreenOptions = {
  headerShown: false,
  presentation: 'formSheet',
  sheetAllowedDetents: 'fitToContents',
  sheetGrabberVisible: true,
  animation: 'default',
  ...(glassSheet && { contentStyle: { backgroundColor: 'transparent' } }),
} as const;

/** Minimum touch target: 44pt iOS, 48dp Android. */
export const touchTarget = ios ? 44 : 48;

/** Control heights. `sm`: chips and pills (hitSlop makes up the touch target). `md`: buttons. `lg`: brand-screen buttons and inputs, steppers' hero buttons. */
export const control = { sm: touchTarget - space.sm, md: touchTarget, lg: touchTarget + space.sm, slop: space.xs } as const;

/** `hold`: HoldToConfirm fill. `toast` / `toastUndo`: how long a toast stays (with an undo the user has to decide and reach). */
export const duration = { press: 120, small: 180, enter: 250, image: 200, hold: 1200, toast: 4000, toastUndo: 8000 } as const;

/**
 * How far content travels when it comes in place of other content (`Swap`). `text`: a label, count or subtitle rises this far.
 * `title`: a display title glides in this far from the side its day lies on.
 */
export const shift = { text: 8, title: 24 } as const;

/** Arrival pop (`Pop`): text and cards grow from `from` to 1 and never past it; brand art (hand, stickers) may overshoot to `art`. */
export const pop = { from: 0.92, art: 1.06 } as const;

/** Pinned title bar of a tab root (`TitledScreen`). `blur`: the frosted bar on web. `gap`: room between the bar and the first content. */
export const titleBar = { blur: 16, gap: space.md } as const;

/**
 * Arriving content (MOTION.md §3): the first `max` rows come in `gap` ms apart, rising by `rise`.
 * Map pins pop in from the city centre outwards in at most `pinSteps` steps of `gap`, however many there are.
 */
export const stagger = { gap: 50, max: 5, rise: 16, pinSteps: 12 } as const;

/**
 * The Überrasch mich shuffle (MOTION.md "Delight moments"): cards gather into a deck, the deck riffles, new cards are dealt.
 * ms: gather/deal stagger per card, how long gathering takes (then the page may scroll under the deck), one riffle, shortest shuffle (first load is shorter: nothing to gather).
 * deck: card-back size and count, how far the halves part, how high the cut lifts, tilt in degrees.
 */
export const shuffle = {
  gatherStagger: 30,
  gather: 350,
  dealStagger: 70,
  riffle: 380,
  min: 1100,
  minFirst: 700,
  deck: { w: 96, h: 132, cards: 5, spread: 38, lift: 22, tilt: 8, fan: 2 },
} as const;

/** "More this way" on a horizontal scroller: how wide the content fades out at an edge (`EdgeMask`), and over how many points of scrolling the chevron and that fade come in. `inset`: the chevron's distance from the edge it floats over. */
export const scrollHint = { fade: 32, inset: space.sm } as const;

/** The hand's wave (src/components/waving-hand.tsx); haptic.wave pulses on the same beat. */
export const wave = { beat: 180, angles: [-14, 12, -8, 0] } as const;

/**
 * The blob crew floating (src/components/story-card.tsx): one full loop in ms on a sine (no easing turns), how far each
 * blob rises and sways in points, and its tilt in degrees. Blobs run a third of a loop apart.
 */
export const float = { ms: 4800, rise: 5, sway: 2, tilt: 2.5 } as const;

/** Swiping a dismissible card away (MOTION.md §4): past this share of its width, or flung faster than this (pt/s). */
export const swipeAway = { distance: 0.35, velocity: 800 } as const;

export const ease = {
  out: Easing.bezier(0.23, 1, 0.32, 1),
  inOut: Easing.bezier(0.77, 0, 0.175, 1),
  /** For Reanimated CSS transitions (`transitionTimingFunction`). */
  cssOut: cubicBezier(0.23, 1, 0.32, 1),
  /** Overshoots by ~10 % and settles: the pop of a picked sticker. */
  cssPop: cubicBezier(0.34, 1.56, 0.64, 1),
} as const;

// Android = official M3 tokens (ratio/stiffness) as damping = ratio·2·√stiffness at mass 1; iOS ≈ SwiftUI presets.
export const spring = {
  fast: ios ? { duration: 300, dampingRatio: 0.9 } : { stiffness: 1400, damping: 67.3, mass: 1 },
  default: ios ? { duration: 500, dampingRatio: 0.9 } : { stiffness: 700, damping: 47.6, mass: 1 },
  slow: ios ? { duration: 650, dampingRatio: 1 } : { stiffness: 300, damping: 31.2, mass: 1 },
  expressiveFast: ios ? { duration: 350, dampingRatio: 0.65 } : { stiffness: 800, damping: 33.9, mass: 1 },
  expressive: ios ? { duration: 500, dampingRatio: 0.7 } : { stiffness: 380, damping: 31.2, mass: 1 },
  effects: ios ? { duration: 250, dampingRatio: 1 } : { stiffness: 1600, damping: 80, mass: 1 },
} as const;

type IconName = Extract<SymbolViewProps['name'], object>;
const icon = (iosName: IconName['ios'], material: IconName['android']): IconName => ({ ios: iosName, android: material, web: material });

/** One place for every icon: SF Symbol on iOS, Material Symbol on Android/web. */
export const icons = {
  share: icon('square.and.arrow.up', 'share'),
  link: icon('link', 'link'),
  map: icon('map', 'map'),
  directions: icon('arrow.triangle.turn.up.right.diamond', 'directions'),
  transit: icon('tram.fill', 'directions_transit'), // "Wie komm ich heim?"
  walk: icon('figure.walk', 'directions_walk'), // a leg on foot (Überrasch mich)
  car: icon('car.fill', 'directions_car'), // a leg by car
  taxi: icon('car.fill', 'local_taxi'), // "Wie komm ich heim?" when nothing runs
  home: icon('house.fill', 'home'),
  location: icon('location.fill', 'my_location'),
  chevron: icon('chevron.right', 'chevron_right'),
  back: icon('chevron.left', 'arrow_back'), // over a detail page's picture, where the bar has no back button of its own
  deal: icon('tag.fill', 'sell'),
  tickets: icon('ticket', 'confirmation_number'),
  external: icon('arrow.up.right', 'open_in_new'),
  place: icon('mappin', 'place'),
  time: icon('clock', 'schedule'),
  group: icon('person.3.fill', 'groups'),
  cancelled: icon('calendar.badge.exclamationmark', 'event_busy'),
  empty: icon('moon.zzz', 'search_off'),
  offline: icon('wifi.slash', 'wifi_off'),
  vote: icon('checklist', 'how_to_vote'),
  checked: icon('checkmark.circle.fill', 'check_circle'),
  unchecked: icon('circle', 'radio_button_unchecked'),
  mail: icon('envelope', 'mail'),
  account: icon('person.crop.circle', 'account_circle'),
  image: icon('photo', 'image'),
  signOut: icon('rectangle.portrait.and.arrow.right', 'logout'),
  trash: icon('trash', 'delete'),
  search: icon('magnifyingglass', 'search'),
  bell: icon('bell', 'notifications'),
  settings: icon('gearshape', 'settings'),
  chart: icon('chart.bar', 'bar_chart'),
  edit: icon('pencil', 'edit'),
  eye: icon('eye', 'visibility'),
  eyeOff: icon('eye.slash', 'visibility_off'),
  qr: icon('qrcode', 'qr_code_2'),
  drop: icon('sparkles', 'auto_awesome'),
  filter: icon('line.3.horizontal.decrease', 'filter_list'),
  copy: icon('doc.on.doc', 'content_copy'),
  more: icon('ellipsis', 'more_horiz'),
  pause: icon('pause.fill', 'pause'),
  history: icon('clock.arrow.circlepath', 'history'),
  person: icon('person', 'person'),
  shield: icon('checkmark.shield', 'verified_user'),
  idCard: icon('person.text.rectangle', 'badge'),
  warning: icon('exclamationmark.triangle', 'warning'),
  help: icon('questionmark.circle', 'help'),
  add: icon('plus', 'add'),
  minus: icon('minus', 'remove'),
  calendar: icon('calendar', 'event'),
  repeat: icon('repeat', 'repeat'),
  store: icon('storefront', 'storefront'),
  admin: icon('shield', 'shield'),
  inbox: icon('tray', 'inbox'),
  bolt: icon('bolt', 'bolt'),
  addToPlan: icon('plus.circle', 'add_circle'),
  inPlan: icon('checkmark.circle.fill', 'check_circle'),
  close: icon('xmark', 'close'),
  plans: icon('hand.wave', 'waving_hand'),
  chevronDown: icon('chevron.down', 'keyboard_arrow_down'),
  check: icon('checkmark', 'check'),
  shuffle: icon('shuffle', 'shuffle'),
  keep: icon('pin', 'keep'), // "Behalten": a stop stays through "Neu mischen"
  kept: icon('pin.fill', 'keep'),
  // Social (docs/tech/SOCIAL.md).
  save: icon('bookmark', 'bookmark_add'),
  saved: icon('bookmark.fill', 'bookmark_added'),
  follow: icon('bell.badge', 'notification_add'),
  following: icon('bell.fill', 'notifications_active'),
  crew: icon('person.2.fill', 'group'),
  solo: icon('figure.wave', 'emoji_people'),
  flag: icon('flag', 'flag'),
  list: icon('list.bullet', 'list'),
  /** "Heute": something of yours is on today (iOS: pulses, MOTION.md "Symbol effects"). */
  live: icon('dot.radiowaves.left.and.right', 'sensors'),
  // Category marks on brand art (src/components/media.tsx).
  catQuiz: icon('questionmark.bubble.fill', 'quiz'),
  catMusic: icon('music.note', 'music_note'),
  catParty: icon('party.popper.fill', 'celebration'),
  catCulture: icon('theatermasks.fill', 'theater_comedy'),
  catSport: icon('figure.run', 'sports_soccer'),
  catGames: icon('gamecontroller.fill', 'sports_esports'),
  catActivity: icon('sparkles', 'local_activity'),
  catMarket: icon('basket.fill', 'shopping_basket'),
  catBar: icon('wineglass.fill', 'local_bar'),
  catClub: icon('music.mic', 'nightlife'),
  catBeergarden: icon('mug.fill', 'sports_bar'),
  catCafe: icon('cup.and.saucer.fill', 'local_cafe'),
} as const;

export const iconSize = { inline: 16, body: 20, button: 24, hero: 28, art: 44, illustration: 120 } as const;
