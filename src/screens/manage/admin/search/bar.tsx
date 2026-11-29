import { Stack, useRouter, type Href } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { View } from 'react-native';

import { Badge } from '@/components/badge';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { below, Dropdown, MENU_WIDTH, type MenuAnchor } from '@/components/menu-pill';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { space, touchTarget } from '@/constants/theme';
import { t } from '@/i18n';
import { haptic } from '@/utils/haptics';

import { countText } from '../../page';
import { SECTIONS, useWaiting, type SectionKey } from '../panes';

/**
 * The admin's buttons in the native bar on a phone (Android and web; iOS: bar.ios.tsx): search, one tap to its page,
 * and the sections, so every admin screen reaches every other one without going back.
 * shortcut: the section menu repeats the dropdown of `PageMenu` (page-menu.tsx); fold it in once `PageMenu` takes a ticked item.
 */
export function AdminBar({ section, search }: { section?: SectionKey; search: boolean }) {
  return <Stack.Screen options={{ headerRight: () => <Buttons section={section} search={search} /> }} />;
}

function Buttons({ section, search }: { section?: SectionKey; search: boolean }) {
  const router = useRouter();
  const waiting = useWaiting();
  const anchorRef = useRef<ComponentRef<typeof View>>(null);
  const [anchor, setAnchor] = useState<MenuAnchor | null>(null);
  const close = () => setAnchor(null);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      {search ? <IconButton icon="search" variant="plain" label={t('manage.search.open')} onPress={() => router.push('/manage/admin/search' as Href)} /> : null}
      <View ref={anchorRef} collapsable={false}>
        <IconButton
          icon="list"
          variant="plain"
          label={t('manage.search.sections')}
          accessibilityState={{ expanded: !!anchor }}
          // Right-aligned under the button: it sits at the window's right edge.
          onPress={() => anchorRef.current?.measureInWindow((x, y, w, h) => setAnchor(below(x + w - MENU_WIDTH, y, h)))}
        />
      </View>
      <Dropdown anchor={anchor} onClose={close}>
        {SECTIONS.map((s) => {
          const selected = s.key === section;
          return (
            <Touchable
              key={s.key}
              row
              accessibilityRole="menuitem"
              accessibilityState={{ checked: selected }}
              onPress={() => {
                haptic.select();
                close();
                if (!selected) router.navigate(s.path as Href);
              }}
              style={{ minHeight: touchTarget, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg }}>
              <Icon name={s.icon} />
              <ThemedText variant={selected ? 'label' : 'body'} style={{ flex: 1 }}>
                {t(`manage.admin.nav.${s.key}`)}
              </ThemedText>
              {s.key === 'inbox' && waiting > 0 ? <Badge label={String(countText(waiting))} /> : null}
              {selected ? <Icon name="check" size="inline" /> : null}
            </Touchable>
          );
        })}
      </Dropdown>
    </View>
  );
}
