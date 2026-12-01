import { Host } from '@expo/ui';
import { HStack, Image, Menu, Section, Text, Toggle } from '@expo/ui/swift-ui';
import { buttonBorderShape, buttonStyle, font, foregroundStyle, menuActionDismissBehavior, menuStyle, tint } from '@expo/ui/swift-ui/modifiers';

import type { MenuPillProps } from '@/components/menu-pill';
import { canvas } from '@/constants/palette';
import { useBrand } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

/**
 * Native SwiftUI menu behind a capsule button: the app's ink-tinted fill while on the default (like every chip, not the
 * system's cold grey), the selected colour once a choice is made. The label in the chips' type (subheadline, semibold).
 * Toggles draw the system checkmark; the system brings the haptic and the open/close motion.
 */
export function MenuPill({ label, active, sections, selected, onSelect, keepOpen }: MenuPillProps) {
  const brand = useBrand();
  // The bordered style fills with its tint at a low strength: the canvas's ink gives the warm fill of our chips.
  const ink = canvas[useColorScheme() === 'dark' ? 'dark' : 'light'].label;
  return (
    <Host matchContents ignoreSafeArea="all">
      <Menu
        label={
          <HStack spacing={4} modifiers={[font({ textStyle: 'subheadline', weight: 'semibold' }), foregroundStyle(active ? brand.onSelected : ink)]}>
            <Text>{label}</Text>
            <Image systemName="chevron.down" size={11} />
          </HStack>
        }
        modifiers={[
          menuStyle('button'),
          buttonStyle(active ? 'borderedProminent' : 'bordered'),
          buttonBorderShape('capsule'),
          // Ink-tinted pill with ink text by default; the selected colour when a filter is set.
          tint(active ? brand.selected : ink),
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
