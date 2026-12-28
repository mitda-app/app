import { Host } from '@expo/ui';
import { SegmentedButton, SingleChoiceSegmentedButtonRow, Text } from '@expo/ui/jetpack-compose';
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';

import type { SegmentedProps } from '@/components/segmented';
import { type } from '@/constants/theme';
import { haptic } from '@/utils/haptics';

/**
 * Native Material 3 single-choice segmented buttons (radio semantics from Compose).
 * Not the Expressive connected button group yet: @expo/ui's `ToggleButton` takes no `shapes` and there is no `ButtonGroup`,
 * so the small inner corners and the picked one rounding fully can't be expressed. Compose's segmented button fires no
 * haptic of its own (material3 1.5 / foundation 1.12 selectable), so `haptic.select()` here is the only one.
 */
export function Segmented<T extends string>({ options, value, onChange }: SegmentedProps<T>) {
  return (
    <Host matchContents={{ vertical: true }} style={{ width: '100%' }}>
      <SingleChoiceSegmentedButtonRow modifiers={[fillMaxWidth()]}>
        {options.map((o) => (
          <SegmentedButton
            key={o.value}
            selected={o.value === value}
            onClick={() => {
              if (o.value === value) return;
              haptic.select();
              onChange(o.value);
            }}>
            <SegmentedButton.Label>
              {/* One line, as M3 segments are: at large text a long label ellipsizes instead of breaking mid-word ("Everythi / ng"). */}
              <Text style={type.label} maxLines={1} overflow="ellipsis">
                {o.label}
              </Text>
            </SegmentedButton.Label>
          </SegmentedButton>
        ))}
      </SingleChoiceSegmentedButtonRow>
    </Host>
  );
}
