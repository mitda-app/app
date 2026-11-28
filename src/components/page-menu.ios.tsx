import { Stack } from 'expo-router';

import type { PageMenuItem } from '@/components/page-menu';
import { icons } from '@/constants/theme';
import { t } from '@/i18n';

export type { PageMenuItem } from '@/components/page-menu';

/** The ··· at the top right of event and place pages: the native toolbar menu, on glass from iOS 26. */
export function PageMenu({ items }: { items: PageMenuItem[]; onMedia?: boolean }) {
  return (
    <Stack.Toolbar placement="right">
      <Stack.Toolbar.Menu icon="ellipsis" accessibilityLabel={t('common.more')}>
        {items.map((item) => (
          <Stack.Toolbar.MenuAction key={item.title} icon={icons[item.icon].ios} onPress={item.onPress}>
            {item.title}
          </Stack.Toolbar.MenuAction>
        ))}
      </Stack.Toolbar.Menu>
    </Stack.Toolbar>
  );
}
