import { Stack, useRouter, type Href } from 'expo-router';

import { IconButton } from '@/components/icon-button';
import { t } from '@/i18n';

/** A leading bar button where the stack has no back entry: out of the admin area at a tab's first screen, or up to the tab's first screen. */
export type Leading = { label: string; onPress: () => void };

/**
 * The admin's buttons in the native bar on a phone (Android and web; iOS: bar.ios.tsx): search, one tap to its page
 * from every admin screen, and `leading`. The tabs switch between the destinations.
 */
export function AdminBar({ search, leading }: { search: boolean; leading?: Leading }) {
  const router = useRouter();
  return (
    <Stack.Screen
      options={{
        headerLeft: leading ? () => <IconButton icon="back" variant="plain" label={leading.label} onPress={leading.onPress} /> : undefined,
        headerRight: search ? () => <IconButton icon="search" variant="plain" label={t('manage.search.open')} onPress={() => router.push('/manage/admin/search' as Href)} /> : undefined,
      }}
    />
  );
}
