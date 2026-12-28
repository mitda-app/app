import { Host } from '@expo/ui';
import { Box, DropdownMenuGroup, DropdownMenuPopup, FilterChip, RNHostView, SelectableDropdownMenuItem, Spacer, Text } from '@expo/ui/jetpack-compose';
import { height, padding } from '@expo/ui/jetpack-compose/modifiers';
import { Fragment, useState } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Icon } from '@/components/icon';
import type { MenuPillProps } from '@/components/menu-pill';
import { colors, selectFade as fade, space, type, useBrand } from '@/constants/theme';
import { haptic } from '@/utils/haptics';

/**
 * Native Material 3 filter chip with a dropdown arrow (8 dp corners, outline while on the default, the selected colour
 * once a choice is made) that opens the Expressive Compose menu: one group per section, the picked items highlighted.
 * The system brings the ripple, the minimum touch target and the open/close motion; the pick's haptic is ours.
 */
export function MenuPill({ label, active, sections, selected, onSelect, keepOpen }: MenuPillProps) {
  const brand = useBrand();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <Host matchContents>
      {/* The menu anchors to its parent: the box around the chip. */}
      <Box>
        <FilterChip selected={active} onClick={() => setOpen(true)} colors={{ selectedContainerColor: brand.selected, selectedLabelColor: brand.onSelected }}>
          <FilterChip.Label>
            <Text style={type.label}>{label}</Text>
          </FilterChip.Label>
          <FilterChip.TrailingIcon>
            <RNHostView matchContents>
              <View pointerEvents="none">
                <Icon name="chevronDown" size="inline" color={active ? brand.onSelected : colors.secondaryLabel} />
              </View>
            </RNHostView>
          </FilterChip.TrailingIcon>
        </FilterChip>
        <DropdownMenuPopup expanded={open} onDismissRequest={close}>
          {sections.map((section, i) => (
            <Fragment key={section.title ?? i}>
              {i > 0 ? <Spacer modifiers={[height(space.xxs)]} /> : null}
              <DropdownMenuGroup shapes={{ index: i, count: sections.length }}>
                {section.title ? (
                  <Text color={colors.secondaryLabel} style={type.captionStrong} modifiers={[padding(space.md, space.sm, space.md, space.xs)]}>
                    {section.title}
                  </Text>
                ) : null}
                {section.options.map((o, j) => {
                  const on = selected.includes(o.value);
                  return (
                    <SelectableDropdownMenuItem
                      key={o.value}
                      selected={on}
                      shapes={{ index: j, count: section.options.length }}
                      onClick={() => {
                        haptic.select();
                        onSelect(o.value);
                        if (!keepOpen) close();
                      }}>
                      <SelectableDropdownMenuItem.Text>
                        <Text style={type.body}>{o.label}</Text>
                      </SelectableDropdownMenuItem.Text>
                      {/* Always there and faded, so ticking a multi-select option never moves its text. */}
                      <SelectableDropdownMenuItem.LeadingIcon>
                        <RNHostView matchContents>
                          <Animated.View style={[{ opacity: on ? 1 : 0 }, fade]}>
                            <Icon name="check" size="inline" color={brand.selected} />
                          </Animated.View>
                        </RNHostView>
                      </SelectableDropdownMenuItem.LeadingIcon>
                    </SelectableDropdownMenuItem>
                  );
                })}
              </DropdownMenuGroup>
            </Fragment>
          ))}
        </DropdownMenuPopup>
      </Box>
    </Host>
  );
}
