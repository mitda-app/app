import type { ReactNode } from 'react';
import { View } from 'react-native';
import { LayoutAnimationConfig } from 'react-native-reanimated';

import { Card, cardSurface } from '@/components/card';
import { Appear } from '@/components/motion';
import { RollingNumber } from '@/components/rolling-number';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { space, touchTarget } from '@/constants/theme';
import { i18n } from '@/i18n';

// The tile's place in the row, and the surface that fills it.
const tile = { flexGrow: 1, flexBasis: '40%' } as const;
const tileSurface = { flexGrow: 1, gap: space.xxs } as const;

/** One number with its label; a changing number rolls. With `onPress` the tile is the way to the list behind the number. */
export function StatTile({ value, label, onPress }: { value: number; label: string; onPress?: () => void }) {
  const content = (
    <>
      <RollingNumber value={value} variant="displaySmall">
        {value.toLocaleString(i18n.locale)}
      </RollingNumber>
      <ThemedText variant="subhead" tone="secondaryLabel">
        {label}
      </ThemedText>
    </>
  );
  return (
    // A tile that comes or goes with live data (the first redemption today, a queue emptied) fades, the others slide.
    <Appear style={tile}>
      {onPress ? (
        <Touchable accessibilityRole="link" onPress={onPress} style={[cardSurface, tileSurface, { minHeight: touchTarget, padding: space.lg }]}>
          {content}
        </Touchable>
      ) : (
        <Card accessible style={tileSurface}>
          {content}
        </Card>
      )}
    </Appear>
  );
}

/** `StatTile`s side by side, wrapping. Nothing on the first frame: only a tile that comes later fades in. */
export function StatTiles({ children }: { children: ReactNode }) {
  return (
    <LayoutAnimationConfig skipEntering>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>{children}</View>
    </LayoutAnimationConfig>
  );
}
