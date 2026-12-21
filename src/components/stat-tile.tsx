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
const thirdTile = { flexGrow: 1, flexBasis: '28%' } as const;
const tileSurface = { flexGrow: 1, gap: space.xxs } as const;

/**
 * One number with its label; a changing number rolls. With `onPress` the tile is the way to the list behind the number.
 * @use A count with its label on the dashboard's overview pages (numbers, redemptions), inside `StatTiles`. With `onPress` it leads to the list behind the number.
 * @not A number the user changes (`Stepper`). A fact about an event or place (`ListRow`). A live signal in the consumer app: those are words on a line that is already there, never a count of people (`useLiveLabel`).
 * @limit Always inside `StatTiles`. `text`: how the value reads when it is no plain count (money). `third`: three to a row, for short labels.
 */
export function StatTile({ value, text, label, third, onPress }: { value: number; text?: string; label: string; third?: boolean; onPress?: () => void }) {
  const content = (
    <>
      <RollingNumber value={value} variant={third ? 'displayStub' : 'displaySmall'}>
        {text ?? value.toLocaleString(i18n.locale)}
      </RollingNumber>
      <ThemedText variant="subhead" tone="secondaryLabel">
        {label}
      </ThemedText>
    </>
  );
  return (
    // A tile that comes or goes with live data (the first redemption today, a queue emptied) fades, the others slide.
    <Appear style={third ? thirdTile : tile}>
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

/**
 * `StatTile`s side by side, wrapping. Nothing on the first frame: only a tile that comes later fades in.
 * @use The wrapping row around `StatTile`s, two to a row.
 * @not Anything but `StatTile`s. A shelf of cards (`Rail`). Grouped rows (`Section`).
 */
export function StatTiles({ children }: { children: ReactNode }) {
  return (
    <LayoutAnimationConfig skipEntering>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>{children}</View>
    </LayoutAnimationConfig>
  );
}
