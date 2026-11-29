import { Host } from '@expo/ui';
import { SegmentedButton, SingleChoiceSegmentedButtonRow, Text } from '@expo/ui/jetpack-compose';
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';

import type { SegmentedProps } from '@/components/segmented';
import { haptic } from '@/utils/haptics';

/** Native Material 3 single-choice segmented buttons (connected button group). */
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
              <Text maxLines={1} overflow="ellipsis">
                {o.label}
              </Text>
            </SegmentedButton.Label>
          </SegmentedButton>
        ))}
      </SingleChoiceSegmentedButtonRow>
    </Host>
  );
}
