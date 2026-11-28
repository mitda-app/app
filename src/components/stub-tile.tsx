import { View } from 'react-native';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { categoryColors, radius, space, timelineRow, type icons } from '@/constants/theme';

/**
 * A small tile in a soft brand or category colour with one big line in the display font: the date of an event in a
 * list ("FR" over "28") and the way home's departure (a tram before "02:26", on one line). Ink text: the soft colours
 * are fixed, like a poster. It is only as wide as its content.
 */
export function StubTile({ caption, big, color, icon }: { caption?: string; big: string; color: string; icon?: keyof typeof icons }) {
  return (
    <View
      style={{
        minWidth: timelineRow.thumb,
        paddingHorizontal: space.sm,
        paddingVertical: space.xs,
        borderRadius: radius.md,
        borderCurve: 'continuous',
        backgroundColor: color,
        alignSelf: 'flex-start',
        alignItems: 'center',
        justifyContent: 'center',
        ...(icon && { flexDirection: 'row', gap: space.sm, paddingHorizontal: space.md }),
      }}>
      {icon ? <Icon name={icon} size="body" color={categoryColors.on} /> : null}
      {caption ? (
        <ThemedText variant="captionStrong" maxFontSizeMultiplier={1.4} style={{ color: categoryColors.on, textTransform: 'uppercase' }}>
          {caption}
        </ThemedText>
      ) : null}
      <ThemedText variant="displaySmall" maxFontSizeMultiplier={1.4} style={{ color: categoryColors.on, fontVariant: ['tabular-nums'] }}>
        {big}
      </ThemedText>
    </View>
  );
}
