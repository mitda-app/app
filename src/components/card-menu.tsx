import { Link } from 'expo-router';
import { useState, type ComponentProps } from 'react';
import type { GestureResponderEvent } from 'react-native';

import { Dropdown, type MenuAnchor } from '@/components/menu-pill';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { space, touchTarget } from '@/constants/theme';
import { haptic } from '@/utils/haptics';

/** One quick action of a card's long-press menu. `icon`: an SF Symbol (the iOS menu shows it). */
export type CardAction = { title: string; icon: ComponentProps<typeof Link.MenuAction>['icon']; onPress: () => void };

/** iOS: the long-press menu beside the peek. A function, not a component: `Link` looks for `Link.Menu` among its own children. */
export const linkMenu = (actions: readonly CardAction[]) =>
  process.env.EXPO_OS === 'ios' ? (
    <Link.Menu>
      {actions.map((a) => (
        <Link.MenuAction key={a.title} title={a.title} icon={a.icon} onPress={a.onPress} />
      ))}
    </Link.Menu>
  ) : null;

/**
 * Android: a long-press on a card opens the same actions as iOS's menu, in the shared `Dropdown` at the finger, with
 * the selection haptic. Put `onLongPress` on the card's pressable and render `menu` beside it. Nothing on iOS (the
 * native peek and menu) or web (a right-click is the browser's).
 */
export function useCardMenu(actions: readonly CardAction[]) {
  const [anchor, setAnchor] = useState<MenuAnchor | null>(null);
  if (process.env.EXPO_OS !== 'android' || actions.length === 0) return { onLongPress: undefined, menu: null };
  const close = () => setAnchor(null);
  return {
    onLongPress: (e: GestureResponderEvent) => {
      haptic.select();
      const { pageX: x, pageY: y } = e.nativeEvent;
      // `top`: near the bottom it opens upward from the finger.
      setAnchor({ x, y, top: y });
    },
    menu: (
      <Dropdown anchor={anchor} onClose={close}>
        {actions.map((a) => (
          <Touchable
            key={a.title}
            row
            accessibilityRole="menuitem"
            onPress={() => {
              close();
              a.onPress();
            }}
            style={{ minHeight: touchTarget, justifyContent: 'center', paddingHorizontal: space.lg }}>
            <ThemedText>{a.title}</ThemedText>
          </Touchable>
        ))}
      </Dropdown>
    ),
  };
}
