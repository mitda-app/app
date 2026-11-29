import { Stack, useRouter, type Href } from 'expo-router';

import { icons } from '@/constants/theme';
import { t } from '@/i18n';

import { SECTIONS, useWaiting, type SectionKey } from '../panes';

/** The admin's buttons in the native bar on iPhone: search, and the sections as the system's menu (on glass from iOS 26). */
export function AdminBar({ section, search }: { section?: SectionKey; search: boolean }) {
  const router = useRouter();
  const waiting = useWaiting();
  return (
    <Stack.Toolbar placement="right">
      <Stack.Toolbar.Button icon={icons.search.ios} accessibilityLabel={t('manage.search.open')} hidden={!search} onPress={() => router.push('/manage/admin/search' as Href)} />
      <Stack.Toolbar.Menu icon={icons.list.ios} accessibilityLabel={t('manage.search.sections')}>
        {SECTIONS.map((s) => (
          <Stack.Toolbar.MenuAction
            key={s.key}
            icon={icons[s.icon].ios}
            isOn={s.key === section}
            subtitle={s.key === 'inbox' && waiting > 0 ? t('manage.search.waiting', { count: waiting }) : undefined}
            onPress={() => (s.key === section ? undefined : router.navigate(s.path as Href))}>
            {t(`manage.admin.nav.${s.key}`)}
          </Stack.Toolbar.MenuAction>
        ))}
      </Stack.Toolbar.Menu>
    </Stack.Toolbar>
  );
}
