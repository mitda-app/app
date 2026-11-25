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

/** Bundled in the root layout via useFonts; the key doubles as the family name on every platform. */
export const DISPLAY_FONT = 'Unbounded_800ExtraBold';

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
} as const;

export const iconSize = { inline: 16, body: 20, button: 24, hero: 28 } as const;
