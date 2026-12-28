import { Host } from '@expo/ui';
import { Box, DropdownMenuGroup, DropdownMenuItem, DropdownMenuPopup, RNHostView, Text } from '@expo/ui/jetpack-compose';
import { fillMaxSize } from '@expo/ui/jetpack-compose/modifiers';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import type { PageBell, PageMenuItem } from '@/components/page-menu';
import { colors, radius, space, type, useBrand } from '@/constants/theme';
import { t } from '@/i18n';
import { haptic } from '@/utils/haptics';

export type { PageMenuItem } from '@/components/page-menu';

/** The ··· at the top right of event and place pages: our icon button opening the Expressive Compose menu under it. */
export function PageMenu({ items, add, bell, onMedia }: { items: PageMenuItem[]; bell?: PageBell; /** What can be made from here: a second, blue "+" button with its own menu. */ add?: PageMenuItem[]; /** Over a picture: the solid disc of the back button. */ onMedia?: boolean }) {
  return (
    <Stack.Screen
      options={{
        headerRight: () => (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            {bell ? <Bell bell={bell} /> : null}
            {items.length ? <More items={items} onMedia={onMedia} /> : null}
            {add?.length ? <More items={add} add /> : null}
          </View>
        ),
      }}
    />
  );
}

function More({ items, onMedia, add }: { items: PageMenuItem[]; onMedia?: boolean; add?: boolean }) {
  const brand = useBrand();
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
                    <Text style={type.body}>{item.title}</Text>
                  </DropdownMenuItem.Text>
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          </DropdownMenuPopup>
        </Box>
      </Host>
      <IconButton
        icon={add ? 'add' : 'more'}
        label={t(add ? 'common.create' : 'common.more')}
        background={add ? brand.accent : onMedia ? colors.surfaceRaised : undefined}
        color={add ? brand.onAccent : undefined}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(true)}
      />
    </View>
  );
}

/** The notices button: our icon button, with a plum dot on it while something is unread (the label says how many). */
function Bell({ bell }: { bell: PageBell }) {
  const brand = useBrand();
  return (
    <View>
      <IconButton icon="bell" label={bell.label} onPress={bell.onPress} />
      {bell.count > 0 ? <View pointerEvents="none" style={{ position: 'absolute', top: space.xs, right: space.xs, width: space.sm, height: space.sm, borderRadius: radius.full, backgroundColor: brand.deal }} /> : null}
    </View>
  );
}
