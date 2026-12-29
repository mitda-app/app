import { Stack } from 'expo-router';
import { View } from 'react-native';

import { ButtonMenu } from '@/components/button-menu';
import { IconButton } from '@/components/icon-button';
import { colors, radius, space, useBrand, type icons } from '@/constants/theme';
import { t } from '@/i18n';

export type PageMenuItem = { title: string; icon: keyof typeof icons; onPress: () => void };
/** A page's notices as a bar button of their own, beside the menus: `count` > 0 shows on it. */
export type PageBell = { count: number; label: string; onPress: () => void };

/**
 * The ··· at the top right of event and place pages, across from the back button. iOS: page-menu.ios.tsx (native
 * toolbar menu); Android and web: this, with `ButtonMenu` (the Compose menu, `Dropdown`).
 * @use The ··· at the top right of an event or place page with its rarer actions ("Auf Karte zeigen", "Warum sehe ich das?", "Stimmt was nicht?"), passed as `DetailPage`'s `menu`.
 * @not The page's main action: that is the pinned action bar. A filter (`MenuPill`). Quick actions on a card (the long-press menu: `card-menu.android.tsx`).
 * @limit One per page. `bell`: a page's notices as a button of their own. `add`: a tab root of Mein Place also gets the blue "+" with what can be made there, a second menu beside the ···. Callers add no haptic. iOS: the native toolbar menu; Android: the Compose menu; web: `Dropdown`.
 */
export function PageMenu({ items, add, bell, onMedia, inline }: { items: PageMenuItem[]; bell?: PageBell; /** What can be made from here: a second, blue "+" button with its own menu. */ add?: PageMenuItem[]; /** Over a picture: the solid disc of the back button. */ onMedia?: boolean; /** Web: the button where it is written, for a page without a bar (`DetailPage` in a desk pane). */ inline?: boolean }) {
  if (inline) return <More items={items} onMedia={onMedia} />;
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
  return (
    <ButtonMenu
      icon={add ? 'add' : 'more'}
      label={t(add ? 'common.create' : 'common.more')}
      items={items}
      background={add ? brand.accent : onMedia ? colors.surfaceRaised : undefined}
      color={add ? brand.onAccent : undefined}
      align="end"
    />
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
