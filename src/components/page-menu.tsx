import { Stack } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { View } from 'react-native';

import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { below, Dropdown, MENU_WIDTH, type MenuAnchor } from '@/components/menu-pill';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, space, touchTarget, type icons } from '@/constants/theme';
import { t } from '@/i18n';
import { haptic } from '@/utils/haptics';

export type PageMenuItem = { title: string; icon: keyof typeof icons; onPress: () => void };

/**
 * The ··· at the top right of event and place pages, across from the back button. iOS: page-menu.ios.tsx (native
 * toolbar menu). shortcut: Android shares this JS dropdown with web, like `MenuPill`; move to the toolbar menu once
 * Android has a "more" image to give it (it drops SF Symbols).
 * @use The ··· at the top right of an event or place page with its rarer actions ("Auf Karte zeigen", "Warum sehe ich das?", "Stimmt was nicht?"), passed as `DetailPage`'s `menu`.
 * @not The page's main action: that is the pinned action bar. A filter (`MenuPill`). Quick actions on a card (the long-press menu: `card-menu.tsx` on Android).
 * @limit One per page. Callers add no haptic. iOS: the native toolbar menu; Android and web: `Dropdown`.
 */
export function PageMenu({ items, onMedia }: { items: PageMenuItem[]; /** Over a picture: the solid disc of the back button. */ onMedia?: boolean }) {
  return <Stack.Screen options={{ headerRight: () => <More items={items} onMedia={onMedia} /> }} />;
}

function More({ items, onMedia }: { items: PageMenuItem[]; onMedia?: boolean }) {
  const anchorRef = useRef<ComponentRef<typeof View>>(null);
  const [anchor, setAnchor] = useState<MenuAnchor | null>(null);
  const close = () => setAnchor(null);
  return (
    <View ref={anchorRef} collapsable={false}>
      <IconButton
        icon="more"
        label={t('common.more')}
        background={onMedia ? colors.surfaceRaised : undefined}
        accessibilityState={{ expanded: !!anchor }}
        // Right-aligned under the button: it sits at the window's right edge.
        onPress={() => anchorRef.current?.measureInWindow((x, y, w, h) => setAnchor(below(x + w - MENU_WIDTH, y, h)))}
      />
      <Dropdown anchor={anchor} onClose={close}>
        {items.map((item) => (
          <Touchable
            key={item.title}
            row
            accessibilityRole="menuitem"
            onPress={() => {
              haptic.select();
              close();
              item.onPress();
            }}
            style={{ minHeight: touchTarget, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg }}>
            <Icon name={item.icon} />
            <ThemedText style={{ flex: 1 }}>{item.title}</ThemedText>
          </Touchable>
        ))}
      </Dropdown>
    </View>
  );
}
