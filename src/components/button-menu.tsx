import { useRef, useState, type ComponentRef } from 'react';
import { View, type ColorValue } from 'react-native';

import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { below, Dropdown, MENU_WIDTH, type MenuAnchor } from '@/components/menu-pill';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, space, touchTarget, type icons } from '@/constants/theme';
import { haptic } from '@/utils/haptics';

export type ButtonMenuItem = { title: string; icon: keyof typeof icons; onPress: () => void; disabled?: boolean };
export type ButtonMenuProps = {
  icon: keyof typeof icons;
  label: string;
  items: ButtonMenuItem[];
  disabled?: boolean;
  /** The button's fill and glyph, as `IconButton` takes them. */
  background?: ColorValue;
  color?: ColorValue;
  /** Web: `end` for a button at the window's right edge, the menu then ends where the button does. */
  align?: 'end';
};

/**
 * An icon button that opens a menu of what to add or do: the native menu on iOS (button-menu.ios.tsx) and Android
 * (button-menu.android.tsx), `Dropdown` on the web.
 * @use A content control with a few actions behind one glyph: the "+" of a chat's writing bar (photo, saved reply, answer buttons).
 * @not The ··· of a page (`PageMenu`). A filter's choice (`MenuPill`). Sharing (`ShareMenu`). A single action (`IconButton`).
 * @limit 2–5 items, each with an icon. The menu fires the haptic; callers add none.
 */
export function ButtonMenu({ icon, label, items, disabled, background, color, align }: ButtonMenuProps) {
  const anchorRef = useRef<ComponentRef<typeof View>>(null);
  const [anchor, setAnchor] = useState<MenuAnchor | null>(null);
  const close = () => setAnchor(null);
  return (
    <View ref={anchorRef} collapsable={false}>
      <IconButton
        icon={icon}
        label={label}
        disabled={disabled}
        background={background}
        color={color}
        accessibilityState={{ expanded: !!anchor }}
        onPress={() => anchorRef.current?.measureInWindow((x, y, w, h) => setAnchor(below(align ? x + w - MENU_WIDTH : Math.max(0, x - space.sm), y, h)))}
      />
      <Dropdown anchor={anchor} onClose={close}>
        {items.map((item) => (
          <Touchable
            key={item.title}
            row
            accessibilityRole="menuitem"
            disabled={item.disabled}
            onPress={() => {
              haptic.select();
              close();
              item.onPress();
            }}
            style={{ minHeight: touchTarget, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg }}>
            <Icon name={item.icon} color={item.disabled ? colors.tertiaryLabel : undefined} />
            <ThemedText tone={item.disabled ? 'tertiaryLabel' : undefined} style={{ flex: 1 }}>
              {item.title}
            </ThemedText>
          </Touchable>
        ))}
      </Dropdown>
    </View>
  );
}
