import { useContext } from 'react';
import { View } from 'react-native';

import { OnSoft, ThemedText } from '@/components/themed-text';
import { colors, onSoft, radius, space } from '@/constants/theme';

/** Small factual tag (price, age, category). Not interactive. */
export function Badge({ label, muted }: { label: string; muted?: boolean }) {
  const soft = useContext(OnSoft);
  return (
    <View
      style={{
        borderRadius: radius.sm,
        borderCurve: 'continuous',
        paddingHorizontal: space.sm,
        paddingVertical: space.xxs,
        backgroundColor: muted ? 'transparent' : soft ? onSoft.fill : colors.fill,
        borderWidth: muted ? 1 : 0,
        borderColor: soft ? onSoft.fill : colors.separator,
      }}>
      <ThemedText variant="caption" tone={muted ? 'secondaryLabel' : 'label'} style={{ fontVariant: ['tabular-nums'] }}>
        {label}
      </ThemedText>
    </View>
  );
}
