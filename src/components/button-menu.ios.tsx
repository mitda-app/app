import { Host } from '@expo/ui';
import { Button, Menu, RNHostView } from '@expo/ui/swift-ui';
import { accessibilityLabel, buttonStyle, disabled as disabledModifier, menuIndicator, menuStyle } from '@expo/ui/swift-ui/modifiers';
import { View } from 'react-native';

import type { ButtonMenuProps } from '@/components/button-menu';
import { IconButton } from '@/components/icon-button';
import { icons } from '@/constants/theme';

export type { ButtonMenuItem, ButtonMenuProps } from '@/components/button-menu';

const none = () => {};

/** The native SwiftUI menu with our icon button as its whole label: it looks like the button, the system opens the menu. */
export function ButtonMenu({ icon, label, items, disabled, background, color }: ButtonMenuProps) {
  return (
    <Host matchContents ignoreSafeArea="all">
      <Menu
        label={
          <RNHostView matchContents>
            {/* The touch belongs to the menu: the button underneath is only its picture. */}
            <View pointerEvents="none">
              <IconButton icon={icon} label={label} disabled={disabled} background={background} color={color} onPress={none} />
            </View>
          </RNHostView>
        }
        modifiers={[menuStyle('button'), buttonStyle('plain'), menuIndicator('hidden'), accessibilityLabel(label), ...(disabled ? [disabledModifier(true)] : [])]}>
        {items.map((item) => (
          <Button key={item.title} label={item.title} systemImage={icons[item.icon].ios} onPress={item.onPress} modifiers={item.disabled ? [disabledModifier(true)] : undefined} />
        ))}
      </Menu>
    </Host>
  );
}
