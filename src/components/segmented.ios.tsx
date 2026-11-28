import { Host } from '@expo/ui';
import { Picker, Text } from '@expo/ui/swift-ui';
import { pickerStyle, tag } from '@expo/ui/swift-ui/modifiers';

import type { SegmentedProps } from '@/components/segmented';

/**
 * Native SwiftUI segmented picker (system haptic + selection animation included).
 * `ignoreSafeArea`: else SwiftUI keeps its content out from under the floating bar, so the control sticks there while the page scrolls.
 */
export function Segmented<T extends string>({ options, value, onChange }: SegmentedProps<T>) {
  return (
    <Host matchContents={{ vertical: true }} ignoreSafeArea="all" style={{ width: '100%' }}>
      <Picker selection={value} onSelectionChange={(v: T) => onChange(v)} modifiers={[pickerStyle('segmented')]}>
        {options.map((o) => (
          <Text key={o.value} modifiers={[tag(o.value)]}>
            {o.label}
          </Text>
        ))}
      </Picker>
    </Host>
  );
}
