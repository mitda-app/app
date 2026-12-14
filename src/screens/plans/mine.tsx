// "Deins" on Pläne (v1.47): what the person keeps here, as tiles instead of one card per thing.
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { cardSurface } from '@/components/card';
import { useLargeText } from '@/components/card-frame';
import { Icon } from '@/components/icon';
import { RollingNumber } from '@/components/rolling-number';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { space, useBrand, type icons } from '@/constants/theme';

export type MineTile = {
  key: string;
  label: string;
  /** One quiet line: what is in it ("Nächstes: Sa., Satir Live"). */
  line?: string;
  icon: keyof typeof icons;
  /** The count in the display font, rolling when it changes; without it `lead` (an avatar stack) or nothing. */
  count?: number;
  lead?: ReactNode;
  /** On, like a picked quick action: a deal claim that is running now. Ink, as every picked thing (BRAND.md). */
  on?: boolean;
  onPress: () => void;
};

/**
 * The tiles of "Deins": the same surface as an event page's quick actions (`DetailAction`), with a count or the
 * people on top and a word and one line under it. Two to a row; with an odd number the first takes the whole row, so
 * none stands alone; at the largest text one to a row. A tile with nothing in it is not passed at all.
 */
export function MineTiles({ tiles }: { tiles: MineTile[] }) {
  const brand = useBrand();
  const large = useLargeText();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
      {tiles.map((x, i) => {
        const ink = x.on ? { color: brand.onSelected } : undefined;
        return (
          <Touchable
            key={x.key}
            accessibilityRole="link"
            accessibilityLabel={[x.count != null ? `${x.count} ${x.label}` : x.label, x.line].filter(Boolean).join(', ')}
            onPress={x.onPress}
            style={[
              cardSurface,
              { flexGrow: 1, flexShrink: 1, flexBasis: large || (i === 0 && tiles.length % 2 === 1) ? '100%' : '40%', padding: space.lg, gap: space.sm },
              x.on && { backgroundColor: brand.selected },
            ]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm }}>
              {x.count != null ? (
                <RollingNumber value={x.count} variant="displaySmall" style={[{ fontVariant: ['tabular-nums'] }, ink]}>
                  {String(x.count)}
                </RollingNumber>
              ) : (
                (x.lead ?? <View />)
              )}
              <Icon name={x.icon} color={x.on ? brand.onSelected : undefined} />
            </View>
            <View style={{ gap: space.xxs }}>
              <ThemedText variant="headline" style={ink}>
                {x.label}
              </ThemedText>
              {x.line ? (
                <ThemedText variant="caption" tone="secondaryLabel" numberOfLines={1} style={ink}>
                  {x.line}
                </ThemedText>
              ) : null}
            </View>
          </Touchable>
        );
      })}
    </View>
  );
}
