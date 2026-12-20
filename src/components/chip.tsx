import { StyleSheet, View } from 'react-native';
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
  /** A short tag after the label, in a smaller type: "OV" on a showing's time. */
  tag?: string;
};

/**
 * iOS/web filter toggle: content-layer capsule (iOS has no chip control). Android: chip.android.tsx (M3 FilterChip).
 * Picking it cross-fades the fill and the label colour over `duration.small` (MOTION.md "Select"); opacity only, so it
 * stays under Reduce Motion, and nothing plays on the first frame.
 * @use A filter toggle in content: the category chips under the search title, the choices of a filter, quick answers that save on tap. A film's times on the Kino page: the next one picked, a tap opens its evening.
 * @not Picking one day (`DayStrip`). One of a few views (`Segmented`). An on/off setting (`SwitchRow`). A static tag (`Badge`). An action (`Button`).
 * @limit Owns its haptic: callers add none. Picked is `selected` / `onSelected`, never blue; `category` fills with that category's soft colour (iOS, web). Android gets the M3 filter chip. `tag`: a few letters after the label ("OV"), never a second label.
 */
export function Chip({ label, selected, onPress, category, tag }: ChipProps) {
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
      accessibilityLabel={tag ? `${label} ${tag}` : label}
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
      <Animated.View style={[{ flexDirection: 'row', alignItems: 'baseline', gap: space.xs, opacity: selected ? 0 : 1 }, fade]}>
        <ThemedText variant="label">{label}</ThemedText>
        {tag ? (
          <ThemedText variant="captionStrong" tone="secondaryLabel">
            {tag}
          </ThemedText>
        ) : null}
      </Animated.View>
      <Animated.View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', opacity: selected ? 1 : 0 }, fade]}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.xs }}>
          {/* design-ok: this label lies over the picked fill (`bg`, the sibling above), not on the plain capsule */}
          <ThemedText variant="label" style={{ color: fg }}>
            {label}
          </ThemedText>
          {tag ? (
            // design-ok: on the picked fill (`bg`), as the label beside it
            <ThemedText variant="captionStrong" style={{ color: fg }}>
              {tag}
            </ThemedText>
          ) : null}
        </View>
      </Animated.View>
    </Touchable>
  );
}
