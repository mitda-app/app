import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Touchable } from '@/components/touchable';
import { ThemedText } from '@/components/themed-text';
import { colors, radius, selectFade, space, touchTarget } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { arrowFocus, type KeyEvent } from '@/utils/arrow-keys';
import { haptic } from '@/utils/haptics';

export type SegmentedProps<T extends string> = {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
};

/**
 * Web fallback. Native: segmented.ios.tsx (SwiftUI) and segmented.android.tsx (M3 connected buttons). ≤ 3 segments.
 * @use One of two or three views or modes of the same content, always one picked: the kind in the filter sheet, a team member's role, an evening's travel mode, a dashboard page's panes.
 * @not Filters that can be off or combined (`Chip`). Picking a day (`DayStrip`). More than three options or long labels (`ChoiceChips`, or `ListRow`s with `selected`). An on/off setting (`SwitchRow`).
 * @limit At most 3 segments. Owns its haptic: callers add none. The native control per platform, our own only on the web.
 */
export function Segmented<T extends string>({ options, value, onChange }: SegmentedProps<T>) {
  // The picked segment is lighter than its track, so it reads raised: dark has no surface lighter than `fill`, so there the track steps down.
  const dark = useColorScheme() === 'dark';
  const pick = (o: SegmentedProps<T>['options'][number]) => {
    if (o.value === value) return;
    haptic.select();
    onChange(o.value);
  };
  return (
    <View
      accessibilityRole="tablist"
      // Arrow keys move between the tabs (WAI-ARIA tabs: the selection follows the focus).
      {...({ onKeyDown: (e: KeyEvent) => arrowFocus(e, '[role=tab]', 'x', (i) => pick(options[i])) } as object)}
      style={{ flexDirection: 'row', padding: space.xxs, borderRadius: radius.full, backgroundColor: dark ? colors.surface : colors.fill }}>
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Touchable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => pick(o)}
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
                { borderRadius: radius.full, backgroundColor: dark ? colors.fill : colors.surfaceRaised, opacity: selected ? 1 : 0 },
                selectFade,
              ]}
            />
            <ThemedText variant="label">{o.label}</ThemedText>
          </Touchable>
        );
      })}
    </View>
  );
}
