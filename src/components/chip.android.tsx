import { Host } from '@expo/ui';
import { FilterChip, Text } from '@expo/ui/jetpack-compose';

import type { ChipProps } from '@/components/chip';
import { type } from '@/constants/theme';
import { haptic } from '@/utils/haptics';

/** Native Material 3 filter chip (dynamic color, system ripple and check icon). `category` is ignored: Material You. */
export function Chip({ label, selected, onPress, tag }: ChipProps) {
  return (
    <Host matchContents>
      <FilterChip
        selected={selected}
        onClick={() => {
          haptic.toggle(!selected);
          onPress();
        }}>
        <FilterChip.Label>
          <Text style={type.label}>{tag ? `${label} ${tag}` : label}</Text>
        </FilterChip.Label>
      </FilterChip>
    </Host>
  );
}
