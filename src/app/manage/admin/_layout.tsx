import type { Href } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';

import { WebTabs } from '@/components/web-tabs';
import { icons, useBrand } from '@/constants/theme';
import { t } from '@/i18n';
import { AdminSide, DESTINATIONS, useWaiting, useWide } from '@/screens/manage/admin/panes';
import { countText } from '@/screens/manage/page';

// The admin area opens on the Eingang.
export const unstable_settings = { anchor: '(inbox)' };

/**
 * /manage/admin: five destinations, each a group with its own stack (docs/tech/ADMIN.md "Rework v4"). Tabs on a phone,
 * built like the app's own (app/(tabs)/_layout.tsx); on wide web the sidebar takes the bar's place.
 */
export default function AdminLayout() {
  const brand = useBrand();
  const waiting = useWaiting();
  const wide = useWide();
  if (process.env.EXPO_OS === 'web') {
    return (
      <WebTabs
        side={wide ? <AdminSide /> : null}
        tabs={DESTINATIONS.map((d) => ({
          name: d.tab,
          href: d.path as Href,
          icon: d.icon,
          label: t(`manage.frame.nav.${d.key}`),
          badge: d.key === 'inbox' ? waiting : undefined,
          badgeLabel: t('manage.frame.waiting', { count: waiting }),
        }))}
      />
    );
  }
  return (
    <NativeTabs minimizeBehavior="onScrollDown" tintColor={process.env.EXPO_OS === 'android' ? undefined : brand.selected}>
      <NativeTabs.Trigger name="(inbox)">
        <NativeTabs.Trigger.Icon sf={icons.inbox.ios} md={icons.inbox.android} />
        <NativeTabs.Trigger.Label>{t('manage.frame.nav.inbox')}</NativeTabs.Trigger.Label>
        {/* No children when empty: expo-router ignores `hidden` once the badge has a value and would show "0". */}
        <NativeTabs.Trigger.Badge hidden={!waiting}>{waiting ? String(countText(waiting)) : undefined}</NativeTabs.Trigger.Badge>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(program)">
        <NativeTabs.Trigger.Icon sf={icons.calendar.ios} md={icons.calendar.android} />
        <NativeTabs.Trigger.Label>{t('manage.frame.nav.program')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(venues)">
        <NativeTabs.Trigger.Icon sf={icons.store.ios} md={icons.store.android} />
        <NativeTabs.Trigger.Label>{t('manage.frame.nav.organizers')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(numbers)">
        <NativeTabs.Trigger.Icon sf={icons.chart.ios} md={icons.chart.android} />
        <NativeTabs.Trigger.Label>{t('manage.frame.nav.numbers')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(more)">
        <NativeTabs.Trigger.Icon sf={icons.more.ios} md={icons.more.android} />
        <NativeTabs.Trigger.Label>{t('manage.frame.nav.more')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
