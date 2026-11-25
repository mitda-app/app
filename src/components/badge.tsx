import { View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { colors, radius, space } from '@/constants/theme';

/** Small factual tag (price, age, category). Not interactive. */
export function Badge({ label, muted }: { label: string; muted?: boolean }) {
  return (
    <View
      style={{
        borderRadius: radius.sm,
        borderCurve: 'continuous',
        paddingHorizontal: space.sm,
        paddingVertical: space.xxs,
        backgroundColor: muted ? 'transparent' : colors.fill,
        borderWidth: muted ? 1 : 0,
        borderColor: colors.separator,
      }}>
      <ThemedText variant="caption" tone={muted ? 'secondaryLabel' : 'label'} style={{ fontVariant: ['tabular-nums'] }}>
        {label}
      </ThemedText>
    </View>
  );
}
