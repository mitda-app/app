import { Host } from '@expo/ui';
import { Box, DropdownMenuGroup, DropdownMenuItem, DropdownMenuPopup, RNHostView, Text } from '@expo/ui/jetpack-compose';
import { fillMaxSize } from '@expo/ui/jetpack-compose/modifiers';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import type { ShareMenuProps } from '@/components/share-menu';
import { colors, type icons, type } from '@/constants/theme';
import { t } from '@/i18n';
import { haptic } from '@/utils/haptics';

export type { ShareMenuProps } from '@/components/share-menu';

/** Our share button opening the Expressive Compose menu over it (the `PageMenu` pattern); the story and text items have their hint as supporting text. */
export function ShareMenu({ trigger, stretch, onLink, onStory, onText }: ShareMenuProps) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const items: { icon: keyof typeof icons; title: string; hint?: string; onPress: () => void }[] = [
    { icon: 'share', title: t('action.shareLink'), onPress: onLink },
    ...(onStory ? [{ icon: 'story' as const, title: t('action.shareStory'), hint: t('action.shareStoryHint'), onPress: onStory }] : []),
    ...(onText ? [{ icon: 'edit' as const, title: t('manage.suggest.post.row'), hint: t('manage.suggest.post.menuHint'), onPress: onText }] : []),
  ];
  return (
    <View style={stretch ? { flex: 1 } : undefined}>
      {/* Behind the button and its size: the menu anchors to it and stays inside the window. */}
      <Host style={StyleSheet.absoluteFill} pointerEvents="none">
        <Box modifiers={[fillMaxSize()]}>
          <DropdownMenuPopup expanded={open} onDismissRequest={close}>
            <DropdownMenuGroup>
              {items.map((item, i) => (
                <DropdownMenuItem
                  key={item.icon}
                  shape={{ index: i, count: items.length }}
                  onClick={() => {
                    haptic.select();
                    close();
                    item.onPress();
                  }}>
                  <DropdownMenuItem.LeadingIcon>
                    <RNHostView matchContents>
                      <Icon name={item.icon} color={colors.secondaryLabel} />
                    </RNHostView>
                  </DropdownMenuItem.LeadingIcon>
                  <DropdownMenuItem.Text>
                    <Text style={type.body}>{item.title}</Text>
                  </DropdownMenuItem.Text>
                  {item.hint ? (
                    <DropdownMenuItem.SupportingText>
                      <Text style={type.subhead}>{item.hint}</Text>
                    </DropdownMenuItem.SupportingText>
                  ) : null}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          </DropdownMenuPopup>
        </Box>
      </Host>
      {trigger(() => setOpen(true), open)}
    </View>
  );
}
