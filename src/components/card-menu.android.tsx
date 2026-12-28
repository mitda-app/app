import { Host } from '@expo/ui';
import { Box, DropdownMenuGroup, DropdownMenuItem, DropdownMenuPopup, Text } from '@expo/ui/jetpack-compose';
import { useRef, useState, type ComponentRef } from 'react';
import { View, type GestureResponderEvent } from 'react-native';

import type { CardAction } from '@/components/card-menu';
import { type } from '@/constants/theme';
import { haptic } from '@/utils/haptics';

export type { CardAction } from '@/components/card-menu';

/** iOS only: Android has no peek, its menu opens on a long-press (`useCardMenu`). */
export const linkMenu = (_actions: readonly CardAction[]) => null;

/**
 * A long-press on a card opens the same actions as iOS's menu, in the Expressive Compose menu at the finger, with the
 * selection haptic. Put `onLongPress` on the card's pressable and render `menu` beside it: an empty corner until the
 * first long-press, then a host the size of a point that the menu anchors to.
 */
export function useCardMenu(actions: readonly CardAction[]) {
  const origin = useRef<ComponentRef<typeof View>>(null);
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const [open, setOpen] = useState(false);
  if (actions.length === 0) return { onLongPress: undefined, menu: null };
  const close = () => setOpen(false);
  return {
    onLongPress: (e: GestureResponderEvent) => {
      haptic.select();
      const { pageX, pageY } = e.nativeEvent;
      // The finger, from the corner of the card's parent: where the anchor goes.
      origin.current?.measureInWindow((x, y) => {
        setAt({ x: pageX - x, y: pageY - y });
        setOpen(true);
      });
    },
    menu: (
      // Absolute, so it takes no room (nor a gap) in the card's row.
      <View ref={origin} collapsable={false} pointerEvents="box-none" style={{ position: 'absolute', left: 0, top: 0 }}>
        {at ? (
          // Stays mounted once opened, so the menu can play its closing motion.
          <Host matchContents style={{ position: 'absolute', left: at.x, top: at.y }}>
            <Box>
              <DropdownMenuPopup expanded={open} onDismissRequest={close}>
                <DropdownMenuGroup>
                  {actions.map((a, i) => (
                    <DropdownMenuItem
                      key={a.title}
                      shape={{ index: i, count: actions.length }}
                      onClick={() => {
                        close();
                        a.onPress();
                      }}>
                      <DropdownMenuItem.Text>
                        <Text style={type.body}>{a.title}</Text>
                      </DropdownMenuItem.Text>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuGroup>
              </DropdownMenuPopup>
            </Box>
          </Host>
        ) : null}
      </View>
    ),
  };
}
