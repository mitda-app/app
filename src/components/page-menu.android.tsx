import { Host } from '@expo/ui';
import { Box, DropdownMenuGroup, DropdownMenuItem, DropdownMenuPopup, RNHostView, Text } from '@expo/ui/jetpack-compose';
import { fillMaxSize } from '@expo/ui/jetpack-compose/modifiers';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import type { PageMenuItem } from '@/components/page-menu';
import { colors } from '@/constants/theme';
import { t } from '@/i18n';
import { haptic } from '@/utils/haptics';

export type { PageMenuItem } from '@/components/page-menu';

/** The ··· at the top right of event and place pages: our icon button opening the Expressive Compose menu under it. */
export function PageMenu({ items, onMedia }: { items: PageMenuItem[]; /** Over a picture: the solid disc of the back button. */ onMedia?: boolean }) {
  return <Stack.Screen options={{ headerRight: () => <More items={items} onMedia={onMedia} /> }} />;
}

function More({ items, onMedia }: { items: PageMenuItem[]; onMedia?: boolean }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <View>
      {/* Behind the button and its size: the menu anchors to it, opens below and stays inside the window. */}
      <Host style={StyleSheet.absoluteFill} pointerEvents="none">
        <Box modifiers={[fillMaxSize()]}>
          <DropdownMenuPopup expanded={open} onDismissRequest={close}>
            <DropdownMenuGroup>
              {items.map((item, i) => (
                <DropdownMenuItem
                  key={item.title}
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
                    <Text>{item.title}</Text>
                  </DropdownMenuItem.Text>
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          </DropdownMenuPopup>
        </Box>
      </Host>
      <IconButton
        icon="more"
        label={t('common.more')}
        background={onMedia ? colors.surfaceRaised : undefined}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(true)}
      />
    </View>
  );
}
