import { Stack, useRouter, type Href } from 'expo-router';
import { View } from 'react-native';

import { IconButton } from '@/components/icon-button';
import { space, useBrand } from '@/constants/theme';
import { t } from '@/i18n';

/** A leading bar button where the stack has no back entry: out of the admin area at a tab's first screen, or up to the tab's first screen. */
export type Leading = { label: string; onPress: () => void };
/** A list's "Neu": the bar's blue "+" (docs/design/README.md, 2026-12-15 decision 2). */
export type Add = { label: string; onPress: () => void };

/**
 * The admin's buttons in the native bar on a phone (Android and web; iOS: bar.ios.tsx): search, one tap to its page
 * from every admin screen, and `leading`. The tabs switch between the destinations.
 */
export function AdminBar({ search, leading, add }: { search: boolean; leading?: Leading; add?: Add }) {
  const router = useRouter();
  const brand = useBrand();
  return (
    <Stack.Screen
      options={{
        headerLeft: leading ? () => <IconButton icon="back" variant="plain" label={leading.label} onPress={leading.onPress} /> : undefined,
        headerRight:
          search || add
            ? () => (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                  {search ? <IconButton icon="search" variant="plain" label={t('manage.search.open')} onPress={() => router.push('/manage/admin/search' as Href)} /> : null}
                  {add ? <IconButton icon="add" label={add.label} background={brand.accent} color={brand.onAccent} onPress={add.onPress} /> : null}
                </View>
              )
            : undefined,
      }}
    />
  );
}
