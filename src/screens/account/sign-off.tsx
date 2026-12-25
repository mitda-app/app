import Constants from 'expo-constants';
import { Image } from 'expo-image';
import type { Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import { Swap } from '@/components/motion';
import { SocialLinks } from '@/components/social-links';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { categoryColors, colors, control, duration, space, stagger } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { t } from '@/i18n';

// Drawn in docs/design/art, rendered by scripts/brand-assets.mjs. The web gets the vector file (sharp at any width).
const web = process.env.EXPO_OS === 'web';
const SKYLINE = {
  light: web ? require('@/assets/images/brand/chemnitz.svg') : require('@/assets/images/brand/chemnitz.png'),
  dark: web ? require('@/assets/images/brand/chemnitz-dark.svg') : require('@/assets/images/brand/chemnitz-dark.png'),
  w: 360,
  h: 104,
} as const;

// The hotel's windows, in the drawing's own units (its slab is x 266–322, y 26–100): five across, six down.
const GRID = { x: 273, y: 34, dx: 9.4, dy: 10.5, w: 5, h: 5.5, cols: 5, rows: 6 } as const;
/** How many windows there are: a place more than this lights nothing new. */
export const WINDOWS = GRID.cols * GRID.rows;
// The order they light up in: scattered, and the same on every phone, so a window that is on stays on.
const ORDER = [12, 3, 27, 20, 11, 8, 24, 15, 1, 18, 29, 6, 22, 13, 4, 26, 9, 17, 0, 21, 14, 28, 7, 2, 23, 10, 19, 5, 25, 16];
const UNLIT = 0.12;

/**
 * The foot of Konto: the city drawn in the hand's flat style (the tram, the Roter Turm, the Nischel, the Rathaus, the
 * high-rise and the painted chimney), then a line, where it is made and which version this is. Found by scrolling to
 * the very end. The version leads to /changelog. The drawing stands still; the hotel's windows are the one thing that lives: `lit` of them are on, one
 * per place the person has been to, and they come on one after the other when the number is known (Reduce Motion: at
 * once). `line` says it in words.
 */
export function SignOff({ lit = 0, line }: { lit?: number; line?: string }) {
  const dark = useColorScheme() === 'dark';
  const reduce = useReducedMotion();
  const version = Constants.expoConfig?.version;
  // Starts dark and switches on after the first frame, so the windows are seen coming on.
  const [on, setOn] = useState(0);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setOn(Math.min(lit, WINDOWS)));
    return () => cancelAnimationFrame(frame);
  }, [lit]);
  // Yellow as on the chimney's top block: the strong one on the light building, the soft one on the dark.
  const glow = dark ? categoryColors.yellow.soft : categoryColors.yellow.strong;
  return (
    <View style={{ alignItems: 'center', gap: space.md, paddingTop: space.xl }}>
      {/* Decorative: the line under it says it. As wide as the column, never wider than drawn. */}
      <View accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ width: '100%', maxWidth: SKYLINE.w, aspectRatio: SKYLINE.w / SKYLINE.h }}>
        <Image source={SKYLINE[dark ? 'dark' : 'light']} contentFit="contain" accessible={false} style={{ width: '100%', height: '100%' }} />
        {ORDER.map((slot, i) => {
          const box = {
            position: 'absolute',
            left: `${((GRID.x + (slot % GRID.cols) * GRID.dx) / SKYLINE.w) * 100}%`,
            top: `${((GRID.y + Math.floor(slot / GRID.cols) * GRID.dy) / SKYLINE.h) * 100}%`,
            width: `${(GRID.w / SKYLINE.w) * 100}%`,
            height: `${(GRID.h / SKYLINE.h) * 100}%`,
            // design-ok: part of the drawing (a 5-unit window of a 360-unit picture), smaller than any shape token
            borderRadius: 1,
            overflow: 'hidden',
          } as const;
          return (
            <View key={slot} style={box}>
              <View style={{ flex: 1, backgroundColor: colors.label, opacity: UNLIT }} />
              <Animated.View
                style={{
                  position: 'absolute',
                  inset: 0,
                  backgroundColor: glow,
                  opacity: i < on ? 1 : 0,
                  transitionProperty: 'opacity',
                  transitionDuration: reduce ? 0 : duration.enter,
                  transitionDelay: reduce ? 0 : i * stagger.gap * 2,
                }}
              />
            </View>
          );
        })}
      </View>
      <View style={{ alignItems: 'center', gap: space.xxs }}>
        {line ? (
          <Swap id={line}>
            <ThemedText variant="subhead" tone="secondaryLabel" style={{ textAlign: 'center' }}>
              {line}
            </ThemedText>
          </Swap>
        ) : null}
        <SocialLinks />
        <ThemedText variant={line ? 'caption' : 'subhead'} tone="secondaryLabel">
          {t('settings.madeIn')}
        </ThemedText>
        {version ? (
          <Touchable accessibilityRole="link" accessibilityHint={t('site.changelog.nav')} href={'/changelog' as Href} hitSlop={control.slop}>
            <ThemedText variant="caption" tone="secondaryLabel" style={{ fontVariant: ['tabular-nums'] }}>
              {t('settings.version', { version })}
            </ThemedText>
          </Touchable>
        ) : null}
      </View>
    </View>
  );
}
