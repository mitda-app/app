/**
 * Design tokens. Spec: docs/design/FOUNDATIONS.md and docs/design/MOTION.md — keep both in sync.
 * Components import tokens; screens import components. No visual literals outside this file.
 */
import '@/global.css';

import { isLiquidGlassAvailable } from 'expo-glass-effect';
import { Color, DarkTheme, DefaultTheme, type AndroidDynamicMaterialColorType, type Theme } from 'expo-router';
import type { SymbolViewProps } from 'expo-symbols';
import { Appearance, DynamicColorIOS, Platform, type ColorValue, type TextStyle } from 'react-native';
import { cubicBezier, Easing, useReducedMotion } from 'react-native-reanimated';

import { useColorScheme } from '@/hooks/use-color-scheme';

import { groupOf, type Group } from '@convex/lib/categories';
import { brandArt, brandPalette, brandSurface, canvas, categoryColors, lightColors, onSoft, posterPalette, signColors } from './palette';

export { brandArt, brandSurface, categoryColors, lightColors, onSoft, signColors };
/** A state as a traffic light: `ok` green, `wait` yellow, `act` red (`ThumbIcon` `light`). */
export type Light = keyof typeof lightColors;

const ios = process.env.EXPO_OS === 'ios';
const web = process.env.EXPO_OS === 'web';
const android = process.env.EXPO_OS === 'android';

type Scheme = 'light' | 'dark';
/** iOS and web colours adapt by themselves; an Android one is read per scheme (see `colors`). */
type Semantic = ColorValue | ((scheme: Scheme) => ColorValue);

/** Material You needs Android 12; below it Material 3's baseline is purple, so the brand pairs stand in (PLATFORMS.md). */
const materialYou = android && Number(Platform.Version) >= 31;

/** Native semantic color; web reads the CSS variable (light/dark via media query in global.css). */
const c = (iosColor: ColorValue, role: keyof AndroidDynamicMaterialColorType, webVar: string): Semantic =>
  ios ? iosColor : android ? () => Color.android.dynamic[role] : `var(--${webVar})`;

/**
 * The canvas carries a very subtle brand tint on iOS and web (owner, 2026-11-27): warm off-whites with ink text in
 * light, plum-blacks in dark. Android keeps Material You (`role`). `hc*`: Increase Contrast, which fixed colours don't get for free.
 * Web values live in global.css.
 */
const tint = (light: string, dark: string, role: keyof AndroidDynamicMaterialColorType, webVar: string, hcLight = light, hcDark = dark): Semantic =>
  ios
    ? DynamicColorIOS({ light, dark, highContrastLight: hcLight, highContrastDark: hcDark })
    : android
      ? (scheme) => (materialYou ? Color.android.dynamic[role] : scheme === 'dark' ? dark : light)
      : `var(--${webVar})`;

const pair = (key: keyof typeof canvas.light) => [canvas.light[key], canvas.dark[key]] as const;
const semantic = {
  background: tint(...pair('background'), 'surface', 'background'),
  groupedBackground: tint(...pair('groupedBackground'), 'surfaceContainerLow', 'grouped-background'),
  surface: tint(...pair('surface'), 'surfaceContainer', 'surface'),
  surfaceRaised: tint(...pair('surfaceRaised'), 'surfaceContainerHigh', 'surface-raised'),
  fill: tint(...pair('fill'), 'surfaceContainerHighest', 'fill'),
  label: tint(...pair('label'), 'onSurface', 'label', '#000000', '#FFFFFF'),
  secondaryLabel: tint(...pair('secondaryLabel'), 'onSurfaceVariant', 'secondary-label', 'rgba(42, 10, 30, 0.85)', 'rgba(255, 245, 250, 0.85)'),
  tertiaryLabel: tint(...pair('tertiaryLabel'), 'outline', 'tertiary-label', 'rgba(42, 10, 30, 0.6)', 'rgba(255, 245, 250, 0.6)'),
  separator: tint(...pair('separator'), 'outlineVariant', 'separator', '#8F7F87', '#8A7A82'),
  destructive: c(Color.ios.systemRed, 'error', 'destructive'),
};
type SemanticColors = { readonly [K in keyof typeof semantic]: ColorValue };

/** Android: one scheme's values, read from Material You the first time that scheme is shown. */
const androidSchemes: Partial<Record<Scheme, SemanticColors>> = {};
function androidColors(): SemanticColors {
  const scheme: Scheme = Appearance.getColorScheme() === 'dark' ? 'dark' : 'light';
  return (androidSchemes[scheme] ??= Object.fromEntries(
    Object.entries(semantic).map(([key, value]) => [key, typeof value === 'function' ? value(scheme) : value]),
  ) as SemanticColors);
}

/**
 * Static-safe semantic colors. They adapt to dark mode, contrast settings and (Android) Material You.
 * Android has no adaptive colour value (a view keeps the colour it got), so every read returns the current scheme's and
 * the root layout remounts the screens when the scheme changes. Read them in render, never into a module constant
 * (a getter there, like `cardSurface`).
 */
export const colors: SemanticColors = android
  ? Object.defineProperties(
      {} as SemanticColors,
      Object.fromEntries(Object.keys(semantic).map((key) => [key, { enumerable: true, get: () => androidColors()[key as keyof SemanticColors] }])),
    )
  : (semantic as SemanticColors);

/**
 * A style object whose colour getters stay getters. React Native (dev builds) freezes every style it is handed and swaps
 * each getter for the value it had then, so a shared style would keep the first scheme's colours. A frozen object is
 * left alone.
 */
export const liveStyle = <T extends object>(style: T): T => Object.freeze(style);

/** On the web a palette is its CSS variables (global.css "Brand palette"), so the server's HTML is already right in dark mode. */
const cssVars = <T extends object>(prefix: string, palette: T) =>
  Object.fromEntries(Object.keys(palette).map((key) => [key, `var(--${prefix}-${key.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)})`])) as {
    readonly [K in keyof T]: string;
  };

/** A palette colour at `alpha` (0–1): a hex gets the alpha suffix; on the web the colour is a CSS variable, so it is mixed. */
export const withAlpha = (color: string, alpha: number) =>
  color.startsWith('#')
    ? color + Math.round(alpha * 255).toString(16).padStart(2, '0')
    : `color-mix(in srgb, ${color} ${Math.round(alpha * 100)}%, transparent)`;

const brandWeb = cssVars('brand', brandPalette.light);

/** The brand accent as plain hex, for native surfaces outside React (Live Activities, Android live notifications). */
export const accentHex = { light: brandPalette.light.accent, dark: brandPalette.dark.accent } as const;

function useNativeBrand(): typeof brandWeb {
  return brandPalette[useColorScheme() === 'dark' ? 'dark' : 'light'];
}
/** Hook-only. Also re-renders on scheme change, which Android semantic colors need under React Compiler. */
export const useBrand = web ? () => brandWeb : useNativeBrand;

/**
 * React Navigation's theme: on Android and the web its bars, page and transition backdrop take our canvas and font, not its own
 * white, grey and Roboto. iOS keeps the stock themes (its bars are Liquid Glass).
 */
export function navigationTheme(dark: boolean): Theme {
  const base = dark ? DarkTheme : DefaultTheme;
  if (ios) return base;
  const own = { background: colors.background, card: colors.background, text: colors.label, border: colors.separator } as Record<string, string>;
  const font = (weight: 400 | 600 | 700) => ({ fontFamily: textFont(weight).fontFamily!, fontWeight: '400' as const });
  return { ...base, colors: { ...base.colors, ...own }, fonts: { regular: font(400), medium: font(600), bold: font(700), heavy: font(700) } };
}

/**
 * The MapLibre base map (Android, web; `src/utils/map-style.ts`), coloured after Apple Maps so every platform looks alike:
 * warm ground, green parks, blue water, white streets with yellow main roads, light buildings close up.
 */
export const mapBase = {
  light: {
    ground: '#F7F4EF', built: '#F1EDE6', commercial: '#F6EEE3', industrial: '#EDEAE5', hospital: '#F9E1E1', school: '#F3ECD7',
    park: '#C8E8B8', wood: '#BCE0AA', sand: '#F3EAC9', water: '#A4D3F3', building: '#E8E3DC', buildingLine: '#DAD4CB',
    road: '#FFFFFF', roadLine: '#DDD7CD', primary: '#FFF1B8', primaryLine: '#E5D49A', motorway: '#FAD06C', motorwayLine: '#E0AE45',
    path: '#D3CDC3', rail: '#CFCAC2', runway: '#E4E0D9',
    label: '#3A3A3C', minorLabel: '#7C7C82', roadLabel: '#6E6E73', waterLabel: '#3F7FB8', halo: '#F7F4EF',
  },
  dark: {
    ground: '#1F2023', built: '#232427', commercial: '#28272A', industrial: '#252528', hospital: '#2E2326', school: '#29271F',
    park: '#1E3326', wood: '#1C3123', sand: '#2C2A22', water: '#13263A', building: '#2D2E33', buildingLine: '#38393F',
    road: '#3B3C41', roadLine: '#18191B', primary: '#53524C', primaryLine: '#18191B', motorway: '#7C6B45', motorwayLine: '#18191B',
    path: '#3A3B40', rail: '#3A3B40', runway: '#2B2C30',
    label: '#E5E5EA', minorLabel: '#98989F', roadLabel: '#A1A1A6', waterLabel: '#6E9FCC', halo: '#1F2023',
  },
} as const;
/** MapLibre paint needs plain hex, not platform colors. Reads on the `mapBase` ground. */
export const mapPalette = {
  light: { label: '#1C1C1E', halo: '#FFFFFF', pinStroke: '#FFFFFF', raised: canvas.light.surfaceRaised, onRaised: canvas.light.label, raisedLine: canvas.light.tertiaryLabel },
  dark: { label: '#FFFFFF', halo: '#000000', pinStroke: '#FFFFFF', raised: canvas.dark.surfaceRaised, onRaised: canvas.dark.label, raisedLine: canvas.dark.secondaryLabel },
} as const;
/** MapLibre pins (Android and web circles). A deal pin is bigger with a thicker ring: its colour is the category's. */
export const mapPin = { radius: 8, stroke: 2, dealRadius: 11, dealStroke: 3, focusRadius: 13, focusStroke: 3, winRadius: 17, winStroke: 3 } as const;
/**
 * A Place with nothing on that day (EventMap): a small dot in the base map's own label grey (`mapBase.minorLabel`) with a
 * ring in `mapPalette.raised`, so it reads as tappable. `dim`: its opacity while the Place is closed. `zoom`: the
 * MapLibre zoom from which the dots show; below it they would bury the day's pins.
 */
export const mapQuiet = { radius: 5, stroke: 2.5, text: 11, dim: 0.45, zoom: 14 } as const;
/**
 * A cluster below `mapQuiet.zoom` (EventMap): a raised disc (`mapPalette.raised`, a soft shadow of opacity `shadow`)
 * with the number of Places in the label colour, and a ring (`stroke` wide, `mapPalette.raisedLine`): on the dark map
 * the disc is nearly the ground's tone and a shadow shows nothing, so the light ring is what makes it read. `reach`: pins closer than this many points gather (a touch target).
 * `step`: how many zoom levels a tap goes in where the map cannot say when the cluster opens (Apple Maps).
 */
export const mapCluster = { radius: 17, stroke: 1.5, text: 13, reach: 44, step: 2, shadow: 0.25, shadowColor: '#000000', shadowGrow: 3 } as const;
/**
 * A big site's area under its pin (EventMap, PinPicker): the pin's colour as a soft fill (`fill`: its opacity) with a thin
 * outline (`line`: its width). `mark`: the numbered dot of an entrance in the pin picker (radius, number size).
 */
export const mapArea = { fill: 0.16, line: 1.5, mark: 9, markText: 11 } as const;
/** Width of a Place's preview where it is a card over the map (a wide web window). */
export const mapCard = 384;
/** MapLibre camera: `city` shows the whole city, `pin` is close on a set pin (pin picker). */
export const mapZoom = { city: 12.5, pin: 15 } as const;
/** The pin picker's pin (Android): between a deal pin and a focused one. */
export const mapPickPin = { radius: 10, stroke: 3 } as const;
/** MapLibre label font: one OpenFreeMap's glyph server has. */
export const mapFont = ['Noto Sans Bold'];
/** MapLibre camera moves (ms): fitting the day's pins. */
export const mapCamera = { fit: 600 } as const;

/** Bundled in the root layout via useFonts; the key doubles as the family name on every platform. */
const DISPLAY_FONT = 'Unbounded_800ExtraBold';
const TEXT_FONTS = { 400: 'DMSans_400Regular', 600: 'DMSans_600SemiBold', 700: 'DMSans_700Bold' } as const;
/**
 * The text font at a weight: iOS its own (San Francisco), Android and web DM Sans (owner, 2026-12-28; BRAND.md "Type").
 * DM Sans has a file per weight, so never a `fontWeight` beside it: the platform would fake a second bold on top.
 * Web: the fallbacks draw until the file is there.
 */
export function textFont(weight: keyof typeof TEXT_FONTS): { fontFamily?: string; fontWeight?: '600' | '700' } {
  // iOS at 400: nothing, so a span inside a bolder line keeps that line's weight.
  if (ios) return weight === 400 ? {} : { fontWeight: weight === 600 ? '600' : '700' };
  return { fontFamily: web ? `${TEXT_FONTS[weight]}, system-ui, sans-serif` : TEXT_FONTS[weight] };
}
/** The labels of a native tab bar; iOS draws its own. */
export const tabLabel = android ? textFont(600) : undefined;
/** Running text on a brand surface (vote page, the public site), over any role: regular or bold on the web, the role's own on native. */
export const brandBody = web ? textFont(400) : undefined;
export const brandBodyBold = web ? textFont(700) : undefined;

export type CategoryFamily = Exclude<keyof typeof categoryColors, 'on'>;
/** A group's colour family: every category of it wears it, so a group's chip and its categories read as one. */
export const groupFamily: Record<Group, CategoryFamily> = { eat: 'orange', bars: 'yellow', night: 'pink', live: 'blue', stage: 'violet', cinema: 'blue', art: 'green', todo: 'green' };
/** The colours of the first known category; pink (the brand colour) when there is none. */
export function categoryColor(categories: readonly string[]) {
  const group = categories.map(groupOf).find((g) => g !== undefined);
  return categoryColors[group ? groupFamily[group] : 'pink'];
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

/** Rendered widths of the brand mark and the waving hand, by size step (pt). `wordmark`: the web pages' home link. */
export const markSize = { xs: 40, sm: 56, md: 64, lg: 72, xl: 88, wordmarkNav: 89, wordmark: 112, poster: 160 } as const;

/**
 * The public site's posters (hero, closing) follow the clock in Chemnitz (docs/tech/SITE.md "By the clock"): flamingo
 * by day, a plum dusk from `dusk` o'clock, the ink poster from `night` until `day`. Web only, as CSS variables set
 * before the first paint (src/screens/site/motion.tsx); native takes the day poster in light and the night poster in
 * dark, like the rest of the app. Ink text holds on every stop of the dusk glow (6.8:1 on its darkest).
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
// Native: one poster colour, day in light and night in dark. iOS adapts by itself; Android reads the scheme on use, like `colors`.
const posterColor = (key: keyof typeof sitePoster.day): PropertyDescriptor =>
  ios
    ? { enumerable: true, value: DynamicColorIOS({ light: sitePoster.day[key], dark: sitePoster.night[key] }) }
    : { enumerable: true, get: () => sitePoster[Appearance.getColorScheme() === 'dark' ? 'night' : 'day'][key] };
type PosterColors = { readonly bg: ColorValue; readonly glow: string | undefined; readonly label: ColorValue; readonly secondaryLabel: ColorValue; readonly fill: ColorValue; readonly card: ColorValue };
/** Colours on a site poster: the phase's on the web (CSS variables), the scheme's on native. `OnSoft` value `'poster'` gives text these. Read them in render. */
export const onPoster: PosterColors =
  process.env.EXPO_OS === 'web'
    ? { bg: 'var(--site-bg)', glow: 'var(--site-glow)', label: 'var(--site-fg)', secondaryLabel: 'var(--site-muted)', fill: 'var(--site-fill)', card: 'var(--site-card)' }
    : Object.defineProperties({ glow: undefined } as PosterColors, {
        bg: posterColor('bg'),
        label: posterColor('fg'),
        secondaryLabel: posterColor('muted'),
        fill: posterColor('fill'),
        card: posterColor('card'),
      });

const posterWeb = cssVars('poster', posterPalette.light);
function useNativePoster(): typeof posterWeb {
  return posterPalette[useColorScheme() === 'dark' ? 'dark' : 'light'];
}
/** Hook-only, like useBrand. `on`/`onFg` = a selected sticker chip. */
export const usePoster = web ? () => posterWeb : useNativePoster;

/** Sign-in buttons follow Apple's and Google's own button rules (colours, logo, wording), so they're not brand colours. */
const providerPalette = {
  apple: { light: { bg: '#000000', fg: '#FFFFFF', border: '#000000' }, dark: { bg: '#FFFFFF', fg: '#000000', border: '#FFFFFF' } },
  google: { light: { bg: '#FFFFFF', fg: '#1F1F1F', border: '#747775' }, dark: { bg: '#131314', fg: '#E3E3E3', border: '#8E918F' } },
} as const;
type ProviderColors = Record<Scheme, { readonly bg: string; readonly fg: string; readonly border: string }>;
// Web: light and dark are both the CSS variables, which switch by themselves.
const providerWeb = (provider: keyof typeof providerPalette): ProviderColors => {
  const vars = cssVars(provider, providerPalette[provider].light);
  return { light: vars, dark: vars };
};
/** The same colours for a button pinned to one scheme (on the ink base of a poster): plain values on the web too. */
export const providerFixed: Record<keyof typeof providerPalette, ProviderColors> = providerPalette;
export const providerButton: Record<keyof typeof providerPalette, ProviderColors> = web ? { apple: providerWeb('apple'), google: providerWeb('google') } : providerPalette;

/** Interest stickers on the account card run as a one-line marquee, in points per second. */
export const marquee = { speed: 28 } as const;

/** Interest stickers sit slightly crooked; a picked one straightens up. */
export const stickerTilt = ['-3deg', '2deg', '-1.5deg', '3deg', '-2deg', '1.5deg'] as const;
/** Cards waiting under the top one of a stack ("Wie war's?"): how each leans. */
export const cardStack = { tilt: ['-3deg', '2deg'] } as const;
/** A sticker's colour disc with its mark (`md`: an interest, `sm`: the small ones under the name at setup's end), and the name sticker of setup: its height and its picture. */
export const sticker = { disc: 36, discSm: 24, tag: 80, tagDisc: 56 } as const;
/** How long typing must rest before the name sticker shows the picture picked from the name (ms). */
export const nameRest = 550;
/** Interest stickers bob gently, each on its own beat (`period` + index × `stagger`). `cascade`: average gap between stickers when all get picked at once.
 * `off`/`on`: a picked sticker grows ~6 %. Both stay below 1 so the text is only ever scaled down (scaling up blurs it). */
export const stickerFloat = { rise: 4, sway: 1.5, period: 2600, stagger: 230, cascade: 70, off: 0.93, on: 0.99 } as const;

// Web: a word wider than the line hyphenates in the page's language (`<html lang>`) instead of breaking anywhere
// (react-native-web wraps text with `overflow-wrap: break-word`). Display text only, and only words of 8+ letters, so a
// line still breaks between words first ("Raus-gehen.", never "im-mer").
const hyphenate = (web ? { hyphens: 'auto', hyphenateLimitChars: '8 4 4' } : {}) as TextStyle;
/** Text roles: the HIG text styles on every platform (owner, 2026-12-28), in `textFont`. Sizes scale with the user's text size. */
export const type = {
  display: { fontFamily: DISPLAY_FONT, fontSize: ios ? 34 : 36, lineHeight: ios ? 41 : 44, letterSpacing: web ? -0.5 : 0, ...hyphenate },
  /** The poster headline on sign-in and setup ("Bist du mitda?", "Lena ist mitda."). Android and web: Unbounded's line box is 1.24 em, a tighter one clips descenders there. */
  poster: { fontFamily: DISPLAY_FONT, fontSize: 44, lineHeight: ios ? 50 : 55, letterSpacing: web ? -1 : -0.5, ...hyphenate },
  /** Between `display` and `displaySmall`: the middle step of a long event or place title (src/utils/title-fit.ts). */
  displayMedium: { fontFamily: DISPLAY_FONT, fontSize: 28, lineHeight: ios ? 34 : 36, letterSpacing: web ? -0.4 : 0, ...hyphenate },
  /** Brand display font at a smaller size: deal headline, card hero lines. Line height: as `poster`. */
  displaySmall: { fontFamily: DISPLAY_FONT, fontSize: 24, lineHeight: ios ? 28 : 30, letterSpacing: web ? -0.3 : 0, ...hyphenate },
  /** Brand display font for short numbers: the time on feed cards ("ticket stub"). */
  displayStub: { fontFamily: DISPLAY_FONT, fontSize: 17, lineHeight: 22, letterSpacing: -0.2 },
  title: { ...textFont(700), fontSize: 22, lineHeight: 28 },
  headline: { ...textFont(600), fontSize: 17, lineHeight: 22 },
  body: { ...textFont(400), fontSize: 17, lineHeight: 22 },
  subhead: { ...textFont(400), fontSize: 15, lineHeight: 20 },
  label: { ...textFont(600), fontSize: 15, lineHeight: 20 },
  caption: { ...textFont(400), fontSize: 12, lineHeight: 16 },
  /** Pills and stickers on pictures. */
  captionStrong: { ...textFont(600), fontSize: 12, lineHeight: 16 },
} as const satisfies Record<string, TextStyle>;

// A size that grows with the window on the web (CSS clamp, which react-native-web passes through); native gets `native`.
const fluid = (min: number, vw: number, max: number, native: number) =>
  (process.env.EXPO_OS === 'web' ? `clamp(${min}px, ${vw}vw, ${max}px)` : native) as number;
/**
 * The public site's type (/hello, /about, /for-places; docs/tech/SITE.md), passed as `style` on a display variant.
 * `shout`: the one-word answer ("Doch."). `pitch`: a page's or a band's headline, short lines only.
 */
export const siteType = {
  shout: { fontFamily: DISPLAY_FONT, fontSize: fluid(64, 17, 176, 64), lineHeight: fluid(68, 17.5, 180, 68), letterSpacing: web ? -2 : -1 },
  pitch: { fontFamily: DISPLAY_FONT, fontSize: fluid(28, 5, 48, 34), lineHeight: fluid(34, 6, 58, 41), letterSpacing: -0.5 },
  /** The one paragraph under a page's headline. Set with `brandBody`. */
  lead: { fontSize: fluid(17, 2.1, 22, 17), lineHeight: fluid(25, 3.1, 32, 22) },
} as const;
/**
 * The Chemnitz photo card (src/screens/site/city.tsx): how tall it stands and the ink scrim its text sits on. The scrim
 * keeps flamingo text above 7:1 over the brightest part of the photo it covers.
 */
export const siteCity = {
  minHeight: fluid(420, 48, 620, 420),
  scrim: 'rgba(42,10,30,0.6)',
  /** px the photo reaches past the card above and below, so it is cut a little closer. */
  drift: 56,
} as const;

/**
 * The site's layout: `band` = room above and below a band, `measure` = the widest a line of running text gets,
 * `column` / `wide` = the narrowest a step tile / an answer gets before the row wraps (so the layout needs no
 * window width and renders the same on the server), `rail` = the room kept for the event rail while it loads.
 * `cardRadius`: the corner of a card that is a band of its own (the city photo, the welcome card); native: `radius.xxl`, the app's cards. `stack`: below this window width the waitlist's field and button stack.
 */
export const site = { band: fluid(48, 7, 88, 48), measure: 600, column: 260, wide: 360, rail: 216, cardRadius: web ? 42 : 28, stack: 359 } as const;

/**
 * The public site's motion (MOTION.md "The public site"), written as CSS so the server's HTML already plays it.
 * `rise` px a block travels in, `enter` ms of an entrance, `beat` ms between the hero's pieces, `float` ms of a sticker's
 * bob (one way) and `bob` px of it, `lift` px a card rises under the pointer.
 * `depth`: px of parallax per step of a `para` / `sink` node's depth; `sinkOver`: the px of scrolling the hero's sink runs over.
 * `bar` / `barFade`: ms the sticky join bar slides and fades in and out.
 */
export const siteMotion = {
  rise: 28,
  enter: 700,
  beat: 110,
  float: 2600,
  bob: 6,
  lift: 6,
  depth: 12,
  sinkOver: 900,
  bar: 420,
  barFade: 200,
  out: 'cubic-bezier(0.23, 1, 0.32, 1)',
  pop: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
  /** A spring's own curve (damping 0.55, about 13 % past its target, settled at the end), for browsers that take `linear()`; write `pop` before it as the fallback. `back`: a short wind-up before something leaves. */
  spring: 'linear(0,0.031,0.111,0.224,0.355,0.49,0.622,0.744,0.85,0.938,1.008,1.06,1.096,1.117,1.126,1.125,1.117,1.104,1.088,1.071,1.054,1.038,1.024,1.012,1.002,0.995,0.989,0.986,0.984,0.984,0.985,0.986,1)',
  back: 'cubic-bezier(0.6, -0.28, 0.74, 0.05)',
  /**
   * The curtain over a page (src/screens/site/curtain.tsx). `splash`: a document's first page, the wordmark arriving,
   * `mark` wide (bigger from `wide` and `wider` px of window on); then the poster fades and the wordmark flies onto
   * the nav's in `lift` ms. It fades by itself after `giveUp` ms if the script never comes. `swap`: a later page of the
   * visit, a hand `hand` wide waving for `hold` ms before the curtain lifts.
   */
  curtain: { mark: 260, wide: 700, wider: 1200, lift: 520, giveUp: 8000, hand: 96, hold: 420 },
} as const;

/** A phone's body on the public site (src/screens/site/hero.tsx): `screen` = the width of its screen on /get, `bezel` and `radius` = the body around it, `shadow` under it. */
export const sitePhone = { screen: 280, bezel: 8, radius: 44, shadow: '0 24px 48px rgba(42, 10, 30, 0.2)' } as const;

/**
 * The start page's hero (src/screens/site/hero.tsx; mock-up docs/design/mockups/hallo-hero-7.html): the headline
 * centred on the canvas with three faces beside its last word, the pitch, the action, and three phones standing on
 * the fold. `title`: the headline's type. `column`: the widest the hero runs (the headline's second line needs more
 * than a band's column). `form`: the widest the action gets. `faces`, in em of the headline: a circle's `size`, the
 * `step` from one to the next (they overlap), its `pad` around the picture, the `ring` around it, the `gap` to the
 * word. Every `every` ms the first leaves (`leave` ms, `siteMotion.back`) and comes back as the last, the others moving up, on a spring (`turn` ms, `siteMotion.spring`). `word`: ms between two
 * words of the headline arriving. `phones`: a phone's `width`, the `gap` between two, how much lower the side ones
 * stand (`drop`), the room they get above the fold (`show`), the px of window from which the side ones show (`side`),
 * the px one rises under the pointer (`lift`, over `liftMs`), the light under them (`glow`, in the accent container's colour), and the share of that room (`fade`, %) from which they run out into the canvas, so the fold is no edge.
 */
export const siteHero = {
  title: { fontFamily: DISPLAY_FONT, fontSize: fluid(34, 5.3, 74, 36), lineHeight: fluid(38, 5.7, 80, 42), letterSpacing: web ? -1.5 : -0.5 },
  column: 1248,
  form: 500,
  faces: { size: 0.84, step: 0.64, pad: 0.09, ring: 0.05, gap: 0.16, every: 2400, turn: 750, leave: 280 },
  word: 90,
  phones: { width: fluid(224, 21, 300, 260), gap: fluid(16, 3, 44, 16), drop: 72, show: fluid(320, 32, 440, 320), side: 900, lift: 14, liftMs: 500, glow: '62% 95% at 50% 100%', fade: 50 },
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
 * What the three site pages share (src/screens/site/shell.tsx, about, week).
 * `type`: `closing` = "Bist du mitda?" on the last poster, `statement` = a page's own headline on its hero poster,
 * `answer` = the answer of an objection ("Nein."). `quote` = a statement of a few sentences (/about's why). `band`: a band's room above and below when it is not the default
 * (`site.band`), so the page gets a rhythm. `pitch`: the widest a display headline runs.
 * `reveal`: a block fades in over the first `span` px of its way into the window (`gap` px later per place in a row),
 * rising `rise` px: short, so nothing is half-transparent while it is read. `to` / `step`: the same as a share of the
 * way, for a browser that takes no lengths there.
 * `hand`: it leans up to `lean`° and `shift` px toward a pointer within `reach` px, catching up over `ms`.
 * `link`: the chevron's nudge in px, the underline's thickness and its opacity under the pointer, both over `ms`.
 * `ring`: the focus ring. `week`: the empty Tuesday (week.tsx): most dots in a column, the dot's widest size, how far
 * one drops in, its starting size, how faint the other
 * evenings' dots and names are, and when the group arrives: once the picture is whole in the window, one every `gap`
 * px of scrolling, each over `span` px (`range`: the same in % of `cover`, for a browser that takes no lengths there).
 * `faq`: the accordion (shell.tsx `Faq`): how long an answer takes to open or close, the question's type, and the + ring's width.
 * `cost`: the founding partners under "Was kostet das?" (venue-cost.tsx): `thumb` a picture, `overlap` px it slides
 * under the one before, `ring` px of the strip's colour around it.
 */
export const siteShell = {
  // Native tracks looser: there the negative spacing narrows the word space too, and "Abend in" reads as one word.
  type: {
    closing: { fontFamily: DISPLAY_FONT, fontSize: fluid(52, 15, 104, 52), lineHeight: fluid(56, 16, 110, 56), letterSpacing: web ? -2 : -1 },
    statement: { fontFamily: DISPLAY_FONT, fontSize: fluid(36, 9.6, 88, 40), lineHeight: fluid(42, 11, 96, 46), letterSpacing: web ? -1.5 : -0.8 },
    answer: { fontFamily: DISPLAY_FONT, fontSize: fluid(26, 4.4, 36, 26), lineHeight: fluid(32, 5.4, 44, 32), letterSpacing: -0.5 },
    quote: { fontFamily: DISPLAY_FONT, fontSize: fluid(24, 2.9, 40, 26), lineHeight: fluid(32, 3.8, 50, 34), letterSpacing: -0.5 },
  },
  band: { tight: fluid(32, 4.5, 56, 32), loose: fluid(64, 10, 128, 64) },
  pitch: 760,
  reveal: { span: 120, gap: 16, to: 14, step: 2, rise: 20 },
  hand: { lean: 7, shift: 6, reach: 480, ms: 900 },
  link: { nudge: 4, bar: 2, hover: 0.4, ms: 200 },
  ring: { width: 2, offset: 3 },
  /** Height of the error pages' street art (screens/site/lost.tsx): the tall sign, the squat cone. */
  lost: { sign: 220, cone: 160 },
  faq: { ms: 320, q: { fontSize: fluid(18, 1.6, 22, 18), lineHeight: fluid(24, 2.1, 30, 24) }, edge: 1.5 },
  week: { rows: 6, dot: 40, drop: 14, from: 0.9, quiet: 0.35, label: 0.7, gap: 40, span: 80, range: { from: 30, step: 4, span: 8 } },
  cost: {
    thumb: 44,
    overlap: 12,
    ring: 3,
  },
} as const;

/**
 * The partner pages /partners, /for-organizers and /for-brands (src/screens/site/story, docs/tech/SITE.md "The partner
 * pages"). `kinds`: what a brand gives away (drink, food, goodie), its strong colour (white text on it) and its ground.
 * `greys`: the pale drawings of other advertising, light to dark. `dusk` / `night`: a phone's lock screen.
 * `art`: the drawn products. `faces`: the px a friend's picture is loaded at. `turn`: ms each kind stands in the hero until
 * someone picks one. `sheet`: the round shoulders of a section sliding over the last. `narrow`: up to this window the picture sits under the text.
 */
export const siteStory = {
  kinds: [
    { strong: '#17694A', ground: categoryColors.green.soft },
    { strong: '#B9400F', ground: categoryColors.orange.soft },
    { strong: '#6B3FE0', ground: categoryColors.violet.soft },
  ],
  greys: ['#F8F2F5', '#EDE4E9', '#D8C8D1', '#B9A3AF'],
  paper: '#FFFCFD',
  dusk: '#8E3A6A',
  night: '#4A1A38',
  art: { glass: '#2FA574', cap: '#FFD84D', fry: '#FFC629', fryEdge: '#E8A400', box: '#E8591C', dough: '#C98A4B' },
  faces: [400, 381],
  turn: 3800,
  sheet: 56,
  /** The marks of the brand rules on /press, white on them. */
  right: '#17694A',
  wrong: '#C4213A',
  narrow: 800,
} as const;

/**
 * The start page's board game (src/screens/site/story/six-story.ts). `friends`: the four bushes, in the colours of their
 * pictures (yellow, orange, green, violet). `field`: a field of the way once the evening is dark, and a block of the night
 * map it ends on. `park` and `tree`: the map's one green, as dark as the night leaves it.
 */
export const siteSix = { friends: ['#EAB308', '#EA580C', '#16A34A', '#7C3AED'], field: '#6A2C51', park: '#2F5747', tree: '#4C9A6E' } as const;

/**
 * The partner pages' form (src/screens/site/ask.tsx): the card's `width`, the progress line's height, the question's
 * type; a `row` is one answer, `option` / `small` px the least it wants beside another. `sitePlans` (plans.tsx):
 * the table; from `wide` px of window its labels have a column of their own and a cell's text is `cell` px. `sum`: an
 * amount in the head, `word` the same when it is a word.
 */
export const siteAsk = {
  width: 640,
  bar: 8,
  row: 60,
  option: 240,
  small: 64,
  question: { fontFamily: DISPLAY_FONT, fontSize: fluid(22, 2, 28, 22), lineHeight: fluid(28, 2.5, 35, 28), letterSpacing: -0.5 },
} as const;
/**
 * A help article (src/screens/site/help/blocks.tsx): `width` of its column, `gap` between its blocks, `text` = the widest a step's text gets, `title` = a
 * block's headline, `big` = what stands big on a timeline, whose line is `bar` thick; `side` = the column of what the screen
 * says, `sign` = the deal sign's disc, `bars` = how high the cap chart stands and `cap` the share of it the cap is at.
 */
export const siteHelp = {
  width: 880,
  gap: fluid(44, 5.7, 64, 44),
  text: 560,
  side: 290,
  bar: 18,
  barDown: 12,
  sign: 112,
  bars: 210,
  cap: 0.7,
  title: { fontFamily: DISPLAY_FONT, fontSize: fluid(22, 2.4, 28, 22), lineHeight: fluid(29, 3.1, 36, 29), letterSpacing: -0.5 },
  big: { fontFamily: DISPLAY_FONT, fontSize: fluid(20, 2.1, 24, 20), lineHeight: fluid(28, 2.8, 32, 28), letterSpacing: -0.5 },
} as const;
export const sitePlans = {
  wide: 760,
  width: 1080,
  cell: 17,
  sum: { fontFamily: DISPLAY_FONT, fontSize: fluid(34, 4.6, 64, 34), lineHeight: fluid(42, 5.4, 74, 42), letterSpacing: -1.5 },
  word: { fontFamily: DISPLAY_FONT, fontSize: fluid(20, 2.7, 36, 20), lineHeight: fluid(42, 5.4, 74, 42), letterSpacing: -0.8 },
} as const;

/**
 * The departures board of tonight on the start page (src/screens/site/board.tsx).
 * Type: a row's `time` (display font), `title` and `place`; they grow with the window. `pad` = room above and below a row.
 * `track`: the letter spacing of the column heads. Columns: `timeColumn` wide on every window; from `columns` px of window width a row is one line, with `dayColumn`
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
  track: 1,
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
const floatingShadow = '0 4px 16px rgba(0, 0, 0, 0.12)';
/**
 * `floating`: none on Android, where a raised surface steps up the surface containers instead (tonal elevation,
 * PLATFORMS.md). `fab`: the one Android exception, a floating action button over content (M3 keeps the FAB's shadow).
 * `sticker`: part of the brand art (stickers, the deck, the crop ring on a photo), the same everywhere.
 */
export const shadow = {
  floating: android ? undefined : floatingShadow,
  fab: floatingShadow,
  sticker: '0 2px 6px rgba(0, 0, 0, 0.18)',
} as const;
/** Events outside the viewer's age (docs/tech/AGE.md): greyed, still tappable, always with the age badge. */
export const unfitOpacity = 0.5;
/** M3's pressed state layer: the content colour at 10 % (Compose's RippleDefaults, so a custom pressable matches the native chips beside it). */
export const stateLayer = 0.1;
/** Press feedback of `Touchable` (MOTION.md §4): iOS `scale`, web `dim` (opacity), `retention` = how far (pt) a finger may slide off before the press lets go. */
export const pressFeedback = { scale: 0.97, dim: 0.7, retention: 16 } as const;
/**
 * M3 Expressive: a round button squares off to this corner while pressed, keyed by the M3 button size (container
 * height xs 32, sm 40, md 56, lg 96, xl 136 dp). Compose Material3 `ButtonXSmallTokens`…`ButtonXLargeTokens` and
 * `IconButton*Tokens.PressedContainerShape` (CornerSmall 8, CornerMedium 12, CornerLarge 16). Compose's
 * `ButtonDefaults.shapesFor` picks the size by the nearest height (≤ 48 dp is `sm`). Android only.
 */
export const pressedCorner = { xs: radius.sm, sm: radius.sm, md: radius.md, lg: radius.lg, xl: radius.lg } as const;
/** Picture bubbles for people (src/components/avatar-stack.tsx). `overlap` is the share of the diameter a bubble covers of its neighbour. */
export const avatar = { size: { sm: 24, md: 32, lg: 44, xl: 72 }, overlap: 0.28, ring: 2 } as const;
/**
 * A conversation (screens/manage/thread): a bubble's widest (share of the column, and pt at the desk), a photo's width
 * and shape (width / height) in it, a letter card's widest, and the bar's field before it scrolls (about five lines).
 */
export const chat = { bubble: '82%', bubbleDesk: 560, photo: 220, photoShape: 0.8, letter: 620, field: 132 } as const;
/** Width of a card in the feed's picks rail: one and a half cards show on a phone, so it reads as scrollable. */
export const railCard = 232;
/** The lead card on Entdecken: `aspect` of its picture (width / height). */
export const leadCard = { aspect: 1.25 } as const;
/** A row of Entdecken's timeline: least width of the time column (so thumbnails line up) and the square thumbnail's side. */
export const timelineRow = { time: 60, thumb: 52 } as const;
/**
 * A curated list (src/components/guide.tsx): its first three pictures lie fanned, `lg` on the rail card and `sm` leading
 * a row. `side` and `radius`: one picture; `step`: how far the next lies along; `lift`: how much higher the middle one
 * lies; `pad`: the room above and below for the lean; `ring`: its edge in the surface's colour. `tilt`: how each leans.
 * `card`: the rail card's width (two and a bit on a phone). `mark`: the brand symbol's share of the house's avatar.
 */
export const guideArt = {
  tilt: ['-8deg', '3deg', '9deg'],
  fan: { lg: { side: 68, radius: radius.md, step: 38, lift: 6, pad: space.md, ring: 3, mark: 'button' }, sm: { side: 40, radius: radius.sm, step: 18, lift: 3, pad: space.sm, ring: 2, mark: 'inline' } },
  card: 172,
  mark: 0.58,
} as const;
/** A film's poster (src/screens/kino): its shape (width / height, the cinema's 2:3), its width leading a film row and on a poster card of the rail. */
export const filmPoster = { aspect: 2 / 3, row: 56, rail: 108 } as const;
/** A curated list's web page (src/screens/site/guides.tsx): `art` = the side of an entry's picture beside its number. */
export const siteGuide = { art: 72 } as const;
/** Dynamic Type cap of a card's display-font time ("20:00"): it scales, but never pushes the title off the card. */
export const stubMaxScale = 1.4;
/** Dynamic Type cap of poster-size numbers and headings (the live screen, the stepper): big already, they must still fit the screen. */
export const posterMaxScale = 1.6;
/** The time ring of a deal's claim and live screen (`TimeRing`): its widest (pt), its widest on the claimed screen (the deal card and the position card share it), and the ring's width. */
export const timeRing = { max: 248, claimed: 184, stroke: space.md, small: 72, smallStroke: 6 } as const;
/**
 * The monthly recap (screens/manage/recap.tsx): one dot per guest, a group's dots side by side; the weekday bars' height;
 * the founding seal's number disc; the track of "So läuft's" on the costs page (node, line).
 */
export const recap = { dot: 7, dotGap: 2, chart: 72, seal: avatar.size.sm, node: avatar.size.sm, line: 3 } as const;
/**
 * What we suggest to a Place (screens/manage/suggest/): the week's bars on the tip card and in a row's tile (`faint`: every
 * day but the quiet one), the share of the window a draft's cells stand in (`room`), the pictures it offers, the cards of a text to post with their picture and the link's
 * preview, the sticker on the story, the picture beside an example of how the Place sounds.
 */
export const suggest = {
  week: { width: 92, height: 44, gap: 4, faint: 0.24, dot: 3 },
  tile: { width: 30, height: 26, gap: 2, dot: 2 },
  unpicked: 0.45,
  room: 0.52,
  post: { width: 320, height: 336, picture: 2, link: 84, sticker: 212 },
  sample: { width: 84, height: 104 },
  beat: 700,
} as const;
/**
 * Scroll-linked parallax (the lead card's picture): the picture is drawn `scale` times too large and moves at
 * `factor` of the scroll, never further than the extra room. Off under Reduce Motion.
 */
export const parallax = { factor: 0.12, scale: 1.16 } as const;
/** The edge-to-edge picture of an event or place page (`DetailPage`), width / height. */
export const detailHero = 4 / 3;
/** The highest share of the window that picture may take (Android, web), so the title is on the first screen of a short or wide window. */
export const detailHeroMax = 0.5;
/** The same spot without a photo: a short brand band, so the page starts with its title instead of a placeholder. */
export const detailArt = 2;
/** The dark fade at the top of that photo, so the status bar's white text reads on any picture (FOUNDATIONS "Text over images"). */
export const detailScrim = 'linear-gradient(rgba(0,0,0,0.4), rgba(0,0,0,0))';
/** iOS: side margin of the floating action bar of `DetailPage`, so it is as wide as the system's floating tab bar. */
export const actionBarInset = 21;
/** Pläne tab cards (src/screens/plans): picture shapes as width / height, the hero's least picture height (`heroMin`, its text sits on it), and the height of a vote card's share bar. */
export const planCard = { hero: 1.8, heroMin: 220, poster: 1.6, strip: 3.2, bar: 6, thumb: 56 } as const;
/**
 * "Wie war's?" (src/screens/plans/visit-card.tsx): the night's picture is at least `picture` pt high (`aspect` until it is
 * measured), under an ink fade that keeps the white `title` and `meta` above 7:1 on the lightest brand art. `disc`: the
 * circle of an answer (`RoundChoice`).
 */
export const visitCard = {
  picture: 150,
  aspect: 2.4,
  disc: 64,
  scrim: 'linear-gradient(rgba(42,10,30,0) 0%, rgba(42,10,30,0.72) 45%, rgba(42,10,30,0.92) 100%)',
  title: '#FFFFFF',
  meta: 'rgba(255, 255, 255, 0.8)',
} as const;
export const MaxContentWidth = 720;
/** Dashboard on wide web: from this window width on, list and detail sit side by side (docs/tech/MANAGE.md). */
export const WideBreakpoint = 1000;
export const MaxWideWidth = 1240;
/**
 * The dashboard (src/screens/manage). `nav` / `list`: the wide layout's section nav and list column. `map`: a pin map's
 * height in a form. `pane`: the panel an
 * opened thing stands in. `mini`: a relation's picture in a table. `search`, `end`: a table's
 * search field, and the column its badge and control stand in. `day`: a day of the week calendar at its narrowest. `bar`: the admin overview's coverage bars at their tallest and widest.
 */
export const manageLayout = { nav: 216, list: 420, pane: 448, mini: 28, search: 280, end: 132, day: 140, map: 260, bar: { height: 96, width: 36 }, diffLabel: 96, factLine: 44, peek: 160 } as const;
/** The sign page of Mein Place (screens/manage/door-sign.tsx): the well's fixed height, and the A4 and A6 sheets' widths in it. */
export const signPreview = { well: 274, door: 182, table: 138 } as const;
/** Web only: room for the tab bar at the bottom (src/components/web-tabs.tsx). Native tab bars inset scroll views themselves. */
export const tabBarInset = process.env.EXPO_OS === 'web' ? 72 : 0;
// shortcut: the native tab bar's height is the platform default (iOS 49 pt, Material 80 dp), not measured; measure it if a tab bar ever changes size.
export const nativeTabBar = process.env.EXPO_OS === 'ios' ? 49 : process.env.EXPO_OS === 'android' ? 80 : tabBarInset;

/**
 * `headerTitle` of a bar that carries no title (the page's title is in its content, `PageTitle`). Web: no title element
 * at all, as the JS header would render an empty `<h1>` beside the page's own.
 */
export const noBarTitle = (web ? () => null : '') as string;

/** Native chrome only: no custom bar backgrounds, so iOS draws Liquid Glass + scroll-edge effects. Shared by every Stack. */
const stackScreenOptions = {
  headerBackButtonDisplayMode: 'minimal',
  headerTransparent: ios,
  headerShadowVisible: false,
  headerLargeTitleShadowVisible: false,
  headerLargeStyle: { backgroundColor: 'transparent' },
  contentStyle: liveStyle({
    get backgroundColor() {
      return colors.background; // read on use: Android's value follows the scheme
    },
  }),
} as const;

/** Reduce Motion (MOTION.md §6): pushes and modals cross-fade instead of sliding. Every Stack takes its options from here. */
const fadingStackScreenOptions = { ...stackScreenOptions, animation: 'fade' } as const;
export function useStackScreenOptions() {
  return useReducedMotion() ? fadingStackScreenOptions : stackScreenOptions;
}

/** iOS 26+: the system draws the sheet as Liquid Glass when our content has no background of its own. */
export const liquidGlass = ios && isLiquidGlassAvailable();

/**
 * Every sheet route (COMPONENTS.md "Sheet"): fits its content, has a grabber, and the OS owns the transition.
 * Android: the M3 bottom sheet's 28 dp corners on surfaceContainerLow; `Sheet` draws the handle (Android has no grabber).
 * Web: a transparent modal, so the page stays below; `Sheet` draws the scrim and the card.
 */
export const sheetScreenOptions = {
  headerShown: false,
  presentation: process.env.EXPO_OS === 'web' ? 'transparentModal' : 'formSheet',
  sheetAllowedDetents: 'fitToContents',
  sheetGrabberVisible: true,
  animation: 'default',
  ...((liquidGlass || process.env.EXPO_OS === 'web') && { contentStyle: { backgroundColor: 'transparent' } }),
  ...(process.env.EXPO_OS === 'android' && {
    sheetCornerRadius: radius.xxl,
    contentStyle: liveStyle({
      get backgroundColor() {
        return colors.groupedBackground; // read on use, not at load: Android's value follows the scheme (A3)
      },
    }),
  }),
} as const;

/**
 * What `Sheet` draws itself around a sheet route on Android and web. `handle`: the M3 drag handle (Android).
 * `broad`, `aside`: the web's dialog with a second column, and that column's width. `scrim`: the M3 scrim over the page (web). `gap`: room always left above a sheet, so it never reaches the status bar.
 */
export const sheetFrame = { handle: { width: 32, height: 4 }, scrim: 'rgba(0, 0, 0, 0.32)', gap: space.xxxl, broad: 900, aside: 320 } as const;

/** Minimum touch target: 44pt iOS, 48dp Android. */
export const touchTarget = ios ? 44 : 48;

/** Control heights. `sm`: chips and pills (hitSlop makes up the touch target). `md`: buttons. `lg`: brand-screen buttons and inputs, steppers' hero buttons. */
export const control = { sm: touchTarget - space.sm, md: touchTarget, lg: touchTarget + space.sm, slop: space.xs } as const;

/** A photo shown whole in a frame of another shape sits on a blurred, filled copy of itself (`Photo`, media.tsx); `zoom` pushes the blur's soft edges out of the frame. */
export const photoBackdrop = { blur: 24, zoom: 1.2 } as const;
/**
 * Home-screen widgets (src/widgets/card.ios.tsx), as plain values: the widget runtime can't read the theme. Without a
 * photo the card is the poster pair (flamingo and ink, swapped in dark) or the entry's brand art; on a photo the text
 * is white on an ink scrim. Colours with alpha are written as hex, the only form the widget runtime takes.
 * `bubble`: behind a person's picture (`brandSurface.card` on flamingo and on brand art, the dark `accentContainer` on ink).
 * `credit`: the photo credit's chip (`brandArt.credit.bg`). `face`, `overlap`, `ring`: people's pictures, as `AvatarStack` draws them.
 * `tile`: medium's photo beside the text. `pane`: medium's lead beside the programme. `mark`, `icon`: a card's large sign and a line's small one.
 */
export const widgetPaint = {
  light: { bg: brandSurface.flamingo, fg: brandSurface.ink, bubble: '#FFFFFF8C' },
  dark: { bg: brandSurface.ink, fg: brandSurface.flamingo, bubble: brandPalette.dark.accentContainer },
  artBubble: '#FFFFFF8C',
  deal: brandSurface.plum,
  onDeal: brandPalette.light.onDeal,
  onPhoto: brandPalette.light.onDeal,
  scrim: ['#2A0A1E33', '#2A0A1EE0'],
  credit: '#0000008C',
  quiet: 0.8,
  pad: space.lg,
  gap: space.sm,
  tight: space.xxs,
  face: avatar.size,
  overlap: avatar.overlap,
  ring: avatar.ring,
  tile: { width: 132, radius: radius.lg },
  pane: 158,
  // `iconSize.hero`, and a step under `inline` beside caption text; `iconSize` is declared further down.
  mark: 28,
  icon: 14,
} as const;
/**
 * Live surfaces (src/live: Lock Screen banner and Dynamic Island), as plain values baked into the layouts: the widget
 * runtime can't read the theme. `heimweg`, `round`, `deal`: the banner's fill and the text on it at the moment to act,
 * by role (blue = action, flamingo = you and yours, plum = deal). `font`: the display font's PostScript name, for the
 * one big answer. `pill`, `pillOnFlood`: behind a line's ticket. `onIsland`: text on the island's black.
 * `warn`: a changed connection. `bubble`, `overlap`: people's pictures, as `AvatarStack` draws them.
 */
export const livePaint = {
  font: 'Unbounded-ExtraBold',
  heimweg: { bg: brandPalette.light.accent, on: brandPalette.light.onAccent },
  round: { bg: brandSurface.flamingo, on: brandSurface.ink },
  deal: { bg: brandSurface.plum, on: brandPalette.light.onDeal },
  pill: '#8E8E9355',
  pillOnFlood: '#FFFFFF4D',
  onIsland: brandSurface.onBlue,
  warn: { light: categoryColors.orange.strong, dark: categoryColors.orange.soft },
  bubble: widgetPaint.artBubble,
  overlap: avatar.overlap,
} as const;
/** The framing editor (src/screens/manage/photo-crop.tsx): the photo is at most `maxHeight` tall, the focus ring `ring` wide, a screen reader moves the focus by `step`. */
export const photoCrop = { maxHeight: 360, ring: 32, step: 0.1 } as const;

/** `hold`: HoldToConfirm fill. `toast` / `toastUndo`: how long a toast stays (with an undo the user has to decide and reach). */
export const duration = { press: 120, small: 180, enter: 250, image: 200, hold: 1200, toast: 4000, toastUndo: 8000 } as const;
/** Setup's ending ("Lena ist mitda."): how long the moment stands alone before the one question rises under it. */
export const moment = { alone: 1400 } as const;

/**
 * How far content travels when it comes in place of other content (`Swap`). `text`: a label, count or subtitle rises this far.
 * `title`: a display title glides in this far from the side its day lies on.
 */
export const shift = { text: 8, title: 24 } as const;

/** Arrival pop (`Pop`): text and cards grow from `from` to 1 and never past it; brand art (hand, stickers) may overshoot to `art`. */
export const pop = { from: 0.92, art: 1.06 } as const;

/** Collect (MOTION.md "Delight moments"): a pick leaves the finger at `from` of its size and grows to 1 as it lands in the plan tray. */
export const collect = { from: 0.4 } as const;

/** Pinned title bar of a tab root (`TitledScreen`). `gap`: room between the bar and the first content. */
export const titleBar = { gap: space.md } as const;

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

/** A friendly wiggle (`Button`'s `wiggle`), and the beat other brand moments count in (`glint`, `haptic.crowd`). */
export const wave = { beat: 180, angles: [-14, 12, -8, 0] } as const;

/**
 * The hand's wave (src/components/waving-hand.tsx): the sheet of frames docs/design/logo/rive/sheet.py renders from the
 * Rive scene. `bleed`: the room around the logo's box in every frame, as a share of the box, so the swing is not cut.
 * `primed`: the opacity the frames rest at under the still logo, so they are painted before they are needed.
 * `haptic.wave` pulses when the hand turns at the right (0.4 s, 0.9 s) and when it lands (1.35 s).
 */
export const handWave = { frames: 116, cols: 11, rows: 11, fps: 60, bleed: 0.125, primed: 0.01 } as const;

/**
 * "Ganze Bande" (MOTION.md "Delight moments"): the group reaches a deal's top tier and a light sweeps once across its
 * plum row. `ms`: the sweep, three wave beats, so `haptic.crowd`'s last beat lands as the light leaves; `band`: the
 * light's width as a share of the row; `angle`: its slant (the band is skewed by it); `light`: the white at its middle (`onDealEdge`).
 */
export const glint = { ms: 3 * wave.beat, band: 0.55, angle: 105, light: brandSurface.onDealEdge } as const;

/**
 * The coin toss on a tied vote (MOTION.md "Delight moments", src/screens/plans/coin.tsx): how many half turns at
 * least, how long the toss takes, how high the coin flies and how much bigger it gets at the top, the coin's size.
 */
export const coin = { turns: 7, ms: 1300, lift: 64, grow: 1.12, size: 132 } as const;

/**
 * The blob crew floating (src/components/story-card.tsx): one full loop in ms on a sine (no easing turns), how far each
 * blob rises and sways in points, and its tilt in degrees. Blobs run a third of a loop apart.
 */
export const float = { ms: 4800, rise: 5, sway: 2, tilt: 2.5 } as const;

/**
 * The live blob (src/components/blob.tsx, BRAND.md "The blob"): the blue `cheering` blob drawn in views and moving on
 * its own. `box`: the design box of the reference picture (docs/design/art/blob/), in which every length below is
 * given; the component scales the box to its `size`. Brand art: these colours are the drawing's own and the same in
 * light and dark. `loop`: the always-on idle in ms per turn (breath, float, the shines' drift), lengths chosen not to
 * line up; `sleep` slows the breath. `act`: the random idle acts, each `[min, max]` ms apart. The timelines are the
 * ones designed in Rive (docs/design/art/blob/scene.rml), in ms. `size`: the blob's width per place. `floor`: the
 * shadow he stands on (a circle flattened by `flat`; it shrinks and fades the higher he is, over `lift`). `bubble`: the
 * snore bubble at the corner of his mouth, from the face. `z`: the z's rising from his head while he sleeps (start,
 * how far they rise and drift). `enter`: how he arrives, falling in from above or hopping up from below, in box units
 * and ms; `fade` brings him up while he moves.
 */
export const blob = {
  box: { w: 416, h: 406 },
  color: {
    shine: '#F1FBFD',
    shineGlow: '0 0 12px 3px rgba(255, 255, 255, 0.55)',
    // A circle's default gradient reaches its corners: 71 % is the edge, as for the halo.
    ground: 'radial-gradient(circle, rgba(40, 70, 140, 0.3) 0%, rgba(40, 70, 140, 0.16) 40%, rgba(40, 70, 140, 0) 70%)',
    groundDark: 'radial-gradient(circle, rgba(0, 0, 0, 0.5) 0%, rgba(0, 0, 0, 0.25) 40%, rgba(0, 0, 0, 0) 70%)',
    // Clear soap, lit from the upper left, its rim a little bluer.
    bubble: 'radial-gradient(circle at 35% 30%, rgba(255, 255, 255, 0.95) 0%, rgba(225, 243, 255, 0.55) 22%, rgba(170, 212, 250, 0.4) 50%, rgba(120, 175, 240, 0.7) 70%)',
  },
  /**
   * The three friends on one rig: what differs is the colours, the eyes (`r`: the left eye's corners, top left, top
   * right, bottom left, bottom right; the right eye mirrors it; `slant`: radians, the left eye's turn) and the mouth's
   * size. Only the blue one has hands; the other two bring one out for a high-five.
   * `halo`: a square's default circle reaches its corners, so 71 % is the edge of the box; on a dark ground the pale
   * glow reads as fog, so `haloDark` is deeper and fainter. `body`: the stops are the Rive sketch's, scaled onto the
   * radius of the default circle, which reaches the farthest corner.
   */
  friend: {
    blue: {
      halo: 'radial-gradient(circle, rgba(190, 215, 252, 0.85) 0%, rgba(190, 215, 252, 0.6) 40%, rgba(190, 215, 252, 0.3) 55%, rgba(190, 215, 252, 0) 71%)',
      haloDark: 'radial-gradient(circle, rgba(96, 150, 245, 0.55) 0%, rgba(96, 150, 245, 0.35) 40%, rgba(96, 150, 245, 0.15) 55%, rgba(96, 150, 245, 0) 71%)',
      body: 'radial-gradient(circle at 65% 34%, #E8F8FF 0%, #CAEBFE 34%, #9FD3F9 59%, #6C9FE2 76%)',
      hand: 'radial-gradient(circle at 59% 39%, #E2F2FF 0%, #B9DAFA 38%, #6F9ADF 69%)',
      face: '#8CC8F8',
      eyes: { w: 18, h: 12, r: [6, 6, 3, 3], slant: 0 },
      mouth: { sx: 1, sy: 1 },
      hands: true,
    },
    // The calm one: round eyes, a small smile.
    teal: {
      halo: 'radial-gradient(circle, rgba(143, 227, 212, 0.85) 0%, rgba(143, 227, 212, 0.6) 40%, rgba(143, 227, 212, 0.3) 55%, rgba(143, 227, 212, 0) 71%)',
      haloDark: 'radial-gradient(circle, rgba(60, 190, 170, 0.5) 0%, rgba(60, 190, 170, 0.32) 40%, rgba(60, 190, 170, 0.14) 55%, rgba(60, 190, 170, 0) 71%)',
      body: 'radial-gradient(circle at 65% 34%, #9FFBF4 0%, #6DF9F0 34%, #52DDCD 59%, #46BBA8 76%)',
      hand: 'radial-gradient(circle at 59% 39%, #D2FFFA 0%, #7FEFE2 38%, #46BBA8 69%)',
      face: '#43B3AB',
      eyes: { w: 17, h: 17, r: [8.5, 8.5, 8.5, 8.5], slant: 0 },
      mouth: { sx: 0.7, sy: 0.55 },
      hands: false,
    },
    // The cheeky one: eyes slanted in towards a wide grin.
    pink: {
      halo: 'radial-gradient(circle, rgba(237, 187, 214, 0.85) 0%, rgba(237, 187, 214, 0.6) 40%, rgba(237, 187, 214, 0.3) 55%, rgba(237, 187, 214, 0) 71%)',
      haloDark: 'radial-gradient(circle, rgba(225, 110, 170, 0.5) 0%, rgba(225, 110, 170, 0.32) 40%, rgba(225, 110, 170, 0.14) 55%, rgba(225, 110, 170, 0) 71%)',
      body: 'radial-gradient(circle at 65% 34%, #FEDDF4 0%, #FDCAF0 34%, #EB9AD0 59%, #CE78A8 76%)',
      hand: 'radial-gradient(circle at 59% 39%, #FFEAF8 0%, #F5B5E0 38%, #CE78A8 69%)',
      face: '#D774AB',
      eyes: { w: 21, h: 12, r: [3, 10, 10, 6], slant: 0.5 },
      mouth: { sx: 1.15, sy: 0.95 },
      hands: false,
    },
  },
  /**
   * Two friends a hand apart (`BlobDuo`): `gap` is how far the right one's box starts after the left one's, so their
   * hands meet at `clap.hit` ms into `clapR` and `clapL`; the spark flies out from `spark.x`/`y` in the left one's box.
   */
  duo: { gap: 309 },
  clap: { hit: 330 },
  // Yellow: it shows on the flamingo poster, on the site's night poster and on either canvas.
  spark: { x: 362, y: 253, rays: 6, r: 52, w: 12, h: 34, color: '#FFD84C', from: 0.5, to: 1.3, turn: 0.35, ms: 380 },
  // Centre of the rig (the body's foot) in the box; everything on the body is placed from there.
  rig: { x: 208, y: 311 },
  halo: { x: 208, y: 208, d: 416 },
  body: { y: -107, d: 221, sx: 1.032, sy: 0.968 },
  hand: { d: 44 },
  arm: { x: 54, y: -59, hx: 43, hy: 55.5 },
  eyes: { y: -87, gap: 41 },
  mouth: { y: -85, w: 36, h: 22, top: 3, bottom: 18 },
  shine: { small: { x: 43, y: -216, d: 30 }, big: { x: 90, y: -156, d: 64 } },
  dx: -4,
  floor: { y: 322, d: 230, flat: 0.16, lift: 160 },
  bubble: { x: 15, y: -72, d: 36 },
  // The jolt when the big snore pops.
  twitch: { hop: -6, up: 90, down: 300 },
  z: { x: 300, y: 120, rise: 110, drift: 40 },
  enter: { fall: { from: -420, ms: 460 }, hop: { from: 240, peak: -90, up: 330, down: 260 }, fade: 140 },
  // `z`: one z's way up; every `snore`-th breath blows the bubble up until it pops.
  loop: { breath: 3600, sleep: 5600, float: 4400, drift: 5000, z: 3300, snore: 3, rise: 4, breathe: 0.025, glow: 0.2, shine: 1.5 },
  act: { blink: [1800, 5200], glance: [4000, 9000], wave: [9000, 20000], stir: [7000, 15000], doze: 6000 },
  curve: {
    io: [0.45, 0, 0.55, 1],
    in: [0.55, 0, 1, 0.45],
    out: [0, 0.55, 0.45, 1],
    back: [0.3, 0, 0.35, 1.25],
    dart: [0.3, 0, 0.15, 1],
  },
  /**
   * Each act: per moving part, keys `[to, ms, curve]` played one after the other from wherever the part is. A hold is
   * a key to the same value. Parts: `armL`/`armR` (radians, about the shoulder; up is + for the left, − for the right),
   * `reachL`/`reachR` (the hand out along the arm), `lean` (radians), `hop` (up is −), `sqx`/`sqy` (squash and
   * stretch), `happy` (0–1, the eyes squeezed into a smile), `mouthX`/`mouthY` (1 = the smile; − flips it to a frown),
   * `lookX`/`lookY` (the face), `eyeX`/`eyeY` (the blink), `sleepy` (0–1), `showL`/`showR` (0–1: the hand a friend
   * without hands brings out). Every act ends where the part rests.
   */
  acts: {
    blink: {
      eyeY: [[0.08, 83, 'in'], [0.08, 33], [1.06, 150, 'out'], [1, 167]],
      eyeX: [[1.12, 83, 'in'], [1.12, 33], [1, 183, 'out']],
    },
    doubleBlink: {
      eyeY: [[0.08, 83, 'in'], [0.08, 33], [0.85, 100, 'out'], [0.08, 67, 'in'], [0.08, 33], [1.06, 167, 'out'], [1, 167]],
      eyeX: [[1.12, 83, 'in'], [1.12, 33], [1.02, 100, 'out'], [1.12, 67, 'in'], [1.12, 33], [1, 200, 'out']],
    },
    glanceLeft: {
      lookX: [[-7, 267, 'dart'], [-7, 1650], [0, 450]],
      lookY: [[1.5, 267, 'dart'], [1.5, 1650], [0, 450]],
    },
    glanceUp: {
      lookX: [[7, 300, 'dart'], [7, 1650], [0, 450]],
      lookY: [[-3, 300, 'dart'], [-3, 1650], [0, 450]],
    },
    // Dip, rise past the top, four sways that shrink, down past rest and settle; the body leans a beat behind.
    hello: {
      armR: [[0.1, 267], [-1.4, 833, 'back'], [-1.1, 633], [-1.55, 700], [-1.18, 600], [-1.48, 533], [-1.3, 433], [0.08, 1167], [-0.03, 367], [0, 300]],
      reachR: [[0, 267], [7.5, 900], [7.5, 2833], [0, 1100]],
      lean: [[-0.015, 333], [0.045, 967], [0.03, 600], [0.052, 700], [0.034, 600], [0.046, 533], [-0.012, 1633], [0, 550]],
    },
    wave: {
      armR: [[0.06, 200], [-0.95, 667, 'back'], [-0.7, 500], [-1, 433], [-0.82, 367], [0.05, 917], [0, 333]],
      reachR: [[0, 200], [3.5, 717], [3.5, 1250], [0, 917]],
      lean: [[0.025, 1000], [0.015, 533], [0.03, 433], [0, 1450]],
    },
    giggle: {
      happy: [[1, 100, 'out'], [1, 450], [0, 250]],
      sqy: [[0.92, 90, 'out'], [1.05, 160], [0.98, 140], [1, 160]],
      sqx: [[1.06, 90, 'out'], [0.97, 160], [1.01, 140], [1, 160]],
      hop: [[-8, 150, 'out'], [0, 200, 'in']],
      armL: [[0.3, 120], [-0.05, 140], [0.18, 120], [0, 160]],
      armR: [[-0.3, 120], [0.05, 140], [-0.18, 120], [0, 160]],
    },
    // Two hops, both hands up and shaking, the smile wide.
    cheer: {
      happy: [[1, 120, 'out'], [1, 1300], [0, 300]],
      armL: [[1.95, 300, 'back'], [1.75, 180], [1.95, 180], [1.75, 180], [1.95, 180], [0, 520]],
      armR: [[-1.95, 300, 'back'], [-1.75, 180], [-1.95, 180], [-1.75, 180], [-1.95, 180], [0, 520]],
      hop: [[0, 80], [-26, 240, 'out'], [0, 200, 'in'], [-14, 180, 'out'], [0, 180, 'in']],
      sqy: [[0.9, 80, 'out'], [1.06, 240], [0.93, 200, 'in'], [1.03, 180], [0.97, 180], [1, 200]],
      sqx: [[1.06, 80, 'out'], [0.96, 240], [1.05, 200, 'in'], [0.98, 180], [1.02, 180], [1, 200]],
      mouthY: [[1.25, 150], [1.25, 1300], [1, 250]],
    },
    // Hands out, a tilt, the eyes up, the mouth a flat line: "ging so".
    shrug: {
      armL: [[0.75, 300, 'out'], [0.75, 700], [0, 400]],
      armR: [[-0.75, 300, 'out'], [-0.75, 700], [0, 400]],
      lean: [[0.06, 300], [0.06, 700], [0, 400]],
      sqy: [[1.03, 300], [1.03, 700], [1, 400]],
      mouthY: [[0.3, 250], [0.3, 750], [1, 400]],
      lookY: [[-3, 300], [-3, 700], [0, 400]],
    },
    // Sinks a little and looks down, the smile turned over.
    droop: {
      hop: [[6, 450], [6, 900], [0, 500]],
      sqy: [[0.95, 450], [0.95, 900], [1, 500]],
      sqx: [[1.03, 450], [1.03, 900], [1, 500]],
      lookY: [[4, 450], [4, 900], [0, 500]],
      mouthY: [[-0.55, 400], [-0.55, 950], [1, 500]],
      armL: [[-0.15, 450], [-0.15, 900], [0, 500]],
      armR: [[0.15, 450], [0.15, 900], [0, 500]],
    },
    // Looks one way, then the other, the mouth small: "war da wer?".
    peek: {
      lookX: [[-7, 267, 'dart'], [-7, 500], [7, 400], [7, 600], [0, 450]],
      lookY: [[2, 267, 'dart'], [2, 1500], [0, 450]],
      mouthX: [[0.6, 300], [0.6, 1500], [1, 400]],
      mouthY: [[0.5, 300], [0.5, 1500], [1, 400]],
    },
    // A big yawn and a stretch, then the eyes fall shut.
    yawn: {
      mouthX: [[0.7, 500], [0.7, 700], [1, 400]],
      mouthY: [[1.7, 500], [1.7, 700], [1, 400]],
      sqy: [[1.06, 500], [1.06, 700], [1, 400]],
      armL: [[0.5, 500], [0.5, 700], [0, 400]],
      armR: [[-0.5, 500], [-0.5, 700], [0, 400]],
      sleepy: [[0, 1100], [1, 1400]],
    },
    // Startled awake: a jump, the eyes wide, a look around ("hm? wer?"), then a little wave.
    wake: {
      sleepy: [[0, 200, 'out']],
      hop: [[-30, 170, 'out'], [0, 240, 'in']],
      sqy: [[1.12, 170], [0.9, 120, 'in'], [1, 220]],
      sqx: [[0.92, 170], [1.08, 120, 'in'], [1, 220]],
      eyeY: [[1.3, 170], [1.3, 600], [1, 300]],
      lookX: [[0, 500], [-7, 250, 'dart'], [-7, 350], [7, 350], [7, 350], [0, 400]],
      armR: [[0, 2000], [-0.95, 600, 'back'], [-0.7, 450], [-1, 400], [0.05, 850], [0, 300]],
    },
    // In his sleep: rolls a little and smacks his lips.
    stir: {
      lean: [[-0.05, 600], [-0.05, 500], [0, 800]],
      mouthX: [[1.35, 200], [0.8, 200], [1.35, 200], [0.9, 200], [1, 300]],
      sqx: [[1.03, 400], [1, 700]],
    },
    // The high-five to a friend on his right: leans away, swings the hand in level with his middle (it meets the
    // other's at `clap.hit`), bounces off it and hops, delighted. `clapL` is its mirror.
    clapR: {
      lean: [[-0.05, 150, 'in'], [0.09, 180, 'out'], [0.01, 170], [0.03, 170], [0, 300]],
      armR: [[0.3, 150, 'in'], [-0.79, 180, 'out'], [-0.6, 120], [-0.66, 250], [0, 370]],
      reachR: [[0, 150], [12, 180, 'out'], [8, 120], [8, 250], [0, 370]],
      showR: [[1, 100, 'out'], [1, 640], [0, 330, 'in']],
      hop: [[0, 200], [-9, 130, 'out'], [0, 120, 'in'], [-10, 180, 'out'], [0, 170, 'in']],
      sqy: [[0.95, 150, 'in'], [1.04, 180, 'out'], [0.95, 120, 'out'], [1.04, 180, 'in'], [0.96, 200, 'out'], [1, 200]],
      sqx: [[1.03, 150, 'in'], [0.98, 180, 'out'], [1.04, 120, 'out'], [0.97, 180, 'in'], [1.03, 200, 'out'], [1, 200]],
      happy: [[0, 330], [1, 80, 'out'], [1, 450], [0, 250]],
      mouthY: [[1, 330], [1.35, 80], [1.35, 450], [1, 250]],
      lookX: [[7, 170, 'dart'], [7, 560], [0, 300]],
    },
    clapL: {
      lean: [[0.05, 150, 'in'], [-0.09, 180, 'out'], [-0.01, 170], [-0.03, 170], [0, 300]],
      armL: [[-0.3, 150, 'in'], [0.79, 180, 'out'], [0.6, 120], [0.66, 250], [0, 370]],
      reachL: [[0, 150], [12, 180, 'out'], [8, 120], [8, 250], [0, 370]],
      showL: [[1, 100, 'out'], [1, 640], [0, 330, 'in']],
      hop: [[0, 200], [-9, 130, 'out'], [0, 120, 'in'], [-10, 180, 'out'], [0, 170, 'in']],
      sqy: [[0.95, 150, 'in'], [1.04, 180, 'out'], [0.95, 120, 'out'], [1.04, 180, 'in'], [0.96, 200, 'out'], [1, 200]],
      sqx: [[1.03, 150, 'in'], [0.98, 180, 'out'], [1.04, 120, 'out'], [0.97, 180, 'in'], [1.03, 200, 'out'], [1, 200]],
      happy: [[0, 330], [1, 80, 'out'], [1, 450], [0, 250]],
      mouthY: [[1, 330], [1.35, 80], [1.35, 450], [1, 250]],
      lookX: [[-7, 170, 'dart'], [-7, 560], [0, 300]],
    },
    // Touching down after he falls or hops in.
    land: {
      sqy: [[0.78, 90, 'out'], [1.08, 170], [0.97, 140], [1, 160]],
      sqx: [[1.2, 90, 'out'], [0.95, 170], [1.02, 140], [1, 160]],
      armL: [[-0.35, 90, 'out'], [0.2, 200], [0, 260]],
      armR: [[0.35, 90, 'out'], [-0.2, 200], [0, 260]],
    },
  },
  size: { illustration: 168, duo: 150 },
} as const;

/** Swiping a dismissible card away (MOTION.md §4): past this share of its width, or flung faster than this (pt/s). */
export const swipeAway = { distance: 0.35, velocity: 800 } as const;

export const ease = {
  out: Easing.bezier(0.23, 1, 0.32, 1),
  inOut: Easing.bezier(0.77, 0, 0.175, 1),
  /** For Reanimated CSS transitions (`transitionTimingFunction`). */
  cssOut: cubicBezier(0.23, 1, 0.32, 1),
  /** A light that crosses and comes back (`Sheen`). */
  cssInOut: cubicBezier(0.45, 0, 0.55, 1),
  /** Overshoots by ~10 % and settles: the pop of a picked sticker. */
  cssPop: cubicBezier(0.34, 1.56, 0.64, 1),
} as const;

/**
 * Loading (`Skeleton`, `Sheen`; MOTION.md "Loading"). `sweep`: ms per turn, the light crosses in the first `cross` of it
 * and rests for the remainder; `wait`: ms before a block fades in, so a fast answer never shows one; `step`: how much
 * later each row's light starts, so it runs down the list; `busy`: ms before a busy button lights up; `late`: ms before
 * the map says it is loading. `bar`: a text bar's height as a share of the font size (about its capitals).
 */
export const loading = { sweep: 1700, cross: '65%', wait: 120, step: 90, busy: 300, late: 900, bar: 0.74, light: 0.85, onAccent: 0.35 } as const;

/** MOTION.md "Select": a picked fill or label cross-fades in over the plain one (opacity only, so it stays under Reduce Motion). A Reanimated CSS transition. */
export const selectFade = { transitionProperty: 'opacity', transitionDuration: duration.small, transitionTimingFunction: ease.cssOut } as const;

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

/** One place for every icon: SF Symbol on iOS, Material Symbol on Android/web. A new one: run scripts/icon-font.py, the web's fonts hold only these. */
export const icons = {
  share: icon('square.and.arrow.up.fill', 'share'),
  link: icon('link', 'link'),
  story: icon('camera.fill', 'photo_camera'), // "In deine Story"
  map: icon('map.fill', 'map'),
  directions: icon('arrow.triangle.turn.up.right.diamond.fill', 'directions'),
  transit: icon('tram.fill', 'directions_transit'), // "Wie komm ich heim?"
  walk: icon('figure.walk', 'directions_walk'), // a leg on foot (Überrasch mich)
  car: icon('car.fill', 'directions_car'), // a leg by car
  taxi: icon('car.fill', 'local_taxi'), // "Wie komm ich heim?" when nothing runs
  home: icon('house.fill', 'home'),
  location: icon('location.fill', 'my_location'),
  chevron: icon('chevron.right', 'chevron_right'),
  back: icon('chevron.left', 'arrow_back'), // over a detail page's picture, where the bar has no back button of its own
  deal: icon('tag.fill', 'sell'),
  tickets: icon('ticket.fill', 'confirmation_number'),
  external: icon('arrow.up.right', 'open_in_new'),
  place: icon('mappin', 'place'),
  where: icon('mappin.and.ellipse', 'location_on'), // the day bar's place filter: where, not a place
  time: icon('clock.fill', 'schedule'),
  group: icon('person.3.fill', 'groups'),
  cancelled: icon('calendar.badge.exclamationmark', 'event_busy'),
  empty: icon('moon.zzz.fill', 'search_off'),
  offline: icon('wifi.slash', 'wifi_off'),
  vote: icon('checklist', 'how_to_vote'),
  checked: icon('checkmark.circle.fill', 'check_circle'),
  unchecked: icon('circle', 'radio_button_unchecked'),
  mail: icon('envelope.fill', 'mail'),
  account: icon('person.crop.circle.fill', 'account_circle'),
  image: icon('photo.fill', 'image'),
  signOut: icon('rectangle.portrait.and.arrow.right.fill', 'logout'),
  trash: icon('trash.fill', 'delete'),
  search: icon('magnifyingglass', 'search'),
  bell: icon('bell.fill', 'notifications'),
  morning: icon('sunrise.fill', 'wb_twilight'), // "Der Morgen danach" in Einstellungen
  settings: icon('gearshape.fill', 'settings'),
  chart: icon('chart.bar.fill', 'bar_chart'),
  edit: icon('pencil', 'edit'),
  eye: icon('eye.fill', 'visibility'),
  eyeOff: icon('eye.slash.fill', 'visibility_off'),
  qr: icon('qrcode', 'qr_code_2'),
  drop: icon('sparkle', 'auto_awesome'), // one sparkle: the three of `sparkles` drew smaller than the row icons beside it
  explore: icon('sparkles', 'explore'), // the Entdecken tab: a compass, as the native Android tab
  filter: icon('line.3.horizontal.decrease', 'filter_list'),
  copy: icon('doc.on.doc.fill', 'content_copy'),
  more: icon('ellipsis', 'more_horiz'),
  apps: icon('square.grid.2x2.fill', 'apps'), // every page of the admin area
  pause: icon('pause.fill', 'pause'),
  history: icon('clock.arrow.circlepath', 'history'),
  person: icon('person.fill', 'person'),
  shield: icon('checkmark.shield.fill', 'verified_user'),
  idCard: icon('person.text.rectangle.fill', 'badge'),
  warning: icon('exclamationmark.triangle.fill', 'warning'),
  help: icon('questionmark.circle.fill', 'help'),
  call: icon('phone.fill', 'call'), // a number that fills the dialler ("Hilfe" on a round page)
  add: icon('plus', 'add'),
  send: icon('arrow.up', 'arrow_upward'), // a chat's send button
  moveUp: icon('arrow.up', 'arrow_upward'), // how far a row moved ("Testpublikum")
  moveDown: icon('arrow.down', 'arrow_downward'),
  replies: icon('text.bubble.fill', 'chat'), // saved replies by a chat's field
  minus: icon('minus', 'remove'),
  calendar: icon('calendar', 'event'),
  repeat: icon('repeat', 'repeat'),
  store: icon('storefront.fill', 'storefront'),
  admin: icon('shield.fill', 'shield'),
  inbox: icon('tray.fill', 'inbox'),
  bolt: icon('bolt.fill', 'bolt'),
  addToPlan: icon('plus.circle', 'add_circle'),
  inPlan: icon('checkmark.circle.fill', 'check_circle'),
  close: icon('xmark', 'close'),
  info: icon('info.circle.fill', 'info'),
  terms: icon('doc.text.fill', 'description'),
  file: icon('doc.fill', 'draft'), // a mail's attachment
  print: icon('printer.fill', 'print'), // the Place's sign and the month as a file (Mein Place)
  partnerTerms: icon('signature', 'signature'),
  thanks: icon('heart.fill', 'favorite'),
  // The answers of "Wie war's?" (RoundChoice); `thanks` is its heart.
  thumbUp: icon('hand.thumbsup.fill', 'thumb_up'),
  thumbDown: icon('hand.thumbsdown.fill', 'thumb_down'),
  costs: icon('eurosign.circle.fill', 'euro'), // "Was kostet mitda?"
  rate: icon('star.fill', 'star'), // Konto's "mitda bewerten"
  feedback: icon('bubble.left.fill', 'chat_bubble'),
  plans: icon('hand.wave.fill', 'waving_hand'),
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
  // A place's facts and awareness signals on its tiles (src/components/facts.tsx).
  alcoholFree: icon('waterbottle.fill', 'local_drink'),
  student: icon('graduationcap.fill', 'school'),
  awarenessTeam: icon('person.badge.shield.checkmark.fill', 'shield_person'),
  awarenessConcept: icon('list.clipboard.fill', 'assignment'),
  queer: icon('heart.fill', 'diversity_1'),
  approachable: icon('hand.raised.fill', 'front_hand'),
  water: icon('drop.fill', 'water_drop'),
  quietRoom: icon('leaf.fill', 'spa'),
  flag: icon('flag.fill', 'flag'),
  // Schalter (admin flags): a kill switch, a test, this device, a share, the winner, undo.
  power: icon('power.circle.fill', 'power_settings_new'),
  flask: icon('flask.fill', 'science'),
  // The model at work ("die KI", docs/tech/AI.md): itself, a source it repaired, two entries that are one, a rule that holds everywhere, one that leaves out.
  ai: icon('brain.head.profile.fill', 'psychology'),
  repair: icon('wrench.adjustable.fill', 'build'),
  same: icon('square.filled.on.square', 'join_inner'),
  translate: icon('character.bubble.fill', 'translate'),
  everywhere: icon('globe.europe.africa.fill', 'public'),
  block: icon('nosign', 'block'),
  refresh: icon('arrow.clockwise', 'refresh'),
  phone: icon('iphone.gen3', 'smartphone'),
  percent: icon('percent', 'percent'),
  trophy: icon('trophy.fill', 'emoji_events'),
  undo: icon('arrow.uturn.backward.circle.fill', 'undo'),
  haptics: icon('iphone.radiowaves.left.and.right', 'vibration'),
  language: icon('globe', 'language'),
  list: icon('list.bullet', 'list'),
  // The marks of the mail composer's toolbar (src/screens/manage/admin/mail-editor.tsx).
  bold: icon('bold', 'format_bold'),
  italic: icon('italic', 'format_italic'),
  listNumbered: icon('list.number', 'format_list_numbered'),
  heading: icon('textformat.size', 'title'),
  quote: icon('text.quote', 'format_quote'),
  /** "Heute": something of yours is on today (iOS: pulses, MOTION.md "Symbol effects"). */
  live: icon('dot.radiowaves.left.and.right', 'sensors'),
  // Category marks on brand art (src/components/media.tsx).
  catQuiz: icon('questionmark.bubble.fill', 'quiz'),
  catMusic: icon('music.note', 'music_note'),
  catParty: icon('party.popper.fill', 'celebration'),
  catTheater: icon('theatermasks.fill', 'theater_comedy'),
  catCulture: icon('person.3.fill', 'diversity_3'),
  catShow: icon('sparkles', 'auto_awesome'),
  catTalk: icon('book.fill', 'menu_book'),
  catMuseum: icon('building.columns.fill', 'museum'),
  catFestival: icon('flag.2.crossed.fill', 'festival'),
  catVenue: icon('building.2.fill', 'stadium'),
  catComedy: icon('face.smiling.inverse', 'sentiment_very_satisfied'),
  catFilm: icon('film.fill', 'movie'),
  catSport: icon('figure.run', 'sports_soccer'),
  catGames: icon('gamecontroller.fill', 'sports_esports'),
  catPlay: icon('figure.bowling', 'attractions'),
  catPark: icon('tree.fill', 'park'),
  catWorkshop: icon('graduationcap.fill', 'school'),
  catMarket: icon('basket.fill', 'shopping_basket'),
  catRestaurant: icon('fork.knife', 'restaurant'),
  catSnack: icon('takeoutbag.and.cup.and.straw.fill', 'fastfood'),
  catFood: icon('fork.knife.circle.fill', 'brunch_dining'),
  catPub: icon('mug.fill', 'sports_bar'),
  catShisha: icon('smoke.fill', 'vaping_rooms'),
  catBar: icon('wineglass.fill', 'local_bar'),
  catClub: icon('music.mic', 'nightlife'),
  catBeergarden: icon('umbrella.fill', 'deck'),
  catCafe: icon('cup.and.saucer.fill', 'local_cafe'),
  // The sky of Entdecken's weather line (convex/lib/weather.ts `Sky`).
  skyClear: icon('sun.max.fill', 'sunny'),
  skyPartly: icon('cloud.sun.fill', 'partly_cloudy_day'),
  skyCloudy: icon('cloud.fill', 'cloud'),
  skyFog: icon('cloud.fog.fill', 'foggy'),
  skyWind: icon('wind', 'air'),
  skyRain: icon('cloud.rain.fill', 'rainy'),
  skySleet: icon('cloud.sleet.fill', 'weather_mix'),
  skySnow: icon('cloud.snow.fill', 'weather_snowy'),
  skyHail: icon('cloud.hail.fill', 'weather_hail'),
  skyThunder: icon('cloud.bolt.fill', 'thunderstorm'),
} as const;

/**
 * Icons are filled (owner, 2026-12-01). The outline is only the "off" half of an on/off pair: these keep Material Symbols'
 * regular style on Android and web, every other icon is drawn in the filled one. iOS: the name says it (`.fill`).
 */
export const outlineIcons: ReadonlySet<keyof typeof icons> = new Set(['unchecked', 'addToPlan', 'keep', 'save', 'follow']);

export const iconSize = { inline: 16, body: 20, button: 24, hero: 28, art: 44, illustration: 120 } as const;

/**
 * Android's M3 Expressive floating actions (src/components/fab.tsx): the FAB's height (`size`, extended or not) and the
 * floating toolbar's height. Corners are `radius.lg` for the FAB (squared to `radius.md` while pressed) and full for the toolbar.
 */
export const fab = { size: control.md + space.sm, toolbar: control.md + space.lg } as const;

/** Android's M3 outlined text field (`Field` in src/components/form.tsx): the outline's width at rest and while focused. Corners are `radius.xs`. */
export const outlinedField = { line: 1, focusLine: 2 } as const;
