/**
 * Design tokens. Spec: docs/design/FOUNDATIONS.md and docs/design/MOTION.md — keep both in sync.
 * Components import tokens; screens import components. No visual literals outside this file.
 */
import '@/global.css';

import { Color } from 'expo-router';
import type { SymbolViewProps } from 'expo-symbols';
import { Platform, type ColorValue, type TextStyle } from 'react-native';
import { cubicBezier, Easing } from 'react-native-reanimated';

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
  light: { accent: '#004AFD', onAccent: '#FFFFFF', accentContainer: '#FAC7E1', onAccentContainer: '#2A0A1E', deal: '#A5467C', onDeal: '#FFFFFF' },
  dark: { accent: '#3A67FF', onAccent: '#FFFFFF', accentContainer: '#3A1430', onAccentContainer: '#FAC7E1', deal: '#A5467C', onDeal: '#FFFFFF' },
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

/** Text roles: iOS = HIG text styles, Android/web = M3 roles. Sizes scale with the user's text size. */
export const type = {
  display: { fontFamily: DISPLAY_FONT, fontSize: ios ? 34 : 36, lineHeight: ios ? 41 : 44, letterSpacing: -0.5 },
  /** Brand display font at a smaller size: deal headline, card hero lines. */
  displaySmall: { fontFamily: DISPLAY_FONT, fontSize: 24, lineHeight: 28, letterSpacing: -0.3 },
  title: ios ? { fontSize: 22, lineHeight: 28, fontWeight: '700' } : { fontSize: 24, lineHeight: 32, fontWeight: '400' },
  headline: ios ? { fontSize: 17, lineHeight: 22, fontWeight: '600' } : { fontSize: 16, lineHeight: 24, fontWeight: '500' },
  body: ios ? { fontSize: 17, lineHeight: 22 } : { fontSize: 16, lineHeight: 24 },
  subhead: ios ? { fontSize: 15, lineHeight: 20 } : { fontSize: 14, lineHeight: 20 },
  label: ios ? { fontSize: 15, lineHeight: 20, fontWeight: '600' } : { fontSize: 14, lineHeight: 20, fontWeight: '500' },
  caption: { fontSize: 12, lineHeight: 16 },
} as const satisfies Record<string, TextStyle>;

export const space = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;
export const radius = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28, full: 9999 } as const;
export const shadow = { floating: '0 4px 16px rgba(0, 0, 0, 0.12)' } as const;
export const MaxContentWidth = 720;

/** Native chrome only: no custom bar backgrounds, so iOS draws Liquid Glass + scroll-edge effects. Shared by every Stack. */
export const stackScreenOptions = {
  headerBackButtonDisplayMode: 'minimal',
  headerTransparent: ios,
  headerShadowVisible: false,
  headerLargeTitleShadowVisible: false,
  headerLargeStyle: { backgroundColor: 'transparent' },
  contentStyle: { backgroundColor: colors.background },
} as const;

/** Minimum touch target: 44pt iOS, 48dp Android. */
export const touchTarget = ios ? 44 : 48;

export const duration = { press: 120, small: 180, enter: 250, image: 200 } as const;

export const ease = {
  out: Easing.bezier(0.23, 1, 0.32, 1),
  inOut: Easing.bezier(0.77, 0, 0.175, 1),
  /** For Reanimated CSS transitions (`transitionTimingFunction`). */
  cssOut: cubicBezier(0.23, 1, 0.32, 1),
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
  apple: icon('apple.logo', 'account_circle'),
  google: icon('globe', 'account_circle'),
  mail: icon('envelope', 'mail'),
  account: icon('person.crop.circle', 'account_circle'),
  image: icon('photo', 'image'),
  signOut: icon('rectangle.portrait.and.arrow.right', 'logout'),
  trash: icon('trash', 'delete'),
  add: icon('plus', 'add'),
  calendar: icon('calendar', 'event'),
  repeat: icon('repeat', 'repeat'),
  store: icon('storefront', 'storefront'),
  admin: icon('shield', 'shield'),
  inbox: icon('tray', 'inbox'),
  bolt: icon('bolt', 'bolt'),
} as const;

export const iconSize = { inline: 16, body: 20, button: 24, hero: 28 } as const;
