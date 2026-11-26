import { Host } from '@expo/ui';
import { HStack, Image, Menu, Section, Text, Toggle } from '@expo/ui/swift-ui';
import { buttonBorderShape, buttonStyle, menuActionDismissBehavior, menuStyle, tint } from '@expo/ui/swift-ui/modifiers';

import type { MenuPillProps } from '@/components/menu-pill';
import { useBrand } from '@/constants/theme';

/**
 * Native SwiftUI menu behind a capsule button: grey while on the default, the action colour once a choice is made.
 * Toggles draw the system checkmark; the system brings the haptic and the open/close motion.
 */
export function MenuPill({ label, active, sections, selected, onSelect, keepOpen }: MenuPillProps) {
  const brand = useBrand();
  return (
    <Host matchContents>
      <Menu
        label={
          <HStack spacing={4}>
            <Text>{label}</Text>
            <Image systemName="chevron.down" size={11} />
          </HStack>
        }
        modifiers={[
          menuStyle('button'),
          buttonStyle(active ? 'borderedProminent' : 'bordered'),
          buttonBorderShape('capsule'),
          // Grey pill with primary text by default; brand blue when a filter is set.
          tint(active ? brand.accent : { type: 'hierarchical', style: 'primary' }),
          ...(keepOpen ? [menuActionDismissBehavior('disabled')] : []),
        ]}>
        {sections.map((section, i) => (
          <Section key={section.title ?? i} title={section.title}>
            {section.options.map((o) => (
              <Toggle key={o.value} label={o.label} isOn={selected.includes(o.value)} onIsOnChange={() => onSelect(o.value)} />
            ))}
          </Section>
        ))}
      </Menu>
    </Host>
  );
}
