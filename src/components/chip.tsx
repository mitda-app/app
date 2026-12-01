import { StyleSheet } from 'react-native';
import Animated from 'react-native-reanimated';

import { Touchable } from '@/components/touchable';
import { ThemedText } from '@/components/themed-text';
import { categoryColor, categoryColors, colors, control, radius, selectFade as fade, space, useBrand } from '@/constants/theme';
import { haptic } from '@/utils/haptics';

export type ChipProps = {
  label: string;
  selected: boolean;
  onPress: () => void;
  /** A category chip wears its category colour when picked (iOS/web; Android keeps Material You). */
  category?: string;
};

/**
 * iOS/web filter toggle: content-layer capsule (iOS has no chip control). Android: chip.android.tsx (M3 FilterChip).
 * Picking it cross-fades the fill and the label colour over `duration.small` (MOTION.md "Select"); opacity only, so it
 * stays under Reduce Motion, and nothing plays on the first frame.
 * @use A filter toggle in content: the category chips under the search title, the choices of a filter, quick answers that save on tap.
 * @not Picking one day (`DayStrip`). One of a few views (`Segmented`). An on/off setting (`SwitchRow`). A static tag (`Badge`). An action (`Button`).
 * @limit Owns its haptic: callers add none. Picked is `selected` / `onSelected`, never blue; `category` fills with that category's soft colour (iOS, web). Android gets the M3 filter chip.
 */
export function Chip({ label, selected, onPress, category }: ChipProps) {
  const brand = useBrand();
  const bg = category ? categoryColor([category]).soft : brand.selected;
  const fg = category ? categoryColors.on : brand.onSelected;
  return (
    <Touchable
      onPress={() => {
        haptic.toggle(!selected);
        onPress();
      }}
      accessibilityRole="togglebutton"
      accessibilityLabel={label}
      accessibilityState={{ checked: selected }}
      hitSlop={{ top: control.slop, bottom: control.slop }}
      style={{
        minHeight: control.sm,
        paddingHorizontal: space.lg,
        justifyContent: 'center',
        borderRadius: radius.full,
        backgroundColor: colors.fill,
      }}>
      {/* A hairline, so a plain chip still reads as a control on a light glass sheet; it gives way to the picked fill. */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius.full, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.separator, opacity: selected ? 0 : 1 }, fade]} />
      {/* The picked fill and label lie over the plain ones and fade in (platform colours don't interpolate), as in DayStrip. */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius.full, backgroundColor: bg, opacity: selected ? 1 : 0 }, fade]} />
      <Animated.View style={[{ opacity: selected ? 0 : 1 }, fade]}>
        <ThemedText variant="label">{label}</ThemedText>
      </Animated.View>
      <Animated.View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', opacity: selected ? 1 : 0 }, fade]}>
        {/* design-ok: this label lies over the picked fill (`bg`, the sibling above), not on the plain capsule */}
        <ThemedText variant="label" style={{ color: fg }}>
          {label}
        </ThemedText>
      </Animated.View>
    </Touchable>
  );
}
