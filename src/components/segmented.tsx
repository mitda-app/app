import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Touchable } from '@/components/touchable';
import { ThemedText } from '@/components/themed-text';
import { colors, duration, ease, radius, space, touchTarget } from '@/constants/theme';
import { haptic } from '@/utils/haptics';

export type SegmentedProps<T extends string> = {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
};

/** Web fallback. Native: segmented.ios.tsx (SwiftUI) and segmented.android.tsx (M3 connected buttons). ≤ 3 segments. */
export function Segmented<T extends string>({ options, value, onChange }: SegmentedProps<T>) {
  return (
    <View
      accessibilityRole="tablist"
      style={{ flexDirection: 'row', padding: space.xxs, borderRadius: radius.full, backgroundColor: colors.fill }}>
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Touchable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => {
              if (selected) return;
              haptic.select();
              onChange(o.value);
            }}
            style={{
              flex: 1,
              minHeight: touchTarget - space.xs,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: radius.full,
            }}>
            {/* The picked segment's surface fades in, the left one's out (MOTION.md "Select"). */}
            <Animated.View
              pointerEvents="none"
              style={[
                StyleSheet.absoluteFill,
                { borderRadius: radius.full, backgroundColor: colors.surfaceRaised, opacity: selected ? 1 : 0 },
                { transitionProperty: 'opacity', transitionDuration: duration.small, transitionTimingFunction: ease.cssOut },
              ]}
            />
            <ThemedText variant="label">{o.label}</ThemedText>
          </Touchable>
        );
      })}
    </View>
  );
}
