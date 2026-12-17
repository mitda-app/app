import { Stack, useRouter, type Href } from 'expo-router';

import { icons } from '@/constants/theme';
import { t } from '@/i18n';

import type { Add, Leading } from './bar';

/** The admin's buttons in the native bar on iPhone (on glass from iOS 26): search, and `leading` where the stack has no back entry. */
export function AdminBar({ search, leading, add }: { search: boolean; leading?: Leading; add?: Add }) {
  const router = useRouter();
  return (
    <>
      {leading ? (
        <Stack.Toolbar placement="left">
          <Stack.Toolbar.Button icon={icons.back.ios} accessibilityLabel={leading.label} onPress={leading.onPress} />
        </Stack.Toolbar>
      ) : null}
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button icon={icons.search.ios} accessibilityLabel={t('manage.search.open')} hidden={!search} onPress={() => router.push('/manage/admin/search' as Href)} />
        {/* The page's one way to make something new: the bar's prominent (tinted) button. */}
        <Stack.Toolbar.Button icon={icons.add.ios} variant="prominent" accessibilityLabel={add?.label} hidden={!add} onPress={add?.onPress} />
      </Stack.Toolbar>
    </>
  );
}
