/**
 * Design tokens. Spec: docs/design/FOUNDATIONS.md and docs/design/MOTION.md — keep both in sync.
 * Components import tokens; screens import components. No visual literals outside this file.
 */
import '@/global.css';

import { isLiquidGlassAvailable } from 'expo-glass-effect';
import { Color } from 'expo-router';
import type { SymbolViewProps } from 'expo-symbols';
import { Platform, type ColorValue, type TextStyle } from 'react-native';
import { cubicBezier, Easing, useReducedMotion } from 'react-native-reanimated';

import { useColorScheme } from '@/hooks/use-color-scheme';

const ios = process.env.EXPO_OS === 'ios';

/** Native semantic color; web reads the CSS variable (light/dark via media query in global.css). */
const c = (iosColor: ColorValue, androidColor: ColorValue, webVar: string) =>
  Platform.select<ColorValue>({ ios: iosColor, android: androidColor, default: `var(--${webVar})` });

/** Static-safe semantic colors. They adapt to dark mode, contrast settings and Material You. */
export const colors = {
  background: c(Color.ios.systemBackground, Color.android.dynamic.surface, 'background'),
  groupedBackground: c(Color.ios.systemGroupedBackground, Color.android.dynamic.surfaceContainerLow, 'grouped-background'),
  surface: c(Color.ios.secondarySystemBackground, Color.android.dynamic.surfaceContainer, 'surface'),
  surfaceRaised: c(Color.ios.tertiarySystemBackground, Color.android.dynamic.surfaceContainerHigh, 'surface-raised'),
  fill: c(Color.ios.tertiarySystemFill, Color.android.dynamic.surfaceContainerHighest, 'fill'),
  label: c(Color.ios.label, Color.android.dynamic.onSurface, 'label'),
  secondaryLabel: c(Color.ios.secondaryLabel, Color.android.dynamic.onSurfaceVariant, 'secondary-label'),
  tertiaryLabel: c(Color.ios.tertiaryLabel, Color.android.dynamic.outline, 'tertiary-label'),
  separator: c(Color.ios.separator, Color.android.dynamic.outlineVariant, 'separator'),
  destructive: c(Color.ios.systemRed, Color.android.dynamic.error, 'destructive'),
} as const;

/** Brand palette: fixed on every platform (does not follow dynamic color). Roles: docs/design/BRAND.md#colour. */
const brandPalette = {
  // dealText: plum as text, 5:1 on light surfaces; a lighter plum in dark (plum itself is 3:1 on dark surfaces).
  light: { accent: '#004AFD', onAccent: '#FFFFFF', accentContainer: '#FAC7E1', onAccentContainer: '#2A0A1E', deal: '#A5467C', onDeal: '#FFFFFF', dealText: '#A5467C' },
  dark: { accent: '#3A67FF', onAccent: '#FFFFFF', accentContainer: '#3A1430', onAccentContainer: '#FAC7E1', deal: '#A5467C', onDeal: '#FFFFFF', dealText: '#E58BBE' },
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

/** Bundled in the root layout via useFonts; the key doubles as the family name on every platform. */
export const DISPLAY_FONT = 'Unbounded_800ExtraBold';
/** Body font on brand surfaces outside native screens (web vote page, BRAND.md "Type"). Web only. */
export const BRAND_BODY_FONT = 'DMSans_400Regular';
export const BRAND_BODY_FONT_BOLD = 'DMSans_700Bold';

/**
 * Brand surface (BRAND.md "Reference look"): full-bleed flamingo with a plum corner, ink text, blue as the only action.
 * Used on the web vote page and share cards only. Fixed colours, same in dark mode, like a poster.
 */
/**
 * Brand art (BRAND.md "The brand in the app"): the picture a card or page shows when the entry has no photo.
 * Poster colours, the same in light and dark. Events are pink, places are ink, so the kind reads at a glance.
 * `pill`/`onPill` = the kind pill that sits on top (also used over photos).
 */
export const brandArt = {
  event: [
    { bg: '#FAC7E1', shape: '#A5467C', dot: '#004AFD', icon: '#2A0A1E' },
    { bg: '#A5467C', shape: '#FAC7E1', dot: '#2A0A1E', icon: '#FFFFFF' },
  ],
  place: [{ bg: '#2A0A1E', shape: '#004AFD', dot: '#FAC7E1', icon: '#FAC7E1' }],
  pill: { event: { bg: '#2A0A1E', fg: '#FAC7E1' }, place: { bg: '#FAC7E1', fg: '#2A0A1E' } },
  /** Deal sticker: plum with a white edge, so it holds on any photo or art. */
  sticker: { bg: '#A5467C', fg: '#FFFFFF', edge: '#FFFFFF' },
  /** Photo credit tag on a free stock photo: dark scrim so it reads on any picture. */
  credit: { bg: 'rgba(0, 0, 0, 0.55)', fg: '#FFFFFF' },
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
  sphere: 'radial-gradient(circle at 35% 35%, #ffd9ec, #A5467C 60%, #5a1d42)',
  sphereBlue: 'radial-gradient(circle at 35% 35%, #9fb6ff, #004AFD 65%, #00238a)',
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
    muted: 'rgba(250, 199, 225, 0.75)',
    card: 'rgba(255, 255, 255, 0.1)',
    on: '#FAC7E1',
    onFg: '#2A0A1E',
  },
} as const;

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

export const space = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;
export const radius = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28, full: 9999 } as const;
export const shadow = { floating: '0 4px 16px rgba(0, 0, 0, 0.12)', sticker: '0 2px 6px rgba(0, 0, 0, 0.18)' } as const;
/** Events outside the viewer's age (docs/tech/AGE.md): greyed, still tappable, always with the age badge. */
export const unfitOpacity = 0.5;
/** Initials bubbles for people (src/components/avatar-stack.tsx). `overlap` is the share of the diameter a bubble covers of its neighbour. */
export const avatar = { size: { sm: 24, md: 32, lg: 44 }, overlap: 0.28, ring: 2 } as const;
/** Width of a card in the feed's picks rail: one and a half cards show on a phone, so it reads as scrollable. */
export const railCard = 232;
/** The lead card on Entdecken: `aspect` of its picture (width / height). */
export const leadCard = { aspect: 1.25 } as const;
/** A row of Entdecken's timeline: least width of the time column (so thumbnails line up) and the square thumbnail's side. */
export const timelineRow = { time: 60, thumb: 52 } as const;
/**
 * Scroll-linked parallax (the lead card's picture): the picture is drawn `scale` times too large and moves at
 * `factor` of the scroll, never further than the extra room. Off under Reduce Motion.
 */
export const parallax = { factor: 0.12, scale: 1.16 } as const;
/** Pläne tab cards (src/screens/plans): picture shapes as width / height, and the height of a vote card's share bar. */
export const planCard = { hero: 1.8, poster: 1.6, strip: 3.2, bar: 6 } as const;
export const MaxContentWidth = 720;
/** Dashboard on wide web: from this window width on, list and detail sit side by side (docs/tech/MANAGE.md). */
export const WideBreakpoint = 1000;
export const MaxWideWidth = 1240;
/** Web only: room for the floating tab pill at the bottom (global.css). Native tab bars inset scroll views themselves. */
export const tabBarInset = process.env.EXPO_OS === 'web' ? 72 : 0;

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

/** The hand's wave (src/components/waving-hand.tsx); haptic.wave pulses on the same beat. */
export const wave = { beat: 180, angles: [-14, 12, -8, 0] } as const;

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
  chevron: icon('chevron.right', 'chevron_right'),
  deal: icon('tag.fill', 'sell'),
  tickets: icon('ticket', 'confirmation_number'),
  external: icon('arrow.up.right', 'open_in_new'),
  place: icon('mappin.and.ellipse', 'place'),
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
  filterOn: icon('line.3.horizontal.decrease.circle.fill', 'filter_alt'),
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

export const iconSize = { inline: 16, body: 20, button: 24, hero: 28, art: 44 } as const;
