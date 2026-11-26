import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { colors, radius, space } from '@/constants/theme';

/** The one content surface: cards, grouped rows, info boxes. Spread it where a pressable has to be the surface itself. */
export const cardSurface = { borderRadius: radius.xl, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: colors.surface } as const;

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
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: level === 'group' ? space.xs : 0 }}>
      <ThemedText variant={level === 'editorial' ? 'displaySmall' : 'headline'} accessibilityRole="header" style={{ flex: 1 }}>
        {title}
      </ThemedText>
      {accessory}
    </View>
  );
}
