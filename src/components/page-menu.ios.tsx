import { Stack } from 'expo-router';

import type { PageBell, PageMenuItem } from '@/components/page-menu';
import { icons } from '@/constants/theme';
import { t } from '@/i18n';
import { countText } from '@/utils/format';

export type { PageMenuItem } from '@/components/page-menu';

/** The ··· at the top right of event and place pages: the native toolbar menu, on glass from iOS 26. */
export function PageMenu({ items, add, bell }: { items: PageMenuItem[]; add?: PageMenuItem[]; bell?: PageBell; onMedia?: boolean }) {
  return (
    <Stack.Toolbar placement="right">
      {bell ? (
        <Stack.Toolbar.Button icon={icons.bell.ios} accessibilityLabel={bell.label} onPress={bell.onPress}>
          {bell.count > 0 ? <Stack.Toolbar.Badge>{countText(bell.count)}</Stack.Toolbar.Badge> : null}
        </Stack.Toolbar.Button>
      ) : null}
      {add?.length ? (
        // The page's one way to make something new: the bar's prominent (tinted) button.
        <Stack.Toolbar.Menu icon="plus" variant="prominent" accessibilityLabel={t('common.create')}>
          {add.map((item) => (
            <Stack.Toolbar.MenuAction key={item.title} icon={icons[item.icon].ios} onPress={item.onPress}>
              {item.title}
            </Stack.Toolbar.MenuAction>
          ))}
        </Stack.Toolbar.Menu>
      ) : null}
      {items.length ? (
        <Stack.Toolbar.Menu icon="ellipsis" accessibilityLabel={t('common.more')}>
          {items.map((item) => (
            <Stack.Toolbar.MenuAction key={item.title} icon={icons[item.icon].ios} onPress={item.onPress}>
              {item.title}
            </Stack.Toolbar.MenuAction>
          ))}
        </Stack.Toolbar.Menu>
      ) : null}
    </Stack.Toolbar>
  );
}
