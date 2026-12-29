import { Host } from '@expo/ui';
import { Box, DropdownMenuGroup, DropdownMenuItem, DropdownMenuPopup, RNHostView, Text } from '@expo/ui/jetpack-compose';
import { fillMaxSize } from '@expo/ui/jetpack-compose/modifiers';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { ButtonMenuProps } from '@/components/button-menu';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { colors, type } from '@/constants/theme';
import { haptic } from '@/utils/haptics';

export type { ButtonMenuItem, ButtonMenuProps } from '@/components/button-menu';

/** Our icon button opening the Expressive Compose menu by it (it opens upward when there is no room below). */
export function ButtonMenu({ icon, label, items, disabled, background, color }: ButtonMenuProps) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <View>
      {/* Behind the button and its size: the menu anchors to it and stays inside the window. */}
      <Host style={StyleSheet.absoluteFill} pointerEvents="none">
        <Box modifiers={[fillMaxSize()]}>
          <DropdownMenuPopup expanded={open} onDismissRequest={close}>
            <DropdownMenuGroup>
              {items.map((item, i) => (
                <DropdownMenuItem
                  key={item.title}
                  shape={{ index: i, count: items.length }}
                  enabled={!item.disabled}
                  onClick={() => {
                    haptic.select();
                    close();
                    item.onPress();
                  }}>
                  <DropdownMenuItem.LeadingIcon>
                    <RNHostView matchContents>
                      <Icon name={item.icon} color={item.disabled ? colors.tertiaryLabel : colors.secondaryLabel} />
                    </RNHostView>
                  </DropdownMenuItem.LeadingIcon>
                  <DropdownMenuItem.Text>
                    <Text style={type.body}>{item.title}</Text>
                  </DropdownMenuItem.Text>
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          </DropdownMenuPopup>
        </Box>
      </Host>
      <IconButton icon={icon} label={label} disabled={disabled} background={background} color={color} accessibilityState={{ expanded: open }} onPress={() => setOpen(true)} />
    </View>
  );
}
