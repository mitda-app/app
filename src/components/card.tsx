import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';
import { LayoutAnimationConfig } from 'react-native-reanimated';

import { useLargeText } from '@/components/card-frame';
import { Appear, Swap } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { colors, liveStyle, radius, space } from '@/constants/theme';

/** The one content surface: cards, grouped rows, info boxes. Spread it where a pressable has to be the surface itself. */
export const cardSurface = liveStyle({
  borderRadius: radius.xl,
  borderCurve: 'continuous',
  overflow: 'hidden',
  get backgroundColor() {
    return colors.surface; // read on use: Android's value follows the scheme
  },
} as const);

/** A padded surface for a few lines of content (an info box, a prompt, a result). Rows go in a `Section`, not here. */
export function Card({ children, style, ...rest }: { children: ReactNode; style?: StyleProp<ViewStyle> } & ViewProps) {
  return (
    <View {...rest} style={[cardSurface, { padding: space.lg, gap: space.md }, style]}>
      {children}
    </View>
  );
}

/**
 * The label above a group. Two levels, nothing else (owner, 2026-11-26):
 * `editorial`: display font, for the sections of a content page (feed, place, surprise, a dashboard overview).
 * `group`: plain headline, for grouped rows, settings and forms (`Section` renders this one itself).
 */
export function SectionHeader({ title, level = 'group', accessory }: { title: string; level?: 'editorial' | 'group'; accessory?: ReactNode }) {
  // Large text: the accessory goes under the title instead of squeezing it onto three lines.
  const stack = useLargeText() && !!accessory;
  return (
    <View
      style={[
        { gap: space.md, paddingHorizontal: level === 'group' ? space.xs : 0 },
        stack ? { alignItems: 'flex-start', gap: space.xs } : { flexDirection: 'row', alignItems: 'center' },
      ]}>
      {/* A count or a name that changes while it is showing cross-fades. */}
      <Swap id={title} style={stack ? { alignSelf: 'stretch' } : { flex: 1 }}>
        {/* Web: an <h2> under the page's title (react-native-web makes every header without a level an <h1>). */}
        <ThemedText variant={level === 'editorial' ? 'displaySmall' : 'headline'} accessibilityRole="header" {...({ 'aria-level': 2 } as object)}>
          {title}
        </ThemedText>
      </Swap>
      {/* An accessory that comes or goes later ("In der Nähe" once answered) fades; one there from the start is just there. */}
      {/* Beside the title at most half the row, so it never pushes the title; a long label truncates (Button `truncate`). */}
      <LayoutAnimationConfig skipEntering>{accessory ? <Appear style={stack ? undefined : { flexShrink: 1, maxWidth: '50%' }}>{accessory}</Appear> : null}</LayoutAnimationConfig>
    </View>
  );
}
