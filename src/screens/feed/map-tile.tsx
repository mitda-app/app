import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { EventMap } from '@/components/event-map';
import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, radius, space } from '@/constants/theme';
import { t } from '@/i18n';
import type { Pin } from '@/utils/map-pins';

const MAP_HEIGHT = 120;

/** Small map preview in the feed. The whole tile is one button into the map tab; the map itself takes no touches. */
export function MapTile({ pins }: { pins: Pin[] }) {
  const router = useRouter();
  const label = pins.length > 0 ? t('map.nudge', { count: pins.length }) : t('map.nudgeEmpty');
  return (
    <Touchable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => router.navigate('/map')}
      style={{ borderRadius: radius.xl, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: colors.surface }}>
      <View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ height: MAP_HEIGHT }}>
        <EventMap pins={pins} style={{ flex: 1 }} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.md, paddingHorizontal: space.lg }}>
        <Icon name="map" />
        <ThemedText variant="label" style={{ flex: 1 }}>
          {label}
        </ThemedText>
        <Icon name="chevron" size="inline" color={colors.tertiaryLabel} />
      </View>
    </Touchable>
  );
}
