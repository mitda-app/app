import { Touchable } from '@/components/touchable';
import { ThemedText } from '@/components/themed-text';
import { colors, control, radius, space, useBrand } from '@/constants/theme';
import { haptic } from '@/utils/haptics';

export type ChipProps = { label: string; selected: boolean; onPress: () => void };

/** iOS/web filter toggle: content-layer capsule (iOS has no chip control). Android: chip.android.tsx (M3 FilterChip). */
export function Chip({ label, selected, onPress }: ChipProps) {
  const brand = useBrand();
  return (
    <Touchable
      onPress={() => {
        haptic.toggle(!selected);
        onPress();
      }}
      accessibilityRole="togglebutton"
      accessibilityState={{ checked: selected }}
      hitSlop={{ top: control.slop, bottom: control.slop }}
      style={{
        minHeight: control.sm,
        paddingHorizontal: space.lg,
        justifyContent: 'center',
        borderRadius: radius.full,
        backgroundColor: selected ? brand.accent : colors.fill,
      }}>
      <ThemedText variant="label" tone={selected ? 'onAccent' : 'label'}>
        {label}
      </ThemedText>
    </Touchable>
  );
}
